# Contributing to `douyin-passive-helper`

感謝你對本專案的興趣！在開立 Issue 或提交 Pull Request 前，請先閱讀本文件，確認問題與變更是否符合本專案的維護範圍、安全原則與純 MIT 授權邊界。

Thank you for your interest in this project! Before opening an issue or submitting a pull request, please read this document to make sure your contribution aligns with the project's scope, safety principles, and clean-room MIT licensing boundary.

## 1. 維護範圍 / Project Scope

本倉庫**僅維護單檔純文字瀏覽器 UserScript (`douyin-passive-helper.user.js`) 與相關文件**，包含：

This repository maintains **the single-file plain-text UserScript (`douyin-passive-helper.user.js`) and its documentation only**, including:

- `@run-at document-start` 反偵測純被動網路旁聽（`fetch`／`XMLHttpRequest`、單一 JSON 與串流 NDJSON）、SSR（`__pace_f`、`#RENDER_DATA`、`#__UNIVERSAL_DATA_FOR_REHYDRATION__`、`#__NEXT_DATA__`）與具嚴格 `idOK` 的 active 容器 DOM 兜底解析。
  - Anti-detection passive `fetch` / `XMLHttpRequest` listening (JSON & streaming NDJSON) at `@run-at document-start`, SSR scanning (`__pace_f`, `#RENDER_DATA`, `#__UNIVERSAL_DATA_FOR_REHYDRATION__`, `#__NEXT_DATA__`), and strict-`idOK` active-container DOM fallbacks.
- 無浮水印最高畫質影片直存（短邊正規化、`H.264`／`HEVC`／`original` 偏好、CDN 優先序與 `>= 150MB` `GM_download` 分流）、圖文原圖、Live Photo（分離／純前端 Android Motion Photo 1.0）、封面、原聲 BGM 與雪花時間戳檔名規則。
  - Watermark-free HD video direct saving (short-side normalization, `H.264`/`HEVC`/`original` prefs, CDN priority, and `>= 150 MB` `GM_download` offloading), lossless photos, Live Photos (separate / pure-frontend Android Motion Photo 1.0), covers, original audio/BGM, and snowflake-date filenames.
- 同源背景原圖檢視器（`#dy_media_viewer=`）、常駐下載狀態列與失敗恢復、選配狀態感知自動最高畫質（預設關閉）、內嵌 `⚙️` 設定抽屜（14 顆按鈕跨排佈局）及 3000 筆跨分頁同步已下載紀錄。
  - Same-origin background viewer (`#dy_media_viewer=`), persistent download status bar with selective recovery, opt-in state-aware auto-highest-quality (default off), embedded `⚙️` settings drawer (14-button cross-row layout), and 3,000-entry cross-tab synced download history.

### Upstream software issues / 上游軟體問題

本專案**不負責修復抖音（Douyin）平台端限制、瀏覽器、腳本管理器或 yt-dlp 本身的問題**。若問題源於上游工具，請向對應專案回報：

This project does **not** maintain or fix bugs in Douyin's servers, web browsers, userscript managers, or yt-dlp itself. Please report upstream issues directly to the relevant project:

- Tampermonkey: https://github.com/Tampermonkey/tampermonkey/issues
- Violentmonkey: https://github.com/violentmonkey/violentmonkey/issues
- yt-dlp: https://github.com/yt-dlp/yt-dlp/issues

## 2. Pull Request 規範 / Pull Request Guidelines

提交 PR 前，請確認符合以下所有核心守則：

Before submitting a pull request, please ensure all core principles below are preserved:

1. **堅守預設純被動、反偵測共存與帳號安全原則。**
   不得在頁面載入、捲動或 SPA 切換時新增任何自動主動呼叫抖音 API 的行為；保留 `disguiseAsNative` 原生偽裝與私有 `WeakMap` 零實例污染以與 `bdms`／`sdk-glue.js` 共存。禁止呼叫舊版 `byted_acrawler.frontierSign` 或以裸 `GM_xmlhttpRequest` 請求 `/aweme/v1/web/aweme/detail/`；可選的 `⚠️ 查API` 必須維持 100% 手動觸發、透過 `pageWin.fetch`（`credentials: 'include'`）、單篇去重、5 秒冷卻、直播間跳過及遇 HTTP `401/403/429`／空回應／非 JSON／驗證碼／風控訊號立即熔斷。絕不得匯出或外傳使用者 Cookie，亦不得繞過私密、付費／會員或未登入存取限制。

   **Preserve passive-first defaults, coexistence, and account safety.**
   Do not introduce automatic/background Douyin API calls on load, scrolling, or SPA navigation. Preserve `disguiseAsNative` and private `WeakMap` zero-instance-pollution for `bdms`/`sdk-glue.js` coexistence. Never call legacy `byted_acrawler.frontierSign` or hit `/aweme/v1/web/aweme/detail/` via raw `GM_xmlhttpRequest`. Keep `⚠️ 查API` strictly manual via `pageWin.fetch` (`credentials: 'include'`), with per-item deduplication, 5-second cooldown, live-room skip, and immediate circuit-breaker protection on HTTP `401/403/429`, empty/non-JSON/captcha responses, or risk JSON signals. Never export/transmit cookies or bypass private, paid/member-only, or login-gated access controls.

2. **維持零遙測與最小 `@connect` 權限。**
   本腳本不得引入任何開發者後端、分析統計或雲端上傳功能，亦不得宣告萬用字元 `@connect *`。`@connect` 必須嚴格限制於腳本標頭列出的 20 個抖音／位元組官方網域（`douyin.com`、`*.douyin.com`、`douyinvod.com`、`*.douyinvod.com`、`zjcdn.com`、`*.zjcdn.com`、`douyinpic.com`、`*.douyinpic.com`、`byteimg.com`、`*.byteimg.com`、`bytedance.com`、`*.bytedance.com`、`365yg.com`、`*.365yg.com`、`snssdk.com`、`*.snssdk.com`、`amemv.com`、`*.amemv.com`、`iesdouyin.com`、`*.iesdouyin.com`）。

   **Maintain zero telemetry and minimal `@connect` permissions.**
   Do not add developer backends, analytics, cloud uploaders, or wildcard `@connect *`. Keep `@connect` strictly limited to the 20 official Douyin/ByteDance CDN domains in the script header.

3. **維持 Trusted Types CSP 相容性與安全 DOM 建構。**
   所有面板、狀態列、設定抽屜與 `#dy_media_viewer=` 背景檢視分頁均須使用 `document.createElement`、`textContent`、`style` 與 `append` 建構，絕不得引入 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`DOMParser`、`eval` 或 `new Function`。

   **Maintain Trusted Types CSP compatibility and safe DOM construction.**
   Build all panel UI, status bar elements, settings drawer, and `#dy_media_viewer=` DOM exclusively with `document.createElement`, `textContent`, `style`, and `append`. Never introduce `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `DOMParser`, `eval`, or `new Function`.

4. **確保簽名網址完整性、媒體安全、原型污染防護與隱私衛生。**
   - `#dy_media_viewer=` 僅允許 `https://` 網址；`normalizeSignedUrl` 維持單次掃描反跳脫且絕不剝除 `~tplv-...`、刪 query、解碼 `%2F`、換 CDN Host 或附加破快取參數。
   - 保留 Magic Bytes 完整性校驗、`>= 150MB`／未知大小 `ratio=default` `GM_download` 串流寫碟、`FORBIDDEN_RECORD_KEYS` 原型污染過濾，以及嚴禁從 `img[alt]` 讀假日期的規則。
   - 選配自動最高畫質維持預設關閉、狀態感知、跳過 VIP／登入限定選項；檔名須安全清理並限制於 `160` 字元以內；全案統一使用「未登入」（非「免登入」）。
   - 提交前請確認未夾帶 `.html` 網頁抓檔、`Handoff*.md` 本機規範、抖音 Cookie（`sessionid`、`sessionid_ss`、`ttwid`、`s_v_web_id`、`passport_csrf_token`、`odin_tt`、`UIFID_TEMP`、`msToken`）、個人 `sec_uid`／帳號名、匯出 JSON 紀錄、媒體檔或硬編碼本機路徑（`C:\Users\...`）。

   **Ensure signed-URL integrity, media safety, prototype-pollution filtering, and privacy hygiene.**
   - Restrict `#dy_media_viewer=` to `https://` URLs; keep single-pass unescaping in `normalizeSignedUrl` and never strip `~tplv-...`, drop query params, decode `%2F`, swap CDN hosts, or append cache-busters.
   - Preserve Magic Bytes validation, `>= 150 MB` / unknown-size `ratio=default` `GM_download` offloading, `FORBIDDEN_RECORD_KEYS` filtering, and never reading dates from `img[alt]`.
   - Keep opt-in auto-highest-quality default off, state-aware, and skipping VIP/login-gated tiers; sanitize and cap filenames at `160` chars; use consistent Traditional Chinese wording (`未登入`, not `免登入`).
   - Never commit saved `.html` captures, local `Handoff*.md` notes, Douyin cookies, personal `sec_uid`/handles, exported JSON backups, downloaded media, or hardcoded local user paths (`C:\Users\...`).

5. **維護純 MIT Clean-Room 授權邊界。**
   本專案採純標準 **MIT License**，禁止複製或混入任何 GPL（例如 `Douyin Video Downloader`／GreasyFork #571775）或閉源腳本程式碼。

   **Preserve the clean-room MIT licensing boundary.**
   This repository is licensed under the pure **MIT License**. Do not copy or vendor code from GPL (e.g., `Douyin Video Downloader` / GreasyFork #571775) or closed-source scripts.

6. **通過基本語法與編碼檢查。**
   所有文字檔案須為 UTF-8（無 BOM）＋ LF 換行；提交前請執行：

   **Pass basic syntax and encoding checks.**
   All text files must use UTF-8 (without BOM) and LF line endings. Verify syntax before committing:

   ```powershell
   node --check .\douyin-passive-helper.user.js
   ```

## 3. 授權與第三方參考 / Licensing and Third-Party References

本專案採用 MIT License。若 PR 提交新功能或相容性修復，請確保為原創實作或明確符合 MIT 授權相容性，並維持清晰的出處說明。

This project is licensed under the MIT License. Any submitted contributions must be original clean-room implementations or demonstrably MIT-compatible with proper attribution.

---

感謝所有協助改善本專案的貢獻者！

Thank you for helping improve this project!
