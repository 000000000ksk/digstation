## v2.2.5 (2027-01-01) — Spotify 再生先をこの端末のみに固定 & プレイリスト選択のOS標準ポップアップ全廃
- **DIGSTATION を起動している端末のみに再生先を限定（`DigBridge.kt` + `dig-apis.js`）**:
  - `DigBridge.getDeviceInfo()` で Android の端末名・モデル名を取得し、`spPickThisDevice()` で PC・スピーカー・TV などの別端末を自動除外。
  - `spPlayUri()` は必ず端末照合を通してから再生を送り、このスマホの Spotify が未起動なら他端末を乗っ取らず自動で 30 秒試聴へフォールバック。
- **プレイリスト選択・端末選択の Android 標準ポップアップを完全廃止**:
  - `Spotify起点` タブのマイプレイリスト選択および `SPモーダル` のプレイリスト／端末選択を、ネイティブ `<select>` からダークハードウェア調のインラインスクロールリスト（`.hw-pick-list`）へ刷新。
- **Android バージョン**: `versionCode = 32`, `versionName = "2.2.5"`。

## v2.2.4 (2027-01-01) — Spotify フル再生自動ON & DIGモーダル2タブ統合
- **Spotify 接続時のフル再生自動 ON & メニュー行の統一**:
  - 接続成功時（および既存接続済みセッション）に `フル再生 (Spotify Connect)` を自動で ON へ初期化。
  - `COMMAND TREE` の `#spBtn` がクラスを上書きされていた不具合を修正し、他行と同じ横長行（`Spotify 連携・フル再生・端末` + 右端 `FULL` / `30s` / `OFF` バッジ）へ統一。
  - `SPモーダル` にワンタップの **Spotifyアプリを開く ↗** ボタンを追加。
- **`AUTO DIG` モーダルを「通常DIG / Spotify起点 × CHAOS」の2タブへ統合**:
  - 下部に折り畳まれていた `起点ミックス` を廃止し、モーダル最上部の2タブで即アクセス可能に。
  - `Spotify起点` タブ内に「接続状態＆FULL切替」「マイプレイリスト一覧（そのまま取込 / 起点×CHAOS展開）」「曲・アルバム・PL指定検索」「今の曲を起点」を1画面に集約。
- **Android バージョン**: `versionCode = 31`, `versionName = "2.2.4"`。

## v2.2.3 (2027-01-01) — Spotify OAuth 復帰時の取りこぼし・サイレント失敗を完全修正
- **Android 復帰時の `code` 受け渡しを二重化（`MainActivity.kt`）**: ブラウザから `digstation://callback?code=...` で戻った際、初回起動時は `startUrl?code=...` として渡し、復帰時も `window.__DIG_PENDING_SP_CODE` へ退避してから `digOnSpotifyCallback` を呼ぶことで JS 初期化との競合による取りこぼしを根絶。
- **`redirect_uri` 完全一致＆重複交換防止（`dig-deck-ui.js`）**: `/authorize` に渡した `redirect_uri` を `dig_sp_auth_redirect_uri` に保存してトークン交換時に再利用。同一 `code` の二重送信をガード。
- **接続結果の完全可視化**: 認可成功時は `SPモーダル` を自動で開いて `接続済み` とフル再生トグルを即表示。失敗時も HTTP ステータスや Spotify 側の `error_description` をトーストと `#spStatusText` に明示表示し、無言失敗を廃止。
- **Android バージョン**: `versionCode = 30`, `versionName = "2.2.3"`。

## v2.2.2 (2027-01-01) — モーダル・ポップアップのキーボード上配置（IME回避）
- **Android IME インセット連携（`MainActivity.kt`）**: `WindowInsetsCompat.Type.ime()` からソフトキーボードの高さを取得し、WebView へ CSS 変数 `--ime-bottom` と `html.ime-open` クラスをリアルタイム通知。
- **モーダルをキーボードの上に配置（`02-dig-deck.css` / `03-booth-layout.css`）**: キーボード表示時は `.modal.open` の下余白を `--ime-bottom` 分確保して `align-items: flex-end` でキーボード直上に配置し、`.modal-box` / `.m-box` の最大高さをキーボード上領域へ自動収縮。入力欄フォーカス時の自動スクロール（`scrollIntoView`）も追加。
- **Android バージョン**: `versionCode = 29`, `versionName = "2.2.2"`。

## v2.2.1 (2027-01-01) — 全画面ボタン無反応バグ修正・ポップアップ統一・Redirect URI編集対応
- **無反応だったボタン群を全修正（クラス名不一致の一括解消）**:
  - `AUTO DIG` の5つの探索モードボタン（`良質インディー` / `芋づる連想` / `深掘り` / `劇伴` / `ボカコレ`）のセレクタ不一致（`.mode-card` → `[data-mode]`）を修正。
  - `TUNER` の4つのシーンプリセットボタン（`深夜チル` / `未知開拓` / `ボカロ` / `生音`）のセレクタ不一致（`.scene-btn` → `[data-scene]`）を修正。
  - `VOCADB PRESETS` の8つのプリセットチップのセレクタ不一致（`.voca-chip` → `[data-vq]`）を修正。
  - `LINER BOOTH` の3等分フィルターバー（`すべて` / `インディー` / `ピック済`）のセレクタ不一致（`.filter-chip` → `[data-src]`）を修正。
- **検索モーダルの白いOS標準ポップアップを廃止＆ダーク意匠統一**:
  - `STORE REGION`（JP / US / GB）と `TARGET COUNT`（25曲 / 50曲 / 80曲）をネイティブ `<select>` からダークハードウェア調の3等分セグメントボタンへ置換。
  - `<meta name="color-scheme" content="dark">` および `select` / `option` のダーク配色を適用し、Spotify Connect / 起点ミックス UI の色トークンも完全にダーク意匠へ統一。
- **Redirect URI 入力欄のキーボード表示＆編集対応**:
  - `#spRedirectUri` の `readonly` を解除し、`type="url"` / `inputmode="url"` でキーボード入力・カスタムURI保存（空欄で既定 `digstation://callback` に自動復帰）と WebView フォールバック付きコピーに対応。
- **Android バージョン**: `versionCode = 28`, `versionName = "2.2.1"`。

## v2.2.0 (2027-01-01) — Spotify Connect フル再生 & 起点ミックス (SEED × CHAOS)
- **個人用 Spotify Connect フル再生（30秒自動フォールバック付）**:
  - `SP_SCOPES` に `user-read-playback-state` / `user-modify-playback-state` / `user-read-currently-playing` を追加。
  - `SPモーダル` に **SPOTIFY CONNECT (FULL PLAYBACK)**（ON/OFF 切替・端末一覧取得・自動選択）を追加。Spotify アプリ起動中の端末でフル再生し、波形・シーク・再生/一時停止・次曲自動切替を同期。端末未起動・未認可・未収録曲時は自動で従来の30秒 iTunes 試聴へフォールバック。
- **曲 / アルバム / プレイリスト起点 × CHAOS ミックスモード**:
  - `DIGモーダル` に **起点ミックス (SEED × CHAOS)** を追加。曲・アルバム・プレイリスト（キーワード検索 / Spotify URL 貼付 / 再生中の曲 / 選択中の Spotify プレイリスト）を起点にし、Spotify API 廃止エンドポイントに依存せず DIGSTATION 独自のオープンデータ探索（ListenBrainz / Wikipedia / iTunes）と `CHAOS (0–100%)` を掛け合わせてリアルタイムに選曲比率を変化。
- **Android バージョン**: `versionCode = 27`, `versionName = "2.2.0"`。

# DIGSTATION & LINER BOOTH Changelog

## v2.3.0 (2027-01-02) — 検索ノイズ根絶・iTunes 2段階検索・厳密ボカロ判定
- **Wikipedia生リンク探索を廃止（ライナー専用化）**: `extractWikiRelatedArtists` による記事内リンク直投げを停止し、関連アーティスト探索を **ListenBrainz（実リスナー類似）＋ MusicBrainz（レート制御付き関連リレーション）＋ VocaDB** へ一本化（DIGSTATION / LINER BOOTH 双方に適用）。
- **iTunes `artistId` 2段階検索 (`dig-apis.js`)**: `entity=musicArtist` で対象アーティストIDを確定してから `lookup?id=...&entity=song` で楽曲取得する方式へ刷新し、同名タイトルや無関係ゲームOSTの混入を構造的に抑止。VocaDB 試聴紐づけも `fetchItunesExactTrack` で厳密照合化。
- **ボカロ検索の VocaDB 主導分離 (`dig-deck-engine.js`)**: 合成音声名・ボカロPの検索語を `isVocaloidQuery()` で自動判定し、VocaDB オリジナル曲ルートへ直行させる導線を追加。
- **共通関連性ゲート (`scoreTrackRelevance`)**: 棚投入前にゲームOST・無関係コンピ・低品質音源・アーティスト不一致を検品除外。
- **アーティスト辞書のトークン完全一致化＆VOCALOID 合成音声クレジット必須化 (`dig-taxonomy.js`, `booth-ui.js`)**: `artistL.includes(a)` を廃止して `tokenizeArtistNames()` によるトークン完全一致へ切り替え、`hasSynthVoiceCredit()` により合成音声クレジットまたは VocaDB 由来がない本人歌唱邦楽の誤ボカロ化を根絶。BOOTH の `classifyBoothTrack()` も共通エンジンへ統一。
- **Android ビルド設定 (`app/build.gradle.kts`)**: `versionCode = 33`, `versionName = "2.3.0"` へ更新。

## v2.1.4 (2026-04-20) — BOOTH表記＆細部完全統一・DIGSTATION⇄BOOTH同一曲シームレス同期
- **`SHELF` 表記の廃止と BOOTH 細部の完全統一 (`booth.html` / `03-booth-layout.css` / `booth-ui.js`)**:
  - 二重表示になっていた `SHELF (12 ITEMS) / SHELF: 12` および冗長な `CATALOGUE & CONTEXT DESK` を撤去し、控えめな1行ヘッダー（`試聴リスト` ＋ `N曲`）へ統一。
  - `[ALL][INDIE][PICKED]` をヘアライン区切りの3等分セグメント（`すべて` / `インディー` / `ピック済`）へ刷新し、各行の `+` ピックボタンを `5px` 面取りの精密ボタンへ統一。
  - ステータス更新時に消えていた上部バーの AI（藍）・Spotify（緑）セマンティックドットを常時保持するよう修正。
- **DIGSTATION ⇄ LINER BOOTH 同一曲＆再生位置の双方向同期 (`dig-deck-ui.js` / `booth-ui.js`)**:
  - 共有セッションキー `digstation_active_session` を導入し、DIGSTATION ⇄ BOOTH のどちらへ移動しても選択中の曲と再生位置・再生状態をそのまま引き継いで復元・継続再生するように実装。
- **Android APK**: `versionCode = 26` / `versionName = "2.1.4"` へ更新し、`app/src/main/assets/digstation/` の全15アセットを完全同期。

## v2.1.3 (2026-04-20) — 曲切替時の自動再生切替不能バグの根本修正
- **`updateHeaderStats()` の DOM 破壊クラッシュ修正 (`dig-deck-ui.js`)**:
  - `$("stockPill").innerHTML = ...` が子要素 `<b id="unplayedCnt">` を消去し、直後の `$("unplayedCnt").textContent` で `TypeError (null)` が発生して `loadTrack()` が `startTrackAudio()` に到達する前に毎回中断していた根本原因を修正。
  - `btnFlowToggle` / `btnRadioToggle` の `.tree-item` 構造保護と絵文字除去、および `loadTrack()` 内の補助UI更新のエラー隔離を追加。
- **厳格 DOM モック回帰テスト強化**: `innerHTML` 書き換え時に子 ID が実際に消滅するリアルDOM挙動と「存在しない ID に `null` を返す」厳格モードで 11回連続切替＆全Audio切替を検証。
- **Android APK**: `versionCode = 25` / `versionName = "2.1.3"` へ更新し、`app/src/main/assets/digstation/` の全15アセットを完全同期。

## v2.1.2 (2026-04-20) — Phase 1 土台完全固定（完全1:1正方形ジャケット・スワイプ物理復活・再生エンジン刷新）
- **完全 1:1 正方形ジャケット修正 (`02-dig-deck.css`)**:
  - `.cover-box` に `container-type: size; touch-action: none;` を指定し、`.sleeve-square` を `width: min(100cqw, 100cqh); height: min(100cqw, 100cqh);` へ変更。縦長スマホ画面でのジャケット左右切り取りを根絶。
- **カード消滅バグ根絶＆4方向スワイプ物理の完全復活 (`dig-deck-ui.js` / `02-dig-deck.css`)**:
  - `loadTrack()` および `animateCardExit()` の `finally` で `shell.style.opacity = ""`・`shell.style.transform = ""` を必ずリセットし、`deal-in` の `forwards` ロックを撤去してスワイプ後の黒画面消滅とドラッグ不能を解消。
  - 左 `SKIP` / 右 `NEXT` / 上 `KEEP` / 下 `DROP` の4方向枠発光・スタンプ・バネ復帰を復元。
- **再生エンジンの決定的ステートマシン化 (`dig-db-audio.js` / `dig-deck-ui.js`)**:
  - `SmartAudioEngine.resetForNewTrack()` を新設し、曲切替のたびに旧 `Audio` インスタンスを完全破棄（`_dead = true` / `pause` / `src` 除去 / `load`）して新規 `Audio` を生成。Android WebView での前曲バッファ残留・二重 `play()` 競合・再生中シーク割り込みを根絶。
- **連続操作の行動シミュレーション自動回帰テスト導入**: 10回連続スワイプ／曲切替後の `opacity`・`transform`・旧 Audio 停止・新 Audio URL 一致を機械検証。
- **Android APK**: `versionCode = 24` / `versionName = "2.1.2"` へ更新し、`app/src/main/assets/digstation/` の全15アセットを完全同期。

## v2.1.1 (2026-04-20) — 再生バグ＆波形白潰れ修正・検索優先キュー・情報密度＆ネイティブ造形刷新
- **再生バグ・波形白潰れ・切替暗転の修正 (`dig-deck-ui.js` / `02-dig-deck.css`)**:
  - `startTrackAudio()` に世代トークン（`STATE.audioToken`）と `await` 前の即時 `pause()`・`loadedmetadata` リスナー単一化を導入し、スワイプ／NEXT後も前曲の音が鳴り続けるバグを根絶。
  - `#seekFill` の進捗更新を `width` から `left` へ修正し、波形バーが白い長方形で塗り潰されるバグを解消（再生済み波形はイエロー `.wf-bar.played`、再生ヘッドは 1.5px 縦線で表示）。
  - カード切替時の `opacity: 0` 全面消去を廃し、ソフトなクロス遷移へ変更して黒点滅を解消。
- **検索（AUTO DIG）の優先キュー＆即時フォーカス (`dig-deck-engine.js`)**:
  - `STATE.freshDigQueue` を導入し、キーワード検索で取得した楽曲（検索語一致を先頭ソート）を優先キュー先頭へ積んだうえでモーダルを自動クローズして即座に1曲目をロード・再生。
- **文字サイズ・情報密度・Web CSS 直入れ一掃 (`01-dig-tokens.css` / `02-dig-deck.css` / `03-booth-layout.css` / `index.html`)**:
  - 裏面 `SONIC PROFILE` のヘッダー折り返し崩れを解消し、2列スペック表（`.spec-grid`）と高密度タイポグラフィ（本文 `11.5px` / 見出し `9.5px`）へ再構成。
  - `AUTO DIG` モーダルの入力・セレクト・トグルを統一ネイティブ部品（`.dig-input`, `.dig-select`, 1行 `.m-toggle-row`）へ置換し、頻度の低い `DIRECT URL ADD` と `新譜チェック` を折りたたみアコーディオン（`.dig-extras`）へ整理。
  - HTML 内の直書きインライン `style="..."` を専用クラスへ移行し、全モーダルの閉じるボタンを `28×28px` SVG アイコンへ統一。
- **Android APK**: `versionCode = 23` / `versionName = "2.1.1"` へ更新し、`app/src/main/assets/digstation/` の全15アセットを完全同期。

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
