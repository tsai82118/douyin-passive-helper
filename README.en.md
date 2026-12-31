[繁體中文](https://github.com/tsai82118/douyin-passive-helper/blob/main/README.md) | [English](https://github.com/tsai82118/douyin-passive-helper/blob/main/README.en.md)

# Douyin Passive Media Helper (`douyin-passive-helper`)

A **100% local, passive-by-default, zero-telemetry** Douyin PC web helper UserScript for watermark-free HD videos, lossless original photos, Live Photos (separate or Android Motion Photo 1.0), covers, original audio/BGM, and clean URLs.

Built on the sister architecture of [`bili-passive-helper`](https://github.com/tsai82118/bili-passive-helper) (MIT) and [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper) (MIT). Because Douyin Web serves **watermark-free, muxed progressive MP4 streams**—while external CLI tools like `yt-dlp` frequently break on `a_bogus`/`uifid` signing changes—this script elevates **one-click browser direct saving of watermark-free highest-quality videos** to a first-class primary action alongside lossless photo albums, Live Photos, covers, BGM, and clean URL copying.

---

## One-Click Install

Recommended with **[Tampermonkey](https://www.tampermonkey.net/)** or the open-source userscript manager **[Violentmonkey](https://github.com/violentmonkey/violentmonkey)** (with `GM_xmlhttpRequest`, `GM_download`, `GM_openInTab`, `GM_addValueChangeListener`, and `window.onurlchange` enabled):

👉 **[Install Latest (`douyin-passive-helper.user.js`)](https://raw.githubusercontent.com/tsai82118/douyin-passive-helper/main/douyin-passive-helper.user.js)**

> Single plain-text `.user.js` file with zero compiled binaries or external build dependencies—easy to audit line by line before installing.

---

## Requirements

- **Browser**: Firefox (including dark mode and Xray Vision / `unsafeWindow` compatibility), Chrome, or Edge with Tampermonkey or Violentmonkey installed.
- **yt-dlp** (optional companion): Use alongside **`🔗 複製乾淨網址`** for archival tracking of clean `/video/<id>` or `/note/<id>` URLs. This script **never exports or transmits browser cookies**; for watermark-free HD video downloads on Douyin, prefer the script's built-in direct save button.

---

## Supported Pages & Features

Active scope: `https://www.douyin.com/*` (automatically excludes `https://live.douyin.com/*` and `https://creator.douyin.com/*`).

- **First-Class Watermark-Free HD Video Direct Save**
  - Merges `video.bit_rate[]` (primary) and `video.play_addr` (secondary) while **excluding `video.download_addr` as a primary source** (frequently watermarked).
  - Ranks streams by **short-side resolution** (portrait `1080×1920` accurately labeled `1080P`, `2160×3840` labeled `4K`) → `bit_rate` → `data_size` (ignoring `quality_type`).
  - Switch between three quality preferences in **`⚙️`**: `H.264 優先` (default, best compatibility), `最高碼率(含HEVC)`, and `無浮水印原畫` (`ratio=default` via `video.play_addr.uri`).
- **Passive Network Interception, Anti-Detection & SSR/DOM Fallbacks**
  - Installs passive `fetch` and `XMLHttpRequest` listeners at `@run-at document-start` with `disguiseAsNative` (`[native code]` non-enumerable `toString()` / `.name`) and private `WeakMap` zero-instance-pollution for smooth coexistence with Douyin's `bdms` / `sdk-glue.js`—never mutating request URLs, headers, or parameters.
  - Covers feed, follow, familiar, module/channel, post, detail, favorite, collection, history, mix, related, search (including streaming NDJSON `/search/stream` with optional `data:` prefix stripping), and profile endpoints with bounded traversal (depth `<= 8`, node budget `<= 120000`).
  - Maintains a completeness-scored merge cache (`AwemeRecord`, capped at `300` entries) so richer payloads upgrade existing records without losing missing fields (`sec_uid`, `create_time`, Live tracks).
  - Scans SSR payloads passively via balanced-brace extraction on `pageWin.__pace_f`, plus `#RENDER_DATA`, `#__UNIVERSAL_DATA_FOR_REHYDRATION__`, and `#__NEXT_DATA__`.
  - Active-container DOM fallback (prioritizing visible `[data-e2e="feed-active-video"][data-e2e-vid]` inside `[data-e2e="modal-video-container"]`) with strict `idOK` validation, live-preview exclusion (`.LivePlayer_Preview`, `feed-live`, `__pre_create_player__`), true-live (`LIVE`) and ad (`AD`) detection, profile-grid idle auto-collapse (`DY ⬇`), hover preview, and modal auto-expand.
- **Lossless Photos, Dual-Mode Live Photos, Covers & Original BGM**
  - Strictly separates `url_list` (default watermark-free priority, with same-asset `origin_cover` `~noop` lossless upgrade) from `download_url_list` (fallback only by default; opt-in `允許含浮水印` toggle in **`⚙️`** for ultra-tall image comparison), ranking clean `~noop` → clean non-resized `.jpeg`/`.jpg`/`.png` → clean `.heic`/`.avif`/`.webp` while keeping the entire signed fallback chain.
  - Two Live Photo save modes (configurable in **`⚙️`**):
    - **`分離保存 (圖+MP4)`** (default): Saves still image and `_pN_live.mp4` separately for maximum desktop/iOS/archival compatibility.
    - **`Android Motion Photo (.jpg)`**: Pure-frontend muxer that inserts a standard `APP1 (0xFF 0xE1)` XMP segment (with `GCamera:MotionPhoto="1"` and exact `Container:Directory` `Item:Length`) right after `SOI` (or JFIF `APP0`) and appends the MP4 bytes (non-JPEG stills are automatically converted via offscreen Canvas at quality 0.95).
  - Also saves covers (`origin_cover` → `cover` → `cover_original_scale` → `dynamic_cover`) and original audio/BGM (`music.play_url` → `music.extra` `original_song_url`).
- **Signed CDN Protection, Magic Bytes Verification & Large-File Offloading**
  - Single-pass callback unescaping in `normalizeSignedUrl` (preventing double-unescaping); **never strips `~tplv-...`, never drops query parameters, never decodes `%2F`, never swaps CDN hosts, and never appends cache-busters**.
  - Prioritizes `zjcdn.com` and `www.douyin.com/aweme/v1/play/`, placing `*.douyinvod.com` (which occasionally returns 403 or 238B HTML error pages masquerading as `video/mp4`) as fallback.
  - Always attaches `Referer: https://www.douyin.com/`, validates Magic Bytes and corrects extensions dynamically for video (`ftyp`/EBML, `> 4096B`), image (JPEG/PNG/GIF/WEBP/HEIC/AVIF), and audio (ID3/AAC/M4A/OGG/FLAC/WAV).
  - Automatically switches videos **`>= 150 MB` or unknown-size `ratio=default` originals** to `GM_download` disk streaming to prevent browser OOM.
- **Same-Origin Background Viewer (`#dy_media_viewer=`)**
  - **`🖼️ 背景開原圖`** / **`背景開封面`** opens same-origin `#dy_media_viewer=` tabs (`https://` URLs only), halting Douyin's SPA at `document-start`, fetching with `Referer`, verifying Magic Bytes, and offering **fit ↔ 1:1 zoom**, **`Ctrl+S` filename-preserved saving**, **`H` toolbar toggle**, **copy URL**, and **reload**.
- **Persistent Download Status Bar & Selective Failure Recovery**
  - Shows progress bar, adaptive units (`B`/`KB`/`MB`/`GB`), sliding-window speed, CDN wait timer, and final summary (bytes, elapsed time, average speed).
  - Lists failed items accurately with **`🔄 重試失敗項目`** and (for separate photo/live items) **`🖼️ 背景開啟失敗項目`** recovery buttons.
- **Opt-In State-Aware Auto-Highest-Quality (Off by Default)**
  - Toggle via **`🎬 自動最高畫質:關` / `開`** or the menu; targets `.xgplayer-playclarity-setting`, skips VIP/login-gated tiers, defers when `document.hidden`, and yields immediately to manual user clicks.
- **Embedded `⚙️` Settings Drawer, Cross-Tab Memory & Pure DOM API UI**
  - 100% pure DOM API (`document.createElement` + `textContent`, zero `innerHTML`, Trusted Types CSP safe), dark glassmorphic theme (`#fe2c55` / `#25f4ee`), draggable position memory, double-click reset, and **fullscreen auto-reparenting**.
  - **`⚙️`** configures video quality preference, image watermark strategy, Live Photo mode, auto-collapse seconds (default `0s` disabled, custom `0`–`600`s), and visibility, within-row ordering (`↑`/`↓`), and cross-row moves (`↓二排`/`↑一排`) for all **14 action buttons** with self-healing storage.
  - Tracks up to `3,000` downloaded entries locally with **`GM_addValueChangeListener` cross-tab sync** and prototype-pollution-safe JSON export/merge-import.
- **Optional Manual API Lookup (`⚠️ 查API`)**
  - Strictly manual; **never calls legacy `byted_acrawler.frontierSign` or bare `GM_xmlhttpRequest`**. Routes solely through `bdms`-wrapped `pageWin.fetch` (`credentials: 'include'`) with a **5-second cooldown, per-item dedupe, live-room skip, and immediate circuit breaker** on HTTP `401/403/429`, empty/non-JSON/captcha responses, or JSON risk signals.

---

## Button & Menu Reference

> [!TIP]
> The table below lists the default two-row order. Click **`⚙️`** on the panel title bar (or use the userscript manager menu) anytime to toggle visibility, reorder within a row, or move any of the 14 action buttons across rows.

| Button | Description |
| :--- | :--- |
| **`🔗 複製乾淨網址`** | Copies a clean, tracking-free URL (`https://www.douyin.com/video/<id>` or `/note/<id>`). |
| **`👤 作者主頁`** | Copies the creator's clean profile URL (`https://www.douyin.com/user/<sec_uid>`). |
| **`✓ 標記已下載`** / **`✓ 已標記`** | Manually marks the current `aweme_id` in local downloaded history (up to 3,000 entries, synced across tabs). |
| **`📋 格式`** | Copies a full diagnostic report (all `bit_rate` gears, short-side resolution, codec, bitrate, nodes, photos, Live clips, cover, and BGM). |
| **`⚠️ 查API`** | *Advanced / Manual*: Single detail API lookup via `pageWin.fetch` (5s cooldown + dedupe + circuit breaker; shows `✓ 已就緒` when ready or `⛔ 已熔斷` if tripped). |
| **`💾 另存影片 (畫質)`** | *Primary action*: Direct-saves the watermark-free highest-quality video for your chosen preference (`>= 150 MB` or unknown-size originals use `GM_download`). |
| **`🖼️ 背景開原圖`** / **`開封面`** | Opens all lossless photos or the cover inside same-origin `#dy_media_viewer=` background tabs. |
| **`🖼️ 另存封面`** | Shown on videos; saves the highest-priority cover image (`_cover`). |
| **`💾 另存全部照片`** | Shown on photo posts; batch-saves all signed originals (highlighted `⭐` at 5+ images). |
| **`🎞️ 另存 Live`** / **`Motion`** | Shown when Live Photos exist; saves separate MP4 clips or pure-frontend Android Motion Photo `.jpg` files. |
| **`📦 全部另存`** | Shown when 2+ media items exist; sequentially saves video/cover/photos/Live (or Motion Photo) and BGM. |
| **`🎵 另存原聲`** | Shown when original audio/BGM exists; validates Magic Bytes and saves (`_audio`). |
| **`🎬 自動最高畫質:關`** / **`開`** | Shown during video playback; toggles opt-in state-aware auto-highest-quality (default OFF; skips VIP/login-gated tiers). |
| **`🔓 右鍵解鎖:開`** / **`🔒 關`** | Toggles image/video right-click and drag unlock (default ON; turn off to restore Douyin's player context menu). |

> [!NOTE]
> **Behavior Notes:**
> 1. **Auto-Highest-Quality (Off by Default)**: Picks the highest non-VIP/non-login clarity tier on new videos and immediately yields if you manually click the player's clarity menu.
> 2. **Right-Click Unlock vs. Player Context Menu (On by Default)**: Capture-phase propagation blocking shows the browser's native menu, overriding Douyin's player menu. Click **`🔓 右鍵解鎖:開`** to switch it off anytime.
> 3. **Auto-Collapse (Default `0s` Disabled)**: Disabled by default to avoid collapsing repeatedly while scrolling short videos. Customize `0`–`600` seconds anytime inside **`⚙️`**.

### Userscript Manager Menu Commands (`GM_registerMenuCommand`)

- **Save & Copy**: Save watermark-free video, copy clean URL, copy author profile URL, batch save photos, open photos/cover in background viewer, batch save Live/Motion Photo, save cover, save original audio/BGM, save all media.
- **History & Diagnostics**: Mark/clear current item downloaded, copy full diagnostic report, manual single API lookup (5s cooldown + circuit breaker).
- **UI & Settings**: Open settings drawer, toggle auto-highest-quality (default OFF), toggle right-click unlock, export/merge-import/inspect-clear downloaded history JSON, reset floating panel position (top-right; also via header double-click).

---

## Filename Convention & Configuration

All media follow a unified date-stamped filename format. **Post date priority is `API create_time` → `BigInt` snowflake timestamp (`Number(BigInt(awemeId) >> 32n) * 1000`) → DOM `.video-create-time`** (never read fake dates from `img[alt]`):

```text
Video         : Douyin_author_20261222_7xxxxxxxxxxxx.mp4
Single photo  : Douyin_author_20261222_7xxxxxxxxxxxx.jpg
Multi-photo   : Douyin_author_20261222_7xxxxxxxxxxxx_p1.jpg
Live separate : Douyin_author_20261222_7xxxxxxxxxxxx_p1_live.mp4
Motion Photo  : Douyin_author_20261222_7xxxxxxxxxxxx_p1_live.jpg
Cover         : Douyin_author_20261222_7xxxxxxxxxxxx_cover.jpg
Audio / BGM   : Douyin_author_20261222_7xxxxxxxxxxxx_audio.mp3
```

- Filenames are sanitized and capped at `160` characters (`MAX_FILENAME_LEN`).
- Default constants at the top of `douyin-passive-helper.user.js`:

```javascript
const MEDIA_SAVE_AS_DIALOG = false;             // false = save directly to Downloads; true = prompt per file
const PHOTO_RECOMMEND_THRESHOLD = 5;            // Highlight batch save at 5+ photos
const MAX_FILENAME_LEN = 160;                   // Max filename length
const MAX_DOWNLOADED_RECORDS = 3000;            // Max downloaded markers (oldest evicted)
const MAX_AWEME_CACHE_SIZE = 300;               // Max in-memory aweme records
const LARGE_VIDEO_BYTES_THRESHOLD = 150 * 1024 * 1024; // Stream >=150 MB or unknown-size originals via GM_download
const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 0;       // Default disabled (configurable 0-600s in ⚙️)
const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;        // Max custom auto-collapse duration in seconds
```

---

## Permissions & Privacy Transparency

This script has **no developer backend, no analytics, and no telemetry**. All preferences and records remain strictly local in your userscript manager storage (namespace `local.douyin.media`):

- **Storage keys (`GM_getValue` / `GM_setValue` / `GM_addValueChangeListener`)**:
  - `dy_downloaded_v1` (up to 3,000 downloaded markers, cross-tab synced)
  - `dy_panel_pos_v1` (panel coordinates)
  - `dy_btn_layout_v1` (14-button visibility & cross-row order)
  - `dy_unlock_rightclick_v1` (right-click unlock, default `true`)
  - `dy_video_quality_pref_v1` (`h264` / `best` / `original`)
  - `dy_image_watermark_pref_v1` (`clean` / `allow_watermarked`)
  - `dy_live_save_mode_v1` (`separate` / `motion_photo`)
  - `dy_auto_highest_quality_v1` (opt-in auto-highest-quality, default `false`)
  - `dy_video_auto_collapse_ms_v1` (auto-collapse timeout in ms, default `0`)
- **Other `@grant` permissions**:
  - `GM_registerMenuCommand`: Registers menu commands.
  - `GM_setClipboard`: Copies clean URLs, author links, diagnostic reports, and JSON backups.
  - `GM_openInTab`: Opens same-origin `#dy_media_viewer=` viewer tabs.
  - `GM_download` / `GM_xmlhttpRequest`: `Referer`-bearing media downloads and large-file disk streaming.
  - `unsafeWindow`: Passive `fetch`/`XHR` observation, `__pace_f` scanning, and `bdms`-wrapped `pageWin.fetch` on manual `⚠️ 查API`.
  - `window.onurlchange`: Reacts to SPA route transitions.
- **`@connect` whitelist (20 domains, never `@connect *`)**:
  `douyin.com`, `*.douyin.com`, `douyinvod.com`, `*.douyinvod.com`, `zjcdn.com`, `*.zjcdn.com`, `douyinpic.com`, `*.douyinpic.com`, `byteimg.com`, `*.byteimg.com`, `bytedance.com`, `*.bytedance.com`, `365yg.com`, `*.365yg.com`, `snssdk.com`, `*.snssdk.com`, `amemv.com`, `*.amemv.com`, `iesdouyin.com`, `*.iesdouyin.com`.

---

## Risk Notice & Disclaimer

- This is an independent third-party open-source project unaffiliated with Douyin (Beijing Microlive Vision Technology Co., Ltd. / ByteDance); passive interception does not constitute platform authorization or guarantee compliance with all platform terms.
- This script does not—and does not attempt to—bypass private, followers-only, paid/member-only, or login-gated access controls. Users are solely responsible for copyright and lawful use of downloaded media.
- No guarantee is made against account risk checks, challenges, or restrictions—especially when manually clicking **`⚠️ 查API`**. Always redact `sessionid`, `ttwid`, `s_v_web_id`, `passport_csrf_token`, `msToken`, and personal details before sharing `📋 格式` reports or exported JSON files.
- See **[LEGAL_NOTICE.md](https://github.com/tsai82118/douyin-passive-helper/blob/main/LEGAL_NOTICE.md)** for full terms and disclaimer.

---

## Live Verification Checklist (Phase 2)

- [ ] Confirm `disguiseAsNative` hooks coexist with `bdms` in Firefox with target APIs returning HTTP 200.
- [ ] Verify `/note/<id>` photo modal and standalone detail page API interception plus DOM fallback originals.
- [ ] Test `motion_photo` `.jpg` playback in Android Gallery / Google Photos and `>= 150 MB` `GM_download` streaming.
- [ ] Test opt-in `🎬 自動最高畫質` state awareness and manual-override yielding across clarity options.

---

## 🤝 Contributions, Credits & Acknowledgments

See **[CONTRIBUTORS.md](https://github.com/tsai82118/douyin-passive-helper/blob/main/CONTRIBUTORS.md)** for role details and the license boundary audit:

### Author & Maintainer

- **[@tsai82118](https://github.com/tsai82118)** — Passive-first design philosophy, real-world Douyin PC web DOM/API/signed-CDN pitfall spec (Handoff v2), MIT clean-room boundaries, and `bili-passive-helper` (v1.3.0) reference baseline.

### AI Co-Development

- **Google Gemini (AI Coding Assistant)** — Full clean-room implementation of `douyin-passive-helper.user.js` (v1.0.0) per Handoff v2, including native-disguised passive hooks, NDJSON/`__pace_f` balanced-brace parsing, snowflake timestamps, completeness-scored merge cache, Magic Bytes verification & large-file offloading, pure-frontend Android Motion Photo 1.0 muxer, pure DOM API panel/settings drawer, and automated unit tests.
- **Antigravity (Google DeepMind)** — Applied pre-publish single-pass escape hygiene and LF conversion, ran syntax/Trusted Types/privacy audits, and prepared bilingual documentation & GitHub governance templates modeled on `bili-passive-helper`.
- **OpenCode / Meta Muse Ember 1.1** — Handles final pre-publish audit against `AGENTS.md`, SHA-256 Git repository initialization, commit/push workflows, and GitHub release publishing.

### Acknowledgments & Inspiration

This project is released under the **MIT License** as an original clean-room implementation written from public API fields and observed DOM behavior, with zero GPL or closed-source code copied. We gratefully acknowledge the following open-source projects and specifications for inspiring engineering ideas:

- **[bili-passive-helper](https://github.com/tsai82118/bili-passive-helper)** (MIT, `tsai82118`) — Sister project providing the passive-first architecture, zero-`innerHTML` dark glass UI, self-healing cross-row layout, same-origin viewer, and local memory patterns.
- **[wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)** (MIT, `tsai82118`) — Original passive-first architectural prototype.
- **[DouyinEX](https://greasyfork.org/zh-TW/scripts/604406)** (MIT) — Inspired `@run-at document-start` native protection, `WeakMap` tracking, RSC `__pace_f` parsing, and fullscreen panel reparenting.
- **[抖音网页版增强](https://greasyfork.org/zh-TW/scripts/609149)** (MIT) — Inspired live-preview exclusion, live/ad detection, and state-aware clarity switching patterns.
- **[抖音下载·集百家所长](https://greasyfork.org/zh-TW/scripts/610695)** (MIT) — Inspired portrait short-side normalization, streaming NDJSON parsing, completeness-scored cache upgrades, and Android Motion Photo packaging.
- **[Douyin Video Downloader](https://greasyfork.org/zh-TW/scripts/571775)** (GPL-3.0, by `wzzhaoyi` / `CaoCuong2404`) — Inspired awareness of differing Feed response shapes and modal focus detection (public interface concepts only; zero GPL code included).
- **[Tampermonkey](https://www.tampermonkey.net/) / [Violentmonkey](https://violentmonkey.github.io/)** — Userscript managers providing `GM_xmlhttpRequest`, `GM_download`, `GM_addValueChangeListener`, and `window.onurlchange`.
- **[Android Motion Photo Format 1.0](https://developer.android.com/media/platform/motion-photo-format)** (Google Developers) & **[Adobe XMP Specification](https://www.adobe.com/devnet/xmp.html)** — Open specs for `APP1` / `GCamera:MotionPhoto` / `Container:Directory` binary packaging.
- **[yt-dlp](https://github.com/yt-dlp/yt-dlp)** (Unlicense) — Long-standing inspiration for clean-URL media archival workflows.

> **Clean-Room License Statement:** Released under pure **MIT License** with zero third-party GPL or closed-source code copied or vendored; all modules are independently written in vanilla JavaScript.

---

## License

Licensed under the **[MIT License](https://github.com/tsai82118/douyin-passive-helper/blob/main/LICENSE)**. For personal study, research, and lawful local archival only.
