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
  albums: new Map()
};

const SP_SCOPES = "playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private user-library-read user-top-read";

function getSpotifyRedirectUri() {
  if (window.DigBridge || window.location.hostname === "appassets.androidplatform.net") {
    return "digstation://callback";
  }
  return window.location.origin + window.location.pathname;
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
  const base = "https://vocadb.net/api/songs";
  const urls = [];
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

async function fetchMusicBrainzInfo(artist) {
  const key = normStr(artist);
  if (DIG_API_CACHE.mb.has(key)) return DIG_API_CACHE.mb.get(key);
  try {
    const cleanArtist = String(artist || "").replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim() || artist;
    const res = await fetch(`https://musicbrainz.org/ws/2/artist/?query=artist:${encodeURIComponent(cleanArtist)}&limit=1&fmt=json`);
    if (!res.ok) return null;
    const data = await res.json();
    const hit = data.artists?.[0];
    if (!hit) { DIG_API_CACHE.mb.set(key, null); return null; }
    const detRes = await fetch(`https://musicbrainz.org/ws/2/artist/${hit.id}?inc=artist-rels+tags&fmt=json`);
    if (!detRes.ok) return { mbid: hit.id, text: "" };
    const det = await detRes.json();
    const parts = [];
    if (det.area?.name || det["life-span"]?.begin) {
      parts.push(`拠点/活動: ${det.area?.name || "-"} / ${det["life-span"]?.begin || "?"}〜`);
    }
    const members = (det.relations || [])
      .filter(r => r.type === "member of band" && r.artist?.name)
      .slice(0, 8)
      .map(r => r.attributes?.length ? `${r.artist.name}(${r.attributes.join("/")})` : r.artist.name);
    if (members.length) parts.push(`メンバー: ${members.join(", ")}`);
    const tags = (det.tags || []).sort((a,b) => b.count - a.count).slice(0, 6).map(t => `#${t.name}`);
    if (tags.length) parts.push(`タグ: ${tags.join(" ")}`);
    const out = { mbid: hit.id, text: parts.join("\n") };
    DIG_API_CACHE.mb.set(key, out);
    return out;
  } catch (_) {
    return null;
  }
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


async function fetchItunesSongs(term, country = "JP", limit = 25, artistOnly = false) {
  try {
    const attr = artistOnly ? "&attribute=artistTerm" : "";
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song${attr}&country=${country}&limit=${limit}`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    let results = data.results || [];
    if (artistOnly) {
      const tN = normStr(term);
      const exactish = results.filter(r => {
        const aN = normStr(r.artistName);
        return aN === tN || aN.includes(tN) || tN.includes(aN);
      });
      if (exactish.length) results = exactish;
    }
    return results;
  } catch (_) { return []; }
}

const WIKI_LINK_NOISE_RE = /(一覧|Category|Template|Wikipedia|Portal|Help:|File:|ISBN|ISSN|DOI|VIAF|ISNI|MusicBrainz|Discogs|Instagram|Twitter|YouTube|TikTok|Facebook|Spotify|Apple Music|Amazon|Billboard|Oricon|オリコン|NHK|MTV|FM|TV|テレビ|ラジオ|ニュース|新聞|雑誌|出版社|ソフトウェア|Software|CeVIO|UTAU|VOCALOID|Synthesizer V|CHUNITHM|プロジェクトセカイ|音ゲー|ゲーム|アニメ|Anime|Manga|漫画|小説|映画|ドラマ|Original|Soundtrack|サウンドトラック|J-POP|K-POP|C-POP|Rock|Pop|Jazz|Hip hop|Electronic|Ambient|Award|Expo|Festival|Tour|Live|Concert|Album|Single|EP|Record|Label|Studio|Entertainment|Productions|Inc\.|Ltd\.|Co\.|PLACE|日本|東京|大阪|京都|アメリカ|イギリス|韓国|中国|世界|時代|世紀|平成|令和|昭和|アルバム|シングル|レコード|ディスコグラフィ|音楽|バンド|歌手|作曲家|作詞家|編曲家|ミュージシャン|ギター|ベース|ドラム|ピアノ|シンセサイザー|ボーカル|\d{4}年|\d+月|\d+日)/i;

async function extractWikiRelatedArtists(keyword) {
  const related = [];
  const cleanKw = String(keyword || "").replace(/["「」『』]/g, "").trim();
  for (const lang of ["ja", "en"]) {
    try {
      const sRes = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanKw)}&srlimit=2&format=json&origin=*`);
      const sData = await sRes.json();
      const page = sData?.query?.search?.[0];
      if (!page) continue;
      const lRes = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&prop=links&titles=${encodeURIComponent(page.title)}&pllimit=80&format=json&origin=*`);
      const lData = await lRes.json();
      const pages = Object.values(lData?.query?.pages || {});
      const links = (pages[0]?.links || [])
        .map(l => l.title)
        .filter(t => t.length >= 2 && t.length <= 28 && !WIKI_LINK_NOISE_RE.test(t) && !/^A\s+(Shape|Silent|New|List)/i.test(t));
      related.push(...links.slice(0, 10));
      if (related.length >= 6) break;
    } catch (_) {}
  }
  return Array.from(new Set(related));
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

