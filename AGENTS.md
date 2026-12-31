# Project Agent Guidelines

## Mandatory Pre-Commit Audit (Anti-Drift Gate)
Before reporting a task as complete or creating a commit, you MUST perform all checks below:
1. Re-read every numbered requirement in the user's prompt one by one.
2. Run `git diff` (and `git status`) and map each requirement to the exact file and line range changed. If any requirement was skipped or only partially edited, fix it before proceeding.
3. Never weaken or bypass the core security & safety guardrails listed below.
4. Run syntax, encoding, and privacy checks before committing (`node --check .\douyin-passive-helper.user.js`, UTF-8 without BOM + LF verification, and sensitive-string scan) and report exact pass/fail output.

## Repository-Specific Guardrails
- **Encoding & Line Endings:**
  - All text files (`.user.js`, `.md`, `.yml`, `.gitignore`, `LICENSE`): **UTF-8 without BOM + LF**.
- **Remote Git Object Format:**
  - The remote repository (`https://github.com/tsai82118/douyin-passive-helper`) uses **SHA-256** object format. Initialize local clones/repos with `git init --object-format=sha256 -b main` and verify `git rev-parse --show-object-format` outputs `sha256`.
- **Passive-First & Account Safety:**
  - NEVER add automatic or background Douyin API requests on page load, scroll, or SPA navigation.
  - NEVER export or transmit Douyin cookies (`sessionid`, `sessionid_ss`, `ttwid`, `s_v_web_id`, `passport_csrf_token`, `odin_tt`, `UIFID_TEMP`, `msToken`).
  - NEVER bypass private, followers-only, paid/member-only, or login-gated content access controls.
  - NEVER call legacy `byted_acrawler.frontierSign` to fill `&a_bogus=`, NEVER call `/aweme/v1/web/aweme/detail/` via raw `GM_xmlhttpRequest`, and NEVER auto-redirect or hijack `history.back()`.
  - Preserve `disguiseAsNative` (non-enumerable `toString()` and `.name`) and private `WeakMap` zero-instance-pollution on `fetch`/`XHR` passive hooks for coexistence with Douyin `bdms`/`sdk-glue.js`.
  - Keep `⚠️ 查API` strictly manual-only via `pageWin.fetch` (`credentials: 'include'`), with per-item deduplication, 5s cooldown, live-room skip, and immediate circuit-breaker protection on HTTP `401`/`403`/`429`, empty responses, non-JSON/challenge pages (`captcha`, `verify`, `argus`, `安全验证`, `安全驗證`), or JSON risk signals (`verify_data` or non-zero `status_code` with risk keywords).
- **Zero Telemetry & Minimal `@connect`:**
  - NEVER add developer backends, analytics, or wildcard `@connect *`. Keep `@connect` strictly limited to the 20 official Douyin/ByteDance CDN domains in `douyin-passive-helper.user.js` (`douyin.com`, `*.douyin.com`, `douyinvod.com`, `*.douyinvod.com`, `zjcdn.com`, `*.zjcdn.com`, `douyinpic.com`, `*.douyinpic.com`, `byteimg.com`, `*.byteimg.com`, `bytedance.com`, `*.bytedance.com`, `365yg.com`, `*.365yg.com`, `snssdk.com`, `*.snssdk.com`, `amemv.com`, `*.amemv.com`, `iesdouyin.com`, `*.iesdouyin.com`).
- **Trusted Types CSP Compliance & Viewer Security:**
  - NEVER introduce `DOMParser`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function` in `douyin-passive-helper.user.js`.
  - Keep `#dy_media_viewer=` restricted strictly to `https://` URLs, clear any `createDownloadStatusReporter` heartbeat intervals in `finally`, and preserve `FORBIDDEN_RECORD_KEYS` prototype-pollution filtering on storage & JSON import.
- **Signed URL Integrity, Media Safety & Privacy Hygiene:**
  - Preserve `normalizeSignedUrl` signed-URL protection (single-pass escape decoding only; NEVER strip `~tplv-...`, NEVER drop query parameters, NEVER `decodeURIComponent` `%2F`, NEVER swap CDN hosts, NEVER append cache-busting parameters like `download_timestamp`).
  - Preserve Magic Bytes validation (`validateAndDetectVideoBlob`, `validateAndDetectImageBlob`, `validateAndDetectAudioBlob`) and `>= 150MB` / unknown-size `ratio=default` `GM_download` streaming OOM offloading.
  - NEVER read post dates from `img[alt]`; keep the `API create_time -> BigInt snowflake -> DOM .video-create-time` priority chain.
  - Keep opt-in `dy_auto_highest_quality_v1` default OFF, state-aware, skipping VIP/login-gated options, deferred when `document.hidden`, and yielding to manual user clicks.
  - Maintain pure MIT clean-room license boundary: NEVER copy or vendor code from GPL-3.0 scripts (e.g., `Douyin Video Downloader` / GreasyFork #571775) or closed-source scripts.
  - Keep filenames sanitized and capped at `MAX_FILENAME_LEN` (160 chars).
  - Keep Traditional Chinese wording consistent (`未登入`, not `免登入`).
  - NEVER commit local `.html` / SingleFile captures, local handoff docs (`Handoff*.md`), Douyin cookies, personal `sec_uid`/handles, exported record JSONs, downloaded media, or hardcoded local paths (`C:\Users\...`).

## Git Commit & Attribution Rules
- NEVER modify `git config user.name` or `git config user.email`.
- NEVER invent unverified `@users.noreply.github.com` addresses.
- Append ONLY the git trailer(s) matching the tool/harness actually contributing to that commit (separated by a blank line at the end of the commit message).
- NEVER copy unrelated tools' trailers from the reference table into a commit unless they actually contributed or the user explicitly specifies them.

### Approved Trailer Reference (Use ONLY Applicable Identities)
- **Gemini Code Assist / Web Architecture & Code Collaboration**:
  Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
- **Gemini CLI**:
  Co-authored-by: gemini-cli[bot] <218312386+gemini-cli[bot]@users.noreply.github.com>
- **Antigravity (Google DeepMind)**:
  Co-authored-by: Antigravity (Google DeepMind) <noreply@google.com>
- **OpenCode (Meta Muse Ember 1.1)**:
  Co-authored-by: opencode-agent[bot] <219766164+opencode-agent[bot]@users.noreply.github.com>
  Co-authored-by: Meta Muse Ember 1.1 <noreply@meta.ai>
- **DeepSeek V4.1 Flash 1214 (OpenCode)**:
  Co-authored-by: DeepSeek V4.1 Flash 1214 <noreply@deepseek.com>
- **OpenAI Codex (Local CLI / Connector)**:
  Co-authored-by: chatgpt-codex-connector[bot] <199175422+chatgpt-codex-connector[bot]@users.noreply.github.com>
