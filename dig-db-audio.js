/* =========================================================
   DIGSTATION & LINER BOOTH v2.0 — Shared IndexedDB & Audio
   digstation_v2_db, SmartAudioEngine (LUFS), DigBridge Helpers
   ========================================================= */

class SmartAudioEngine {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = "auto";
    this.audio.loop = true;
    this.ctx = null;
    this.source = null;
    this.hpf = null;
    this.agcGain = null;
    this.comp = null;
    this.masterGain = null;
    this.analyser = null;
    this.dspReady = false;
    this.corsMode = "unknown"; // unknown | ok | fallback
    this.normMode = "auto"; // "auto" (-14 LUFS) | "night" (-17 LUFS) | "off" (0 dB raw)
    this.currentTrack = null;
    this.currentGainTarget = 1.0;
    this.lastAppliedDb = 0;
    this.rmsTimer = null;
    this.peakCache = new Map();
    this.fadeAnim = null;
    this.onModeChange = null;
  }

  getTargetLufs() {
    if (this.normMode === "night") return -17.0;
    if (this.normMode === "auto") return -14.0;
    return 0;
  }

  calcCompensation(track) {
    if (this.normMode === "off" || !track) {
      return { estLufs: estimateTrackLufs(track), gainDb: 0, linear: 1.0 };
    }
    const estLufs = estimateTrackLufs(track);
    const target = this.getTargetLufs();
    // Only attenuate loud masters (cannot boost > 0dB on HTMLAudioElement); keep quiet tracks at 0dB (1.0)
    const gainDb = Math.round(Math.max(-13.0, Math.min(0, target - estLufs)) * 10) / 10;
    // True logarithmic dB-to-amplitude conversion so perceived loudness actually equalizes!
    const linear = Math.max(0.22, Math.min(1.0, Math.pow(10, gainDb / 20)));
    return { estLufs, gainDb, linear };
  }

  initDspIfPossible(url) {
    if (this.dspReady || this.corsMode === "fallback") return;
    // Skip Web Audio crossOrigin on iTunes preview CDN which lacks CORS headers and triggers load errors
    if (url && /itunes\.apple\.com|mzstatic\.com/i.test(url)) {
      this.corsMode = "fallback";
      if (this.onModeChange) this.onModeChange("LUFS");
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.corsMode = "fallback"; return; }
      this.ctx = new AC();
      this.audio.crossOrigin = "anonymous";
      this.source = this.ctx.createMediaElementSource(this.audio);

      this.hpf = this.ctx.createBiquadFilter();
      this.hpf.type = "highpass";
      this.hpf.frequency.value = 32;

      this.agcGain = this.ctx.createGain();
      this.agcGain.gain.value = 1.0;

      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -18;
      this.comp.knee.value = 18;
      this.comp.ratio.value = 4;
      this.comp.attack.value = 0.005;
      this.comp.release.value = 0.16;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;

      this.source.connect(this.hpf);
      this.hpf.connect(this.agcGain);
      this.agcGain.connect(this.comp);
      this.comp.connect(this.analyser);
      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.dspReady = true;
      this.startRmsLoop();
    } catch (e) {
      this.switchToFallback();
    }
  }

  resetForNewTrack(loopOn = false) {
    if (this.fadeAnim) {
      cancelAnimationFrame(this.fadeAnim);
      this.fadeAnim = null;
    }
    const oldEl = this.audio;
    if (oldEl) {
      oldEl._dead = true;
      try {
        oldEl.pause();
        oldEl.currentTime = 0;
        oldEl.removeAttribute("src");
        oldEl.load();
      } catch (_) {}
    }
    // Always spawn a fresh Audio instance in non-DSP mode so Android WebView never bleeds old buffers
    if (!this.dspReady) {
      const fresh = new Audio();
      fresh.preload = "auto";
      fresh.loop = !!loopOn;
      fresh._dead = false;
      this.audio = fresh;
    } else {
      this.audio._dead = false;
      this.audio.loop = !!loopOn;
    }
    return this.audio;
  }

  switchToFallback() {
    if (this.corsMode === "fallback") return;
    this.corsMode = "fallback";
    this.dspReady = false;
    if (this.rmsTimer) { clearInterval(this.rmsTimer); this.rmsTimer = null; }
    const wasLoop = this.audio.loop;
    const oldEl = this.audio;
    if (oldEl) {
      oldEl._dead = true;
      try {
        oldEl.pause();
        oldEl.removeAttribute("src");
        oldEl.load();
      } catch (_) {}
    }
    const fresh = new Audio();
    fresh.preload = "auto";
    fresh.loop = wasLoop;
    fresh._dead = false;
    this.audio = fresh;
    if (this.onModeChange) this.onModeChange("LUFS");
  }

  startRmsLoop() {
    if (this.rmsTimer) clearInterval(this.rmsTimer);
    const buf = new Float32Array(this.analyser.fftSize);
    let silentTicks = 0;
    this.rmsTimer = setInterval(() => {
      if (!this.dspReady || this.audio.paused || this.audio.ended) return;
      this.analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);

      if (this.corsMode === "unknown") {
        if (rms < 0.00001 && this.audio.currentTime > 0.35) {
          silentTicks++;
          if (silentTicks >= 6) {
            const curSrc = this.audio.src;
            const curT = this.audio.currentTime;
            this.switchToFallback();
            if (curSrc) {
              this.audio.src = curSrc;
              this.audio.currentTime = curT;
              this.applySoftGain(this.currentTrack);
              this.audio.play().catch(() => {});
            }
            return;
          }
        } else if (rms > 0.001) {
          this.corsMode = "ok";
          if (this.onModeChange) this.onModeChange("DSP");
        }
      }

      if (this.normMode === "off") {
        this.agcGain.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.12);
        this.lastAppliedDb = 0;
        return;
      }
      if (rms > 0.003) {
        const targetRms = this.normMode === "night" ? 0.11 : 0.155;
        const rawRatio = targetRms / rms;
        const clamped = Math.max(0.28, Math.min(2.2, rawRatio));
        this.currentGainTarget = this.currentGainTarget * 0.84 + clamped * 0.16;
        this.agcGain.gain.setTargetAtTime(this.currentGainTarget, this.ctx.currentTime, 0.2);
        this.lastAppliedDb = Math.round(20 * Math.log10(this.currentGainTarget) * 10) / 10;
      }
    }, 80);
  }

  applySoftGain(track, fadeIn = false) {
    const comp = this.calcCompensation(track);
    this.lastAppliedDb = comp.gainDb;
    const target = comp.linear;
    if (this.fadeAnim) { cancelAnimationFrame(this.fadeAnim); this.fadeAnim = null; }

    if (this.dspReady && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      if (fadeIn) {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.02, now);
        this.masterGain.gain.linearRampToValueAtTime(1.0, now + 0.3);
      } else {
        this.masterGain.gain.setTargetAtTime(1.0, now, 0.08);
      }
      this.audio.volume = 1.0;
    } else {
      if (!fadeIn) {
        this.audio.volume = target;
        return;
      }
      const startVol = Math.min(0.04, target * 0.15);
      this.audio.volume = startVol;
      const start = performance.now();
      const dur = 320;
      const step = (ts) => {
        const p = Math.min(1, (ts - start) / dur);
        this.audio.volume = Math.min(1, startVol + (target - startVol) * p);
        if (p < 1) this.fadeAnim = requestAnimationFrame(step);
      };
      this.fadeAnim = requestAnimationFrame(step);
    }
  }

  fadeOutQuick() {
    if (this.dspReady && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.01, now, 0.05);
    } else {
      this.audio.volume = Math.max(0.04, this.audio.volume * 0.25);
    }
  }

  async detectPeakSeconds(url, duration = 30) {
    if (!url) return Math.min(14, duration * 0.45);
    if (this.peakCache.has(url)) return this.peakCache.get(url).peakSec;
    let peakSec = Math.round(Math.min(15, Math.max(8, duration * 0.45)) * 10) / 10;

    if (this.corsMode !== "fallback" && !/itunes\.apple\.com|mzstatic\.com/i.test(url)) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 3500);
        const res = await fetch(url, { mode: "cors", signal: ctrl.signal });
        clearTimeout(tid);
        if (res.ok) {
          const arr = await res.arrayBuffer();
          const AC = window.AudioContext || window.webkitAudioContext;
          const tmpCtx = this.ctx || new AC();
          const decoded = await tmpCtx.decodeAudioData(arr.slice(0));
          const ch = decoded.getChannelData(0);
          const sr = decoded.sampleRate;
          const win = Math.floor(sr * 0.5);
          const energies = [];
          for (let off = 0; off + win < ch.length; off += win) {
            let s = 0;
            for (let i = 0; i < win; i += 4) { const v = ch[off + i]; s += v * v; }
            energies.push(Math.sqrt(s / (win / 4)));
          }
          let bestIdx = Math.floor(energies.length * 0.35);
          let bestVal = -1;
          const span = 6;
          for (let i = 2; i < energies.length - span - 2; i++) {
            let avg = 0;
            for (let j = 0; j < span; j++) avg += energies[i + j];
            avg /= span;
            if (avg > bestVal) { bestVal = avg; bestIdx = i; }
          }
          peakSec = Math.max(0, Math.round((bestIdx * 0.5 - 0.8) * 10) / 10);
          this.peakCache.set(url, { peakSec, real: true });
          return peakSec;
        }
      } catch (_) {}
    }
    this.peakCache.set(url, { peakSec, real: false });
    return peakSec;
  }

  setNormMode(mode) {
    this.normMode = (mode === "night" || mode === "off") ? mode : "auto";
    this.applySoftGain(this.currentTrack, false);
  }
}

/* =========================================================================
   3. PERSISTENT STORAGE + AUTO-MIGRATION FROM EXISTING DIGSTATION DB
   ========================================================================= */


const DB_NAME = "digstation_v2_db";
const DB_VER = 1;

function openMainDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "k" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAll(db, store) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(db, store, val) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).put(val);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbPutMany(db, store, arr) {
  if (!arr.length) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const st = tx.objectStore(store);
    for (const item of arr) st.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function dbGetMeta(db, key, fallback = null) {
  return new Promise((resolve) => {
    const tx = db.transaction("meta", "readonly");
    const req = tx.objectStore("meta").get(key);
    req.onsuccess = () => resolve(req.result ? req.result.v : fallback);
    req.onerror = () => resolve(fallback);
  });
}

async function dbSetMeta(db, key, val) {
  return dbPut(db, "meta", { k: key, v: val });
}

// Safely scan legacy Digstation IndexedDBs on the same origin and migrate tracks/kept/dropped without deleting originals
async function migrateLegacyDBIfNeeded(mainDb) {
  const already = await dbGetMeta(mainDb, "migrated_v2", false);
  const userCleared = await dbGetMeta(mainDb, "user_cleared_stock", false);
  const currentTracks = await dbGetAll(mainDb, "tracks");
  if (userCleared || (already && currentTracks.length > 0)) return 0;

  let imported = [];
  if (indexedDB.databases) {
    try {
      const dbs = await indexedDB.databases();
      for (const info of dbs) {
        if (!info.name || info.name === DB_NAME) continue;
        if (!/dig|station|music|shelf|track/i.test(info.name)) continue;
        const legacyTracks = await new Promise((resolve) => {
          const req = indexedDB.open(info.name);
          req.onsuccess = () => {
            const ldb = req.result;
            const out = [];
            const storeNames = Array.from(ldb.objectStoreNames);
            if (!storeNames.length) { ldb.close(); resolve([]); return; }
            let pending = storeNames.length;
            for (const sname of storeNames) {
              try {
                const tx = ldb.transaction(sname, "readonly");
                const gr = tx.objectStore(sname).getAll();
                gr.onsuccess = () => {
                  const rows = gr.result || [];
                  for (const r of rows) {
                    if (r && (r.title || r.trackName) && (r.artist || r.artistName)) {
                      out.push(r);
                    } else if (r && Array.isArray(r.tracks)) {
                      out.push(...r.tracks);
                    }
                  }
                  if (--pending === 0) { ldb.close(); resolve(out); }
                };
                gr.onerror = () => { if (--pending === 0) { ldb.close(); resolve(out); } };
              } catch (_) {
                if (--pending === 0) { ldb.close(); resolve(out); }
              }
            }
          };
          req.onerror = () => resolve([]);
        });
        if (legacyTracks.length) imported.push(...legacyTracks);
      }
    } catch (_) {}
  }

  // Also check localStorage for legacy JSON arrays
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (/dig|shelf|tracks|basket/i.test(k)) {
      try {
        const parsed = JSON.parse(localStorage.getItem(k));
        if (Array.isArray(parsed) && parsed.length && parsed[0] && (parsed[0].title || parsed[0].trackName)) {
          imported.push(...parsed);
        }
      } catch (_) {}
    }
  }

  if (imported.length > 0) {
    const seen = new Set(currentTracks.map(t => t.id));
    const normalized = [];
    for (const raw of imported) {
      const t = normalizeIncomingTrack(raw);
      if (!t || seen.has(t.id)) continue;
      seen.add(t.id);
      normalized.push(t);
    }
    if (normalized.length) {
      await dbPutMany(mainDb, "tracks", normalized);
    }
    await dbSetMeta(mainDb, "migrated_v2", true);
    return normalized.length;
  }
  await dbSetMeta(mainDb, "migrated_v2", true);
  return 0;
}



function normalizeIncomingTrack(raw, defaultRoute = "") {
  const title = raw.title || raw.trackName || raw.name || "";
  const artist = raw.artist || raw.artistName || "";
  if (!title || !artist) return null;
  // Always use canonical artist::title ID to prevent duplicate tracks across migrations & digs
  const id = makeTrackId(artist, title);
  const rawCover = raw.cover || raw.artworkUrl600 || raw.artworkUrl100 || raw.artwork || raw.art || raw.img || raw.image || raw.thumb || raw.thumbnail || raw.albumArt || "";
  const cover = String(rawCover)
    .replace("100x100bb", "600x600bb")
    .replace("100x100", "600x600");
  const year = raw.year || (raw.releaseDate ? String(raw.releaseDate).slice(0, 4) : "");
  const durationSec = raw.durationSec || (raw.trackTimeMillis ? Math.round(raw.trackTimeMillis / 1000) : 0);

  return enrichTrack({
    id,
    title: String(title).trim(),
    artist: String(artist).trim(),
    album: String(raw.album || raw.collectionName || "").trim(),
    cover,
    previewUrl: raw.previewUrl || raw.preview || raw.audioUrl || "",
    rawGenre: raw.rawGenre || raw.primaryGenreName || raw.genre || "",
    year: String(year || ""),
    durationSec,
    route: raw.route || raw.discovery || defaultRoute || "ストック",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    spotifyUri: raw.spotifyUri || raw.uri || "",
    ytId: raw.ytId || "",
    nicoId: raw.nicoId || "",
    vocadbId: raw.vocadbId || "",
    scUrl: raw.scUrl || "",
    isInstrumental: !!raw.isInstrumental,
    kept: !!(raw.kept || raw.isKept || raw.favorite || raw.inBasket),
    keptAt: raw.keptAt || (raw.kept ? Date.now() : 0),
    dropped: !!(raw.dropped || raw.isDropped),
    listenScore: Number(raw.listenScore || 0),
    playedCount: Number(raw.playedCount || 0),
    lastPlayedAt: Number(raw.lastPlayedAt || 0),
    addedAt: Number(raw.addedAt || Date.now()),
    source: raw.source || "itunes"
  });
}

async function dbDelete(db, store, key) {
  return new Promise((resolve) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function dbDeleteMany(db, store, keys) {
  if (!keys.length) return;
  return new Promise((resolve) => {
    const tx = db.transaction(store, "readwrite");
    const st = tx.objectStore(store);
    for (const k of keys) st.delete(k);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function dbClearStore(db, store) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deduplicateTracksInDB(db, rows) {
  const byCanon = new Map();
  const toDelete = [];
  const toPut = [];

  for (const r of rows) {
    const canon = makeTrackId(r.artist, r.title);
    if (!canon || canon === "::") continue;
    if (r.id !== canon) toDelete.push(r.id);

    const existing = byCanon.get(canon);
    if (!existing) {
      const cleaned = r.id === canon ? r : { ...r, id: canon };
      byCanon.set(canon, cleaned);
      if (r.id !== canon) toPut.push(cleaned);
    } else {
      // Merge: keep the richer metadata (artwork, album, kept status, previewUrl, playedCount)
      const merged = {
        ...existing,
        id: canon,
        cover: existing.cover || r.cover || "",
        previewUrl: existing.previewUrl || r.previewUrl || "",
        album: (existing.album && existing.album !== "Single") ? existing.album : (r.album || existing.album || ""),
        year: existing.year || r.year || "",
        spotifyUri: existing.spotifyUri || r.spotifyUri || "",
        ytId: existing.ytId || r.ytId || "",
        nicoId: existing.nicoId || r.nicoId || "",
        vocadbId: existing.vocadbId || r.vocadbId || "",
        scUrl: existing.scUrl || r.scUrl || "",
        isInstrumental: !!(existing.isInstrumental || r.isInstrumental),
        kept: !!(existing.kept || r.kept),
        keptAt: Math.max(existing.keptAt || 0, r.keptAt || 0),
        dropped: !!(existing.dropped && r.dropped),
        listenScore: (existing.listenScore || 0) + (r.listenScore || 0),
        playedCount: Math.max(existing.playedCount || 0, r.playedCount || 0),
        lastPlayedAt: Math.max(existing.lastPlayedAt || 0, r.lastPlayedAt || 0)
      };
      byCanon.set(canon, merged);
      toPut.push(merged);
    }
  }

  for (const dk of toDelete) await dbDelete(db, "tracks", dk);
  if (toPut.length) await dbPutMany(db, "tracks", toPut);
  return Array.from(byCanon.values());
}

/* =========================================================================
   4. APPLICATION STATE & TASTE + FLOW SEQUENCER
   ========================================================================= */

/* =========================================================
   Platform Bridge, Haptics, Persistence & Waveform Helpers
   ========================================================= */
function isAndroidBridgeAvailable() {
  return !!(window.DigBridge && typeof window.DigBridge === "object");
}

function hapticTap(kind = "light") {
  try {
    if (isAndroidBridgeAvailable() && typeof window.DigBridge.haptic === "function") {
      window.DigBridge.haptic(String(kind));
      return;
    }
    if (navigator.vibrate) {
      if (kind === "heavy") navigator.vibrate(24);
      else if (kind === "medium") navigator.vibrate(14);
      else navigator.vibrate(8);
    }
  } catch {}
}

function openExternalUrl(url) {
  if (!url) return;
  try {
    if (isAndroidBridgeAvailable() && typeof window.DigBridge.openExternalUrl === "function") {
      window.DigBridge.openExternalUrl(String(url));
      return;
    }
  } catch {}
  window.open(url, "_blank", "noopener,noreferrer");
}

async function requestPersistentStorage() {
  try {
    if (navigator.storage && typeof navigator.storage.persist === "function") {
      const persisted = await navigator.storage.persisted();
      if (!persisted) await navigator.storage.persist();
    }
  } catch {}
}

function exportJsonFile(filename, dataObj) {
  const jsonStr = typeof dataObj === "string" ? dataObj : JSON.stringify(dataObj, null, 2);
  try {
    if (isAndroidBridgeAvailable() && typeof window.DigBridge.saveOrShareJson === "function") {
      const ok = window.DigBridge.saveOrShareJson(String(filename), jsonStr);
      if (ok) return true;
    }
  } catch {}
  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
  return true;
}

function downloadJson(filename, dataObj) {
  return exportJsonFile(filename, dataObj);
}

const WF_BARS = 38;
let _cachedWfBars = [];
let _cachedWfElId = "";

function buildWaveformInto(el, tr, peakSec = 13, dur = 30, barClass = "wf-bar") {
  if (!el) return [];
  const seedStr = (tr && (tr.id || `${tr.artist || ""}::${tr.title || ""}`)) || "default";
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const peakRatio = Math.max(0.1, Math.min(0.85, (peakSec || 13) / (dur || 30)));
  const frag = document.createDocumentFragment();
  const bars = [];
  for (let i = 0; i < WF_BARS; i++) {
    h ^= (h << 13);
    h ^= (h >>> 17);
    h ^= (h << 5);
    const rnd = ((h >>> 0) % 1000) / 1000;
    const pos = i / (WF_BARS - 1);
    const dist = Math.abs(pos - peakRatio);
    const env = Math.max(0.28, 1.0 - dist * 1.15);
    const heightPct = Math.round(18 + (rnd * 0.55 + env * 0.45) * 80);
    const span = document.createElement("span");
    span.className = barClass;
    span.style.height = `${Math.min(100, Math.max(18, heightPct))}%`;
    if (Math.abs(pos - peakRatio) < (1 / WF_BARS) * 0.65) {
      span.classList.add("peak-mark");
    }
    frag.appendChild(span);
    bars.push(span);
  }
  el.innerHTML = "";
  el.appendChild(frag);
  _cachedWfBars = bars;
  _cachedWfElId = el.id || "";
  return bars;
}

function updateWaveformBars(el, ratio, activeClass = "played") {
  if (!el) return;
  const bars = (_cachedWfElId && el.id === _cachedWfElId && _cachedWfBars.length)
    ? _cachedWfBars
    : el.children;
  const n = bars.length;
  if (!n) return;
  const activeCount = Math.floor(Math.max(0, Math.min(1, ratio)) * n);
  for (let i = 0; i < n; i++) {
    const on = i <= activeCount && ratio > 0.002;
    if (bars[i].classList.contains(activeClass) !== on) {
      bars[i].classList.toggle(activeClass, on);
    }
  }
}

function applySafeInsetsToRoot(topPx, bottomPx, leftPx, rightPx) {
  const r = document.documentElement;
  if (!r) return;
  r.style.setProperty("--safe-top", `${Math.max(0, Number(topPx) || 0)}px`);
  r.style.setProperty("--safe-bottom", `${Math.max(0, Number(bottomPx) || 0)}px`);
  r.style.setProperty("--safe-left", `${Math.max(0, Number(leftPx) || 0)}px`);
  r.style.setProperty("--safe-right", `${Math.max(0, Number(rightPx) || 0)}px`);
}
window.digApplySafeInsets = applySafeInsetsToRoot;
