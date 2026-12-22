# Contributors / 貢獻者名單

## Project Maintainer / 專案作者與維護者

- **Peter Tsai ([`@tsai82118`](https://github.com/tsai82118))**
  - 提出純被動設計哲學、實測整理抖音 PC 網頁端 DOM／API／簽名 CDN 防坑規範（Handoff v2）、制定 MIT Clean-room 開發邊界，並提供姊妹專案 [`bili-passive-helper`](https://github.com/tsai82118/bili-passive-helper)（v1.3.0）與 [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper) 作為設計基準與架構原型。
  - Project originator and maintainer; defined the passive-first philosophy, real-world Douyin PC web DOM/API/signed-CDN pitfall spec (Handoff v2), MIT clean-room boundaries, and provided [`bili-passive-helper`](https://github.com/tsai82118/bili-passive-helper) (v1.3.0) and [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper) as design baselines.

## AI Co-Authors & Engineering Assistants / AI 共同開發者

- **Google Gemini（AI 協作開發）**
  - 依據 Handoff v2 完成 `douyin-passive-helper.user.js`（v1.0.0）全量原創 Clean-room 實作，包含反偵測原生偽裝被動 Hook（`disguiseAsNative`＋私有 `WeakMap`）、NDJSON／`__pace_f` 平衡括號解析、雪花時間戳、完整度評分合併快取、Magic Bytes 校驗與大檔 `GM_download` 分流引擎、純前端 Android Motion Photo 1.0 二進位封裝器、純 DOM API 面板與 14 顆按鈕跨排設定抽屜，以及 14 項 Node.js 自動化單元測試驗證。
  - Implemented `douyin-passive-helper.user.js` (v1.0.0) clean-room from scratch per Handoff v2, including native-disguised passive hooks (`disguiseAsNative` + private `WeakMap`), NDJSON/`__pace_f` balanced-brace parsing, snowflake timestamps, completeness-scored merge cache, Magic Bytes verification & large-file `GM_download` offloading, pure-frontend Android Motion Photo 1.0 muxer, pure DOM API panel & 14-button settings drawer, and 14 Node.js automated unit tests.

- **Antigravity (Google DeepMind)**
  - 套用 `normalizeSignedUrl` 單次掃描反跳脫修正（防 CodeQL `js/double-escaping`／CWE-116）、統一轉為 UTF-8 無 BOM + LF 換行、將 `readme.md` 更正為大寫 `README.md`、執行語法／Trusted Types／隱私稽核，並對齊 `bili-passive-helper` 架構整理雙語說明與 GitHub 倉庫治理文件。
  - Applied the single-pass `normalizeSignedUrl` unescape fix (preventing CodeQL `js/double-escaping` / CWE-116), normalized encoding to UTF-8 without BOM + LF, fixed `README.md` casing, ran syntax/Trusted Types/privacy audits, and prepared bilingual documentation and GitHub repository governance files aligned with `bili-passive-helper`.

- **OpenCode / Meta Muse Ember 1.1**
  - 負責依據 `AGENTS.md` 進行發佈前最終檢核、SHA-256 Git 倉庫初始化、Commit／Push 推送與 GitHub Release 發佈作業。
  - Handles final pre-publish verification against `AGENTS.md`, SHA-256 Git repository initialization, commit/push workflows, and GitHub release publishing.

> **Attribution Note:** AI-assisted commits in this repository may include the following trailers for transparent attribution and GitHub UI recognition (use only trailers matching the tools that actually contributed to a given commit):
> - `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
> - `Co-authored-by: gemini-cli[bot] <218312386+gemini-cli[bot]@users.noreply.github.com>`
> - `Co-authored-by: Antigravity (Google DeepMind) <noreply@google.com>`
> - `Co-authored-by: opencode-agent[bot] <219766164+opencode-agent[bot]@users.noreply.github.com>`
> - `Co-authored-by: Meta Muse Ember 1.1 <noreply@meta.ai>`

## Architectural Lineage, Ecosystem & License Boundary Audit / 專案關聯與授權邊界稽核

| 專案 / 規範 / 工具 (Project / Spec / Tool) | 關聯性質 (Relationship) | 是否含其程式碼 (Vendored Code) | 授權影響 (License Impact) |
| :--- | :--- | :--- | :--- |
| **[tsai82118/bili-passive-helper](https://github.com/tsai82118/bili-passive-helper)** | 姊妹專案與直接設計基準（純被動優先、零 `innerHTML` 深色毛玻璃 UI、自癒跨排佈局、同源背景檢視器） | 同作者架構延伸 | 同為純 **MIT License** |
| **[tsai82118/wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)** | 原始純被動架構原型 | 同作者架構延伸 | 同為純 **MIT License** |
| **[DouyinEX](https://greasyfork.org/zh-TW/scripts/604406)** | 思路啟發（`@run-at document-start` 原生保護、`WeakMap`、RSC `__pace_f`、全螢幕掛載） | ❌ 無（No code vendored） | 同為 MIT，且未複製程式碼 |
| **[抖音网页版增强](https://greasyfork.org/zh-TW/scripts/609149)** | 思路啟發（直播小窗排除、直播／廣告辨識、狀態感知清晰度切換） | ❌ 無（No code vendored） | 同為 MIT，且未複製程式碼 |
| **[抖音下载·集百家所长](https://greasyfork.org/zh-TW/scripts/610695)** | 思路啟發（豎屏短邊正規化、NDJSON 解析、完整度評分合併、Motion Photo 封裝） | ❌ 無（No code vendored） | 同為 MIT，且未複製程式碼 |
| **[Douyin Video Downloader](https://greasyfork.org/zh-TW/scripts/571775)** (`wzzhaoyi` / `CaoCuong2404`) | 僅參考公開介面行為概念（多類 Feed 回應結構差異與彈窗焦點判定方向） | ❌ 零程式碼引用（Zero GPL code vendored） | 不受 GPL-3.0 傳染，本專案維持純 **MIT License** |
| **[Android Motion Photo Format 1.0](https://developer.android.com/media/platform/motion-photo-format)** & **[Adobe XMP Specification](https://www.adobe.com/devnet/xmp.html)** | 開放格式規範依據（`APP1`／`GCamera:MotionPhoto`／`Container:Directory` 封裝） | ❌ 無（依規範獨立實作） | 無影響（Open spec only） |
| **[yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)** | 生態系工具啟發（乾淨網址封存工作流） | ❌ 無（No code vendored） | 無影響（Unlicense / external tool） |

- **授權純淨聲明 / Clean-Room License Statement**:
  - 本專案以純 **MIT License** 發佈，全部程式碼皆依公開 API 欄位與實測 DOM 進行 Clean-room 原創撰寫，不包含任何 GPL（如 `Douyin Video Downloader`）或閉源第三方專案程式碼。
  - This project is released under pure **MIT License** with zero GPL or closed-source third-party code copied or vendored; every module is independently written clean-room in vanilla JavaScript from public API fields and observed DOM behavior.
