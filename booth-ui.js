/* =========================================================
   LINER BOOTH v2.0 — Archival Listening Room UI
   Shelf, Deep Liner Notes, Gemini AI, ZINE, Shared DB & Spotify
   ========================================================= */

window.digOnSpotifyCallback = function (code) {
  if (code) handleSpCallback(String(code));
};

window.digOnAndroidBack = function () {
  const openModalEl = document.querySelector(".modal.open, .modal-bg.open");
  if (openModalEl) {
    openModalEl.classList.remove("open");
    if (openModalEl.id === "aiModal" && $("aiApiKey")) $("aiApiKey").disabled = true;
    return true;
  }
  const grid = document.querySelector(".booth-grid");
  if (grid && grid.classList.contains("mobile-detail-open")) {
    grid.classList.remove("mobile-detail-open");
    return true;
  }
  return false;
};


function classifyBoothTrack(t) {
  const hay = normStr(`${t.artist} ${t.title} ${t.album || ""} ${t.rawGenre || t.genre || ""} ${(t.tags||[]).join(" ")}`);
  const artL = normStr(t.artist);
  let best = "J-INDIE / ALT-ROCK";
  let bestSc = 0;
  let energy = 0.56;
  for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
    let sc = 0;
    if (cfg.artists.some(a => artL === a || artL.includes(a))) sc += 10;
    for (const kw of cfg.kw) if (hay.includes(kw)) sc += 3;
    if (sc > bestSc) { bestSc = sc; best = sub; energy = cfg.energy; }
  }
  if (bestSc === 0) {
    const rg = normStr(t.rawGenre || t.genre || "");
    if (/jazz|soul|ジャズ/.test(rg)) { best = "JAZZ / NEO-SOUL"; energy = 0.48; }
    else if (/hip|rap|ヒップホップ/.test(rg)) { best = "ALT-HIPHOP / BEATS"; energy = 0.62; }
    else if (/electronic|dance|エレクトロ/.test(rg)) { best = "ELECTRONICA / IDM"; energy = 0.52; }
    else if (/soundtrack|サントラ/.test(rg)) { best = "SOUNDTRACK / SCORE"; energy = 0.45; }
    else if (/anime|アニメ/.test(rg)) { best = /(初音ミク|hatsune miku|vocaloid|重音テト|足立レイ|可不|ボカロ)/i.test(hay) ? "VOCALOID" : "NET-POP / J-ROCK"; energy = 0.75; }
    else if (!/[\u3040-\u30ff\u4e00-\u9faf]/.test(t.artist + t.title)) { best = "INDIE ROCK / POST-PUNK"; energy = 0.66; }
  }
  let q = LOW_QUALITY_RE.test(hay) ? 12 : (55 + (bestSc >= 10 ? 25 : bestSc * 2) + (t.previewUrl ? 6 : 0));
  q = Math.max(10, Math.min(98, q));
  return { subgenre: best, energy, qualityScore: q };
}

/* =========================================================================
   2. SAFE AUDIO PLAYER (LOOP DEFAULT ON + LOUDNESS NORM + HOOK JUMP)
   ========================================================================= */

const BOOTH_BASE_LUFS = {
  "VOCALOID": -6.4,
  "NET-POP / J-ROCK": -7.0,
  "J-INDIE / ALT-ROCK": -8.8,
  "INDIE ROCK / POST-PUNK": -9.0,
  "ALT-HIPHOP / BEATS": -8.5,
  "ELECTRONICA / IDM": -9.5,
  "MATH ROCK / POST-ROCK": -10.2,
  "SHOEGAZE / DREAM POP": -10.5,
  "CITY POP / SHIBUYA-KEI": -11.6,
  "JAZZ / NEO-SOUL": -13.0,
  "SOUNDTRACK / SCORE": -13.8
};

function estimateBoothLufs(tr) {
  if (!tr) return -10.5;
  let lufs = BOOTH_BASE_LUFS[tr.subgenre] ?? -9.5;
  const yr = Number(tr.year);
  if (yr >= 1950 && yr <= 2030) {
    if (yr <= 1985) lufs -= 3.4;
    else if (yr <= 1995) lufs -= 2.1;
    else if (yr <= 2004) lufs -= 0.8;
    else if (yr >= 2016) lufs += 0.9;
  }
  const tL = normStr(`${tr.title || ""} ${tr.album || ""}`);
  if (/(acoustic|unplugged|piano|solo|弾き語り)/i.test(tL)) lufs -= 2.5;
  if (/(live|session)/i.test(tL)) lufs -= 1.6;
  if (/(remix|remaster)/i.test(tL)) lufs += 1.2;
  return Math.round(Math.max(-18.5, Math.min(-5.5, lufs)) * 10) / 10;
}

const AUDIO = {
  el: new Audio(),
  loopOn: true,
  normMode: "auto", // auto (-14 LUFS) | night (-17 LUFS) | off (0 dB)
  autoHook: false,
  current: null,
  peakSec: 13
};
AUDIO.el.loop = true;

function calcBoothComp(tr) {
  const estLufs = estimateBoothLufs(tr);
  if (AUDIO.normMode === "off" || !tr) return { estLufs, gainDb: 0, linear: 1.0 };
  const targetLufs = AUDIO.normMode === "night" ? -17.0 : -14.0;
  const gainDb = Math.round(Math.max(-13.0, Math.min(0, targetLufs - estLufs)) * 10) / 10;
  const linear = Math.max(0.22, Math.min(1.0, Math.pow(10, gainDb / 20)));
  return { estLufs, gainDb, linear };
}

function getBoothNormLabel(tr) {
  const c = calcBoothComp(tr);
  if (AUDIO.normMode === "off") return "音圧整え: OFF";
  const db = c.gainDb < 0 ? `${c.gainDb.toFixed(1)}dB` : "0dB";
  return AUDIO.normMode === "night" ? `夜間音圧: ${db}` : `音圧整え: ${db}`;
}

function applyBoothVolume(tr, fade = false) {
  const target = calcBoothComp(tr).linear;
  if (!fade) { AUDIO.el.volume = target; return; }
  const startV = Math.min(0.04, target * 0.15);
  AUDIO.el.volume = startV;
  const st = performance.now();
  const step = (ts) => {
    const p = Math.min(1, (ts - st) / 320);
    AUDIO.el.volume = Math.min(1, startV + (target - startV) * p);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* =========================================================================
   3. STATE & STORAGE (INCLUDING GEMINI AI SETTINGS & CACHE)
   ========================================================================= */

const STATE = {
  db: null,
  digTracks: [],
  shelf: [],
  pickedIds: new Set(),
  selectedId: null,
  mode: "context",
  srcFilter: "all",
  embedOpen: false,
  embedSrc: "yt",
  sp: { clientId: "", accessToken: "", refreshToken: "", expiresAt: 0 },
  ai: { apiKey: "", model: "gemini-3.5-flash-lite", style: "pop", auto: true, cache: {} },
  lbCache: new Map(),
  lrcCache: new Map()
};

/* --- Shared IndexedDB Bridge with DIGSTATION (digstation_v2_db) --- */
const SHARED_DB_NAME = "digstation_v2_db";
function openSharedDB() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(SHARED_DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks", { keyPath: "id" });
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "k" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_) { resolve(null); }
  });
}
async function sharedGetAll(db) {
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("tracks", "readonly");
      const req = tx.objectStore("tracks").getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    } catch (_) { resolve([]); }
  });
}
async function sharedPutMany(db, arr) {
  if (!db || !arr.length) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("tracks", "readwrite");
      const st = tx.objectStore("tracks");
      for (const item of arr) st.put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (_) { resolve(false); }
  });
}


function buildBoothWaveform(tr) {
  const bar = $("detailPanel")?.querySelector(".seek-bar");
  if (!bar) return;
  bar.querySelectorAll(".bwf-bar").forEach(x => x.remove());
  const seed = tr ? (tr.id || tr.title) : "booth";
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const n = 36;
  const peakIdx = Math.floor(0.43 * n);
  const frag = document.createDocumentFragment();
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (i * 2654435761), 1597334677);
    const rnd = ((h >>> 0) % 100) / 100;
    const d = Math.abs(i - peakIdx);
    const pct = Math.round(Math.max(20, Math.min(96, 26 + (tr?.energy || 0.55) * 30 + rnd * 34 + (d <= 4 ? (1 - d/5) * 28 : 0))));
    const el = document.createElement("div");
    el.className = "bwf-bar" + (d <= 4 ? " hook" : "");
    el.style.height = `${pct}%`;
    frag.appendChild(el);
  }
  bar.appendChild(frag);
}

function updateBoothMediaSession(tr) {
  if (!("mediaSession" in navigator) || !tr) return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: tr.title, artist: tr.artist, album: tr.album || "LINER BOOTH",
      artwork: tr.cover ? [{ src: tr.cover, sizes: "512x512", type: "image/jpeg" }] : []
    });
    navigator.mediaSession.setActionHandler("play", () => { if (AUDIO.el.paused && $("bPlayBtn")) $("bPlayBtn").click(); });
    navigator.mediaSession.setActionHandler("pause", () => { if (!AUDIO.el.paused && $("bPlayBtn")) $("bPlayBtn").click(); });
  } catch (_) {}
}

function showToast(msg, ms = 2400) {
  const el = $("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.style.display = "none"; }, ms);
}

function saveBoothState() {
  try {
    localStorage.setItem("liner_booth_shelf_v2", JSON.stringify(STATE.shelf.slice(0, 180)));
    localStorage.setItem("liner_booth_picks_v2", JSON.stringify(Array.from(STATE.pickedIds)));
  } catch (_) {}
}

function loadBoothState() {
  try {
    const s = JSON.parse(localStorage.getItem("liner_booth_shelf_v2") || "[]");
    if (Array.isArray(s) && s.length) STATE.shelf = s;
    const p = JSON.parse(localStorage.getItem("liner_booth_picks_v2") || "[]");
    if (Array.isArray(p)) STATE.pickedIds = new Set(p);
  } catch (_) {}
}

function loadAiConfig() {
  STATE.ai.apiKey = localStorage.getItem("booth_gemini_key") || "";
  let savedModel = localStorage.getItem("booth_gemini_model") || "gemini-3.5-flash-lite";
  if (/^gemini-2\./i.test(savedModel)) {
    savedModel = "gemini-3.5-flash-lite";
    localStorage.setItem("booth_gemini_model", savedModel);
  }
  STATE.ai.model = savedModel;
  STATE.ai.style = localStorage.getItem("booth_gemini_style") || "pop";
  STATE.ai.auto = localStorage.getItem("booth_gemini_auto") !== "0";
  try {
    STATE.ai.cache = JSON.parse(localStorage.getItem("booth_gemini_cache_v1") || "{}");
  } catch (_) { STATE.ai.cache = {}; }
  updateAiUI();
}

function saveAiConfig() {
  localStorage.setItem("booth_gemini_key", STATE.ai.apiKey);
  localStorage.setItem("booth_gemini_model", STATE.ai.model);
  localStorage.setItem("booth_gemini_auto", STATE.ai.auto ? "1" : "0");
  updateAiUI();
}

function saveAiCache() {
  try {
    const keys = Object.keys(STATE.ai.cache);
    if (keys.length > 80) {
      for (const k of keys.slice(0, keys.length - 80)) delete STATE.ai.cache[k];
    }
    localStorage.setItem("booth_gemini_cache_v1", JSON.stringify(STATE.ai.cache));
  } catch (_) {}
}

function updateAiUI() {
  const on = !!STATE.ai.apiKey;
  $("btnOpenAi").innerHTML = `<span class="sem-dot ai"></span><span>${on ? "AI: ON" : "AI"}</span>`;
  $("btnOpenAi").classList.toggle("is-on", !!on);
  $("aiStatusTxt").textContent = on
    ? `有効 (${STATE.ai.model} / 自動生成: ${STATE.ai.auto ? "ON" : "OFF"})`
    : "未設定（無料APIキーを入れると曲ごとのAIバイヤーPOP＆機材Tipsが自動生成されます）";
}

function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) return "00:00";
  return `${String(Math.floor(sec/60)).padStart(2,"0")}:${String(Math.floor(sec%60)).padStart(2,"0")}`;
}

/* =========================================================================
   4. GEMINI FREE-TIER AI LINER & REAL CRITIC / WIKI DEEP EXTRACTOR
   ========================================================================= */

async function generateGeminiLiner(tr, wikiContext, mbContext, lrcContext = null, forceRefresh = false) {
  const key = STATE.ai.apiKey;
  if (!key) return null;
  const style = STATE.ai.style || "pop";
  const cacheKey = style === "pop" ? tr.id : `${tr.id}::${style}`;
  if (!forceRefresh && STATE.ai.cache[cacheKey]) return STATE.ai.cache[cacheKey];

  const lrcNote = lrcContext?.instrumental
    ? "インストゥルメンタル楽曲（歌詞なし）"
    : (lrcContext?.plain ? lrcContext.plain.slice(0, 180).replace(/\n/g, " / ") : "不明");

  let persona = "タワーレコードの名物インディー担当バイヤー兼、音楽専門誌の編集者";
  let popDesc = "レコード屋の手書きPOP風の紹介文（110〜160字。曲の空気感や魅力を鮮やかに）";
  let tipDesc = "楽器の音色・リズム・録音質感・アレンジ面での具体的な聴きどころ（110〜160字）";
  let angleDesc = "音楽シーンでの立ち位置や影響関係・文脈の解説（90〜140字）";

  if (style === "gear") {
    persona = "レコーディング・エンジニア兼、楽器・エフェクター専門誌のライター";
    popDesc = "この楽曲の音響設計・ミックスバランス・空間演出の総評（110〜160字）";
    tipDesc = "ギター/ベース/ドラム/シンセ/ボーカル処理や録音質感の具体的な聴きどころ（130〜180字）";
    angleDesc = "サウンドメイク上のルーツや影響源となった機材・録音文化の文脈（90〜140字）";
  } else if (style === "quick") {
    persona = "簡潔で鋭い音楽キュレーター";
    popDesc = "この曲の核心を一瞬で伝えるキレのある1〜2文のキャッチ（45〜75字）";
    tipDesc = "耳を向けるべき最大のアレンジ・音色ポイントを1文で（45〜75字）";
    angleDesc = "どんな気分・時間帯・文脈にハマるかを1文で（45〜75字）";
  }

  const prompt = `あなたは${persona}です。
以下の楽曲について、聴き手が音楽をより深く味わえる解説を日本語で作成してください。
不確かな事実や架空のエピソードは絶対に捏造せず、既知の音楽的特徴・背景・提供情報に基づいて的確かつ熱量のある文章にしてください。

【対象楽曲】
- 曲名: ${tr.title}
- アーティスト: ${tr.artist}
- アルバム: ${tr.album || "不明"} (${tr.year || "年代不明"})
- サブジャンル: ${tr.subgenre}
- Wikipedia参考情報: ${(wikiContext?.summary || "なし").slice(0, 320)}
- メンバー/タグ参考: ${(mbContext?.text || "なし").slice(0, 220)}
- 歌詞・構成メモ: ${lrcNote}

必ず以下のJSON形式のみを出力してください（マークダウン記法不要）：
{
  "buyer_pop": "${popDesc}",
  "craft_tip": "${tipDesc}",
  "critic_angle": "${angleDesc}",
  "next_dig": ["次に聴くべき関連アーティスト名1", "関連アーティスト名2", "関連アーティスト名3"]
}`;

  const baseModels = [
    STATE.ai.model,
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.1-flash-lite"
  ].filter((v, i, a) => v && a.indexOf(v) === i);

  let lastErr = "";

  async function tryCallModel(model) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.72,
          responseMimeType: "application/json"
        }
      })
    });
    if (!res.ok) {
      let detail = "";
      try {
        const errJson = await res.json();
        detail = errJson?.error?.message || "";
      } catch (_) {}
      lastErr = `${model}: HTTP ${res.status}${detail ? " - " + detail.slice(0, 110) : ""}`;
      return null;
    }
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    if (!rawText) { lastErr = `${model}: 空の応答`; return null; }
    const clean = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const parsed = JSON.parse(clean);
    if (parsed && parsed.buyer_pop) {
      return {
        buyer_pop: String(parsed.buyer_pop || ""),
        craft_tip: String(parsed.craft_tip || ""),
        critic_angle: String(parsed.critic_angle || ""),
        next_dig: Array.isArray(parsed.next_dig) ? parsed.next_dig.slice(0, 4) : [],
        model
      };
    }
    return null;
  }

  for (const model of baseModels) {
    try {
      const result = await tryCallModel(model);
      if (result) {
        STATE.ai.cache[cacheKey] = result;
        saveAiCache();
        return result;
      }
    } catch (e) {
      lastErr = `${model}: ${e?.message || "通信エラー"}`;
    }
  }

  // Dynamic fallback: query available models for this API key and retry with a live flash model
  try {
    const listRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
    if (listRes.ok) {
      const listData = await listRes.json();
      const dynamicModels = (listData.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map(m => String(m.name || "").replace(/^models\//, ""))
        .filter(n => /flash/i.test(n) && !/(tts|image|audio|live|embedding)/i.test(n) && !baseModels.includes(n))
        .slice(0, 3);
      for (const dm of dynamicModels) {
        try {
          const result = await tryCallModel(dm);
          if (result) {
            STATE.ai.model = dm;
            saveAiConfig();
            STATE.ai.cache[cacheKey] = result;
            saveAiCache();
            return result;
          }
        } catch (_) {}
      }
    }
  } catch (_) {}

  return { error: `Gemini API生成失敗 (${lastErr || "APIキーまたは通信を確認してください"})` };
}


function updateTrayUI() {
  $("pickCount").textContent = STATE.pickedIds.size;
  if ($("shelfStat")) $("shelfStat").textContent = "";
  $("trayHint").textContent = STATE.pickedIds.size > 0 ? "（DIGSTATIONへ即送出可）" : "";
}

function renderShelf() {
  let items = STATE.shelf;
  if (STATE.srcFilter === "indie") items = items.filter(t => (t.qualityScore || 50) >= 65);
  else if (STATE.srcFilter === "picked") items = items.filter(t => STATE.pickedIds.has(t.id));

  if ($("listCount")) $("listCount").textContent = `${items.length}曲`;
  updateTrayUI();

  if (!items.length) {
    $("shelfList").innerHTML = `<div style="padding:20px 12px;font-size:11.5px;color:var(--ink-soft)">該当するレコードがありません。上の検索欄から棚を掘ってください。</div>`;
    return;
  }

  $("shelfList").innerHTML = items.map(t => {
    const picked = STATE.pickedIds.has(t.id);
    return `
      <div class="shelf-item ${STATE.selectedId === t.id ? "active" : ""}" data-id="${escHtml(t.id)}">
        <img class="shelf-thumb" src="${escHtml(t.cover || "")}" alt="" loading="lazy">
        <div class="shelf-meta">
          <div class="shelf-title">${escHtml(t.title)}</div>
          <div class="shelf-artist">${escHtml(t.artist)}</div>
          <div class="shelf-sub">
            <span class="src-tag">${escHtml((t.subgenre || "").split(" / ")[0])}</span>
            <span>${escHtml(t.year || "----")}</span>
            <span>Q:${t.qualityScore || 55}</span>
          </div>
        </div>
        <button class="pick-mini ${picked ? "btn-rust" : ""}" data-pick="${escHtml(t.id)}" type="button">${picked ? "★" : "+"}</button>
      </div>
    `;
  }).join("");

  $("shelfList").querySelectorAll(".shelf-item").forEach(row => {
    row.onclick = (e) => {
      if (e.target.closest("[data-pick]")) return;
      selectTrack(row.dataset.id, true);
    };
  });
  $("shelfList").querySelectorAll("[data-pick]").forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      togglePick(btn.dataset.pick);
    };
  });
}

function togglePick(id) {
  if (STATE.pickedIds.has(id)) {
    STATE.pickedIds.delete(id);
    showToast("トレイのPICKを解除しました", 1500);
  } else {
    STATE.pickedIds.add(id);
    showToast("トレイにPICKしました", 1500);
  }
  saveBoothState();
  renderShelf();
  if (STATE.selectedId === id) {
    const b = $("btnDetailPick");
    if (b) {
      const p = STATE.pickedIds.has(id);
      b.textContent = p ? "★ PICK済み（解除）" : "+ トレイにピック";
      b.className = p ? "btn-sage" : "btn-rust";
    }
  }
}

function renderAiResultIntoBox(res) {
  const box = $("dAiBody");
  if (!box) return;
  if (!res) {
    box.innerHTML = `<div class="ai-tip-text">右上の <strong>「✦ AI: OFF」</strong> から無料Gemini APIキーを登録すると、この曲専用のバイヤーPOP・楽器/録音Tips・批評的文脈が自動生成されます。</div>`;
    return;
  }
  if (res.error) {
    box.innerHTML = `<div class="ai-tip-text" style="color:var(--rust)">${escHtml(res.error)}</div>`;
    return;
  }
  const digs = (res.next_dig || []).map(a => `<span class="tag-chip" data-aidig="${escHtml(a)}">→ ${escHtml(a)}</span>`).join("");
  box.innerHTML = `
    <div class="ai-section">
      <div class="ai-sec-label">STAFF BUYER POP</div>
      <div class="ai-pop-text">${escHtml(res.buyer_pop)}</div>
    </div>
    <div class="ai-section">
      <div class="ai-sec-label">SOUND / GEAR / ARRANGEMENT TIP</div>
      <div class="ai-tip-text">${escHtml(res.craft_tip)}</div>
    </div>
    <div class="ai-section">
      <div class="ai-sec-label">CONTEXT &amp; CRITICAL ANGLE</div>
      <div class="ai-tip-text">${escHtml(res.critic_angle)}</div>
    </div>
    ${digs ? `<div class="ai-section"><div class="ai-sec-label">NEXT DIG (タップで棚を掘る)</div><div class="tag-row">${digs}</div></div>` : ""}
  `;
  box.querySelectorAll("[data-aidig]").forEach(el => {
    el.onclick = () => {
      $("qInput").value = el.dataset.aidig;
      STATE.mode = "context";
      syncModePills();
      digFromDesk();
    };
  });
}

async function selectTrack(id, scrollOnMobile = false) {
  const tr = STATE.shelf.find(t => t.id === id);
  if (!tr) return;
  STATE.selectedId = id;
  AUDIO.current = tr;
  if ($("btnReturnDig")) $("btnReturnDig").href = `./index.html?id=${encodeURIComponent(tr.id)}`;
  AUDIO.el.pause();
  renderShelf();

  const idx = STATE.shelf.findIndex(t => t.id === id) + 1;
  const picked = STATE.pickedIds.has(id);
  const qArt = encodeURIComponent(tr.artist);
  const qFull = encodeURIComponent(`${tr.artist} ${tr.title}`);
  const hasAi = !!STATE.ai.apiKey;

  $("detailPanel").innerHTML = `
    <div class="back-to-shelf-bar">
      <button id="btnBackToShelf" class="btn-ghost" type="button">▲ 棚の一覧へ戻る</button>
      <span class="mono" style="font-size:9.5px;color:var(--ink-faint)">NO. ${String(idx).padStart(3,"0")} / ${STATE.shelf.length}</span>
    </div>
    <div class="detail-hero">
      <div class="sleeve-frame">
        <img class="detail-cover" id="dCover" alt="">
      </div>
      <div>
        <div class="cat-no">BOOTH NO. ${String(idx).padStart(3,"0")} // ${escHtml(tr.subgenre)} // Q:${tr.qualityScore || 55}</div>
        <h2 class="detail-title">${escHtml(tr.title)}</h2>
        <div class="detail-artist">${escHtml(tr.artist)}</div>
        <div class="detail-album">${escHtml(tr.album || "Single")} (${escHtml(tr.year || "----")})<br>ROUTE: ${escHtml(tr.route || "-")}</div>
        <div class="hero-btns">
          <button id="btnDetailPick" class="${picked ? "btn-sage" : "btn-rust"}" type="button">${picked ? "★ PICK済み（解除）" : "+ トレイにピック"}</button>
          <button id="btnDigThis" type="button">この文脈を芋づる掘り</button>
        </div>
      </div>
    </div>

    <div class="listen-strip">
      <div class="listen-row">
        <button id="bPlayBtn" class="btn-sage" style="min-width:72px" type="button">▶ 試聴</button>
        <button id="bLoopBtn" class="mini-ctrl ${AUDIO.loopOn ? "on" : ""}" type="button" title="ループ再生">↻</button>
        <div class="seek-wrap" id="bSeekWrap">
          <div class="seek-bar">
            <div class="seek-fill" id="bSeekFill"></div>
            <div class="seek-peak" id="bSeekPeak"></div>
          </div>
        </div>
        <span class="mono" style="font-size:10px;color:var(--ink-soft);min-width:64px;text-align:right" id="bTimeTxt">00:00/00:30</span>
      </div>
      <div class="listen-sub-row">
        <div style="display:flex;gap:4px;flex-wrap:wrap">
          <button class="mini-ctrl" data-bjump="0" type="button">0s</button>
          <button class="mini-ctrl" data-bjump="8" type="button">8s</button>
          <button class="mini-ctrl" data-bjump="13" type="button">サビ</button>
          <button class="mini-ctrl ${AUDIO.autoHook ? "rust-on" : ""}" id="bAutoHook" type="button">自動サビ: ${AUDIO.autoHook ? "ON" : "OFF"}</button>
          <button class="mini-ctrl ${AUDIO.normMode !== "off" ? "on" : ""}" id="bNormBtn" type="button">${escHtml(getBoothNormLabel(tr))}</button>
          <button class="mini-ctrl ${(tr.ytId || tr.nicoId) ? "rust-on" : ""}" id="bMvBtn" type="button">MV / ニコニコ</button>
        </div>
      </div>
    </div>

    <div class="booth-embed-wrap is-hidden" id="bEmbedWrap">
      <div class="booth-embed-head">
        <div style="display:flex;gap:4px;flex-wrap:wrap" id="bEmbedTabs">
          <button class="mini-ctrl on" data-besrc="yt" type="button">YouTube</button>
          <button class="mini-ctrl" data-besrc="nico" type="button">ニコニコ</button>
          <button class="mini-ctrl" data-besrc="sp" type="button">Spotify</button>
          <button class="mini-ctrl" data-besrc="sc" type="button">SC / BC</button>
        </div>
        <button id="bEmbedClose" class="btn-rust" style="padding:3px 7px;font-size:9.5px" type="button">✕ 閉じる</button>
      </div>
      <div class="booth-embed-stage" id="bEmbedStage"></div>
    </div>

    <!-- AI BUYER POP & TIPS -->
    <div class="ai-liner-card">
      <div class="ai-liner-head">
        <span>✦ AI LINER &amp; TIPS</span>
        <div class="ai-style-bar" id="aiStyleBar">
          <button class="ai-st-btn ${STATE.ai.style === "pop" ? "active" : ""}" data-aist="pop" type="button">バイヤーPOP</button>
          <button class="ai-st-btn ${STATE.ai.style === "gear" ? "active" : ""}" data-aist="gear" type="button">機材・音響</button>
          <button class="ai-st-btn ${STATE.ai.style === "quick" ? "active" : ""}" data-aist="quick" type="button">3行要約</button>
          ${hasAi
            ? `<button id="btnRunAi" class="btn-indigo" style="padding:2px 7px;font-size:9px" type="button">↻ 再生成</button>`
            : `<button id="btnSetupAiInline" class="btn-indigo" style="padding:2px 7px;font-size:9px" type="button">無料AI設定</button>`}
        </div>
      </div>
      <div id="dAiBody">
        <div class="ai-tip-text">${hasAi && STATE.ai.auto ? "背景データを収集してGeminiでライナー＆Tipsを執筆中..." : "右上の「✦ AI」から無料Gemini APIキーを設定すると、この曲専用のバイヤーPOPと楽器/録音Tipsが生成されます。"}</div>
      </div>
    </div>

    <!-- REAL MUSIC CRITICISM, WIKIPEDIA DEEP & REDDIT THREADS -->
    <div class="critic-card">
      <div class="critic-head">
        <span>REAL CRITICS &amp; ARCHIVES // 実在の音楽批評・機材DB</span>
        <span id="dWikiLang">LOADING...</span>
      </div>
      <div class="critic-links" id="dCriticLinks">
        <a class="critic-pill pf" href="https://pitchfork.com/search/?query=${qArt}" target="_blank" rel="noopener">Pitchfork ↗</a>
        <a class="critic-pill rym" href="https://rateyourmusic.com/search?searchterm=${qArt}&searchtype=a" target="_blank" rel="noopener">RYM ↗</a>
        <a class="critic-pill jp" href="https://mikiki.tokyo.jp/search?fulltext=${qArt}" target="_blank" rel="noopener">Mikiki ↗</a>
        <a class="critic-pill jp" href="https://www.ele-king.net/?s=${qArt}" target="_blank" rel="noopener">ele-king ↗</a>
        <a class="critic-pill jp" href="https://ototoy.jp/find/?q=${qArt}" target="_blank" rel="noopener">OTOTOY ↗</a>
        <a class="critic-pill" href="https://www.discogs.com/search/?q=${qArt}&type=artist" target="_blank" rel="noopener">Discogs ↗</a>
      </div>
      <div class="liner-text" id="dWikiSummary">Wikipediaから音楽性・背景を取得中...</div>
      <div class="wiki-deep-quote is-hidden" id="dWikiStyle"></div>
      <div id="dRedditWrap" class="is-hidden" style="margin-top:9px">
        <div class="mono" style="font-size:9px;color:var(--sage);font-weight:600;margin-bottom:4px">REAL LISTENER &amp; CRITIC THREADS (REDDIT)</div>
        <div class="thread-list" id="dRedditList"></div>
      </div>
    </div>

    <div class="critic-card" style="border-left-color:var(--indigo);margin-top:12px">
      <div class="critic-head" style="color:var(--indigo)">
        <span>LYRICS &amp; REAL-LISTENER SIMILAR // LRCLIB + LISTENBRAINZ</span>
        <span id="dLrcStatus">LOADING...</span>
      </div>
      <div id="dLbWrap" class="is-hidden" style="margin-bottom:8px">
        <div class="mono" style="font-size:9px;color:var(--ink-soft);margin-bottom:4px">実リスナー行動ベースの類似アーティスト（タップで棚を掘る）:</div>
        <div class="tag-row" id="dLbTags"></div>
      </div>
      <div id="dLrcArea" style="font-size:11.5px;color:var(--ink-soft)">LRCLIBから歌詞・インスト判定を取得中...</div>
    </div>

    <div class="liner-grid">
      <div class="liner-box">
        <h4>MEMBERS &amp; CREDITS · <a href="https://equipboard.com/search?search_term=${qArt}" target="_blank" rel="noopener" style="color:var(--indigo);text-decoration:none;">Equipboard ↗</a></h4>
        <div class="liner-text" id="dMbBody">MusicBrainzから取得中...</div>
        <div class="tag-row" id="dTags"></div>
      </div>
      <div class="liner-box">
        <h4>RECOMMENDED ALBUMS</h4>
        <div class="album-row" id="dAlbums"><span class="mono" style="font-size:10px;color:var(--ink-faint)">読込中...</span></div>
      </div>
    </div>

    <div class="ext-row">
      <a class="btn-link" href="https://open.spotify.com/search/${qFull}" target="_blank" rel="noopener"><span class="sem-dot spotify"></span><span>Spotify</span></a>
      <a class="btn-link" href="${tr.ytId ? `https://www.youtube.com/watch?v=${escHtml(tr.ytId)}` : `https://www.youtube.com/results?search_query=${qFull}`}" target="_blank" rel="noopener"><span class="sem-dot youtube"></span><span>YouTube</span></a>
      <a class="btn-link" href="${tr.nicoId ? `https://www.nicovideo.jp/watch/${escHtml(tr.nicoId)}` : `https://www.nicovideo.jp/search/${qFull}`}" target="_blank" rel="noopener"><span class="sem-dot ink"></span><span>Niconico</span></a>
      <a class="btn-link" href="https://bandcamp.com/search?q=${qArt}" target="_blank" rel="noopener"><span class="sem-dot bandcamp"></span><span>Bandcamp</span></a>
    </div>
  `;

  // Clean artwork load without afterimage
  const img = $("dCover");
  if (tr.cover) {
    img.onload = () => img.classList.add("ready");
    img.src = tr.cover;
  }

  $("btnDetailPick").onclick = () => togglePick(tr.id);
  $("btnDigThis").onclick = () => {
    $("qInput").value = tr.artist;
    STATE.mode = "context";
    syncModePills();
    digFromDesk();
  };
  if ($("btnSetupAiInline")) $("btnSetupAiInline").onclick = () => openAiModal();
  if ($("btnBackToShelf")) {
    $("btnBackToShelf").onclick = () => {
      document.querySelector(".shelf-col, .shelf-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
  }
  if (scrollOnMobile && document.body.classList.contains("view-sp")) {
    requestAnimationFrame(() => {
      $("detailPanel").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // Wire booth audio player + waveform + Media Session + Embedded MV player
  STATE.embedOpen = false;
  AUDIO.el.loop = AUDIO.loopOn;
  AUDIO.el.src = tr.previewUrl || "";
  AUDIO.peakSec = 13;
  $("bSeekPeak").style.left = "43%";
  $("bSeekPeak").style.display = "block";
  buildBoothWaveform(tr);
  updateBoothMediaSession(tr);

  const renderBoothEmbed = (src) => {
    STATE.embedSrc = src;
    $("bEmbedTabs").querySelectorAll("[data-besrc]").forEach(btn => btn.classList.toggle("on", btn.dataset.besrc === src));
    const st = $("bEmbedStage");
    if (src === "yt" && tr.ytId) {
      st.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(tr.ytId)}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
      return;
    }
    if (src === "nico" && tr.nicoId) {
      st.innerHTML = `<iframe src="https://embed.nicovideo.jp/watch/${encodeURIComponent(tr.nicoId)}?oldScript=0&from=0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
      return;
    }
    if (src === "sp" && tr.spotifyUri) {
      const spId = String(tr.spotifyUri).split(":").pop();
      if (spId) {
        st.innerHTML = `<iframe src="https://open.spotify.com/embed/track/${encodeURIComponent(spId)}?utm_source=generator" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>`;
        return;
      }
    }
    if (src === "sc") {
      if (tr.scUrl) {
        st.innerHTML = `<iframe src="https://w.soundcloud.com/player/?url=${encodeURIComponent(tr.scUrl)}&color=%23b5412a&auto_play=true&visual=true" allow="autoplay"></iframe>`;
        return;
      }
      st.innerHTML = `<div class="booth-embed-fb">
        <div class="mono" style="color:#f5d78e">SOUNDCLOUD / BANDCAMP インディー試聴</div>
        <div style="display:flex;gap:6px;justify-content:center;flex-wrap:wrap">
          <a class="btn-link" style="background:var(--paper);color:var(--ink)" href="https://soundcloud.com/search?q=${qFull}" target="_blank" rel="noopener">SoundCloud検索 ↗</a>
          <a class="btn-link" style="background:var(--paper);color:var(--ink)" href="https://bandcamp.com/search?q=${qFull}" target="_blank" rel="noopener">Bandcamp検索 ↗</a>
        </div>
        <div style="display:flex;gap:5px;margin-top:4px">
          <input type="text" id="bBindUrl" placeholder="https://soundcloud.com/... を貼付" style="flex:1;padding:6px;font-size:11px">
          <button id="bBindBtn" class="btn-rust" type="button">再生</button>
        </div>
      </div>`;
      if ($("bBindBtn")) {
        $("bBindBtn").onclick = async () => {
          const p = parseExternalMediaUrl($("bBindUrl").value);
          if (!p || p.type !== "sc") { showToast("SoundCloud のURLを貼ってください"); return; }
          tr.scUrl = p.id;
          saveBoothState();
          if (STATE.db) await sharedPutMany(STATE.db, [tr]);
          renderBoothEmbed("sc");
        };
      }
      return;
    }
    st.innerHTML = `<div class="booth-embed-fb">
      <div class="mono" style="color:#f5d78e">直接動画IDが未登録です</div>
      <div>YouTube URL や ニコニコの sm番号 を貼るとこの場でフル尺埋込再生できます。</div>
      <div style="display:flex;gap:5px">
        <input type="text" id="bBindUrl" placeholder="YouTube URL または sm番号" style="flex:1;padding:6px;font-size:11px">
        <button id="bBindBtn" class="btn-rust" type="button">再生</button>
      </div>
    </div>`;
    if ($("bBindBtn")) {
      $("bBindBtn").onclick = async () => {
        const p = parseExternalMediaUrl($("bBindUrl").value);
        if (!p) { showToast("YouTube URL か sm番号 を入力してください"); return; }
        if (p.type === "yt") tr.ytId = p.id;
        if (p.type === "nico") tr.nicoId = p.id;
        if (p.type === "sc") tr.scUrl = p.id;
        saveBoothState();
        if (STATE.db) await sharedPutMany(STATE.db, [tr]);
        renderBoothEmbed(p.type);
      };
    }
  };

  $("bMvBtn").onclick = async () => {
    const wrap = $("bEmbedWrap");
    if (STATE.embedOpen) {
      STATE.embedOpen = false;
      wrap.classList.add("is-hidden");
      $("bEmbedStage").innerHTML = "";
      return;
    }
    AUDIO.el.pause();
    STATE.embedOpen = true;
    wrap.classList.remove("is-hidden");
    $("bEmbedStage").innerHTML = `<div class="booth-embed-fb">公式MV / ニコニコ動画ソースを検索中...</div>`;
    if (!tr.ytId && !tr.nicoId) {
      const hits = await fetchVocaDbSongs(`${tr.title} ${tr.artist}`, 4);
      const tN = normStr(tr.title);
      const hit = hits.find(s => normStr(s.defaultName || s.name).includes(tN)) || hits[0];
      if (hit && Array.isArray(hit.pvs)) {
        const yt = hit.pvs.find(p => !p.disabled && p.service === "Youtube");
        const nico = hit.pvs.find(p => !p.disabled && p.service === "NicoNicoDouga");
        if (yt?.pvId) tr.ytId = yt.pvId;
        if (nico?.pvId) tr.nicoId = nico.pvId;
      }
    }
    if (!STATE.embedOpen || STATE.selectedId !== id) return;
    renderBoothEmbed(tr.ytId ? "yt" : (tr.nicoId ? "nico" : (tr.spotifyUri ? "sp" : "yt")));
  };
  $("bEmbedClose").onclick = () => {
    STATE.embedOpen = false;
    $("bEmbedWrap").classList.add("is-hidden");
    $("bEmbedStage").innerHTML = "";
  };
  $("bEmbedTabs").querySelectorAll("[data-besrc]").forEach(btn => {
    btn.onclick = () => renderBoothEmbed(btn.dataset.besrc);
  });

  const playFrom = (sec) => {
    if (!tr.previewUrl) { showToast("この曲は試聴音源がありません"); return; }
    const dur = isFinite(AUDIO.el.duration) && AUDIO.el.duration > 0 ? AUDIO.el.duration : 30;
    try { AUDIO.el.currentTime = Math.max(0, Math.min(dur - 0.5, sec)); } catch (_) {}
    applyBoothVolume(tr, true);
    AUDIO.el.play().catch(() => {});
  };

  $("bPlayBtn").onclick = () => {
    if (!tr.previewUrl) { showToast("試聴音源がありません"); return; }
    if (AUDIO.el.paused) {
      if (AUDIO.autoHook && AUDIO.el.currentTime < 1) playFrom(AUDIO.peakSec);
      else { applyBoothVolume(tr, true); AUDIO.el.play().catch(() => {}); }
    } else {
      AUDIO.el.pause();
    }
  };

  $("bLoopBtn").onclick = () => {
    AUDIO.loopOn = !AUDIO.loopOn;
    AUDIO.el.loop = AUDIO.loopOn;
    $("bLoopBtn").classList.toggle("on", AUDIO.loopOn);
    showToast(AUDIO.loopOn ? "↻ ループ再生 ON" : "ループ再生 OFF", 1400);
  };

  $("detailPanel").querySelectorAll("[data-bjump]").forEach(btn => {
    btn.onclick = () => playFrom(Number(btn.dataset.bjump));
  });

  $("bAutoHook").onclick = () => {
    AUDIO.autoHook = !AUDIO.autoHook;
    $("bAutoHook").textContent = `自動サビ: ${AUDIO.autoHook ? "ON" : "OFF"}`;
    $("bAutoHook").classList.toggle("rust-on", AUDIO.autoHook);
  };

  $("bNormBtn").onclick = () => {
    const modes = ["auto", "night", "off"];
    AUDIO.normMode = modes[(modes.indexOf(AUDIO.normMode) + 1) % modes.length];
    applyBoothVolume(tr, false);
    $("bNormBtn").textContent = getBoothNormLabel(tr);
    $("bNormBtn").classList.toggle("on", AUDIO.normMode !== "off");
    const c = calcBoothComp(tr);
    showToast(AUDIO.normMode === "off" ? "音圧整え: OFF (原音 0dB)" : `推定 ${c.estLufs} LUFS → ${c.gainDb.toFixed(1)}dB 補正`, 1800);
  };

  // Drag seek
  const sw = $("bSeekWrap");
  let dragging = false;
  const doSeek = (cx) => {
    const r = sw.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (cx - r.left) / r.width));
    const dur = isFinite(AUDIO.el.duration) && AUDIO.el.duration > 0 ? AUDIO.el.duration : 30;
    try { AUDIO.el.currentTime = ratio * dur; } catch (_) {}
  };
  sw.addEventListener("pointerdown", (e) => { dragging = true; sw.setPointerCapture(e.pointerId); doSeek(e.clientX); });
  sw.addEventListener("pointermove", (e) => { if (dragging) doSeek(e.clientX); });
  sw.addEventListener("pointerup", () => { dragging = false; });

  // Fetch real external sources in parallel (Wikipedia + MusicBrainz + LRCLIB)
  const [wikiData, mbData, lrcData] = await Promise.all([
    fetchWikiDeep(tr.artist),
    fetchMusicBrainzInfo(tr.artist),
    fetchLrclibLyrics(tr)
  ]);

  if (STATE.selectedId !== id) return;

  // Render Wikipedia Deep info
  if (wikiData) {
    $("dWikiLang").textContent = `WIKI (${wikiData.lang.toUpperCase()})`;
    $("dWikiSummary").textContent = wikiData.summary;
    if (wikiData.styleSnippet) {
      $("dWikiStyle").textContent = `【音楽性・機材・評価の抜粋】 ${wikiData.styleSnippet}`;
      $("dWikiStyle").classList.remove("is-hidden");
    }
  } else {
    $("dWikiLang").textContent = "ARCHIVE LINKS";
    $("dWikiSummary").textContent = `${tr.artist} のWikipedia記事が見つかりませんでした。上の実在批評サイトリンクから直接レビューや機材情報を参照できます。`;
  }

  // Render MusicBrainz credits + official archive URLs
  $("dMbBody").textContent = mbData.text || "MusicBrainzに詳細クレジットの登録はありませんでした。";
  const tags = Array.from(new Set([...(mbData.tags || []), ...(tr.tags || [])])).slice(0, 8);
  $("dTags").innerHTML = tags.map(t => `<span class="tag-chip" data-tq="${escHtml(t)}">#${escHtml(t)}</span>`).join("");
  $("dTags").querySelectorAll("[data-tq]").forEach(c => {
    c.onclick = () => { $("qInput").value = c.dataset.tq; digFromDesk(); };
  });
  if (mbData.urls && mbData.urls.length) {
    const extraHtml = mbData.urls.map(u => `<a class="critic-pill" href="${escHtml(u.url)}" target="_blank" rel="noopener">★ ${escHtml(u.label)} ↗</a>`).join("");
    $("dCriticLinks").insertAdjacentHTML("afterbegin", extraHtml);
  }

  // Render LRCLIB lyrics / instrumental badge
  if (lrcData) {
    if (lrcData.instrumental) {
      $("dLrcStatus").textContent = "INSTRUMENTAL";
      $("dLrcArea").innerHTML = `<strong style="color:var(--indigo)">[INSTRUMENTAL]</strong> インストゥルメンタル楽曲として判定されました。`;
    } else {
      const txt = lrcData.plain || lrcData.synced.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, "").trim();
      $("dLrcStatus").textContent = lrcData.synced ? "SYNCED LYRICS" : "LYRICS";
      $("dLrcArea").innerHTML = `<details><summary class="mono" style="cursor:pointer;font-size:10.5px;color:var(--indigo);font-weight:600">歌詞を展開して読む（${txt.length}文字）</summary><div class="booth-lyrics-box">${escHtml(txt)}</div></details>`;
    }
  } else {
    $("dLrcStatus").textContent = "NO LYRICS";
    $("dLrcArea").textContent = "LRCLIBに歌詞登録がありませんでした（インスト曲・インディー未登録曲の可能性）。";
  }

  // Fetch ListenBrainz similar artists (non-blocking)
  fetchListenBrainzSimilar(tr.artist, mbData?.mbid || "").then(sims => {
    if (STATE.selectedId !== id || !sims.length) return;
    $("dLbWrap").classList.remove("is-hidden");
    $("dLbTags").innerHTML = sims.slice(0, 8).map(nm =>
      `<span class="tag-chip" style="border-color:var(--indigo);color:var(--indigo)" data-lbdig="${escHtml(nm)}">↗ ${escHtml(nm)}</span>`
    ).join("");
    $("dLbTags").querySelectorAll("[data-lbdig]").forEach(el => {
      el.onclick = () => { $("qInput").value = el.dataset.lbdig; STATE.mode = "context"; syncModePills(); digFromDesk(); };
    });
  });

  // Wire AI style switcher + run/regenerate button + auto-run if enabled
  const getAiCacheKey = () => STATE.ai.style === "pop" ? tr.id : `${tr.id}::${STATE.ai.style}`;
  const runAiNow = async (force = false) => {
    if (!STATE.ai.apiKey) { openAiModal(); return; }
    const stLbl = STATE.ai.style === "gear" ? "機材・音響マニア" : (STATE.ai.style === "quick" ? "3行クイック" : "バイヤーPOP");
    if ($("dAiBody")) $("dAiBody").innerHTML = `<div class="ai-tip-text">✦ Gemini (${escHtml(STATE.ai.model)}) で「${stLbl}」を生成中...</div>`;
    const aiRes = await generateGeminiLiner(tr, wikiData, mbData, lrcData, force);
    if (STATE.selectedId === id) renderAiResultIntoBox(aiRes);
  };
  $("aiStyleBar").querySelectorAll("[data-aist]").forEach(btn => {
    btn.onclick = () => {
      STATE.ai.style = btn.dataset.aist;
      try { localStorage.setItem("booth_gemini_style", STATE.ai.style); } catch (_) {}
      $("aiStyleBar").querySelectorAll("[data-aist]").forEach(x => x.classList.toggle("active", x === btn));
      if (!STATE.ai.apiKey) { openAiModal(); return; }
      const ck = getAiCacheKey();
      if (STATE.ai.cache[ck]) renderAiResultIntoBox(STATE.ai.cache[ck]);
      else runAiNow(false);
    };
  });
  if ($("btnRunAi")) $("btnRunAi").onclick = () => runAiNow(true);
  if (STATE.ai.apiKey) {
    const ck = getAiCacheKey();
    if (STATE.ai.cache[ck]) renderAiResultIntoBox(STATE.ai.cache[ck]);
    else if (STATE.ai.auto) runAiNow(false);
    else $("dAiBody").innerHTML = `<button id="btnManualAi" class="btn-indigo" type="button">✦ この曲のAIライナー＆Tipsを生成する</button>`;
    if ($("btnManualAi")) $("btnManualAi").onclick = () => runAiNow(false);
  }

  // Non-blocking: Reddit real threads + Albums
  fetchRedditMusicThreads(tr.artist, tr.title).then(threads => {
    if (STATE.selectedId !== id || !threads.length) return;
    $("dRedditWrap").classList.remove("is-hidden");
    $("dRedditList").innerHTML = threads.map(th => `
      <a class="thread-item" href="${escHtml(th.url)}" target="_blank" rel="noopener">
        <div>${escHtml(th.title)}</div>
        <div class="thread-meta">${escHtml(th.sub)} // ▲${th.score} // 💬${th.comments}</div>
      </a>
    `).join("");
  });

  fetchArtistAlbums(tr.artist).then(albs => {
    if (STATE.selectedId !== id) return;
    $("dAlbums").innerHTML = albs.length ? albs.map(a => `
      <div class="alb-item" data-aq="${escHtml(`${a.artistName} ${a.collectionName}`)}">
        <img src="${escHtml(a.artworkUrl100 || "")}" alt="">
        <div class="alb-title">${escHtml(a.collectionName)}</div>
        <div class="alb-yr">${escHtml((a.releaseDate || "").slice(0, 4))}</div>
      </div>
    `).join("") : `<span class="mono" style="font-size:10px;color:var(--ink-faint)">関連盤なし</span>`;
    $("dAlbums").querySelectorAll("[data-aq]").forEach(el => {
      el.onclick = () => { $("qInput").value = el.dataset.aq; STATE.mode = "artist"; syncModePills(); digFromDesk(); };
    });
  });
}

AUDIO.el.addEventListener("timeupdate", () => {
  const f = $("bSeekFill"), tt = $("bTimeTxt");
  if (!f || !tt) return;
  const dur = AUDIO.el.duration || 30;
  const ratio = Math.min(1, AUDIO.el.currentTime / dur);
  f.style.width = `${ratio * 100}%`;
  const bars = $("detailPanel")?.querySelectorAll(".bwf-bar");
  if (bars && bars.length) {
    const lit = Math.floor(ratio * bars.length);
    for (let i = 0; i < bars.length; i++) bars[i].classList.toggle("played", i <= lit && ratio > 0.005);
  }
  tt.textContent = `${formatTime(AUDIO.el.currentTime)}/${formatTime(dur)}`;
});
AUDIO.el.addEventListener("play", () => { const b = $("bPlayBtn"); if (b) b.textContent = "❚❚ 停止"; });
AUDIO.el.addEventListener("pause", () => { const b = $("bPlayBtn"); if (b) b.textContent = "▶ 試聴"; });

/* =========================================================================
   6. CONTEXT DIGGING
   ========================================================================= */


async function searchItunes(term, limit = 20, artistOnly = false) {
  try {
    const attr = artistOnly ? "&attribute=artistTerm" : "";
    const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song${attr}&country=JP&limit=${limit}`);
    if (!r.ok) return [];
    const d = await r.json();
    let results = d.results || [];
    if (artistOnly) {
      const tN = normStr(term);
      const exactish = results.filter(x => {
        const aN = normStr(x.artistName);
        return aN === tN || aN.includes(tN) || tN.includes(aN);
      });
      if (exactish.length) results = exactish;
    }
    return results;
  } catch (_) { return []; }
}

function makeBoothTrack(raw, route) {
  const title = raw.title || raw.trackName || "";
  const artist = raw.artist || raw.artistName || "";
  if (!title || !artist) return null;
  const base = {
    id: raw.id || `${normStr(artist)}::${normStr(title)}`,
    title,
    artist,
    album: raw.album || raw.collectionName || "",
    cover: (raw.cover || raw.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
    previewUrl: raw.previewUrl || raw.preview || "",
    rawGenre: raw.rawGenre || raw.primaryGenreName || raw.genre || "",
    year: raw.year || (raw.releaseDate ? String(raw.releaseDate).slice(0, 4) : ""),
    durationSec: raw.durationSec || (raw.trackTimeMillis ? Math.round(raw.trackTimeMillis / 1000) : 0),
    route: raw.route || route || "LINER BOOTH",
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    ytId: raw.ytId || "",
    nicoId: raw.nicoId || "",
    spotifyUri: raw.spotifyUri || "",
    scUrl: raw.scUrl || ""
  };
  const cls = classifyBoothTrack(base);
  return { ...base, ...cls, genre: cls.subgenre };
}

async function digFromDesk() {
  const kw = $("qInput").value.trim();
  const limit = Number($("qCount").value) || 45;
  if (!kw && STATE.mode !== "indie") {
    showToast("キーワードを入力してください");
    return;
  }

  $("btnDig").disabled = true;
  $("statusTxt").textContent = `DIGGING // 「${kw || "良質インディー厳選"}」の文脈を探索中...`;

  try {
    if (STATE.mode === "vocacolle") {
      const vq = kw || "ボカコレ2025冬";
      $("statusTxt").textContent = `DIGGING // VocaDB・ボカコレ「${vq}」から取得中...`;
      const songs = await fetchVocaDbSongs(vq, limit);
      const out = [];
      const seen = new Set();
      for (let i = 0; i < songs.length && out.length < limit; i++) {
        const tr = vocadbSongToTrack(songs[i], `ボカコレ/VocaDB: ${vq}`);
        if (!tr || seen.has(tr.id)) continue;
        if (i < 10) {
          const it = await searchItunes(`${tr.artist.split(",")[0]} ${tr.title}`, 3);
          const hit = it.find(x => x.previewUrl);
          if (hit) {
            tr.previewUrl = hit.previewUrl;
            if (hit.artworkUrl100) tr.cover = hit.artworkUrl100.replace("100x100bb", "600x600bb");
          }
        }
        seen.add(tr.id);
        out.push(tr);
      }
      if (out.length) {
        STATE.shelf = out;
        saveBoothState();
        renderShelf();
        selectTrack(out[0].id);
        $("statusTxt").textContent = `DONE // ボカコレ/VocaDB「${vq}」から ${out.length}枚（MV/ニコニコ付）を並べました。`;
      } else {
        $("statusTxt").textContent = `NOT FOUND // 見つかりませんでした。別のワードをお試しください。`;
      }
      return;
    }

    let queries = [];
    if (STATE.mode === "indie") {
      const seeds = kw ? [kw] : [...QUALITY_INDIE_SEEDS].sort(() => Math.random() - 0.5).slice(0, 7);
      queries = seeds.map(s => ({ q: s, artistOnly: true, r: `良質インディー厳選: ${s}` }));
    } else if (STATE.mode === "artist") {
      queries.push({ q: kw, artistOnly: true, r: `アーティスト深掘り: ${kw}` });
    } else if (STATE.mode === "ost") {
      queries.push({ q: `${kw} soundtrack`, r: `劇伴掘り: ${kw}` });
      queries.push({ q: kw, r: `作品文脈: ${kw}` });
      const links = await extractWikiRelatedArtists(kw);
      for (const l of links.slice(0, 6)) queries.push({ q: l, r: `作品周辺(${kw}) → ${l}` });
    } else {
      queries.push({ q: kw, r: `検索起点: ${kw}` });
      const kwL = normStr(kw);
      for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
        if (cfg.artists.some(a => kwL.includes(a) || a === kwL) || cfg.kw.some(k => kwL.includes(k))) {
          const peers = cfg.artists.filter(a => a !== kwL).sort(() => Math.random() - 0.5).slice(0, 4);
          for (const p of peers) queries.push({ q: p, r: `文脈連鎖(${sub.split(" / ")[0]}) → ${p}` });
          break;
        }
      }
      const [lbSim, links] = await Promise.all([
        fetchListenBrainzSimilar(kw),
        extractWikiRelatedArtists(kw)
      ]);
      for (const s of lbSim.slice(0, 5)) queries.push({ q: s, artistOnly: true, r: `ListenBrainz類似(${kw}) → ${s}` });
      for (const l of links.slice(0, 5)) queries.push({ q: l, r: `芋づる(${kw}) → ${l}` });
    }

    const seen = new Set();
    const seenBase = new Set();
    const out = [];
    const perCap = Math.max(6, Math.ceil(limit / Math.max(2, queries.length)) + 2);

    for (const item of queries) {
      if (out.length >= limit) break;
      const rows = await searchItunes(item.q, 24, !!item.artistOnly);
      let cnt = 0;
      for (const rs of rows) {
        if (out.length >= limit || cnt >= perCap) break;
        const tr = makeBoothTrack(rs, item.r);
        if (!tr || !tr.previewUrl || seen.has(tr.id)) continue;
        if (LOW_QUALITY_RE.test(`${tr.title} ${tr.artist} ${tr.album}`)) continue;
        const bk = baseTitleKey(tr.artist, tr.title);
        if (seenBase.has(bk)) continue; // Avoid 4x remix/live variants of the same track
        seen.add(tr.id);
        seenBase.add(bk);
        out.push(tr);
        cnt++;
      }
    }

    if (out.length) {
      STATE.shelf = out;
      saveBoothState();
      renderShelf();
      selectTrack(out[0].id);
      $("statusTxt").textContent = `DONE // 「${kw || "良質インディー"}」から ${out.length}枚を棚に並べました。`;
    } else {
      $("statusTxt").textContent = `NOT FOUND // 該当曲が見つかりませんでした。別のワードをお試しください。`;
    }
  } finally {
    $("btnDig").disabled = false;
  }
}

/* =========================================================================
   7. SPOTIFY PKCE (CLEAN AUTH + RECOMMEND + PLAYLIST CREATE)
   ========================================================================= */


function loadSp() {
  STATE.sp.clientId = localStorage.getItem("booth_sp_cid") || localStorage.getItem("dig_sp_client_id") || "";
  STATE.sp.accessToken = localStorage.getItem("booth_sp_tok") || "";
  STATE.sp.refreshToken = localStorage.getItem("booth_sp_ref") || "";
  STATE.sp.expiresAt = Number(localStorage.getItem("booth_sp_exp") || 0);
  updateSpUI();
}
function saveSp() {
  localStorage.setItem("booth_sp_cid", STATE.sp.clientId);
  localStorage.setItem("booth_sp_tok", STATE.sp.accessToken);
  localStorage.setItem("booth_sp_ref", STATE.sp.refreshToken);
  localStorage.setItem("booth_sp_exp", String(STATE.sp.expiresAt));
  updateSpUI();
}
function updateSpUI() {
  const on = !!(STATE.sp.accessToken && Date.now() < STATE.sp.expiresAt);
  $("btnOpenSp").innerHTML = `<span class="sem-dot spotify"></span><span>${on ? "Spotify: ON" : "Spotify"}</span>`;
  $("btnOpenSp").classList.toggle("is-on", !!on);
  $("spStatusTxt").textContent = on ? "接続済み（プレイリスト読込・作成・お気に入り推薦が可能）" : "未接続";
}


async function startSpAuth() {
  const cid = $("spClientId").value.trim();
  if (!cid) { showToast("Client ID を入力してください"); return; }
  STATE.sp.clientId = cid; saveSp();
  const ver = randomVerifier(64);
  localStorage.setItem("booth_sp_ver", ver);
  const ch = await sha256Base64Url(ver);
  const p = new URLSearchParams({
    client_id: cid, response_type: "code", redirect_uri: getRedirectUri(),
    code_challenge_method: "S256", code_challenge: ch, scope: SP_SCOPES
  });
  launchSpotifyAuthUrl(`https://accounts.spotify.com/authorize?${p.toString()}`);
}

async function handleSpCallback() {
  const code = new URLSearchParams(window.location.search).get("code");
  if (!code) return;
  const ver = localStorage.getItem("booth_sp_ver");
  if (!ver || !STATE.sp.clientId) return;
  try {
    const r = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: STATE.sp.clientId, grant_type: "authorization_code",
        code, redirect_uri: getRedirectUri(), code_verifier: ver
      })
    });
    const d = await r.json();
    if (d.access_token) {
      STATE.sp.accessToken = d.access_token;
      STATE.sp.refreshToken = d.refresh_token || "";
      STATE.sp.expiresAt = Date.now() + (d.expires_in || 3600) * 1000 - 30000;
      saveSp();
      if (!explicitCode && window.history && window.history.replaceState) { try { window.history.replaceState({}, document.title, window.location.pathname); } catch {} }
      showToast("Spotifyと接続しました！");
    }
  } catch (_) { showToast("Spotify認証エラー"); }
}

async function ensureToken() {
  if (!STATE.sp.accessToken) return null;
  if (Date.now() < STATE.sp.expiresAt) return STATE.sp.accessToken;
  if (!STATE.sp.refreshToken || !STATE.sp.clientId) return null;
  try {
    const r = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: STATE.sp.clientId, grant_type: "refresh_token", refresh_token: STATE.sp.refreshToken
      })
    });
    const d = await r.json();
    if (d.access_token) {
      STATE.sp.accessToken = d.access_token;
      if (d.refresh_token) STATE.sp.refreshToken = d.refresh_token;
      STATE.sp.expiresAt = Date.now() + (d.expires_in || 3600) * 1000 - 30000;
      saveSp();
      return d.access_token;
    }
  } catch (_) {}
  return null;
}

// Helper: Extract tracks from a Spotify playlist supporting 2026 /items AND legacy /tracks schemas

async function fetchSpPlaylists() {
  const tok = await ensureToken();
  if (!tok) { showToast("先に右上のSPボタンから接続してください"); return; }
  $("spPlaylistArea").innerHTML = `<div class="mono" style="font-size:10.5px">取得中...</div>`;
  const r = await fetch("https://api.spotify.com/v1/me/playlists?limit=30", { headers: { Authorization: `Bearer ${tok}` } });
  if (!r.ok) {
    $("spPlaylistArea").innerHTML = `<div class="mono" style="color:var(--rust)">取得失敗 (HTTP ${r.status})。右上の「SP」から一度 DISCONNECT して再接続してください。</div>`;
    return;
  }
  const d = await r.json();
  const list = d.items || [];
  if (!list.length) {
    $("spPlaylistArea").innerHTML = `<div class="mono" style="font-size:10.5px;color:var(--ink-soft)">プレイリストが見つかりませんでした。「お気に入り / Topから推薦」をお試しください。</div>`;
    return;
  }
  $("spPlaylistArea").innerHTML = list.map(pl => {
    // Support both 2026 pl.items.total and legacy pl.tracks.total!
    const total = pl.items?.total ?? pl.tracks?.total ?? 0;
    return `
    <div class="sp-pl-item">
      <div style="min-width:0;flex:1">
        <div style="font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escHtml(pl.name)}</div>
        <div class="mono" style="font-size:9.5px;color:var(--ink-faint)">${total} tracks</div>
      </div>
      <div style="display:flex;gap:4px;flex-shrink:0">
        <button data-openpl="${escHtml(pl.id)}" data-plname="${escHtml(pl.name)}" type="button">棚へ展開</button>
        <button class="btn-rust" data-recpl="${escHtml(pl.id)}" data-plname="${escHtml(pl.name)}" type="button">次の一手</button>
      </div>
    </div>`;
  }).join("");
  $("spPlaylistArea").querySelectorAll("[data-recpl]").forEach(btn => {
    btn.onclick = () => recommendFromPlaylist(btn.dataset.recpl, btn.dataset.plname);
  });
  $("spPlaylistArea").querySelectorAll("[data-openpl]").forEach(btn => {
    btn.onclick = () => openSpotifyPlaylistDirectly(btn.dataset.openpl, btn.dataset.plname);
  });
}

async function buildRecommendationsFromSeedArtists(artists, existingTitles, sourceLabel) {
  const out = [];
  const seen = new Set();
  const seenBase = new Set();

  // Shuffle & pick up to 6 distinct artists from the playlist/library
  const seedArtists = [...artists].sort(() => Math.random() - 0.5).slice(0, 6);
  for (const a of seedArtists) {
    $("statusTxt").textContent = `ANALYZING // 「${a}」の文脈から次の一手を探索中...`;
    const targets = [{ q: a, artistOnly: true, r: `${sourceLabel}(${a})` }];

    // Pull curated peers in same subgenre if known
    const aL = normStr(a);
    for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
      if (cfg.artists.some(x => x === aL || aL.includes(x))) {
        const peers = cfg.artists.filter(x => x !== aL).sort(() => Math.random() - 0.5).slice(0, 2);
        for (const p of peers) targets.push({ q: p, artistOnly: true, r: `${sourceLabel}(${a}) → ${p}` });
        break;
      }
    }
    const links = await extractWikiRelatedArtists(a);
    for (const l of links.slice(0, 2)) targets.push({ q: l, artistOnly: false, r: `${sourceLabel}(${a}) → ${l}` });

    for (const t of targets) {
      if (out.length >= 45) break;
      const songs = await searchItunes(t.q, 14, t.artistOnly);
      let addedHere = 0;
      for (const s of songs) {
        if (out.length >= 45 || addedHere >= 4) break;
        if (existingTitles.has(normStr(s.trackName))) continue;
        const tr = makeBoothTrack(s, t.r);
        if (!tr || !tr.previewUrl || seen.has(tr.id) || LOW_QUALITY_RE.test(`${tr.title} ${tr.artist} ${tr.album}`)) continue;
        const bk = baseTitleKey(tr.artist, tr.title);
        if (seenBase.has(bk)) continue;
        seen.add(tr.id);
        seenBase.add(bk);
        out.push(tr);
        addedHere++;
      }
    }
    if (out.length >= 45) break;
  }
  return out;
}

async function openSpotifyPlaylistDirectly(plId, plName = "Spotify") {
  const tok = await ensureToken();
  if (!tok) { showToast("先に右上のSPボタンから接続してください"); return; }
  $("statusTxt").textContent = `LOADING // 「${plName}」の曲をそのまま棚へ展開中...`;
  const res = await fetchPlaylistTracksRobust(tok, plId);
  if (!res.ok || !res.tracks.length) {
    showToast("プレイリストの曲を読み込めませんでした");
    $("statusTxt").textContent = `ERROR // 「${plName}」を読み込めませんでした。`;
    return;
  }
  const out = [];
  const list = res.tracks.slice(0, 45);
  for (let i = 0; i < list.length; i++) {
    const st = list[i];
    const artist = st.artists[0]?.name || "";
    const title = st.name || "";
    if (!artist || !title) continue;
    let previewUrl = st.preview_url || "";
    if (!previewUrl && i < 15) {
      const it = await searchItunes(`${artist} ${title}`, 2);
      const hit = it.find(x => x.previewUrl);
      if (hit) previewUrl = hit.previewUrl;
    }
    const tr = makeBoothTrack({
      title, artist,
      album: st.album?.name || "",
      cover: st.album?.images?.[0]?.url || "",
      previewUrl,
      year: (st.album?.release_date || "").slice(0, 4),
      durationSec: st.duration_ms ? Math.round(st.duration_ms / 1000) : 0,
      spotifyUri: st.uri || "",
      route: `Spotify棚展開: ${plName}`
    }, `Spotify棚展開: ${plName}`);
    if (tr) out.push(tr);
  }
  if (out.length) {
    STATE.shelf = out;
    saveBoothState();
    renderShelf();
    selectTrack(out[0].id);
    $("statusTxt").textContent = `DONE // 「${plName}」から ${out.length}枚を棚へ展開しました（DIGSTATIONへ送ることも可能）。`;
  }
}

async function recommendFromPlaylist(plId, plName = "Spotify") {
  const tok = await ensureToken();
  if (!tok) { showToast("先に右上のSPボタンから接続してください"); return; }
  $("statusTxt").textContent = `ANALYZING // 「${plName}」の中身を読み込み中...`;
  const res = await fetchPlaylistTracksRobust(tok, plId);

  if (!res.ok) {
    const msg = res.status === 401 || res.status === 403
      ? `Spotify権限エラー (HTTP ${res.status})。右上のSPから一度切断して再接続してください`
      : `プレイリスト読込失敗 (HTTP ${res.status}${res.msg ? ": " + res.msg : ""})`;
    $("statusTxt").textContent = `ERROR // ${msg}`;
    showToast(msg, 4000);
    return;
  }

  if (!res.tracks.length) {
    $("statusTxt").textContent = `EMPTY // 「${plName}」には曲が0件でした。別のプレイリストか「お気に入り / Topから推薦」をお試しください。`;
    showToast("このプレイリストは0曲でした", 3000);
    return;
  }

  const existingTitles = new Set(res.tracks.map(t => normStr(t.name)));
  const artists = Array.from(new Set(res.tracks.map(t => t.artists?.[0]?.name).filter(Boolean)));
  const out = await buildRecommendationsFromSeedArtists(artists, existingTitles, `Spotify推薦:${plName}`);

  if (out.length) {
    STATE.shelf = out; saveBoothState(); renderShelf(); selectTrack(out[0].id);
    $("statusTxt").textContent = `DONE // 「${plName}」(${res.tracks.length}曲解析) から未収録の ${out.length}枚を推薦しました。`;
  } else {
    $("statusTxt").textContent = "NOT FOUND // 推薦候補が見つかりませんでした。";
    showToast("推薦曲が見つかりませんでした");
  }
}

async function recommendFromLikedOrTop() {
  const tok = await ensureToken();
  if (!tok) { showToast("先に右上のSPボタンから接続してください"); return; }
  $("statusTxt").textContent = "ANALYZING // お気に入り曲とTopアーティストを読み込み中...";

  const artists = [];
  const existingTitles = new Set();
  let authErr = false;

  try {
    const topRes = await fetch("https://api.spotify.com/v1/me/top/artists?limit=15&time_range=short_term", {
      headers: { Authorization: `Bearer ${tok}` }
    });
    if (topRes.status === 401 || topRes.status === 403) authErr = true;
    else if (topRes.ok) {
      const td = await topRes.json();
      for (const a of (td.items || [])) if (a?.name) artists.push(a.name);
    }
  } catch (_) {}

  try {
    const libRes = await fetch("https://api.spotify.com/v1/me/tracks?limit=30", {
      headers: { Authorization: `Bearer ${tok}` }
    });
    if (libRes.status === 401 || libRes.status === 403) authErr = true;
    else if (libRes.ok) {
      const ld = await libRes.json();
      for (const x of (ld.items || [])) {
        const t = x?.item || x?.track;
        if (t?.name) existingTitles.add(normStr(t.name));
        if (t?.artists?.[0]?.name) artists.push(t.artists[0].name);
      }
    }
  } catch (_) {}

  const uniqueArtists = Array.from(new Set(artists));
  if (!uniqueArtists.length) {
    const msg = authErr
      ? "権限追加のため、右上の「SP」から一度 DISCONNECT → CONNECT SPOTIFY で再接続してください"
      : "お気に入り曲・Topアーティストが取得できませんでした";
    $("statusTxt").textContent = `INFO // ${msg}`;
    showToast(msg, 4200);
    return;
  }

  const out = await buildRecommendationsFromSeedArtists(uniqueArtists, existingTitles, "Spotifyお気に入り推薦");
  if (out.length) {
    STATE.shelf = out; saveBoothState(); renderShelf(); selectTrack(out[0].id);
    $("statusTxt").textContent = `DONE // お気に入り/Topアーティストから未収録の ${out.length}枚を推薦しました。`;
  } else {
    showToast("推薦曲が見つかりませんでした");
  }
}

async function createSpPlaylistFromPicks() {
  const tok = await ensureToken();
  if (!tok) { showToast("先に右上のSPボタンから接続してください"); return; }
  const picked = STATE.shelf.filter(t => STATE.pickedIds.has(t.id));
  if (!picked.length) { showToast("まず曲をPICKしてください"); return; }
  showToast(`Spotifyに${picked.length}曲のプレイリストを作成中...`, 3500);
  try {
    const body = JSON.stringify({ name: `LINER BOOTH (${new Date().toISOString().slice(0,10)})`, public: false });
    let plRes = await fetch("https://api.spotify.com/v1/me/playlists", {
      method: "POST",
      headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
      body
    });
    if (!plRes.ok) {
      const me = await (await fetch("https://api.spotify.com/v1/me", { headers: { Authorization: `Bearer ${tok}` } })).json();
      plRes = await fetch(`https://api.spotify.com/v1/users/${me.id}/playlists`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
        body
      });
    }
    if (!plRes.ok) { showToast(`プレイリスト作成失敗 (HTTP ${plRes.status})`); return; }
    const pl = await plRes.json();
    const uris = [];
    for (const tr of picked.slice(0, 50)) {
      const sr = await fetch(`https://api.spotify.com/v1/search?q=${encodeURIComponent(`${tr.artist} ${tr.title}`)}&type=track&limit=1`, { headers: { Authorization: `Bearer ${tok}` } });
      const sd = sr.ok ? await sr.json() : {};
      const u = sd?.tracks?.items?.[0]?.uri;
      if (u) uris.push(u);
    }
    if (uris.length) {
      let addRes = await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/items`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
        body: JSON.stringify({ uris })
      });
      if (!addRes.ok) {
        addRes = await fetch(`https://api.spotify.com/v1/playlists/${pl.id}/tracks`, {
          method: "POST",
          headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
          body: JSON.stringify({ uris })
        });
      }
      if (!addRes.ok) { showToast(`曲追加に失敗 (HTTP ${addRes.status})`); return; }
    }
    showToast(`作成完了: ${pl.name} (${uris.length}曲)`);
  } catch (_) {
    showToast("Spotifyプレイリスト作成に失敗しました");
  }
}

/* =========================================================================
   8. ZINE, DIGSTATION BRIDGE, AI MODAL, JSON I/O & EVENTS
   ========================================================================= */

function renderZine() {
  const cards = [...ZINE_CARDS].sort(() => Math.random() - 0.5).slice(0, 4);
  $("zineGrid").innerHTML = cards.map(c => `
    <div style="border:1px solid var(--rule-dark);background:var(--paper);padding:11px;display:flex;flex-direction:column;justify-content:space-between;gap:8px">
      <div>
        <div class="mono" style="font-size:9px;color:var(--sage);font-weight:600;margin-bottom:3px">${escHtml(c.kicker)}</div>
        <div class="serif" style="font-size:14px;font-weight:700;margin-bottom:5px">${escHtml(c.title)}</div>
        <div style="font-size:12px;line-height:1.7;color:var(--ink-soft)">${escHtml(c.body)}</div>
      </div>
      <button class="btn-rust" data-zq="${escHtml(c.query)}" type="button">「${escHtml(c.query)}」から棚を掘る →</button>
    </div>
  `).join("");
  $("zineGrid").querySelectorAll("[data-zq]").forEach(btn => {
    btn.onclick = () => {
      switchTab("keyword");
      $("qInput").value = btn.dataset.zq;
      digFromDesk();
    };
  });
}

function openAiModal() {
  if ($("aiApiKey")) $("aiApiKey").disabled = false;
  $("aiApiKey").value = STATE.ai.apiKey;
  $("aiModel").value = STATE.ai.model;
  $("chkAiAuto").checked = STATE.ai.auto;
  $("aiModal").classList.add("open");
}

function switchTab(tab) {
  $("deskTabs").querySelectorAll(".desk-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  $("tabKeyword").classList.toggle("is-hidden", tab !== "keyword");
  $("tabSpotify").classList.toggle("is-hidden", tab !== "spotify");
  $("tabZine").classList.toggle("is-hidden", tab !== "zine");
  $("tabDigdb").classList.toggle("is-hidden", tab !== "digdb");
  if (tab === "digdb") refreshDigDbStats();
}

function syncModePills() {
  $("modePills").querySelectorAll(".pill").forEach(p => p.classList.toggle("active", p.dataset.mode === STATE.mode));
  $("bVocaPresets").classList.toggle("is-hidden", STATE.mode !== "vocacolle");
}

async function refreshDigDbStats() {
  if (!STATE.db) STATE.db = await openSharedDB();
  const rows = await sharedGetAll(STATE.db);
  STATE.digTracks = rows;
  const active = rows.filter(t => !t.dropped);
  const kept = active.filter(t => t.kept);
  $("digDbStatTxt").textContent = `全${active.length}曲 / ★KEPT ${kept.length}曲`;
  return active;
}

async function loadDigDbIntoShelf(filterMode = "kept") {
  const active = await refreshDigDbStats();
  if (!active.length) { showToast("DIGSTATIONの棚にまだ曲がありません"); return; }
  let list = [];
  if (filterMode === "kept") {
    list = active.filter(t => t.kept).sort((a,b) => (b.keptAt || 0) - (a.keptAt || 0));
  } else if (filterMode === "recent") {
    list = active.filter(t => t.lastPlayedAt > 0).sort((a,b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0)).slice(0, 80);
  } else {
    const q = normStr($("digDbSearch").value);
    list = active.filter(t => !q || normStr(`${t.title} ${t.artist} ${t.subgenre} ${t.album}`).includes(q)).slice(0, 120);
  }
  if (!list.length) { showToast("該当する曲がありませんでした"); return; }
  STATE.shelf = list.map(r => makeBoothTrack(r, r.route || "DIGSTATION共有DB")).filter(Boolean);
  renderShelf();
  selectTrack(STATE.shelf[0].id);
  $("statusTxt").textContent = `SHARED DB // DIGSTATIONから ${STATE.shelf.length}枚を直接読み込みました。`;
}

async function pushToDigstation() {
  const picked = STATE.shelf.filter(t => STATE.pickedIds.has(t.id));
  const payload = picked.length ? picked : STATE.shelf;
  if (!payload.length) { showToast("送る曲がありません"); return; }

  // Write directly to shared IndexedDB (digstation_v2_db) so there is zero 180-track limit!
  if (!STATE.db) STATE.db = await openSharedDB();
  if (STATE.db) {
    const existing = await sharedGetAll(STATE.db);
    const exMap = new Map(existing.map(x => [x.id, x]));
    const toWrite = [];
    for (const t of payload) {
      const canonId = `${normStr(t.artist)}::${normStr(t.title)}`.replace(/\s+/g, " ");
      const old = exMap.get(canonId);
      if (old) {
        // Merge new video IDs without overwriting existing kept/dropped/playedCount!
        if ((t.ytId && !old.ytId) || (t.nicoId && !old.nicoId)) {
          toWrite.push({ ...old, ytId: old.ytId || t.ytId || "", nicoId: old.nicoId || t.nicoId || "" });
        }
      } else {
        toWrite.push({
          ...t,
          id: canonId,
          kept: false, keptAt: 0, dropped: false, playedCount: 0, lastPlayedAt: 0, addedAt: Date.now()
        });
      }
    }
    if (toWrite.length) await sharedPutMany(STATE.db, toWrite);
    showToast(`${payload.length}曲をDIGSTATION共有DBへ直接送りました！（新規+${toWrite.length}）`);
    setTimeout(() => { window.location.href = "./index.html"; }, 650);
    return;
  }

  localStorage.setItem("digstation_booth_inbox", JSON.stringify(payload));
  showToast(`${payload.length}曲をDIGSTATIONへ送りました！移動します...`);
  setTimeout(() => { window.location.href = "./index.html"; }, 650);
}


function loadJsonPayload(text) {
  try {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : (parsed.tracks || parsed.shelf || parsed.items || []);
    const out = arr.map(r => makeBoothTrack(r, "JSON読込")).filter(Boolean);
    if (!out.length) { showToast("有効な曲データがありません"); return; }
    STATE.shelf = out;
    saveBoothState();
    renderShelf();
    selectTrack(out[0].id);
    $("importModal").classList.remove("open");
    showToast(`${out.length}枚を棚に並べました`);
  } catch (_) { showToast("JSONの解析に失敗しました"); }
}

function applyViewMode(mode, persist = true) {
  const m = mode === "sp" ? "sp" : "pc";
  document.body.classList.toggle("view-pc", m === "pc");
  document.body.classList.toggle("view-sp", m === "sp");
  $("btnViewPc").classList.toggle("active", m === "pc");
  $("btnViewSp").classList.toggle("active", m === "sp");
  if (persist) {
    try { localStorage.setItem("booth_view_mode", m); } catch (_) {}
  }
}

function initViewMode() {
  const saved = localStorage.getItem("booth_view_mode");
  if (saved === "pc" || saved === "sp") applyViewMode(saved, false);
  else applyViewMode(window.innerWidth <= 860 ? "sp" : "pc", false);
}

function setupBoothDragAndDrop() {
  const ov = $("boothGlobalDrop");
  const zone = $("boothDropZone");
  let depth = 0;
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");

  const handleFiles = async (fileList) => {
    const f = Array.from(fileList || []).find(x => x && (/\.json$/i.test(x.name) || x.type === "application/json" || x.type === "text/plain"));
    if (!f) { showToast("JSONファイル（.json）をドロップしてください"); return; }
    try {
      const txt = await f.text();
      loadJsonPayload(txt);
    } catch (_) { showToast("ファイルの読み込みに失敗しました"); }
  };

  window.addEventListener("dragenter", (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; ov.classList.add("active"); });
  window.addEventListener("dragover", (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
  window.addEventListener("dragleave", (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = Math.max(0, depth - 1); if (depth === 0) ov.classList.remove("active"); });
  window.addEventListener("drop", async (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; ov.classList.remove("active"); zone.classList.remove("drag-over");
    await handleFiles(e.dataTransfer.files);
  });

  zone.addEventListener("click", () => $("fileInput").click());
  zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("drag-over"); });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
  zone.addEventListener("drop", async (e) => {
    e.preventDefault(); e.stopPropagation(); depth = 0; ov.classList.remove("active"); zone.classList.remove("drag-over");
    await handleFiles(e.dataTransfer.files);
  });
}

function wireEvents() {
  $("btnViewPc").onclick = () => { applyViewMode("pc", true); showToast("PC版レイアウトに切り替えました", 1500); };
  $("btnViewSp").onclick = () => { applyViewMode("sp", true); showToast("スマホ版レイアウトに切り替えました", 1500); };
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => $(b.dataset.close).classList.remove("open"));
  document.querySelectorAll(".modal").forEach(m => m.addEventListener("click", (e) => { if (e.target === m) m.classList.remove("open"); }));

  $("deskTabs").querySelectorAll(".desk-tab").forEach(b => b.onclick = () => switchTab(b.dataset.tab));
  $("modePills").querySelectorAll(".pill").forEach(p => p.onclick = () => { STATE.mode = p.dataset.mode; syncModePills(); });
  $("srcFilterBar").querySelectorAll("[data-src]").forEach(c => c.onclick = () => {
    STATE.srcFilter = c.dataset.src;
    $("srcFilterBar").querySelectorAll("[data-src]").forEach(x => x.classList.toggle("active", x === c));
    renderShelf();
  });

  $("btnDig").onclick = () => digFromDesk();
  $("qInput").addEventListener("keydown", (e) => { if (e.key === "Enter") digFromDesk(); });
  $("btnShuffleZine").onclick = () => renderZine();
  $("bVocaPresets").querySelectorAll("[data-bvq]").forEach(el => {
    el.onclick = () => { $("qInput").value = el.dataset.bvq; digFromDesk(); };
  });
  $("btnLoadDigKept").onclick = () => loadDigDbIntoShelf("kept");
  $("btnLoadDigRecent").onclick = () => loadDigDbIntoShelf("recent");
  $("btnLoadDigAll").onclick = () => loadDigDbIntoShelf("all");
  $("btnSearchDigDb").onclick = () => loadDigDbIntoShelf("all");
  $("digDbSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") loadDigDbIntoShelf("all"); });

  // AI modal
  $("btnOpenAi").onclick = () => openAiModal();
  $("btnSaveAi").onclick = () => {
    STATE.ai.apiKey = $("aiApiKey").value.trim();
    STATE.ai.model = $("aiModel").value;
    STATE.ai.auto = $("chkAiAuto").checked;
    saveAiConfig();
    ($("aiModal").classList.remove("open"), $("aiApiKey") && ($("aiApiKey").disabled = true));
    showToast(STATE.ai.apiKey ? "✦ Gemini AIライナーを有効化しました！" : "APIキーが未入力です");
    if (STATE.ai.apiKey && STATE.selectedId) selectTrack(STATE.selectedId);
  };
  $("btnClearAi").onclick = () => {
    STATE.ai.apiKey = "";
    saveAiConfig();
    $("aiApiKey").value = "";
    showToast("APIキーを削除しました");
  };

  // Tray collapsible drawer
  $("btnToggleTray").onclick = () => {
    const bar = $("trayBar");
    const open = bar.classList.toggle("expanded");
    $("btnToggleTray").textContent = open ? "閉じる ▼" : "メニュー ▲";
  };
  $("btnPushQuick").onclick = () => pushToDigstation();
  $("btnExportPicked").onclick = () => {
    const p = STATE.shelf.filter(t => STATE.pickedIds.has(t.id));
    if (!p.length) { showToast("PICKされた曲がありません"); return; }
    downloadJson(`booth_picked_${new Date().toISOString().slice(0,10)}.json`, { tracks: p });
  };
  $("btnExportAll").onclick = () => {
    if (!STATE.shelf.length) { showToast("棚が空です"); return; }
    downloadJson(`booth_shelf_${new Date().toISOString().slice(0,10)}.json`, { tracks: STATE.shelf });
  };
  $("btnCreateSpPl").onclick = () => createSpPlaylistFromPicks();
  $("btnClearPicked").onclick = () => { STATE.pickedIds.clear(); saveBoothState(); renderShelf(); showToast("PICKをすべて解除しました"); };

  // Import modal
  $("btnOpenImport").onclick = () => $("importModal").classList.add("open");
  $("btnSelectFile").onclick = () => $("fileInput").click();
  $("fileInput").onchange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => loadJsonPayload(String(r.result || ""));
    r.readAsText(f);
    e.target.value = "";
  };
  $("btnLoadRepoJson").onclick = async () => {
    try {
      const r = await fetch("./booth_shelf.json");
      if (!r.ok) { showToast("./booth_shelf.json が見つかりません"); return; }
      loadJsonPayload(await r.text());
    } catch (_) { showToast("読込エラー"); }
  };
  $("btnLoadPaste").onclick = () => loadJsonPayload($("pasteJson").value);

  // Spotify modal
  $("btnOpenSp").onclick = () => {
    $("spRedirectUri").value = getRedirectUri();
    $("spClientId").value = STATE.sp.clientId;
    $("spModal").classList.add("open");
  };
  $("btnCopyRedirect").onclick = () => { navigator.clipboard?.writeText($("spRedirectUri").value); showToast("コピーしました"); };
  $("btnSpConnect").onclick = () => startSpAuth();
  $("btnSpDisconnect").onclick = () => { STATE.sp.accessToken = ""; STATE.sp.refreshToken = ""; STATE.sp.expiresAt = 0; saveSp(); showToast("切断しました"); };
  $("btnFetchPlaylists").onclick = () => fetchSpPlaylists();
  $("btnRecFromLiked").onclick = () => recommendFromLikedOrTop();
}

function saveActiveSessionFromBooth() {
  try {
    const tid = STATE.selectedId || AUDIO.current?.id || "";
    if (!tid) return;
    const payload = {
      trackId: tid,
      currentTime: AUDIO.el && isFinite(AUDIO.el.currentTime) ? AUDIO.el.currentTime : 0,
      wasPlaying: !!(AUDIO.el && !AUDIO.el.paused),
      updatedAt: Date.now()
    };
    localStorage.setItem("digstation_active_session", JSON.stringify(payload));
  } catch (_) {}
}

function readActiveSession() {
  try {
    const raw = localStorage.getItem("digstation_active_session");
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !obj.trackId) return null;
    if (Date.now() - (obj.updatedAt || 0) > 5 * 60 * 1000) return null;
    return obj;
  } catch (_) {
    return null;
  }
}

async function bootBoothApp() {
  if (window.DIG_ICONS) DIG_ICONS.hydrate();
  requestPersistentStorage();
  if ($("aiApiKey")) $("aiApiKey").disabled = true;
  initViewMode();
  loadSp();
  loadAiConfig();
  loadBoothState();
  wireEvents();
  setupBoothDragAndDrop();
  renderZine();
  await handleSpCallback();

  if ($("btnReturnDig")) {
    $("btnReturnDig").addEventListener("click", () => saveActiveSessionFromBooth());
  }
  window.addEventListener("pagehide", saveActiveSessionFromBooth);

  STATE.db = await openSharedDB();
  const params = new URLSearchParams(window.location.search);
  const sess = readActiveSession();
  const idParam = params.get("id") || sess?.trackId || "";
  const qParam = params.get("q");

  if (idParam && STATE.db) {
    const allDig = await sharedGetAll(STATE.db);
    STATE.digTracks = allDig;
    const hit = allDig.find(x => x.id === idParam);
    if (hit) {
      const peers = allDig.filter(x => !x.dropped && x.id !== hit.id && x.subgenre === hit.subgenre).slice(0, 35);
      STATE.shelf = [hit, ...peers].map(r => makeBoothTrack(r, r.route || "DIGSTATION")).filter(Boolean);
      if (qParam) $("qInput").value = qParam;
      renderShelf();
      await selectTrack(STATE.shelf[0].id);
      $("statusTxt").textContent = `DIGSTATION の「${hit.title}」と同系統 ${peers.length}曲を開きました。`;

      // Seamlessly continue same track & playback position if coming from DIGSTATION
      if (sess && sess.trackId === hit.id && hit.previewUrl) {
        const resumeT = isFinite(sess.currentTime) && sess.currentTime > 0.4 ? sess.currentTime : 0;
        if (sess.wasPlaying) {
          try {
            AUDIO.el.src = hit.previewUrl;
            AUDIO.el.load();
            const onReady = () => {
              AUDIO.el.removeEventListener("canplay", onReady);
              if (resumeT > 0 && isFinite(AUDIO.el.duration) && resumeT < AUDIO.el.duration - 1) {
                try { AUDIO.el.currentTime = resumeT; } catch (_) {}
              }
              AUDIO.el.play().catch(() => {});
            };
            AUDIO.el.addEventListener("canplay", onReady);
            setTimeout(onReady, 260);
          } catch (_) {}
        }
      }
      return;
    }
  }

  if (qParam) {
    $("qInput").value = qParam;
    renderShelf();
    digFromDesk();
  } else if (STATE.shelf.length) {
    renderShelf();
    selectTrack(STATE.shelf[0].id);
  }
}


if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootBoothApp);
} else {
  bootBoothApp();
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
