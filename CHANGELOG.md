# Changelog

## [1.0.2] - 2026-12-31
### Added
- **圖文原圖無浮水印優先與 `⚙️` 來源策略切換**：新增 `dy_image_watermark_pref_v1` 設定（支援跨分頁同步與還原預設），於設定抽屜新增「🖼️ 圖文浮水印策略」（`無浮水印優先(預設)`／`允許含浮水印`）；`📋 格式` 診斷報告同步標示每張圖 `[無浮水印]`／`[含浮水印]`、備援數與 `~tplv` 模板標籤。

### Fixed
- **徹底重構右鍵解鎖與 `/note/` 輪播透明遮罩穿透**：將解鎖狀態快取至記憶體，監聽提升至 `window` Capture 並改用 `stopImmediatePropagation()`（嚴禁 `preventDefault()`），以 `nodeType === 1` 避開 Firefox Xray `instanceof Element` 問題並僅對右鍵（`button === 2`）攔截不干擾左鍵播放／滑動；新增語意式輪播透明遮罩右鍵瞬時穿透（命中前景清晰 `<img>`／`<video>`、排除 `filter: blur(...)` 背景圖與播放器控制列）與 `contextmenu`／逾時多重還原。
- **圖文原圖徹底鎖定無浮水印版本**：新增唯讀 `isWatermarkedImageUrl` 與模板分層排序，嚴格分離 `url_list` 與 `download_url_list`（確保預設模式下含浮水印 `.jpeg` 絕不超車無浮水印 `.webp`），並支援同 TOS 資源鍵封面 `~noop` 無損升級與快取合併防倒退。
- **修復 React Flight (`__pace_f`) `"$undefined"`／空殼物件導致 `/note/` 誤判 LIVE**：新增 `isFlightEmpty`／`cleanStr`／`isTruthyFlag`／`isNonEmptyLiveObject`，逐欄合併 `author` 與 `authorInfo` 避免空殼 `{}` 漏讀作者資訊，嚴格判定 `isLiveRoom` 並對圖文／`/note/`／`/slides/` 強制排除直播狀態與解除快取黏死。
- **修正 `/note/<id>` 焦點容器誤抓右側推薦欄 `#sliderVideo`**：新增 `resolveNoteDetailContainer()` 優先鎖定左側 `main[data-e2e="note-detail"]`／`[data-e2e="player-container"]`，並讓 DOM 原圖兜底限定輪播容器、排除 `.noteSideBarContainer` 與模糊背景圖且依資源鍵去重。

## [1.0.1] - 2026-12-22
### Fixed
- 縮短 UserScript 標頭 `@name:en` 長度（由 102 字元調整為 95 字元），符合 GreasyFork `@name` 上限 100 字元的匯入規範。
- 修復 CodeQL `js/incomplete-url-substring-sanitization`（CWE-20）靜態分析警示：將 `isExcludedResourceUrl`（排除 `bytehwm.com`、`douyinstatic.com`、`p-pc-weboff.byteimg.com` 與 `/aweme-avatar/`）及圖文 DOM 原圖 CDN 判斷（`isDouyinImageCdnUrl`）改以 `new URL()` 嚴格比對 `hostname`（精確網域或前導點子網域）與 `pathname`，取代原始網址子字串與正則比對。

## [1.0.0] - 2026-12-22
### Added
- 初始公開發佈版本（純原創 Clean-room MIT 實作，對齊姊妹專案 [`tsai82118/bili-passive-helper`](https://github.com/tsai82118/bili-passive-helper) 與 [`tsai82118/wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper) 之純被動架構與零外部依賴、100% Trusted Types 安全設計）。
- **一等公民：無浮水印最高畫質影片直存**：合併 `video.bit_rate[]` 與 `video.play_addr`（不以常帶浮水印的 `download_addr` 為主源），依短邊解析度（豎屏 `1080×1920` 正確標示 `1080P`、`2160×3840` 標示 `4K`）→ `bit_rate` → `data_size` 排序，並於 `⚙️` 設定抽屜提供三種畫質偏好：`H.264 優先`（預設）、`最高碼率(含HEVC)`、`無浮水印原畫`（`ratio=default`）。
- **反偵測純被動網路旁聽、NDJSON 與 SSR／DOM 兜底**：於 `@run-at document-start` 掛載 `fetch` 與 `XMLHttpRequest` 純被動旁聽，搭配 `disguiseAsNative` 原生 `[native code]` 偽裝與私有 `WeakMap` 零實例污染以與 `bdms`／`sdk-glue.js` 共存；支援單一 JSON 與串流 NDJSON（`/search/stream`）及有界遞迴（深度 `<= 8`、節點預算 `<= 120000`）；提供 `pageWin.__pace_f` 平衡括號物件提取、`#RENDER_DATA`／`#__UNIVERSAL_DATA_FOR_REHYDRATION__`／`#__NEXT_DATA__` SSR 掃描、上限 300 筆的完整度評分合併快取（`AwemeRecord`），以及具嚴格 `idOK` 校驗、直播小窗排除與廣告／真直播判別的 active 容器 DOM 兜底。
- **圖文原圖、Live Photo 雙模式（含純前端 Android Motion Photo 1.0）、封面與原聲 BGM**：原圖優先選擇 `~noop.jpeg`／`.jpeg`／`.jpg`／`.png` 並保留完整簽名備援鏈；實況圖支援 `分離保存 (圖+MP4)`（預設）與純前端合成標準 **Android Motion Photo 1.0**（`.jpg`，自動插入 `APP1 XMP` 含 `GCamera:MotionPhoto="1"` 與精確 `Container:Directory` `Item:Length` 並於尾端拼接 MP4）；同時支援作品封面（`_cover`）與原聲／BGM（`_audio`）一鍵另存。
- **簽名 CDN 保護、Magic Bytes 校驗與大檔防 OOM 分流**：`normalizeSignedUrl` 採單次掃描回呼反跳脫（防止 CodeQL `js/double-escaping`／CWE-116），嚴禁剝除 `~tplv-...`、刪 query、解碼 `%2F`、換 CDN Host 或附加破快取參數；影片 CDN 優先嘗試 `zjcdn.com` 與 `www.douyin.com/aweme/v1/play/`，`*.douyinvod.com` 置於備援；強制附帶 `Referer: https://www.douyin.com/` 並對影片／圖片／音訊執行 Magic Bytes 完整性校驗與動態副檔名校正；`>= 150MB` 或未知大小的 `ratio=default` 原畫自動切換 `GM_download` 串流寫碟防瀏覽器記憶體溢出（OOM）。
- **手動單次補查 API 與熔斷保護（`⚠️ 查API`）**：嚴格僅在使用者主動點擊時透過被 `bdms` 包裝後的 `pageWin.fetch`（`credentials: 'include'`）觸發，具備 5 秒冷卻、單篇去重、直播間跳過，以及遇 HTTP `401/403/429`、空回應、非 JSON／驗證碼頁面或 JSON 風控訊號立即熔斷。
- **同源背景檢視器與常駐下載進度狀態列**：實作 `#dy_media_viewer=` 同源背景檢視分頁（僅允許 `https://` 網址，於 `document-start` 停止原生 SPA，支援 1:1 縮放切換、`Ctrl+S` 原檔名另存、`H` 隱藏工具列、複製連結與重載）；整合常駐狀態列（進度條、自適應容量單位、滑動視窗速度、CDN 等待計時與完成總結），批次失敗時支援 `🔄 重試失敗項目` 與 `🖼️ 背景開啟失敗項目`。
- **選配狀態感知自動最高畫質、內嵌 `⚙️` 設定抽屜與跨分頁記憶**：提供預設關閉的 `🎬 自動最高畫質`（跳過 VIP／登入限定檔位、背景分頁延後、尊重手動切換）；內嵌 `⚙️` 設定抽屜支援畫質偏好、實況圖模式、自動收合秒數（預設 `0s` 停用，可自訂 `0`～`600` 秒）及全部 14 顆動作按鈕的顯示／隱藏與跨排自由排序（具自癒儲存）；支援統一雪花時間戳檔名（`Douyin_作者[_YYYYMMDD]_awemeID...`，上限 160 字元，嚴禁讀 `img[alt]` 假日期）、3000 筆本機已下載紀錄與 `GM_addValueChangeListener` 跨分頁即時同步、防原型污染 JSON 匯出／合併匯入、可拖放記憶位置、全螢幕自動跟隨掛載、主頁網格懸停預覽、右鍵解鎖，以及完整雙語 README 與 GitHub 倉庫治理文件。
