# Security Policy

# 安全性政策

## 1. Scope of This Repository / 本專案的安全維護範圍

本專案僅維護 **`douyin-passive-helper.user.js` 瀏覽器腳本本體與相關文件**。本專案不負責修復抖音（Douyin）平台、瀏覽器、腳本管理器（Tampermonkey / Violentmonkey）或 yt-dlp 本身的安全漏洞。

This repository maintains **the `douyin-passive-helper.user.js` userscript and its documentation only**. It is not responsible for fixing security vulnerabilities in Douyin, web browsers, userscript managers (Tampermonkey / Violentmonkey), or yt-dlp.

### 1.1 請回報給本專案的安全性問題 / Report to This Repository

以下類型的安全問題屬於本專案的維護範圍：

The following security issues fall within the scope of this repository:

- **DOM / XSS、Trusted Types 與 Hash 檢視器注入風險：** 網頁內容或 `#dy_media_viewer=` 參數未經嚴格驗證／以純文字建構，導致指令碼注入、任意 protocol 導向（非 `https://`）或 CSP 違規。
  - **DOM / XSS, Trusted Types, and hash-viewer injection risks:** Untrusted page data or `#dy_media_viewer=` payloads handled unsafely in the DOM or allowing non-`https://` target URLs.
- **原型污染與本機儲存安全：** `parseSafeStoreObj` 或 JSON 匯入流程未能過濾 `FORBIDDEN_RECORD_KEYS`（`__proto__`、`constructor`、`prototype`）。
  - **Prototype pollution and local storage safety:** `parseSafeStoreObj` or JSON import paths failing to filter `FORBIDDEN_RECORD_KEYS` (`__proto__`, `constructor`, `prototype`).
- **權限越界與資料外洩：** 非預期的外部網路連線、20 網域 `@connect` 白名單繞過、非預期外傳抖音 Cookie（如 `sessionid`、`sessionid_ss`、`ttwid`、`s_v_web_id`、`passport_csrf_token`、`msToken`），或本機敏感資料外洩。
  - **Privilege or data leakage:** Unexpected outbound requests, bypassing the 20-domain `@connect` whitelist, unintended credential/cookie transmission (`sessionid`, `sessionid_ss`, `ttwid`, `s_v_web_id`, `passport_csrf_token`, `msToken`), or exposure of local stored data.
- **手動 API 熔斷失效：** `⚠️ 查API` 在未經使用者主動點擊下自動觸發、繞過 `pageWin.fetch`，或遇 HTTP `401/403/429`、空回應、非 JSON／驗證碼頁面或 JSON 風控訊號時未能正確熔斷。
  - **Manual API guardrail bypasses:** `⚠️ 查API` firing without explicit user action, bypassing `pageWin.fetch`, or failing to trip the circuit breaker on HTTP `401/403/429`, empty/non-JSON/captcha responses, or JSON risk signals.
- **檔名清理與路徑安全漏洞：** 惡意作者名稱、ID 或副檔名未能正確清理與限制長度（`MAX_FILENAME_LEN`），造成儲存檔名異常或路徑遍歷字元殘留。
  - **Filename sanitization flaws:** Adversarial creator names, IDs, or extensions bypassing sanitization or length caps (`MAX_FILENAME_LEN`).

### 1.2 請直接回報上游的安全性問題 / Report Upstream Vulnerabilities

若漏洞源自上游工具或平台本身，請優先通報對應上游安全團隊：

Security vulnerabilities originating in upstream tools or platforms should be reported to their respective security teams:

- **ByteDance Security Center:** https://security.bytedance.com/
- **Tampermonkey Security:** https://github.com/Tampermonkey/tampermonkey/security
- **Violentmonkey Security:** https://github.com/violentmonkey/violentmonkey/security
- **yt-dlp Security:** https://github.com/yt-dlp/yt-dlp/security

## 2. Reporting a Vulnerability / 漏洞回報方式

**請勿在公開 Issues、Discussions 或 Pull Requests 揭露尚未修復的安全漏洞細節、概念驗證程式碼或可直接利用的攻擊方式。**

**Please do not disclose details of unpatched security vulnerabilities, proof-of-concept exploits, or directly exploitable payloads in public Issues, Discussions, or Pull Requests.**

本專案使用 GitHub Private Vulnerability Reporting 接收私下漏洞回報：

This project uses GitHub Private Vulnerability Reporting for confidential disclosures:

1. 前往本倉庫的 **Security → Advisories**。
2. 選擇 **Report a vulnerability**。
3. 提供漏洞影響範圍、受影響版本、重現步驟與建議修補方向。

1. Navigate to this repository's **Security → Advisories** page.
2. Select **Report a vulnerability**.
3. Include the vulnerability's impact, affected versions, reproduction steps, and suggested remediation if available.

**請務必從回報內容與日誌中移除所有抖音 Cookie（`sessionid`、`sessionid_ss`、`ttwid`、`s_v_web_id`、`passport_csrf_token`、`odin_tt`、`UIFID_TEMP`、`msToken`）、私密作品 URL 及個人敏感資訊。**

**Always redact all Douyin cookies (`sessionid`, `sessionid_ss`, `ttwid`, `s_v_web_id`, `passport_csrf_token`, `odin_tt`, `UIFID_TEMP`, `msToken`), private URLs, and personal data from reports and logs.**

所有回報均會由維護者盡力審查與調查，但本專案不保證特定的回應或修復時限。

All reports will be reviewed and investigated by the maintainer on a best-effort basis. No specific response or remediation timeframe is guaranteed.

## 3. Supported Versions / 支援版本

本專案僅以 `main` 分支最新發佈版本作為安全修復支援目標：

Security fixes are provided on a best-effort basis for the latest released version on `main` only:

| Version | Support status |
| --- | --- |
| Latest (`1.0.x` / `main`) | Supported on a best-effort basis |
| Older versions | Not supported |

建議使用者始終透過最新版本的 `douyin-passive-helper.user.js` 保持更新。

Users are encouraged to stay updated with the latest release of `douyin-passive-helper.user.js`.

---

Thank you for helping keep this project and its users safe.

感謝你協助維護本專案及使用者的安全。
