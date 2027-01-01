# DIGSTATION & LINER BOOTH Changelog

## v2.1.0 (2026-04-20) — 繊細意匠リニューアル・1タップBOOTH導線・テレメトリ＆空表示バグ修正
- **洗練マット機材×アーカイバル紙面への全面リファイン (`01-dig-tokens.css` / `02-dig-deck.css` / `03-booth-layout.css`)**:
  - 角張った太黒枠と過剰な原色を排し、`5px–10px` の精密面取り角丸とヘアライン罫線へ刷新。
  - タワーレコード由来のイエロー（`#F0C419`）をロゴ左バー・再生済み波形・`KEEP`・`BUYER'S NOTE` 左ラインへ一点アクセント配置し、直感に合致するセマンティック配色（Spotify緑 `#1DB954` / AI藍 `#4F6DB8` / YouTube・SKIP朱 `#D64545` / Bandcamp青 `#1FA2C4`）へ統一。
- **DIGSTATION UI＆バグ修正 (`index.html` / `dig-deck-ui.js`)**:
  - ヘッダー右端に `BOOTH` 1タップ直通ボタン（現在曲のID/アーティストを引き継ぎ）を常設し、メニューボタンを幅固定のアイコン専用（`≡`）へ変更して文字切れを根絶。
  - テレメトリバーを枠なしの3スロット等幅グリッド（`MATCH XX%` | `INDIE Q XX` | `GENRE`）へ整理し、`MATCH 57%INDIE Q:87 Q:--` の二重表示を解消。
  - `AUTO DIG` の5モードを `2+3` 等幅グリッド（`repeat(6, 1fr)`）化して孤立セルを解消。
  - 起動直後や `LINER BOOTH` からの復帰時に `STOCK` があるにもかかわらず `STOCK EMPTY` が誤表示される問題を修正。
- **LINER BOOTH 紙面＆定規グリッド整理 (`booth.html` / `booth-ui.js`)**:
  - 紙面マストヘッド下にヘアライン区切りの4等分ユーティリティバー（AI・Spotify・JSON・SP/PC）を配置。
  - 4等分アンダーラインタブ、`2+3` ソフトティント均等モード、`1行` 検索バー、`3×2` 均等批評リンク（`RYM` 略称化＋`Equipboard` をクレジット欄へ整理）、セマンティックドット付き4等分配信リンク、`1行` コンパクト `PICK TRAY` を実装。
  - モバイル時の「棚の一覧へ戻る」ボタンのスクロール先セレクタ不整合（`.shelf-col`）を修正。
- **Android APK**: `versionCode = 22` / `versionName = "2.1.0"` へ更新し、`app/src/main/assets/digstation/` の全15アセットを完全同期。

## v2.0.1 (2027-01-01)

- **実機不具合の完全修正**:
  - Android セーフエリア変数名を `--safe-top / --safe-bottom / --safe-left / --safe-right` に統一し、`MainActivity.kt` で初期 `requestApplyInsets` を追加してノッチ重なりを解消。
  - HTML/CSS 間のモーダル・ドロップオーバーレイのクラス名不一致を解消し、LINER BOOTH のモーダル露出崩れと `AUTO DIG` が開かない不具合を修正。
  - Android WebView で中央3Dステージが高さ 0 に潰れる問題を修正し、`STOCK: 0` 時に中央へ `AUTO DIG を開始` ボタンを表示。
- **上部1段ヘッダー＋階層ツリーメニュー導入**:
  - 2段横スクロールバーを廃止し、`DIGSTATION / STOCK` ＋ `AUTO DIG / MENU` の1段構成へ圧縮。全機能を 4 カテゴリ（DISCOVERY / LIBRARY / LINK / DISPLAY）のスライドツリーメニューへ集約。
- **案A 下部ドック再設計**:
  - 1段目は `LOOP` を `TUNER` へ移して 38本波形シークバーを大幅拡大。
  - 2段目は `SKIP` / ワイド `KEEP` / `NEXT` の 3 ボタンへ集約し、`DROP` を `TUNER`（および下スワイプ）へ退避して誤爆を防止。
- **LINER BOOTH 下部トレイの 1 行コンパクト化**: 3 段膨張を解消し 1 行固定バーへ整理。

## v2.0.0 (2026-12-31)

- **Android APK ネイティブ化（PWA廃止）**:
  - `io.github.ksk.digstation` (`versionCode = 20`, `versionName = "2.0.0"`) として Android WebView ネイティブアプリ化。
  - `WebViewAssetLoader`（仮想HTTPSオリジン `https://appassets.androidplatform.net/assets/digstation/`）により、ローカル資産を安全かつ高速に配信（`sw.js`・`manifest.json` を廃止し、キャッシュ残存トラブルを根絶）。
  - `DigBridge.kt` によるハプティクス、JSON共有・書き出し（Android Share Sheet / FileProvider）、外部URL・Spotify PKCE（Chrome Custom Tabs + `digstation://callback` ディープリンク）連携を実装。
  - GitHub Actions（`.github/workflows/build-apk.yml`）による自動 APK ビルド・固定キーストア署名（上書きインストール対応）・Release 公開フローを追加。
- **機能別フラット分割アーキテクチャ**:
  - CSS を 3 本（`01-dig-tokens.css`, `02-dig-deck.css`, `03-booth-layout.css`）、JS を 7 本（`dig-icons.js`, `dig-taxonomy.js`, `dig-db-audio.js`, `dig-apis.js`, `dig-deck-engine.js`, `dig-deck-ui.js`, `booth-ui.js`）に責務分離（ビルド不要・classic `<script defer>`・`app/src/main/assets/digstation/` へ完全ミラー）。
- **スマホ画面の途切れ解消 & Option 1 ハードウェア再設計**:
  - `.app` の全幅化と 1:1 正方形ジャケット枠（`.sleeve-square` + `object-fit: contain`）により、縦長トリミングと左右黒帯を完全解消。
  - 常設ドックを最小 2 段（再生・波形・`TUNER` / 44px 4スイッチ）へ圧縮し、`0s/8s/サビ`・`HOOK`・`NORM`・`MV`・目盛り付き `CHAOS` フェーダー・シーン切替を折りたたみ式 `TUNER` シートへ集約。
  - 全 UI 記号を統一 1.5px 線幅 SVG（`DIG_ICONS`）とカスタム `.dig-switch` へ統一し、OS 絵文字・標準青チェックボックス・`feTurbulence` を完全撤去。
  - `#aiApiKey` の非表示時 `disabled` 化とマスキング、3Dフリップの `visibility: hidden; pointer-events: none` 保護、`#embedOverlay` の兄弟分離を維持。
- **データ互換性**:
  - 共有 IndexedDB（`digstation_v2_db`）および既存の全 `localStorage` キーを 100% 維持。
