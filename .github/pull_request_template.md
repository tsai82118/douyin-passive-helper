# Pull Request

## 1. 變更摘要 / Summary

<!-- 請簡述此 PR 解決的解析、無浮水印影片直存、圖文／Live／Motion Photo、背景檢視器、狀態列、自動最高畫質、安全或文件問題，以及主要變更內容。 -->

<!-- Briefly describe the extraction, watermark-free video save, photo/Live/Motion Photo, background viewer, status bar, auto-highest-quality, security, or documentation issue addressed by this PR and summarize the main changes. -->

## 2. 變更類型 / Type of Change

- [ ] 媒體解析與下載引擎（無浮水印影片 `bit_rate[]`／短邊排序／`original` 原畫、圖文原圖、Live Photo／Android Motion Photo 1.0、封面、原聲 BGM、NDJSON／`__pace_f`／DOM 兜底）
  - Media extraction & download engine (watermark-free video `bit_rate[]` / short-side ranking / `original`, lossless photos, Live Photo / Android Motion Photo 1.0, covers, BGM, NDJSON / `__pace_f` / DOM fallback)
- [ ] 同源背景檢視器（`#dy_media_viewer=`）、常駐下載狀態列或失敗項目選擇性補救
  - Same-origin background viewer (`#dy_media_viewer=`), persistent download status bar, or selective failure recovery
- [ ] 懸浮介面、全螢幕跟隨掛載、內嵌 `⚙️` 設定抽屜、選配自動最高畫質、跨分頁已下載紀錄或右鍵解鎖
  - Floating UI, fullscreen reparenting, embedded `⚙️` settings drawer, opt-in auto-highest-quality, cross-tab downloaded history, or right-click unlock
- [ ] 簽名 CDN 保護、Magic Bytes 校驗、原型污染防護或安全性加固
  - Signed-CDN protection, Magic Bytes validation, prototype-pollution filtering, or security hardening
- [ ] 文件、治理規範或其他維護工作
  - Documentation, repository governance, or other maintenance work

## 3. 提交前檢查 / Pre-submission Checklist

- [ ] 確認**預設模式仍為 100% 純被動且相容 `bdms`**：未在載入／捲動／SPA 切換時新增自動 API 請求，保留 `disguiseAsNative` 與 `WeakMap` 零實例污染，未呼叫舊版 `byted_acrawler.frontierSign` 或以裸 `GM_xmlhttpRequest` 打詳情 API，未繞過私密／付費／未登入存取限制，且 `⚠️ 查API` 維持手動觸發、走 `pageWin.fetch`、5 秒冷卻與立即熔斷保護。
  - Verified **default mode remains 100% passive and `bdms`-compatible**: no automatic API calls added on load/scroll/SPA navigation, `disguiseAsNative` and `WeakMap` preserved, no legacy `byted_acrawler.frontierSign` or raw `GM_xmlhttpRequest` detail calls, no access-control bypasses, and `⚠️ 查API` stays manual via `pageWin.fetch` with 5s cooldown and circuit-breaker protection.

- [ ] 確認**零遙測與最小權限**：未引入第三方伺服器外連，且 `@connect` 僅限官方允許的 20 個抖音／位元組網域。
  - Verified **zero telemetry and minimal permissions**: no third-party servers added and `@connect` remains strictly limited to the 20 official Douyin/ByteDance domains.

- [ ] 確認相容 **Trusted Types CSP**：未引入 `DOMParser`、`innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write`、`eval` 或 `new Function`。
  - Verified **Trusted Types CSP compatibility**: no `DOMParser`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function` introduced.

- [ ] 確認維持純 **MIT Clean-Room 授權邊界**（未複製 GPL 或閉源腳本程式碼）、`normalizeSignedUrl` 維持單次掃描反跳脫且不破壞簽名網址、Magic Bytes 與 `>= 150MB` `GM_download` 分流完整、不從 `img[alt]` 讀取假日期、選配自動最高畫質維持預設關閉與狀態感知，且已通過語法檢查（`node --check .\douyin-passive-helper.user.js`）。
  - Verified pure **MIT clean-room boundary** (zero GPL or closed-source code copied), single-pass `normalizeSignedUrl` and signed-URL integrity preserved, Magic Bytes & `>= 150 MB` `GM_download` offloading intact, no fake dates read from `img[alt]`, opt-in auto-highest-quality default off and state-aware, and syntax check passed (`node --check .\douyin-passive-helper.user.js`).

- [ ] 確認檔案編碼為 **UTF-8（無 BOM）+ LF**，且未夾帶 `.html` 網頁檔、`Handoff*.md`、抖音 Cookie（`sessionid`、`ttwid`、`s_v_web_id`、`passport_csrf_token`、`msToken`）、個人 `sec_uid`／帳號名、匯出紀錄 JSON、媒體檔或硬編碼本機路徑（`C:\Users\...`）。
  - Verified all files use **UTF-8 (without BOM) + LF**, and no `.html` captures, `Handoff*.md`, Douyin cookies, personal `sec_uid`/handles, exported JSON backups, media files, or hardcoded local paths (`C:\Users\...`) are included.

- [ ] 若變更涉及公開文案，已維持全案統一使用「未登入」（非「免登入」），並視需要同步更新 `README.md`、`README.en.md` 與 `CHANGELOG.md`。
  - Verified terminology consistency (`未登入`) and updated `README.md`, `README.en.md`, and `CHANGELOG.md` as needed.

## 4. 其他說明 / Additional Notes

<!-- 如有測試環境（瀏覽器、腳本管理器版本）、Phase 2 實機驗證結果、已知限制或補充說明，請填寫於此。 -->

<!-- Include test environment details (browser, userscript manager version), Phase 2 live test results, known limitations, or additional notes here. -->
