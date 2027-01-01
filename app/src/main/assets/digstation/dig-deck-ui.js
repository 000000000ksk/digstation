/* =========================================================
   DIGSTATION v2.0 — Deck UI & Hardware Interaction Layer
   Minimal 2-Row Dock, Collapsible TUNER Sheet, 3D Flip,
   Swipe Physics, Spotify PKCE & Android Bridge Callbacks
   ========================================================= */

function buildWaveformForTrack(tr, peakSec = 13, dur = 30) {
  return buildWaveformInto($("waveformBars"), tr, peakSec, dur, "wf-bar");
}

function updateWaveformProgress(ratio) {
  updateWaveformBars($("waveformBars"), ratio, "played");
}


function toggleMenuTree(forceOpen) {
  const drawer = $("menuTreeDrawer");
  const bg = $("menuTreeBackdrop");
  const btn = $("btnMenuTree");
  if (!drawer) return;
  const next = typeof forceOpen === "boolean" ? forceOpen : !drawer.classList.contains("open");
  drawer.classList.toggle("open", next);
  if (bg) bg.classList.toggle("open", next);
  if (btn) btn.classList.toggle("active", next);
  hapticTap("light");
}

function toggleTunerSheet(forceOpen) {
  const next = typeof forceOpen === "boolean" ? forceOpen : !STATE.tunerOpen;
  STATE.tunerOpen = next;
  const sheet = $("tunerSheet");
  const btn = $("btnTuner");
  if (sheet) sheet.classList.toggle("open", next);
  if (btn) btn.classList.toggle("active", next);
  hapticTap("light");
}

window.digOnSpotifyCallback = function (code) {
  if (!code) return;
  window.__DIG_PENDING_SP_CODE = String(code);
  if (window.__DIG_BOOTED) {
    handleSpotifyCallback(String(code));
  }
};

window.digOnAndroidBack = function () {
  const openModalEl = document.querySelector(".modal.open, .modal-backdrop.open");
  if (openModalEl) {
    closeModal(openModalEl.id);
    return true;
  }
  if ($("menuTreeDrawer") && $("menuTreeDrawer").classList.contains("open")) {
    toggleMenuTree(false);
    return true;
  }
  if (STATE.embedOpen) {
    closeEmbedPlayer();
    return true;
  }
  if (STATE.tunerOpen) {
    toggleTunerSheet(false);
    return true;
  }
  if (STATE.isFlipped) {
    STATE.isFlipped = false;
    if ($("cardRotator")) $("cardRotator").classList.remove("flipped");
    return true;
  }
  return false;
};


function updateMediaSession(tr) {
  if (!("mediaSession" in navigator) || !tr) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: tr.title || "DIGSTATION",
      artist: tr.artist || "",
      album: `${tr.subgenre || ""} ${tr.album ? "// " + tr.album : ""}`.trim(),
      artwork: tr.cover ? [
        { src: tr.cover, sizes: "512x512", type: "image/jpeg" }
      ] : []
    });
    navigator.mediaSession.setActionHandler("play", () => { if (engine.audio.paused) $("btnPlay").click(); });
    navigator.mediaSession.setActionHandler("pause", () => { if (!engine.audio.paused) $("btnPlay").click(); });
    navigator.mediaSession.setActionHandler("nexttrack", () => animateCardExit("right", () => goNext(true)));
    navigator.mediaSession.setActionHandler("previoustrack", () => goPrevTrack());
    navigator.mediaSession.setActionHandler("seekto", (det) => {
      if (typeof det.seekTime === "number") jumpAudioTo(det.seekTime);
    });
  } catch (_) {}
}

/* --- Multi-Source Media Parser & VocaDB (YouTube / NicoNico / ボカコレ) --- */

async function resolveExternalVideoForTrack(tr) {
  if (!tr || (tr.ytId && tr.nicoId)) return tr;
  try {
    const items = await fetchVocaDbSongs(`${tr.title} ${tr.artist}`, 5);
    const tN = normStr(tr.title);
    const hit = items.find(s => normStr(s.defaultName || s.name).includes(tN) || tN.includes(normStr(s.defaultName || s.name))) || items[0];
    if (hit && Array.isArray(hit.pvs)) {
      const yt = hit.pvs.find(p => !p.disabled && p.service === "Youtube");
      const nico = hit.pvs.find(p => !p.disabled && p.service === "NicoNicoDouga");
      let changed = false;
      if (!tr.ytId && yt?.pvId) { tr.ytId = yt.pvId; changed = true; }
      if (!tr.nicoId && nico?.pvId) { tr.nicoId = nico.pvId; changed = true; }
      if (changed && STATE.db) dbPut(STATE.db, "tracks", tr).catch(() => {});
    }
  } catch (_) {}
  return tr;
}

function closeEmbedPlayer() {
  STATE.embedOpen = false;
  $("embedOverlay").classList.add("is-hidden");
  $("embedStage").innerHTML = "";
  $("btnMvToggle").classList.remove("mv-on");
}

async function openEmbedPlayer(preferredSrc = null) {
  const tr = STATE.current;
  if (!tr) return;
  try { engine.audio.pause(); } catch (_) {}

  STATE.embedOpen = true;
  $("embedOverlay").classList.remove("is-hidden");
  $("btnMvToggle").classList.add("mv-on");
  $("embedStage").innerHTML = `<div class="embed-fallback">公式MV / ニコニコ動画ソースを検索中...</div>`;

  // Auto-resolve YouTube / NicoNico IDs via VocaDB if missing
  if (!tr.ytId && !tr.nicoId) {
    await resolveExternalVideoForTrack(tr);
  }
  if (!STATE.embedOpen || STATE.current?.id !== tr.id) return;

  // Auto-pick best available tab
  let src = preferredSrc;
  if (!src) {
    if (tr.ytId) src = "yt";
    else if (tr.nicoId) src = "nico";
    else if (tr.scUrl) src = "sc";
    else if (tr.spotifyUri) src = "sp";
    else src = "yt";
  }
  STATE.embedSrc = src;
  renderEmbedStage(tr, src);
}

function renderEmbedStage(tr, src) {
  $("embedTabs").querySelectorAll(".emb-tab").forEach(b => {
    b.classList.toggle("active", b.dataset.esrc === src);
  });
  const stage = $("embedStage");
  const qEnc = encodeURIComponent(`${tr.artist} ${tr.title}`);

  if (src === "yt" && tr.ytId) {
    stage.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(tr.ytId)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    return;
  }
  if (src === "nico" && tr.nicoId) {
    stage.innerHTML = `<iframe src="https://embed.nicovideo.jp/watch/${encodeURIComponent(tr.nicoId)}?oldScript=0&from=0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    return;
  }
  if (src === "sp" && tr.spotifyUri) {
    const spId = String(tr.spotifyUri).split(":").pop();
    if (spId) {
      stage.innerHTML = `<iframe src="https://open.spotify.com/embed/track/${encodeURIComponent(spId)}?utm_source=generator&theme=0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
      return;
    }
  }
  if (src === "sc") {
    if (tr.scUrl) {
      stage.innerHTML = `<iframe src="https://w.soundcloud.com/player/?url=${encodeURIComponent(tr.scUrl)}&color=%23facc15&auto_play=true&visual=true" allow="autoplay"></iframe>`;
      return;
    }
    stage.innerHTML = `
      <div class="embed-fallback">
        <div class="mono" style="color:var(--orange);font-weight:900">SOUNDCLOUD / BANDCAMP インディー試聴</div>
        <div>検索して SoundCloud の曲URLを貼るとこの場で埋込再生できます。</div>
        <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap">
          <a class="j-btn" style="text-decoration:none;border-color:var(--orange);color:var(--orange)" href="https://soundcloud.com/search?q=${qEnc}" target="_blank" rel="noopener">SoundCloud検索 ↗</a>
          <a class="j-btn" style="text-decoration:none;border-color:var(--cyan);color:var(--cyan)" href="https://bandcamp.com/search?q=${qEnc}" target="_blank" rel="noopener">Bandcamp検索 ↗</a>
        </div>
        <div style="display:flex;gap:5px;margin-top:4px">
          <input type="text" id="bindEmbedInput" placeholder="https://soundcloud.com/... を貼付" style="padding:6px 8px;font-size:11px">
          <button id="btnBindEmbed" class="btn-o" style="padding:6px 8px;font-size:10px" type="button">再生</button>
        </div>
      </div>`;
    const bscIn = $("bindEmbedInput");
    const bsc = $("btnBindEmbed");
    if (bscIn && bsc) {
      bscIn.addEventListener("keydown", (e) => { if (e.key === "Enter") bsc.click(); });
    }
    if (bsc) {
      bsc.onclick = async () => {
        const parsed = parseExternalMediaUrl($("bindEmbedInput").value);
        if (!parsed || parsed.type !== "sc") { showToast("SoundCloud のURLを貼ってください"); return; }
        tr.scUrl = parsed.id;
        await dbPut(STATE.db, "tracks", tr);
        renderEmbedStage(tr, "sc");
        showToast("SoundCloud URLを紐づけました！");
      };
    }
    return;
  }

  // Fallback drawer with 1-tap search + direct paste to bind URL/ID to this track!
  const label = src === "yt" ? "YouTube" : (src === "nico" ? "ニコニコ動画" : "Spotify");
  stage.innerHTML = `
    <div class="embed-fallback">
      <div class="mono" style="color:var(--yellow);font-weight:900">${escHtml(label)} の直接IDが未登録です</div>
      <div>下のボタンから検索するか、YouTube URL / ニコニコの sm番号 を貼るとこの場でフル尺埋込再生できます。</div>
      <div style="display:flex;gap:5px;justify-content:center;flex-wrap:wrap">
        <a class="j-btn" style="text-decoration:none;border-color:var(--red);color:#fca5a5" href="https://www.youtube.com/results?search_query=${qEnc}" target="_blank" rel="noopener">YouTube検索 ↗</a>
        <a class="j-btn" style="text-decoration:none;border-color:#e4e4e7;color:#e4e4e7" href="https://www.nicovideo.jp/search/${qEnc}" target="_blank" rel="noopener">ニコニコ検索 ↗</a>
        <a class="j-btn" style="text-decoration:none;border-color:var(--green);color:var(--green)" href="https://open.spotify.com/search/${qEnc}" target="_blank" rel="noopener">Spotify検索 ↗</a>
      </div>
      <div style="display:flex;gap:5px;margin-top:4px">
        <input type="text" id="bindEmbedInput" placeholder="YouTube URL or sm番号を貼付" style="padding:6px 8px;font-size:11px">
        <button id="btnBindEmbed" class="btn-y" style="padding:6px 8px;font-size:10px" type="button">再生</button>
      </div>
    </div>`;

  const bindIn = $("bindEmbedInput");
  const bindBtn = $("btnBindEmbed");
  if (bindIn && bindBtn) {
    bindIn.addEventListener("keydown", (e) => { if (e.key === "Enter") bindBtn.click(); });
  }
  if (bindBtn) {
    bindBtn.onclick = async () => {
      const parsed = parseExternalMediaUrl($("bindEmbedInput").value);
      if (!parsed) { showToast("YouTube URL または sm番号 を入力してください"); return; }
      if (parsed.type === "yt") tr.ytId = parsed.id;
      if (parsed.type === "nico") tr.nicoId = parsed.id;
      if (parsed.type === "sc") tr.scUrl = parsed.id;
      await dbPut(STATE.db, "tracks", tr);
      STATE.embedSrc = parsed.type;
      renderEmbedStage(tr, parsed.type);
      showToast("動画IDを紐づけて再生しました！");
    };
  }
}

function updateHeaderStats() {
  const active = STATE.tracks.filter(t => !t.dropped);
  const kept = active.filter(t => t.kept);
  const unplayed = active.filter(t => (t.playedCount || 0) === 0 && (!STATE.excludeKept || !t.kept));

  if ($("unplayedCnt")) $("unplayedCnt").textContent = String(active.length);
  if ($("stockPill")) $("stockPill").title = `STOCK ${active.length} / 未聴 ${unplayed.length}`;
  if ($("bCount")) $("bCount").textContent = String(kept.length);

  const c = STATE.chaos;
  $("chaosValLabel").textContent = `CHAOS: ${c}%`;
  const nextPeek = STATE.upNextQueue[0]?.tr;
  let modeTxt = nextPeek ? `UP NEXT: ${nextPeek.title} / ${nextPeek.artist}` : "BALANCED DIG";
  const plPill = $("btnPlModePill");
  if (STATE.playlistMode.active) {
    const gLbl = STATE.playlistMode.genre ? STATE.playlistMode.genre.split(" / ")[0] : "ALL";
    const totalPl = getKeptTracksByGenre(STATE.playlistMode.genre).length;
    if (plPill) { plPill.classList.remove("is-hidden"); plPill.textContent = `${gLbl}(${totalPl}) ✕`; }
    modeTxt = nextPeek ? `NEXT: ${nextPeek.title} / ${nextPeek.artist}` : "KEPT PLAYLIST";
  } else {
    if (plPill) plPill.classList.add("is-hidden");
    if (STATE.seedMode) modeTxt = `SEED[${STATE.seedMode.label}] · CHAOS ${c}% → ${nextPeek ? nextPeek.title : "..."}`;
    else if (STATE.radioSeed) modeTxt = `RADIO(${STATE.radioSeed.artist}) → ${nextPeek ? nextPeek.title : "..."}`;
    else if (STATE.filterScene && SCENE_PRESETS[STATE.filterScene]) modeTxt = `${SCENE_PRESETS[STATE.filterScene].label} → ${nextPeek ? nextPeek.title : "..."}`;
    else if (STATE.filterGenre) modeTxt = `[${STATE.filterGenre.split(" / ")[0]}] ${modeTxt}`;
  }
  $("nextModeLabel").textContent = modeTxt;

  if ($("btnFilter")) $("btnFilter").classList.toggle("sw-cyan-on", !!(STATE.filterGenre || STATE.filterScene || STATE.filterMinQuality >= 65));
  if ($("btnFlowToggle")) {
    $("btnFlowToggle").classList.toggle("sw-cyan-on", !!STATE.flowMode);
    let m = $("btnFlowToggle").querySelector(".tree-item-meta");
    if (!m) { m = document.createElement("span"); m.className = "tree-item-meta"; $("btnFlowToggle").appendChild(m); }
    m.textContent = STATE.flowMode ? "ON" : "OFF";
  }
  if ($("btnRadioToggle")) {
    $("btnRadioToggle").classList.toggle("sw-cyan-on", !!STATE.radioSeed);
    let m = $("btnRadioToggle").querySelector(".tree-item-meta");
    if (!m) { m = document.createElement("span"); m.className = "tree-item-meta"; $("btnRadioToggle").appendChild(m); }
    m.textContent = STATE.radioSeed ? "ON" : "OFF";
  }
  $("btnPrevTrack").disabled = STATE.history.length === 0;
  const hasMv = !!(STATE.current && (STATE.current.ytId || STATE.current.nicoId));
  $("btnMvToggle").classList.toggle("mv-has", hasMv && !STATE.embedOpen);
  $("btnMvToggle").textContent = STATE.current?.nicoId ? "ニコ/MV" : "MV";
  $("btnAutoHook").textContent = STATE.autoHook ? "HOOK: ON" : "HOOK: OFF";
  $("btnAutoHook").className = `j-btn ${STATE.autoHook ? "hook-on" : ""}`;

  const comp = engine.calcCompensation(STATE.current);
  let normLbl = "NORM: OFF";
  let normCls = "j-btn";
  if (STATE.normMode === "auto") {
    const dbStr = comp.gainDb < 0 ? `${comp.gainDb.toFixed(1)}dB` : "0dB";
    normLbl = engine.corsMode === "ok" ? `DSP ${dbStr}` : `NORM ${dbStr}`;
    normCls = `j-btn ${engine.corsMode === "ok" ? "norm-on" : "norm-soft"}`;
  } else if (STATE.normMode === "night") {
    const dbStr = comp.gainDb < 0 ? `${comp.gainDb.toFixed(1)}dB` : "0dB";
    normLbl = `NIGHT ${dbStr}`;
    normCls = "j-btn norm-night";
  }
  $("btnNorm").textContent = normLbl;
  $("btnNorm").className = normCls;
}

function updateKeepButtonUI() {
  const tr = STATE.current;
  const btn = $("btnKeep");
  const br = $("badgeBR");
  if (!tr) {
    btn.textContent = "↑ KEEP";
    btn.className = "btn-y";
    if (br) br.classList.add("is-hidden");
    return;
  }
  if (tr.kept) {
    btn.innerHTML = `${DIG_ICONS.starFill("dig-ico-sm")}<span>KEPT</span>`;
    btn.className = "btn-kept-on";
    if (br) { br.classList.remove("is-hidden"); br.innerHTML = `<span class="sem-dot spotify"></span><span>KEPT</span>`; }
  } else {
    btn.textContent = "↑ KEEP";
    btn.className = "btn-y";
    if (br) br.classList.add("is-hidden");
  }
}

async function recoverArtworkFromItunes(tr) {
  if (!tr || tr._artTried) return "";
  tr._artTried = true;
  try {
    const q = encodeURIComponent(`${tr.artist} ${tr.title}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${q}&media=music&entity=song&country=JP&limit=5`);
    if (!res.ok) return "";
    const data = await res.json();
    const results = data.results || [];
    const artN = normStr(tr.artist);
    const hit = results.find(r => r.artworkUrl100 && (normStr(r.artistName).includes(artN) || artN.includes(normStr(r.artistName)))) || results.find(r => r.artworkUrl100);
    if (hit && hit.artworkUrl100) {
      const url600 = hit.artworkUrl100.replace("100x100bb", "600x600bb");
      tr.cover = url600;
      if ((!tr.album || tr.album === "Single") && hit.collectionName) tr.album = hit.collectionName;
      if (!tr.year && hit.releaseDate) tr.year = String(hit.releaseDate).slice(0, 4);
      dbPut(STATE.db, "tracks", tr).catch(() => {});
      return url600;
    }
  } catch (_) {}
  return "";
}

function showCoverCleanly(url, tr = null) {
  const img = $("coverImg");
  const bg = $("coverBg");
  const skel = $("coverSkeleton");

  img.classList.remove("ready");
  bg.classList.remove("ready");
  img.removeAttribute("src");
  bg.style.backgroundImage = "";
  const skelTxt = $("coverSkeletonTxt");
  if (skelTxt) skelTxt.textContent = url ? "LOADING SLEEVE..." : "FETCHING ARTWORK...";
  else skel.textContent = url ? "LOADING SLEEVE..." : "FETCHING ARTWORK...";
  if ($("btnEmptyStartDig")) $("btnEmptyStartDig").classList.add("is-hidden");
  skel.style.display = "flex";

  const token = Date.now() + Math.random();
  img._loadToken = token;

  if (!url) {
    if (tr) {
      recoverArtworkFromItunes(tr).then((recovered) => {
        if (img._loadToken !== token) return;
        if (recovered) showCoverCleanly(recovered, null);
        else { const t = $("coverSkeletonTxt"); if (t) t.textContent = "NO ARTWORK"; else { const t = $("coverSkeletonTxt"); if (t) t.textContent = "NO ARTWORK"; else skel.textContent = "NO ARTWORK"; } }
      });
    } else {
      { const t = $("coverSkeletonTxt"); if (t) t.textContent = "NO ARTWORK"; else skel.textContent = "NO ARTWORK"; }
    }
    return;
  }

  const loader = new Image();
  loader.onload = () => {
    if (img._loadToken !== token) return;
    img.src = url;
    bg.style.backgroundImage = `url("${url}")`;
    skel.style.display = "none";
    requestAnimationFrame(() => {
      img.classList.add("ready");
      bg.classList.add("ready");
    });
  };
  loader.onerror = () => {
    if (img._loadToken !== token) return;
    if (tr && !tr._artTried) {
      recoverArtworkFromItunes(tr).then((recovered) => {
        if (img._loadToken !== token) return;
        if (recovered) showCoverCleanly(recovered, null);
        else { const t = $("coverSkeletonTxt"); if (t) t.textContent = "ARTWORK UNAVAILABLE"; else { const t = $("coverSkeletonTxt"); if (t) t.textContent = "ARTWORK UNAVAILABLE"; else skel.textContent = "ARTWORK UNAVAILABLE"; } }
      });
    } else {
      { const t = $("coverSkeletonTxt"); if (t) t.textContent = "ARTWORK UNAVAILABLE"; else skel.textContent = "ARTWORK UNAVAILABLE"; }
    }
  };
  loader.src = url;
}

async function loadTrack(pickObj, autoPlay = true) {
  // Record passive listening signal for previous track before switching (persisted!)
  if (STATE.current && STATE.playStartedAt > 0) {
    const listened = (Date.now() - STATE.playStartedAt) / 1000;
    if (listened >= 14 && !STATE.current.kept && !STATE.current.dropped) {
      STATE.current.listenScore = Number(Math.min(0.8, (STATE.current.listenScore || 0) + 0.35).toFixed(2));
      applyTasteDelta(STATE.taste, STATE.current, +0.35);
      dbPut(STATE.db, "tracks", STATE.current).catch(() => {});
    }
  }

  // Smooth fade-out of previous audio to prevent clicks/fatigue
  engine.fadeOutQuick();

  const tr = pickObj.tr || pickObj;
  const tasteInfo = pickObj.tasteInfo || calcTasteScore(tr);
  const flowInfo = pickObj.flowInfo || { flow: 50, label: "" };

  if (STATE.current && STATE.current.id !== tr.id && !pickObj._fromPrev) {
    STATE.history.push(STATE.current);
    if (STATE.history.length > 40) STATE.history.shift();
  }
  closeEmbedPlayer();

  STATE.current = tr;
  STATE.playStartedAt = Date.now();
  STATE.sessionHeardCount++;
  STATE.currentPeakSec = 13;

  // Check ear-fatigue timer gently
  if (STATE.fatigueMin > 0) {
    const elapsedMin = (Date.now() - STATE.sessionStartAt) / 60000;
    const expectedAlerts = Math.floor(elapsedMin / STATE.fatigueMin);
    if (expectedAlerts > STATE.fatigueNotifiedCount) {
      STATE.fatigueNotifiedCount = expectedAlerts;
      showToast(`連続試聴 ${Math.round(elapsedMin)}分経過：少し耳を休めるか NIGHT 音圧モードがおすすめです`, 4200);
    }
  }

  // Update play history & persistent stats
  tr.playedCount = (tr.playedCount || 0) + 1;
  tr.lastPlayedAt = Date.now();
  dbPut(STATE.db, "tracks", tr).catch(() => {});

  STATE.recentArtists.push(normStr(tr.artist));
  if (STATE.recentArtists.length > 14) STATE.recentArtists.shift();
  try { localStorage.setItem("dig_recent_artists_v2", JSON.stringify(STATE.recentArtists)); } catch (_) {}
  STATE.recentEnergies.push(tr.sonicVec?.[0] ?? 0.5);
  if (STATE.recentEnergies.length > 6) STATE.recentEnergies.shift();

  // Zero-jolt card reset: strictly clear inline opacity/transform so card can NEVER vanish
  const shell = $("cardShell");
  const ov = $("swipeOverlay");
  shell.classList.add("no-anim");
  shell.classList.remove("dragging", "fly-out", "glow-skip", "glow-next", "glow-keep", "glow-drop", "deal-in");
  shell.style.transform = "";
  shell.style.opacity = "";
  if (ov) ov.style.opacity = "0";
  $("cardRotator").classList.remove("flipped");
  void shell.offsetWidth;
  shell.classList.remove("no-anim");
  shell.classList.add("deal-in");
  if (shell._dealTimer) clearTimeout(shell._dealTimer);
  shell._dealTimer = setTimeout(() => {
    shell.classList.remove("deal-in");
    shell._dealTimer = null;
  }, 210);

  // Render clean artwork (auto-recovers missing covers from iTunes!)
  showCoverCleanly(tr.cover, tr);

  // Quiet 3-Slot Telemetry (Zero Duplication, Zero Boxes)
  const c = STATE.chaos;
  const tlEl = $("badgeTL");
  tlEl.classList.remove("is-chaos", "is-explore");
  if (c >= 80) {
    tlEl.textContent = `CHAOS ${c}%`;
    tlEl.classList.add("is-chaos");
  } else if (c >= 56) {
    tlEl.textContent = `MATCH ${tasteInfo.score}%`;
    tlEl.classList.add("is-explore");
  } else {
    tlEl.textContent = `MATCH ${tasteInfo.score}%`;
  }

  const qVal = tr.qualityScore || 55;
  if ($("qualBadge")) {
    $("qualBadge").innerHTML = `INDIE Q <b>${qVal}</b>`;
  }

  const mainGenre = (tr.subgenre || "---").split(" / ")[0];
  $("badgeTR").textContent = mainGenre;

  updateKeepButtonUI();

  $("reasonText").textContent = `${tasteInfo.reasons.join(" / ")} // タップでライナーノーツ`;
  $("flowText").textContent = flowInfo.label || "";

  $("trackTitle").textContent = tr.title;
  $("trackArtist").textContent = tr.artist;
  $("trackSub").textContent = `${tr.subgenre} // ~${tr.estBpm || 118}BPM // ${tr.year || "----"} // ${tr.album || "Single"}`;

  // External links
  const qEnc = encodeURIComponent(`${tr.artist} ${tr.title}`);
  const spUrl = `https://open.spotify.com/search/${qEnc}`;
  $("openSpQuick").href = spUrl;
  $("linkSp").href = spUrl;
  $("linkYt").href = tr.ytId ? `https://www.youtube.com/watch?v=${tr.ytId}` : `https://www.youtube.com/results?search_query=${qEnc}`;
  $("linkNico").href = tr.nicoId ? `https://www.nicovideo.jp/watch/${tr.nicoId}` : `https://www.nicovideo.jp/search/${qEnc}`;
  $("linkBc").href = `https://bandcamp.com/search?q=${encodeURIComponent(tr.artist)}`;

  // Pass exact track ID + artist context to BOOTH for instant shared-DB open!
  const boothHref = `./booth.html?id=${encodeURIComponent(tr.id)}&q=${encodeURIComponent(tr.artist)}`;
  if ($("boothLink")) $("boothLink").href = boothHref;
  if ($("boothLinkTop")) $("boothLinkTop").href = boothHref;

  if (STATE.playlistMode.active) {
    STATE.playlistMode.playedIds.add(tr.id);
  }

  // Build SoundCloud-style waveform + Media Session + precompute UP NEXT (isolated so UI errors never block audio)
  try { buildWaveformForTrack(tr, 13, 30); } catch (e) { console.warn("waveform err", e); }
  try { updateMediaSession(tr); } catch (e) { console.warn("mediaSession err", e); }
  try { buildUpNextQueue(5); } catch (e) { console.warn("upNext err", e); }
  try { updateHeaderStats(); } catch (e) { console.warn("headerStats err", e); }
  try { renderPcSidebar(); } catch (e) { console.warn("pcSidebar err", e); }

  // Setup audio playback (guaranteed execution)
  await startTrackAudio(tr, autoPlay, pickObj?._resumeTime || 0);
}

async function resolvePreviewUrlIfMissing(tr) {
  if (tr.previewUrl) return tr.previewUrl;
  try {
    const q = encodeURIComponent(`${tr.artist} ${tr.title}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${q}&media=music&entity=song&country=JP&limit=5`);
    const data = await res.json();
    const hit = (data.results || []).find(r => r.previewUrl);
    if (hit && hit.previewUrl) {
      tr.previewUrl = hit.previewUrl;
      if (!tr.cover && hit.artworkUrl100) tr.cover = hit.artworkUrl100.replace("100x100bb", "600x600bb");
      dbPut(STATE.db, "tracks", tr).catch(() => {});
      return tr.previewUrl;
    }
  } catch (_) {}
  return "";
}

function bindAudioEvents() {
  const a = engine.audio;
  if (!a || a._bound) return;
  a._bound = true;

  a.addEventListener("timeupdate", () => {
    if (a._dead || a !== engine.audio) return;
    const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : 30;
    const cur = a.currentTime || 0;
    const ratio = Math.min(1, cur / dur);
    $("seekFill").style.left = `${ratio * 100}%`;
    updateWaveformProgress(ratio);
    $("timeTxt").textContent = `${formatTime(cur)}/${formatTime(dur)}`;
  });

  a.addEventListener("play", () => {
    if (a._dead || a !== engine.audio) return;
    $("btnPlay").textContent = "❚❚ PAUSE";
    $("btnPlay").className = "btn-g btn-play";
  });

  a.addEventListener("pause", () => {
    if (a._dead || a !== engine.audio) return;
    $("btnPlay").textContent = "▶ PLAY";
    $("btnPlay").className = "btn-y btn-play";
  });

  a.addEventListener("ended", () => {
    if (a._dead || a !== engine.audio) return;
    if (STATE.loopMode || a.loop) {
      try {
        a.currentTime = STATE.autoHook ? (STATE.currentPeakSec || 0) : 0;
        a.play().catch(() => {});
      } catch (_) {}
    } else {
      goNext(true);
    }
  });

  a.addEventListener("error", () => {
    if (a._dead || a !== engine.audio) return;
    if (engine.corsMode !== "fallback" && STATE.current && STATE.current.previewUrl) {
      engine.switchToFallback();
      bindAudioEvents();
      engine.audio.src = STATE.current.previewUrl;
      engine.applySoftGain(STATE.current, true);
      engine.audio.play().catch(() => {});
      updateHeaderStats();
    }
  });
}

let spConnectPollTimer = null;
function stopSpConnectPoll() {
  if (spConnectPollTimer) { clearInterval(spConnectPollTimer); spConnectPollTimer = null; }
  STATE.sp.activePlayback = false;
  STATE.sp.isPlaying = false;
}

function startSpConnectPoll(myToken, tr, uri) {
  stopSpConnectPoll();
  STATE.sp.activePlayback = true;
  STATE.sp.isPlaying = true;
  STATE.sp.trackUri = uri;
  let seenProgressMs = 0;
  spConnectPollTimer = setInterval(async () => {
    if (myToken !== STATE.audioToken || STATE.current?.id !== tr.id || !STATE.sp.activePlayback) {
      stopSpConnectPoll();
      return;
    }
    const token = await ensureSpToken();
    if (!token) { stopSpConnectPoll(); return; }
    const st = await spGetPlayerState(token);
    if (!st || myToken !== STATE.audioToken || STATE.current?.id !== tr.id) return;
    const itemUri = st.item?.uri || "";
    const durMs = st.item?.duration_ms || STATE.sp.durationMs || 180000;
    const posMs = st.progress_ms || 0;
    if (itemUri === uri) {
      STATE.sp.durationMs = durMs;
      STATE.sp.positionMs = posMs;
      STATE.sp.isPlaying = !!st.is_playing;
      if (posMs > seenProgressMs) seenProgressMs = posMs;
      const ratio = Math.min(1, posMs / Math.max(1, durMs));
      $("seekFill").style.left = `${ratio * 100}%`;
      updateWaveformProgress(ratio);
      $("timeTxt").textContent = `${formatTime(posMs / 1000)}/${formatTime(durMs / 1000)}`;
      $("btnPlay").textContent = st.is_playing ? "❚❚ SP FULL" : "▶ SP FULL";
      $("btnPlay").className = st.is_playing ? "btn-g btn-play" : "btn-y btn-play";
      // Detect natural end of track
      if (!st.is_playing && seenProgressMs > 5000 && (posMs === 0 || durMs - posMs < 1800)) {
        stopSpConnectPoll();
        if (STATE.loopMode) {
          startTrackAudio(tr, true, 0);
        } else {
          goNext(true);
        }
      }
    } else if (seenProgressMs > 5000 && itemUri && itemUri !== uri) {
      // Spotify auto-advanced past our track -> hand control back to DIGSTATION queue
      stopSpConnectPoll();
      if (STATE.loopMode) startTrackAudio(tr, true, 0);
      else goNext(true);
    }
  }, 1200);
}

async function startTrackAudio(tr, autoPlay, resumeTime = 0) {
  STATE.audioToken = (STATE.audioToken || 0) + 1;
  const myToken = STATE.audioToken;

  // Hard-kill previous audio element & stop any Spotify Connect poll
  stopSpConnectPoll();
  engine.resetForNewTrack(!!STATE.loopMode);
  engine.currentTrack = tr;

  $("seekFill").style.left = "0%";
  updateWaveformProgress(0);
  $("seekPeakMark").style.display = "none";
  $("timeTxt").textContent = "00:00/00:30";
  $("btnPlay").textContent = "▶ PLAY";
  $("btnPlay").className = "btn-y btn-play";

  // v2.2.0: Personal Spotify Connect Full-Length Playback (with seamless 30s fallback)
  if (autoPlay && STATE.sp.connectMode && STATE.sp.accessToken) {
    const token = await ensureSpToken();
    if (token && myToken === STATE.audioToken && STATE.current?.id === tr.id) {
      const uri = await searchSpotifyTrackUri(tr);
      if (uri && myToken === STATE.audioToken && STATE.current?.id === tr.id) {
        const res = await spPlayUri(token, uri, STATE.sp.deviceId, Math.round((resumeTime || 0) * 1000));
        if (myToken !== STATE.audioToken || STATE.current?.id !== tr.id) return;
        if (res.ok) {
          if (res.deviceId && !STATE.sp.deviceId) STATE.sp.deviceId = res.deviceId;
          $("btnPlay").textContent = "❚❚ SP FULL";
          $("btnPlay").className = "btn-g btn-play";
          $("timeTxt").textContent = "SP FULL";
          startSpConnectPoll(myToken, tr, uri);
          return;
        }
        if (res.needScope) {
          showToast("再生権限が必要です。SPモーダルから再接続してください（30秒試聴へ切替）", 3200);
        } else if (res.needPremium) {
          showToast("Spotify Connect制御にはPremiumが必要です（30秒試聴へ切替）", 3000);
        } else if (res.noDevice) {
          showToast("このスマホのSpotifyが未起動のため30秒試聴へ切替（他端末では再生しません）", 2800);
        }
      }
    }
  }

  const url = await resolvePreviewUrlIfMissing(tr);
  if (myToken !== STATE.audioToken || STATE.current?.id !== tr.id) return;

  if (!url) {
    if (tr.ytId || tr.nicoId) {
      $("btnPlay").textContent = tr.nicoId ? "▶ ニコニコ" : "▶ YT MV";
      $("btnPlay").className = "btn-c btn-play";
      if (autoPlay) openEmbedPlayer(tr.nicoId ? "nico" : "yt");
    } else {
      $("btnPlay").textContent = "MV試聴";
      $("btnPlay").className = "btn-dim btn-play";
    }
    return;
  }

  if (autoPlay && !engine.dspReady && engine.corsMode !== "fallback") {
    engine.initDspIfPossible(url);
  }

  const a = engine.audio;
  bindAudioEvents();

  if (engine.ctx && engine.ctx.state === "suspended") {
    engine.ctx.resume().catch(() => {});
  }

  a.loop = !!STATE.loopMode;
  a.src = url;
  a.load();

  // Compute/estimate chorus peak position for marker only (never mid-stream seek glitch)
  const peakPromise = engine.detectPeakSeconds(url, 30);
  peakPromise.then((pSec) => {
    if (myToken !== STATE.audioToken || a._dead || STATE.current?.id !== tr.id) return;
    STATE.currentPeakSec = pSec;
    const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : 30;
    const mark = $("seekPeakMark");
    mark.style.left = `${Math.min(95, (pSec / dur) * 100)}%`;
    mark.style.display = "block";
  });

  if (autoPlay) {
    const startSec = resumeTime > 0.4 ? resumeTime : (STATE.autoHook ? (STATE.currentPeakSec || 13) : 0);
    let launched = false;
    const launchOnce = () => {
      if (launched || myToken !== STATE.audioToken || a._dead || a !== engine.audio) return;
      launched = true;
      a.removeEventListener("canplay", launchOnce);
      a.removeEventListener("loadedmetadata", launchOnce);
      if (startSec > 0 && isFinite(a.duration) && a.duration > startSec + 2) {
        try { a.currentTime = startSec; } catch (_) {}
      }
      engine.applySoftGain(tr, true);
      const p = a.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          if (myToken !== STATE.audioToken || a._dead) return;
          $("btnPlay").textContent = "▶ PLAY";
          $("btnPlay").className = "btn-y btn-play";
        });
      }
    };
    a.addEventListener("canplay", launchOnce);
    a.addEventListener("loadedmetadata", launchOnce);
    setTimeout(launchOnce, 280);
  }
}

function jumpAudioTo(sec) {
  if (STATE.sp.activePlayback) {
    ensureSpToken().then(token => {
      if (!token) return;
      const durSec = (STATE.sp.durationMs || 180000) / 1000;
      const targetMs = Math.max(0, Math.min(durSec - 1, sec)) * 1000;
      spSeekPlayback(token, targetMs, STATE.sp.deviceId);
    });
    return;
  }
  const a = engine.audio;
  if (!a || !a.src) return;
  const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : 30;
  const target = Math.max(0, Math.min(dur - 0.5, sec));
  try { a.currentTime = target; } catch (_) {}
  if (a.paused) {
    if (engine.ctx && engine.ctx.state === "suspended") engine.ctx.resume().catch(() => {});
    engine.applySoftGain(STATE.current, true);
    a.play().catch(() => {});
  }
}

async function goNext(autoPlay = true) {
  const pick = pickNextTrack();
  if (!pick) {
    showToast("棚に次の曲がありません。AUTO DIGで追加してください");
    return;
  }
  await loadTrack(pick, autoPlay);
}

async function goPrevTrack() {
  if (!STATE.history.length) {
    showToast("前の履歴がありません");
    return;
  }
  const prevTr = STATE.history.pop();
  if (prevTr.dropped) {
    // Undo accidental drop!
    prevTr.dropped = false;
    applyTasteDelta(STATE.taste, prevTr, +1.1);
    await dbPut(STATE.db, "tracks", prevTr);
    showToast(`◀ DROPを取り消して戻りました: ${prevTr.title}`);
  } else {
    showToast(`◀ 前の曲へ戻りました: ${prevTr.title}`, 1500);
  }
  await loadTrack({ tr: prevTr, _fromPrev: true }, true);
}

/* =========================================================================
   6. KEEP TOGGLE (SAVE / UN-KEEP) & DROP & SKIP
   ========================================================================= */

async function toggleKeepCurrent() {
  hapticTap("medium");
  const tr = STATE.current;
  if (!tr) return;

  if (tr.kept) {
    // UN-KEEP (toggle off)
    tr.kept = false;
    tr.keptAt = 0;
    applyTasteDelta(STATE.taste, tr, -1.0);
    await dbPut(STATE.db, "tracks", tr);
    updateKeepButtonUI();
    updateHeaderStats();
    renderPcSidebar();
    showToast(`★ KEPT を解除しました: ${tr.title}`);
    if (STATE.sp.accessToken && STATE.sp.targetPlaylistId && tr.spotifyUri) {
      removeTrackFromSpotifyPlaylist(tr.spotifyUri).catch(() => {});
    }
  } else {
    // KEEP (save without interrupting playback!)
    tr.kept = true;
    tr.dropped = false;
    tr.keptAt = Date.now();
    STATE.sessionKeptCount++;
    applyTasteDelta(STATE.taste, tr, +1.0);
    await dbPut(STATE.db, "tracks", tr);
    updateKeepButtonUI();
    updateHeaderStats();
    renderPcSidebar();
    showToast(`★ KEPT に保存: ${tr.title}`);
    if (STATE.sp.accessToken && STATE.sp.targetPlaylistId) {
      addTrackToSpotifyPlaylist(tr).catch(() => {});
    }
  }
}

async function dropCurrent() {
  hapticTap("heavy");
  const tr = STATE.current;
  if (!tr) return;
  if (tr.kept) applyTasteDelta(STATE.taste, tr, -1.0);
  tr.kept = false;
  tr.dropped = true;
  applyTasteDelta(STATE.taste, tr, -1.1);
  await dbPut(STATE.db, "tracks", tr);
  updateHeaderStats();
  showToast(`↓ DROP: 除外＆マイナス学習しました`);
  await goNext(true);
}

async function skipCurrent() {
  hapticTap("light");
  if (STATE.playlistMode.active) { await goNext(true); return; }
  const tr = STATE.current;
  if (tr && STATE.playStartedAt > 0) {
    const elapsed = (Date.now() - STATE.playStartedAt) / 1000;
    // Fast skip (< 4s) applies gentle negative signal
    if (elapsed < 4.5 && !tr.kept) {
      tr.listenScore = Number(Math.max(-0.8, (tr.listenScore || 0) - 0.25).toFixed(2));
      applyTasteDelta(STATE.taste, tr, -0.25);
      dbPut(STATE.db, "tracks", tr).catch(() => {});
    }
  }
  await goNext(true);
}

/* =========================================================================
   7. LINER NOTES (WIKIPEDIA + MUSICBRAINZ + SONIC PROFILE + ALBUMS)
   ========================================================================= */

function renderSonicBars(containerEl, vec) {
  const labels = ["ENR", "BRT", "ACO", "CMP", "GRV"];
  const names = ["エネルギー", "明るさ", "生音感", "複雑度", "グルーヴ"];
  containerEl.innerHTML = labels.map((l, i) => {
    const pct = Math.round((vec[i] || 0.5) * 100);
    return `<div class="s-bar-col" title="${names[i]} ${pct}%">
      <div class="s-bar-track"><div class="s-bar-fill" style="height:${pct}%"></div></div>
      <div class="s-bar-lbl">${l} ${pct}</div>
    </div>`;
  }).join("");
}

async function openLinerNotes() {
  const tr = STATE.current;
  if (!tr) return;
  $("cardRotator").classList.add("flipped");
  $("linerTitle").textContent = `LINER NOTES // ${tr.artist}`;

  // Sonic profile, loudness telemetry & tags
  const comp = engine.calcCompensation(tr);
  if ($("qualBadge")) $("qualBadge").innerHTML = `INDIE Q <b>${tr.qualityScore || 55}</b>`;
  if ($("sonicLufsBadge")) {
    $("sonicLufsBadge").textContent = `${comp.estLufs} LUFS (${comp.gainDb >= 0 ? "+" : ""}${comp.gainDb.toFixed(1)}dB)`;
  }
  $("sonicSummary").textContent = `${tr.subgenre}${tr.subgenre2 ? ` + ${tr.subgenre2}` : ""} · ~${tr.estBpm || 118} BPM`;
  renderSonicBars($("sonicBars"), tr.sonicVec || [0.5,0.5,0.5,0.5,0.5]);
  $("trackTags").innerHTML = (tr.tags || []).map(tag =>
    `<span class="l-tag" data-digtag="${escHtml(tag)}">#${escHtml(tag)}</span>`
  ).join("");
  $("trackTags").querySelectorAll(".l-tag").forEach(el => {
    el.onclick = () => {
      $("digKeyword").value = el.dataset.digtag;
      openModal("autoDigModal");
    };
  });

  $("trackSpec").innerHTML = `
    <div class="spec-cell"><span class="spec-k">GENRE</span><span class="spec-v">${escHtml(tr.subgenre || "-")}</span></div>
    <div class="spec-cell"><span class="spec-k">YEAR / LEN</span><span class="spec-v">${escHtml(String(tr.year || "-"))} · ${escHtml(tr.durationSec ? formatTime(tr.durationSec) : "-")}</span></div>
    <div class="spec-cell wide"><span class="spec-k">ALBUM</span><span class="spec-v">${escHtml(tr.album || "Single")}</span></div>
    <div class="spec-cell wide"><span class="spec-k">ROUTE</span><span class="spec-v">${escHtml(tr.route || "-")}</span></div>
  `;

  // Fetch Wikipedia
  $("wikiStatus").textContent = "LOADING...";
  $("wikiText").textContent = "Wikipediaから背景情報を取得中...";
  fetchWikiSummary(tr.artist).then(res => {
    if (STATE.current?.id !== tr.id) return;
    $("wikiStatus").textContent = res ? res.lang.toUpperCase() : "NOT FOUND";
    $("wikiText").textContent = res ? res.extract : `${tr.artist} のWikipedia記事が見つかりませんでした。`;
  });

  // Fetch MusicBrainz credits + ListenBrainz real-listener similar artists
  $("mbStatus").textContent = "LOADING...";
  $("mbText").textContent = "メンバー・制作クレジットを取得中...";
  $("lbSimilarWrap").classList.add("is-hidden");
  $("lbSimilarTags").innerHTML = "";
  fetchMusicBrainzInfo(tr.artist).then(info => {
    if (STATE.current?.id !== tr.id) return;
    $("mbStatus").textContent = info?.text ? "LOADED" : (info?.mbid ? "MBID OK" : "NONE");
    $("mbText").textContent = info?.text || "MusicBrainzに詳細なメンバー・制作陣の登録がありませんでした。";
    fetchListenBrainzSimilar(tr.artist, info?.mbid || "").then(sims => {
      if (STATE.current?.id !== tr.id || !sims.length) return;
      $("lbSimilarWrap").classList.remove("is-hidden");
      $("lbSimilarTags").innerHTML = sims.slice(0, 8).map(name =>
        `<span class="l-tag" style="border-color:var(--cyan);color:var(--cyan)" data-lbdig="${escHtml(name)}">↗ ${escHtml(name)}</span>`
      ).join("");
      $("lbSimilarTags").querySelectorAll("[data-lbdig]").forEach(el => {
        el.onclick = () => {
          $("digKeyword").value = el.dataset.lbdig;
          selectDigMode("chain");
          openModal("autoDigModal");
        };
      });
    });
  });

  // Fetch LRCLIB Lyrics & Instrumental status
  $("lrcStatus").textContent = "LOADING...";
  $("lrcContainer").innerHTML = `<span style="color:var(--muted)">LRCLIBから歌詞・インスト判定を取得中...</span>`;
  fetchLrclibLyrics(tr).then(lrc => {
    if (STATE.current?.id !== tr.id) return;
    if (!lrc) {
      $("lrcStatus").textContent = "NONE";
      $("lrcContainer").innerHTML = `<span style="color:var(--muted)">歌詞データが見つかりませんでした（インスト曲・未登録曲の可能性があります）。</span>`;
      return;
    }
    if (lrc.instrumental) {
      $("lrcStatus").textContent = "INSTRUMENTAL";
      $("lrcContainer").innerHTML = `<span class="inst-badge">INSTRUMENTAL TRACK</span> <span style="color:var(--muted);font-size:11px;margin-left:4px">LRCLIBによりインスト楽曲として自動タグ付けされました</span>`;
      return;
    }
    const text = lrc.plain || lrc.synced.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, "").trim();
    $("lrcStatus").textContent = lrc.synced ? "SYNCED" : "LYRICS";
    $("lrcContainer").innerHTML = `<div class="lyrics-box">${escHtml(text)}</div>`;
  });

  // Fetch Recommended Albums
  $("recAlbums").innerHTML = `<div class="mono" style="font-size:10px;color:var(--muted)">検索中...</div>`;
  fetchArtistAlbums(tr.artist).then(albs => {
    if (STATE.current?.id !== tr.id) return;
    if (!albs.length) {
      $("recAlbums").innerHTML = `<div class="mono" style="font-size:10px;color:var(--muted)">関連アルバムが見つかりませんでした</div>`;
      return;
    }
    $("recAlbums").innerHTML = albs.map(a => `
      <div class="alb-card" data-q="${escHtml(`${a.artistName} ${a.collectionName}`)}">
        <img src="${escHtml(a.artworkUrl100 || "")}" alt="">
        <div class="alb-name">${escHtml(a.collectionName)}</div>
        <div class="alb-yr">${escHtml((a.releaseDate || "").slice(0, 4))}</div>
      </div>
    `).join("");
    $("recAlbums").querySelectorAll(".alb-card").forEach(card => {
      card.onclick = () => {
        $("digKeyword").value = card.dataset.q;
        selectDigMode("artist");
        openModal("autoDigModal");
      };
    });
  });
}


function loadSpotifyStorage() {
  // Auto-detect legacy keys too
  STATE.sp.clientId = localStorage.getItem("dig_sp_client_id") || localStorage.getItem("sp_client_id") || "";
  STATE.sp.accessToken = localStorage.getItem("dig_sp_token") || localStorage.getItem("sp_access_token") || "";
  STATE.sp.refreshToken = localStorage.getItem("dig_sp_refresh") || localStorage.getItem("sp_refresh_token") || "";
  STATE.sp.expiresAt = Number(localStorage.getItem("dig_sp_expires") || localStorage.getItem("sp_expires_at") || 0);
  STATE.sp.targetPlaylistId = localStorage.getItem("dig_sp_target_pl") || "";
  const savedConn = localStorage.getItem("dig_sp_connect_mode");
  STATE.sp.connectMode = savedConn === null ? !!STATE.sp.accessToken : (savedConn === "1");
  STATE.sp.deviceId = localStorage.getItem("dig_sp_device_id") || "";
  STATE.sp.deviceName = localStorage.getItem("dig_sp_device_name") || "";
  updateSpotifyUI();
}

function saveSpotifyStorage() {
  localStorage.setItem("dig_sp_client_id", STATE.sp.clientId);
  localStorage.setItem("dig_sp_token", STATE.sp.accessToken);
  localStorage.setItem("dig_sp_refresh", STATE.sp.refreshToken);
  localStorage.setItem("dig_sp_expires", String(STATE.sp.expiresAt));
  localStorage.setItem("dig_sp_target_pl", STATE.sp.targetPlaylistId);
  localStorage.setItem("dig_sp_connect_mode", STATE.sp.connectMode ? "1" : "0");
  localStorage.setItem("dig_sp_device_id", STATE.sp.deviceId || "");
  localStorage.setItem("dig_sp_device_name", STATE.sp.deviceName || "");
  updateSpotifyUI();
}

function updateSpotifyUI() {
  const on = !!(STATE.sp.accessToken && Date.now() < STATE.sp.expiresAt);
  const btn = $("spBtn");
  const meta = $("spBtnMeta");
  if (meta) {
    meta.textContent = on ? (STATE.sp.connectMode ? "FULL" : "30s") : "OFF";
  } else if (btn) {
    btn.textContent = on ? (STATE.sp.connectMode ? "SP:FULL" : "SP:ON") : "SP:OFF";
  }
  if (btn) {
    btn.classList.toggle("is-on", on);
  }
  if ($("spStatusText")) {
    $("spStatusText").textContent = on
      ? (STATE.sp.connectMode ? "接続済み（Spotify Connect フル再生 ON）" : "接続済み（30秒試聴モード・Connect利用可能）")
      : "未接続";
  }
  if ($("spPlSection")) $("spPlSection").classList.toggle("is-hidden", !on);
  if ($("btnSpConnectMode")) {
    $("btnSpConnectMode").textContent = STATE.sp.connectMode
      ? "フル再生 (Spotify Connect): ON"
      : "フル再生 (Spotify Connect): OFF";
    $("btnSpConnectMode").classList.toggle("sw-green-on", STATE.sp.connectMode);
  }
  if ($("seedSpStatus")) {
    $("seedSpStatus").innerHTML = on
      ? `<span class="sem-dot spotify"></span><span>Spotify接続済み${STATE.sp.connectMode ? " · フル再生ON" : ""}</span>`
      : `<span class="sem-dot"></span><span>Spotify未接続（SP設定から接続）</span>`;
  }
  if ($("btnSeedSpToggleFull")) {
    $("btnSeedSpToggleFull").textContent = STATE.sp.connectMode ? "FULL: ON" : "FULL: OFF";
    $("btnSeedSpToggleFull").classList.toggle("is-on", on && STATE.sp.connectMode);
  }
}

function renderSpotifyDeviceList(devices) {
  const listEl = $("spDeviceList");
  const sel = $("spDeviceSelect");
  const picked = spPickThisDevice(devices);
  const { isMobile } = getLocalDeviceHints();
  const localList = isMobile
    ? devices.filter(d => ["smartphone", "tablet"].includes(String(d.type || "").toLowerCase()))
    : devices.filter(d => String(d.type || "").toLowerCase() === "computer");

  if (picked && picked.id) {
    STATE.sp.deviceId = picked.id;
    STATE.sp.deviceName = picked.name || "";
    saveSpotifyStorage();
  } else {
    STATE.sp.deviceId = "";
    STATE.sp.deviceName = "";
  }

  if (sel) {
    sel.innerHTML = localList.map(d => `<option value="${escHtml(d.id)}" ${d.id === STATE.sp.deviceId ? "selected" : ""}>${escHtml(d.name)}</option>`).join("");
  }
  if (!listEl) return;
  if (!localList.length) {
    listEl.innerHTML = `<div class="hw-pick-empty">この端末のSpotifyが待機中ではありません（PC・スピーカーは自動除外済）</div>`;
    return;
  }
  listEl.innerHTML = localList.map(d => {
    const active = d.id === STATE.sp.deviceId;
    const badge = d.is_active ? "ACTIVE" : (active ? "THIS DEVICE" : "READY");
    return `<button type="button" class="hw-pick-item ${active ? "active" : ""}" data-sp-dev="${escHtml(d.id)}" data-sp-dev-name="${escHtml(d.name)}">
      <span class="hw-pick-name">${escHtml(d.name)}</span>
      <span class="hw-pick-meta">${badge}</span>
    </button>`;
  }).join("");
  listEl.querySelectorAll("[data-sp-dev]").forEach(btn => {
    btn.onclick = () => {
      STATE.sp.deviceId = btn.dataset.spDev || "";
      STATE.sp.deviceName = btn.dataset.spDevName || "";
      saveSpotifyStorage();
      renderSpotifyDeviceList(devices);
      showToast(`再生先を「${STATE.sp.deviceName}」に固定しました`, 1800);
    };
  });
}

async function refreshSpotifyDevices(silent = false) {
  const token = await ensureSpToken();
  if (!token) return;
  const res = await spFetchDevices(token);
  if (!res.ok) {
    if (!silent) showToast(res.status === 403 ? "再生権限更新のため一度Spotify再接続してください" : `端末取得失敗 (HTTP ${res.status})`, 2600);
    return;
  }
  renderSpotifyDeviceList(res.devices);
  const picked = spPickThisDevice(res.devices);
  if (!silent) {
    showToast(picked ? `この端末（${picked.name}）を検出しました` : "このスマホのSpotifyが見つかりません（Spotifyアプリを開いてから再取得してください）", 2600);
  }
}


async function connectSpotify() {
  const cid = $("spClientId").value.trim();
  const rUri = ($("spRedirectUri")?.value || "").trim();
  if (rUri) localStorage.setItem("dig_sp_redirect_uri", rUri);
  else localStorage.removeItem("dig_sp_redirect_uri");
  if (!cid) { showToast("Client ID を入力してください"); return; }
  STATE.sp.clientId = cid;
  saveSpotifyStorage();

  const usedRedirect = getRedirectUri();
  const verifier = randomVerifier(64);
  localStorage.setItem("dig_sp_verifier", verifier);
  localStorage.setItem("dig_sp_auth_redirect_uri", usedRedirect);
  const challenge = await sha256Base64Url(verifier);
  const params = new URLSearchParams({
    client_id: cid,
    response_type: "code",
    redirect_uri: usedRedirect,
    code_challenge_method: "S256",
    code_challenge: challenge,
    scope: SP_SCOPES
  });
  launchSpotifyAuthUrl(`https://accounts.spotify.com/authorize?${params.toString()}`);
}

let lastHandledSpCode = "";
async function handleSpotifyCallback(explicitCode = null) {
  const params = new URLSearchParams(window.location.search);
  const code = String(explicitCode || window.__DIG_PENDING_SP_CODE || params.get("code") || "").trim();
  window.__DIG_PENDING_SP_CODE = "";
  if (!code || code === lastHandledSpCode) return;
  lastHandledSpCode = code;

  const verifier = localStorage.getItem("dig_sp_verifier") || "";
  const cid = (STATE.sp.clientId || localStorage.getItem("dig_sp_client_id") || "").trim();
  const usedRedirect = (localStorage.getItem("dig_sp_auth_redirect_uri") || getRedirectUri()).trim();

  if (!verifier || !cid) {
    const msg = !cid ? "Client IDが未保存です（もう一度入力して接続してください）" : "PKCE verifierが見つかりません（もう一度 Spotify接続 を押してください）";
    if ($("spStatusText")) $("spStatusText").textContent = msg;
    openModal("spModal");
    showToast(msg, 3500);
    return;
  }

  if ($("spStatusText")) $("spStatusText").textContent = "Spotifyトークンを取得中...";
  showToast("Spotifyトークンを取得中...", 2000);

  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cid,
        grant_type: "authorization_code",
        code,
        redirect_uri: usedRedirect,
        code_verifier: verifier
      })
    });
    let data = {};
    try { data = await res.json(); } catch (_) {}
    if (res.ok && data.access_token) {
      STATE.sp.clientId = cid;
      STATE.sp.accessToken = data.access_token;
      STATE.sp.refreshToken = data.refresh_token || STATE.sp.refreshToken;
      STATE.sp.expiresAt = Date.now() + (data.expires_in || 3600) * 1000 - 30000;
      if (localStorage.getItem("dig_sp_connect_mode") !== "0") STATE.sp.connectMode = true;
      localStorage.removeItem("dig_sp_verifier");
      localStorage.removeItem("dig_sp_auth_redirect_uri");
      saveSpotifyStorage();
      if (window.history && window.history.replaceState) { try { window.history.replaceState({}, document.title, window.location.pathname); } catch {} }
      resetMobileViewport();
      openModal("spModal");
      showToast("Spotifyと接続しました！", 2800);
      await fetchSpotifyPlaylists();
      refreshSpotifyDevices(true);
    } else {
      const errDesc = data.error_description || data.error || `HTTP ${res.status}`;
      const msg = `Spotify認証エラー: ${errDesc}`;
      if ($("spStatusText")) $("spStatusText").textContent = msg;
      openModal("spModal");
      showToast(msg, 4200);
    }
  } catch (e) {
    const msg = `Spotify通信エラー: ${e?.message || e}`;
    if ($("spStatusText")) $("spStatusText").textContent = msg;
    openModal("spModal");
    showToast(msg, 4200);
  }
}

async function ensureSpToken() {
  if (!STATE.sp.accessToken) return null;
  if (Date.now() < STATE.sp.expiresAt) return STATE.sp.accessToken;
  if (!STATE.sp.refreshToken || !STATE.sp.clientId) return null;
  try {
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: STATE.sp.clientId,
        grant_type: "refresh_token",
        refresh_token: STATE.sp.refreshToken
      })
    });
    const data = await res.json();
    if (data.access_token) {
      STATE.sp.accessToken = data.access_token;
      if (data.refresh_token) STATE.sp.refreshToken = data.refresh_token;
      STATE.sp.expiresAt = Date.now() + (data.expires_in || 3600) * 1000 - 30000;
      saveSpotifyStorage();
      return STATE.sp.accessToken;
    }
  } catch (_) {}
  return null;
}

function renderSpotifyPlaylistPickers() {
  const pls = STATE.sp.playlists || [];
  const targets = [$("seedSpPlList"), $("spTargetPlaylistList")].filter(Boolean);
  for (const box of targets) {
    if (!pls.length) {
      box.innerHTML = `<div class="hw-pick-empty">プレイリストがありません（「一覧更新」を押してください）</div>`;
      continue;
    }
    box.innerHTML = pls.map(p => {
      const active = p.id === STATE.sp.targetPlaylistId;
      const cnt = p.tracks?.total ?? p.items?.total ?? "";
      return `<button type="button" class="hw-pick-item ${active ? "active" : ""}" data-sp-pl="${escHtml(p.id)}">
        <span class="hw-pick-name">${escHtml(p.name || "Untitled")}</span>
        <span class="hw-pick-meta">${cnt !== "" ? cnt + "曲" : ""}</span>
      </button>`;
    }).join("");
    box.querySelectorAll("[data-sp-pl]").forEach(btn => {
      btn.onclick = () => {
        STATE.sp.targetPlaylistId = btn.dataset.spPl || "";
        if ($("spTargetPlaylist")) $("spTargetPlaylist").value = STATE.sp.targetPlaylistId;
        if ($("seedSpPlSelect")) $("seedSpPlSelect").value = STATE.sp.targetPlaylistId;
        saveSpotifyStorage();
        renderSpotifyPlaylistPickers();
      };
    });
  }
}

async function fetchSpotifyPlaylists() {
  const token = await ensureSpToken();
  if (!token) return;
  try {
    const res = await fetch("https://api.spotify.com/v1/me/playlists?limit=50", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    STATE.sp.playlists = data.items || [];
    const sel = $("spTargetPlaylist");
    sel.innerHTML = `<option value="">-- 自動追加しない --</option>` +
      STATE.sp.playlists.map(p => {
        const cnt = p.items?.total ?? p.tracks?.total ?? 0;
        const nm = String(p.name || "").length > 26 ? String(p.name).slice(0, 25) + "…" : String(p.name || "");
        return `<option value="${escHtml(p.id)}">${escHtml(nm)} (${cnt})</option>`;
      }).join("");
    if (!STATE.sp.targetPlaylistId && STATE.sp.playlists.length) {
      STATE.sp.targetPlaylistId = STATE.sp.playlists[0].id;
    }
    if (STATE.sp.targetPlaylistId) sel.value = STATE.sp.targetPlaylistId;
    const seedSel = $("seedSpPlSelect");
    if (seedSel) {
      seedSel.innerHTML = sel.innerHTML;
      if (STATE.sp.targetPlaylistId) seedSel.value = STATE.sp.targetPlaylistId;
    }
    renderSpotifyPlaylistPickers();
  } catch (_) {}
}

async function searchSpotifyTrackUri(tr) {
  if (tr.spotifyUri) return tr.spotifyUri;
  const token = await ensureSpToken();
  if (!token) return "";
  const q = encodeURIComponent(`track:${tr.title} artist:${tr.artist}`);
  let res = await fetch(`https://api.spotify.com/v1/search?q=${q}&type=track&limit=1`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  let data = res.ok ? await res.json() : {};
  let uri = data?.tracks?.items?.[0]?.uri || "";
  if (!uri) {
    const q2 = encodeURIComponent(`${tr.artist} ${tr.title}`);
    res = await fetch(`https://api.spotify.com/v1/search?q=${q2}&type=track&limit=1`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    data = res.ok ? await res.json() : {};
    uri = data?.tracks?.items?.[0]?.uri || "";
  }
  if (uri) {
    tr.spotifyUri = uri;
    dbPut(STATE.db, "tracks", tr).catch(() => {});
  }
  return uri;
}


async function addTrackToSpotifyPlaylist(tr) {
  const token = await ensureSpToken();
  if (!token || !STATE.sp.targetPlaylistId) return;
  const uri = await searchSpotifyTrackUri(tr);
  if (!uri) { showToast("Spotify上で曲が見つかりませんでした"); return; }
  const res = await spAddUrisToPlaylist(token, STATE.sp.targetPlaylistId, [uri]);
  if (res.ok) showToast("★ Spotifyプレイリストに追加しました");
  else showToast(`Spotify追加失敗 (HTTP ${res.status})`);
}

async function removeTrackFromSpotifyPlaylist(uri) {
  const token = await ensureSpToken();
  if (!token || !STATE.sp.targetPlaylistId || !uri) return;
  let res = await fetch(`https://api.spotify.com/v1/playlists/${STATE.sp.targetPlaylistId}/items`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ items: [{ uri }] })
  });
  if (!res.ok) {
    await fetch(`https://api.spotify.com/v1/playlists/${STATE.sp.targetPlaylistId}/tracks`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tracks: [{ uri }] })
    });
  }
}

async function createSpotifyPlaylistFromBasket() {
  const token = await ensureSpToken();
  if (!token) { showToast("先に右上のSPボタンからSpotify接続してください"); return; }
  const kept = STATE.tracks.filter(t => t.kept && !t.dropped);
  if (!kept.length) { showToast("BASKETに曲がありません"); return; }
  showToast(`Spotifyで${kept.length}曲を検索・作成中...`, 4000);
  try {
    const body = JSON.stringify({
      name: `DIGSTATION BASKET (${new Date().toISOString().slice(0,10)})`,
      description: "Created with DIGSTATION Precision Digger",
      public: false
    });
    // Try /v1/me/playlists first (2026 spec), fallback to /v1/users/{id}/playlists
    let plRes = await fetch("https://api.spotify.com/v1/me/playlists", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body
    });
    if (!plRes.ok) {
      const meRes = await fetch("https://api.spotify.com/v1/me", { headers: { Authorization: `Bearer ${token}` } });
      const me = await meRes.json();
      plRes = await fetch(`https://api.spotify.com/v1/users/${me.id}/playlists`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body
      });
    }
    if (!plRes.ok) { showToast(`プレイリスト作成失敗 (HTTP ${plRes.status})`); return; }
    const pl = await plRes.json();
    const uris = [];
    for (const tr of kept.slice(0, 60)) {
      const u = await searchSpotifyTrackUri(tr);
      if (u) uris.push(u);
    }
    if (uris.length) {
      const addRes = await spAddUrisToPlaylist(token, pl.id, uris);
      if (!addRes.ok) { showToast(`曲追加に失敗 (HTTP ${addRes.status})`); return; }
    }
    showToast(`Spotifyに「${pl.name}」(${uris.length}曲)を作成しました！`, 3500);
  } catch (e) {
    showToast("プレイリスト作成に失敗しました");
  }
}

async function importSelectedSpotifyPlaylistToStock() {
  const token = await ensureSpToken();
  const plId = $("spTargetPlaylist").value;
  if (!token) { showToast("先にSpotifyと接続してください"); return; }
  if (!plId) { showToast("取り込むプレイリストを選択してください"); return; }

  const plName = $("spTargetPlaylist").selectedOptions?.[0]?.textContent || "Spotify";
  const prog = $("spImportProg");
  prog.classList.remove("is-hidden");
  prog.textContent = `「${plName}」の曲一覧を取得中...`;
  $("btnImportSpPlToStock").disabled = true;

  try {
    const endpoints = [
      `https://api.spotify.com/v1/playlists/${plId}/items?limit=60`,
      `https://api.spotify.com/v1/playlists/${plId}/tracks?limit=60`,
      `https://api.spotify.com/v1/playlists/${plId}`
    ];
    let spTracks = [];
    let lastStatus = 0;
    for (const url of endpoints) {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      lastStatus = r.status;
      if (!r.ok) continue;
      const d = await r.json();
      const rawItems = Array.isArray(d.items) ? d.items : (Array.isArray(d.items?.items) ? d.items.items : (Array.isArray(d.tracks?.items) ? d.tracks.items : []));
      spTracks = rawItems.map(x => x?.item || x?.track || x).filter(t => t && t.name && Array.isArray(t.artists) && t.artists.length);
      if (spTracks.length) break;
    }
    if (!spTracks.length) {
      prog.textContent = `取得できませんでした (HTTP ${lastStatus})。再接続をお試しください。`;
      return;
    }

    const existingIds = new Set(STATE.tracks.map(t => t.id));
    const added = [];
    for (let i = 0; i < spTracks.length; i++) {
      const st = spTracks[i];
      const artist = st.artists[0]?.name || "";
      const title = st.name || "";
      if (!artist || !title) continue;
      const cid = makeTrackId(artist, title);
      if (existingIds.has(cid)) continue;

      prog.textContent = `試聴音源を紐づけ中 (${i + 1}/${spTracks.length}): ${title}`;
      let previewUrl = st.preview_url || "";
      let rawGenre = "";
      if (!previewUrl) {
        const it = await fetchItunesSongs(`${artist} ${title}`, "JP", 3);
        const hit = it.find(x => x.previewUrl);
        if (hit) {
          previewUrl = hit.previewUrl;
          rawGenre = hit.primaryGenreName || "";
        }
      }
      const cover = st.album?.images?.[0]?.url || "";
      const tr = normalizeIncomingTrack({
        title, artist,
        album: st.album?.name || "",
        cover,
        previewUrl,
        rawGenre,
        year: (st.album?.release_date || "").slice(0, 4),
        durationSec: st.duration_ms ? Math.round(st.duration_ms / 1000) : 0,
        spotifyUri: st.uri || "",
        route: `Spotify取込: ${plName}`,
        source: "spotify"
      }, `Spotify取込: ${plName}`);
      if (tr) {
        existingIds.add(tr.id);
        added.push(tr);
      }
      if (i % 4 === 3) await new Promise(r => setTimeout(r, 90));
    }

    if (added.length) {
      await dbPutMany(STATE.db, "tracks", added);
      STATE.tracks.push(...added);
      buildUpNextQueue(5);
      updateHeaderStats();
      prog.textContent = `完了！ +${added.length}曲をSTOCKに取り込みました。`;
      showToast(`Spotifyプレイリストから +${added.length}曲を取り込みました！`, 3200);
      if (!STATE.current) await goNext(false);
    } else {
      prog.textContent = "すべての曲がすでにSTOCKに登録済みでした。";
    }
  } catch (_) {
    prog.textContent = "プレイリストの取り込み中にエラーが発生しました。";
  } finally {
    $("btnImportSpPlToStock").disabled = false;
  }
}

/* =========================================================================
   10. MODALS, JSON I/O, SWIPE & EVENT WIRING
   ========================================================================= */


function resetStageToEmpty() {
  try { engine.audio.pause(); engine.audio.removeAttribute("src"); } catch (_) {}
  STATE.current = null;
  $("coverImg").classList.remove("ready");
  $("coverBg").classList.remove("ready");
  $("coverImg").removeAttribute("src");
  $("coverBg").style.backgroundImage = "";
  const skelTxt = $("coverSkeletonTxt");
  if (skelTxt) skelTxt.textContent = "STOCK EMPTY";
  else $("coverSkeleton").textContent = "STOCK EMPTY";
  if ($("btnEmptyStartDig")) $("btnEmptyStartDig").classList.remove("is-hidden");
  $("coverSkeleton").style.display = "flex";
  $("badgeTL").textContent = "READY";
  if ($("qualBadge")) $("qualBadge").innerHTML = "INDIE Q <b>--</b>";
  $("badgeTR").textContent = "---";
  if ($("badgeBR")) $("badgeBR").classList.add("is-hidden");
  $("reasonText").textContent = "AUTO DIG から曲を収集するか、JSONファイルをドロップしてください";
  $("flowText").textContent = "";
  $("trackTitle").textContent = "DIGSTATION READY";
  $("trackArtist").textContent = "STOCK EMPTY";
  $("trackSub").textContent = "---";
  $("seekFill").style.left = "0%";
  $("seekPeakMark").style.display = "none";
  $("timeTxt").textContent = "00:00/00:30";
  $("btnPlay").textContent = "▶ PLAY";
  $("btnPlay").className = "btn-y btn-play";
  updateKeepButtonUI();
  updateHeaderStats();
}

function renderStockModal() {
  const activeUnkept = STATE.tracks.filter(t => !t.dropped && !t.kept).length;
  const kept = STATE.tracks.filter(t => !t.dropped && t.kept).length;
  const dropped = STATE.tracks.filter(t => t.dropped).length;
  $("stStatActive").textContent = activeUnkept;
  $("stStatKept").textContent = kept;
  $("stStatDrop").textContent = dropped;

  const gCounts = {};
  for (const t of STATE.tracks) {
    if (t.dropped) continue;
    gCounts[t.subgenre] = (gCounts[t.subgenre] || 0) + 1;
  }
  const sel = $("stockDelGenre");
  sel.innerHTML = `<option value="">-- サブジャンルを選択（任意） --</option>` +
    Object.entries(gCounts).sort((a,b) => b[1] - a[1]).map(([g, c]) =>
      `<option value="${escHtml(g)}">${escHtml(g)} (${c}曲)</option>`
    ).join("");
  $("stockDelKeyword").value = "";
}

function renderQueueModal() {
  const mins = Math.max(0, Math.round((Date.now() - STATE.sessionStartAt) / 60000));
  const todayStr = new Date().toISOString().slice(0, 10);
  const keptToday = STATE.tracks.filter(t => t.kept && t.keptAt && new Date(t.keptAt).toISOString().slice(0, 10) === todayStr).length;
  $("sesMin").textContent = `${mins}m`;
  $("sesHeard").textContent = STATE.sessionHeardCount;
  $("sesKept").textContent = keptToday;

  if (!STATE.upNextQueue.length && STATE.tracks.length > 1) buildUpNextQueue(5);
  $("upNextList").innerHTML = STATE.upNextQueue.length ? STATE.upNextQueue.map((item, i) => `
    <div class="list-item">
      <img class="list-thumb" src="${escHtml(item.tr.cover || "")}" alt="">
      <div class="list-meta" data-qjump="${i}" style="cursor:pointer">
        <div class="list-t">${i + 1}. ${escHtml(item.tr.title)}</div>
        <div class="list-a">${escHtml(item.tr.artist)}</div>
        <div class="list-g">${escHtml(item.tr.subgenre.split(" / ")[0])} // ${escHtml(item.flowInfo?.label || `MATCH ${item.tasteInfo?.score || 50}%`)}</div>
      </div>
      <button class="btn-y" data-qjump="${i}" style="padding:5px 7px;font-size:10px" type="button">▶</button>
    </div>
  `).join("") : `<div class="mono" style="font-size:10.5px;color:var(--muted);padding:10px;text-align:center">次の候補がありません</div>`;

  $("upNextList").querySelectorAll("[data-qjump]").forEach(el => {
    el.onclick = () => {
      const idxQ = Number(el.dataset.qjump);
      const picked = STATE.upNextQueue.splice(idxQ, 1)[0];
      if (picked) { closeModal("queueModal"); loadTrack(picked, true); }
    };
  });

  const hist = [...STATE.history].reverse().slice(0, 20);
  $("sessionHistoryList").innerHTML = hist.length ? hist.map((t, i) => `
    <div class="list-item">
      <img class="list-thumb" src="${escHtml(t.cover || "")}" alt="">
      <div class="list-meta" data-hplay="${escHtml(t.id)}" style="cursor:pointer">
        <div class="list-t">${t.dropped ? "[DROP] " : (t.kept ? "★ " : "")}${escHtml(t.title)}</div>
        <div class="list-a">${escHtml(t.artist)}</div>
        <div class="list-g">${escHtml(t.subgenre.split(" / ")[0])}</div>
      </div>
      <button class="${t.dropped ? "btn-g" : "btn-dim"}" data-hplay="${escHtml(t.id)}" style="padding:5px 7px;font-size:10px" type="button">${t.dropped ? "復活▶" : "▶"}</button>
    </div>
  `).join("") : `<div class="mono" style="font-size:10.5px;color:var(--muted);padding:10px;text-align:center">まだ履歴がありません</div>`;

  $("sessionHistoryList").querySelectorAll("[data-hplay]").forEach(el => {
    el.onclick = async () => {
      const tr = STATE.tracks.find(x => x.id === el.dataset.hplay);
      if (!tr) return;
      if (tr.dropped) {
        tr.dropped = false;
        applyTasteDelta(STATE.taste, tr, +1.1);
        await dbPut(STATE.db, "tracks", tr);
      }
      closeModal("queueModal");
      loadTrack({ tr, _fromPrev: true }, true);
    };
  });
}

function openModal(id) {
  toggleMenuTree(false);
  $(id).classList.add("open");
  if (id === "tasteModal") renderTasteModal();
  if (id === "basketModal") renderBasketModal();
  if (id === "filterModal") renderFilterModal();
  if (id === "stockModal") renderStockModal();
  if (id === "queueModal") renderQueueModal();
  if (id === "spModal") {
    $("spRedirectUri").value = getRedirectUri();
    $("spClientId").value = STATE.sp.clientId;
    if (STATE.sp.accessToken) fetchSpotifyPlaylists();
  }
}

function closeModal(id) {
  $(id).classList.remove("open");
  resetMobileViewport();
}

function renderTasteModal() {
  $("chkExcludeKept").checked = STATE.excludeKept;
  $("chkFlowMode").checked = STATE.flowMode;
  $("chkNormMode").checked = STATE.normMode !== "off";
  $("chkAutoHook").checked = STATE.autoHook;
  $("selFatigueMin").value = String(STATE.fatigueMin);

  const topG = Object.entries(STATE.taste.genres).filter(x => x[1] > 0).sort((a,b) => b[1]-a[1]).slice(0, 10);
  $("tasteGenres").innerHTML = topG.length
    ? topG.map(([g, w]) => `<span class="f-chip active">${escHtml(g.split(" / ")[0])} (+${w.toFixed(1)})</span>`).join("")
    : `<span class="mono" style="font-size:10px;color:var(--muted)">まだ学習データがありません（KEEPで学習）</span>`;

  const topA = Object.entries(STATE.taste.artists).filter(x => x[1] > 0).sort((a,b) => b[1]-a[1]).slice(0, 12);
  $("tasteArtists").innerHTML = topA.length
    ? topA.map(([a, w]) => `<span class="f-chip">${escHtml(a)} (+${w.toFixed(1)})</span>`).join("")
    : `<span class="mono" style="font-size:10px;color:var(--muted)">---</span>`;

  renderSonicBars($("tasteSonicBars"), getTasteCentroid());
}

function getKeptGenreCounts() {
  const counts = {};
  for (const t of STATE.tracks) {
    if (!t.kept || t.dropped) continue;
    counts[t.subgenre] = (counts[t.subgenre] || 0) + 1;
  }
  return Object.entries(counts).sort((a,b) => b[1] - a[1]);
}

function renderBasketModal() {
  const allKept = STATE.tracks.filter(t => t.kept && !t.dropped);
  const gList = getKeptGenreCounts();
  if (STATE.basketGenre && !gList.some(([g]) => g === STATE.basketGenre)) STATE.basketGenre = "";

  $("basketGenreChips").innerHTML =
    `<button type="button" class="f-chip ${!STATE.basketGenre ? "active" : ""}" data-bg="">ALL (${allKept.length})</button>` +
    gList.map(([g, c]) => `<button type="button" class="f-chip ${STATE.basketGenre === g ? "active" : ""}" data-bg="${escHtml(g)}">${escHtml(g.split(" / ")[0])} (${c})</button>`).join("");
  $("basketGenreChips").querySelectorAll("[data-bg]").forEach(btn => {
    btn.onclick = () => { STATE.basketGenre = btn.dataset.bg; renderBasketModal(); };
  });

  $("plActiveStatus").textContent = STATE.playlistMode.active
    ? `再生中: ${STATE.playlistMode.genre ? STATE.playlistMode.genre.split(" / ")[0] : "ALL"}`
    : "";
  $("btnStopKeptPl").classList.toggle("is-hidden", !STATE.playlistMode.active);

  const q = normStr($("basketSearch").value);
  const kept = allKept
    .filter(t => !STATE.basketGenre || t.subgenre === STATE.basketGenre || t.subgenre2 === STATE.basketGenre)
    .sort((a, b) => (b.keptAt || 0) - (a.keptAt || 0))
    .filter(t => !q || normStr(`${t.title} ${t.artist} ${t.subgenre}`).includes(q));
  $("basketModalCnt").textContent = kept.length;
  $("basketList").innerHTML = kept.length ? kept.map(t => `
    <div class="list-item">
      <img class="list-thumb" src="${escHtml(t.cover || "")}" alt="">
      <div class="list-meta" data-playid="${escHtml(t.id)}" style="cursor:pointer">
        <div class="list-t">${escHtml(t.title)}</div>
        <div class="list-a">${escHtml(t.artist)}</div>
        <div class="list-g">${escHtml(t.subgenre.split(" / ")[0])} // ~${t.estBpm || 118}BPM // Q:${t.qualityScore || 45}</div>
      </div>
      <button class="btn-drop" data-unkeep="${escHtml(t.id)}" style="padding:5px 7px;font-size:10px" type="button">解除</button>
    </div>
  `).join("") : `<div class="mono" style="font-size:11px;color:var(--muted);padding:12px;text-align:center">該当するKEPT曲はありません</div>`;

  $("basketList").querySelectorAll("[data-playid]").forEach(el => {
    el.onclick = () => {
      const tr = STATE.tracks.find(x => x.id === el.dataset.playid);
      if (tr) startKeptPlaylist(STATE.basketGenre, "flow", tr);
    };
  });
  $("basketList").querySelectorAll("[data-unkeep]").forEach(btn => {
    btn.onclick = async () => {
      const tr = STATE.tracks.find(x => x.id === btn.dataset.unkeep);
      if (!tr) return;
      tr.kept = false; tr.keptAt = 0;
      applyTasteDelta(STATE.taste, tr, -1.0);
      await dbPut(STATE.db, "tracks", tr);
      if (STATE.current?.id === tr.id) updateKeepButtonUI();
      updateHeaderStats();
      renderBasketModal();
      renderPcSidebar();
      showToast(`KEPT解除: ${tr.title}`);
    };
  });
}

/* --- PC STUDIO SIDEBAR & PC/SP VIEW SWITCHER & MOBILE VIEWPORT LOCK --- */
let _baseInnerH = window.innerHeight;

function updateAppHeightVar(force = false) {
  if (!document.body.classList.contains("view-sp")) {
    document.documentElement.style.removeProperty("--app-h");
    return;
  }
  const activeTag = document.activeElement?.tagName;
  const anyModalOpen = !!document.querySelector(".modal.open");
  // Ignore soft-keyboard vertical collapse while typing in a modal input!
  if (!force && (anyModalOpen || ["INPUT", "TEXTAREA", "SELECT"].includes(activeTag))) return;
  const h = Math.round(window.visualViewport?.height || window.innerHeight);
  if (h > 320) {
    _baseInnerH = h;
    document.documentElement.style.setProperty("--app-h", `${h}px`);
  }
}

function resetMobileViewport() {
  if (!document.body.classList.contains("view-sp")) return;
  try {
    if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
      document.activeElement.blur();
    }
  } catch (_) {}
  window.scrollTo(0, 0);
  setTimeout(() => {
    window.scrollTo(0, 0);
    updateAppHeightVar(true);
  }, 120);
}

function applyDigViewMode(mode, persist = true) {
  const m = mode === "pc" ? "pc" : "sp";
  document.body.classList.toggle("view-pc", m === "pc");
  document.body.classList.toggle("view-sp", m === "sp");
  $("btnViewPc").classList.toggle("active", m === "pc");
  $("btnViewSp").classList.toggle("active", m === "sp");
  if (persist) {
    try { localStorage.setItem("dig_view_mode", m); } catch (_) {}
  }
  updateAppHeightVar(true);
  if (m === "pc") renderPcSidebar();
}

function initDigViewMode() {
  const saved = localStorage.getItem("dig_view_mode");
  if (saved === "pc" || saved === "sp") applyDigViewMode(saved, false);
  else applyDigViewMode(window.innerWidth >= 860 ? "pc" : "sp", false);
}

function renderPcSidebar() {
  if (!document.body.classList.contains("view-pc")) return;
  const body = $("pcSbBody");
  if (!body) return;

  $("pcSbTabs").querySelectorAll("[data-pcsb]").forEach(b => {
    b.classList.toggle("active", b.dataset.pcsb === STATE.pcSbTab);
  });

  if (STATE.pcSbTab === "playlist") {
    const allKept = STATE.tracks.filter(t => t.kept && !t.dropped);
    const gList = getKeptGenreCounts();
    if (STATE.basketGenre && !gList.some(([g]) => g === STATE.basketGenre)) STATE.basketGenre = "";
    const shown = allKept
      .filter(t => !STATE.basketGenre || t.subgenre === STATE.basketGenre || t.subgenre2 === STATE.basketGenre)
      .sort((a, b) => (b.keptAt || 0) - (a.keptAt || 0));

    body.innerHTML = `
      <div class="l-sec">
        <div class="l-sec-h"><span>ジャンル別 KEPT プレイリスト</span><span style="color:var(--green)">${shown.length}曲</span></div>
        <div class="chip-wrap" style="margin-bottom:8px">
          <button type="button" class="f-chip ${!STATE.basketGenre ? "active" : ""}" data-pcbg="">ALL (${allKept.length})</button>
          ${gList.map(([g, c]) => `<button type="button" class="f-chip ${STATE.basketGenre === g ? "active" : ""}" data-pcbg="${escHtml(g)}">${escHtml(g.split(" / ")[0])} (${c})</button>`).join("")}
        </div>
        <div class="pl-ctrl-bar">
          <button id="pcPlayKeptFlow" class="btn-g" style="padding:8px 5px" type="button">🌊 FLOW連続再生</button>
          <button id="pcPlayKeptShuf" class="btn-c" style="padding:8px 5px" type="button">🔀 シャッフル再生</button>
        </div>
        ${STATE.playlistMode.active ? `<button id="pcStopPl" class="btn-drop" style="width:100%;margin-top:6px;padding:7px" type="button">■ プレイリスト終了（通常ディグへ）</button>` : ""}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${shown.length ? shown.slice(0, 80).map(t => `
          <div class="list-item" style="${STATE.current?.id === t.id ? "border-color:var(--yellow);background:#1b1a10" : ""}">
            <img class="list-thumb" src="${escHtml(t.cover || "")}" alt="">
            <div class="list-meta" data-pcplay="${escHtml(t.id)}" style="cursor:pointer">
              <div class="list-t">${escHtml(t.title)}</div>
              <div class="list-a">${escHtml(t.artist)}</div>
              <div class="list-g">${escHtml(t.subgenre.split(" / ")[0])} // ~${t.estBpm || 118}BPM // Q:${t.qualityScore || 45}</div>
            </div>
            <button class="btn-y" data-pcplay="${escHtml(t.id)}" style="padding:5px 7px;font-size:10px" type="button">▶</button>
          </div>
        `).join("") : `<div class="mono" style="color:var(--muted);padding:16px;text-align:center">まだKEPTされた曲がありません（↑ KEEP で追加）</div>`}
      </div>`;

    body.querySelectorAll("[data-pcbg]").forEach(btn => {
      btn.onclick = () => { STATE.basketGenre = btn.dataset.pcbg; renderPcSidebar(); };
    });
    if ($("pcPlayKeptFlow")) $("pcPlayKeptFlow").onclick = () => startKeptPlaylist(STATE.basketGenre, "flow");
    if ($("pcPlayKeptShuf")) $("pcPlayKeptShuf").onclick = () => startKeptPlaylist(STATE.basketGenre, "shuffle");
    if ($("pcStopPl")) $("pcStopPl").onclick = () => stopKeptPlaylist();
    body.querySelectorAll("[data-pcplay]").forEach(el => {
      el.onclick = () => {
        const tr = STATE.tracks.find(x => x.id === el.dataset.pcplay);
        if (tr) startKeptPlaylist(STATE.basketGenre, "flow", tr);
      };
    });
  } else if (STATE.pcSbTab === "queue") {
    const hist = [...STATE.history].reverse().slice(0, 12);
    body.innerHTML = `
      <div class="l-sec">
        <div class="l-sec-h"><span>UP NEXT (先読みキュー)</span><button id="pcReshuf" class="btn-dim" style="padding:2px 6px;font-size:9px" type="button">↻ 再抽選</button></div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${STATE.upNextQueue.length ? STATE.upNextQueue.map((item, i) => `
            <div class="list-item">
              <img class="list-thumb" src="${escHtml(item.tr.cover || "")}" alt="">
              <div class="list-meta" data-pcq="${i}" style="cursor:pointer">
                <div class="list-t">${i + 1}. ${escHtml(item.tr.title)}</div>
                <div class="list-a">${escHtml(item.tr.artist)}</div>
                <div class="list-g">${escHtml(item.flowInfo?.label || `MATCH ${item.tasteInfo?.score || 50}%`)} // ~${item.tr.estBpm || 118}BPM</div>
              </div>
              <button class="btn-y" data-pcq="${i}" style="padding:5px 7px;font-size:10px" type="button">▶</button>
            </div>
          `).join("") : `<div class="mono" style="color:var(--muted)">候補なし</div>`}
        </div>
      </div>
      <div class="l-sec">
        <div class="l-sec-h"><span>直近の試聴履歴</span><span>${hist.length}件</span></div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${hist.length ? hist.map(t => `
            <div class="list-item">
              <img class="list-thumb" src="${escHtml(t.cover || "")}" alt="">
              <div class="list-meta" data-pch="${escHtml(t.id)}" style="cursor:pointer">
                <div class="list-t">${t.dropped ? "[DROP] " : (t.kept ? "★ " : "")}${escHtml(t.title)}</div>
                <div class="list-a">${escHtml(t.artist)}</div>
              </div>
              <button class="${t.dropped ? "btn-g" : "btn-dim"}" data-pch="${escHtml(t.id)}" style="padding:4px 7px;font-size:9.5px" type="button">${t.dropped ? "復活" : "▶"}</button>
            </div>
          `).join("") : `<div class="mono" style="color:var(--muted)">履歴はまだありません</div>`}
        </div>
      </div>`;
    if ($("pcReshuf")) $("pcReshuf").onclick = () => { buildUpNextQueue(5); updateHeaderStats(); renderPcSidebar(); };
    body.querySelectorAll("[data-pcq]").forEach(el => {
      el.onclick = () => {
        const picked = STATE.upNextQueue.splice(Number(el.dataset.pcq), 1)[0];
        if (picked) loadTrack(picked, true);
      };
    });
    body.querySelectorAll("[data-pch]").forEach(el => {
      el.onclick = async () => {
        const tr = STATE.tracks.find(x => x.id === el.dataset.pch);
        if (!tr) return;
        if (tr.dropped) { tr.dropped = false; applyTasteDelta(STATE.taste, tr, +1.1); await dbPut(STATE.db, "tracks", tr); }
        loadTrack({ tr, _fromPrev: true }, true);
      };
    });
  } else {
    const tr = STATE.current;
    if (!tr) {
      body.innerHTML = `<div class="mono" style="color:var(--muted);padding:16px">曲を選択すると音響プロファイルと背景が表示されます。</div>`;
      return;
    }
    const comp = engine.calcCompensation(tr);
    body.innerHTML = `
      <div class="l-sec">
        <div class="l-sec-h"><span>NOW PLAYING SPEC</span><span style="color:var(--yellow)">INDIE Q: ${tr.qualityScore || 45}/98</span></div>
        <div class="l-text mono" style="font-size:11px;line-height:1.7">
          GENRE: ${escHtml(tr.subgenre)}${tr.subgenre2 ? ` + ${escHtml(tr.subgenre2)}` : ""}<br>
          TEMPO: ~${tr.estBpm || 118} BPM // LUFS: ${comp.estLufs} (${comp.gainDb.toFixed(1)}dB)<br>
          ALBUM: ${escHtml(tr.album || "-")} (${escHtml(tr.year || "-")})<br>
          ROUTE: ${escHtml(tr.route || "-")}
        </div>
        <div class="sonic-bars" id="pcSonicBars"></div>
        <div class="l-tags">${(tr.tags || []).map(tg => `<span class="l-tag">#${escHtml(tg)}</span>`).join("")}</div>
      </div>
      <div class="l-sec">
        <div class="l-sec-h"><span>クイックアクション</span></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button id="pcOpenLiner" class="btn-y" style="padding:8px" type="button">↻ ライナー＆歌詞を開く</button>
          <button id="pcChainDig" class="btn-o" style="padding:8px" type="button">この文脈を芋づる掘り</button>
        </div>
      </div>`;
    renderSonicBars($("pcSonicBars"), tr.sonicVec || [0.5,0.5,0.5,0.5,0.5]);
    if ($("pcOpenLiner")) $("pcOpenLiner").onclick = () => openLinerNotes();
    if ($("pcChainDig")) $("pcChainDig").onclick = () => { $("digKeyword").value = tr.artist; selectDigMode("chain"); openModal("autoDigModal"); };
  }
}

function renderFilterModal() {
  $("scenePresetGrid").querySelectorAll("[data-scene]").forEach(b => {
    b.classList.toggle("active", b.dataset.scene === STATE.filterScene);
  });
  const counts = {};
  for (const t of STATE.tracks) {
    if (t.dropped || (STATE.excludeKept && t.kept)) continue;
    counts[t.subgenre] = (counts[t.subgenre] || 0) + 1;
  }
  const list = Object.entries(counts).sort((a,b) => b[1]-a[1]);
  $("filterGenreChips").innerHTML =
    `<button type="button" class="f-chip ${!STATE.filterGenre ? "active" : ""}" data-fg="">ALL (${list.reduce((s,x)=>s+x[1],0)})</button>` +
    list.map(([g, c]) => `<button type="button" class="f-chip ${STATE.filterGenre === g ? "active" : ""}" data-fg="${escHtml(g)}">${escHtml(g.split(" / ")[0])} (${c})</button>`).join("");
  $("filterGenreChips").querySelectorAll(".f-chip").forEach(btn => {
    btn.onclick = () => {
      STATE.filterGenre = btn.dataset.fg;
      renderFilterModal();
    };
  });
  $("filterMinQuality").value = String(STATE.filterMinQuality);
}

async function importJsonText(text, silent = false) {
  try {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : (parsed.tracks || parsed.shelf || parsed.items || []);
    if (!Array.isArray(arr) || !arr.length) {
      if (!silent) showToast("有効な曲データが見つかりません");
      return 0;
    }
    const existing = new Set(STATE.tracks.map(t => t.id));
    const added = [];
    for (const r of arr) {
      const t = normalizeIncomingTrack(r, "JSON読込");
      if (!t || existing.has(t.id)) continue;
      existing.add(t.id);
      added.push(t);
    }
    if (added.length) {
      await dbPutMany(STATE.db, "tracks", added);
      STATE.tracks.push(...added);
      rebuildTasteFromTracks();
      updateHeaderStats();
      if (!silent) {
        showToast(`+${added.length}曲をインポートしました`);
        closeModal("jsonModal");
      }
      if (!STATE.current) await goNext(false);
      return added.length;
    } else {
      if (!silent) showToast("すべて登録済みの曲でした");
      return 0;
    }
  } catch (e) {
    if (!silent) showToast("JSONの解析に失敗しました");
    return -1;
  }
}

async function importDroppedFiles(fileList) {
  const files = Array.from(fileList || []).filter(f => f && (/\.json$/i.test(f.name) || f.type === "application/json" || f.type === "text/plain"));
  if (!files.length) {
    showToast("JSONファイル（.json）をドロップしてください");
    return;
  }
  let totalAdded = 0;
  let failed = 0;
  for (const f of files) {
    try {
      const text = await f.text();
      const n = await importJsonText(text, true);
      if (n < 0) failed++;
      else totalAdded += n;
    } catch (_) { failed++; }
  }
  if (totalAdded > 0) {
    closeModal("jsonModal");
    showToast(`${files.length}ファイルから +${totalAdded}曲を追加しました！`, 3000);
  } else if (failed > 0) {
    showToast("JSONファイルの読み込みに失敗しました");
  } else {
    showToast("すべて登録済みの曲でした");
  }
}

function setupDragAndDrop() {
  const globalOv = $("globalDropOverlay");
  const zone = $("jsonDropZone");
  let dragDepth = 0;

  const hasFiles = (e) => {
    const dt = e.dataTransfer;
    return dt && Array.from(dt.types || []).includes("Files");
  };

  window.addEventListener("dragenter", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    globalOv.classList.add("active");
  });

  window.addEventListener("dragover", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  });

  window.addEventListener("dragleave", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) globalOv.classList.remove("active");
  });

  window.addEventListener("drop", async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    globalOv.classList.remove("active");
    zone.classList.remove("drag-over");
    await importDroppedFiles(e.dataTransfer.files);
  });

  zone.addEventListener("click", () => $("jsonFileInput").click());
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("drag-over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
  zone.addEventListener("drop", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepth = 0;
    globalOv.classList.remove("active");
    zone.classList.remove("drag-over");
    await importDroppedFiles(e.dataTransfer.files);
  });
}


function selectDigMode(mode) {
  STATE.digMode = mode;
  $("digModeGrid").querySelectorAll("[data-mode]").forEach(c => {
    c.classList.toggle("active", c.dataset.mode === mode);
  });
  $("vocaPresetBox").classList.toggle("is-hidden", mode !== "vocacolle");
}

function savePrefs() {
  localStorage.setItem("dig_prefs_v2", JSON.stringify({
    chaos: STATE.chaos,
    loopMode: STATE.loopMode,
    flowMode: STATE.flowMode,
    excludeKept: STATE.excludeKept,
    autoHook: STATE.autoHook,
    normMode: STATE.normMode,
    fatigueMin: STATE.fatigueMin,
    filterMinQuality: STATE.filterMinQuality
  }));
}

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem("dig_prefs_v2") || "{}");
    if (typeof p.chaos === "number") STATE.chaos = p.chaos;
    if (typeof p.loopMode === "boolean") STATE.loopMode = p.loopMode;
    if (typeof p.flowMode === "boolean") STATE.flowMode = p.flowMode;
    if (typeof p.excludeKept === "boolean") STATE.excludeKept = p.excludeKept;
    if (typeof p.autoHook === "boolean") STATE.autoHook = p.autoHook;
    if (typeof p.normMode === "string") STATE.normMode = p.normMode;
    else if (typeof p.normEnabled === "boolean") STATE.normMode = p.normEnabled ? "auto" : "off";
    if (typeof p.fatigueMin === "number") STATE.fatigueMin = p.fatigueMin;
    if (typeof p.filterMinQuality === "number") STATE.filterMinQuality = p.filterMinQuality;
  } catch (_) {}
  $("chaosSlider").value = STATE.chaos;
  engine.audio.loop = STATE.loopMode;
  $("btnLoop").classList.toggle("on", STATE.loopMode);
  $("btnLoop").textContent = STATE.loopMode ? "↻ LOOP" : "→ AUTO";
  engine.setNormMode(STATE.normMode);
  try {
    const ra = JSON.parse(localStorage.getItem("dig_recent_artists_v2") || "[]");
    if (Array.isArray(ra)) STATE.recentArtists = ra.slice(-14);
  } catch (_) {}
}

let _cardBusy = false;

function animateCardExit(dir, callback) {
  if (_cardBusy) return;
  _cardBusy = true;
  const shell = $("cardShell");
  const ov = $("swipeOverlay");
  const stamp = $("swipeStamp");

  shell.classList.remove("dragging", "deal-in", "keep-pop", "glow-skip", "glow-next", "glow-keep", "glow-drop");
  if (dir === "left") {
    shell.classList.add("glow-skip");
    stamp.style.color = "#ef4444"; stamp.textContent = "← SKIP";
  } else if (dir === "right") {
    shell.classList.add("glow-next");
    stamp.style.color = "#38bdf8"; stamp.textContent = "NEXT →";
  } else if (dir === "down") {
    shell.classList.add("glow-drop");
    stamp.style.color = "#fca5a5"; stamp.textContent = "↓ DROP";
  }
  ov.style.opacity = "0.95";
  shell.classList.add("fly-out");

  requestAnimationFrame(() => {
    if (dir === "left") shell.style.transform = "translate3d(-125%, 24px, 0) rotate(-18deg)";
    else if (dir === "right") shell.style.transform = "translate3d(125%, 24px, 0) rotate(18deg)";
    else if (dir === "down") shell.style.transform = "translate3d(0, 115%, 0) scale(0.86) rotate(4deg)";
    shell.style.opacity = "0";
  });

  setTimeout(async () => {
    ov.style.opacity = "0";
    try {
      await callback();
    } finally {
      shell.classList.remove("fly-out", "dragging", "glow-skip", "glow-next", "glow-keep", "glow-drop");
      shell.style.opacity = "";
      shell.style.transform = "";
      _cardBusy = false;
    }
  }, 165);
}

function animateKeepPop() {
  const shell = $("cardShell");
  shell.classList.remove("dragging", "keep-pop", "glow-skip", "glow-next", "glow-drop");
  shell.style.transform = "";
  shell.classList.add("glow-keep");
  void shell.offsetWidth;
  shell.classList.add("keep-pop");
  setTimeout(() => shell.classList.remove("glow-keep", "keep-pop"), 380);
}

function setupSwipeGestures() {
  const area = $("coverBox");
  const shell = $("cardShell");
  const ov = $("swipeOverlay");
  const stamp = $("swipeStamp");

  let sx = 0, sy = 0, dx = 0, dy = 0, startT = 0, active = false, pointerId = null;

  const clearGlow = () => {
    shell.classList.remove("glow-skip", "glow-next", "glow-keep", "glow-drop");
    ov.style.opacity = "0";
  };

  // Isolate embedded MV/search overlay so taps/inputs never leak to swipe or flip
  const embOv = $("embedOverlay");
  ["pointerdown", "pointermove", "pointerup", "touchstart", "click"].forEach(ev => {
    embOv.addEventListener(ev, (e) => e.stopPropagation());
  });

  area.addEventListener("pointerdown", (e) => {
    if (_cardBusy || STATE.embedOpen || $("cardRotator").classList.contains("flipped")) return;
    if (e.target && e.target.closest("#embedOverlay, button, a, input, textarea, select, iframe")) return;
    if (e.button !== undefined && e.button !== 0) return;
    active = true;
    pointerId = e.pointerId;
    sx = e.clientX;
    sy = e.clientY;
    dx = 0; dy = 0;
    startT = performance.now();
    shell.classList.add("dragging");
    shell.classList.remove("deal-in", "keep-pop", "fly-out");
    try { area.setPointerCapture(pointerId); } catch (_) {}
  });

  area.addEventListener("pointermove", (e) => {
    if (!active || e.pointerId !== pointerId) return;
    dx = e.clientX - sx;
    dy = e.clientY - sy;

    const rot = Math.max(-20, Math.min(20, dx * 0.055));
    shell.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;

    shell.classList.remove("glow-skip", "glow-next", "glow-keep", "glow-drop");
    const absX = Math.abs(dx), absY = Math.abs(dy);

    if (absX > 18 && absX >= absY) {
      const ratio = Math.min(1, absX / 95);
      ov.style.opacity = String(ratio);
      stamp.style.transform = `rotate(${dx < 0 ? 10 : -10}deg) scale(${0.86 + ratio * 0.18})`;
      if (dx < 0) {
        shell.classList.add("glow-skip");
        stamp.style.color = "#ef4444";
        stamp.textContent = "← SKIP";
      } else {
        shell.classList.add("glow-next");
        stamp.style.color = "#38bdf8";
        stamp.textContent = "NEXT →";
      }
    } else if (absY > 18 && absY > absX) {
      const ratio = Math.min(1, absY / 90);
      ov.style.opacity = String(ratio);
      stamp.style.transform = `rotate(-4deg) scale(${0.86 + ratio * 0.18})`;
      if (dy < 0) {
        shell.classList.add("glow-keep");
        stamp.style.color = "#22c55e";
        stamp.textContent = STATE.current?.kept ? "★ UN-KEEP" : "↑ KEEP!";
      } else {
        shell.classList.add("glow-drop");
        stamp.style.color = "#fca5a5";
        stamp.textContent = "↓ DROP";
      }
    } else {
      ov.style.opacity = "0";
    }
  });

  const endDrag = (e) => {
    if (!active || (pointerId !== null && e.pointerId !== pointerId)) return;
    active = false;
    try { area.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;

    const dt = Math.max(16, performance.now() - startT);
    const absX = Math.abs(dx), absY = Math.abs(dy);
    const vx = absX / dt, vy = absY / dt;

    // Clean tap -> 3D flip to Liner Notes!
    if (absX < 10 && absY < 10 && dt < 350) {
      shell.classList.remove("dragging");
      shell.style.transform = "";
      clearGlow();
      if (STATE.current && !STATE.embedOpen) openLinerNotes();
      return;
    }

    const triggerX = absX >= absY && (absX > 72 || (absX > 36 && vx > 0.45));
    const triggerY = absY > absX && (absY > 68 || (absY > 36 && vy > 0.45));

    if (triggerX) {
      if (dx < 0) animateCardExit("left", () => skipCurrent());
      else animateCardExit("right", () => goNext(true));
    } else if (triggerY) {
      if (dy < 0) {
        clearGlow();
        toggleKeepCurrent();
        animateKeepPop();
      } else {
        animateCardExit("down", () => dropCurrent());
      }
    } else {
      // Spring snap-back!
      shell.classList.remove("dragging");
      shell.style.transform = "";
      clearGlow();
    }
  };

  area.addEventListener("pointerup", endDrag);
  area.addEventListener("pointercancel", endDrag);
}

function setupSeekBarDrag() {
  const wrap = $("seekWrap");
  let dragging = false;
  const seekAt = (clientX) => {
    const rect = wrap.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const dur = isFinite(engine.audio.duration) && engine.audio.duration > 0 ? engine.audio.duration : 30;
    jumpAudioTo(ratio * dur);
  };
  wrap.addEventListener("pointerdown", (e) => {
    dragging = true;
    wrap.setPointerCapture(e.pointerId);
    seekAt(e.clientX);
  });
  wrap.addEventListener("pointermove", (e) => {
    if (dragging) seekAt(e.clientX);
  });
  wrap.addEventListener("pointerup", () => { dragging = false; });
}

function wireEvents() {
  if ($("btnMenuTree")) $("btnMenuTree").addEventListener("click", (e) => { e.stopPropagation(); toggleMenuTree(); });
  if ($("btnMenuTreeClose")) $("btnMenuTreeClose").addEventListener("click", () => toggleMenuTree(false));
  if ($("menuTreeBackdrop")) $("menuTreeBackdrop").addEventListener("click", () => toggleMenuTree(false));
  if ($("treeAutoDig")) $("treeAutoDig").addEventListener("click", () => openModal("autoDigModal"));
  if ($("treeStockMgr")) $("treeStockMgr").addEventListener("click", () => openModal("stockModal"));
  if ($("treeQueueModal")) $("treeQueueModal").addEventListener("click", () => openModal("queueModal"));
  if ($("btnEmptyStartDig")) $("btnEmptyStartDig").addEventListener("click", (e) => { e.stopPropagation(); openModal("autoDigModal"); });

  if ($("btnTuner")) {
    $("btnTuner").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTunerSheet();
    });
  }
  if ($("btnTunerClose")) {
    $("btnTunerClose").addEventListener("click", (e) => {
      e.stopPropagation();
      toggleTunerSheet(false);
    });
  }

  // Modals close
  document.querySelectorAll("[data-close]").forEach(b => {
    b.onclick = () => closeModal(b.dataset.close);
  });
  document.querySelectorAll(".modal").forEach(m => {
    m.addEventListener("click", (e) => { if (e.target === m) m.classList.remove("open"); });
  });

  // PC / SP View Switcher + Mobile Viewport Guard
  $("btnViewPc").onclick = () => { applyDigViewMode("pc", true); showToast("PCスタジオ版に切り替えました", 1500); };
  $("btnViewSp").onclick = () => { applyDigViewMode("sp", true); showToast("スマホ版に切り替えました", 1500); };
  window.addEventListener("orientationchange", () => setTimeout(() => resetMobileViewport(), 250));
  window.addEventListener("resize", () => updateAppHeightVar(false));
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (!document.querySelector(".modal.open")) updateAppHeightVar(false);
    });
  }

  // PC Sidebar Tabs
  $("pcSbTabs").querySelectorAll("[data-pcsb]").forEach(b => {
    b.onclick = () => { STATE.pcSbTab = b.dataset.pcsb; renderPcSidebar(); };
  });

  // KEPT Playlist Mode controls
  $("btnPlayKeptFlow").onclick = () => startKeptPlaylist(STATE.basketGenre, "flow");
  $("btnPlayKeptShuffle").onclick = () => startKeptPlaylist(STATE.basketGenre, "shuffle");
  $("btnStopKeptPl").onclick = () => { stopKeptPlaylist(); renderBasketModal(); };
  $("btnPlModePill").onclick = () => stopKeptPlaylist();

  // Header & Nav
  $("stockPill").onclick = () => openModal("stockModal");
  $("navAutoDig").onclick = () => openModal("autoDigModal");
  $("navJson").onclick = () => openModal("jsonModal");
  $("navTaste").onclick = () => openModal("tasteModal");
  $("navBasket").onclick = () => openModal("basketModal");
  $("spBtn").onclick = () => openModal("spModal");
  $("btnFilter").onclick = () => openModal("filterModal");
  $("btnOpenStockFromJson").onclick = () => { closeModal("jsonModal"); openModal("stockModal"); };
  $("btnOpenStockFromTaste").onclick = () => { closeModal("tasteModal"); openModal("stockModal"); };

  $("btnFlowToggle").onclick = () => {
    STATE.flowMode = !STATE.flowMode;
    savePrefs();
    updateHeaderStats();
    showToast(STATE.flowMode ? "FLOW: ON（音響・文脈の滑らか接続）" : "FLOW: OFF（独立選曲）");
  };

  // 3D Flip (tap on coverBox is handled cleanly inside setupSwipeGestures)
  $("btnFlipToBack").onclick = () => openLinerNotes();
  $("btnFlipToFront").onclick = () => {
    $("cardRotator").classList.remove("flipped");
  };
  $("btnBackToCoverBottom").onclick = $("btnFlipToFront").onclick;
  $("btnChainDigCurrent").onclick = () => {
    if (!STATE.current) return;
    $("digKeyword").value = STATE.current.artist;
    selectDigMode("chain");
    openModal("autoDigModal");
  };

  // Sub-bar: Prev/Undo, Track Radio, Up Next / Session modal
  $("btnPrevTrack").onclick = () => goPrevTrack();
  $("nextModeLabel").onclick = () => openModal("queueModal");
  $("unplayedCnt").onclick = () => openModal("queueModal");
  $("btnRadioToggle").onclick = () => {
    if (STATE.radioSeed) {
      STATE.radioSeed = null;
      buildUpNextQueue(5);
      updateHeaderStats();
      showToast("TRACK RADIO を解除しました");
    } else if (STATE.current) {
      STATE.radioSeed = STATE.current;
      buildUpNextQueue(5);
      updateHeaderStats();
      showToast(`RADIO開始: 「${STATE.current.title}」に近い音色で選曲します`, 2800);
    }
  };

  // Queue Modal tabs & shuffle
  $("qTabUpNext").onclick = () => {
    $("qTabUpNext").className = "btn-y"; $("qTabSession").className = "btn-dim";
    $("qPanelUpNext").classList.remove("is-hidden"); $("qPanelSession").classList.add("is-hidden");
  };
  $("qTabSession").onclick = () => {
    $("qTabSession").className = "btn-y"; $("qTabUpNext").className = "btn-dim";
    $("qPanelSession").classList.remove("is-hidden"); $("qPanelUpNext").classList.add("is-hidden");
  };
  $("btnShuffleUpNext").onclick = () => { buildUpNextQueue(5); renderQueueModal(); updateHeaderStats(); };

  // VocaColle preset chips
  $("vocaPresetRow").querySelectorAll("[data-vq]").forEach(ch => {
    ch.onclick = () => { $("digKeyword").value = ch.dataset.vq; };
  });

  // Embedded MV / Full Player controls
  $("btnMvToggle").onclick = () => {
    if (STATE.embedOpen) closeEmbedPlayer();
    else openEmbedPlayer();
  };
  $("btnCloseEmbed").onclick = () => closeEmbedPlayer();
  $("embedTabs").querySelectorAll(".emb-tab").forEach(b => {
    b.onclick = () => {
      if (!STATE.current) return;
      STATE.embedSrc = b.dataset.esrc;
      renderEmbedStage(STATE.current, STATE.embedSrc);
    };
  });

  // Direct YouTube / NicoNico URL add in +JSON modal
  $("btnAddDirectUrl").onclick = async () => {
    const raw = $("directUrlInput").value.trim();
    const parsed = parseExternalMediaUrl(raw);
    if (!parsed) { showToast("YouTube URL または ニコニコ sm番号 を入力してください"); return; }
    let title = parsed.type === "nico" ? `NicoNico ${parsed.id}` : `YouTube ${parsed.id}`;
    let artist = parsed.type === "nico" ? "ニコニコ動画" : "YouTube";
    let cover = parsed.type === "yt" ? `https://i.ytimg.com/vi/${parsed.id}/hqdefault.jpg` : "";

    // Try VocaDB lookup for rich title/artist if it's a known song
    try {
      const r = await fetch(`https://vocadb.net/api/songs/byPv?pvService=${parsed.type === "nico" ? "NicoNicoDouga" : "Youtube"}&pvId=${encodeURIComponent(parsed.id)}&fields=ThumbUrl`);
      if (r.ok) {
        const d = await r.json();
        if (d?.defaultName) title = d.defaultName;
        if (d?.artistString) artist = d.artistString;
        if (d?.thumbUrl) cover = d.thumbUrl;
      }
    } catch (_) {}

    if (parsed.type === "sc") {
      const slug = parsed.id.split("/").filter(Boolean);
      artist = decodeURIComponent(slug[slug.length - 2] || "SoundCloud");
      title = decodeURIComponent(slug[slug.length - 1] || "SoundCloud Track").replace(/[-_]+/g, " ");
    }
    const tr = normalizeIncomingTrack({
      title, artist, cover,
      album: parsed.type === "nico" ? `NicoNico (${parsed.id})` : (parsed.type === "sc" ? "SoundCloud" : "YouTube Direct"),
      rawGenre: parsed.type === "nico" ? "Vocaloid" : "Indie",
      ytId: parsed.type === "yt" ? parsed.id : "",
      nicoId: parsed.type === "nico" ? parsed.id : "",
      scUrl: parsed.type === "sc" ? parsed.id : "",
      route: "URL直接追加",
      source: parsed.type === "nico" ? "niconico" : (parsed.type === "sc" ? "soundcloud" : "youtube")
    }, "URL直接追加");
    await dbPut(STATE.db, "tracks", tr);
    const exIdx = STATE.tracks.findIndex(x => x.id === tr.id);
    if (exIdx >= 0) STATE.tracks[exIdx] = tr;
    else STATE.tracks.push(tr);
    $("directUrlInput").value = "";
    closeModal("jsonModal");
    updateHeaderStats();
    await loadTrack(tr, true);
    showToast(`追加しました: ${tr.title}`);
  };

  $("selFatigueMin").onchange = (e) => {
    STATE.fatigueMin = Number(e.target.value) || 0;
    STATE.fatigueNotifiedCount = 0;
    savePrefs();
  };

  // Playback controls
  $("btnPlay").onclick = () => {
    if (!STATE.current) { goNext(true); return; }
    if (STATE.sp.activePlayback) {
      ensureSpToken().then(async token => {
        if (!token) return;
        if (STATE.sp.isPlaying) {
          await spPausePlayback(token, STATE.sp.deviceId);
          STATE.sp.isPlaying = false;
          $("btnPlay").textContent = "▶ SP FULL";
          $("btnPlay").className = "btn-y btn-play";
        } else {
          await spResumePlayback(token, STATE.sp.deviceId);
          STATE.sp.isPlaying = true;
          $("btnPlay").textContent = "❚❚ SP FULL";
          $("btnPlay").className = "btn-g btn-play";
        }
      });
      return;
    }
    if (!STATE.current.previewUrl && (STATE.current.ytId || STATE.current.nicoId)) {
      if (STATE.embedOpen) closeEmbedPlayer();
      else openEmbedPlayer(STATE.current.nicoId ? "nico" : "yt");
      return;
    }
    const a = engine.audio;
    if (!a.src) { startTrackAudio(STATE.current, true); return; }
    if (a.paused) {
      if (!engine.dspReady && engine.corsMode !== "fallback") engine.initDspIfPossible(a.src);
      bindAudioEvents();
      if (engine.ctx && engine.ctx.state === "suspended") engine.ctx.resume().catch(() => {});
      engine.applySoftGain(STATE.current, true);
      a.play().catch(() => {});
    } else {
      a.pause();
    }
  };

  $("btnLoop").onclick = () => {
    STATE.loopMode = !STATE.loopMode;
    engine.audio.loop = STATE.loopMode;
    $("btnLoop").classList.toggle("on", STATE.loopMode);
    $("btnLoop").textContent = STATE.loopMode ? "↻ LOOP" : "→ AUTO";
    savePrefs();
    showToast(STATE.loopMode ? "↻ ループ再生 ON（同じ曲を繰り返し再生）" : "→ 自動次曲 ON（終了後に次の曲へ）");
  };

  // Jump buttons (0s / 8s / サビ)
  document.querySelectorAll("[data-jump]").forEach(btn => {
    btn.onclick = () => {
      const v = Number(btn.dataset.jump);
      if (v === 15) {
        jumpAudioTo(STATE.currentPeakSec || 13);
        showToast(`サビ/ピーク位置 (${formatTime(STATE.currentPeakSec || 13)}) へジャンプ`, 1400);
      } else {
        jumpAudioTo(v);
      }
    };
  });

  $("btnAutoHook").onclick = () => {
    STATE.autoHook = !STATE.autoHook;
    savePrefs();
    updateHeaderStats();
    showToast(STATE.autoHook ? "HOOK: ON（曲切替時に自動でサビ付近から再生）" : "HOOK: OFF（0秒から再生）");
  };

  $("btnNorm").onclick = () => {
    const order = ["auto", "night", "off"];
    STATE.normMode = order[(order.indexOf(STATE.normMode) + 1) % order.length];
    engine.setNormMode(STATE.normMode);
    savePrefs();
    updateHeaderStats();
    const comp = engine.calcCompensation(STATE.current);
    if (STATE.normMode === "auto") showToast(`音圧均一化: AUTO (-14 LUFS目標 / 現在 ${comp.gainDb.toFixed(1)}dB)`);
    else if (STATE.normMode === "night") showToast(`音圧均一化: NIGHT (-17 LUFS夜間 / 現在 ${comp.gainDb.toFixed(1)}dB)`);
    else showToast("音圧均一化: OFF (原音 0dB)");
  };

  engine.onModeChange = () => updateHeaderStats();

  // Actions (with crisp fly-out / keep-pop feedback!)
  $("btnSkip").onclick = () => animateCardExit("left", () => skipCurrent());
  $("btnDrop").onclick = () => animateCardExit("down", () => dropCurrent());
  $("btnKeep").onclick = () => { toggleKeepCurrent(); animateKeepPop(); };
  $("btnNext").onclick = () => animateCardExit("right", () => goNext(true));

  // Chaos slider
  $("chaosSlider").addEventListener("input", (e) => {
    STATE.chaos = Number(e.target.value);
    clearTimeout(STATE._chaosT);
    STATE._chaosT = setTimeout(() => { buildUpNextQueue(5); updateHeaderStats(); }, 180);
    updateHeaderStats();
    savePrefs();
  });

  // Auto Dig
  $("digModeGrid").querySelectorAll("[data-mode]").forEach(c => {
    c.onclick = () => selectDigMode(c.dataset.mode);
  });
  $("btnStartDig").onclick = () => runAutoDig(false);
  $("btnChaosIndieDig").onclick = () => runAutoDig(true);
  $("btnNewReleaseDig").onclick = () => runFavoriteNewReleaseCheck();
  $("btnImportSpPlToStock").onclick = () => importSelectedSpotifyPlaylistToStock();
  $("scenePresetGrid").querySelectorAll("[data-scene]").forEach(btn => {
    btn.onclick = () => {
      const target = STATE.filterScene === btn.dataset.scene ? "" : btn.dataset.scene;
      applyScenePreset(target);
      renderFilterModal();
      closeModal("filterModal");
      goNext(true);
    };
  });

  // JSON & Stock Clear
  $("btnPickJsonFile").onclick = () => $("jsonFileInput").click();
  $("jsonFileInput").onchange = async (e) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    await importDroppedFiles(files);
    e.target.value = "";
  };

  $("btnDelByCond").onclick = async () => {
    const g = $("stockDelGenre").value;
    const kw = normStr($("stockDelKeyword").value);
    const protectKept = $("chkProtectKept").checked;
    if (!g && !kw) {
      showToast("消去するジャンルかキーワードを指定してください");
      return;
    }
    const targets = STATE.tracks.filter(t => {
      if (t.dropped) return false;
      if (protectKept && t.kept) return false;
      const matchG = !g || t.subgenre === g || t.subgenre2 === g;
      const matchK = !kw || normStr(`${t.title} ${t.artist} ${t.album} ${t.route}`).includes(kw);
      return matchG && matchK;
    });
    if (!targets.length) { showToast("条件に一致する曲がありません"); return; }
    if (!confirm(`条件に一致する ${targets.length}曲 をSTOCKから消去しますか？`)) return;
    const ids = new Set(targets.map(t => t.id));
    await dbDeleteMany(STATE.db, "tracks", Array.from(ids));
    await dbSetMeta(STATE.db, "user_cleared_stock", true);
    STATE.tracks = STATE.tracks.filter(t => !ids.has(t.id));
    rebuildTasteFromTracks();
    renderStockModal();
    updateHeaderStats();
    showToast(`${targets.length}曲をSTOCKから消去しました`);
    if (STATE.current && ids.has(STATE.current.id)) {
      if (STATE.tracks.some(t => !t.dropped)) await goNext(false);
      else resetStageToEmpty();
    }
  };

  $("btnClearUnkept").onclick = async () => {
    const targets = STATE.tracks.filter(t => !t.dropped && !t.kept);
    if (!targets.length) { showToast("消去する未キープ曲はありません"); return; }
    if (!confirm(`未キープの通常ストック ${targets.length}曲 をすべて消去しますか？\n（★KEPT / BASKETの曲は残ります）`)) return;
    const ids = new Set(targets.map(t => t.id));
    await dbDeleteMany(STATE.db, "tracks", Array.from(ids));
    await dbSetMeta(STATE.db, "user_cleared_stock", true);
    STATE.tracks = STATE.tracks.filter(t => !ids.has(t.id));
    STATE.filterGenre = "";
    rebuildTasteFromTracks();
    renderStockModal();
    updateHeaderStats();
    showToast(`未キープ ${targets.length}曲 を消去しました（BASKET保持）`);
    if (STATE.current && ids.has(STATE.current.id)) {
      if (STATE.tracks.some(t => !t.dropped)) await goNext(false);
      else resetStageToEmpty();
    }
  };

  $("btnClearDropped").onclick = async () => {
    const targets = STATE.tracks.filter(t => t.dropped);
    if (!targets.length) { showToast("DROP済みの曲はありません"); return; }
    if (!confirm(`DROP済みの履歴 ${targets.length}曲 を削除しますか？`)) return;
    const ids = new Set(targets.map(t => t.id));
    await dbDeleteMany(STATE.db, "tracks", Array.from(ids));
    STATE.tracks = STATE.tracks.filter(t => !ids.has(t.id));
    rebuildTasteFromTracks();
    renderStockModal();
    updateHeaderStats();
    showToast(`DROP履歴 ${targets.length}曲 を削除しました`);
  };

  $("btnClearAllStock").onclick = async () => {
    if (!STATE.tracks.length) { showToast("STOCKはすでに空です"); return; }
    if (!confirm(`BASKET(KEPT)を含む全 ${STATE.tracks.length}曲 を完全に消去しますか？\n必要なら先に「+JSON → 全データJSON出力」でバックアップしてください。`)) return;
    await dbClearStore(STATE.db, "tracks");
    await dbSetMeta(STATE.db, "user_cleared_stock", true);
    STATE.tracks = [];
    STATE.filterGenre = "";
    STATE.recentArtists = [];
    try { localStorage.removeItem("dig_recent_artists_v2"); } catch (_) {}
    rebuildTasteFromTracks();
    resetStageToEmpty();
    renderStockModal();
    closeModal("stockModal");
    showToast("全STOCKを完全に消去しました");
  };
  $("btnLoadJsonPaste").onclick = () => importJsonText($("jsonPaste").value);
  $("btnExportBackup").onclick = () => {
    downloadJson(`digstation_backup_${new Date().toISOString().slice(0,10)}.json`, {
      exportedAt: new Date().toISOString(),
      tracks: STATE.tracks
    });
    showToast("全データをJSON出力しました");
  };

  // Taste modal toggles
  $("chkExcludeKept").onchange = (e) => { STATE.excludeKept = e.target.checked; savePrefs(); updateHeaderStats(); };
  $("chkFlowMode").onchange = (e) => { STATE.flowMode = e.target.checked; savePrefs(); updateHeaderStats(); };
  $("chkNormMode").onchange = (e) => { STATE.normMode = e.target.checked ? "auto" : "off"; engine.setNormMode(STATE.normMode); savePrefs(); updateHeaderStats(); };
  $("chkAutoHook").onchange = (e) => { STATE.autoHook = e.target.checked; savePrefs(); updateHeaderStats(); };

  $("btnReclassifyAll").onclick = async () => {
    STATE.tracks = STATE.tracks.map(t => enrichTrack(t));
    await dbPutMany(STATE.db, "tracks", STATE.tracks);
    rebuildTasteFromTracks();
    updateHeaderStats();
    renderTasteModal();
    showToast(`全${STATE.tracks.length}曲のジャンル・音響解析を更新しました`);
  };
  $("btnResetTaste").onclick = () => {
    STATE.taste = { genres: {}, artists: {}, decades: {}, sonicSum: [0,0,0,0,0], sonicWeight: 0 };
    renderTasteModal();
    showToast("好み学習を一時リセットしました（KEPT曲は残っています）");
  };

  // Basket
  $("basketSearch").oninput = () => renderBasketModal();
  $("btnExportBasket").onclick = () => {
    const kept = STATE.tracks.filter(t => t.kept && !t.dropped);
    downloadJson(`digstation_basket_${new Date().toISOString().slice(0,10)}.json`, { tracks: kept });
  };
  $("btnPushBasketSp").onclick = () => createSpotifyPlaylistFromBasket();

  // Filter
  $("btnClearFilter").onclick = () => {
    STATE.filterGenre = "";
    STATE.filterScene = "";
    STATE.filterMinQuality = 45;
    savePrefs();
    updateHeaderStats();
    closeModal("filterModal");
    goNext(true);
  };
  $("btnApplyFilter").onclick = () => {
    STATE.filterMinQuality = Number($("filterMinQuality").value) || 0;
    savePrefs();
    updateHeaderStats();
    closeModal("filterModal");
    goNext(true);
  };

  // v2.2.1: Segmented REGION / COUNT bars (zero white Android select dialog)
  if ($("digRegionBar")) {
    $("digRegionBar").querySelectorAll("[data-region]").forEach(btn => {
      btn.onclick = () => {
        const val = btn.dataset.region || "JP";
        if ($("digRegion")) $("digRegion").value = val;
        $("digRegionBar").querySelectorAll("[data-region]").forEach(b => b.classList.toggle("active", b === btn));
      };
    });
  }
  if ($("digCountBar")) {
    $("digCountBar").querySelectorAll("[data-count]").forEach(btn => {
      btn.onclick = () => {
        const val = btn.dataset.count || "50";
        if ($("digCount")) $("digCount").value = val;
        $("digCountBar").querySelectorAll("[data-count]").forEach(b => b.classList.toggle("active", b === btn));
      };
    });
  }

  // Spotify
  if ($("spRedirectUri")) {
    $("spRedirectUri").addEventListener("change", () => {
      const v = $("spRedirectUri").value.trim();
      if (v) localStorage.setItem("dig_sp_redirect_uri", v);
      else {
        localStorage.removeItem("dig_sp_redirect_uri");
        $("spRedirectUri").value = getSpotifyRedirectUri();
      }
    });
  }
  $("btnCopyRedirect").onclick = () => {
    const inp = $("spRedirectUri");
    const val = (inp?.value || getSpotifyRedirectUri()).trim();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).catch(() => {
        try { inp.select(); document.execCommand("copy"); } catch (_) {}
      });
    } else if (inp) {
      try { inp.select(); document.execCommand("copy"); } catch (_) {}
    }
    showToast("Redirect URI をコピーしました");
  };
  $("btnSpConnect").onclick = () => connectSpotify();
  $("btnSpDisconnect").onclick = () => {
    STATE.sp.accessToken = ""; STATE.sp.refreshToken = ""; STATE.sp.expiresAt = 0;
    saveSpotifyStorage();
    showToast("Spotify接続を解除しました");
  };
  $("btnRefreshSpPl").onclick = () => fetchSpotifyPlaylists();
  if ($("btnSpConnectMode")) {
    $("btnSpConnectMode").onclick = () => {
      STATE.sp.connectMode = !STATE.sp.connectMode;
      saveSpotifyStorage();
      if (STATE.sp.connectMode) {
        refreshSpotifyDevices(false);
        showToast("Spotify Connect フル再生: ON（Spotifyアプリ起動中の端末で再生します）", 2800);
      } else {
        stopSpConnectPoll();
        showToast("Spotify Connect フル再生: OFF（30秒試聴モード）", 2000);
      }
    };
  }
  if ($("btnRefreshSpDevices")) {
    $("btnRefreshSpDevices").onclick = () => refreshSpotifyDevices(false);
  }
  if ($("spDeviceSelect")) {
    $("spDeviceSelect").onchange = (e) => {
      STATE.sp.deviceId = e.target.value || "";
      STATE.sp.deviceName = e.target.selectedOptions?.[0]?.textContent || "";
      saveSpotifyStorage();
    };
  }
  // v2.2.0: SEED x CHAOS UI wiring
  document.querySelectorAll(".seed-type-btn").forEach(btn => {
    btn.onclick = () => {
      selectedSeedType = btn.dataset.seedType || "track";
      document.querySelectorAll(".seed-type-btn").forEach(b => b.classList.toggle("active", b === btn));
    };
  });
  if ($("btnSeedFromCurrent")) {
    $("btnSeedFromCurrent").onclick = () => {
      if (!STATE.current) { showToast("再生中の曲がありません"); return; }
      selectedSeedType = "track";
      document.querySelectorAll(".seed-type-btn").forEach(b => b.classList.toggle("active", b.dataset.seedType === "track"));
      if ($("seedQueryInput")) $("seedQueryInput").value = `${STATE.current.title} ${STATE.current.artist}`;
      runSeedChaosDig({
        type: "track",
        id: STATE.current.id,
        label: `${STATE.current.title} / ${STATE.current.artist}`,
        seedArtists: [STATE.current.artist],
        baseYear: STATE.current.year || null,
        seedTracks: [STATE.current]
      });
    };
  }
  // v2.2.4: 2-tab AUTO DIG switching (通常DIG / Spotify起点)
  const switchDigTab = (tab) => {
    const isSeed = tab === "seed";
    if ($("tabDigNormal")) $("tabDigNormal").classList.toggle("active", !isSeed);
    if ($("tabDigSeed")) $("tabDigSeed").classList.toggle("active", isSeed);
    if ($("digPanelNormal")) $("digPanelNormal").classList.toggle("is-hidden", isSeed);
    if ($("digPanelSeed")) $("digPanelSeed").classList.toggle("is-hidden", !isSeed);
    if (isSeed && STATE.sp.accessToken && (!STATE.sp.playlists || !STATE.sp.playlists.length)) {
      fetchSpotifyPlaylists();
    }
  };
  if ($("tabDigNormal")) $("tabDigNormal").onclick = () => switchDigTab("normal");
  if ($("tabDigSeed")) $("tabDigSeed").onclick = () => switchDigTab("seed");
  if ($("btnSeedOpenSpModal")) $("btnSeedOpenSpModal").onclick = () => { closeModal("autoDigModal"); openModal("spModal"); };
  if ($("btnSeedSpToggleFull")) {
    $("btnSeedSpToggleFull").onclick = () => {
      if (!STATE.sp.accessToken) { closeModal("autoDigModal"); openModal("spModal"); return; }
      if ($("btnSpConnectMode")) $("btnSpConnectMode").click();
    };
  }
  if ($("btnSeedPlRefresh")) $("btnSeedPlRefresh").onclick = () => fetchSpotifyPlaylists();
  if ($("seedSpPlSelect")) {
    $("seedSpPlSelect").onchange = (e) => {
      STATE.sp.targetPlaylistId = e.target.value || "";
      if ($("spTargetPlaylist")) $("spTargetPlaylist").value = STATE.sp.targetPlaylistId;
      saveSpotifyStorage();
    };
  }
  if ($("btnSeedImportPlDirect")) {
    $("btnSeedImportPlDirect").onclick = () => {
      const plId = $("seedSpPlSelect")?.value || STATE.sp.targetPlaylistId;
      if (plId) {
        STATE.sp.targetPlaylistId = plId;
        if ($("spTargetPlaylist")) $("spTargetPlaylist").value = plId;
      }
      importSelectedSpotifyPlaylistToStock();
    };
  }
  if ($("btnSeedFromSpPl")) {
    $("btnSeedFromSpPl").onclick = async () => {
      const token = await ensureSpToken();
      const plId = $("seedSpPlSelect")?.value || STATE.sp.targetPlaylistId || $("spTargetPlaylist")?.value;
      if (!token || !plId) {
        showToast("先にSP設定からSpotify接続＆プレイリスト選択をしてください", 2800);
        return;
      }
      const bundle = await spFetchSeedBundle(token, "playlist", plId);
      if (bundle) runSeedChaosDig(bundle);
      else showToast("プレイリスト情報の取得に失敗しました");
    };
  }
  if ($("btnRunSeedChaos")) $("btnRunSeedChaos").onclick = () => runSeedChaosDig();
  if ($("btnClearSeed")) $("btnClearSeed").onclick = () => clearSeedMode(false);
  $("spTargetPlaylist").onchange = (e) => {
    STATE.sp.targetPlaylistId = e.target.value;
    saveSpotifyStorage();
  };

  // Keyboard shortcuts (PC convenience)
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
    if (e.code === "Space") { e.preventDefault(); $("btnPlay").click(); }
    else if (e.key === "ArrowRight") goNext(true);
    else if (e.key === "ArrowLeft") skipCurrent();
    else if (e.key === "ArrowUp") toggleKeepCurrent();
    else if (e.key === "ArrowDown") dropCurrent();
  });

  setupSwipeGestures();
  setupSeekBarDrag();
  setupDragAndDrop();
}

/* =========================================================================
   11. BOOTSTRAP
   ========================================================================= */


// =========================================================================
// v2.2.0: SEED (TRACK / ALBUM / PLAYLIST) x CHAOS MIX ENGINE
// =========================================================================
let selectedSeedType = "track";

function updateSeedBadgeUI() {
  const badge = $("seedActiveBadge");
  const clrBtn = $("btnClearSeed");
  if (!badge) return;
  if (!STATE.seedMode) {
    badge.classList.add("is-hidden");
    badge.textContent = "";
    if (clrBtn) clrBtn.classList.add("is-hidden");
    return;
  }
  const typeJp = STATE.seedMode.type === "album" ? "アルバム" : (STATE.seedMode.type === "playlist" ? "プレイリスト" : "曲");
  badge.classList.remove("is-hidden");
  badge.textContent = `ACTIVE SEED [${typeJp}]: ${STATE.seedMode.label} / CHAOS ${STATE.chaos}%`;
  if (clrBtn) clrBtn.classList.remove("is-hidden");
}

function clearSeedMode(silent = false) {
  STATE.seedMode = null;
  updateSeedBadgeUI();
  buildUpNextQueue(5);
  updateHeaderStats();
  if (!silent) showToast("起点ミックスを解除しました");
}

async function runSeedChaosDig(explicitBundle = null) {
  const qRaw = ($("seedQueryInput")?.value || "").trim();
  const chaos = STATE.chaos / 100;
  const region = $("digRegion")?.value || "JP";
  const progBox = $("digProgBox");
  const progFill = $("digProgFill");
  const progHead = $("digProgHead");
  const progPct = $("digProgPct");
  const logEl = $("digLog");

  const setProg = (pct, head, line) => {
    if (progBox) progBox.classList.remove("is-hidden");
    if (progFill) progFill.style.width = `${Math.min(100, pct)}%`;
    if (progHead && head) progHead.textContent = head;
    if (progPct) progPct.textContent = `${Math.round(pct)}%`;
    if (logEl && line) {
      logEl.textContent = (logEl.textContent ? logEl.textContent + "\n" : "") + line;
      logEl.scrollTop = logEl.scrollHeight;
    }
  };

  if (logEl) logEl.textContent = "";
  setProg(8, "SEED RESOLVING...", `起点ミックス開始 (CHAOS: ${STATE.chaos}%)`);

  let bundle = explicitBundle;
  const token = await ensureSpToken();

  if (!bundle) {
    const parsed = spParseSpotifyUrl(qRaw);
    if (parsed) {
      if (!token) {
        showToast("Spotify URLを起点にするにはSPボタンから接続してください", 3000);
        return;
      }
      bundle = await spFetchSeedBundle(token, parsed.type, parsed.id);
    } else if (qRaw && token) {
      const hits = await spSearchSeedEntities(token, qRaw, selectedSeedType);
      if (hits.length) {
        bundle = await spFetchSeedBundle(token, selectedSeedType, hits[0].id);
      }
    } else if (qRaw && !token) {
      // Fallback: non-Spotify iTunes search as Track/Album seed
      const entity = selectedSeedType === "album" ? "album" : "song";
      const rows = await itunesSearch(qRaw, region, 12);
      if (rows.length) {
        const first = rows[0];
        bundle = {
          type: selectedSeedType === "album" ? "album" : "track",
          id: first.id,
          label: selectedSeedType === "album" ? `${first.album || first.title} / ${first.artist}` : `${first.title} / ${first.artist}`,
          seedArtists: [...new Set(rows.slice(0, 4).map(r => r.artist).filter(Boolean))],
          baseYear: first.year || null,
          seedTracks: rows.slice(0, 8)
        };
      }
    } else if (STATE.current) {
      bundle = {
        type: "track",
        id: STATE.current.id,
        label: `${STATE.current.title} / ${STATE.current.artist}`,
        seedArtists: [STATE.current.artist],
        baseYear: STATE.current.year || null,
        seedTracks: [STATE.current]
      };
    }
  }

  if (!bundle) {
    showToast("起点となる曲・アルバム・プレイリストが見つかりませんでした", 2800);
    return;
  }

  setProg(24, `SEED: ${bundle.label}`, `起点確定: [${bundle.type.toUpperCase()}] ${bundle.label}`);

  // 1. Collect seed tracks (enrich missing previewUrl from iTunes so playback never stalls)
  const freshTracks = [];
  const seedTrackIds = new Set();
  const maxSeedKeep = chaos < 0.35 ? 10 : (chaos < 0.70 ? 6 : 3);
  for (const st of (bundle.seedTracks || []).slice(0, maxSeedKeep)) {
    let previewUrl = st.previewUrl || "";
    let cover = st.cover || "";
    if (!previewUrl && st.title && st.artist) {
      try {
        const hits = await itunesSearch(`${st.artist} ${st.title}`, region, 3);
        if (hits[0]) {
          previewUrl = hits[0].previewUrl || "";
          if (!cover) cover = hits[0].cover || "";
        }
      } catch (_) {}
    }
    const rawId = st.id || (st.spotifyUri ? `sp_${st.spotifyUri.split(":").pop()}` : `seed_${normStr(st.artist).slice(0,18)}_${normStr(st.title).slice(0,18)}_${Date.now()}`);
    const enriched = enrichTrack({
      id: rawId,
      title: st.title,
      artist: st.artist,
      album: st.album || "",
      year: String(st.year || bundle.baseYear || ""),
      genre: st.genre || "Indie Rock",
      cover,
      previewUrl,
      spotifyUri: st.spotifyUri || "",
      source: st.spotifyUri ? "spotify" : "itunes",
      route: `SEED:${bundle.type} (${bundle.label})`,
      kept: false,
      dropped: false,
      playedCount: 0,
      addedAt: Date.now()
    });
    if (enriched) {
      freshTracks.push(enriched);
      seedTrackIds.add(enriched.id);
    }
  }

  setProg(48, "OPEN-DATA GRAPH...", `関連アーティスト探索中 (CHAOS ${STATE.chaos}%)...`);

  // 2. Expand via DIGSTATION Open-Data Discovery Brain (ListenBrainz + Wikipedia + iTunes)
  const anchorArtists = (bundle.seedArtists || []).filter(Boolean).slice(0, 4);
  const discoveredArtists = new Set();
  for (const art of anchorArtists) {
    try {
      const lb = await fetchListenBrainzSimilar(art);
      const lbSlice = chaos >= 0.65 ? lb.slice(2, 10) : lb.slice(0, 6);
      lbSlice.forEach(a => a && discoveredArtists.add(a));
    } catch (_) {}
    if (chaos >= 0.40) {
      try {
        const wk = await fetchWikipediaRelatedArtists(art);
        wk.slice(0, chaos >= 0.70 ? 6 : 3).forEach(a => a && discoveredArtists.add(a));
      } catch (_) {}
    }
  }

  // Mix ratio: Low CHAOS = anchor artists + closest neighbors; High CHAOS = mostly discovered rabbit-hole artists
  const neighborArr = [...discoveredArtists].filter(a => !anchorArtists.some(sa => normStr(sa) === normStr(a)));
  const searchPool = chaos < 0.30
    ? [...anchorArtists.slice(0, 3), ...neighborArr.slice(0, 3)]
    : (chaos < 0.68
      ? [...anchorArtists.slice(0, 2), ...neighborArr.slice(0, 6)]
      : [...neighborArr.slice(0, 9), ...anchorArtists.slice(0, 1)]);

  setProg(68, "CATALOG FETCH...", `候補アーティスト ${searchPool.length}組からトラック収集中...`);

  const perArtLimit = chaos >= 0.70 ? 3 : 4;
  for (const artName of searchPool.slice(0, 8)) {
    try {
      const rows = await itunesSearch(artName, region, perArtLimit + 2);
      const picked = rows.slice(0, perArtLimit).map((r, ri) => enrichTrack({
        ...r,
        id: r.id || `seed_it_${normStr(r.artist).slice(0,14)}_${normStr(r.title).slice(0,14)}_${ri}`,
        genre: r.genre || "Indie Rock",
        kept: false,
        dropped: false,
        playedCount: 0,
        addedAt: Date.now(),
        route: `SEED:${bundle.type} × CHAOS ${STATE.chaos}% (${artName})`
      }));
      picked.filter(Boolean).forEach(t => freshTracks.push(t));
    } catch (_) {}
  }

  // Deduplicate & save into DB + STATE.freshDigQueue
  const seenKey = new Set();
  const uniqueFresh = [];
  for (const t of freshTracks) {
    const k = `${normStr(t.artist)}::${normStr(t.title)}`;
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    uniqueFresh.push(t);
  }

  if (uniqueFresh.length) {
    await dbPutMany(STATE.db, "tracks", uniqueFresh);
    const byId = new Map(STATE.tracks.map(t => [t.id, t]));
    uniqueFresh.forEach(t => byId.set(t.id, t));
    STATE.tracks = [...byId.values()];
    STATE.freshDigQueue = [...uniqueFresh];
    STATE.freshDigLabel = `SEED:${bundle.type}`;
  }

  STATE.radioSeed = null;
  STATE.playlistMode.active = false;
  STATE.seedMode = {
    type: bundle.type,
    id: bundle.id,
    label: bundle.label,
    artists: [...new Set([...anchorArtists, ...neighborArr.slice(0, 6)])],
    trackIds: seedTrackIds,
    baseYear: bundle.baseYear || null
  };

  setProg(100, "SEED MIX READY!", `完了: +${uniqueFresh.length}曲をキュー投入 (CHAOS ${STATE.chaos}%)`);
  updateSeedBadgeUI();
  buildUpNextQueue(5);
  updateHeaderStats();
  showToast(`起点ミックス開始: ${bundle.label} (+${uniqueFresh.length}曲 / CHAOS ${STATE.chaos}%)`, 3000);
  closeModal("autoDigModal");
  await goNext(true);
}

async function bootDigApp() {
  if (window.DIG_ICONS) DIG_ICONS.hydrate();
  requestPersistentStorage();
  initDigViewMode();
  loadPrefs();
  loadSpotifyStorage();
  wireEvents();
  bindAudioEvents();

  STATE.db = await openMainDB();
  const migratedCount = await migrateLegacyDBIfNeeded(STATE.db);

  // Also check if BOOTH pushed tracks into localStorage bridge
  const bridgeRaw = localStorage.getItem("digstation_booth_inbox");
  if (bridgeRaw) {
    try {
      const bridgeArr = JSON.parse(bridgeRaw);
      if (Array.isArray(bridgeArr) && bridgeArr.length) {
        const cur = await dbGetAll(STATE.db, "tracks");
        const seen = new Set(cur.map(t => t.id));
        const toAdd = [];
        for (const r of bridgeArr) {
          const t = normalizeIncomingTrack(r, "LINER BOOTH経由");
          if (t && !seen.has(t.id)) { seen.add(t.id); toAdd.push(t); }
        }
        if (toAdd.length) {
          await dbPutMany(STATE.db, "tracks", toAdd);
          showToast(`LINER BOOTHから +${toAdd.length}曲を受け取りました`);
        }
      }
    } catch (_) {}
    localStorage.removeItem("digstation_booth_inbox");
  }

  let rows = await dbGetAll(STATE.db, "tracks");
  // Deduplicate any duplicate tracks from legacy numeric IDs vs canonical IDs
  const beforeDedup = rows.length;
  rows = await deduplicateTracksInDB(STATE.db, rows);
  const removedDups = beforeDedup - rows.length;
  // Ensure every loaded track has upgraded precision subgenre & sonicVec
  const reclassV4Done = await dbGetMeta(STATE.db, "reclassified_v4", false);
  let needsSave = false;
  rows = rows.map(r => {
    if (!reclassV4Done || !r.subgenre || !r.estBpm || r.subgenre === "VOCALOID / NET-POP" || !Array.isArray(r.sonicVec) || typeof r.qualityScore !== "number") {
      needsSave = true;
      return enrichTrack(r);
    }
    return r;
  });
  if (needsSave && rows.length) {
    await dbPutMany(STATE.db, "tracks", rows);
    await dbSetMeta(STATE.db, "reclassified_v4", true);
  }

  STATE.tracks = rows;
  rebuildTasteFromTracks();
  updateHeaderStats();

  window.__DIG_BOOTED = true;
  await handleSpotifyCallback(window.__DIG_PENDING_SP_CODE || null);

  if (migratedCount > 0) {
    showToast(`既存データ ${migratedCount}曲を引き継ぎ・高精度分類しました！`, 3500);
  } else if (removedDups > 0) {
    showToast(`重複していた ${removedDups}曲を自動整理しました`, 2800);
  }

  const saveDigSession = () => {
    try {
      if (!STATE.current) return;
      localStorage.setItem("digstation_active_session", JSON.stringify({
        trackId: STATE.current.id,
        currentTime: engine.audio && isFinite(engine.audio.currentTime) ? engine.audio.currentTime : 0,
        wasPlaying: !!(engine.audio && !engine.audio.paused),
        updatedAt: Date.now()
      }));
    } catch (_) {}
  };
  if ($("boothLinkTop")) $("boothLinkTop").addEventListener("click", saveDigSession);
  if ($("boothLink")) $("boothLink").addEventListener("click", saveDigSession);
  window.addEventListener("pagehide", saveDigSession);

  if (STATE.tracks.length > 0) {
    let targetTr = null;
    let resumeTime = 0;
    let shouldAutoPlay = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const idParam = params.get("id");
      const rawSess = localStorage.getItem("digstation_active_session");
      const sess = rawSess ? JSON.parse(rawSess) : null;
      const freshSess = sess && (Date.now() - (sess.updatedAt || 0) < 5 * 60 * 1000) ? sess : null;
      const wantId = idParam || freshSess?.trackId || "";
      if (wantId) {
        targetTr = STATE.tracks.find(t => t.id === wantId && !t.dropped) || null;
        if (targetTr && freshSess && freshSess.trackId === targetTr.id) {
          resumeTime = isFinite(freshSess.currentTime) ? freshSess.currentTime : 0;
          shouldAutoPlay = !!freshSess.wasPlaying;
        }
      }
    } catch (_) {}

    if (targetTr) {
      await loadTrack({
        tr: targetTr,
        tasteInfo: calcTasteScore(targetTr),
        flowInfo: { label: "SESSION SYNC", score: 100 },
        _resumeTime: resumeTime
      }, shouldAutoPlay);
    } else {
      await goNext(false);
    }
  } else {
    resetStageToEmpty();
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootDigApp);
} else {
  bootDigApp();
}
// v2.2.2: Web visualViewport IME fallback & auto-scroll focused modal inputs above keyboard
(function initImeModalAvoidance() {
  if (window.visualViewport && !window.DigBridge) {
    const syncVv = () => {
      const vv = window.visualViewport;
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      document.documentElement.style.setProperty("--ime-bottom", kb + "px");
      document.documentElement.classList.toggle("ime-open", kb > 40);
    };
    window.visualViewport.addEventListener("resize", syncVv);
    window.visualViewport.addEventListener("scroll", syncVv);
  }
  document.addEventListener("focusin", (e) => {
    const el = e.target;
    if (!el || !el.closest) return;
    if (el.closest(".modal") && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
      setTimeout(() => {
        try { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (_) {}
      }, 180);
    }
  });
})();
