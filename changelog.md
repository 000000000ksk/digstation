# DIGSTATION & LINER BOOTH Changelog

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
