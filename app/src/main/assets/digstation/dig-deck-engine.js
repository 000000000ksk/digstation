/* =========================================================
   DIGSTATION v2.0 — Deck Engine
   STATE, Taste Model, FLOW/INDIE Q Ranking, UP NEXT & AUTO DIG
   ========================================================= */


const STATE = {
  db: null,
  tracks: [], // all tracks in DB
  current: null,
  history: [], // recently played tracks (most recent last)
  upNextQueue: [],
  freshDigQueue: [],
  freshDigLabel: "",
  audioToken: 0, // precomputed next 5 picks for instant cover preload & Up Next peek
  radioSeed: null, // active Track Radio seed track
  seedMode: null, // v2.2.0: { type: 'track'|'album'|'playlist', id, label, artists:[], trackIds:Set, baseYear }
  playlistMode: { active: false, genre: "", order: "flow", playedIds: new Set() },
  basketGenre: "",
  pcSbTab: "playlist",
  embedOpen: false,
  tunerOpen: false,
  embedSrc: "yt",
  recentArtists: [],
  recentEnergies: [],
  chaos: 45,
  loopMode: true,
  flowMode: true,
  excludeKept: true,
  autoHook: false,
  normMode: "auto",
  fatigueMin: 40,
  fatigueNotifiedCount: 0,
  sessionStartAt: Date.now(),
  sessionHeardCount: 0,
  sessionKeptCount: 0,
  filterGenre: "",
  filterScene: "",
  filterMinQuality: 45,
  taste: {
    genres: {},      // subgenre -> weight
    artists: {},     // normArtist -> weight
    decades: {},     // "2010s" -> weight
    sonicSum: [0, 0, 0, 0, 0],
    sonicWeight: 0
  },
  sp: {
    clientId: "",
    accessToken: "",
    refreshToken: "",
    expiresAt: 0,
    targetPlaylistId: "",
    playlists: [],
    connectMode: false,
    deviceId: "",
    deviceName: "",
    activePlayback: false,
    trackUri: "",
    durationMs: 0,
    positionMs: 0,
    isPlaying: false
  },
  wikiCache: new Map(),
  mbCache: new Map(),
  lbCache: new Map(),
  lrcCache: new Map(),
  albumCache: new Map(),
  digMode: "chain",
  isDigging: false,
  playStartedAt: 0,
  trackListenedSec: 0,
  currentPeakSec: 13
};

const engine = new SmartAudioEngine();

function showToast(msg, ms = 2400) {
  const el = $("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.style.display = "none"; }, ms);
}

// Rebuild taste model cleanly from kept/dropped tracks + live micro-signals
function rebuildTasteFromTracks() {
  const t = { genres: {}, artists: {}, decades: {}, sonicSum: [0,0,0,0,0], sonicWeight: 0 };
  for (const tr of STATE.tracks) {
    if (tr.kept) applyTasteDelta(t, tr, +1.0);
    else if (tr.dropped) applyTasteDelta(t, tr, -1.1);
    else if (tr.listenScore) applyTasteDelta(t, tr, tr.listenScore);
  }
  STATE.taste = t;
}

function applyTasteDelta(tasteObj, track, delta) {
  if (!track) return;
  const g = String(track.subgenre || track.genre || "OTHER");
  if (g) tasteObj.genres[g] = Number(((tasteObj.genres[g] || 0) + delta).toFixed(2));
  if (track.subgenre2) {
    tasteObj.genres[track.subgenre2] = Number(((tasteObj.genres[track.subgenre2] || 0) + delta * 0.45).toFixed(2));
  }
  const a = normStr(track.artist);
  if (a) tasteObj.artists[a] = Number(((tasteObj.artists[a] || 0) + delta * 1.2).toFixed(2));
  if (track.year && /^\d{4}$/.test(track.year)) {
    const dec = `${Math.floor(Number(track.year)/10)*10}s`;
    tasteObj.decades[dec] = Number(((tasteObj.decades[dec] || 0) + delta * 0.5).toFixed(2));
  }
  if (delta > 0 && Array.isArray(track.sonicVec)) {
    for (let i = 0; i < 5; i++) tasteObj.sonicSum[i] += track.sonicVec[i] * delta;
    tasteObj.sonicWeight += delta;
  } else if (delta < 0 && Array.isArray(track.sonicVec) && tasteObj.sonicWeight > 0) {
    // Only remove positive contribution when un-keeping; clamp >= 0
    for (let i = 0; i < 5; i++) {
      tasteObj.sonicSum[i] = Math.max(0, tasteObj.sonicSum[i] + track.sonicVec[i] * delta);
    }
    tasteObj.sonicWeight = Math.max(0, tasteObj.sonicWeight + delta);
  }
}

function getTasteCentroid() {
  if (STATE.taste.sonicWeight <= 0.1) return [0.55, 0.55, 0.45, 0.65, 0.60];
  return STATE.taste.sonicSum.map(v => Math.max(0.05, Math.min(0.95, v / STATE.taste.sonicWeight)));
}

function sonicSimilarity(v1, v2) {
  if (!v1 || !v2) return 0.5;
  let distSq = 0;
  for (let i = 0; i < 5; i++) {
    const d = (v1[i] || 0.5) - (v2[i] || 0.5);
    distSq += d * d;
  }
  // Max Euclidean dist in [0,1]^5 is sqrt(5) ~ 2.236
  return Math.max(0, 1 - Math.sqrt(distSq) / 1.65);
}

// Compute detailed Taste Match Score (0..99) + explanation
function calcTasteScore(track) {
  const g = track.subgenre || track.genre;
  const gW = STATE.taste.genres[g] || 0;
  const g2W = track.subgenre2 ? (STATE.taste.genres[track.subgenre2] || 0) : 0;
  const aW = STATE.taste.artists[normStr(track.artist)] || 0;
  const dec = (track.year && /^\d{4}$/.test(track.year)) ? `${Math.floor(Number(track.year)/10)*10}s` : "";
  const dW = dec ? (STATE.taste.decades[dec] || 0) : 0;

  // Adjacent genre affinity bonus
  let adjBonus = 0;
  const prof = SUBGENRE_PROFILES[g];
  if (prof && prof.adj) {
    for (const ag of prof.adj) {
      if ((STATE.taste.genres[ag] || 0) > 0) adjBonus += Math.min(2.5, STATE.taste.genres[ag]) * 0.18;
    }
  }

  // Normalize genre/artist affinities using smooth tanh
  const gNorm = Math.tanh((gW + g2W * 0.4 + adjBonus) / 5.5); // -1..+1
  const aNorm = Math.tanh(aW / 3.0);                           // -1..+1
  const dNorm = Math.tanh(dW / 4.0);                           // -1..+1
  const sSim = STATE.taste.sonicWeight > 0 ? sonicSimilarity(track.sonicVec, getTasteCentroid()) : 0.55;

  // Weighted raw score
  let score = 50
    + gNorm * 26
    + aNorm * 18
    + (sSim - 0.5) * 28
    + dNorm * 6
    + ((track.qualityScore || 55) - 55) * 0.16;

  score = Math.max(5, Math.min(99, Math.round(score)));

  const reasons = [];
  if (aW >= 1.2) reasons.push("好みアーティスト");
  if (gW >= 1.5) reasons.push(`好み:${g.split(" / ")[0]}`);
  else if (adjBonus >= 0.4) reasons.push(`隣接:${g.split(" / ")[0]}`);
  if (STATE.taste.sonicWeight > 0 && sSim >= 0.78) reasons.push(`音響近似${Math.round(sSim*100)}%`);
  if (!reasons.length) reasons.push(track.route || g.split(" / ")[0]);

  return { score, reasons, sSim };
}

// High-Precision DJ/Curator Flow Continuity (Sonic 5D + BPM Harmonic + LUFS + Acousticness + Arc)
function calcFlowScore(prev, cand) {
  if (!prev || !cand) return { flow: 50, label: "" };

  const pVec = prev.sonicVec || [0.55, 0.55, 0.45, 0.60, 0.60];
  const cVec = cand.sonicVec || [0.55, 0.55, 0.45, 0.60, 0.60];
  const sSim = sonicSimilarity(pVec, cVec);
  const eDiff = Math.abs(pVec[0] - cVec[0]);
  const acoDiff = Math.abs(pVec[2] - cVec[2]);
  const sameSub = prev.subgenre === cand.subgenre;
  const shareSub2 = !!(prev.subgenre2 && (prev.subgenre2 === cand.subgenre || prev.subgenre2 === cand.subgenre2));
  const isAdj = SUBGENRE_PROFILES[prev.subgenre]?.adj?.includes(cand.subgenre) ||
                SUBGENRE_PROFILES[cand.subgenre]?.adj?.includes(prev.subgenre);

  let flow = sSim * 44;

  // 1. Genre / scene bridge
  if (sameSub) flow += 16;
  else if (shareSub2) flow += 14;
  else if (isAdj) flow += 12;

  // 2. Estimated BPM / Tempo harmonic compatibility (supports half-time & double-time bridges!)
  const pBpm = prev.estBpm || GENRE_BASE_BPM[prev.subgenre] || 118;
  const cBpm = cand.estBpm || GENRE_BASE_BPM[cand.subgenre] || 118;
  const ratios = [cBpm / pBpm, (cBpm * 2) / pBpm, cBpm / (pBpm * 2)];
  const bestBpmDelta = Math.min(...ratios.map(r => Math.abs(1 - r)));
  let bpmLocked = false;
  if (bestBpmDelta <= 0.08) { flow += 17; bpmLocked = true; }
  else if (bestBpmDelta <= 0.16) { flow += 10; }
  else if (bestBpmDelta > 0.34) { flow -= Math.min(20, (bestBpmDelta - 0.34) * 45); }

  // 3. Mastering / LUFS loudness continuity (prevents ear shock between tracks)
  const lufsDiff = Math.abs(estimateTrackLufs(prev) - estimateTrackLufs(cand));
  if (lufsDiff <= 2.4) flow += 9;
  else if (lufsDiff > 5.5) flow -= (lufsDiff - 5.5) * 3.8;

  // 4. Organic/Acoustic texture & Instrumental continuity
  if (acoDiff > 0.48) flow -= (acoDiff - 0.48) * 34;
  if (!!prev.isInstrumental === !!cand.isInstrumental) flow += 5;

  // 5. Energy cliff guard + DJ Breathing Arc
  if (eDiff > 0.32) flow -= (eDiff - 0.32) * 58;
  let arcType = "";
  if (STATE.recentEnergies.length >= 3) {
    const avgE = STATE.recentEnergies.slice(-3).reduce((a,b)=>a+b, 0) / 3;
    const candE = cVec[0];
    if (avgE > 0.72 && candE >= 0.40 && candE <= 0.64) {
      flow += 14; arcType = "cooldown";
    } else if (avgE < 0.36 && candE >= 0.42 && candE <= 0.64) {
      flow += 11; arcType = "lift";
    } else if (eDiff <= 0.15) {
      flow += 5;
    }
  }

  // 6. Production Era continuity
  if (prev.year && cand.year) {
    const yDiff = Math.abs(Number(prev.year) - Number(cand.year));
    if (yDiff <= 5) flow += 6;
    else if (yDiff <= 10) flow += 3;
  }

  // 7. Anti-repeat artist guard
  if (normStr(prev.artist) === normStr(cand.artist)) flow -= 48;
  else if (STATE.recentArtists.slice(-4).includes(normStr(cand.artist))) flow -= 20;

  flow = Math.max(0, Math.min(99, Math.round(flow)));
  let label = "";
  if (arcType === "cooldown") label = `FLOW ${flow}%: クールダウン遷移`;
  else if (arcType === "lift") label = `FLOW ${flow}%: 緩やかリフト`;
  else if (bpmLocked && sSim >= 0.76) label = `FLOW ${flow}%: ~${cBpm}BPM同調`;
  else if (sameSub && sSim >= 0.76) label = `FLOW ${flow}%: 同系統・音圧均一`;
  else if (isAdj) label = `FLOW ${flow}%: ${prev.subgenre.split(" / ")[0]}→${cand.subgenre.split(" / ")[0]}`;
  else if (lufsDiff <= 2.4 && sSim >= 0.74) label = `FLOW ${flow}%: 質感・音圧接続`;
  else if (flow >= 62) label = `FLOW ${flow}%: 滑らか遷移`;
  return { flow, label };
}

function applyScenePreset(sceneKey) {
  if (!sceneKey || !SCENE_PRESETS[sceneKey]) {
    STATE.filterScene = "";
    STATE.filterGenre = "";
    STATE.filterMinQuality = 45;
    savePrefs();
    buildUpNextQueue(5);
    updateHeaderStats();
    showToast("シーンモードを解除しました（標準）");
    return;
  }
  const sc = SCENE_PRESETS[sceneKey];
  STATE.filterScene = sceneKey;
  STATE.filterGenre = "";
  STATE.chaos = sc.chaos;
  STATE.flowMode = sc.flowMode;
  STATE.normMode = sc.normMode;
  STATE.filterMinQuality = sc.minQuality;
  $("chaosSlider").value = STATE.chaos;
  engine.setNormMode(STATE.normMode);
  savePrefs();
  buildUpNextQueue(5);
  updateHeaderStats();
  showToast(`${sc.label} モードに切り替えました！`);
}

function getKeptTracksByGenre(genre = "") {
  return STATE.tracks.filter(t => {
    if (!t.kept || t.dropped) return false;
    if (genre && t.subgenre !== genre && t.subgenre2 !== genre) return false;
    return true;
  });
}

function getEligiblePool() {
  // KEPT Playlist Mode: exclusively draw from KEPT tracks (optionally split by genre!)
  if (STATE.playlistMode.active) {
    const allPl = getKeptTracksByGenre(STATE.playlistMode.genre);
    if (!allPl.length) return [];
    let unplayedInCycle = allPl.filter(t => !STATE.playlistMode.playedIds.has(t.id) && (!STATE.current || t.id !== STATE.current.id));
    if (!unplayedInCycle.length) {
      // Seamless cycle reset when every song in this KEPT genre has been played
      STATE.playlistMode.playedIds.clear();
      if (STATE.current) STATE.playlistMode.playedIds.add(STATE.current.id);
      unplayedInCycle = allPl.filter(t => !STATE.current || t.id !== STATE.current.id);
    }
    return unplayedInCycle.length ? unplayedInCycle : allPl;
  }

  const minQ = STATE.filterMinQuality || 0;
  const sc = STATE.filterScene ? SCENE_PRESETS[STATE.filterScene] : null;
  let pool = STATE.tracks.filter(t => {
    if (t.dropped) return false;
    if (STATE.current && t.id === STATE.current.id) return false;
    if (STATE.excludeKept && t.kept) return false;
    if (STATE.filterGenre && t.subgenre !== STATE.filterGenre && t.subgenre2 !== STATE.filterGenre) return false;
    if (sc) {
      if (sc.genres && !sc.genres.includes(t.subgenre) && !sc.genres.includes(t.subgenre2)) return false;
      if (sc.maxEnergy < 0.99 && (t.sonicVec?.[0] ?? 0.55) > sc.maxEnergy) return false;
    }
    if ((t.qualityScore || 50) < minQ) return false;
    return true;
  });
  // Fallback if filter too strict
  if (pool.length === 0) {
    pool = STATE.tracks.filter(t => !t.dropped && (!STATE.current || t.id !== STATE.current.id) && (!STATE.excludeKept || !t.kept));
  }
  if (pool.length === 0) {
    pool = STATE.tracks.filter(t => !t.dropped && (!STATE.current || t.id !== STATE.current.id));
  }
  return pool;
}

function rankCandidates(excludeIds = new Set()) {
  const pool = getEligiblePool().filter(t => !excludeIds.has(t.id));
  if (!pool.length) return [];

  const prev = STATE.current;

  // Dedicated KEPT Playlist Sequencing (FLOW DJ order or Shuffle)
  if (STATE.playlistMode.active) {
    const isFlowPl = STATE.playlistMode.order === "flow";
    const plGenreLbl = STATE.playlistMode.genre ? STATE.playlistMode.genre.split(" / ")[0] : "ALL KEPT";
    const scored = pool.map(tr => {
      const tasteInfo = { score: calcTasteScore(tr).score, reasons: [`KEPTプレイリスト (${plGenreLbl})`] };
      const flowInfo = isFlowPl ? calcFlowScore(prev, tr) : { flow: 50, label: `🔀 SHUFFLE: ${plGenreLbl}` };
      const candArtN = normStr(tr.artist);
      const prevArtN = prev ? normStr(prev.artist) : "";
      const sameArtPen = (prevArtN && prevArtN === candArtN) ? 55 : 0;
      const finalScore = isFlowPl
        ? (flowInfo.flow * 1.15 + (Math.random() - 0.5) * 8 - sameArtPen)
        : (Math.random() * 100 - sameArtPen);
      return { tr, finalScore, tasteInfo, flowInfo };
    });
    scored.sort((a, b) => b.finalScore - a.finalScore);
    return scored;
  }

  const chaos = STATE.chaos / 100;
  const radio = STATE.radioSeed;
  const now = Date.now();

  const scored = pool.map(tr => {
    const tasteInfo = calcTasteScore(tr);
    const flowInfo = STATE.flowMode ? calcFlowScore(prev, tr) : { flow: 50, label: "" };

    const isUnplayed = (tr.playedCount || 0) === 0;
    const hoursSincePlayed = tr.lastPlayedAt ? (now - tr.lastPlayedAt) / 3600000 : 999;
    const recencyPenalty = hoursSincePlayed < 2 ? 42 : (hoursSincePlayed < 24 ? 18 : 0);
    const artistKnown = (STATE.taste.artists[normStr(tr.artist)] || 0) > 0;
    const novelty = (isUnplayed ? 35 : 5) + (artistKnown ? 0 : 30) + ((tr.qualityScore || 45) * 0.52);
    const qualityBoost = ((tr.qualityScore || 45) - 45) * (0.42 + chaos * 0.55);

    let core = tasteInfo.score * (1 - chaos) + novelty * chaos;

    // v2.2.0: SEED (Track / Album / Playlist) x CHAOS mix weighting
    const seed = STATE.seedMode;
    if (seed) {
      const candArtN = normStr(tr.artist);
      const isSeedTrack = seed.trackIds && seed.trackIds.has(tr.id);
      const isSeedArtist = (seed.artists || []).some(sa => {
        const sn = normStr(sa);
        return sn && (sn === candArtN || candArtN.includes(sn) || sn.includes(candArtN));
      });
      const eraClose = seed.baseYear && tr.year && Math.abs(Number(seed.baseYear) - Number(tr.year)) <= 6;
      const seedTagMatch = String(tr.route || "").includes("SEED:");
      let seedAffinity = (isSeedTrack ? 48 : 0) + (isSeedArtist ? 36 : 0) + (seedTagMatch ? 24 : 0) + (eraClose ? 8 : 0);
      // Blend smoothly with CHAOS slider: low chaos sticks close to seed, high chaos opens wide discovery
      const seedWeight = Math.max(0.18, 0.86 - chaos * 0.68);
      core = (50 + seedAffinity) * seedWeight + core * (1 - seedWeight);
      if (isSeedTrack || isSeedArtist || seedTagMatch) {
        flowInfo.label = `SEED×CHAOS ${Math.round(chaos * 100)}%`;
      }
    }

    // Spotify-style Track Radio anchor weighting
    if (radio) {
      const rSim = sonicSimilarity(radio.sonicVec, tr.sonicVec);
      const sameSub = radio.subgenre === tr.subgenre;
      const isAdj = SUBGENRE_PROFILES[radio.subgenre]?.adj?.includes(tr.subgenre);
      let radioScore = rSim * 78 + (sameSub ? 28 : (isAdj ? 16 : -14));
      if (radio.year && tr.year && Math.abs(Number(radio.year) - Number(tr.year)) <= 8) radioScore += 7;
      core = radioScore * 0.72 + core * 0.28;
      if (sameSub || rSim >= 0.80) {
        flowInfo.label = `RADIO: ${Math.round(rSim * 100)}%近似`;
      }
    }

    // Stronger, cleaner FLOW weight when enabled
    const flowWeight = STATE.flowMode ? (0.62 - chaos * 0.20) : 0;
    const flowPart = flowInfo.flow * flowWeight;
    const jitter = (Math.random() - 0.5) * (radio ? 9 : (7 + chaos * 20));

    const candArtN = normStr(tr.artist);
    const prevArtN = prev ? normStr(prev.artist) : "";
    const isSamePrev = prevArtN && (prevArtN === candArtN || prevArtN.includes(candArtN) || candArtN.includes(prevArtN));
    const isRecentArt = STATE.recentArtists.slice(-6).some(ra => ra === candArtN || (ra.length >= 4 && (ra.includes(candArtN) || candArtN.includes(ra))));
    const sameArtPen = isSamePrev ? 65 : (isRecentArt ? 42 : 0);

    const finalScore = core + flowPart + qualityBoost + jitter - recencyPenalty - sameArtPen;
    return { tr, finalScore, tasteInfo, flowInfo };
  });

  scored.sort((a, b) => b.finalScore - a.finalScore);
  return scored;
}

async function startKeptPlaylist(genre = "", order = "flow", startTrack = null) {
  const list = getKeptTracksByGenre(genre);
  if (!list.length) {
    showToast("このジャンルにKEPT済みの曲がありません");
    return;
  }
  STATE.radioSeed = null;
  STATE.playlistMode = { active: true, genre, order, playedIds: new Set() };
  STATE.upNextQueue = [];
  closeModal("basketModal");
  const gLbl = genre ? genre.split(" / ")[0] : "ALL KEPT";
  const ordLbl = order === "flow" ? "FLOW順" : "シャッフル";
  showToast(`KEPTプレイリスト開始: ${gLbl} (${list.length}曲 / ${ordLbl})`, 2600);
  if (startTrack) {
    STATE.playlistMode.playedIds.add(startTrack.id);
    await loadTrack({ tr: startTrack, tasteInfo: { score: calcTasteScore(startTrack).score, reasons: [`KEPTプレイリスト (${gLbl})`] }, flowInfo: { flow: 80, label: `${ordLbl}` } }, true);
  } else {
    await goNext(true);
  }
}

function stopKeptPlaylist() {
  if (!STATE.playlistMode.active) return;
  STATE.playlistMode = { active: false, genre: "", order: "flow", playedIds: new Set() };
  buildUpNextQueue(5);
  updateHeaderStats();
  renderPcSidebar();
  showToast("通常ディグモードに戻りました");
}

function buildUpNextQueue(count = 5) {
  const ranked = rankCandidates();
  const prevArtCheck = STATE.current ? normStr(STATE.current.artist) : "";
  const picks = [];
  const usedArts = new Set(prevArtCheck ? [prevArtCheck] : []);
  const usedIds = new Set();

  for (const item of ranked) {
    if (picks.length >= count) break;
    const aN = normStr(item.tr.artist);
    if (usedIds.has(item.tr.id)) continue;
    if (Array.from(usedArts).some(ua => ua === aN || (ua.length >= 3 && aN.length >= 3 && (ua.includes(aN) || aN.includes(ua))))) continue;
    usedArts.add(aN);
    usedIds.add(item.tr.id);
    picks.push(item);
  }
  if (!picks.length && ranked.length) picks.push(...ranked.slice(0, count));
  STATE.upNextQueue = picks;

  // Preload next 2 artworks in background for Apple Music / Spotify instant cover switching!
  for (const p of picks.slice(0, 2)) {
    if (p?.tr?.cover) {
      const pre = new Image();
      pre.src = p.tr.cover;
    }
  }
  return picks;
}

function pickNextTrack() {
  while (STATE.freshDigQueue && STATE.freshDigQueue.length > 0) {
    const tr = STATE.freshDigQueue.shift();
    if (tr && !tr.dropped && (!STATE.current || tr.id !== STATE.current.id)) {
      const tasteInfo = calcTasteScore(tr);
      const rem = STATE.freshDigQueue.length;
      const lbl = STATE.freshDigLabel ? `${STATE.freshDigLabel} (残${rem})` : `NEW DIG (残${rem})`;
      return { tr, tasteInfo, flowInfo: { label: lbl, score: 100 } };
    }
  }
  if (STATE.upNextQueue.length > 0) {
    const next = STATE.upNextQueue.shift();
    if (next && next.tr && !next.tr.dropped && (!STATE.current || next.tr.id !== STATE.current.id)) {
      return next;
    }
  }
  const picks = buildUpNextQueue(5);
  return picks.shift() || null;
}

/* =========================================================================
   5. PLAYBACK, UI RENDERING & KEPT TOGGLE
   ========================================================================= */


function digLog(line) {
  const box = $("digLog");
  const div = document.createElement("div");
  div.textContent = `> ${line}`;
  box.appendChild(div);
  box.parentElement.scrollTop = box.parentElement.scrollHeight;
}

function setDigProgress(head, pct) {
  $("digProgHead").textContent = head;
  $("digProgPct").textContent = `${Math.round(pct)}%`;
  $("digProgFill").style.width = `${Math.min(100, Math.round(pct))}%`;
}


function getSeedsForIndieMode(keyword) {
  const kwL = normStr(keyword);
  if (!kwL) {
    // Pick 8 random high-quality indie artists across diverse scenes
    const shuffled = [...QUALITY_INDIE_SEEDS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 8);
  }
  // If user typed a genre keyword, map to high-quality curated artists in that genre!
  for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
    if (normStr(sub).includes(kwL) || cfg.kw.some(k => kwL.includes(k) || k.includes(kwL))) {
      const picks = [...cfg.artists].sort(() => Math.random() - 0.5).slice(0, 8);
      return [keyword, ...picks];
    }
  }
  return [keyword];
}

async function runAutoDig(overrideIndieRandom = false) {
  if (STATE.isDigging) return;
  const mode = overrideIndieRandom ? "indie" : STATE.digMode;
  const kw = overrideIndieRandom ? "" : $("digKeyword").value.trim();
  const target = Number($("digCount").value) || 60;
  const region = $("digRegion").value || "JP";
  const qualityOn = $("chkQualityFilter").checked;

  if (!kw && mode !== "indie") {
    showToast("キーワードを入力するか「良質インディーおまかせ」を押してください");
    return;
  }

  STATE.isDigging = true;
  $("btnStartDig").disabled = true;
  $("btnChaosIndieDig").disabled = true;
  $("digProgBox").classList.remove("is-hidden");
  $("digLog").innerHTML = "";
  setDigProgress("探索開始...", 4);

  const existingIds = new Set(STATE.tracks.map(t => t.id));
  const added = [];
  const countries = region === "MIX" ? ["JP", "US"] : [region];

  try {
    // v2.3.0: Route Vocaloid / synth-voice queries directly through VocaDB (never raw iTunes/Wiki noise)
    const useVocaDbRoute = mode === "vocacolle" || (mode !== "ost" && kw && typeof isVocaloidQuery === "function" && isVocaloidQuery(kw));
    if (useVocaDbRoute) {
      const vq = kw || "ボカコレ2025冬";
      digLog(`VocaDB 主導ルートでオリジナルボカロ曲を検索中: ${vq}`);
      setDigProgress(`VocaDB オリジナル曲を取得中: ${vq}`, 20);
      const songs = await fetchVocaDbSongs(vq, Math.min(60, target));
      digLog(`VocaDBから ${songs.length}件ヒット → 厳密照合で試聴音源＆MV紐づけ中...`);
      let skippedVoca = 0;
      for (let i = 0; i < songs.length && added.length < target; i++) {
        setDigProgress(`収録処理中 (${added.length}/${target}): ${songs[i].defaultName || ""}`, 25 + (i / Math.max(1, songs.length)) * 70);
        const tr = vocadbSongToTrack(songs[i], `VocaDB: ${vq}`);
        if (!tr || existingIds.has(tr.id)) continue;
        const relCheck = scoreTrackRelevance(tr, { mode, seedQuery: vq, isVocaloidRoute: true });
        if (!relCheck.pass) { skippedVoca++; continue; }
        // Opportunistically attach strict-matched iTunes 30s preview for first 18 tracks
        if (i < 18) {
          const hit = await fetchItunesExactTrack(tr.artist, tr.title, "JP");
          if (hit) {
            tr.previewUrl = hit.previewUrl;
            if (hit.artworkUrl100) tr.cover = hit.artworkUrl100.replace("100x100bb", "600x600bb");
          }
        }
        existingIds.add(tr.id);
        added.push(tr);
      }
      if (added.length > 0) {
        await dbPutMany(STATE.db, "tracks", added);
        STATE.tracks.push(...added);
        STATE.filterGenre = "";
        STATE.freshDigQueue = [...added];
        STATE.freshDigLabel = `VOCADB: ${vq}`;
        STATE.upNextQueue = [];
        updateHeaderStats();
      }
      setDigProgress(`完了! VocaDBオリジナル曲 +${added.length}曲を追加 (除外: ${skippedVoca}件)`, 100);
      showToast(`VocaDB オリジナル曲 +${added.length}曲を追加しました！`);
      if (added.length > 0) {
        if (typeof closeModal === "function") closeModal("autoDigModal");
        await goNext(true);
      } else if (!STATE.current && STATE.tracks.length > 0) {
        await goNext(false);
      }
      return;
    }

    let queries = [];
    const seenQ = new Set();
    const pushQ = (q, artistOnly, route) => {
      const k = normStr(q);
      if (!k || seenQ.has(k)) return;
      seenQ.add(k);
      queries.push({ q, artistOnly: !!artistOnly, route });
    };

    if (mode === "indie") {
      const seeds = getSeedsForIndieMode(kw);
      digLog(`良質インディーシード選定: ${seeds.slice(0, 5).join(" / ")}...`);
      for (const s of seeds) pushQ(s, true, kw ? `良質探索(${kw}) → ${s}` : `良質インディー厳選: ${s}`);
    } else if (mode === "artist") {
      pushQ(kw, true, `アーティスト深掘り: ${kw}`);
      const [lbSim, mbRel] = await Promise.all([
        fetchListenBrainzSimilar(kw),
        fetchMusicBrainzRelatedArtists(kw)
      ]);
      if (mbRel.length) {
        digLog(`MusicBrainz 関連/メンバー ${mbRel.length}組: ${mbRel.slice(0, 4).join(" / ")}`);
        for (const r of mbRel.slice(0, 5)) pushQ(r, true, `MB関連(${kw}) → ${r}`);
      }
      if (lbSim.length) {
        digLog(`ListenBrainz 類似 ${lbSim.length}組: ${lbSim.slice(0, 4).join(" / ")}`);
        for (const s of lbSim.slice(0, 5)) pushQ(s, true, `LB類似(${kw}) → ${s}`);
      }
    } else if (mode === "ost") {
      pushQ(`${kw} original soundtrack`, false, `劇伴・作品掘り: ${kw}`);
      pushQ(`${kw} soundtrack`, false, `劇伴・サントラ: ${kw}`);
      const mbRel = await fetchMusicBrainzRelatedArtists(kw);
      if (mbRel.length) {
        digLog(`MusicBrainz 関連作曲家 ${mbRel.length}組取得`);
        for (const r of mbRel.slice(0, 5)) pushQ(r, true, `作品文脈(${kw}) → ${r}`);
      }
    } else {
      // chain mode: artistId-first + curated exact-token peers + ListenBrainz + MusicBrainz (zero Wikipedia link spray)
      pushQ(kw, true, `文脈起点: ${kw}`);
      const kwL = normStr(kw);
      for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
        if (cfg.artists.some(a => artistMatchesDictEntry(kw, a)) || cfg.kw.some(k => kwL === normStr(k))) {
          const samePeers = cfg.artists.filter(a => normStr(a) !== kwL).sort(() => Math.random() - 0.5).slice(0, 4);
          for (const p of samePeers) pushQ(p, true, `シーン連鎖(${sub.split(" / ")[0]}) → ${p}`);
          for (const adj of (cfg.adj || []).slice(0, 2)) {
            const adjA = SUBGENRE_PROFILES[adj]?.artists || [];
            if (adjA.length) {
              const pick = adjA[Math.floor(Math.random() * adjA.length)];
              pushQ(pick, true, `隣接文脈(${adj.split(" / ")[0]}) → ${pick}`);
            }
          }
          break;
        }
      }
      const [lbSim, mbRel] = await Promise.all([
        fetchListenBrainzSimilar(kw),
        fetchMusicBrainzRelatedArtists(kw)
      ]);
      if (lbSim.length) {
        digLog(`ListenBrainz 実リスナー類似 ${lbSim.length}組: ${lbSim.slice(0, 4).join(" / ")}`);
        for (const s of lbSim.slice(0, 6)) pushQ(s, true, `ListenBrainz類似(${kw}) → ${s}`);
      }
      if (mbRel.length) {
        digLog(`MusicBrainz 関連アーティスト ${mbRel.length}組: ${mbRel.slice(0, 4).join(" / ")}`);
        for (const r of mbRel.slice(0, 5)) pushQ(r, true, `MB関連(${kw}) → ${r}`);
      }
      // If artist-only returned no related hits (e.g. generic mood/genre keyword), allow one song-level search
      if (queries.length <= 1) pushQ(kw, false, `キーワード探索: ${kw}`);
    }

    let skippedLowQ = 0;
    const perQueryCap = Math.max(6, Math.ceil(target / Math.max(3, queries.length)) + 3);

    for (let qi = 0; qi < queries.length && added.length < target; qi++) {
      const item = queries[qi];
      const country = countries[qi % countries.length];
      setDigProgress(`新規発掘中 (${added.length}/${target}曲): ${item.q}`, 10 + (added.length / target) * 85);

      const rawSongs = await fetchItunesSongs(item.q, country, 25, !!item.artistOnly);
      let gotHere = 0;
      for (const rs of rawSongs) {
        if (added.length >= target || gotHere >= perQueryCap) break;
        if (!rs.previewUrl) continue;
        const t = normalizeIncomingTrack(rs, item.route);
        if (!t || existingIds.has(t.id)) continue;
        const gate = scoreTrackRelevance(t, {
          mode,
          seedQuery: kw,
          expectedArtist: item.artistOnly ? item.q : "",
          isVocaloidRoute: false
        });
        if (!gate.pass) { skippedLowQ++; continue; }
        if (qualityOn && isLowQualityTrack(t)) { skippedLowQ++; continue; }
        if (mode === "indie" && qualityOn && (t.qualityScore || 0) < 48) { skippedLowQ++; continue; }
        existingIds.add(t.id);
        added.push(t);
        gotHere++;
      }
      if (gotHere > 0) digLog(`${item.q}: +${gotHere}曲`);
      await new Promise(r => setTimeout(r, 140));
    }

    if (added.length > 0) {
      await dbPutMany(STATE.db, "tracks", added);
      STATE.tracks.push(...added);
      if (STATE.filterGenre) {
        STATE.filterGenre = "";
        digLog("※ 絞り込みフィルタを自動解除し、新規曲を再生対象に含めました");
      }
      // Prioritize exact keyword matches at the front of the fresh search queue
      const kwN = normStr(kw);
      const sortedFresh = [...added].sort((a, b) => {
        if (!kwN) return (b.qualityScore || 0) - (a.qualityScore || 0);
        const aExact = normStr(a.artist).includes(kwN) || normStr(a.title).includes(kwN) ? 1 : 0;
        const bExact = normStr(b.artist).includes(kwN) || normStr(b.title).includes(kwN) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
        return (b.qualityScore || 0) - (a.qualityScore || 0);
      });
      STATE.freshDigQueue = sortedFresh;
      STATE.freshDigLabel = kw ? `SEARCH: ${kw}` : "FRESH DIG";
      STATE.upNextQueue = [];
      updateHeaderStats();
    }
    setDigProgress(`完了! +${added.length}曲追加 (品質フィルタ除外: ${skippedLowQ}件)`, 100);
    showToast(`+${added.length}曲を追加しました${kw ? `（${kw} を先頭にセット）` : ""}`);
    if (added.length > 0) {
      if (typeof closeModal === "function") closeModal("autoDigModal");
      await goNext(true);
    } else if (!STATE.current && STATE.tracks.length > 0) {
      await goNext(false);
    }
  } finally {
    STATE.isDigging = false;
    $("btnStartDig").disabled = false;
    $("btnChaosIndieDig").disabled = false;
    $("btnNewReleaseDig").disabled = false;
  }
}

async function runFavoriteNewReleaseCheck() {
  if (STATE.isDigging) return;
  // Pick top 10 favorite artists from taste + KEPT tracks
  const artWeights = new Map();
  for (const t of STATE.tracks) {
    if (t.kept && !t.dropped) artWeights.set(t.artist, (artWeights.get(t.artist) || 0) + 3);
  }
  for (const [aN, w] of Object.entries(STATE.taste.artists || {})) {
    if (w > 0.5) {
      const match = STATE.tracks.find(x => normStr(x.artist) === aN);
      if (match) artWeights.set(match.artist, (artWeights.get(match.artist) || 0) + w);
    }
  }
  const topArtists = Array.from(artWeights.entries()).sort((a,b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
  if (!topArtists.length) {
    showToast("まずは好みの曲をいくつかKEEPしてから新譜チェックをお試しください");
    return;
  }

  STATE.isDigging = true;
  $("btnStartDig").disabled = true;
  $("btnChaosIndieDig").disabled = true;
  $("btnNewReleaseDig").disabled = true;
  $("digProgBox").classList.remove("is-hidden");
  $("digLog").innerHTML = "";
  const minYear = new Date().getFullYear() - 1;
  setDigProgress(`好み上位 ${topArtists.length}組の新譜 (${minYear}年〜) を巡回中...`, 5);
  digLog(`対象アーティスト: ${topArtists.join(" / ")}`);

  const existingIds = new Set(STATE.tracks.map(t => t.id));
  const added = [];

  try {
    for (let i = 0; i < topArtists.length; i++) {
      const art = topArtists[i];
      setDigProgress(`新譜チェック (${i + 1}/${topArtists.length}): ${art}`, 10 + ((i + 1) / topArtists.length) * 85);
      const raw = await fetchItunesSongs(art, "JP", 25, true);
      let got = 0;
      for (const rs of raw) {
        if (!rs.previewUrl) continue;
        const yr = rs.releaseDate ? Number(String(rs.releaseDate).slice(0, 4)) : 0;
        if (yr < minYear) continue;
        const tr = normalizeIncomingTrack(rs, `新譜チェック(${yr}): ${art}`);
        if (!tr || existingIds.has(tr.id) || isLowQualityTrack(tr)) continue;
        existingIds.add(tr.id);
        added.push(tr);
        got++;
        if (got >= 5) break;
      }
      if (got > 0) digLog(`🆕 ${art}: +${got}曲 (${minYear}年以降)`);
      await new Promise(r => setTimeout(r, 150));
    }
    if (added.length) {
      await dbPutMany(STATE.db, "tracks", added);
      STATE.tracks.push(...added);
      buildUpNextQueue(5);
      updateHeaderStats();
      setDigProgress(`完了! 好みアーティストの新譜 +${added.length}曲を追加`, 100);
      showToast(`🆕 新譜 +${added.length}曲を発見・追加しました！`, 3200);
    } else {
      setDigProgress(`完了! ${minYear}年以降の未収録新譜はありませんでした`, 100);
      showToast(`${minYear}年以降の未収録新譜は見つかりませんでした`);
    }
  } finally {
    STATE.isDigging = false;
    $("btnStartDig").disabled = false;
    $("btnChaosIndieDig").disabled = false;
    $("btnNewReleaseDig").disabled = false;
  }
}

/* =========================================================================
   9. SPOTIFY PKCE CONNECTION & PLAYLIST SYNC
   ========================================================================= */

