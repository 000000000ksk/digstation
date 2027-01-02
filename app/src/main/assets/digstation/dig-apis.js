/* =========================================================
   DIGSTATION & LINER BOOTH v2.0 — Shared Free & Spotify APIs
   iTunes, Wikipedia, MusicBrainz, ListenBrainz, LRCLIB,
   VocaDB, Reddit, Embed URL Parser & Spotify PKCE Helpers
   ========================================================= */

const DIG_API_CACHE = {
  wiki: new Map(),
  wikiDeep: new Map(),
  mb: new Map(),
  lb: new Map(),
  lrc: new Map(),
  reddit: new Map(),
  albums: new Map(),
  itArtist: new Map()
};
let _lastMbCallTs = 0;

const SP_SCOPES = "playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private user-library-read user-top-read user-read-playback-state user-modify-playback-state user-read-currently-playing";

function getDefaultSpotifyRedirectUri() {
  if (window.DigBridge || window.location.hostname === "appassets.androidplatform.net") {
    return "digstation://callback";
  }
  return window.location.origin + window.location.pathname;
}

function getSpotifyRedirectUri() {
  try {
    const custom = (localStorage.getItem("dig_sp_redirect_uri") || "").trim();
    if (custom) return custom;
  } catch (_) {}
  return getDefaultSpotifyRedirectUri();
}

function getRedirectUri() {
  return getSpotifyRedirectUri();
}

async function sha256Base64Url(str) {
  const data = new TextEncoder().encode(str);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomVerifier(len = 64) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, b => chars[b % chars.length]).join("");
}

function launchSpotifyAuthUrl(authUrl) {
  if (window.DigBridge && typeof window.DigBridge.openExternalAuth === "function") {
    window.DigBridge.openExternalAuth(authUrl);
    return;
  }
  window.location.href = authUrl;
}

async function spAddUrisToPlaylist(token, plId, uris) {
  if (!uris || !uris.length) return { ok: true, count: 0 };
  let added = 0;
  for (let i = 0; i < uris.length; i += 80) {
    const chunk = uris.slice(i, i + 80);
    let r = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}/items`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ uris: chunk })
    });
    if (!r.ok && (r.status === 404 || r.status === 405)) {
      r = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}/tracks`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ uris: chunk })
      });
    }
    if (!r.ok) {
      const errTxt = await r.text().catch(() => "");
      return { ok: false, status: r.status, error: errTxt, count: added };
    }
    added += chunk.length;
  }
  return { ok: true, count: added };
}

async function spRemoveUriFromPlaylist(token, plId, uri) {
  const body = JSON.stringify({ tracks: [{ uri }] });
  let r = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}/items`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body
  });
  if (!r.ok && (r.status === 404 || r.status === 405)) {
    r = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(plId)}/tracks`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body
    });
  }
  return r.ok;
}

async function spFetchUserPlaylistsRobust(token) {
  let r = await fetch("https://api.spotify.com/v1/me/playlists?limit=50", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (r.ok) {
    const j = await r.json();
    return j.items || [];
  }
  const meR = await fetch("https://api.spotify.com/v1/me", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!meR.ok) return [];
  const me = await meR.json();
  if (!me || !me.id) return [];
  r = await fetch(`https://api.spotify.com/v1/users/${encodeURIComponent(me.id)}/playlists?limit=50`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!r.ok) return [];
  const j = await r.json();
  return j.items || [];
}


function parseExternalMediaUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  // NicoNico sm/nm/so ID or URL
  const nicoM = s.match(/(?:nicovideo\.jp\/watch\/|nico\.ms\/|\b)((?:sm|nm|so)\d{5,12})\b/i);
  if (nicoM) return { type: "nico", id: nicoM[1].toLowerCase() };
  // YouTube URL or 11-char ID
  const ytM = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i);
  if (ytM) return { type: "yt", id: ytM[1] };
  // SoundCloud track URL
  const scM = s.match(/(https?:\/\/(?:m\.|www\.)?soundcloud\.com\/[^\s]+)/i);
  if (scM) return { type: "sc", id: scM[1] };
  return null;
}

async function fetchVocaDbSongs(query, limit = 30) {
  const cleanQ = String(query || "").trim();
  if (!cleanQ) return [];
  const base = "https://vocadb.net/api/songs";
  const urls = [];

  // v2.3.0: Resolve voicebank / Vocaloid producer artistId first so searching "初音ミク" or "いよわ" returns true original Vocaloid songs
  if (!/ボカコレ|殿堂|伝説/i.test(cleanQ)) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 4500);
      const aRes = await fetch(`https://vocadb.net/api/artists?query=${encodeURIComponent(cleanQ)}&nameMatchMode=Auto&maxResults=3&lang=Default`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (aRes.ok) {
        const aData = await aRes.json();
        const aHit = (aData?.items || [])[0];
        if (aHit?.id) {
          urls.push(`${base}?artistId[]=${aHit.id}&songTypes=Original&sort=RatingScore&fields=PVs,ThumbUrl,Tags,Artists&maxResults=${limit}&lang=Default`);
        }
      }
    } catch (_) {}
  }

  // Check if query looks like a ボカコレ / tag query
  if (/ボカコレ|vocaloid|重音テト|足立レイ|post-rock|shoegaze|math rock|殿堂|伝説/i.test(cleanQ)) {
    urls.push(`${base}?tagName[]=${encodeURIComponent(cleanQ)}&songTypes=Original&sort=RatingScore&fields=PVs,ThumbUrl,Tags,Artists&maxResults=${limit}&lang=Default`);
  }
  urls.push(`${base}?query=${encodeURIComponent(cleanQ)}&songTypes=Original&sort=RatingScore&fields=PVs,ThumbUrl,Tags,Artists&maxResults=${limit}&lang=Default`);

  for (const u of urls) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 6500);
      const res = await fetch(u, { signal: ctrl.signal });
      clearTimeout(tid);
      if (!res.ok) continue;
      const data = await res.json();
      const items = data?.items || [];
      if (items.length) return items;
    } catch (_) {}
  }
  return [];
}

function vocadbSongToTrack(song, routeLabel) {
  const pvs = Array.isArray(song.pvs) ? song.pvs : [];
  const origPvs = pvs.filter(p => !p.disabled && p.pvType === "Original");
  const poolPvs = origPvs.length ? origPvs : pvs.filter(p => !p.disabled);
  const ytPv = poolPvs.find(p => p.service === "Youtube");
  const nicoPv = poolPvs.find(p => p.service === "NicoNicoDouga");
  if (!ytPv && !nicoPv) return null;

  const ytId = ytPv?.pvId || "";
  const nicoId = nicoPv?.pvId || "";
  const cover = song.thumbUrl || (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : "");
  const tags = (song.tags || []).map(x => x?.tag?.name).filter(Boolean).slice(0, 6);
  const year = song.publishDate ? String(song.publishDate).slice(0, 4) : "";

  return normalizeIncomingTrack({
    title: song.defaultName || song.name || "Untitled",
    artist: song.artistString || "Unknown Producer",
    album: nicoId ? `NicoNico (${nicoId})` : "YouTube / VocaDB",
    cover,
    previewUrl: "",
    rawGenre: "Vocaloid",
    year,
    durationSec: Number(song.lengthSeconds || 0),
    route: routeLabel || "ボカコレ / VocaDB",
    tags,
    ytId,
    nicoId,
    vocadbId: String(song.id || ""),
    isVocaloidOriginal: true,
    source: nicoId ? "niconico" : "youtube"
  }, routeLabel);
}


function wikiMatchesArtist(artist, title, extract) {
  const aN = normStr(artist).replace(/\(.*?\)|feat\..*$/gi, "").trim();
  if (!aN || aN.length < 2) return false;
  const tN = normStr(title);
  const eHead = normStr((extract || "").slice(0, 140));
  if (tN.includes(aN) || aN.includes(tN.replace(/\(.*?\)/g, "").trim())) return true;
  if (eHead.includes(aN)) return true;
  // Multi-word partial check
  const parts = aN.split(/[\s,&・]+/).filter(w => w.length >= 3);
  return parts.length > 0 && parts.some(w => tN.includes(w) || eHead.includes(w));
}

async function fetchWikiSummary(artist) {
  const key = normStr(artist);
  if (DIG_API_CACHE.wiki.has(key)) return DIG_API_CACHE.wiki.get(key);
  if (DIG_API_CACHE.wiki.size > 80) DIG_API_CACHE.wiki.clear();
  const cleanArtist = String(artist || "").replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim() || artist;

  // 1. Direct exact title lookup first (fast & avoids unrelated bands like BUMP OF CHICKEN!)
  for (const lang of ["ja", "en"]) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanArtist)}`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (res.ok) {
        const sum = await res.json();
        if (sum.type !== "disambiguation" && sum.extract && sum.extract.length > 30 && !/曖昧さ回避|may refer to/i.test(sum.extract)) {
          const out = { lang, title: sum.title, extract: sum.extract };
          DIG_API_CACHE.wiki.set(key, out);
          return out;
        }
      }
    } catch (_) {}
  }

  // 2. Verified search fallback
  const queries = [
    { lang: "ja", q: `"${cleanArtist}" 音楽` },
    { lang: "ja", q: cleanArtist },
    { lang: "en", q: `"${cleanArtist}" music` },
    { lang: "en", q: cleanArtist }
  ];
  for (const item of queries) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 4000);
      const sRes = await fetch(`https://${item.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(item.q)}&srlimit=3&format=json&origin=*`, { signal: ctrl.signal });
      const sData = await sRes.json();
      const hits = sData?.query?.search || [];
      for (const h of hits) {
        if (!wikiMatchesArtist(cleanArtist, h.title, h.snippet?.replace(/<[^>]+>/g, "") || "")) continue;
        const sumRes = await fetch(`https://${item.lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(h.title)}`, { signal: ctrl.signal });
        if (!sumRes.ok) continue;
        const sum = await sumRes.json();
        if (sum.type !== "disambiguation" && sum.extract && sum.extract.length > 30 && !/曖昧さ回避|may refer to/i.test(sum.extract) && wikiMatchesArtist(cleanArtist, sum.title, sum.extract)) {
          clearTimeout(tid);
          const out = { lang: item.lang, title: sum.title, extract: sum.extract };
          DIG_API_CACHE.wiki.set(key, out);
          return out;
        }
      }
      clearTimeout(tid);
    } catch (_) {}
  }
  DIG_API_CACHE.wiki.set(key, null);
  return null;
}

async function _mbRateWait() {
  const now = Date.now();
  const gap = 1050 - (now - _lastMbCallTs);
  if (gap > 0) await new Promise(r => setTimeout(r, gap));
  _lastMbCallTs = Date.now();
}

async function fetchMusicBrainzInfo(artist) {
  const key = normStr(artist);
  if (DIG_API_CACHE.mb.has(key)) return DIG_API_CACHE.mb.get(key);
  try {
    const cleanArtist = String(artist || "").replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim() || artist;
    await _mbRateWait();
    const res = await fetch(`https://musicbrainz.org/ws/2/artist/?query=artist:${encodeURIComponent(cleanArtist)}&limit=3&fmt=json`);
    if (!res.ok) return null;
    const data = await res.json();
    const candidates = data.artists || [];
    const cleanL = normStr(cleanArtist);
    const hit = candidates.find(a => normStr(a.name) === cleanL) || candidates[0];
    if (!hit) { DIG_API_CACHE.mb.set(key, null); return null; }
    await _mbRateWait();
    const detRes = await fetch(`https://musicbrainz.org/ws/2/artist/${hit.id}?inc=artist-rels+tags&fmt=json`);
    if (!detRes.ok) {
      const fallbackOut = { mbid: hit.id, text: "", relatedArtists: [], tags: [] };
      DIG_API_CACHE.mb.set(key, fallbackOut);
      return fallbackOut;
    }
    const det = await detRes.json();
    const parts = [];
    if (det.area?.name || det["life-span"]?.begin) {
      parts.push(`拠点/活動: ${det.area?.name || "-"} / ${det["life-span"]?.begin || "?"}〜`);
    }
    const rels = det.relations || [];
    const members = rels
      .filter(r => r.type === "member of band" && r.artist?.name)
      .slice(0, 8)
      .map(r => r.attributes?.length ? `${r.artist.name}(${r.attributes.join("/")})` : r.artist.name);
    if (members.length) parts.push(`メンバー: ${members.join(", ")}`);
    const rawTags = (det.tags || []).sort((a, b) => (b.count || 0) - (a.count || 0)).slice(0, 8).map(t => t.name).filter(Boolean);
    if (rawTags.length) parts.push(`タグ: ${rawTags.slice(0, 6).map(t => `#${t}`).join(" ")}`);

    // Extract verified related musical artists (members, collaborations, subgroups, supporting acts)
    const relTypes = new Set(["member of band", "collaboration", "subgroup", "supporting musician", "is person", "instrumental supporting musician", "vocal supporting musician"]);
    const relatedSet = new Set();
    for (const r of rels) {
      const nm = r.artist?.name;
      if (nm && relTypes.has(r.type) && normStr(nm) !== cleanL && normStr(nm) !== key) {
        relatedSet.add(nm);
        if (relatedSet.size >= 8) break;
      }
    }
    const out = { mbid: hit.id, text: parts.join("\n"), relatedArtists: Array.from(relatedSet), tags: rawTags };
    DIG_API_CACHE.mb.set(key, out);
    return out;
  } catch (_) {
    return null;
  }
}

async function fetchMusicBrainzRelatedArtists(artist) {
  const mb = await fetchMusicBrainzInfo(artist);
  return Array.isArray(mb?.relatedArtists) ? mb.relatedArtists : [];
}

/* --- ListenBrainz API: Free, keyless, CORS-enabled real-listener similar artists --- */
async function fetchListenBrainzSimilar(artist, knownMbid = "") {
  const key = normStr(artist);
  if (DIG_API_CACHE.lb.has(key)) return DIG_API_CACHE.lb.get(key);
  let mbid = knownMbid;
  if (!mbid) {
    const mb = await fetchMusicBrainzInfo(artist);
    mbid = mb?.mbid || "";
  }
  if (!mbid) { DIG_API_CACHE.lb.set(key, []); return []; }

  const out = [];
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 5000);
    const algo = "session_based_days_7500_session_300_contribution_5_threshold_10_limit_100_filter_true_skip_30";
    const r = await fetch(`https://labs.api.listenbrainz.org/similar-artists/json?artist_mbids=${encodeURIComponent(mbid)}&algorithm=${algo}`, { signal: ctrl.signal });
    clearTimeout(tid);
    if (r.ok) {
      const arr = await r.json();
      if (Array.isArray(arr)) {
        for (const item of arr) {
          const nm = item?.name || item?.artist_name;
          if (nm && normStr(nm) !== key && !out.includes(nm)) out.push(nm);
          if (out.length >= 10) break;
        }
      }
    }
  } catch (_) {}

  // Fallback to ListenBrainz lb-radio endpoint if Labs endpoint returned empty
  if (!out.length) {
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      const r2 = await fetch(`https://api.listenbrainz.org/1/lb-radio/artist/${encodeURIComponent(mbid)}?mode=medium&max_similar_artists=8&max_recordings_per_artist=1&pop_begin=0&pop_end=100`, { signal: ctrl.signal });
      clearTimeout(tid);
      if (r2.ok) {
        const d2 = await r2.json();
        for (const recs of Object.values(d2 || {})) {
          if (Array.isArray(recs) && recs[0]?.similar_artist_name) {
            const nm = recs[0].similar_artist_name;
            if (normStr(nm) !== key && !out.includes(nm)) out.push(nm);
          }
        }
      }
    } catch (_) {}
  }

  DIG_API_CACHE.lb.set(key, out);
  return out;
}

/* --- LRCLIB API: Free, keyless, CORS-enabled Lyrics + Instrumental detector --- */
async function fetchLrclibLyrics(tr) {
  if (!tr) return null;
  if (DIG_API_CACHE.lrc.has(tr.id)) return DIG_API_CACHE.lrc.get(tr.id);
  const cleanTitle = String(tr.title || "").replace(/\s*[\(\[（【].*?[\)\]）】]/g, "").trim() || tr.title;
  const cleanArtist = String(tr.artist || "").replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim() || tr.artist;

  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 4500);
    const u1 = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(cleanTitle)}`;
    let r = await fetch(u1, { signal: ctrl.signal });
    let hit = r.ok ? await r.json() : null;
    if (!hit || (!hit.plainLyrics && !hit.syncedLyrics && !hit.instrumental)) {
      const u2 = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`;
      const r2 = await fetch(u2, { signal: ctrl.signal });
      if (r2.ok) {
        const arr = await r2.json();
        if (Array.isArray(arr) && arr.length) hit = arr[0];
      }
    }
    clearTimeout(tid);
    if (hit) {
      const out = {
        instrumental: !!hit.instrumental,
        plain: String(hit.plainLyrics || "").trim(),
        synced: String(hit.syncedLyrics || "").trim()
      };
      DIG_API_CACHE.lrc.set(tr.id, out);
      // Auto-tag instrumental tracks cleanly!
      if (out.instrumental && !tr.isInstrumental) {
        tr.isInstrumental = true;
        if (!Array.isArray(tr.tags)) tr.tags = [];
        if (!tr.tags.includes("INSTRUMENTAL")) tr.tags.unshift("INSTRUMENTAL");
        if (STATE.db) dbPut(STATE.db, "tracks", tr).catch(() => {});
      }
      return out;
    }
  } catch (_) {}
  DIG_API_CACHE.lrc.set(tr.id, null);
  return null;
}

async function fetchArtistAlbums(artist) {
  const key = normStr(artist);
  if (DIG_API_CACHE.albums.has(key)) return DIG_API_CACHE.albums.get(key);
  try {
    const res = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(artist)}&media=music&entity=album&country=JP&limit=10`);
    const data = await res.json();
    const albs = (data.results || []).filter(a => !SPAM_ALBUM_RE.test(a.collectionName || "")).slice(0, 8);
    DIG_API_CACHE.albums.set(key, albs);
    return albs;
  } catch (_) { return []; }
}

/* =========================================================================
   8. AUTO DIG ENGINE (CONTEXT CHAIN + QUALITY INDIE FILTER)
   ========================================================================= */


async function fetchWikiDeep(artist) {
  const cleanArtist = String(artist || "").replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim() || artist;

  async function loadPage(lang, title) {
    const [sumRes, extRes] = await Promise.all([
      fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`),
      fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exchars=4500&titles=${encodeURIComponent(title)}&format=json&origin=*`)
    ]);
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    if (sumData.type === "disambiguation" || !sumData.extract || sumData.extract.length < 30 || /曖昧さ回避|may refer to/i.test(sumData.extract)) {
      return null;
    }
    const extData = extRes.ok ? await extRes.json() : {};
    const pageObj = Object.values(extData?.query?.pages || {})[0] || {};
    const fullText = pageObj.extract || "";
    let styleSnippet = "";
    if (fullText) {
      const paras = fullText.split(/\n+/).map(p => p.trim()).filter(p => p.length > 45 && !p.startsWith("=="));
      const kwRe = lang === "ja"
        ? /(音楽性|サウンド|影響|ギター|ベース|ドラム|シンセ|録音|アレンジ|ジャンル|評価|機材|特徴)/
        : /(musical style|sound|influences|guitar|drums|recording|production|critics|genre|instrumentation)/i;
      const hit = paras.slice(1).find(p => kwRe.test(p));
      if (hit) styleSnippet = hit.slice(0, 280) + (hit.length > 280 ? "…" : "");
    }
    return {
      lang,
      title: sumData.title || title,
      url: sumData.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`,
      summary: sumData.extract,
      styleSnippet
    };
  }

  // 1. Direct exact title lookup
  for (const lang of ["ja", "en"]) {
    try {
      const direct = await loadPage(lang, cleanArtist);
      if (direct) return direct;
    } catch (_) {}
  }

  // 2. Verified search fallback
  const queries = [
    { lang: "ja", q: `"${cleanArtist}" 音楽` },
    { lang: "ja", q: cleanArtist },
    { lang: "en", q: `"${cleanArtist}" music` },
    { lang: "en", q: cleanArtist }
  ];
  for (const item of queries) {
    try {
      const r = await fetch(`https://${item.lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(item.q)}&srlimit=3&format=json&origin=*`);
      const d = await r.json();
      for (const h of (d?.query?.search || [])) {
        if (!wikiMatchesArtist(cleanArtist, h.title, h.snippet?.replace(/<[^>]+>/g, "") || "")) continue;
        const loaded = await loadPage(item.lang, h.title);
        if (loaded && wikiMatchesArtist(cleanArtist, loaded.title, loaded.summary)) return loaded;
      }
    } catch (_) {}
  }
  return null;
}

// MusicBrainz credits + official/critic URL relations

async function fetchRedditMusicThreads(artist, title) {
  try {
    const subs = "indieheads+mathrock+shoegaze+japanesemusic+LetsTalkMusic+postrock+electronicmusic+Jazz";
    const q = encodeURIComponent(`"${artist}"`);
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`https://www.reddit.com/r/${subs}/search.json?q=${q}&restrict_sr=1&sort=top&limit=4`, { signal: ctrl.signal });
    clearTimeout(tid);
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.data?.children || [])
      .map(c => c.data)
      .filter(p => p && p.title && p.permalink)
      .slice(0, 3)
      .map(p => ({
        title: p.title,
        sub: p.subreddit_name_prefixed || `r/${p.subreddit}`,
        score: p.score || 0,
        comments: p.num_comments || 0,
        url: `https://www.reddit.com${p.permalink}`
      }));
  } catch (_) {
    return [];
  }
}


// v2.3.0: 2-stage iTunes artistId resolver (entity=musicArtist -> lookup?id=...&entity=song)
async function resolveItunesArtistIds(artistName, country = "JP") {
  const key = `${country}|${normStr(artistName)}`;
  if (DIG_API_CACHE.itArtist.has(key)) return DIG_API_CACHE.itArtist.get(key);
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&media=music&entity=musicArtist&country=${country}&limit=6`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const list = data.results || [];
    const targetN = normStr(artistName);
    const scored = [];
    for (const a of list) {
      if (!a.artistId || !a.artistName) continue;
      const aN = normStr(a.artistName);
      let sc = 0;
      if (aN === targetN) sc = 100;
      else if (typeof artistMatchesDictEntry === "function" && artistMatchesDictEntry(a.artistName, artistName)) sc = 80;
      else if (targetN.length >= 4 && (aN.startsWith(targetN) || targetN.startsWith(aN))) sc = 50;
      if (sc > 0) scored.push({ id: a.artistId, name: a.artistName, sc });
    }
    scored.sort((x, y) => y.sc - x.sc);
    const ids = scored.slice(0, 2).map(x => x.id);
    DIG_API_CACHE.itArtist.set(key, ids);
    return ids;
  } catch (_) {
    return [];
  }
}

async function fetchItunesSongs(term, country = "JP", limit = 25, artistOnly = false) {
  try {
    // Stage 1 + 2: When targeting an artist, resolve artistId first to prevent namesake/OST pollution
    if (artistOnly) {
      const artistIds = await resolveItunesArtistIds(term, country);
      if (artistIds.length > 0) {
        const collected = [];
        const seenTrackIds = new Set();
        const perIdLimit = Math.max(10, Math.ceil(limit / artistIds.length) + 4);
        for (const aid of artistIds) {
          const lRes = await fetch(`https://itunes.apple.com/lookup?id=${aid}&entity=song&country=${country}&limit=${perIdLimit}`);
          if (!lRes.ok) continue;
          const lData = await lRes.json();
          for (const r of (lData.results || [])) {
            if (r.wrapperType !== "track" || r.kind !== "song" || !r.trackId) continue;
            if (seenTrackIds.has(r.trackId)) continue;
            seenTrackIds.add(r.trackId);
            collected.push(r);
          }
          if (collected.length >= limit) break;
        }
        if (collected.length > 0) return collected.slice(0, limit);
      }
      // Fallback only if artistId could not be resolved: strict token-filtered artistTerm search
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&attribute=artistTerm&country=${country}&limit=${limit}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      const raw = data.results || [];
      return raw.filter(r => typeof artistMatchesDictEntry === "function" ? artistMatchesDictEntry(r.artistName, term) : normStr(r.artistName) === normStr(term));
    }

    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&country=${country}&limit=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return data.results || [];
  } catch (_) { return []; }
}

// v2.3.0: Strict title + artist matcher for attaching iTunes 30s previews to VocaDB / external tracks
async function fetchItunesExactTrack(artist, title, country = "JP") {
  try {
    const primaryArtist = String(artist || "").split(/[,&\/×、]|feat\.|ft\./i)[0].trim();
    const cleanTitle = String(title || "").replace(/\s*[\(\[【].*?[\)\]】]\s*/g, " ").trim();
    if (!cleanTitle) return null;
    const hits = await fetchItunesSongs(`${primaryArtist} ${cleanTitle}`.trim(), country, 6, false);
    const tN = normStr(cleanTitle);
    const aN = normStr(primaryArtist);
    for (const h of hits) {
      if (!h.previewUrl) continue;
      const htN = normStr(h.trackName).replace(/\s*[\(\[【].*?[\)\]】]\s*/g, " ").trim();
      const titleOk = htN === tN || (tN.length >= 3 && (htN.includes(tN) || tN.includes(htN)));
      if (!titleOk) continue;
      if (!aN) return h;
      const artistOk = (typeof artistMatchesDictEntry === "function" && artistMatchesDictEntry(h.artistName, primaryArtist))
        || normStr(h.artistName).includes(aN) || aN.includes(normStr(h.artistName));
      if (artistOk) return h;
    }
    return null;
  } catch (_) {
    return null;
  }
}

// v2.3.0: Wikipedia raw link spraying retired (Wikipedia is liner-notes only; kept as safe no-op stub)
async function extractWikiRelatedArtists() {
  return [];
}


async function fetchPlaylistTracksRobust(tok, plId) {
  const endpoints = [
    `https://api.spotify.com/v1/playlists/${plId}/items?limit=50`,
    `https://api.spotify.com/v1/playlists/${plId}/tracks?limit=50`,
    `https://api.spotify.com/v1/playlists/${plId}`
  ];
  let lastStatus = 0;
  let lastMsg = "";
  for (const url of endpoints) {
    try {
      const r = await fetch(url, { headers: { Authorization: `Bearer ${tok}` } });
      lastStatus = r.status;
      if (!r.ok) {
        try { const e = await r.json(); lastMsg = e?.error?.message || ""; } catch (_) {}
        continue;
      }
      const d = await r.json();
      const rawItems = Array.isArray(d.items)
        ? d.items
        : (Array.isArray(d.items?.items) ? d.items.items : (Array.isArray(d.tracks?.items) ? d.tracks.items : []));
      const tracks = rawItems
        .map(x => x?.item || x?.track || x)
        .filter(t => t && t.name && Array.isArray(t.artists) && t.artists.length > 0);
      if (tracks.length > 0 || rawItems.length === 0) {
        return { ok: true, tracks, status: r.status };
      }
    } catch (e) {
      lastMsg = e?.message || "通信エラー";
    }
  }
  return { ok: false, tracks: [], status: lastStatus, msg: lastMsg };
}
// =========================================================================
// v2.2.0: SPOTIFY CONNECT WEB API (PERSONAL FULL PLAYBACK) & SEED HELPERS
// =========================================================================
async function spFetchDevices(token) {
  if (!token) return { ok: false, status: 401, devices: [] };
  try {
    const r = await fetch("https://api.spotify.com/v1/me/player/devices", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!r.ok) return { ok: false, status: r.status, devices: [] };
    const d = await r.json();
    return { ok: true, status: 200, devices: Array.isArray(d.devices) ? d.devices : [] };
  } catch (e) {
    return { ok: false, status: 0, devices: [] };
  }
}

function getLocalDeviceHints() {
  const hints = [];
  try {
    if (window.DigBridge && typeof window.DigBridge.getDeviceInfo === "function") {
      const info = JSON.parse(window.DigBridge.getDeviceInfo() || "{}");
      [info.name, info.model, info.brand].forEach(v => {
        const s = String(v || "").trim().toLowerCase();
        if (s && s.length >= 2) hints.push(s);
      });
    }
  } catch (_) {}
  const ua = String(navigator.userAgent || "");
  const isAndroid = /android/i.test(ua);
  const isMobile = /android|iphone|ipad|mobile/i.test(ua);
  return { hints, isAndroid, isMobile };
}

function spPickThisDevice(devices) {
  if (!Array.isArray(devices) || !devices.length) return null;
  const { hints, isMobile } = getLocalDeviceHints();
  // On mobile (DIGSTATION APK / phone), NEVER pick Computer / Speaker / TV / Cast
  const candidates = isMobile
    ? devices.filter(d => String(d.type || "").toLowerCase() === "smartphone" || String(d.type || "").toLowerCase() === "tablet")
    : devices.filter(d => String(d.type || "").toLowerCase() === "computer");
  if (!candidates.length) return null;

  // 1. Exact/substring match against Android Build.MODEL / DEVICE_NAME
  if (hints.length) {
    for (const h of hints) {
      const hit = candidates.find(d => {
        const dn = String(d.name || "").toLowerCase();
        return dn === h || dn.includes(h) || h.includes(dn);
      });
      if (hit) return hit;
    }
  }
  // 2. If only 1 smartphone/local-type device is registered, use it; if multiple, prefer active one
  if (candidates.length === 1) return candidates[0];
  return candidates.find(d => d.is_active) || candidates[0];
}

async function spPlayUri(token, uri, deviceId = "", positionMs = 0) {
  if (!token || !uri) return { ok: false, status: 400 };
  const doPlay = async (dev) => {
    const qs = `?device_id=${encodeURIComponent(dev)}`;
    const body = { uris: [uri] };
    if (positionMs > 1000) body.position_ms = Math.round(positionMs);
    return fetch(`https://api.spotify.com/v1/me/player/play${qs}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  };
  try {
    // Always verify devices first so we NEVER hijack a PC/TV/Speaker in another room
    const devRes = await spFetchDevices(token);
    if (!devRes.ok) {
      return {
        ok: false,
        status: devRes.status,
        needScope: devRes.status === 403,
        noDevice: devRes.status === 404
      };
    }
    let target = null;
    if (deviceId) {
      target = devRes.devices.find(d => d.id === deviceId) || null;
    }
    if (!target) {
      target = spPickThisDevice(devRes.devices);
    }
    if (!target || !target.id) {
      return {
        ok: false,
        status: 404,
        reason: "THIS_DEVICE_NOT_FOUND",
        noDevice: true
      };
    }

    const r = await doPlay(target.id);
    if (r.ok || r.status === 204) {
      return { ok: true, status: r.status, deviceId: target.id, deviceName: target.name || "" };
    }
    let reason = "";
    try {
      const errObj = await r.json();
      reason = errObj?.error?.reason || errObj?.error?.message || "";
    } catch (_) {}
    return {
      ok: false,
      status: r.status,
      reason,
      needScope: r.status === 403 && !/premium/i.test(reason),
      needPremium: r.status === 403 && /premium/i.test(reason),
      noDevice: r.status === 404
    };
  } catch (e) {
    return { ok: false, status: 0, reason: String(e) };
  }
}

async function spPausePlayback(token, deviceId = "") {
  if (!token) return false;
  try {
    const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
    const r = await fetch(`https://api.spotify.com/v1/me/player/pause${qs}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` }
    });
    return r.ok || r.status === 204;
  } catch (_) { return false; }
}

async function spResumePlayback(token, deviceId = "") {
  if (!token) return false;
  try {
    const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : "";
    const r = await fetch(`https://api.spotify.com/v1/me/player/play${qs}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` }
    });
    return r.ok || r.status === 204;
  } catch (_) { return false; }
}

async function spSeekPlayback(token, positionMs, deviceId = "") {
  if (!token) return false;
  try {
    const pos = Math.max(0, Math.round(positionMs));
    const qs = `?position_ms=${pos}` + (deviceId ? `&device_id=${encodeURIComponent(deviceId)}` : "");
    const r = await fetch(`https://api.spotify.com/v1/me/player/seek${qs}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${token}` }
    });
    return r.ok || r.status === 204;
  } catch (_) { return false; }
}

async function spGetPlayerState(token) {
  if (!token) return null;
  try {
    const r = await fetch("https://api.spotify.com/v1/me/player", {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (r.status === 204 || !r.ok) return null;
    return await r.json();
  } catch (_) { return null; }
}

function spParseSpotifyUrl(input) {
  const s = String(input || "").trim();
  if (!s) return null;
  const uriM = s.match(/^spotify:(track|album|playlist):([A-Za-z0-9]+)/i);
  if (uriM) return { type: uriM[1].toLowerCase(), id: uriM[2] };
  const urlM = s.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([A-Za-z0-9]+)/i);
  if (urlM) return { type: urlM[1].toLowerCase(), id: urlM[2] };
  return null;
}

async function spSearchSeedEntities(token, query, type = "track") {
  if (!token || !query) return [];
  const validType = ["track", "album", "playlist"].includes(type) ? type : "track";
  try {
    const r = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=${validType}&limit=6`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!r.ok) return [];
    const d = await r.json();
    const key = validType + "s";
    return (d[key]?.items || []).filter(Boolean);
  } catch (_) { return []; }
}

async function spFetchSeedBundle(token, type, id) {
  if (!token || !type || !id) return null;
  const hdr = { Authorization: `Bearer ${token}` };
  try {
    if (type === "track") {
      const r = await fetch(`https://api.spotify.com/v1/tracks/${encodeURIComponent(id)}`, { headers: hdr });
      if (!r.ok) return null;
      const t = await r.json();
      const artistNames = (t.artists || []).map(a => a.name).filter(Boolean);
      const yr = Number(String(t.album?.release_date || "").slice(0, 4)) || null;
      return {
        type: "track",
        id: t.id,
        label: `${t.name} / ${artistNames[0] || ""}`,
        seedArtists: artistNames,
        baseYear: yr,
        seedTracks: [{
          title: t.name,
          artist: artistNames[0] || "Unknown",
          album: t.album?.name || "",
          year: yr,
          cover: t.album?.images?.[0]?.url || "",
          previewUrl: t.preview_url || "",
          spotifyUri: t.uri || `spotify:track:${t.id}`
        }]
      };
    }
    if (type === "album") {
      const r = await fetch(`https://api.spotify.com/v1/albums/${encodeURIComponent(id)}`, { headers: hdr });
      if (!r.ok) return null;
      const alb = await r.json();
      const artistSet = new Set((alb.artists || []).map(a => a.name).filter(Boolean));
      const yr = Number(String(alb.release_date || "").slice(0, 4)) || null;
      const cover = alb.images?.[0]?.url || "";
      const seedTracks = (alb.tracks?.items || []).slice(0, 20).map(t => {
        (t.artists || []).forEach(a => a.name && artistSet.add(a.name));
        return {
          title: t.name,
          artist: t.artists?.[0]?.name || alb.artists?.[0]?.name || "Unknown",
          album: alb.name || "",
          year: yr,
          cover,
          previewUrl: t.preview_url || "",
          spotifyUri: t.uri || `spotify:track:${t.id}`
        };
      });
      return {
        type: "album",
        id: alb.id,
        label: `${alb.name} / ${alb.artists?.[0]?.name || ""}`,
        seedArtists: [...artistSet].slice(0, 8),
        baseYear: yr,
        seedTracks
      };
    }
    if (type === "playlist") {
      let plMeta = { name: "Spotify Playlist" };
      try {
        const mr = await fetch(`https://api.spotify.com/v1/playlists/${encodeURIComponent(id)}?fields=name,id`, { headers: hdr });
        if (mr.ok) plMeta = await mr.json();
      } catch (_) {}
      let rawItems = [];
      for (const ep of [
        `https://api.spotify.com/v1/playlists/${encodeURIComponent(id)}/items?limit=40`,
        `https://api.spotify.com/v1/playlists/${encodeURIComponent(id)}/tracks?limit=40`
      ]) {
        const r = await fetch(ep, { headers: hdr });
        if (r.ok) {
          const d = await r.json();
          rawItems = d.items || [];
          break;
        }
      }
      const artistCounts = new Map();
      const years = [];
      const seedTracks = [];
      for (const it of rawItems) {
        const t = it?.track || it?.item || it;
        if (!t || !t.name || t.is_local) continue;
        const art = t.artists?.[0]?.name || "";
        if (art) artistCounts.set(art, (artistCounts.get(art) || 0) + 1);
        const yr = Number(String(t.album?.release_date || "").slice(0, 4)) || null;
        if (yr) years.push(yr);
        seedTracks.push({
          title: t.name,
          artist: art || "Unknown",
          album: t.album?.name || "",
          year: yr,
          cover: t.album?.images?.[0]?.url || "",
          previewUrl: t.preview_url || "",
          spotifyUri: t.uri || (t.id ? `spotify:track:${t.id}` : "")
        });
      }
      const seedArtists = [...artistCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(e => e[0])
        .slice(0, 10);
      const baseYear = years.length ? Math.round(years.reduce((a, b) => a + b, 0) / years.length) : null;
      return {
        type: "playlist",
        id,
        label: plMeta.name || "Spotify Playlist",
        seedArtists,
        baseYear,
        seedTracks
      };
    }
  } catch (_) {}
  return null;
}

