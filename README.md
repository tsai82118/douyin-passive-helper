[繁體中文](https://github.com/tsai82118/douyin-passive-helper/blob/main/README.md) | [English](https://github.com/tsai82118/douyin-passive-helper/blob/main/README.en.md)

# Douyin Passive Media Helper (`douyin-passive-helper`)

一個**純本機、預設純被動讀取、零第三方伺服器外連**的抖音（Douyin PC 網頁端）無浮水印最高畫質影片／圖文原圖／Live 實況圖／Android Motion Photo／封面與原聲 BGM 輔助 UserScript。

架構承襲姊妹專案 [`bili-passive-helper`](https://github.com/tsai82118/bili-passive-helper)（MIT）與 [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper)（MIT）。由於抖音網頁端本身提供**免浮水印、音影合一的漸進式 MP4（及原畫流）**，且外部工具 `yt-dlp` 在抖音端容易因 `a_bogus`／`uifid` 簽名變更失效，本專案將**「瀏覽器一鍵直存無浮水印最高畫質影片」**提升為一等公民核心按鈕，並與圖文原圖、Live 實況圖（分離保存／純前端 Android Motion Photo 1.0 封裝）、封面、原聲 BGM 與乾淨網址並列。

---

## 一鍵安裝

建議搭配 **[Tampermonkey](https://www.tampermonkey.net/)** 或開源腳本管理器 **[Violentmonkey（暴力猴）](https://github.com/violentmonkey/violentmonkey)** 使用（需支援 `GM_xmlhttpRequest`、`GM_download`、`GM_openInTab`、`GM_addValueChangeListener` 與 `window.onurlchange`）：

👉 **[點此一鍵安裝最新版本 (`douyin-passive-helper.user.js`)](https://raw.githubusercontent.com/tsai82118/douyin-passive-helper/main/douyin-passive-helper.user.js)**

> 單一純文字 `.user.js` 檔案、無任何二進位執行檔或外部編譯依賴，安裝前可直接逐行檢視原始碼。

---

## 環境需求

- **瀏覽器**：Firefox（含深色模式與 Xray Vision／`unsafeWindow` 相容）、Chrome、Edge（已安裝 Tampermonkey 或 Violentmonkey）。
- **yt-dlp**（可選搭配）：若需外部封存或紀錄整理，可搭配 **`🔗 複製乾淨網址`** 產生的標準 `/video/<id>` 或 `/note/<id>` 連結使用。本腳本**絕不匯出或外傳瀏覽器 Cookie**；抖音端高畫質無浮水印 MP4 建議優先直接使用本腳本內建的一鍵直存按鈕。

---

## 支援頁面與核心功能

生效範圍：`https://www.douyin.com/*`（自動排除 `https://live.douyin.com/*` 與 `https://creator.douyin.com/*`）。

- **一等公民：無浮水印最高畫質影片直存**
  - 自動收集並合併 `video.bit_rate[]`（主源）與 `video.play_addr`（次源），**不以常帶浮水印的 `video.download_addr` 為主源**。
  - 依**短邊解析度**（豎屏 `1080×1920` 正確標示 `1080P`、`2160×3840` 標示 `4K`）→ `bit_rate` → `data_size` 排序（不用 `quality_type`）。
  - 可於 **`⚙️` 設定抽屜**自由切換三種畫質偏好：`H.264 優先`（預設，相容性最佳）、`最高碼率(含HEVC)`、`無浮水印原畫`（透過 `video.play_addr.uri` 構造 `ratio=default` 直鏈）。
- **純被動網路旁聽、反偵測偽裝與 SSR／DOM 兜底**
  - 於 `@run-at document-start` 掛載 `fetch` 與 `XMLHttpRequest` 純被動旁聽，搭配 `disguiseAsNative` 原生 `[native code]` 偽裝（不可列舉 `toString()`／`.name`）與私有 `WeakMap` 零實例污染，與抖音原生 `bdms`／`sdk-glue.js` 共存，絕不修改請求參數或 Header。
  - 監聽推薦／關注／朋友／精選／頻道／主頁作品／單篇詳情／喜歡／收藏／歷史／合集／相關推薦／搜尋（含串流 NDJSON `/search/stream`，自動剝除可選 `data:` 前綴）與作者檔案補全端點，內建深度上限 `<= 8` 與節點預算 `<= 120000` 防主執行緒卡頓。
  - 建立上限 `300` 筆的完整度評分合併快取（`AwemeRecord`），新資料分數更高或補齊缺漏欄位（`sec_uid`、`create_time`、Live 軌）時自動合併升級。
  - 內建 `pageWin.__pace_f` 平衡括號物件提取與 `#RENDER_DATA`／`#__UNIVERSAL_DATA_FOR_REHYDRATION__`／`#__NEXT_DATA__` SSR 被動掃描。
  - active 焦點容器 DOM 兜底（彈窗內 `[data-e2e="feed-active-video"][data-e2e-vid]` 優先）：嚴格執行 `idOK` ID 一致性校驗，自動排除作者直播小窗（`.LivePlayer_Preview`、`feed-live`、`__pre_create_player__`），並精確判別真直播（`LIVE`）與廣告貼文（`AD`）；作者主頁網格閒置時自動收合為 `DY ⬇` 藥丸，懸停卡片可預覽資訊，點開彈窗自動展開。
- **圖文原圖、Live 實況圖雙模式、封面與原聲 BGM**
  - 靜態原圖嚴格分離 `url_list`（預設鎖定無浮水印優先，同資源鍵 `origin_cover` 含 `~noop` 時自動無損升級）與 `download_url_list`（預設僅作最終備援，可於 **`⚙️`** 切換「允許含浮水印」供超長圖比對）；優先挑選無浮水印 `~noop`／無縮放 `.jpeg`・`.jpg`・`.png` 再退無浮水印 `.heic`・`.avif`・`.webp`，完整保留所有簽名備援鏈。
  - 實況圖支援兩種模式（可於 **`⚙️`** 切換）：
    - **`分離保存 (圖+MP4)`**（預設）：分別儲存原圖與 `_pN_live.mp4`，相容桌面／iOS／封存。
    - **`Android Motion Photo (.jpg)`**：純前端於 `SOI (0xFF 0xD8)` 後（若有 JFIF APP0 則置於其後）插入標準 `APP1 (0xFF 0xE1)` XMP 區段（含 `GCamera:MotionPhoto="1"` 與精確 `Container:Directory` `Item:Length`），並於尾端拼接 MP4 合成單檔動態照片（非 JPEG 原圖自動透過離屏 Canvas 轉存高品質 JPEG）。
  - 同步支援無損封面（`origin_cover` → `cover` → `cover_original_scale` → `dynamic_cover`）與原聲／BGM（`music.play_url` → `music.extra` JSON 內 `original_song_url`）一鍵另存。
- **簽名 CDN 安全下載、Magic Bytes 校驗與大檔防 OOM 分流**
  - `normalizeSignedUrl` 採單次掃描回呼反跳脫（防止二次反跳脫），**嚴禁剝除 `~tplv-...`、嚴禁刪 query、嚴禁解碼 `%2F`、嚴禁換 CDN Host、嚴禁附加破快取參數**。
  - 影片 CDN 優先嘗試 `zjcdn.com` 與 `www.douyin.com/aweme/v1/play/`，將偶爾回傳 403 或 238B HTML 偽裝頁的 `*.douyinvod.com` 置於備援。
  - 一律附帶 `Referer: https://www.douyin.com/`，並對影片（`ftyp`／EBML、`> 4096B`）、圖片（JPEG／PNG／GIF／WEBP／HEIC／AVIF）與音訊（ID3／AAC／M4A／OGG／FLAC／WAV）執行 Magic Bytes 完整性校驗與動態副檔名校正。
  - **`>= 150 MB` 或未知大小的 `ratio=default` 原畫**自動切換 `GM_download` 串流寫碟，避免瀏覽器記憶體溢出（OOM）。
- **同源背景原圖檢視器（`#dy_media_viewer=`）**
  - **`🖼️ 背景開原圖`**／**`背景開封面`** 以同源 `#dy_media_viewer=` 開啟背景檢視分頁（僅允許 `https://` 網址），於 `document-start` 停止原生 SPA 載入並附帶 Referer 驗證檔頭後渲染，支援 **視窗適應 ↔ 1:1 原像素**、**`Ctrl+S` 原檔名另存**、**`H` 隱藏工具列**、**複製連結**與**重載**。
- **常駐下載狀態列與失敗項目選擇性補救**
  - 即時顯示進度條、自適應容量單位（`B`／`KB`／`MB`／`GB`）、滑動視窗網速推算、CDN 等待計時與完成後總容量／耗時／均速摘要；可按 `✕` 關閉或切換作品時自動清除。
  - 批次下載部分失敗時精確列出失敗項目，並提供 **`🔄 重試失敗項目`** 與（圖片／Live 分離項目）**`🖼️ 背景開啟失敗項目`** 雙恢復按鈕。
- **選配狀態感知自動最高畫質（預設關閉）**
  - 可透過 **`🎬 自動最高畫質:關`／`開`** 按鈕或選單切換；偵測 `.xgplayer-playclarity-setting` 選項，自動跳過 VIP／登入限定項目、背景分頁（`document.hidden`）延後，並於偵測到使用者手動點擊畫質選單時立即禮讓。
- **內嵌式 `⚙️` 設定抽屜、跨分頁記憶與 100% 純 DOM API 介面**
  - 全程透過 `document.createElement` + `textContent` 建構（零 `innerHTML`／Trusted Types CSP 安全），深色毛玻璃搭配抖音紅 `#fe2c55`／青藍 `#25f4ee`，可拖放記憶位置、雙擊標題列復位、**全螢幕自動跟隨掛載**。
  - 點擊 **`⚙️`** 可設定影片畫質偏好、圖文浮水印策略、實況圖儲存模式、播放自動收合秒數（預設 `0s` 停用，可自訂 `0`～`600` 秒）及全部 **14 顆動作按鈕**的顯示／隱藏、同排 `↑`／`↓` 排序與 `↓二排`／`↑一排` 跨排自由移動（具自癒校驗與雙重置機制）。
  - 內建上限 `3000` 筆的本機已下載紀錄，支援 **`GM_addValueChangeListener` 跨分頁即時同步**與防原型污染（過濾 `__proto__`／`constructor`／`prototype`）JSON 匯出／合併匯入。
- **可選進階按鈕（`⚠️ 查API`）**
  - 100% 僅在使用者手動點擊時觸發，**絕不使用舊版 `byted_acrawler.frontierSign` 或裸打 `GM_xmlhttpRequest`**，一律透過被 `bdms` 包裝後的 `pageWin.fetch`（`credentials: 'include'`）請求；具備 **5 秒冷卻＋單篇去重＋直播間跳過＋遇 HTTP `401/403/429`／空回應／非 JSON／驗證碼頁面或 JSON 風控訊號立即熔斷**。

---

## 按鈕與選單速查表

> [!TIP]
> 以下為預設雙排順序；隨時可點擊懸浮列標題列右側的 **`⚙️`**（或由腳本管理器選單開啟「⚙️ 開啟面板設定抽屜」）自訂全部 14 顆按鈕的顯示／隱藏、同排順序與跨排位置。

| 按鈕 | 功能說明 |
| :--- | :--- |
| **`🔗 複製乾淨網址`** | 複製去除追蹤參數的乾淨作品網址（`https://www.douyin.com/video/<id>` 或 `/note/<id>`）。 |
| **`👤 作者主頁`** | 複製當前作者的乾淨主頁網址（`https://www.douyin.com/user/<sec_uid>`）。 |
| **`✓ 標記已下載`** / **`✓ 已標記`** | 手動將目前 `aweme_id` 寫入本機已下載紀錄（上限 3000 筆，跨分頁即時同步）。 |
| **`📋 格式`** | 複製完整媒體與檔位診斷報告（含所有 `bit_rate` 解析度／短邊／編碼／碼率／節點、原圖、Live、封面與原聲清單）。 |
| **`⚠️ 查API`** | *進階手動*：透過 `pageWin.fetch` 單次補查詳情 API（5 秒冷卻＋單篇去重＋風控立即熔斷；就緒後顯示 `✓ 已就緒`，熔斷後顯示 `⛔ 已熔斷`）。 |
| **`💾 另存影片 (畫質)`** | *一等公民主按鈕*：依目前畫質偏好直存無浮水印最高畫質影片（`>= 150MB` 或未知大小原畫自動切換 `GM_download`）。 |
| **`🖼️ 背景開原圖`** / **`開封面`** | 於同源 `#dy_media_viewer=` 背景檢視分頁開啟全部圖文原圖或作品封面。 |
| **`🖼️ 另存封面`** | 僅於影片作品顯示；另存最高優先序封面圖（`_cover`）。 |
| **`💾 另存全部照片`** | 僅於圖文作品顯示；批次另存所有無損簽名原圖（達 5 張以上亮綠燈變為 `⭐` 推薦）。 |
| **`🎞️ 另存 Live`** / **`Motion`** | 僅於含實況圖時顯示；依設定模式批次另存分離 MP4 或純前端合成 Android Motion Photo `.jpg`。 |
| **`📦 全部另存`** | 多媒體項目 ≥ 2 時顯示；一鍵依序另存影片／封面／原圖／Live（或 Motion Photo）與原聲 BGM。 |
| **`🎵 另存原聲`** | 偵測到原聲／BGM 連結時顯示；執行音訊 Magic Bytes 校驗後另存（`_audio`）。 |
| **`🎬 自動最高畫質:關`** / **`開`** | 僅於影片播放時顯示；切換選配狀態感知自動最高畫質（預設關閉，跳過 VIP／登入限定選項）。 |
| **`🔓 右鍵解鎖:開`** / **`🔒 關`** | 切換解除圖片／影片右鍵與拖曳限制（預設開啟；關閉可恢復抖音播放器原生右鍵選單）。 |

> [!NOTE]
> **使用行為提醒：**
> 1. **自動最高畫質（預設關閉）**：啟用後會在切至新影片時自動選擇最高可用且非 VIP／登入限定的清晰度，若你手動點擊播放器清晰度選單則會立即禮讓該支影片。
> 2. **右鍵解鎖與播放器原生選單（預設開啟）**：啟用時會在捕獲階段阻斷右鍵事件冒泡以顯示瀏覽器原生選單，可能覆蓋抖音播放器自身的右鍵選單；點擊 **`🔓 右鍵解鎖:開`** 切換為 **`🔒 右鍵解鎖:關`** 即可立即恢復。
> 3. **播放自動收合（預設 `0s` 停用）**：抖音版為避免刷短片時頻繁縮起，預設停用自動收合；若需要可於 **`⚙️`** 設定抽屜選擇 `3s`／`5s`／`8s`／`15s`／`30s` 或輸入 `0`～`600` 自訂秒數。

### 腳本管理器選單指令（`GM_registerMenuCommand`）

- **下載與複製**：另存無浮水印影片、複製乾淨作品網址、複製作者主頁網址、批次另存全部圖文原圖、背景分頁開啟全部原圖／封面、批次另存 Live 實況圖／Motion Photo、另存作品封面、另存原聲／BGM、一鍵另存全部媒體。
- **紀錄與診斷**：手動標記／清除本作品「已下載」、複製完整格式與檔位診斷報告、手動單次補查 API（5 秒冷卻＋熔斷保護）。
- **介面與設定**：開啟面板設定抽屜、切換狀態感知自動最高畫質（預設關閉）、切換解除圖片／影片右鍵限制、匯出／匯入合併／檢視清空本機「已下載」紀錄 JSON、重置懸浮列位置（回右上角，亦可雙擊標題列）。

---

## 檔名規則與頂部設定

所有媒體統一採用含發文日期的歸檔檔名；**發文日期優先序為 `API create_time` → `BigInt` 雪花時間戳（`Number(BigInt(awemeId) >> 32n) * 1000`）→ DOM `.video-create-time`**（嚴禁讀取 `img[alt]` 內常出現的假日期）：

```text
無浮水印影片 ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx.mp4
單張圖文原圖 ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx.jpg
多張圖文原圖 ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx_p1.jpg
Live（分離） ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx_p1_live.mp4
Motion Photo ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx_p1_live.jpg
作品封面     ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx_cover.jpg
原聲 / BGM   ：Douyin_作者名稱_20261222_7xxxxxxxxxxxx_audio.mp3
```

- 總檔名長度上限為 `160` 字元，過長時自動截短作者名稱並清理不合法字元。
- 腳本頂部（`douyin-passive-helper.user.js`）提供以下預設常數：

```javascript
const MEDIA_SAVE_AS_DIALOG = false;             // false = 直接存預設下載夾；true = 每個檔案彈出「另存新檔」對話框
const PHOTO_RECOMMEND_THRESHOLD = 5;            // 達 5 張以上亮綠燈推薦批次另存
const MAX_FILENAME_LEN = 160;                   // 檔名安全上限
const MAX_DOWNLOADED_RECORDS = 3000;            // 已下載標記上限（自動淘汰最舊）
const MAX_AWEME_CACHE_SIZE = 300;               // 記憶體作品快取上限
const LARGE_VIDEO_BYTES_THRESHOLD = 150 * 1024 * 1024; // 150 MB 以上或未知大小原畫改走 GM_download 防 OOM
const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 0;       // 預設停用自動收合（可在 ⚙️ 調整 0–600 秒）
const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;        // 自動收合自訂秒數上限（10 分鐘）
```

---

## 權限與隱私透明說明

本腳本**沒有任何開發者伺服器、遙測統計或雲端上傳行為**，所有偏好設定與紀錄皆僅儲存在你的腳本管理器空間（獨立命名空間 `local.douyin.media`）：

- **本機儲存鍵（`GM_getValue`／`GM_setValue`／`GM_addValueChangeListener`）**：
  - `dy_downloaded_v1`（3000 筆上限已下載標記，跨分頁即時同步）
  - `dy_panel_pos_v1`（懸浮列座標記憶）
  - `dy_btn_layout_v1`（14 顆動作按鈕顯示與跨排佈局）
  - `dy_unlock_rightclick_v1`（右鍵解鎖開關，預設 `true`）
  - `dy_video_quality_pref_v1`（畫質偏好：`h264`／`best`／`original`）
  - `dy_image_watermark_pref_v1`（圖文浮水印策略：`clean`／`allow_watermarked`）
  - `dy_live_save_mode_v1`（實況圖模式：`separate`／`motion_photo`）
  - `dy_auto_highest_quality_v1`（自動最高畫質，預設 `false`）
  - `dy_video_auto_collapse_ms_v1`（自動收合毫秒數，預設 `0`）
- **其他 `@grant` 權限**：
  - `GM_registerMenuCommand`：註冊腳本管理器選單指令。
  - `GM_setClipboard`：複製乾淨網址、作者主頁網址、診斷報告與 JSON 備份。
  - `GM_openInTab`：以同源 `#dy_media_viewer=` 背景分頁開啟原圖／封面。
  - `GM_download`／`GM_xmlhttpRequest`：執行帶 `Referer` 的媒體下載與大檔串流寫碟。
  - `unsafeWindow`：純被動旁聽頁面自身的 `fetch`／`XHR`、掃描 `__pace_f`，並於手動 `⚠️ 查API` 時呼叫被 `bdms` 包裝的 `pageWin.fetch`。
  - `window.onurlchange`：監聽 SPA 路由變化並即時刷新面板。
- **`@connect` 網域白名單（共 20 項，絕不使用 `@connect *`）**：
  `douyin.com`、`*.douyin.com`、`douyinvod.com`、`*.douyinvod.com`、`zjcdn.com`、`*.zjcdn.com`、`douyinpic.com`、`*.douyinpic.com`、`byteimg.com`、`*.byteimg.com`、`bytedance.com`、`*.bytedance.com`、`365yg.com`、`*.365yg.com`、`snssdk.com`、`*.snssdk.com`、`amemv.com`、`*.amemv.com`、`iesdouyin.com`、`*.iesdouyin.com`。

---

## 風險提示與免責聲明

- 本專案為獨立第三方開源工具，與抖音（Douyin／北京微播視界科技有限公司／字節跳動 ByteDance）無任何隸屬、贊助或授權關係；被動讀取架構亦不代表已取得平台授權或必然符合所有服務條款。
- 本腳本不會、亦不提供任何繞過私密作品、僅好友可見、付費／會員或未登入存取控制之機制；所有下載與利用行為之著作權及適法性均由使用者自行確認與負責。
- 本專案不保證帳號免於風控、驗證或限制（特別是手動點擊 **`⚠️ 查API`** 會發出額外同網域請求）；分享 `📋 格式` 報告或匯出 JSON 前請務必移除 `sessionid`、`ttwid`、`s_v_web_id`、`passport_csrf_token`、`msToken` 等 Cookie 與個人敏感資訊。
- 完整法律聲明、使用責任與責任限制條款請詳閱 **[LEGAL_NOTICE.md](https://github.com/tsai82118/douyin-passive-helper/blob/main/LEGAL_NOTICE.md)**。

---

## 實機驗證清單（Phase 2）

- [ ] Firefox 環境下確認 `disguiseAsNative` Hook 與 `bdms` 共存且目標 API 正常回傳 200。
- [ ] 驗證 `/note/<id>` 圖文彈窗與獨立詳情頁之 API 攔截與 DOM 兜底原圖。
- [ ] 實測 `motion_photo` 合成 `.jpg` 於 Android 相簿／Google 相簿播放實況動態，以及 `>= 150MB` 影片自動切換 `GM_download` 串流寫碟。
- [ ] 實測選配 `🎬 自動最高畫質` 在不同清晰度選項下之狀態感知與手動覆寫禮讓。

---

## 🤝 貢獻與致謝（Contributions, Credits & Acknowledgments）

詳細貢獻分工與授權邊界稽核請參閱 **[CONTRIBUTORS.md](https://github.com/tsai82118/douyin-passive-helper/blob/main/CONTRIBUTORS.md)**：

### 專案作者與維護者

- **[@tsai82118](https://github.com/tsai82118)** — 提出純被動設計哲學、實測整理抖音 PC 網頁端 DOM／API／簽名 CDN 防坑規範（Handoff v2）、制定 MIT Clean-room 開發邊界，並提供 `bili-passive-helper`（v1.3.0）作為設計基準。

### AI 協作開發貢獻

- **Google Gemini（AI 協作開發）** — 依據 Handoff v2 完成 `douyin-passive-helper.user.js`（v1.0.0）全量原創 Clean-room 實作，包含反偵測原生偽裝被動 Hook、NDJSON／`__pace_f` 平衡括號解析、雪花時間戳、完整度評分合併快取、Magic Bytes 校驗與大檔分流引擎、純前端 Android Motion Photo 1.0 二進位封裝器、純 DOM API 面板與設定抽屜，以及自動化單元測試驗證。
- **Antigravity（Google DeepMind）** — 執行發佈前單次掃描 escape 衛生修正、LF 編碼轉換、語法／Trusted Types／隱私稽核，並對齊 `bili-passive-helper` 架構建立雙語 README、法律／安全政策與 GitHub 倉庫治理模板。
- **OpenCode / Meta Muse Ember 1.1** — 負責依據 `AGENTS.md` 進行發佈前最終合規稽核、SHA-256 Git 倉庫初始化、Commit／Push 推送與 GitHub Release 發佈作業。

### 🙏 致謝與社群啟發（Acknowledgments & Inspiration）

本專案採 **MIT 授權**，全部程式碼皆依公開 API 欄位與實測 DOM 進行 Clean-room 原創撰寫，不抄襲任何 GPL 或閉源腳本。在前期調研抖音網頁端 DOM 行為、網路介面特性與防坑設計時，受到以下優秀開源專案與開放規範的啟發，特此致謝：

- **[bili-passive-helper](https://github.com/tsai82118/bili-passive-helper)**（MIT, `tsai82118`）：本專案之姊妹作，提供純被動優先架構、零 `innerHTML` 深色毛玻璃懸浮面板、自癒跨排按鈕佈局、同源背景原圖檢視器與本機記憶設計範式。
- **[wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)**（MIT, `tsai82118`）：原始純被動架構原型。
- **[DouyinEX](https://greasyfork.org/zh-TW/scripts/604406)**（MIT）— 啟發了 `@run-at document-start` 原生特徵保護、`WeakMap` 狀態追蹤、RSC `__pace_f` 結構解析與全螢幕面板掛載等工程思路。
- **[抖音网页版增强](https://greasyfork.org/zh-TW/scripts/609149)**（MIT）— 啟發了直播小窗排除、直播／廣告辨識與播放器狀態感知清晰度切換等 DOM 實務細節。
- **[抖音下载·集百家所长](https://greasyfork.org/zh-TW/scripts/610695)**（MIT）— 啟發了豎屏短邊解析度正規化、串流 NDJSON 搜尋回應解析、快取完整度評分升級與安卓 Motion Photo 實況圖封裝思路。
- **[Douyin Video Downloader](https://greasyfork.org/zh-TW/scripts/571775)**（GPL-3.0，原作者 `wzzhaoyi` / `CaoCuong2404`）— 啟發了多類 Feed 回應結構差異與彈窗焦點元素判定方向（本專案僅參考公開介面行為並獨立實作，未包含任何 GPL 程式碼）。
- **[Tampermonkey](https://www.tampermonkey.net/) / [Violentmonkey](https://violentmonkey.github.io/)**（Userscript 生態）：提供跨瀏覽器 `GM_xmlhttpRequest`、`GM_download`、`GM_addValueChangeListener` 與 `window.onurlchange` 等關鍵能力。
- **[Android Motion Photo Format 1.0](https://developer.android.com/media/platform/motion-photo-format)**（Google Developers 開放規範）與 **[Adobe XMP Specification](https://www.adobe.com/devnet/xmp.html)**：提供標準 `APP1` / `GCamera:MotionPhoto` / `Container:Directory` 動態照片二進位封裝格式依據。
- **[yt-dlp](https://github.com/yt-dlp/yt-dlp)**（Unlicense）：感謝其於影音媒體封存與標準化乾淨網址工作流上對社群的長期貢獻與啟發。

> **授權純淨聲明**：本專案採純標準 **MIT License**，未內含、亦未複製任何 GPL 或閉源第三方專案程式碼；所有模組均以純原生 JavaScript 從零獨立實作。

---

## License

本專案依據 **[MIT License](https://github.com/tsai82118/douyin-passive-helper/blob/main/LICENSE)** 釋出，僅供個人學習、研究與合法之本機媒體封存使用；請遵守平台服務條款並尊重原創作者著作權。
