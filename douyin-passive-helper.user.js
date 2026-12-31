// ==UserScript==
// @name               抖音 Douyin 最高畫質下載列（無浮水印影片・原圖・Live實況圖・原聲・已下載記憶）
// @name:zh-CN         抖音 Douyin 最高画质下载栏（无水印视频・原图・Live实况图・原声・已下载记忆）
// @name:en            Douyin Passive Media Helper (Watermark-Free HD Video, Lossless Photos, LivePhoto, BGM & Memory)
// @namespace          local.douyin.media
// @version            1.0.2
// @author             tsai82118
// @license            MIT
// @homepageURL        https://github.com/tsai82118/douyin-passive-helper
// @supportURL         https://github.com/tsai82118/douyin-passive-helper/issues
// @downloadURL        https://raw.githubusercontent.com/tsai82118/douyin-passive-helper/main/douyin-passive-helper.user.js
// @updateURL          https://raw.githubusercontent.com/tsai82118/douyin-passive-helper/main/douyin-passive-helper.user.js
// @description        純被動旁聽抖音網頁端 API／SSR（反偵測原生偽裝＋NDJSON 支援），一鍵直存無浮水印最高畫質影片（H.264／HEVC／原畫分流與 CDN 備援）、圖文原圖、Live 實況圖（分離／Android Motion Photo 封裝）、封面與原聲 BGM；檔名含雪花發文日期、3000 筆跨分頁已下載記憶、同源背景原圖檢視器、可拖放設定抽屜、自動最高畫質與右鍵解鎖
// @description:zh-CN  纯被动旁听抖音网页端 API／SSR（反检测原生伪装＋NDJSON 支持），一键直存无水印最高画质视频（H.264／HEVC／原画分流与 CDN 备援）、图文原图、Live 实况图（分离／Android Motion Photo 封装）、封面与原声 BGM；文件名含雪花发文日期、3000 笔跨标签页已下载记忆、同源背景原图查看器、可拖放设置抽屉、自动最高画质与右键解锁
// @description:en     Passive-first Douyin helper with native-disguised network & SSR interception for watermark-free HD videos, lossless photos, Live Photos (separate or Android Motion Photo), covers, BGM, clean URLs, snowflake date filenames, cross-tab download history, same-origin viewer, and customizable floating UI.
// @match              https://www.douyin.com/*
// @exclude            https://live.douyin.com/*
// @exclude            https://creator.douyin.com/*
// @compatible         firefox
// @compatible         chrome
// @compatible         edge
// @grant              GM_registerMenuCommand
// @grant              GM_setClipboard
// @grant              GM_getValue
// @grant              GM_setValue
// @grant              GM_addValueChangeListener
// @grant              GM_openInTab
// @grant              GM_download
// @grant              GM_xmlhttpRequest
// @grant              unsafeWindow
// @grant              window.onurlchange
// @connect            douyin.com
// @connect            *.douyin.com
// @connect            douyinvod.com
// @connect            *.douyinvod.com
// @connect            zjcdn.com
// @connect            *.zjcdn.com
// @connect            douyinpic.com
// @connect            *.douyinpic.com
// @connect            byteimg.com
// @connect            *.byteimg.com
// @connect            bytedance.com
// @connect            *.bytedance.com
// @connect            365yg.com
// @connect            *.365yg.com
// @connect            snssdk.com
// @connect            *.snssdk.com
// @connect            amemv.com
// @connect            *.amemv.com
// @connect            iesdouyin.com
// @connect            *.iesdouyin.com
// @noframes
// @run-at             document-start
// ==/UserScript==

// Original clean-room MIT implementation aligned with bili-passive-helper (v1.3.0, MIT, tsai82118).
// Co-authored with AI assistance (Gemini) for architecture design, Motion Photo muxing, and verification.

(() => {
  'use strict';

  if (window.top !== window.self) return;

  const VIEWER_HASH_PREFIX = '#dy_media_viewer=';
  const IS_BG_VIEWER_TAB =
    typeof location !== 'undefined' &&
    typeof location.hash === 'string' &&
    location.hash.startsWith(VIEWER_HASH_PREFIX);

  if (IS_BG_VIEWER_TAB) {
    try { window.stop(); } catch {}
  }

  // ====== 基本設定與常數 ======
  const MEDIA_SAVE_AS_DIALOG = false;
  const PHOTO_RECOMMEND_THRESHOLD = 5;
  const MAX_FILENAME_LEN = 160;
  const MAX_DOWNLOADED_RECORDS = 3000;
  const MAX_AWEME_CACHE_SIZE = 300;
  const LARGE_VIDEO_BYTES_THRESHOLD = 150 * 1024 * 1024; // 150 MB 以上或未知大小原畫改走 GM_download 防 OOM
  const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 0;              // 抖音預設停用自動收合（避免刷短片反覆縮起）
  const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;

  const DOWNLOADED_STORE_KEY = 'dy_downloaded_v1';
  const POS_STORE_KEY = 'dy_panel_pos_v1';
  const BTN_LAYOUT_STORE_KEY = 'dy_btn_layout_v1';
  const UNLOCK_RC_KEY = 'dy_unlock_rightclick_v1';
  const VIDEO_QUALITY_PREF_KEY = 'dy_video_quality_pref_v1';     // 'h264' | 'best' | 'original'
  const IMAGE_WATERMARK_PREF_KEY = 'dy_image_watermark_pref_v1'; // 'clean' | 'allow_watermarked'
  const LIVE_SAVE_MODE_KEY = 'dy_live_save_mode_v1';             // 'separate' | 'motion_photo'
  const AUTO_HIGHEST_QUALITY_KEY = 'dy_auto_highest_quality_v1'; // boolean (預設 false)
  const VIDEO_AUTO_COLLAPSE_KEY = 'dy_video_auto_collapse_ms_v1';
  const PANEL_ROOT_ID = 'dy-passive-helper-root';

  const DOUYIN_MEDIA_HEADERS = {
    Referer: 'https://www.douyin.com/',
  };

  const NAV_NICKNAME_BLACKLIST = new Set([
    '推荐', '推薦', '关注', '關注', '精选', '精選', '直播', '我的', '发现', '發現',
    '朋友', '商城', '放映厅', '放映廳', '短剧', '短劇', '知识', '知識', '游戏', '遊戲',
    '二次元', '音乐', '音樂', '美食', '体育', '體育', '时尚', '時尚', '首页', '首頁',
    '搜索', '搜尋', '登录', '登入', '私信', '通知', '投稿', '客户端', '客戶端',
    '充钻石', '充鑽石', '壁纸', '壁紙', '抖音', '全部', '作品', '喜欢', '喜歡', '收藏',
  ]);

  const FORBIDDEN_RECORD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  const pageWin =
    typeof unsafeWindow !== 'undefined' && unsafeWindow
      ? unsafeWindow.self || unsafeWindow
      : window;

  if (IS_BG_VIEWER_TAB) {
    try { pageWin.fetch = () => new Promise(() => {}); } catch {}
    try {
      if (pageWin.XMLHttpRequest?.prototype) {
        pageWin.XMLHttpRequest.prototype.send = function () {};
      }
    } catch {}
    try {
      if (pageWin.history) {
        pageWin.history.replaceState = () => {};
        pageWin.history.pushState = () => {};
      }
    } catch {}
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad2 = (n) => String(n).padStart(2, '0');
  const isSafeObjKey = (k) => typeof k === 'string' && k.length > 0 && !FORBIDDEN_RECORD_KEYS.has(k);
  const isValidAwemeId = (id) => /^\d{10,25}$/.test(String(id || '').trim());

  const isFlightEmpty = (v) =>
    v === undefined || v === null || v === '' || v === '$undefined' || v === '$NaN' || v === '$null';
  const cleanStr = (v) => (isFlightEmpty(v) ? '' : String(v).trim());
  const isTruthyFlag = (v) => {
    if (isFlightEmpty(v) || v === false || v === 0) return false;
    if (typeof v === 'string') {
      const s = v.trim().toLowerCase();
      if (!s || s === '0' || s === 'false' || s === 'null' || s === 'undefined' || s === '{}' || s === '[]') return false;
      return true;
    }
    if (typeof v === 'object') {
      if (Array.isArray(v)) return v.length > 0;
      return Object.keys(v).some((k) => !isFlightEmpty(v[k]));
    }
    return Boolean(v);
  };

  const unwrapXray = (obj) => {
    try { return (obj && obj.wrappedJSObject) || obj; } catch { return obj; }
  };

  // ====== 時間與雪花 ID 解析（嚴禁從 img[alt] 讀取假日期）======
  const fmtTime = (ts) => {
    if (!ts) return '-';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '-';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };

  // 雪花時間戳精準兜底：Number(BigInt(awemeId) >> 32n) * 1000
  const getSnowflakeTimestampMs = (awemeId) => {
    const clean = String(awemeId || '').trim();
    if (!isValidAwemeId(clean)) return 0;
    try {
      const sec = Number(BigInt(clean) >> 32n);
      const ms = sec * 1000;
      // 合理範圍檢查：2016-01-01 至目前 + 1 年
      if (Number.isFinite(ms) && ms >= 1451606400000 && ms <= Date.now() + 365 * 86400000) {
        return ms;
      }
    } catch {}
    return 0;
  };

  const parseDouyinDate = (raw, awemeIdFallback = '') => {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      const ms = raw < 1e12 ? raw * 1000 : raw;
      if (ms >= 1451606400000 && ms <= Date.now() + 365 * 86400000) return ms;
    }
    if (raw instanceof Date && !Number.isNaN(raw.getTime())) return raw.getTime();
    let s = String(raw || '').trim();
    if (s) {
      if (/^\d{9,13}$/.test(s)) {
        const n = Number(s);
        const ms = n < 1e12 ? n * 1000 : n;
        if (ms >= 1451606400000 && ms <= Date.now() + 365 * 86400000) return ms;
      }
      s = s.replace(/^(?:发布时间|發布時間|发布于|發布於|编辑于|編輯於|·|\s)+/i, '').trim();
      let m = s.match(/(\d{4})[-/年.](\d{1,2})[-/月.](\d{1,2})日?(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
      if (m) {
        return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
      }
      const now = new Date();
      m = s.match(/^(\d{1,2})[-/月.](\d{1,2})日?(?:[ T](\d{1,2}):(\d{2}))?$/);
      if (m) {
        let d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
        if (d.getTime() > now.getTime() + 86400000) {
          d = new Date(now.getFullYear() - 1, +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
        }
        return d.getTime();
      }
      if (/^刚刚|^剛剛/.test(s)) return Date.now();
      m = s.match(/^(\d+)\s*(?:秒前|秒钟前|秒鐘前)/);
      if (m) return Date.now() - +m[1] * 1000;
      m = s.match(/^(\d+)\s*(?:分钟前|分鐘前)/);
      if (m) return Date.now() - +m[1] * 60000;
      m = s.match(/^(\d+)\s*(?:小时前|小時前)/);
      if (m) return Date.now() - +m[1] * 3600000;
      m = s.match(/^(\d+)\s*天前/);
      if (m) return Date.now() - +m[1] * 86400000;
      m = s.match(/^昨天(?:\s*(\d{1,2}):(\d{2}))?/);
      if (m) {
        const d = new Date(now);
        d.setDate(d.getDate() - 1);
        d.setHours(+(m[1] || 0), +(m[2] || 0), 0, 0);
        return d.getTime();
      }
    }
    return awemeIdFallback ? getSnowflakeTimestampMs(awemeIdFallback) : 0;
  };

  // 發文日期優先序：API create_time -> 雪花時間戳 -> DOM .video-create-time
  const resolveCreateTimeMs = (apiCreateTime, awemeId, domTimeText = '') => {
    const fromApi = parseDouyinDate(apiCreateTime, '');
    if (fromApi) return fromApi;
    const fromSnowflake = getSnowflakeTimestampMs(awemeId);
    if (fromSnowflake) return fromSnowflake;
    return parseDouyinDate(domTimeText, '');
  };

  const fmtDateCompact = (tsMs) => {
    if (!tsMs) return '';
    const d = new Date(tsMs);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  };

  const copyText = (text) => {
    try {
      GM_setClipboard(text);
      return true;
    } catch {
      try {
        navigator.clipboard?.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
  };

  // ====== 偏好設定存取 ======
  let unlockRightClickEnabled = true;
  const getUnlockRightClick = () => {
    try { return Boolean(GM_getValue(UNLOCK_RC_KEY, true)); } catch { return true; }
  };
  unlockRightClickEnabled = getUnlockRightClick();
  const setUnlockRightClick = (enabled) => {
    const val = Boolean(enabled);
    unlockRightClickEnabled = val;
    try { GM_setValue(UNLOCK_RC_KEY, val); } catch {}
    return val;
  };

  const VALID_QUALITY_PREFS = new Set(['h264', 'best', 'original']);
  const getVideoQualityPref = () => {
    try {
      const v = String(GM_getValue(VIDEO_QUALITY_PREF_KEY, 'h264') || 'h264');
      return VALID_QUALITY_PREFS.has(v) ? v : 'h264';
    } catch { return 'h264'; }
  };
  const setVideoQualityPref = (pref) => {
    const clean = VALID_QUALITY_PREFS.has(pref) ? pref : 'h264';
    try { GM_setValue(VIDEO_QUALITY_PREF_KEY, clean); } catch {}
    return clean;
  };

  const VALID_IMAGE_WATERMARK_PREFS = new Set(['clean', 'allow_watermarked']);
  const getImageWatermarkPref = () => {
    try {
      const v = String(GM_getValue(IMAGE_WATERMARK_PREF_KEY, 'clean') || 'clean');
      return VALID_IMAGE_WATERMARK_PREFS.has(v) ? v : 'clean';
    } catch { return 'clean'; }
  };
  const setImageWatermarkPref = (pref) => {
    const clean = VALID_IMAGE_WATERMARK_PREFS.has(pref) ? pref : 'clean';
    try { GM_setValue(IMAGE_WATERMARK_PREF_KEY, clean); } catch {}
    return clean;
  };

  const VALID_LIVE_MODES = new Set(['separate', 'motion_photo']);
  const getLiveSaveMode = () => {
    try {
      const v = String(GM_getValue(LIVE_SAVE_MODE_KEY, 'separate') || 'separate');
      return VALID_LIVE_MODES.has(v) ? v : 'separate';
    } catch { return 'separate'; }
  };
  const setLiveSaveMode = (mode) => {
    const clean = VALID_LIVE_MODES.has(mode) ? mode : 'separate';
    try { GM_setValue(LIVE_SAVE_MODE_KEY, clean); } catch {}
    return clean;
  };

  const getAutoHighestQuality = () => {
    try { return Boolean(GM_getValue(AUTO_HIGHEST_QUALITY_KEY, false)); } catch { return false; }
  };
  const setAutoHighestQuality = (enabled) => {
    try { GM_setValue(AUTO_HIGHEST_QUALITY_KEY, Boolean(enabled)); } catch {}
  };

  const sanitizeVideoAutoCollapseMs = (raw) => {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return DEFAULT_VIDEO_AUTO_COLLAPSE_MS;
    if (typeof raw === 'string' && !raw.trim()) return DEFAULT_VIDEO_AUTO_COLLAPSE_MS;
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return 0;
    const sec = Math.max(1, Math.min(MAX_VIDEO_AUTO_COLLAPSE_SEC, Math.round(n / 1000)));
    return sec * 1000;
  };
  const getVideoAutoCollapseMs = () => {
    try { return sanitizeVideoAutoCollapseMs(GM_getValue(VIDEO_AUTO_COLLAPSE_KEY, DEFAULT_VIDEO_AUTO_COLLAPSE_MS)); }
    catch { return DEFAULT_VIDEO_AUTO_COLLAPSE_MS; }
  };
  const setVideoAutoCollapseMs = (ms) => {
    const cleanMs = sanitizeVideoAutoCollapseMs(ms);
    try { GM_setValue(VIDEO_AUTO_COLLAPSE_KEY, cleanMs); } catch {}
    return cleanMs;
  };

  // ====== 共用 DOM 排除與可見性工具（跨 Firefox Xray 邊界安全，不使用 instanceof Element）======
  const EXCLUDED_VIDEO_ANCESTOR_SEL = '.LivePlayer_Preview, #slider-card[data-e2e="feed-live"], body > .__pre_create_player__';

  const isElementVisible = (el) => {
    if (!el || el.nodeType !== 1) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    return true;
  };

  const isBlurredBgImg = (img) => {
    if (!img || img.nodeType !== 1) return false;
    try {
      const st = getComputedStyle(img);
      return /blur\(/i.test(st.filter || '') || /blur\(/i.test(st.webkitFilter || '');
    } catch {
      return false;
    }
  };

  // ====== 右鍵與拖曳保護解鎖（window capture + 輪播透明遮罩右鍵瞬時穿透）======
  const installRightClickUnlock = () => {
    const MEDIA_UNLOCK_SCOPE_SEL =
      '.xgplayer, .douyin-player, xg-video-container, .focusPanel, .dySwiperSlide, [data-e2e="player-container"], [data-e2e="note-detail"], [data-e2e="feed-active-video"], [data-e2e="modal-video-container"]';
    const PASS_THROUGH_SCOPE_SEL =
      '.dySwiperSlide, .focusPanel, [data-e2e="player-container"], .xgplayer, .douyin-player';
    const PASS_THROUGH_EXCLUDE_SEL =
      'xg-controls, .douyin-player-controls, [data-e2e="video-player-digg"], [data-e2e="feed-comment-icon"], [data-e2e="video-player-collect"], [data-e2e="video-player-share"], [data-e2e="video-play-more"], [role="slider"], [role="progressbar"], a[href], .swiper-button-prev, .swiper-button-next, .xgplayer-icon, .xgplayer-slider';

    const getEventElement = (t) => (t && t.nodeType === 1 ? t : t?.parentElement || null);

    const isFormOrEditableEl = (el) => {
      if (!el || el.nodeType !== 1) return false;
      const tag = String(el.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
      return Boolean(el.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
    };

    const isInMediaUnlockScope = (el) => {
      if (!el || el.nodeType !== 1) return false;
      if (el.closest?.(`#${PANEL_ROOT_ID}`) || isFormOrEditableEl(el)) return false;
      const tag = String(el.tagName || '').toUpperCase();
      if (tag === 'IMG' || tag === 'VIDEO') return true;
      return Boolean(el.closest?.(MEDIA_UNLOCK_SCOPE_SEL));
    };

    const isTransparentOverlayEl = (el) => {
      if (!el || el.nodeType !== 1) return false;
      const tag = String(el.tagName || '').toUpperCase();
      if (tag === 'IMG' || tag === 'VIDEO') return false;
      if (el.closest?.(`#${PANEL_ROOT_ID}`) || el.closest?.(PASS_THROUGH_EXCLUDE_SEL)) return false;
      if ((el.textContent || '').trim()) return false;
      const svgs = el.querySelectorAll?.('svg') || [];
      for (const svg of svgs) {
        if (isElementVisible(svg)) return false;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) return false;
      if (tag === 'BUTTON' && el.parentElement?.classList?.contains('dySwiperSlide')) return true;
      try {
        const st = getComputedStyle(el);
        const bg = String(st.backgroundColor || '').trim().toLowerCase();
        const bgImg = String(st.backgroundImage || '').trim().toLowerCase();
        const isTransparentBg = bg === '' || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)';
        return isTransparentBg && (bgImg === '' || bgImg === 'none');
      } catch {
        return false;
      }
    };

    const pointInRect = (r, x, y) =>
      r.width > 0 && r.height > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

    const findForegroundMediaAtPoint = (mediaHost, clientX, clientY) => {
      if (!mediaHost || mediaHost.nodeType !== 1) return null;
      let bestImg = null;
      let bestImgArea = 0;
      const imgs = mediaHost.querySelectorAll?.('img') || [];
      for (const img of imgs) {
        if (img.closest?.(`a[data-e2e="video-avatar"], [data-e2e="video-avatar"], ${EXCLUDED_VIDEO_ANCESTOR_SEL}, #${PANEL_ROOT_ID}`)) continue;
        if (!isElementVisible(img) || isBlurredBgImg(img)) continue;
        const r = img.getBoundingClientRect();
        const nw = Number(img.naturalWidth) || 0;
        const nh = Number(img.naturalHeight) || 0;
        if ((nw > 0 && nw < 120 && nh < 120) || (r.width < 80 && r.height < 80)) continue;
        if (!pointInRect(r, clientX, clientY)) continue;
        const area = r.width * r.height;
        if (area > bestImgArea) {
          bestImgArea = area;
          bestImg = img;
        }
      }
      if (bestImg) return bestImg;

      let bestVideo = null;
      let bestVideoScore = -1;
      const videos = mediaHost.querySelectorAll?.('video') || [];
      for (const v of videos) {
        if (v.closest?.(`${EXCLUDED_VIDEO_ANCESTOR_SEL}, #${PANEL_ROOT_ID}`)) continue;
        if (!isElementVisible(v)) continue;
        const r = v.getBoundingClientRect();
        if (!pointInRect(r, clientX, clientY)) continue;
        const score = r.width * r.height + (!v.paused && !v.ended ? 500000 : 0);
        if (score > bestVideoScore) {
          bestVideoScore = score;
          bestVideo = v;
        }
      }
      return bestVideo;
    };

    const passThroughState = {
      active: false,
      fgMedia: null,
      saved: new Map(),
      timer: null,
    };

    const recordAndSetPointerEvents = (el, val) => {
      if (!el || !el.style) return;
      if (!passThroughState.saved.has(el)) {
        passThroughState.saved.set(el, {
          val: el.style.getPropertyValue('pointer-events'),
          prio: el.style.getPropertyPriority('pointer-events'),
        });
      }
      el.style.setProperty('pointer-events', val, 'important');
    };

    const restorePassThrough = () => {
      if (passThroughState.timer) {
        clearTimeout(passThroughState.timer);
        passThroughState.timer = null;
      }
      if (!passThroughState.saved.size) {
        passThroughState.active = false;
        passThroughState.fgMedia = null;
        return;
      }
      for (const [el, prev] of passThroughState.saved.entries()) {
        try {
          if (prev.val) el.style.setProperty('pointer-events', prev.val, prev.prio || '');
          else el.style.removeProperty('pointer-events');
        } catch {}
      }
      passThroughState.saved.clear();
      passThroughState.active = false;
      passThroughState.fgMedia = null;
    };

    const applyRightClickPassThrough = (targetEl, clientX, clientY) => {
      if (!unlockRightClickEnabled || !targetEl || targetEl.nodeType !== 1) return;
      const tag = String(targetEl.tagName || '').toUpperCase();
      if (tag === 'IMG' || tag === 'VIDEO') return;
      if (!targetEl.closest?.(PASS_THROUGH_SCOPE_SEL) || targetEl.closest?.(PASS_THROUGH_EXCLUDE_SEL)) return;
      if (!isTransparentOverlayEl(targetEl)) return;

      const mediaHost = targetEl.closest?.('.dySwiperSlide') || targetEl.closest?.(PASS_THROUGH_SCOPE_SEL);
      const fgMedia = findForegroundMediaAtPoint(mediaHost, clientX, clientY);
      if (!fgMedia) return;

      if (passThroughState.active && passThroughState.fgMedia && passThroughState.fgMedia !== fgMedia) {
        restorePassThrough();
      }
      passThroughState.active = true;
      passThroughState.fgMedia = fgMedia;

      recordAndSetPointerEvents(targetEl, 'none');
      recordAndSetPointerEvents(fgMedia, 'auto');
      void fgMedia.offsetWidth;

      // 若有多層透明遮罩重疊，最多穿透 3 層確保 Hit-Test 直接命中前景媒體
      for (let depth = 0; depth < 3; depth++) {
        let hit = null;
        try {
          hit = getEventElement(document.elementFromPoint(clientX, clientY));
        } catch {
          break;
        }
        const hitTag = String(hit?.tagName || '').toUpperCase();
        if (
          hit &&
          hit !== fgMedia &&
          hitTag !== 'IMG' &&
          hitTag !== 'VIDEO' &&
          mediaHost.contains(hit) &&
          isTransparentOverlayEl(hit)
        ) {
          recordAndSetPointerEvents(hit, 'none');
          void fgMedia.offsetWidth;
        } else {
          break;
        }
      }

      if (passThroughState.timer) clearTimeout(passThroughState.timer);
      passThroughState.timer = setTimeout(restorePassThrough, 1200);
    };

    const clearInlineContextMenu = (el) => {
      try { if (typeof window.oncontextmenu === 'function') window.oncontextmenu = null; } catch {}
      try { if (typeof document.oncontextmenu === 'function') document.oncontextmenu = null; } catch {}
      try {
        if (el && !el.closest?.(`#${PANEL_ROOT_ID}`) && typeof el.oncontextmenu === 'function') {
          el.oncontextmenu = null;
        }
      } catch {}
    };

    const onContextOrDrag = (e) => {
      if (!unlockRightClickEnabled) return;
      const el = getEventElement(e.target);
      if (isInMediaUnlockScope(el)) {
        if (e.type === 'contextmenu') {
          clearInlineContextMenu(el);
          if (passThroughState.active) setTimeout(restorePassThrough, 0);
        }
        e.stopImmediatePropagation(); // 嚴禁 preventDefault()
      } else if (e.type === 'contextmenu' && passThroughState.active) {
        setTimeout(restorePassThrough, 0);
      }
    };

    const onRightPointerOrMouseDown = (e) => {
      if (e.button !== 2) {
        if (passThroughState.active) restorePassThrough();
        return;
      }
      if (!unlockRightClickEnabled) return;
      const el = getEventElement(e.target);
      if (isInMediaUnlockScope(el)) {
        applyRightClickPassThrough(el, e.clientX, e.clientY);
        e.stopImmediatePropagation();
      }
    };

    const onRightPointerOrMouseUp = (e) => {
      if (!unlockRightClickEnabled || e.button !== 2) return;
      const el = getEventElement(e.target);
      if (isInMediaUnlockScope(el)) e.stopImmediatePropagation();
    };

    window.addEventListener('contextmenu', onContextOrDrag, { capture: true });
    window.addEventListener('dragstart', onContextOrDrag, { capture: true });
    window.addEventListener('pointerdown', onRightPointerOrMouseDown, { capture: true });
    window.addEventListener('mousedown', onRightPointerOrMouseDown, { capture: true });
    window.addEventListener('pointerup', onRightPointerOrMouseUp, { capture: true });
    window.addEventListener('mouseup', onRightPointerOrMouseUp, { capture: true });
    window.addEventListener('auxclick', onRightPointerOrMouseUp, { capture: true });
    window.addEventListener('pointercancel', restorePassThrough, { capture: true });
    window.addEventListener('blur', restorePassThrough);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) restorePassThrough();
    });
  };
  if (!IS_BG_VIEWER_TAB) installRightClickUnlock();

  // ====== 統一檔名產生器：Douyin_作者[_YYYYMMDD]_awemeID[_p頁碼][_live|_cover|_audio].ext ======
  const sanitizeFilenamePart = (s, trimEdges = true) => {
    let out = String(s || '')
      .replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u200b-\u200d\ufeff]/g, '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/\s+/g, '_');
    if (trimEdges) out = out.replace(/^[.\s]+|[.\s]+$/g, '');
    return out;
  };

  const buildMediaFilename = (authorName, awemeId, suffix = '', ext = 'mp4', createTimeMs = 0) => {
    const cleanId = sanitizeFilenamePart(awemeId, true) || 'media';
    const cleanSuffix = sanitizeFilenamePart(suffix, false);
    const cleanExt = String(ext || 'mp4').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'mp4';
    const datePart = fmtDateCompact(createTimeMs);
    const dateSeg = datePart ? `_${datePart}` : '';
    const tail = `${dateSeg}_${cleanId}${cleanSuffix}.${cleanExt}`;
    const prefix = 'Douyin_';
    let cleanAuthor = sanitizeFilenamePart(authorName);
    if (!cleanAuthor) return `Douyin${tail}`;

    const maxAuthorLen = Math.max(16, MAX_FILENAME_LEN - prefix.length - tail.length);
    if (cleanAuthor.length > maxAuthorLen) {
      cleanAuthor = cleanAuthor.slice(0, maxAuthorLen).replace(/[+._-]+$/, '');
    }
    return `${prefix}${cleanAuthor}${tail}`;
  };

  const replaceFilenameExt = (filename, newExt) => {
    const cleanExt = String(newExt || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (!cleanExt) return filename;
    return /\.[a-z0-9]+$/i.test(filename) ? filename.replace(/\.[a-z0-9]+$/i, `.${cleanExt}`) : `${filename}.${cleanExt}`;
  };

  // ====== 本機儲存工具：3000 筆已下載標記（原型污染防護＋跨分頁同步）+ 位置 ======
  const parseSafeStoreObj = (key) => {
    try {
      const raw = GM_getValue(key, '');
      if (!raw) return null;
      const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
      const safe = Object.create(null);
      for (const k of Object.keys(obj)) {
        if (isSafeObjKey(k)) safe[k] = obj[k];
      }
      return safe;
    } catch {
      return null;
    }
  };

  const loadDownloadedMap = () => parseSafeStoreObj(DOWNLOADED_STORE_KEY) || Object.create(null);

  const saveDownloadedMap = (map) => {
    try {
      const entries = Object.entries(map).filter(([k]) => isSafeObjKey(k));
      if (entries.length > MAX_DOWNLOADED_RECORDS) {
        entries.sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0));
        entries.length = MAX_DOWNLOADED_RECORDS;
      }
      const plain = {};
      for (const [k, v] of entries) plain[k] = v;
      GM_setValue(DOWNLOADED_STORE_KEY, JSON.stringify(plain));
    } catch {}
  };

  const getDownloadKeyForId = (awemeId) => (isValidAwemeId(awemeId) ? `aweme:${awemeId}` : '');

  const getDownloadedRecord = (awemeId) => {
    const key = getDownloadKeyForId(awemeId);
    if (!key) return null;
    const map = loadDownloadedMap();
    return map[key] ? { key, ...map[key] } : null;
  };

  const markAwemeDownloaded = (bundle, kind, count = 1) => {
    const key = getDownloadKeyForId(bundle?.awemeId);
    if (!key) return null;
    const map = loadDownloadedMap();
    const entry = {
      at: Date.now(),
      kind: String(kind || 'media'),
      count: Number(count) || 1,
      id: bundle.awemeId,
      author: bundle.author || '',
    };
    map[key] = entry;
    saveDownloadedMap(map);
    return { key, ...entry };
  };

  const clearAwemeDownloaded = (awemeId) => {
    const key = getDownloadKeyForId(awemeId);
    if (!key) return 0;
    const map = loadDownloadedMap();
    if (!map[key]) return 0;
    delete map[key];
    saveDownloadedMap(map);
    return 1;
  };

  const loadSavedPos = () => {
    const obj = parseSafeStoreObj(POS_STORE_KEY);
    if (obj && typeof obj.left === 'number' && typeof obj.top === 'number') {
      return { left: obj.left, top: obj.top };
    }
    return null;
  };
  const savePos = (left, top) => {
    try { GM_setValue(POS_STORE_KEY, JSON.stringify({ left: Math.round(left), top: Math.round(top) })); } catch {}
  };
  const clearSavedPos = () => {
    try { GM_setValue(POS_STORE_KEY, ''); } catch {}
  };

  // ====== 動作按鈕註冊表與可自癒跨排佈局儲存 ======
  const BUTTON_DEFS = [
    { id: 'url',        defaultRow: 0, label: '🔗 複製乾淨網址',     contextTag: '全作品',       uiKey: 'urlBtn' },
    { id: 'authorUrl',  defaultRow: 0, label: '👤 作者主頁',         contextTag: '全作品',       uiKey: 'authorUrlBtn' },
    { id: 'markDl',     defaultRow: 0, label: '✓ 標記已下載',       contextTag: '全作品',       uiKey: 'markDlBtn' },
    { id: 'dump',       defaultRow: 0, label: '📋 格式',             contextTag: '全作品',       uiKey: 'dumpBtn' },
    { id: 'api',        defaultRow: 0, label: '⚠️ 查API / 已就緒',   contextTag: '全作品',       uiKey: 'apiBtn' },
    { id: 'saveVideo',  defaultRow: 1, label: '💾 另存影片 (畫質)',  contextTag: '僅影片作品',   uiKey: 'saveVideoBtn' },
    { id: 'openMedia',  defaultRow: 1, label: '🖼️ 背景開原圖 / 封面', contextTag: '圖文／封面',   uiKey: 'openMediaBtn' },
    { id: 'saveCover',  defaultRow: 1, label: '🖼️ 另存封面',         contextTag: '僅影片封面',   uiKey: 'saveCoverBtn' },
    { id: 'savePhotos', defaultRow: 1, label: '💾 另存全部照片',     contextTag: '僅圖文作品',   uiKey: 'savePhotosBtn' },
    { id: 'saveLive',   defaultRow: 1, label: '🎞️ 另存 Live',        contextTag: '僅含實況圖',   uiKey: 'saveLiveBtn' },
    { id: 'saveAll',    defaultRow: 1, label: '📦 全部另存',         contextTag: '多媒體合存',   uiKey: 'saveAllBtn' },
    { id: 'saveAudio',  defaultRow: 1, label: '🎵 另存原聲',         contextTag: '含原聲BGM',    uiKey: 'saveAudioBtn' },
    { id: 'autoQual',   defaultRow: 1, label: '🎬 自動最高畫質',     contextTag: '僅影片播放',   uiKey: 'autoQualBtn' },
    { id: 'rc',         defaultRow: 1, label: '🔓 右鍵解鎖',         contextTag: '媒體作品',     uiKey: 'rcBtn' },
  ];
  const BUTTON_DEF_MAP = new Map(BUTTON_DEFS.map((d) => [d.id, d]));

  const getDefaultButtonLayout = () => ({
    v: 1,
    rows: [
      BUTTON_DEFS.filter((d) => d.defaultRow === 0).map((d) => d.id),
      BUTTON_DEFS.filter((d) => d.defaultRow === 1).map((d) => d.id),
    ],
    hidden: [],
  });

  const normalizeButtonLayout = (raw) => {
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = raw ? JSON.parse(raw) : null; } catch { obj = null; }
    }
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.rows)) {
      return getDefaultButtonLayout();
    }
    const rawRows = [
      Array.isArray(obj.rows[0]) ? obj.rows[0] : [],
      Array.isArray(obj.rows[1]) ? obj.rows[1] : [],
    ];
    const seen = new Set();
    const rows = [[], []];
    for (let r = 0; r < 2; r++) {
      for (const id of rawRows[r]) {
        if (typeof id === 'string' && BUTTON_DEF_MAP.has(id) && !seen.has(id)) {
          seen.add(id);
          rows[r].push(id);
        }
      }
    }
    for (const def of BUTTON_DEFS) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        rows[def.defaultRow].push(def.id);
      }
    }
    const hidden = [];
    const hiddenSeen = new Set();
    if (Array.isArray(obj.hidden)) {
      for (const id of obj.hidden) {
        if (typeof id === 'string' && BUTTON_DEF_MAP.has(id) && !hiddenSeen.has(id)) {
          hiddenSeen.add(id);
          hidden.push(id);
        }
      }
    }
    return { v: 1, rows, hidden };
  };

  let currentButtonLayout = null;
  const loadButtonLayout = () => {
    try { return normalizeButtonLayout(GM_getValue(BTN_LAYOUT_STORE_KEY, '')); }
    catch { return getDefaultButtonLayout(); }
  };
  const getActiveButtonLayout = () => {
    if (!currentButtonLayout) currentButtonLayout = loadButtonLayout();
    return currentButtonLayout;
  };
  const reloadButtonLayoutFromStore = () => {
    currentButtonLayout = loadButtonLayout();
    return currentButtonLayout;
  };
  const saveButtonLayout = (layout) => {
    const normalized = normalizeButtonLayout(layout);
    currentButtonLayout = normalized;
    try { GM_setValue(BTN_LAYOUT_STORE_KEY, JSON.stringify(normalized)); } catch {}
    return normalized;
  };
  const resetButtonLayout = () => saveButtonLayout(getDefaultButtonLayout());

  let downloadBusy = false;
  let openTabBusy = false;

  // ====== URL 正規化、簽名保護與非作品資源過濾 ======
  // 注意：抖音圖床與影音 CDN 均為帶簽名 URL，嚴禁剝除 ~tplv-...、嚴禁刪 query、
  // 嚴禁解碼 %2F、嚴禁改寫 Host、嚴禁附加任何破快取參數！
  const normalizeSignedUrl = (raw) => {
    if (typeof raw !== 'string') return '';
    let u = raw.trim();
    if (!u || /^(?:blob|data|javascript):/i.test(u)) return '';
    // 僅處理 JSON/HTML 轉義序列，絕不 decodeURIComponent 破壞 %2F 等簽名編碼
    if (u.includes('\\u0026') || u.includes('\\/') || u.includes('&amp;')) {
      u = u.replace(/\\u0026|\\\/|&amp;/gi, (m) => (m === '\\/' ? '/' : '&'));
    }
    if (u.startsWith('//')) u = 'https:' + u;
    else if (u.startsWith('http://')) u = 'https://' + u.slice(7);
    return /^https:\/\//i.test(u) ? u : '';
  };

  const isExcludedResourceUrl = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return true;
    try {
      const parsed = new URL(s);
      const host = parsed.hostname.toLowerCase();
      const path = parsed.pathname.toLowerCase();
      return (
        host === 'bytehwm.com' || host.endsWith('.bytehwm.com') ||
        host === 'douyinstatic.com' || host.endsWith('.douyinstatic.com') ||
        host === 'p-pc-weboff.byteimg.com' || host.endsWith('.p-pc-weboff.byteimg.com') ||
        path.includes('/aweme-avatar/')
      );
    } catch {
      return true;
    }
  };

  const isDouyinImageCdnUrl = (raw) => {
    try {
      const host = new URL(String(raw || '')).hostname.toLowerCase();
      return (
        host === 'douyinpic.com' || host.endsWith('.douyinpic.com') ||
        host === 'byteimg.com' || host.endsWith('.byteimg.com')
      );
    } catch {
      return false;
    }
  };

  const isLiveStreamUrl = (raw) =>
    /webcast|\.flv|\.m3u8|pull-flv|live_stream|\/live\/|liveplay/i.test(String(raw || ''));

  // 影片 CDN 優先排序：zjcdn.com 與 www.douyin.com/aweme/v1/play/ 優先，*.douyinvod.com 置後備援
  const getVideoCdnPriority = (url) => {
    try {
      const parsed = new URL(url);
      const host = parsed.hostname.toLowerCase();
      if (host === 'zjcdn.com' || host.endsWith('.zjcdn.com')) return 0;
      if ((host === 'www.douyin.com' || host.endsWith('.snssdk.com')) && parsed.pathname.includes('/aweme/v1/play/')) return 1;
      if (host === 'douyinvod.com' || host.endsWith('.douyinvod.com')) return 3;
      return 2;
    } catch {
      return 2;
    }
  };

  const sortVideoCandidateUrls = (urls) => {
    const seen = new Set();
    const clean = [];
    for (const raw of urls || []) {
      const u = normalizeSignedUrl(raw);
      if (!u || seen.has(u) || isExcludedResourceUrl(u) || isLiveStreamUrl(u)) continue;
      seen.add(u);
      clean.push(u);
    }
    return clean
      .map((u, idx) => ({ u, idx, prio: getVideoCdnPriority(u) }))
      .sort((a, b) => a.prio - b.prio || a.idx - b.idx)
      .map((x) => x.u);
  };

  // 圖片浮水印與模板解析度層級識別（唯讀判斷，絕不改寫簽名 URL）
  const getTplvSegment = (pathLower) => {
    const idx = pathLower.indexOf('~tplv-');
    return idx >= 0 ? pathLower.slice(idx) : '';
  };

  const isWatermarkedImageUrl = (url) => {
    try {
      const path = new URL(String(url || '')).pathname.toLowerCase();
      const tplv = getTplvSegment(path);
      return Boolean(tplv && /(?:water|watermark)/i.test(tplv));
    } catch {
      return false;
    }
  };

  const isNoopImageUrl = (url) => {
    try {
      const path = new URL(String(url || '')).pathname.toLowerCase();
      return path.includes('~noop.') || path.includes('~tplv-noop.');
    } catch {
      return false;
    }
  };

  const isResizedTemplateImageUrl = (pathLower) => {
    const tplv = getTplvSegment(pathLower);
    if (!tplv) return false;
    return (
      /images-v2:\d+:\d+/i.test(tplv) ||
      /(?:^|[-:])(?:resize|crop|shrink|thumb|cs|center)/i.test(tplv) ||
      /:\d{3,4}:\d{3,4}(?:[:.]|$)/.test(tplv)
    );
  };

  const extractImageResourceKey = (url) => {
    try {
      const path = new URL(String(url || '')).pathname;
      const beforeTilde = path.split('~')[0];
      const cleaned = beforeTilde.replace(/^\/+/, '').replace(/^obj\//i, '').replace(/\/+$/, '');
      return cleaned.length >= 16 ? cleaned.toLowerCase() : '';
    } catch {
      return '';
    }
  };

  const getImageFormatGroup = (pathLower) => {
    if (/\.(?:jpe?g|png)(?:$|[~?])/i.test(pathLower) || pathLower.endsWith('.jpeg') || pathLower.endsWith('.jpg') || pathLower.endsWith('.png')) {
      return 'raster';
    }
    if (pathLower.includes('.heic') || pathLower.includes('.avif')) return 'modern';
    if (pathLower.includes('.webp')) return 'webp';
    return 'other';
  };

  // 圖片候選分層排序（預設 'clean' 模式：無浮水印永遠優先於 download_url_list／含浮水印 URL）
  const getImageUrlFormatPriority = (url, { isWatermarked = false, isDownloadOnly = false, pref = 'clean' } = {}) => {
    try {
      const path = new URL(url).pathname.toLowerCase();
      const fmt = getImageFormatGroup(path);
      const isNoop = path.includes('~noop.') || path.includes('~tplv-noop.');
      const isResized = !isNoop && isResizedTemplateImageUrl(path);
      const wm = Boolean(isWatermarked || isWatermarkedImageUrl(url));
      const dlOnly = Boolean(isDownloadOnly && !wm);

      if (pref !== 'allow_watermarked') {
        if (wm) {
          if (fmt === 'raster') return 90;
          if (fmt === 'modern') return 91;
          if (fmt === 'webp') return 92;
          return 93;
        }
        if (dlOnly) {
          if (fmt === 'raster') return 85;
          if (fmt === 'modern') return 86;
          if (fmt === 'webp') return 87;
          return 88;
        }
        if (isNoop) {
          if (path.includes('~noop.jpeg') || path.includes('~noop.jpg')) return 0;
          if (path.includes('~noop.png')) return 1;
          return 2;
        }
        if (!isResized) {
          if (fmt === 'raster') return 10;
          if (fmt === 'modern') return 20;
          if (fmt === 'webp') return 21;
          return 22;
        }
        if (fmt === 'raster') return 30;
        if (fmt === 'modern') return 31;
        if (fmt === 'webp') return 32;
        return 33;
      }

      // 'allow_watermarked' 模式：仍讓無浮水印 ~noop 優先於含浮水印同格式圖
      const pen = wm || dlOnly ? 1 : 0;
      if (isNoop && !pen) {
        if (path.includes('~noop.jpeg') || path.includes('~noop.jpg')) return 0;
        if (path.includes('~noop.png')) return 1;
        return 2;
      }
      if (!isResized) {
        if (fmt === 'raster') return 10 + pen;
        if (fmt === 'modern') return 20 + pen;
        if (fmt === 'webp') return 22 + pen;
        return 24 + pen;
      }
      if (fmt === 'raster') return 30 + pen;
      if (fmt === 'modern') return 32 + pen;
      if (fmt === 'webp') return 34 + pen;
      return 40 + pen;
    } catch {
      return 50;
    }
  };

  const sortImageCandidateUrls = (urls, { watermarkedSet = null, downloadOnlySet = null, pref = getImageWatermarkPref() } = {}) => {
    const seen = new Set();
    const clean = [];
    for (const raw of urls || []) {
      const u = normalizeSignedUrl(raw);
      if (!u || seen.has(u) || isExcludedResourceUrl(u)) continue;
      seen.add(u);
      clean.push(u);
    }
    return clean
      .map((u, idx) => ({
        u,
        idx,
        prio: getImageUrlFormatPriority(u, {
          isWatermarked: Boolean(watermarkedSet?.has(u)),
          isDownloadOnly: Boolean(downloadOnlySet?.has(u)),
          pref,
        }),
      }))
      .sort((a, b) => a.prio - b.prio || a.idx - b.idx)
      .map((x) => x.u);
  };

  const resolveImageUrlsForPref = (rawCleanUrls, rawWatermarkedUrls, pref = getImageWatermarkPref()) => {
    const cleanList = [];
    const cleanSet = new Set();
    const wmList = [];
    const wmSet = new Set();
    const explicitWmSet = new Set();
    const downloadOnlySet = new Set();

    const pushClean = (raw) => {
      const u = normalizeSignedUrl(raw);
      if (!u || isExcludedResourceUrl(u)) return;
      if (isWatermarkedImageUrl(u)) {
        explicitWmSet.add(u);
        if (!wmSet.has(u)) { wmSet.add(u); wmList.push(u); }
        return;
      }
      if (!cleanSet.has(u)) { cleanSet.add(u); cleanList.push(u); }
    };
    const pushWm = (raw) => {
      const u = normalizeSignedUrl(raw);
      if (!u || isExcludedResourceUrl(u)) return;
      if (isWatermarkedImageUrl(u)) {
        explicitWmSet.add(u);
        if (!wmSet.has(u)) { wmSet.add(u); wmList.push(u); }
      } else if (!cleanSet.has(u)) {
        downloadOnlySet.add(u);
        if (!wmSet.has(u)) { wmSet.add(u); wmList.push(u); }
      }
    };

    for (const u of rawCleanUrls || []) pushClean(u);
    for (const u of rawWatermarkedUrls || []) pushWm(u);

    const sortedClean = sortImageCandidateUrls(cleanList, { pref });
    const sortedWm = sortImageCandidateUrls(
      wmList.filter((u) => !cleanSet.has(u)),
      { watermarkedSet: explicitWmSet, downloadOnlySet, pref }
    );
    const fallbackUrls =
      pref === 'allow_watermarked'
        ? sortImageCandidateUrls([...sortedClean, ...sortedWm], { watermarkedSet: explicitWmSet, downloadOnlySet, pref })
        : [...sortedClean, ...sortedWm];
    const url = fallbackUrls[0] || '';
    const isWatermarked = Boolean(url && (isWatermarkedImageUrl(url) || (!cleanSet.has(url) && wmSet.has(url))));
    return {
      url,
      fallbackUrls,
      ext: guessImageExtFromUrl(url),
      isWatermarked,
      cleanUrls: sortedClean,
      watermarkedUrls: sortedWm,
    };
  };

  const resolveImageEntryForPref = (img, pref = getImageWatermarkPref()) => {
    if (!img) return null;
    const rawClean = Array.isArray(img.cleanUrls) ? img.cleanUrls : [];
    const rawWm = Array.isArray(img.watermarkedUrls) ? img.watermarkedUrls : [];
    const fallback = Array.isArray(img.fallbackUrls) ? img.fallbackUrls : img.url ? [img.url] : [];
    const resolved =
      rawClean.length || rawWm.length
        ? resolveImageUrlsForPref(rawClean, rawWm, pref)
        : resolveImageUrlsForPref(fallback, [], pref);
    if (!resolved.url) return img;
    return {
      ...img,
      url: resolved.url,
      fallbackUrls: resolved.fallbackUrls,
      ext: resolved.ext,
      isWatermarked: resolved.isWatermarked,
      cleanUrls: resolved.cleanUrls,
      watermarkedUrls: resolved.watermarkedUrls,
    };
  };

  const guessImageExtFromUrl = (url) => {
    try {
      const p = new URL(url).pathname.toLowerCase();
      if (/\.jpe?g(?:$|~)/.test(p) || p.includes('~noop.jpeg') || p.includes('~noop.jpg')) return 'jpg';
      if (/\.png(?:$|~)/.test(p)) return 'png';
      if (/\.gif(?:$|~)/.test(p)) return 'gif';
      if (/\.webp(?:$|~)/.test(p)) return 'webp';
      if (/\.heic(?:$|~)/.test(p)) return 'heic';
      if (/\.avif(?:$|~)/.test(p)) return 'avif';
    } catch {}
    return 'jpg';
  };

  const guessAudioExtFromUrl = (url) => {
    try {
      const m = new URL(url).pathname.match(/\.(mp3|m4a|aac|ogg|wav|flac)(?:$|[~?])/i);
      if (m) return m[1].toLowerCase();
    } catch {}
    return 'mp3';
  };

  const buildPlayApiUrl = (videoUri, ratio = 'default', extraParams = '') => {
    const uri = String(videoUri || '').trim();
    if (!uri) return '';
    return `https://www.douyin.com/aweme/v1/play/?video_id=${encodeURIComponent(uri)}&ratio=${encodeURIComponent(ratio)}&line=0${extraParams}&watermark=0`;
  };

  // ====== 畫質標籤、短邊計算與編碼識別 ======
  const calcShortSide = (w, h, gearName = '') => {
    const nw = Number(w) || 0;
    const nh = Number(h) || 0;
    if (nw > 0 && nh > 0) return Math.min(nw, nh);
    if (nh > 0 || nw > 0) return nh || nw;
    const gm = String(gearName || '').match(/_(\d{3,4})_/);
    if (gm) {
      const v = Number(gm[1]);
      if (v >= 240 && v <= 4320) return v;
    }
    return 0;
  };

  const formatResolutionLabel = (shortSide) => {
    const s = Number(shortSide) || 0;
    if (s >= 2160) return '4K';
    if (s >= 1440) return '2K';
    if (s >= 1080) return '1080P';
    if (s >= 720) return '720P';
    if (s >= 540) return '540P';
    if (s >= 360) return `${s}P`;
    return s > 0 ? `${s}P` : '標準';
  };

  const isHevcGear = (brObj, gearName = '') => {
    const h265Flag = brObj?.is_h265 ?? brObj?.isH265;
    if (h265Flag === 1 || h265Flag === true || h265Flag === '1') return true;
    if (h265Flag === 0 || h265Flag === false || h265Flag === '0') return false;
    return /(?:bytevc1|hevc|h265|265)/i.test(String(gearName || ''));
  };
  // ====== 全域被動快取（完整度評分合併，上限 300 筆）& API 熔斷狀態 ======
  const cache = {
    awemeById: new Map(),       // aweme_id -> AwemeRecord
    authorsBySecUid: new Map(), // sec_uid -> { secUid, uid, nickname, uniqueId }
    authorsByUid: new Map(),
  };

  const apiState = {
    blocked: false,
    blockReason: '',
    busy: false,
    lastAt: 0,
    cooldownMs: 5000,
    queriedIds: new Set(),
  };

  let uiUpdateTimer = null;
  const scheduleUiUpdate = (delay = 160) => {
    if (uiUpdateTimer) return;
    uiUpdateTimer = setTimeout(() => {
      uiUpdateTimer = null;
      if (typeof updateUi === 'function') updateUi();
    }, delay);
  };

  const computeRecordScore = (rec) => {
    if (!rec) return 0;
    const brCount = Array.isArray(rec.bitRates) ? rec.bitRates.length : 0;
    const maxShortSide = brCount
      ? Math.max(...rec.bitRates.map((b) => b.shortSide || 0))
      : rec.playAddrStream?.shortSide || 0;
    const hasImages = Array.isArray(rec.images) && rec.images.length > 0;
    const hasLive = Array.isArray(rec.liveVideos) && rec.liveVideos.length > 0;
    return brCount * 1000 + maxShortSide + (hasImages ? 500 : 0) + (hasLive ? 300 : 0);
  };

  const extractUrlListFromAddr = (addr, { includeDownload = true } = {}) => {
    if (!addr) return [];
    if (typeof addr === 'string') return [addr];
    if (Array.isArray(addr)) return addr.filter((x) => typeof x === 'string');
    if (typeof addr === 'object') {
      const lists = [
        addr.url_list,
        addr.urlList,
        addr.play_url?.url_list,
        addr.playUrl?.urlList,
      ];
      if (includeDownload) {
        lists.push(addr.download_url_list, addr.downloadUrlList);
      }
      const out = [];
      for (const l of lists) {
        if (Array.isArray(l)) {
          for (const u of l) if (typeof u === 'string') out.push(u);
        }
      }
      return out;
    }
    return [];
  };

  const isNonEmptyLiveObject = (val) => {
    if (isFlightEmpty(val)) return false;
    let obj = val;
    if (typeof obj === 'string') {
      const t = obj.trim();
      if (!t || (!t.startsWith('{') && !t.startsWith('['))) return false;
      try { obj = JSON.parse(t); } catch { return false; }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    const keys = Object.keys(obj);
    if (!keys.length) return false;
    const hasLiveKey = [
      obj.rawdata, obj.raw_data, obj.room_id, obj.roomId, obj.room_id_str,
      obj.stream_url, obj.streamUrl, obj.web_rid, obj.webRid,
    ].some((v) => !isFlightEmpty(v) && v !== 0 && v !== '0');
    if (hasLiveKey) return true;
    const owner = obj.owner;
    if (owner && typeof owner === 'object' && !Array.isArray(owner)) {
      return [owner.uid, owner.id, owner.sec_uid, owner.secUid, owner.nickname].some((v) => !isFlightEmpty(v));
    }
    return false;
  };

  const sortBitRateList = (list) => {
    return list.sort(
      (a, b) =>
        (b.shortSide || 0) - (a.shortSide || 0) ||
        (b.bitRate || 0) - (a.bitRate || 0) ||
        (b.dataSize || 0) - (a.dataSize || 0)
    );
  };

  const parseRawAwemeObject = (raw, source = 'API') => {
    if (!raw || typeof raw !== 'object') return null;
    const idVal = raw.aweme_id ?? raw.awemeId;
    const awemeId = cleanStr(idVal);
    if (!isValidAwemeId(awemeId)) return null;

    // 同時檢查 raw.author 與 raw.authorInfo，避免 Flight 資料中 author 為空殼 {} 而漏讀 authorInfo
    const a1 = raw.author && typeof raw.author === 'object' ? raw.author : {};
    const a2 = raw.authorInfo && typeof raw.authorInfo === 'object' ? raw.authorInfo : {};
    const secUid = cleanStr(a1.sec_uid) || cleanStr(a1.secUid) || cleanStr(a2.sec_uid) || cleanStr(a2.secUid);
    const uid = cleanStr(a1.uid) || cleanStr(a1.id) || cleanStr(a2.uid) || cleanStr(a2.id);
    const author = cleanStr(a1.nickname) || cleanStr(a1.name) || cleanStr(a2.nickname) || cleanStr(a2.name);
    const uniqueId =
      cleanStr(a1.unique_id) || cleanStr(a1.uniqueId) || cleanStr(a1.short_id) ||
      cleanStr(a2.unique_id) || cleanStr(a2.uniqueId) || cleanStr(a2.short_id);

    if (secUid || uid) {
      const profile = { secUid, uid, nickname: author, uniqueId };
      if (secUid && author) cache.authorsBySecUid.set(secUid, profile);
      if (uid && author) cache.authorsByUid.set(uid, profile);
    }

    const createTimeRaw = !isFlightEmpty(raw.create_time)
      ? raw.create_time
      : !isFlightEmpty(raw.createTime)
      ? raw.createTime
      : 0;
    const createTimeMs = parseDouyinDate(createTimeRaw, '');
    const desc = cleanStr(raw.desc) || cleanStr(raw.preview_title) || cleanStr(raw.title);
    const mediaType = Number(raw.media_type ?? raw.mediaType ?? 0) || 0;
    const awemeType = Number(raw.aweme_type ?? raw.awemeType ?? 0) || 0;
    const isSlides = isTruthyFlag(raw.is_slides) || isTruthyFlag(raw.isSlides);
    const isAds =
      isTruthyFlag(raw.is_ads) ||
      isTruthyFlag(raw.isAds) ||
      isTruthyFlag(raw.raw_ad_data) ||
      isTruthyFlag(raw.ad_link_type);

    // 1. 解析圖片與 Live Photo 實況短片（嚴格分離 url_list 與 download_url_list）
    const rawImages = Array.isArray(raw.images) ? raw.images : Array.isArray(raw.image_infos) ? raw.image_infos : [];
    const images = [];
    const liveVideos = [];

    rawImages.forEach((imgObj, idx) => {
      if (!imgObj || typeof imgObj !== 'object') return;
      const downloadUrls = Array.isArray(imgObj.download_url_list)
        ? imgObj.download_url_list
        : Array.isArray(imgObj.downloadUrlList)
        ? imgObj.downloadUrlList
        : [];
      const normalUrls = Array.isArray(imgObj.url_list)
        ? imgObj.url_list
        : Array.isArray(imgObj.urlList)
        ? imgObj.urlList
        : [];
      const cleanSeed = [];
      const wmSeed = [];
      for (const u of normalUrls) {
        if (typeof u !== 'string') continue;
        if (isWatermarkedImageUrl(u)) wmSeed.push(u);
        else cleanSeed.push(u);
      }
      for (const u of downloadUrls) {
        if (typeof u === 'string') wmSeed.push(u);
      }
      const resolved = resolveImageUrlsForPref(cleanSeed, wmSeed, getImageWatermarkPref());
      if (!resolved.url) return;

      const slideIndex = idx + 1;
      const width = Number(imgObj.width) || 0;
      const height = Number(imgObj.height) || 0;
      const imgUri = cleanStr(imgObj.uri);

      // 檢查 Live Photo 實況短片
      const liveCandidates = [];
      let liveUri = '';
      const imgVid = imgObj.video;
      if (imgVid && typeof imgVid === 'object') {
        const brArr = Array.isArray(imgVid.bit_rate) ? imgVid.bit_rate : Array.isArray(imgVid.bitRate) ? imgVid.bitRate : [];
        if (brArr.length) {
          const sortedImgBr = brArr
            .map((b) => {
              const pa = b?.play_addr || b?.playAddr || {};
              const w = Number(pa.width || imgVid.width) || 0;
              const h = Number(pa.height || imgVid.height) || 0;
              return {
                shortSide: calcShortSide(w, h, b?.gear_name || b?.gearName || ''),
                bitRate: Number(b?.bit_rate ?? b?.bitRate) || 0,
                dataSize: Number(pa.data_size ?? pa.dataSize) || 0,
                urls: extractUrlListFromAddr(pa),
                uri: cleanStr(pa.uri),
              };
            })
            .sort((a, b) => b.shortSide - a.shortSide || b.bitRate - a.bitRate || b.dataSize - a.dataSize);
          for (const item of sortedImgBr) {
            liveCandidates.push(...item.urls);
            if (!liveUri && item.uri) liveUri = item.uri;
          }
        }
        const vidPa = imgVid.play_addr || imgVid.playAddr;
        if (vidPa) {
          liveCandidates.push(...extractUrlListFromAddr(vidPa));
          if (!liveUri && vidPa.uri) liveUri = cleanStr(vidPa.uri);
        }
      }
      for (const extraLive of [imgObj.video_play_addr, imgObj.videoPlayAddr, imgObj.live_photo, imgObj.livePhoto]) {
        if (!extraLive) continue;
        liveCandidates.push(...extractUrlListFromAddr(extraLive));
        if (!liveUri && typeof extraLive === 'object' && extraLive.uri) {
          liveUri = cleanStr(extraLive.uri);
        }
      }
      const sortedLiveUrls = sortVideoCandidateUrls(liveCandidates);
      if (!sortedLiveUrls.length && liveUri) {
        sortedLiveUrls.push(buildPlayApiUrl(liveUri, '1080p'));
      } else if (liveUri) {
        const playFallback = buildPlayApiUrl(liveUri, '1080p');
        if (!sortedLiveUrls.includes(playFallback)) sortedLiveUrls.push(playFallback);
      }

      const hasLive = sortedLiveUrls.length > 0;
      images.push({
        slideIndex,
        uri: imgUri,
        url: resolved.url,
        fallbackUrls: resolved.fallbackUrls,
        cleanUrls: resolved.cleanUrls,
        watermarkedUrls: resolved.watermarkedUrls,
        isWatermarked: resolved.isWatermarked,
        width,
        height,
        ext: resolved.ext,
        isLive: hasLive,
      });

      if (hasLive) {
        liveVideos.push({
          slideIndex,
          url: sortedLiveUrls[0],
          fallbackUrls: sortedLiveUrls,
          photoIndex: images.length - 1,
          uri: liveUri,
          ext: 'mp4',
        });
      }
    });

    const isNote = mediaType === 2 || mediaType === 42 || awemeType === 68 || isSlides || images.length > 0;
    const rawHasLiveRoom =
      awemeType === 101 ||
      [raw.cell_room, raw.cellRoom, raw.room_data, raw.roomData, raw.live_room, raw.liveRoom].some(isNonEmptyLiveObject);
    const isLiveRoom = isNote ? false : rawHasLiveRoom;

    // 2. 解析影片流（bit_rate[] 主源 + play_addr 次源；不以 download_addr 為主源以免浮水印）
    const videoObj = raw.video && typeof raw.video === 'object' ? raw.video : null;
    const bitRates = [];
    let playAddrStream = null;
    let playUri = '';

    if (videoObj && !isNote) {
      const fallbackW = Number(videoObj.width) || 0;
      const fallbackH = Number(videoObj.height) || 0;
      const pa = videoObj.play_addr || videoObj.playAddr || null;
      if (pa && typeof pa === 'object') {
        playUri = String(pa.uri || '').trim();
        const paUrls = sortVideoCandidateUrls(extractUrlListFromAddr(pa));
        if (paUrls.length) {
          const w = Number(pa.width) || fallbackW;
          const h = Number(pa.height) || fallbackH;
          const shortSide = calcShortSide(w, h, '');
          playAddrStream = {
            gearName: 'play_addr',
            shortSide,
            width: w,
            height: h,
            bitRate: 0,
            dataSize: Number(pa.data_size ?? pa.dataSize) || 0,
            isHevc: false,
            codec: 'h264',
            uri: playUri,
            urls: paUrls,
            qualityLabel: formatResolutionLabel(shortSide),
          };
        }
      }

      const rawBr = Array.isArray(videoObj.bit_rate)
        ? videoObj.bit_rate
        : Array.isArray(videoObj.bitRate)
        ? videoObj.bitRate
        : [];
      for (const b of rawBr) {
        if (!b || typeof b !== 'object') continue;
        const bpa = b.play_addr || b.playAddr || {};
        const urls = sortVideoCandidateUrls(extractUrlListFromAddr(bpa));
        const uri = String(bpa.uri || '').trim();
        if (!playUri && uri) playUri = uri;
        if (!urls.length && !uri) continue;
        const gearName = String(b.gear_name || b.gearName || '').trim();
        const w = Number(bpa.width) || fallbackW;
        const h = Number(bpa.height) || fallbackH;
        const shortSide = calcShortSide(w, h, gearName);
        const hevc = isHevcGear(b, gearName);
        const finalUrls = urls.length ? urls : [buildPlayApiUrl(uri, '1080p')];
        bitRates.push({
          gearName,
          shortSide,
          width: w,
          height: h,
          bitRate: Number(b.bit_rate ?? b.bitRate) || 0,
          dataSize: Number(bpa.data_size ?? bpa.dataSize) || 0,
          isHevc: hevc,
          codec: hevc ? 'HEVC' : 'H.264',
          uri,
          urls: finalUrls,
          qualityLabel: formatResolutionLabel(shortSide),
        });
      }
      sortBitRateList(bitRates);
    }

    // 3. 解析封面（origin_cover -> cover -> cover_original_scale -> dynamic_cover，優先無浮水印 url_list）
    let cover = null;
    if (videoObj) {
      const coverSources = [
        videoObj.origin_cover || videoObj.originCover,
        videoObj.cover,
        videoObj.cover_original_scale || videoObj.coverOriginalScale,
        videoObj.dynamic_cover || videoObj.dynamicCover,
      ];
      const coverClean = [];
      const coverWm = [];
      let coverW = 0;
      let coverH = 0;
      for (const src of coverSources) {
        if (!src) continue;
        const normalList = extractUrlListFromAddr(src, { includeDownload: false });
        const dlList = typeof src === 'object' && !Array.isArray(src)
          ? [...(Array.isArray(src.download_url_list) ? src.download_url_list : []), ...(Array.isArray(src.downloadUrlList) ? src.downloadUrlList : [])]
          : [];
        if (normalList.length || dlList.length) {
          for (const u of normalList) {
            if (isWatermarkedImageUrl(u)) coverWm.push(u);
            else coverClean.push(u);
          }
          for (const u of dlList) coverWm.push(u);
          if (!coverW && src.width) coverW = Number(src.width) || 0;
          if (!coverH && src.height) coverH = Number(src.height) || 0;
        }
      }
      const resolvedCover = resolveImageUrlsForPref(coverClean, coverWm, getImageWatermarkPref());
      if (resolvedCover.url) {
        cover = {
          url: resolvedCover.url,
          fallbackUrls: resolvedCover.fallbackUrls,
          cleanUrls: resolvedCover.cleanUrls,
          watermarkedUrls: resolvedCover.watermarkedUrls,
          isWatermarked: resolvedCover.isWatermarked,
          width: coverW,
          height: coverH,
          ext: resolvedCover.ext,
        };
      }
    }
    // 同源無損優化：若圖文封面提供與 images[0] 相同 TOS 資源鍵的無浮水印 ~noop 簽名 URL，併入 images[0].cleanUrls
    if (isNote && images.length > 0 && cover?.cleanUrls?.length) {
      const img0Key = extractImageResourceKey(images[0].url) || cleanStr(images[0].uri).replace(/^\/+/, '').replace(/^obj\//i, '').toLowerCase();
      if (img0Key) {
        const upgradeNoopUrls = cover.cleanUrls.filter(
          (cu) => !isWatermarkedImageUrl(cu) && isNoopImageUrl(cu) && extractImageResourceKey(cu) === img0Key
        );
        if (upgradeNoopUrls.length) {
          const upgraded = resolveImageUrlsForPref(
            [...upgradeNoopUrls, ...(images[0].cleanUrls || [])],
            images[0].watermarkedUrls || [],
            getImageWatermarkPref()
          );
          if (upgraded.url) {
            images[0].url = upgraded.url;
            images[0].fallbackUrls = upgraded.fallbackUrls;
            images[0].cleanUrls = upgraded.cleanUrls;
            images[0].watermarkedUrls = upgraded.watermarkedUrls;
            images[0].isWatermarked = upgraded.isWatermarked;
            images[0].ext = upgraded.ext;
          }
        }
      }
    }
    if (!cover && images.length) {
      cover = {
        url: images[0].url,
        fallbackUrls: images[0].fallbackUrls,
        cleanUrls: images[0].cleanUrls,
        watermarkedUrls: images[0].watermarkedUrls,
        isWatermarked: images[0].isWatermarked,
        width: images[0].width,
        height: images[0].height,
        ext: images[0].ext,
      };
    }

    // 4. 解析原聲 / BGM（music.play_url.url_list -> music.extra JSON original_song_url）
    let audio = null;
    const musicObj = raw.music && typeof raw.music === 'object' ? raw.music : null;
    if (musicObj) {
      const audioCandidates = [...extractUrlListFromAddr(musicObj.play_url || musicObj.playUrl)];
      if (!audioCandidates.length && typeof musicObj.extra === 'string' && musicObj.extra.trim().startsWith('{')) {
        try {
          const extraObj = JSON.parse(musicObj.extra);
          for (const key of ['original_song_url', 'play_url', 'audio_url']) {
            if (typeof extraObj[key] === 'string') audioCandidates.push(extraObj[key]);
            else if (extraObj[key]) audioCandidates.push(...extractUrlListFromAddr(extraObj[key]));
          }
        } catch {}
      }
      const cleanAudio = [];
      const seenAudio = new Set();
      for (const rawA of audioCandidates) {
        const u = normalizeSignedUrl(rawA);
        if (u && !seenAudio.has(u) && !isExcludedResourceUrl(u) && !isLiveStreamUrl(u)) {
          seenAudio.add(u);
          cleanAudio.push(u);
        }
      }
      if (cleanAudio.length) {
        audio = {
          title: cleanStr(musicObj.title),
          author: cleanStr(musicObj.author) || cleanStr(musicObj.owner_nickname),
          url: cleanAudio[0],
          fallbackUrls: cleanAudio,
          ext: guessAudioExtFromUrl(cleanAudio[0]),
        };
      }
    }

    const record = {
      awemeId,
      author,
      secUid,
      uid,
      uniqueId,
      desc,
      createTimeMs,
      mediaType,
      awemeType,
      isNote,
      isAds,
      isLiveRoom,
      playUri,
      bitRates,
      playAddrStream,
      images,
      liveVideos,
      cover,
      audio,
      source,
      updatedAt: Date.now(),
      score: 0,
    };
    record.score = computeRecordScore(record);
    return record;
  };

  const mergeBitRateLists = (existingList, incomingList) => {
    const bySig = new Map();
    const pushItem = (item) => {
      if (!item || !item.urls?.length) return;
      const sig = `${item.gearName || ''}|${item.shortSide}|${item.bitRate}|${item.isHevc ? 1 : 0}|${item.uri || item.urls[0]}`;
      if (!bySig.has(sig)) {
        bySig.set(sig, { ...item, urls: sortVideoCandidateUrls(item.urls) });
      } else {
        const prev = bySig.get(sig);
        prev.urls = sortVideoCandidateUrls([...prev.urls, ...item.urls]);
        if (item.dataSize > prev.dataSize) prev.dataSize = item.dataSize;
        if (!prev.uri && item.uri) prev.uri = item.uri;
      }
    };
    for (const x of existingList || []) pushItem(x);
    for (const x of incomingList || []) pushItem(x);
    return sortBitRateList([...bySig.values()]);
  };

  const upsertAwemeRecord = (incoming, activeIdHint = '') => {
    if (!incoming || !isValidAwemeId(incoming.awemeId)) return null;
    const id = incoming.awemeId;

    if (!cache.awemeById.has(id)) {
      if (cache.awemeById.size >= MAX_AWEME_CACHE_SIZE) {
        for (const [k] of cache.awemeById) {
          if (k !== activeIdHint) {
            cache.awemeById.delete(k);
            break;
          }
        }
      }
      cache.awemeById.set(id, incoming);
      return incoming;
    }

    const existing = cache.awemeById.get(id);
    const incomingBetter = incoming.score > existing.score;

    // 補齊缺失標量欄位（若新資料評分更高則優先升級）
    if (!existing.author || (incomingBetter && incoming.author)) existing.author = incoming.author || existing.author;
    if (!existing.secUid || (incomingBetter && incoming.secUid)) existing.secUid = incoming.secUid || existing.secUid;
    if (!existing.uid || (incomingBetter && incoming.uid)) existing.uid = incoming.uid || existing.uid;
    if (!existing.uniqueId || (incomingBetter && incoming.uniqueId)) existing.uniqueId = incoming.uniqueId || existing.uniqueId;
    if (!existing.desc || (incomingBetter && incoming.desc)) existing.desc = incoming.desc || existing.desc;
    if (!existing.createTimeMs && incoming.createTimeMs) existing.createTimeMs = incoming.createTimeMs;
    if (!existing.playUri && incoming.playUri) existing.playUri = incoming.playUri;
    if (incoming.isNote) {
      existing.isNote = true;
      existing.isLiveRoom = false;
    }
    if (incoming.isAds) existing.isAds = true;
    if (incoming.isLiveRoom && !existing.isNote && !existing.images.length) {
      existing.isLiveRoom = true;
    }

    // 合併影片檔位（絕不丟失高畫質檔位）
    if (incoming.bitRates?.length) {
      existing.bitRates = mergeBitRateLists(existing.bitRates, incoming.bitRates);
    }
    if (incoming.playAddrStream) {
      if (!existing.playAddrStream || incoming.playAddrStream.shortSide > existing.playAddrStream.shortSide) {
        existing.playAddrStream = incoming.playAddrStream;
      } else {
        existing.playAddrStream.urls = sortVideoCandidateUrls([
          ...existing.playAddrStream.urls,
          ...incoming.playAddrStream.urls,
        ]);
      }
    }

    // 合併圖文與 Live Photo（分離合併 cleanUrls / watermarkedUrls，防止浮水印連結頂回首選）
    const mergeSingleImageEntry = (primary, secondary) => {
      const pClean = Array.isArray(primary.cleanUrls) ? primary.cleanUrls : [];
      const sClean = Array.isArray(secondary?.cleanUrls) ? secondary.cleanUrls : [];
      const pWm = Array.isArray(primary.watermarkedUrls) ? primary.watermarkedUrls : [];
      const sWm = Array.isArray(secondary?.watermarkedUrls) ? secondary.watermarkedUrls : [];
      const resolved = resolveImageUrlsForPref([...pClean, ...sClean], [...pWm, ...sWm], getImageWatermarkPref());
      return {
        ...primary,
        uri: primary.uri || secondary?.uri || '',
        url: resolved.url || primary.url,
        fallbackUrls: resolved.fallbackUrls.length ? resolved.fallbackUrls : primary.fallbackUrls,
        cleanUrls: resolved.cleanUrls,
        watermarkedUrls: resolved.watermarkedUrls,
        isWatermarked: resolved.isWatermarked,
        ext: resolved.url ? resolved.ext : primary.ext,
        isLive: Boolean(primary.isLive || secondary?.isLive),
      };
    };

    if (incoming.images?.length) {
      if (!existing.images.length || incoming.images.length > existing.images.length || incomingBetter) {
        const prevImages = existing.images || [];
        existing.images = incoming.images.map((incImg, i) => {
          const prevImg = prevImages[i];
          if (prevImg && (!prevImg.uri || !incImg.uri || prevImg.uri === incImg.uri)) {
            return mergeSingleImageEntry(incImg, prevImg);
          }
          return incImg;
        });
      } else {
        for (let i = 0; i < existing.images.length && i < incoming.images.length; i++) {
          existing.images[i] = mergeSingleImageEntry(existing.images[i], incoming.images[i]);
        }
      }
    }
    if (existing.isNote || existing.images.length > 0) {
      existing.isLiveRoom = false;
    }
    if (incoming.liveVideos?.length) {
      if (!existing.liveVideos.length || incoming.liveVideos.length > existing.liveVideos.length || incomingBetter) {
        existing.liveVideos = incoming.liveVideos;
      }
    }

    if (incoming.cover && (!existing.cover || incomingBetter)) {
      existing.cover = incoming.cover;
    }
    if (incoming.audio && (!existing.audio || incomingBetter)) {
      existing.audio = incoming.audio;
    }

    if (incomingBetter) existing.source = incoming.source;
    existing.updatedAt = Date.now();
    existing.score = computeRecordScore(existing);
    return existing;
  };

  // ====== 畫質偏好仲裁 ======
  const selectPreferredVideoStream = (record, pref = getVideoQualityPref()) => {
    if (!record || record.isNote || record.isLiveRoom) return null;
    const brs = Array.isArray(record.bitRates) ? record.bitRates : [];

    // 1. original 模式：使用 play_addr.uri 構造無浮水印原畫直鏈，並保留最佳 bit_rate 作備援
    if (pref === 'original' && record.playUri) {
      const origUrl = buildPlayApiUrl(record.playUri, 'default', '&improve_bitrate=1');
      const bestBr = brs[0] || record.playAddrStream;
      const fallbackUrls = sortVideoCandidateUrls([origUrl, ...(bestBr?.urls || [])]);
      // 確保原畫直鏈位於首位（優先嘗試 ratio=default）
      const ordered = [origUrl, ...fallbackUrls.filter((u) => u !== origUrl)];
      return {
        gearName: 'original_default',
        shortSide: bestBr?.shortSide || 0,
        width: bestBr?.width || 0,
        height: bestBr?.height || 0,
        bitRate: bestBr?.bitRate || 0,
        dataSize: 0, // ratio=default 大小未知，自動觸發大檔 GM_download 分流保護
        isHevc: false,
        codec: '原畫',
        uri: record.playUri,
        urls: ordered,
        qualityLabel: bestBr?.shortSide ? `原畫/${formatResolutionLabel(bestBr.shortSide)}` : '原畫',
        isOriginalRatioDefault: true,
      };
    }

    if (brs.length) {
      if (pref === 'h264') {
        const h264 = brs.find((b) => !b.isHevc);
        if (h264) return { ...h264, isOriginalRatioDefault: false };
      }
      return { ...brs[0], isOriginalRatioDefault: false };
    }

    if (record.playAddrStream) {
      return { ...record.playAddrStream, isOriginalRatioDefault: false };
    }
    if (record.playUri) {
      const fallbackPlay = buildPlayApiUrl(record.playUri, '1080p');
      return {
        gearName: 'play_uri_fallback',
        shortSide: 0,
        width: 0,
        height: 0,
        bitRate: 0,
        dataSize: 0,
        isHevc: false,
        codec: 'H.264',
        uri: record.playUri,
        urls: [fallbackPlay],
        qualityLabel: '標準',
        isOriginalRatioDefault: false,
      };
    }
    return null;
  };

  // ====== 通用有界遞迴提取器（單一 JSON ＋ 串流 NDJSON，深度 <= 8、節點上限 <= 120000）======
  const MAX_WALK_DEPTH = 8;
  const MAX_WALK_NODES = 120000;

  const ingestUserProfileObj = (userObj) => {
    if (!userObj || typeof userObj !== 'object') return;
    const secUid = cleanStr(userObj.sec_uid) || cleanStr(userObj.secUid);
    const uid = cleanStr(userObj.uid);
    const nickname = cleanStr(userObj.nickname);
    const uniqueId = cleanStr(userObj.unique_id) || cleanStr(userObj.short_id);
    if (!nickname) return;
    const profile = { secUid, uid, nickname, uniqueId };
    if (secUid) cache.authorsBySecUid.set(secUid, profile);
    if (uid) cache.authorsByUid.set(uid, profile);
  };

  const ingestPayloadObject = (rootObj, source = 'API', activeIdHint = '') => {
    if (!rootObj || typeof rootObj !== 'object') return 0;
    let ingestedCount = 0;
    let nodeCount = 0;
    const visited = new WeakSet();

    const walk = (node, depth) => {
      if (!node || typeof node !== 'object' || depth > MAX_WALK_DEPTH || nodeCount >= MAX_WALK_NODES) return;
      if (visited.has(node)) return;
      visited.add(node);
      nodeCount++;

      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          if (nodeCount >= MAX_WALK_NODES) break;
          walk(node[i], depth + 1);
        }
        return;
      }

      // 作者檔案補全 (/user/profile/other/)
      if (node.user && typeof node.user === 'object' && (node.user.sec_uid || node.user.uid)) {
        ingestUserProfileObj(node.user);
      }

      // 辨識作品物件（支援 snake_case API 與 camelCase SSR）
      const maybeId = node.aweme_id ?? node.awemeId;
      if (
        isValidAwemeId(maybeId) &&
        (node.video || node.images || node.author || node.authorInfo || node.music || node.cell_room || node.desc !== undefined)
      ) {
        const rec = parseRawAwemeObject(node, source);
        if (rec) {
          upsertAwemeRecord(rec, activeIdHint);
          ingestedCount++;
        }
        return; // 已提取此作品，不需再展開其深層子欄位
      }

      // 優先走訪常見頂層陣列／包裝欄位（包含 follow/feed 的 data[].aweme 與 search 的 data[].aweme_info）
      const priorityKeys = ['aweme_detail', 'awemeDetail', 'aweme', 'aweme_info', 'awemeInfo', 'aweme_list', 'awemeList', 'data', 'items', 'list'];
      const walked = new Set();
      for (const pk of priorityKeys) {
        if (Object.prototype.hasOwnProperty.call(node, pk)) {
          walked.add(pk);
          const child = node[pk];
          if (child && typeof child === 'object') walk(child, depth + 1);
        }
      }
      if (depth >= MAX_WALK_DEPTH) return;
      for (const k of Object.keys(node)) {
        if (nodeCount >= MAX_WALK_NODES) break;
        if (walked.has(k)) continue;
        const child = node[k];
        if (child && typeof child === 'object') walk(child, depth + 1);
      }
    };

    walk(rootObj, 0);
    if (ingestedCount > 0) scheduleUiUpdate(120);
    return ingestedCount;
  };

  // 同時支援單一 JSON 與串流 NDJSON（/search/stream，自動剝除可選 data: 前綴）
  const ingestPayloadText = (text, source = 'API') => {
    if (typeof text !== 'string' || text.length < 16) return 0;
    const trimmed = text.trim();
    if (!trimmed) return 0;
    try {
      const parsed = JSON.parse(trimmed);
      return ingestPayloadObject(parsed, source);
    } catch {
      // 降級逐行解析 NDJSON / SSE 串流
      let total = 0;
      const lines = trimmed.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (!line) continue;
        if (line.startsWith('data:')) line = line.slice(5).trim();
        if (!line || line === '[DONE]' || (line[0] !== '{' && line[0] !== '[')) continue;
        try {
          const obj = JSON.parse(line);
          total += ingestPayloadObject(obj, `${source}/NDJSON`);
        } catch {}
      }
      return total;
    }
  };

  // ====== @run-at document-start 反偵測純被動網路 Hook（disguiseAsNative + WeakMap）======
  const DOUYIN_API_INCLUDE_RE =
    /\/aweme\/v1\/web\/(?:aweme\/(?:post|detail|favorite|listcollection|related)|tab\/feed|follow\/feed|familiar\/feed|module\/feed|channel\/feed|collects\/video\/list|history\/read|mix\/aweme|general\/search|search\/item|user\/profile\/other)/i;
  const DOUYIN_API_EXCLUDE_RE = /\/(?:comment|commit|report|log|abtest|im)\b/i;

  const isDouyinTargetApi = (rawUrl) => {
    const u = String(rawUrl || '');
    if (!u || DOUYIN_API_EXCLUDE_RE.test(u)) return false;
    return DOUYIN_API_INCLUDE_RE.test(u);
  };

  // 以不可列舉 Object.defineProperty 偽裝包裝函數的 toString() 與 .name
  const disguiseAsNative = (fn, origFn, fallbackName = '') => {
    if (typeof fn !== 'function') return fn;
    const name = (typeof origFn === 'function' && origFn.name) || fallbackName || '';
    const nativeStr = `function ${name}() { [native code] }`;
    try {
      Object.defineProperty(fn, 'name', {
        value: name,
        writable: false,
        enumerable: false,
        configurable: true,
      });
    } catch {}
    try {
      const fakeToString = function toString() {
        return nativeStr;
      };
      Object.defineProperty(fakeToString, 'name', {
        value: 'toString',
        writable: false,
        enumerable: false,
        configurable: true,
      });
      Object.defineProperty(fakeToString, 'toString', {
        value: () => 'function toString() { [native code] }',
        writable: true,
        enumerable: false,
        configurable: true,
      });
      Object.defineProperty(fn, 'toString', {
        value: fakeToString,
        writable: true,
        enumerable: false,
        configurable: true,
      });
    } catch {}
    return fn;
  };

  // 零實例污染：使用私有 WeakMap 記錄每個 XHR 的 { method, url }
  const xhrMetaMap = new WeakMap();

  const onSpaRouteChange = () => {
    try { if (typeof syncVideoAutoCollapseRoute === 'function') syncVideoAutoCollapseRoute(); } catch {}
    scheduleUiUpdate(100);
    if (typeof scheduleAutoHighestQuality === 'function') scheduleAutoHighestQuality();
  };

  const installPassiveNetworkAndHistoryHooks = () => {
    // 1. 被動旁聽 fetch（絕不修改參數／Header／回傳 Promise）
    try {
      const origFetch = pageWin.fetch;
      if (typeof origFetch === 'function') {
        const wrappedFetch = function fetch(...args) {
          const promise = Reflect.apply(origFetch, this, args);
          try {
            const first = args[0];
            const url = typeof first === 'string'
              ? first
              : first instanceof URL
              ? first.href
              : first && typeof first === 'object'
              ? String(first.url || '')
              : '';
            if (isDouyinTargetApi(url) && promise && typeof promise.then === 'function') {
              promise.then((res) => {
                if (!res || !res.ok) return;
                res.clone().text().then((txt) => ingestPayloadText(txt, 'Fetch')).catch(() => {});
              }).catch(() => {});
            }
          } catch {}
          return promise;
        };
        disguiseAsNative(wrappedFetch, origFetch, 'fetch');
        pageWin.fetch = wrappedFetch;
      }
    } catch {}

    // 2. 被動旁聽 XMLHttpRequest.prototype.open / send（零實例污染）
    try {
      const XHR = pageWin.XMLHttpRequest;
      if (XHR?.prototype) {
        const origOpen = XHR.prototype.open;
        const origSend = XHR.prototype.send;
        if (typeof origOpen === 'function' && typeof origSend === 'function') {
          const wrappedOpen = function open(method, url, ...rest) {
            try {
              xhrMetaMap.set(this, {
                method: String(method || 'GET'),
                url: typeof url === 'string' ? url : String(url || ''),
              });
            } catch {}
            return Reflect.apply(origOpen, this, [method, url, ...rest]);
          };
          const wrappedSend = function send(...args) {
            try {
              const meta = xhrMetaMap.get(this);
              if (meta && isDouyinTargetApi(meta.url)) {
                this.addEventListener('load', () => {
                  try {
                    if (this.status < 200 || this.status >= 300) return;
                    const rt = this.responseType;
                    if (!rt || rt === 'text') {
                      ingestPayloadText(this.responseText, 'XHR');
                    } else if (rt === 'json') {
                      ingestPayloadObject(this.response, 'XHR');
                    }
                    // 對 blob / arraybuffer 直接跳過不讀取
                  } catch {}
                });
              }
            } catch {}
            return Reflect.apply(origSend, this, args);
          };
          disguiseAsNative(wrappedOpen, origOpen, 'open');
          disguiseAsNative(wrappedSend, origSend, 'send');
          XHR.prototype.open = wrappedOpen;
          XHR.prototype.send = wrappedSend;
        }
      }
    } catch {}

    // 3. SPA 路由變更監聽（History + popstate + Tampermonkey window.onurlchange）
    try {
      const hist = pageWin.history;
      if (hist) {
        if (typeof hist.pushState === 'function') {
          const origPush = hist.pushState;
          const wrappedPush = function pushState(...args) {
            const ret = Reflect.apply(origPush, this, args);
            onSpaRouteChange();
            return ret;
          };
          disguiseAsNative(wrappedPush, origPush, 'pushState');
          hist.pushState = wrappedPush;
        }
        if (typeof hist.replaceState === 'function') {
          const origReplace = hist.replaceState;
          const wrappedReplace = function replaceState(...args) {
            const ret = Reflect.apply(origReplace, this, args);
            onSpaRouteChange();
            return ret;
          };
          disguiseAsNative(wrappedReplace, origReplace, 'replaceState');
          hist.replaceState = wrappedReplace;
        }
      }
      window.addEventListener('popstate', onSpaRouteChange);
      if ('onurlchange' in window) {
        window.addEventListener('urlchange', onSpaRouteChange);
      }
    } catch {}
  };
  if (!IS_BG_VIEWER_TAB) installPassiveNetworkAndHistoryHooks();

  // ====== SSR 被動掃描（__pace_f 平衡括號物件提取 + #RENDER_DATA / #__UNIVERSAL_DATA_FOR_REHYDRATION__ / #__NEXT_DATA__）======
  const extractBalancedJsonObjects = (str, maxObjects = 40) => {
    if (typeof str !== 'string' || str.length < 30) return [];
    if (!str.includes('aweme_id') && !str.includes('awemeId') && !str.includes('aweme_detail') && !str.includes('aweme_list')) {
      return [];
    }
    const results = [];
    const limitLen = Math.min(str.length, 2500000);
    let i = 0;

    while (i < limitLen && results.length < maxObjects) {
      const start = str.indexOf('{', i);
      if (start < 0 || start >= limitLen) break;
      let depth = 0;
      let inStr = false;
      let escaped = false;
      let end = -1;

      for (let j = start; j < limitLen; j++) {
        const ch = str.charCodeAt(j);
        if (inStr) {
          if (escaped) {
            escaped = false;
          } else if (ch === 92) { // '\'
            escaped = true;
          } else if (ch === 34) { // '"'
            inStr = false;
          }
        } else {
          if (ch === 34) {
            inStr = true;
          } else if (ch === 123) { // '{'
            depth++;
          } else if (ch === 125) { // '}'
            depth--;
            if (depth === 0) {
              end = j;
              break;
            }
          }
        }
      }

      if (end > start) {
        const slice = str.slice(start, end + 1);
        if (slice.includes('aweme_id') || slice.includes('awemeId')) {
          try {
            results.push(JSON.parse(slice));
          } catch {}
        }
        i = end + 1;
      } else {
        i = start + 1;
      }
    }
    return results;
  };

  let ssrScannedCount = 0;
  let lastPaceLen = 0;
  const scanSsrPassive = () => {
    let total = 0;
    try {
      const pace = unwrapXray(pageWin.__pace_f);
      if (Array.isArray(pace) && pace.length > lastPaceLen) {
        for (let idx = lastPaceLen; idx < pace.length; idx++) {
          const chunk = unwrapXray(pace[idx]);
          if (!chunk) continue;
          if (typeof chunk === 'string') {
            for (const obj of extractBalancedJsonObjects(chunk)) {
              total += ingestPayloadObject(obj, 'SSR_pace');
            }
          } else if (Array.isArray(chunk)) {
            for (const sub of chunk) {
              if (typeof sub === 'string') {
                for (const obj of extractBalancedJsonObjects(sub)) {
                  total += ingestPayloadObject(obj, 'SSR_pace');
                }
              } else if (sub && typeof sub === 'object') {
                total += ingestPayloadObject(sub, 'SSR_pace');
              }
            }
          } else if (typeof chunk === 'object') {
            total += ingestPayloadObject(chunk, 'SSR_pace');
          }
        }
        lastPaceLen = pace.length;
      }
    } catch {}

    if (ssrScannedCount < 2) {
      const scriptIds = ['RENDER_DATA', '__UNIVERSAL_DATA_FOR_REHYDRATION__', '__NEXT_DATA__'];
      for (const sid of scriptIds) {
        try {
          const el = document.getElementById(sid);
          const raw = el?.textContent?.trim();
          if (!raw || raw.length < 20) continue;
          let parsed = null;
          try {
            parsed = JSON.parse(raw);
          } catch {
            try { parsed = JSON.parse(decodeURIComponent(raw)); } catch {}
          }
          if (parsed && typeof parsed === 'object') {
            total += ingestPayloadObject(parsed, `SSR_${sid}`);
          }
        } catch {}
      }
      if (document.readyState === 'complete') ssrScannedCount = 2;
      else ssrScannedCount = 1;
    }
    return total;
  };
  // ====== 焦點容器、DOM 防坑解析、直播／廣告判別與嚴格 idOK 校驗 ======
  let hoveredProfileCard = null; // { awemeId, kind, url, author, secUid }

  const getVisibleModalContainer = () => {
    const modals = document.querySelectorAll('[data-e2e="modal-video-container"]');
    for (const m of modals) {
      if (isElementVisible(m)) return m;
    }
    return null;
  };

  // 核心：優先選可見彈窗內的 [data-e2e="feed-active-video"][data-e2e-vid]，其次全局可見的
  const getActiveFocusContainer = () => {
    const modal = getVisibleModalContainer();
    if (modal) {
      const inModal = modal.querySelectorAll('[data-e2e="feed-active-video"][data-e2e-vid]');
      for (const el of inModal) {
        if (isElementVisible(el)) return { el, inModal: true, modal };
      }
      // 彈窗可見但尚無 feed-active-video（如部分圖文彈窗），退回彈窗容器本身
      return { el: modal, inModal: true, modal };
    }
    const allActive = document.querySelectorAll('[data-e2e="feed-active-video"][data-e2e-vid]');
    let best = null;
    let bestArea = 0;
    for (const el of allActive) {
      if (!isElementVisible(el)) continue;
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      if (area > bestArea) {
        bestArea = area;
        best = el;
      }
    }
    if (best) return { el: best, inModal: false, modal: null };
    return { el: null, inModal: false, modal: null };
  };

  const extractSecUidFromHref = (rawHref) => {
    const m = String(rawHref || '').match(/\/user\/([A-Za-z0-9_-]{8,})/);
    return m ? m[1] : '';
  };

  const extractAwemeIdFromUrl = (rawUrl) => {
    const s = String(rawUrl || '');
    const m = s.match(/\/(?:video|note|slides)\/(\d{10,25})/);
    return m ? m[1] : '';
  };

  const isCleanAuthorNickname = (raw) => {
    const s = String(raw || '').replace(/^@+/, '').trim();
    if (!s || s.length > 60) return false;
    if (NAV_NICKNAME_BLACKLIST.has(s)) return false;
    if (/^\d+(?:\.\d+)?[万萬千wWkK]?$/.test(s)) return false;
    return true;
  };

  // 嚴格 ID 一致性校驗（idOK）：帶 aweme_id 但不等於目標 ID 一律丟棄
  const idOK = (candidateId, targetId) => {
    const c = String(candidateId || '').trim();
    const t = String(targetId || '').trim();
    if (!t) return true;
    if (!c) return true;
    return c === t;
  };

  const isAuthorProfilePage = () => {
    if (/^\/user\/[A-Za-z0-9_-]+/.test(location.pathname)) return true;
    return Boolean(document.querySelector('[data-e2e="user-detail"]'));
  };

  const resolveNoteDetailContainer = () => {
    const main = document.querySelector('main[data-e2e="note-detail"]');
    if (main && isElementVisible(main)) return main;
    for (const sel of ['[data-e2e="player-container"]', '.focusPanel']) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (el.closest?.('.noteSideBarContainer')) continue;
        if (isElementVisible(el)) return el;
      }
    }
    return null;
  };

  // 焦點 aweme_id 解析優先序（對齊 Handoff Section 5；修正 /note/ 詳情頁勿誤抓右側推薦欄 #sliderVideo）
  const resolveFocusIdentity = () => {
    const active = getActiveFocusContainer();
    const sp = new URLSearchParams(location.search || '');
    const pathMatch = location.pathname.match(/^\/(video|note|slides)\/(\d{10,25})(?:\/|$)/i);
    const pathKind = pathMatch ? pathMatch[1].toLowerCase() : '';
    const pathId = pathMatch ? pathMatch[2] : '';
    const queryId = [sp.get('modal_id'), sp.get('aweme_id')].find((v) => isValidAwemeId(v)) || '';
    const profilePage = isAuthorProfilePage();

    if (!active.inModal && (pathKind === 'note' || pathKind === 'slides')) {
      const noteDetailContainer = resolveNoteDetailContainer();
      const activeIsSidebarOrNonCarousel = Boolean(
        !active.el ||
        active.el.closest?.('.noteSideBarContainer') ||
        !active.el.querySelector?.('.focusPanel, .dySwiperSlide, [data-e2e="player-container"]')
      );
      if (noteDetailContainer && activeIsSidebarOrNonCarousel) {
        if (pathId) {
          return {
            awemeId: pathId,
            source: 'note_detail_path',
            inModal: false,
            isDetailPage: true,
            isProfileGridIdle: false,
            urlKindHint: pathKind,
            container: noteDetailContainer,
          };
        }
        active.el = noteDetailContainer;
      }
    }

    // 1. 可見 [data-e2e="feed-active-video"][data-e2e-vid]（彈窗優先）
    if (active.el) {
      const vid = (active.el.getAttribute('data-e2e-vid') || '').trim();
      if (isValidAwemeId(vid)) {
        return {
          awemeId: vid,
          source: active.inModal ? 'modal_active' : 'feed_active',
          inModal: active.inModal,
          isDetailPage: Boolean(pathId),
          isProfileGridIdle: false,
          urlKindHint: pathKind,
          container: active.el,
        };
      }
      // 彈窗內可能把 ID 掛在 [data-e2e="video-info"][data-e2e-aweme-id]
      const infoEl = active.el.querySelector('[data-e2e="video-info"][data-e2e-aweme-id], [data-e2e="detail-video-info"][data-e2e-aweme-id]');
      const infoId = (infoEl?.getAttribute('data-e2e-aweme-id') || '').trim();
      if (isValidAwemeId(infoId)) {
        return {
          awemeId: infoId,
          source: active.inModal ? 'modal_info' : 'feed_info',
          inModal: active.inModal,
          isDetailPage: Boolean(pathId),
          isProfileGridIdle: false,
          urlKindHint: pathKind,
          container: active.el,
        };
      }
    }

    // 2. URL Query ?modal_id= / ?aweme_id=
    if (queryId) {
      return {
        awemeId: queryId,
        source: 'query',
        inModal: Boolean(active.inModal || sp.get('modal_id')),
        isDetailPage: Boolean(pathId),
        isProfileGridIdle: false,
        urlKindHint: pathKind,
        container: active.el || document.querySelector('[data-e2e="modal-video-container"]'),
      };
    }

    // 3. URL Path /video/<id>、/note/<id>、/slides/<id>
    if (pathId) {
      return {
        awemeId: pathId,
        source: 'path',
        inModal: false,
        isDetailPage: true,
        isProfileGridIdle: false,
        urlKindHint: pathKind,
        container: active.el || document.querySelector('[data-e2e="detail-video-info"]')?.closest('main, [class*="detail"], body') || null,
      };
    }

    // 4. [data-e2e="detail-video-info"][data-e2e-aweme-id]
    const detailInfo = document.querySelector('[data-e2e="detail-video-info"][data-e2e-aweme-id]');
    if (detailInfo && isElementVisible(detailInfo)) {
      const did = (detailInfo.getAttribute('data-e2e-aweme-id') || '').trim();
      if (isValidAwemeId(did)) {
        return {
          awemeId: did,
          source: 'detail_dom',
          inModal: false,
          isDetailPage: true,
          isProfileGridIdle: false,
          urlKindHint: '',
          container: detailInfo.closest('main, [class*="detail"]') || document.body,
        };
      }
    }

    // 5. 作者主頁網格無彈窗時：若有懸停預覽卡片則預覽該卡片，否則標記為閒置自動收合
    if (profilePage && hoveredProfileCard && isValidAwemeId(hoveredProfileCard.awemeId)) {
      return {
        awemeId: hoveredProfileCard.awemeId,
        source: 'profile_hover',
        inModal: false,
        isDetailPage: false,
        isProfileGridIdle: false,
        urlKindHint: hoveredProfileCard.kind || '',
        container: null,
      };
    }

    return {
      awemeId: '',
      source: 'none',
      inModal: false,
      isDetailPage: false,
      isProfileGridIdle: profilePage,
      urlKindHint: '',
      container: null,
    };
  };

  // 安全尋找 active 容器內的主播放器 <video>（排除直播小窗與預建播放器）
  const findActiveMainVideoEl = (container) => {
    const scope = container || document;
    const candidates = scope.querySelectorAll('xg-video-container video, .xgplayer video, video');
    let best = null;
    let bestScore = -1;
    for (const v of candidates) {
      if (v.closest(EXCLUDED_VIDEO_ANCESTOR_SEL)) continue;
      if (v.closest(`#${PANEL_ROOT_ID}`)) continue;
      if (!isElementVisible(v)) continue;
      const r = v.getBoundingClientRect();
      const area = r.width * r.height;
      const bonus = v.closest('xg-video-container') ? 1000000 : 0;
      const playingBonus = !v.paused && !v.ended ? 500000 : 0;
      const sc = area + bonus + playingBonus;
      if (sc > bestScore) {
        bestScore = sc;
        best = v;
      }
    }
    return best;
  };

  // 真直播 vs 直播小窗 vs 廣告判別
  const detectActiveLiveOrAd = (container, videoEl, record, focus = null) => {
    const isNotePageOrRecord = Boolean(
      record?.isNote ||
      record?.images?.length > 0 ||
      focus?.urlKindHint === 'note' ||
      focus?.urlKindHint === 'slides' ||
      (!focus?.inModal && /^\/(?:note|slides)\//i.test(location.pathname))
    );
    let isLive = isNotePageOrRecord ? false : Boolean(record?.isLiveRoom);
    let isAd = Boolean(record?.isAds);

    if (!isNotePageOrRecord && !isLive && videoEl) {
      if (videoEl.duration === Infinity) isLive = true;
      const srcStr = videoEl.currentSrc || videoEl.src || videoEl.querySelector('source[src]')?.src || '';
      if (srcStr && isLiveStreamUrl(srcStr)) isLive = true;
    }

    if (container && container.nodeType === 1) {
      // 真直播：active 容器內 .time-live-tag 可見（正常影片為 0×0 隱藏）
      if (!isNotePageOrRecord && !isLive) {
        const liveTags = container.querySelectorAll('.time-live-tag');
        for (const tag of liveTags) {
          if (tag.closest(EXCLUDED_VIDEO_ANCESTOR_SEL)) continue;
          if (isElementVisible(tag)) {
            isLive = true;
            break;
          }
        }
      }
      // 可見 [data-e2e] 含獨立詞 live（排除 live-avatar 與 .LivePlayer_Preview）
      if (!isNotePageOrRecord && !isLive) {
        const e2eEls = container.querySelectorAll('[data-e2e]');
        for (const el of e2eEls) {
          if (el.closest(EXCLUDED_VIDEO_ANCESTOR_SEL)) continue;
          const val = (el.getAttribute('data-e2e') || '').trim();
          if (!val || /live[-_]?avatar/i.test(val)) continue;
          if (/(?:^|[-_\s])live(?:$|[-_\s])/i.test(val) && isElementVisible(el)) {
            isLive = true;
            break;
          }
        }
      }
      // 廣告：可見 svg[viewBox="0 0 30 16"] 或可見廣告標記
      if (!isAd) {
        const adSvgs = container.querySelectorAll('svg[viewBox="0 0 30 16"]');
        for (const svg of adSvgs) {
          if (isElementVisible(svg)) {
            isAd = true;
            break;
          }
        }
      }
      if (!isAd) {
        const adEls = container.querySelectorAll('[data-e2e*="ad-"], [data-e2e="video-ad"], .ad-tag');
        for (const el of adEls) {
          if (isElementVisible(el)) {
            isAd = true;
            break;
          }
        }
      }
    }

    return { isLive, isAd };
  };

  // DOM 資訊兜底（嚴格限定在 active 容器，且絕不從 img[alt] 取日期！）
  const scrapeActiveDomFallback = (focus) => {
    const out = {
      author: '',
      secUid: '',
      desc: '',
      domTimeText: '',
      domVideoStream: null,
      domImages: [],
    };
    const scope = focus.container;
    const targetId = focus.awemeId;

    // 若容器帶有 data-e2e-vid 或 data-e2e-aweme-id，先做 idOK 校驗
    if (scope && scope instanceof Element) {
      const scopeVid = scope.getAttribute('data-e2e-vid') || scope.getAttribute('data-e2e-aweme-id') || '';
      if (!idOK(scopeVid, targetId)) return out;

      // 確認 video-info 區塊的 idOK
      const infoWrap =
        scope.querySelector('[data-e2e="video-info"][data-e2e-aweme-id]') ||
        scope.querySelector('[data-e2e="detail-video-info"][data-e2e-aweme-id]') ||
        scope;
      const infoId = infoWrap.getAttribute?.('data-e2e-aweme-id') || '';
      const infoMatches = idOK(infoId, targetId);

      if (infoMatches) {
        // 1. 優先認 @ 開頭作者連結與 feed-video-nickname
        const nickCandidates = [
          ...infoWrap.querySelectorAll('[data-e2e="feed-video-nickname"]'),
          ...infoWrap.querySelectorAll('a[href*="/user/"]'),
          ...scope.querySelectorAll('[data-e2e="feed-video-nickname"]'),
        ];
        // 先找文字帶 @ 的連結
        for (const el of nickCandidates) {
          if (el.closest(EXCLUDED_VIDEO_ANCESTOR_SEL)) continue;
          const txt = (el.textContent || '').trim();
          if (txt.startsWith('@') && isCleanAuthorNickname(txt)) {
            out.author = txt.replace(/^@+/, '').trim();
            const su = extractSecUidFromHref(el.getAttribute('href') || '');
            if (su) out.secUid = su;
            break;
          }
        }
        // 再退回無 @ 前綴但通過黑名單的 nickname
        if (!out.author) {
          for (const el of nickCandidates) {
            if (el.closest(EXCLUDED_VIDEO_ANCESTOR_SEL)) continue;
            const txt = (el.textContent || '').trim();
            if (isCleanAuthorNickname(txt)) {
              out.author = txt.replace(/^@+/, '').trim();
              const su = extractSecUidFromHref(el.getAttribute('href') || '');
              if (su) out.secUid = su;
              break;
            }
          }
        }

        // 2. 作者 sec_uid（a[data-e2e="video-avatar"] 優先）
        if (!out.secUid) {
          const avatarLink = scope.querySelector('a[data-e2e="video-avatar"][href*="/user/"]') ||
            infoWrap.querySelector('a[href*="/user/"]');
          if (avatarLink) out.secUid = extractSecUidFromHref(avatarLink.getAttribute('href') || '');
        }

        // 3. 作品文案與發布時間（嚴禁讀 img[alt]）
        const descEl = infoWrap.querySelector('[data-e2e="video-desc"]') || scope.querySelector('[data-e2e="video-desc"]');
        if (descEl) out.desc = (descEl.textContent || '').trim();

        const timeEl =
          infoWrap.querySelector('.video-create-time .time, .video-create-time') ||
          scope.querySelector('.video-create-time .time, .video-create-time');
        if (timeEl) out.domTimeText = (timeEl.textContent || '').trim();
      }

      // 4. DOM <video> / <source src> 兜底（過濾直播流與排除非作品節點）
      const videoEl = findActiveMainVideoEl(scope);
      if (videoEl) {
        const rawUrls = [];
        for (const srcEl of videoEl.querySelectorAll('source[src]')) {
          const s = srcEl.getAttribute('src') || srcEl.src || '';
          if (s) rawUrls.push(s);
        }
        if (videoEl.currentSrc) rawUrls.push(videoEl.currentSrc);
        if (videoEl.src) rawUrls.push(videoEl.src);
        const sorted = sortVideoCandidateUrls(rawUrls);
        if (sorted.length) {
          const w = Number(videoEl.videoWidth) || 0;
          const h = Number(videoEl.videoHeight) || 0;
          const shortSide = calcShortSide(w, h, '');
          out.domVideoStream = {
            gearName: 'dom_video',
            shortSide,
            width: w,
            height: h,
            bitRate: 0,
            dataSize: 0,
            isHevc: false,
            codec: 'DOM',
            uri: '',
            urls: sorted,
            qualityLabel: shortSide ? formatResolutionLabel(shortSide) : 'DOM流',
            isOriginalRatioDefault: false,
          };
        }
      }

      // 5. 圖文頁 (/note/ 或 /slides/) DOM 原圖兜底（限定左側輪播容器，排除右側欄與模糊背景圖）
      if (focus.urlKindHint === 'note' || focus.urlKindHint === 'slides' || scope.querySelector('.focusPanel, [class*="imageSlider"], [class*="note-slider"]')) {
        const slideRoot =
          scope.querySelector('[data-e2e="player-container"], .focusPanel, [class*="imageSlider"], [class*="note-slider"]') || scope;
        const slideRootInSidebar = Boolean(slideRoot.closest?.('.noteSideBarContainer'));
        const seenUrls = new Set();
        const seenKeys = new Set();
        const imgs = slideRoot.querySelectorAll('img[src]');
        for (const img of imgs) {
          if (img.closest(`a[data-e2e="video-avatar"], [data-e2e="video-avatar"], ${EXCLUDED_VIDEO_ANCESTOR_SEL}, #${PANEL_ROOT_ID}`)) continue;
          if (!slideRootInSidebar && img.closest('.noteSideBarContainer')) continue;
          if (isBlurredBgImg(img)) continue;
          const rawSrc = img.currentSrc || img.src || '';
          const norm = normalizeSignedUrl(rawSrc);
          if (!norm || seenUrls.has(norm) || isExcludedResourceUrl(norm)) continue;
          const r = img.getBoundingClientRect();
          const nw = Number(img.naturalWidth) || 0;
          const nh = Number(img.naturalHeight) || 0;
          // 過濾小圖示與頭像
          if ((nw > 0 && nw < 200 && nh < 200) || (r.width > 0 && r.width < 120 && r.height < 120)) continue;
          if (!isDouyinImageCdnUrl(norm)) continue;
          const resKey = extractImageResourceKey(norm);
          if (resKey && seenKeys.has(resKey)) continue;
          seenUrls.add(norm);
          if (resKey) seenKeys.add(resKey);
          const isWm = isWatermarkedImageUrl(norm);
          out.domImages.push({
            slideIndex: out.domImages.length + 1,
            uri: '',
            url: norm,
            fallbackUrls: [norm],
            cleanUrls: isWm ? [] : [norm],
            watermarkedUrls: isWm ? [norm] : [],
            isWatermarked: isWm,
            width: nw,
            height: nh,
            ext: guessImageExtFromUrl(norm),
            isLive: false,
          });
        }
      }
    }

    // 主頁作者頁面上，若仍缺 secUid 或 author，從 user-info / canonical 補齊
    if (!out.secUid && isAuthorProfilePage()) {
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
      out.secUid = extractSecUidFromHref(canonical) || extractSecUidFromHref(location.pathname);
    }
    if (!out.author && isAuthorProfilePage() && !focus.inModal) {
      const h1 = document.querySelector('[data-e2e="user-info"] h1');
      if (h1 && isCleanAuthorNickname(h1.textContent || '')) {
        out.author = (h1.textContent || '').trim();
      }
    }

    return out;
  };

  // ====== 組裝目前焦點作品完整資料包 (Bundle) ======
  const getCurrentMediaBundle = () => {
    const focus = resolveFocusIdentity();
    const awemeId = focus.awemeId;

    let record = awemeId ? cache.awemeById.get(awemeId) || null : null;
    if (record && !idOK(record.awemeId, awemeId)) record = null;

    const domFb = scrapeActiveDomFallback(focus);
    const videoEl = focus.container ? findActiveMainVideoEl(focus.container) : null;
    const { isLive, isAd } = detectActiveLiveOrAd(focus.container, videoEl, record, focus);

    const secUid =
      record?.secUid ||
      domFb.secUid ||
      (focus.source === 'profile_hover' ? hoveredProfileCard?.secUid || '' : '') ||
      '';
    const profileCache = (secUid && cache.authorsBySecUid.get(secUid)) || (record?.uid && cache.authorsByUid.get(record.uid)) || null;
    const author =
      record?.author ||
      profileCache?.nickname ||
      domFb.author ||
      (focus.source === 'profile_hover' ? hoveredProfileCard?.author || '' : '') ||
      '';
    const desc = record?.desc || domFb.desc || '';
    const createTimeMs = resolveCreateTimeMs(record?.createTimeMs || 0, awemeId, domFb.domTimeText);

    const isNote = Boolean(
      record?.isNote ||
      focus.urlKindHint === 'note' ||
      focus.urlKindHint === 'slides' ||
      (!record && domFb.domImages.length > 0)
    );

    const imagePref = getImageWatermarkPref();
    const rawImageList = record?.images?.length ? record.images : isNote ? domFb.domImages : [];
    const images = rawImageList.map((img) => resolveImageEntryForPref(img, imagePref)).filter(Boolean);
    const liveVideos = record?.liveVideos?.length ? record.liveVideos : [];
    const cover = record?.cover
      ? resolveImageEntryForPref(record.cover, imagePref)
      : images.length
      ? {
          url: images[0].url,
          fallbackUrls: images[0].fallbackUrls,
          cleanUrls: images[0].cleanUrls,
          watermarkedUrls: images[0].watermarkedUrls,
          isWatermarked: images[0].isWatermarked,
          width: images[0].width,
          height: images[0].height,
          ext: images[0].ext,
        }
      : null;
    const audio = record?.audio || null;

    const qualityPref = getVideoQualityPref();
    let preferredVideo = null;
    if (!isNote && !isLive) {
      preferredVideo = selectPreferredVideoStream(record, qualityPref) || domFb.domVideoStream || null;
    }

    const cleanUrl = awemeId
      ? `https://www.douyin.com/${isNote ? 'note' : 'video'}/${awemeId}`
      : `${location.origin}${location.pathname}`;
    const authorUrl = secUid ? `https://www.douyin.com/user/${secUid}` : '';

    return {
      focus,
      awemeId,
      record,
      author,
      secUid,
      uniqueId: record?.uniqueId || profileCache?.uniqueId || '',
      desc,
      createTimeMs,
      isNote,
      isLive,
      isAd,
      preferredVideo,
      bitRates: record?.bitRates || [],
      images,
      liveVideos,
      cover,
      audio,
      cleanUrl,
      authorUrl,
      qualityPref,
      totalCached: cache.awemeById.size,
    };
  };

  // ====== 手動單次補查 API（必須透過 pageWin.fetch 讓 bdms 自動簽 a_bogus+uifid，5s 冷卻 + 熔斷）======
  const tripApiBreaker = (reason) => {
    apiState.blocked = true;
    apiState.blockReason = reason;
    if (typeof updateUi === 'function') updateUi();
    showToast(`⛔ 熔斷保護觸發（${reason}）：本次已停用手動查 API，請保持純被動瀏覽勿再重試`, true, 9000);
  };

  const handleManualApiLookup = async () => {
    if (apiState.blocked) {
      showToast(`⛔ API 查詢已熔斷（${apiState.blockReason}），請重整頁面後再試`, true, 7000);
      return;
    }
    if (apiState.busy) return;

    const bundle = getCurrentMediaBundle();
    const awemeId = bundle.awemeId;
    if (!isValidAwemeId(awemeId)) {
      showToast('尚未偵測到當前作品 ID，請先點開作品或滑動至作品頁', true);
      return;
    }
    if (bundle.isLive) {
      showToast('目前為直播間畫面，不支援補查點播作品 API', true);
      return;
    }
    if (apiState.queriedIds.has(awemeId)) {
      showToast(`作品 [${awemeId}] 已補查過 API，請直接使用下方下載按鈕`);
      return;
    }

    const elapsed = Date.now() - apiState.lastAt;
    if (elapsed < apiState.cooldownMs) {
      const waitSec = Math.ceil((apiState.cooldownMs - elapsed) / 1000);
      showToast(`冷卻保護中：請等 ${waitSec} 秒再查詢`, true);
      return;
    }

    if (typeof pageWin.fetch !== 'function') {
      showToast('無法取得頁面原生 fetch，已取消補查', true);
      return;
    }

    apiState.busy = true;
    apiState.lastAt = Date.now();
    updateUi();

    try {
      const detailUrl = `/aweme/v1/web/aweme/detail/?aweme_id=${encodeURIComponent(awemeId)}&aid=6383&pc_client_type=1&version_code=190500&version_name=19.5.0`;
      const res = await pageWin.fetch(detailUrl, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json, text/plain, */*' },
      });

      if ([401, 403, 429].includes(res.status)) {
        tripApiBreaker(`HTTP ${res.status}`);
        return;
      }

      const text = await res.text();
      if (!text || text.trim().length < 2) {
        tripApiBreaker('回傳空回應（可能觸發風控簽名攔截）');
        return;
      }

      let obj;
      try {
        obj = JSON.parse(text);
      } catch {
        if (/captcha|verify|argus|安全验证|安全驗證/i.test(text.slice(0, 1500))) {
          tripApiBreaker('回傳驗證碼或風控頁');
        } else {
          tripApiBreaker('回傳非 JSON 回應');
        }
        return;
      }

      const statusMsg = `${obj?.status_msg || ''} ${obj?.message || ''}`.toLowerCase();
      if (
        (typeof obj?.status_code === 'number' && obj.status_code !== 0 && /verify|captcha|argus|风控|風控|验证|驗證|频繁|頻繁/.test(statusMsg)) ||
        obj?.verify_data
      ) {
        tripApiBreaker(`風控驗證碼訊號 (${obj.status_code ?? '?'})`);
        return;
      }

      apiState.queriedIds.add(awemeId);
      const count = ingestPayloadObject(obj, 'ManualAPI', awemeId);
      updateUi();
      const updated = getCurrentMediaBundle();
      if (count > 0 && (updated.preferredVideo || updated.images.length || updated.liveVideos.length)) {
        showToast(`✓ 單次 API 補查成功！已載入 [${awemeId}] 高畫質資料`, false, 4500);
      } else {
        showToast(`API 已回應（status_code=${obj?.status_code ?? 0}），無額外可下載媒體`, true, 5000);
      }
    } catch (err) {
      showToast(`API 查詢失敗：${err?.message || err}`, true, 5500);
    } finally {
      apiState.busy = false;
      updateUi();
    }
  };
  // ====== 簽名 CDN 下載引擎（強制 Referer + Magic Bytes 校驗 + 大檔 GM_download 分流 + Motion Photo 封裝）======
  const fmtBytes = (bytes) => {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 100 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1048576) return `${Math.round(n / 1024)} KB`;
    if (n < 10 * 1048576) return `${(n / 1048576).toFixed(2)} MB`;
    if (n < 100 * 1048576) return `${(n / 1048576).toFixed(1)} MB`;
    if (n < 1073741824) return `${Math.round(n / 1048576)} MB`;
    return `${(n / 1073741824).toFixed(2)} GB`;
  };

  const fmtByteProgress = (loaded, total) => {
    const l = Math.max(0, Number(loaded) || 0);
    const t = Math.max(0, Number(total) || 0);
    if (t > 0) {
      if (t >= 1073741824) return `${(l / 1073741824).toFixed(2)}/${(t / 1073741824).toFixed(2)} GB`;
      if (t >= 100 * 1048576) return `${Math.round(l / 1048576)}/${Math.round(t / 1048576)} MB`;
      if (t >= 1048576) return `${(l / 1048576).toFixed(1)}/${(t / 1048576).toFixed(1)} MB`;
      if (t >= 100 * 1024) return `${Math.round(l / 1024)}/${Math.round(t / 1024)} KB`;
      if (t >= 1024) return `${(l / 1024).toFixed(1)}/${(t / 1024).toFixed(1)} KB`;
      return `${Math.round(l)}/${Math.round(t)} B`;
    }
    return l > 0 ? `已接收 ${fmtBytes(l)}` : '連線中...';
  };

  const fmtSpeed = (bytesPerSec) => {
    const bps = Number(bytesPerSec) || 0;
    if (!Number.isFinite(bps) || bps <= 0) return '';
    if (bps < 1024) return `${Math.round(bps)} B/s`;
    if (bps < 100 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`;
    if (bps < 1048576) return `${Math.round(bps / 1024)} KB/s`;
    if (bps < 10 * 1048576) return `${(bps / 1048576).toFixed(2)} MB/s`;
    return `${(bps / 1048576).toFixed(1)} MB/s`;
  };

  const fmtElapsed = (ms) => {
    const sec = Math.max(0, Number(ms) || 0) / 1000;
    if (sec < 10) return `${sec.toFixed(1)}s`;
    if (sec < 60) return `${Math.round(sec)}s`;
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return s > 0 ? `${m}m${s}s` : `${m}m`;
  };

  const createSpeedEstimator = (windowMs = 1500) => {
    let startedAt = Date.now();
    let lastLoaded = 0;
    let samples = [{ t: startedAt, bytes: 0 }];
    const reset = (now = Date.now()) => {
      startedAt = now; lastLoaded = 0; samples = [{ t: now, bytes: 0 }];
    };
    const update = (loaded, total = 0, now = Date.now()) => {
      const l = Math.max(0, Number(loaded) || 0);
      const t = Math.max(0, Number(total) || 0);
      if (l < lastLoaded) reset(now);
      lastLoaded = l;
      samples.push({ t: now, bytes: l });
      while (samples.length > 2 && now - samples[1].t > windowMs) samples.shift();
      const anchor = samples[0];
      const dtMs = now - anchor.t;
      const dBytes = l - anchor.bytes;
      let speedBps = 0;
      if (dtMs >= 120 && dBytes > 0) speedBps = (dBytes * 1000) / dtMs;
      else if (t > 0 && l >= t && l > 0) speedBps = (l * 1000) / Math.max(now - startedAt, 100);
      const pct = t > 0 ? Math.min(100, Math.round((l / t) * 100)) : null;
      return { pct, sizeText: fmtByteProgress(l, t), speedBps, speedText: fmtSpeed(speedBps), elapsedMs: Math.max(0, now - startedAt) };
    };
    return { reset, update };
  };

  const looksLikeHtmlOrJsonBytes = (buf) => {
    const head = String.fromCharCode(...buf.slice(0, Math.min(32, buf.length))).trimStart().toLowerCase();
    return (
      head.startsWith('<!doctype') ||
      head.startsWith('<html') ||
      head.startsWith('<head') ||
      head.startsWith('<body') ||
      head.startsWith('<?xml') ||
      head.startsWith('<script') ||
      head.startsWith('{') ||
      head.startsWith('[')
    );
  };

  // 影片 Magic Bytes 完整性校驗：size > 4096、非 HTML/JSON、驗證 ftyp (.mp4/.mov) 或 EBML 1A 45 DF A3 (.webm/.mkv)
  const validateAndDetectVideoBlob = async (blob, contentType = '') => {
    if (!blob || blob.size <= 4096) {
      return { ok: false, ext: '', reason: `檔案過小 (${blob?.size || 0}B，疑似錯誤頁)` };
    }
    const ct = String(contentType || blob.type || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
      return { ok: false, ext: '', reason: `非影片回應 (${ct})` };
    }
    try {
      const buf = new Uint8Array(await blob.slice(0, 32).arrayBuffer());
      if (looksLikeHtmlOrJsonBytes(buf)) {
        return { ok: false, ext: '', reason: '內容為 HTML/JSON 錯誤頁（偽裝 video/mp4）' };
      }
      // ISO BMFF: offset 4 === 'ftyp'
      if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
        const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]).toLowerCase();
        return { ok: true, ext: brand.startsWith('qt') ? 'mov' : 'mp4', reason: '' };
      }
      // Matroska / WebM EBML header: 1A 45 DF A3
      if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
        const sliceStr = String.fromCharCode(...buf).toLowerCase();
        const ext = sliceStr.includes('matroska') ? 'mkv' : 'webm';
        return { ok: true, ext, reason: '' };
      }
      // 部分 MP4/MOV 可能以 free/wide/mdat/moov 開頭
      const boxType = String.fromCharCode(buf[4], buf[5], buf[6], buf[7]);
      if (['moov', 'mdat', 'free', 'wide'].includes(boxType)) {
        return { ok: true, ext: ct.includes('quicktime') ? 'mov' : 'mp4', reason: '' };
      }
      return { ok: false, ext: '', reason: '未知影片檔頭（Magic Bytes 驗證未通過）' };
    } catch (e) {
      return { ok: false, ext: '', reason: e?.message || '無法讀取檔案標頭' };
    }
  };

  // 圖片 Magic Bytes 完整性校驗與副檔名校正（JPEG / PNG / GIF / WEBP / HEIC / AVIF）
  const validateAndDetectImageBlob = async (blob, contentType = '') => {
    if (!blob || blob.size < 256) return { ok: false, ext: '', reason: '圖片過小或為空' };
    const ct = String(contentType || blob.type || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
      return { ok: false, ext: '', reason: `非圖片回應 (${ct})` };
    }
    try {
      const buf = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
      if (looksLikeHtmlOrJsonBytes(buf)) return { ok: false, ext: '', reason: '內容為 HTML/JSON 錯誤頁' };
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ok: true, ext: 'jpg', reason: '' };
      if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ok: true, ext: 'png', reason: '' };
      if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return { ok: true, ext: 'gif', reason: '' };
      if (
        buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
        buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
      ) {
        return { ok: true, ext: 'webp', reason: '' };
      }
      if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
        const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]).toLowerCase();
        if (brand.includes('avif') || brand.includes('avis')) return { ok: true, ext: 'avif', reason: '' };
        if (brand.includes('heic') || brand.includes('heix') || brand.includes('mif1') || brand.includes('msf1')) {
          return { ok: true, ext: 'heic', reason: '' };
        }
      }
      return { ok: false, ext: '', reason: '未知圖片格式（Magic Bytes 未通過）' };
    } catch (e) {
      return { ok: false, ext: '', reason: e?.message || '讀取失敗' };
    }
  };

  // 音訊 Magic Bytes 校驗（MP3 / M4A / OGG / WAV / FLAC）
  const validateAndDetectAudioBlob = async (blob, contentType = '', url = '') => {
    if (!blob || blob.size < 1024) return { ok: false, ext: '', reason: '音訊檔過小' };
    const ct = String(contentType || blob.type || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json')) return { ok: false, ext: '', reason: `非音訊回應 (${ct})` };
    try {
      const buf = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
      if (looksLikeHtmlOrJsonBytes(buf)) return { ok: false, ext: '', reason: '內容為 HTML/JSON 錯誤頁' };
      if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return { ok: true, ext: 'mp3', reason: '' }; // ID3
      if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return { ok: true, ext: (buf[1] & 0x06) === 0 ? 'aac' : 'mp3', reason: '' };
      if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return { ok: true, ext: 'm4a', reason: '' };
      if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) return { ok: true, ext: 'ogg', reason: '' };
      if (buf[0] === 0x66 && buf[1] === 0x4c && buf[2] === 0x61 && buf[3] === 0x43) return { ok: true, ext: 'flac', reason: '' };
      if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return { ok: true, ext: 'wav', reason: '' };
      if (ct.startsWith('audio/')) return { ok: true, ext: guessAudioExtFromUrl(url), reason: '' };
      return { ok: false, ext: '', reason: '未知音訊標頭' };
    } catch (e) {
      return { ok: false, ext: '', reason: e?.message || '讀取失敗' };
    }
  };

  // 純簽名安全請求：一律附帶 Referer，絕不附加 download_timestamp 或修改 URL
  const fetchBlobOnce = (url, timeoutMs = 60000, onProgress = null) =>
    new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('腳本管理器未啟用 GM_xmlhttpRequest'));
        return;
      }
      let settled = false;
      let req = null;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(hardTimer);
        fn(arg);
      };
      const hardTimer = setTimeout(() => {
        try { req?.abort?.(); } catch {}
        done(reject, Object.assign(new Error('連線逾時 (hard)'), { retryable: true }));
      }, timeoutMs + 6000);

      try {
        req = GM_xmlhttpRequest({
          method: 'GET',
          url,
          responseType: 'blob',
          headers: DOUYIN_MEDIA_HEADERS,
          timeout: timeoutMs,
          onprogress: (e) => {
            if (onProgress && e && typeof e.loaded === 'number') onProgress(e.loaded, e.total || 0);
          },
          onload: (res) => {
            if (res.status < 200 || res.status >= 300 || !res.response) {
              const retryable = res.status >= 500 || res.status === 0 || res.status === 408 || res.status === 429;
              done(reject, Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, retryable }));
              return;
            }
            const blob = res.response;
            if (!blob || blob.size === 0) {
              done(reject, Object.assign(new Error('CDN 回傳空檔 (0B)'), { retryable: true }));
              return;
            }
            const rawHeaders = String(res.responseHeaders || '');
            const mLen = rawHeaders.match(/^content-length:\s*(\d+)/im);
            const want = mLen ? Number(mLen[1]) : 0;
            if (want > 0 && blob.size > 0 && blob.size < want) {
              done(reject, Object.assign(new Error(`位元組不完整 (${blob.size}/${want})`), { retryable: true }));
              return;
            }
            const mCt = rawHeaders.match(/^content-type:\s*([^\r\n;]+)/im);
            const contentType = mCt ? mCt[1].trim().toLowerCase() : String(blob.type || '').toLowerCase();
            if (onProgress && blob.size > 0) {
              try { onProgress(blob.size, want || blob.size); } catch {}
            }
            done(resolve, { blob, contentType, finalUrl: res.finalUrl || url, status: res.status });
          },
          onerror: () => done(reject, Object.assign(new Error('網路錯誤'), { retryable: true })),
          ontimeout: () => done(reject, Object.assign(new Error('連線逾時'), { retryable: true })),
        });
      } catch (e) {
        done(reject, e);
      }
    });

  const fetchBlobWithReferer = async (url, timeoutMs = 60000, onProgress = null, maxAttempts = 2) => {
    let lastErr = new Error('下載失敗');
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fetchBlobOnce(url, timeoutMs, onProgress);
      } catch (e) {
        lastErr = e;
        if (!e?.retryable || attempt >= maxAttempts) break;
        await sleep(500);
      }
    }
    throw lastErr;
  };

  const saveBlobViaAnchor = (blob, filename) => {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
    const revokeMs = blob && blob.size >= 5 * 1024 * 1024 ? 300000 : 120000;
    setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch {} }, revokeMs);
  };

  const saveBlobSmart = (blob, filename) =>
    new Promise((resolve) => {
      if (MEDIA_SAVE_AS_DIALOG && typeof GM_download === 'function' && blob.size < 8 * 1024 * 1024) {
        const objUrl = URL.createObjectURL(blob);
        let settled = false;
        const done = (ok) => {
          if (settled) return;
          settled = true;
          setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch {} }, 30000);
          if (!ok) saveBlobViaAnchor(blob, filename);
          resolve();
        };
        try {
          const ret = GM_download({
            url: objUrl,
            name: filename,
            saveAs: true,
            onload: () => done(true),
            onerror: () => done(false),
            ontimeout: () => done(false),
          });
          if (ret === false) done(false);
        } catch {
          done(false);
        }
        return;
      }
      saveBlobViaAnchor(blob, filename);
      resolve();
    });

  // 大檔串流寫碟（>= 150MB 或未知大小的 ratio=default 4K/8K 原畫，防止瀏覽器 OOM）
  const downloadUrlViaGM = (url, filename, timeoutMs = 300000, onProgress = null) =>
    new Promise((resolve, reject) => {
      if (typeof GM_download !== 'function') {
        reject(new Error('未啟用 GM_download'));
        return;
      }
      let settled = false;
      let lastLoaded = 0;
      let lastTotal = 0;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };
      const timer = setTimeout(() => done(reject, new Error('GM_download 逾時')), timeoutMs);
      try {
        const ret = GM_download({
          url,
          name: filename,
          saveAs: MEDIA_SAVE_AS_DIALOG,
          conflictAction: 'uniquify',
          headers: DOUYIN_MEDIA_HEADERS,
          onprogress: (e) => {
            if (e && typeof e.loaded === 'number') {
              lastLoaded = e.loaded;
              lastTotal = e.total || 0;
              if (onProgress) onProgress(lastLoaded, lastTotal);
            }
          },
          onload: () => {
            if (lastTotal > 0 && lastLoaded > 0 && lastLoaded < lastTotal) {
              done(reject, new Error(`位元組不完整 (${lastLoaded}/${lastTotal})`));
              return;
            }
            done(resolve, { size: lastLoaded || lastTotal || 0, finalName: filename, streamed: true });
          },
          onerror: (err) => done(reject, new Error(err?.error || err?.details || 'GM_download 失敗')),
          ontimeout: () => done(reject, new Error('GM_download 逾時')),
        });
        if (ret === false) done(reject, new Error('GM_download 被拒絕'));
      } catch (e) {
        done(reject, e);
      }
    });

  const fetchVerifiedImageBlob = async (urls, { timeoutMs = 30000, onProgress = null } = {}) => {
    const candidates = [...new Set((urls || []).filter(Boolean))];
    let lastErr = new Error('無可用圖片網址');
    for (const u of candidates) {
      try {
        const { blob, contentType } = await fetchBlobWithReferer(u, timeoutMs, onProgress, 2);
        const check = await validateAndDetectImageBlob(blob, contentType);
        if (check.ok) return { blob, ext: check.ext, usedUrl: u };
        lastErr = new Error(check.reason || '圖片驗證失敗');
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  const fetchVerifiedVideoBlob = async (urls, { timeoutMs = 150000, onProgress = null } = {}) => {
    const candidates = [...new Set((urls || []).filter(Boolean))];
    let lastErr = new Error('無可用影片網址');
    for (const u of candidates) {
      try {
        const { blob, contentType } = await fetchBlobWithReferer(u, timeoutMs, onProgress, 2);
        const check = await validateAndDetectVideoBlob(blob, contentType);
        if (check.ok) return { blob, ext: check.ext, usedUrl: u };
        lastErr = new Error(check.reason || '影片檔頭驗證失敗');
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  const downloadOneImage = async (imgObj, filename, { onProgress = null } = {}) => {
    const urls = imgObj.fallbackUrls?.length ? imgObj.fallbackUrls : [imgObj.url];
    const { blob, ext } = await fetchVerifiedImageBlob(urls, { timeoutMs: 30000, onProgress });
    const finalName = replaceFilenameExt(filename, ext);
    await saveBlobSmart(blob, finalName);
    return { size: blob.size, finalName };
  };

  const downloadOneVideo = async (stream, filename, { onProgress = null } = {}) => {
    const candidates = stream.urls?.length ? stream.urls : [];
    if (!candidates.length) throw new Error('無可用影片節點');

    // 大檔記憶體分流：>= 150MB 或未知大小的 ratio=default 原畫自動切 GM_download 串流寫碟
    const shouldStream =
      (Number(stream.dataSize) || 0) >= LARGE_VIDEO_BYTES_THRESHOLD ||
      (Boolean(stream.isOriginalRatioDefault) && (!(Number(stream.dataSize) > 0) || stream.dataSize >= LARGE_VIDEO_BYTES_THRESHOLD));

    if (shouldStream && typeof GM_download === 'function') {
      let lastStreamErr = new Error('GM_download 串流失敗');
      for (const u of candidates) {
        try {
          return await downloadUrlViaGM(u, filename, 360000, onProgress);
        } catch (e) {
          lastStreamErr = e;
        }
      }
      // 若已知確切大於 150MB 則直接報錯不硬塞記憶體；若大小未知則可安全退回 Blob 校驗
      if ((Number(stream.dataSize) || 0) >= LARGE_VIDEO_BYTES_THRESHOLD) throw lastStreamErr;
    }

    const { blob, ext } = await fetchVerifiedVideoBlob(candidates, { timeoutMs: 180000, onProgress });
    const finalName = replaceFilenameExt(filename, ext);
    saveBlobViaAnchor(blob, finalName);
    return { size: blob.size, finalName };
  };

  const downloadOneAudio = async (audioObj, filename, { onProgress = null } = {}) => {
    const candidates = audioObj.fallbackUrls?.length ? audioObj.fallbackUrls : [audioObj.url];
    let lastErr = new Error('原聲下載失敗');
    for (const u of candidates) {
      try {
        const { blob, contentType } = await fetchBlobWithReferer(u, 60000, onProgress, 2);
        const check = await validateAndDetectAudioBlob(blob, contentType, u);
        if (check.ok) {
          const finalName = replaceFilenameExt(filename, check.ext);
          await saveBlobSmart(blob, finalName);
          return { size: blob.size, finalName };
        }
        lastErr = new Error(check.reason || '音訊驗證失敗');
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  // ====== 純前端 Android Motion Photo 合成器（SOI -> APP1 XMP -> JPEG 資料 -> MP4 尾端拼接）======
  const ensureJpegBytes = async (imgBlob) => {
    const rawBytes = new Uint8Array(await imgBlob.arrayBuffer());
    if (rawBytes.length > 4 && rawBytes[0] === 0xff && rawBytes[1] === 0xd8) {
      return rawBytes; // 已是 JPEG，無損保留原位元組
    }
    // 將 WEBP / PNG / AVIF 等透過離屏 Canvas 轉為高品質 JPEG
    let bitmap = null;
    try {
      if (typeof createImageBitmap === 'function') {
        bitmap = await createImageBitmap(imgBlob);
      }
    } catch {}

    const canvas = document.createElement('canvas');
    if (bitmap) {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bitmap, 0, 0);
      try { bitmap.close(); } catch {}
    } else {
      const objUrl = URL.createObjectURL(imgBlob);
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('圖片解碼失敗'));
          el.src = objUrl;
        });
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }
    const jpegBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG 轉檔失敗'))), 'image/jpeg', 0.95);
    });
    return new Uint8Array(await jpegBlob.arrayBuffer());
  };

  const buildMotionPhotoXmpApp1 = (mp4ByteLength) => {
    const xmpXml = [
      '<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Adobe XMP Core 5.1.0-jc003">',
      '<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
      '<rdf:Description rdf:about=""',
      ' xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"',
      ' xmlns:Container="http://ns.google.com/photos/1.0/container/"',
      ' xmlns:Item="http://ns.google.com/photos/1.0/container/item/"',
      ' GCamera:MotionPhoto="1"',
      ' GCamera:MotionPhotoVersion="1"',
      ' GCamera:MotionPhotoPresentationTimestampUs="0">',
      '<Container:Directory><rdf:Seq>',
      '<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/></rdf:li>',
      `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="${mp4ByteLength}" Item:Padding="0"/></rdf:li>`,
      '</rdf:Seq></Container:Directory>',
      '</rdf:Description></rdf:RDF></x:xmpmeta>',
    ].join('');

    const encoder = new TextEncoder();
    const headerBytes = encoder.encode('http://ns.adobe.com/xap/1.0/\0');
    const xmlBytes = encoder.encode(xmpXml);
    const payloadLen = 2 + headerBytes.length + xmlBytes.length;
    if (payloadLen > 0xffff) throw new Error('XMP 區段超出 64KB 限制');

    const seg = new Uint8Array(2 + payloadLen);
    seg[0] = 0xff;
    seg[1] = 0xe1; // APP1
    seg[2] = (payloadLen >> 8) & 0xff;
    seg[3] = payloadLen & 0xff;
    seg.set(headerBytes, 4);
    seg.set(xmlBytes, 4 + headerBytes.length);
    return seg;
  };

  const muxAndroidMotionPhotoBlob = async (imgBlob, mp4Blob) => {
    const jpegBytes = await ensureJpegBytes(imgBlob);
    if (jpegBytes.length < 4 || jpegBytes[0] !== 0xff || jpegBytes[1] !== 0xd8) {
      throw new Error('無效 JPEG 起始標記 (SOI)');
    }
    const mp4Bytes = new Uint8Array(await mp4Blob.arrayBuffer());
    const app1Seg = buildMotionPhotoXmpApp1(mp4Bytes.length);

    // 在 SOI (0xFF 0xD8) 之後插入 APP1；若緊接 JFIF APP0 (0xFF 0xE0) 則置於 APP0 後保相容
    let insertOffset = 2;
    if (jpegBytes.length > 6 && jpegBytes[2] === 0xff && jpegBytes[3] === 0xe0) {
      const app0Len = (jpegBytes[4] << 8) | jpegBytes[5];
      if (2 + 2 + app0Len <= jpegBytes.length) {
        insertOffset = 2 + 2 + app0Len;
      }
    }

    const totalLen = jpegBytes.length + app1Seg.length + mp4Bytes.length;
    const out = new Uint8Array(totalLen);
    out.set(jpegBytes.subarray(0, insertOffset), 0);
    out.set(app1Seg, insertOffset);
    out.set(jpegBytes.subarray(insertOffset), insertOffset + app1Seg.length);
    out.set(mp4Bytes, jpegBytes.length + app1Seg.length);
    return new Blob([out], { type: 'image/jpeg' });
  };

  const downloadOneMotionPhoto = async (photoObj, liveObj, filename, { onProgress = null } = {}) => {
    const imgRes = await fetchVerifiedImageBlob(photoObj.fallbackUrls?.length ? photoObj.fallbackUrls : [photoObj.url], {
      timeoutMs: 30000,
    });
    const vidRes = await fetchVerifiedVideoBlob(liveObj.fallbackUrls?.length ? liveObj.fallbackUrls : [liveObj.url], {
      timeoutMs: 120000,
      onProgress,
    });
    const muxedBlob = await muxAndroidMotionPhotoBlob(imgRes.blob, vidRes.blob);
    const finalName = replaceFilenameExt(filename, 'jpg');
    await saveBlobSmart(muxedBlob, finalName);
    return { size: muxedBlob.size, finalName };
  };

  // ====== 同源背景原圖／封面／Live 檢視器 (#dy_media_viewer=...，純 DOM API 零 innerHTML) ======
  const buildViewerBridgeBaseUrl = () => `${location.origin}${location.pathname || '/'}`;

  const encodeViewerPayload = (task) => {
    const urls = [...new Set((task?.urls || []).filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)))];
    const payload = {
      v: 1,
      k: task?.kind || 'photo',
      l: task?.label || '',
      f: task?.filename || 'douyin_media',
      u: urls,
      w: Number(task?.width) || 0,
      h: Number(task?.height) || 0,
      c: Boolean(task?.isCover),
    };
    return `${buildViewerBridgeBaseUrl()}${VIEWER_HASH_PREFIX}${encodeURIComponent(JSON.stringify(payload))}`;
  };

  const decodeViewerPayload = (hashStr) => {
    try {
      const rawHash = String(hashStr || '');
      if (!rawHash.startsWith(VIEWER_HASH_PREFIX)) return null;
      const parsed = JSON.parse(decodeURIComponent(rawHash.slice(VIEWER_HASH_PREFIX.length)));
      if (!parsed || typeof parsed !== 'object') return null;
      const urls = Array.isArray(parsed.u) ? parsed.u.filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)) : [];
      if (!urls.length) return null;
      return {
        v: Number(parsed.v) || 1,
        k: String(parsed.k || 'photo'),
        l: String(parsed.l || ''),
        f: String(parsed.f || 'douyin_media'),
        u: [...new Set(urls)],
        w: Number(parsed.w) || 0,
        h: Number(parsed.h) || 0,
        c: Boolean(parsed.c),
      };
    } catch {
      return null;
    }
  };

  const runBackgroundMediaViewer = () => {
    const init = () => {
      const root = document.documentElement;
      if (!root) return false;
      try { window.stop(); } catch {}
      while (root.firstChild) root.removeChild(root.firstChild);

      const viewerHead = document.createElement('head');
      viewerHead.setAttribute('data-dy-viewer', '1');
      const metaCharset = document.createElement('meta');
      metaCharset.setAttribute('charset', 'utf-8');
      const viewerTitle = document.createElement('title');
      viewerHead.append(metaCharset, viewerTitle);

      const viewerBody = makeEl('body', {
        margin: '0', padding: '0', minHeight: '100vh', width: '100%',
        background: '#0d0e12', color: '#f4f4f6',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto',
      });
      viewerBody.setAttribute('data-dy-viewer', '1');
      root.append(viewerHead, viewerBody);

      let currentTitleText = '抖音原圖檢視器';
      const setViewerTitle = (t) => {
        currentTitleText = String(t || '抖音原圖檢視器');
        viewerTitle.textContent = currentTitleText;
        try { document.title = currentTitleText; } catch {}
      };
      setViewerTitle(currentTitleText);

      const cleanupStrayNodes = () => {
        try {
          for (const child of Array.from(root.childNodes)) {
            if (child !== viewerHead && child !== viewerBody && child.getAttribute?.('data-dy-viewer') !== '1') {
              root.removeChild(child);
            }
          }
          if (document.title !== currentTitleText) document.title = currentTitleText;
        } catch {}
      };
      try {
        const obs = new MutationObserver(() => cleanupStrayNodes());
        obs.observe(root, { childList: true });
        setTimeout(() => { try { obs.disconnect(); } catch {} }, 10000);
      } catch {}

      const stage = makeEl('div', {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', width: '100%', boxSizing: 'border-box',
      });
      viewerBody.appendChild(stage);

      const payload = decodeViewerPayload(location.hash);
      if (!payload) {
        const errBox = makeEl('div', {
          maxWidth: '520px', padding: '20px 24px', borderRadius: '12px',
          background: 'rgba(24, 24, 30, 0.95)', border: '1px solid rgba(254, 44, 85, 0.35)',
          display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'center',
        });
        errBox.append(
          makeEl('div', { fontSize: '15px', fontWeight: '700', color: '#ffd166' }, '⚠️ 檢視連結解析失敗'),
          makeEl('div', { fontSize: '12px', color: '#c9c9d1' }, '請回到抖音原頁重新點選開啟。')
        );
        stage.appendChild(errBox);
        setViewerTitle('⚠️ 檢視連結無效');
        return true;
      }

      let currentBlobUrl = '';
      let loadedBlob = null;
      let activeFilename = payload.f;
      let activeUsedUrl = payload.u[0] || '';
      let activeImgEl = null;
      let isZoomOriginal = false;
      let toolbarHidden = false;
      let loadSeq = 0;

      const revokeCurrentBlob = () => {
        if (currentBlobUrl) {
          try { URL.revokeObjectURL(currentBlobUrl); } catch {}
          currentBlobUrl = '';
        }
        loadedBlob = null;
      };
      window.addEventListener('pagehide', revokeCurrentBlob);
      window.addEventListener('beforeunload', revokeCurrentBlob);

      const toolbar = makeEl('div', {
        position: 'fixed', top: '12px', right: '12px', zIndex: '2147483647',
        display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
        padding: '6px 10px', borderRadius: '10px',
        background: 'rgba(18, 18, 24, 0.9)', backdropFilter: 'blur(8px)',
        border: '1px solid rgba(254, 44, 85, 0.38)', boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
        fontSize: '12px', opacity: '0.4', transition: 'opacity 0.16s ease',
      });
      toolbar.addEventListener('mouseenter', () => { toolbar.style.opacity = '1'; });
      toolbar.addEventListener('mouseleave', () => { toolbar.style.opacity = '0.4'; });

      const statusSpan = makeEl('span', { color: '#d4d4dc', fontSize: '11px', marginRight: '2px' }, payload.l || '準備中');
      const saveBtn = makeBtn(payload.k === 'photo' ? '💾 另存原圖' : '💾 另存影片', '#2b593f', () => {
        if (loadedBlob) saveBlobSmart(loadedBlob, activeFilename);
      });
      saveBtn.style.display = 'none';

      const zoomBtn = makeBtn('🔍 1:1', '#3a3a46', () => applyZoom(!isZoomOriginal));
      zoomBtn.style.display = 'none';

      const copyUrlBtn = makeBtn('🔗 複製連結', '#3a3a46', () => {
        copyText(activeUsedUrl || payload.u[0] || '');
        const prev = copyUrlBtn.textContent;
        copyUrlBtn.textContent = '✓ 已複製';
        setTimeout(() => { copyUrlBtn.textContent = prev; }, 1400);
      });

      const reloadBtn = makeBtn('🔄 重載', '#8a4b08', () => loadMedia());

      const restorePill = makeBtn('🛠️', 'rgba(18, 18, 24, 0.78)', () => {
        toolbarHidden = false;
        toolbar.style.display = 'flex';
        restorePill.style.display = 'none';
      });
      Object.assign(restorePill.style, {
        position: 'fixed', top: '12px', right: '12px', zIndex: '2147483647',
        display: 'none', padding: '4px 7px', opacity: '0.5',
      });

      const hideBtn = makeBtn('✕', 'transparent', () => {
        toolbarHidden = true;
        toolbar.style.display = 'none';
        restorePill.style.display = 'inline-block';
      });
      Object.assign(hideBtn.style, { padding: '2px 6px', border: 'none', color: '#aaa' });

      toolbar.append(statusSpan, saveBtn, zoomBtn, copyUrlBtn, reloadBtn, hideBtn);
      viewerBody.append(toolbar, restorePill);

      const applyZoom = (originalMode) => {
        isZoomOriginal = Boolean(originalMode);
        if (!activeImgEl) return;
        if (isZoomOriginal) {
          activeImgEl.style.maxWidth = 'none';
          activeImgEl.style.maxHeight = 'none';
          activeImgEl.style.cursor = 'zoom-out';
          zoomBtn.textContent = '📐 適應';
        } else {
          activeImgEl.style.maxWidth = '100vw';
          activeImgEl.style.maxHeight = '100vh';
          activeImgEl.style.cursor = 'zoom-in';
          zoomBtn.textContent = '🔍 1:1';
        }
      };

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && loadedBlob) {
          e.preventDefault();
          saveBlobSmart(loadedBlob, activeFilename);
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'h') {
          toolbarHidden = !toolbarHidden;
          toolbar.style.display = toolbarHidden ? 'none' : 'flex';
          restorePill.style.display = toolbarHidden ? 'inline-block' : 'none';
        }
      });

      const loadMedia = async () => {
        const seq = ++loadSeq;
        revokeCurrentBlob();
        activeImgEl = null;
        saveBtn.style.display = 'none';
        zoomBtn.style.display = 'none';
        const kindLabel = payload.k === 'photo' ? (payload.c ? '無損封面' : '無損原圖') : '實況短片';
        setViewerTitle(`⏳ ${activeFilename}`);
        statusSpan.textContent = `${payload.l ? payload.l + ' · ' : ''}載入中...`;

        while (stage.firstChild) stage.removeChild(stage.firstChild);
        const card = makeEl('div', {
          maxWidth: '520px', padding: '18px 22px', borderRadius: '12px',
          background: 'rgba(22, 22, 28, 0.94)', border: '1px solid rgba(255,255,255,0.14)',
          display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'center',
        });
        const progEl = makeEl('div', { fontSize: '11px', color: '#8a8a98' }, '已附帶抖音 Referer 與簽名保護');
        card.append(
          makeEl('div', { fontSize: '14px', fontWeight: '700', color: '#25f4ee' }, `⏳ 正在載入${kindLabel}...`),
          makeEl('div', { fontSize: '12px', color: '#c9c9d1', wordBreak: 'break-all' }, activeFilename),
          progEl
        );
        stage.appendChild(card);

        const speedEst = createSpeedEstimator(1500);
        const onProgress = (loaded, total) => {
          if (seq !== loadSeq) return;
          const st = speedEst.update(loaded, total);
          progEl.textContent = `載入中 ${st.pct !== null ? `${st.pct}% · ` : ''}${st.sizeText}${st.speedText ? ` · ${st.speedText}` : ''}`;
        };

        try {
          if (payload.k === 'photo') {
            const { blob, ext, usedUrl } = await fetchVerifiedImageBlob(payload.u, { timeoutMs: 30000, onProgress });
            if (seq !== loadSeq) return;
            activeFilename = replaceFilenameExt(payload.f, ext);
            loadedBlob = blob;
            activeUsedUrl = usedUrl;
            currentBlobUrl = URL.createObjectURL(blob);

            const img = document.createElement('img');
            img.alt = activeFilename;
            img.src = currentBlobUrl;
            Object.assign(img.style, {
              display: 'block', margin: 'auto', objectFit: 'contain',
              maxWidth: '100vw', maxHeight: '100vh', cursor: 'zoom-in',
            });
            img.addEventListener('click', () => applyZoom(!isZoomOriginal));
            activeImgEl = img;

            const sizeText = fmtBytes(blob.size);
            const refreshMeta = (w, h) => {
              const dimText = w && h ? `${w}×${h}` : '';
              statusSpan.textContent = [payload.l, dimText, sizeText, payload.c ? '封面' : '原圖'].filter(Boolean).join(' · ');
              setViewerTitle(dimText ? `${activeFilename} (${dimText})` : activeFilename);
            };
            refreshMeta(payload.w, payload.h);
            img.addEventListener('load', () => refreshMeta(img.naturalWidth || payload.w, img.naturalHeight || payload.h));

            while (stage.firstChild) stage.removeChild(stage.firstChild);
            stage.appendChild(img);
            saveBtn.style.display = 'inline-block';
            zoomBtn.style.display = 'inline-block';
          } else {
            const { blob, ext, usedUrl } = await fetchVerifiedVideoBlob(payload.u, { timeoutMs: 120000, onProgress });
            if (seq !== loadSeq) return;
            activeFilename = replaceFilenameExt(payload.f, ext);
            loadedBlob = blob;
            activeUsedUrl = usedUrl;
            currentBlobUrl = URL.createObjectURL(blob);

            const video = document.createElement('video');
            video.controls = true;
            video.autoplay = true;
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.src = currentBlobUrl;
            Object.assign(video.style, {
              display: 'block', margin: 'auto', maxWidth: '100vw', maxHeight: '100vh', outline: 'none',
            });
            const sizeText = fmtBytes(blob.size);
            statusSpan.textContent = [payload.l, sizeText, 'Live實況'].filter(Boolean).join(' · ');
            setViewerTitle(activeFilename);

            while (stage.firstChild) stage.removeChild(stage.firstChild);
            stage.appendChild(video);
            saveBtn.style.display = 'inline-block';
          }
        } catch (err) {
          if (seq !== loadSeq) return;
          while (stage.firstChild) stage.removeChild(stage.firstChild);
          const errCard = makeEl('div', {
            maxWidth: '560px', margin: '16px', padding: '18px 22px', borderRadius: '12px',
            background: 'rgba(28, 22, 24, 0.96)', border: '1px solid rgba(254, 44, 85, 0.45)',
            display: 'flex', flexDirection: 'column', gap: '10px',
          });
          errCard.append(
            makeEl('div', { fontSize: '14px', fontWeight: '700', color: '#ffd166' }, `⚠️ 無法載入${kindLabel}`),
            makeEl('div', { fontSize: '12px', color: '#ff9c9c', wordBreak: 'break-word' }, `錯誤原因：${err?.message || String(err)}`),
            makeBtn('🔄 重試載入', '#b45309', () => loadMedia())
          );
          stage.appendChild(errCard);
          setViewerTitle(`⚠️ 載入失敗 - ${activeFilename}`);
        }
      };

      loadMedia();
      return true;
    };

    if (!init()) {
      const obs = new MutationObserver(() => {
        if (init()) { try { obs.disconnect(); } catch {} }
      });
      obs.observe(document, { childList: true });
    }
  };
  // ====== 任務建立、批次另存與失敗恢復流程 ======
  const buildVideoTask = (bundle) => {
    const stream = bundle.preferredVideo;
    if (!stream || !stream.urls?.length) return null;
    return {
      kind: 'video',
      label: stream.qualityLabel || '影片',
      filename: buildMediaFilename(bundle.author, bundle.awemeId || 'video', '', 'mp4', bundle.createTimeMs),
      stream,
      urls: stream.urls,
    };
  };

  const buildCoverTask = (bundle) => {
    const cov = bundle.cover;
    if (!cov || !cov.url) return null;
    return {
      kind: 'photo',
      label: '封面',
      filename: buildMediaFilename(bundle.author, bundle.awemeId || 'cover', '_cover', cov.ext || 'jpg', bundle.createTimeMs),
      photo: cov,
      urls: cov.fallbackUrls?.length ? cov.fallbackUrls : [cov.url],
      width: cov.width || 0,
      height: cov.height || 0,
      isCover: true,
    };
  };

  const buildAudioTask = (bundle) => {
    const aud = bundle.audio;
    if (!aud || !aud.url) return null;
    return {
      kind: 'audio',
      label: '原聲',
      filename: buildMediaFilename(bundle.author, bundle.awemeId || 'audio', '_audio', aud.ext || 'mp3', bundle.createTimeMs),
      audio: aud,
      urls: aud.fallbackUrls?.length ? aud.fallbackUrls : [aud.url],
    };
  };

  const buildPhotoTasks = (bundle) => {
    const { images, author, awemeId, createTimeMs } = bundle;
    return images.map((img, i) => {
      const idx = img.slideIndex || i + 1;
      const suffix = images.length > 1 || idx > 1 ? `_p${idx}` : '';
      return {
        kind: 'photo',
        label: `p${idx}`,
        filename: buildMediaFilename(author, awemeId || 'note', suffix, img.ext || 'jpg', createTimeMs),
        photo: img,
        urls: img.fallbackUrls?.length ? img.fallbackUrls : [img.url],
        width: img.width || 0,
        height: img.height || 0,
        isCover: false,
      };
    });
  };

  const buildLiveTasks = (bundle, mode = getLiveSaveMode()) => {
    const { liveVideos, images, author, awemeId, createTimeMs } = bundle;
    return liveVideos.map((lv, i) => {
      const idx = lv.slideIndex || i + 1;
      const idxTag = liveVideos.length > 1 || images.length > 1 ? `_p${idx}` : '';
      const photoObj = typeof lv.photoIndex === 'number' ? images[lv.photoIndex] : images[idx - 1] || null;
      if (mode === 'motion_photo' && photoObj) {
        return {
          kind: 'motion_photo',
          label: `p${idx} Motion`,
          filename: buildMediaFilename(author, awemeId || 'live', `${idxTag}_live`, 'jpg', createTimeMs),
          photo: photoObj,
          live: lv,
          urls: lv.fallbackUrls?.length ? lv.fallbackUrls : [lv.url],
        };
      }
      return {
        kind: 'live',
        label: `p${idx} Live`,
        filename: buildMediaFilename(author, awemeId || 'live', `${idxTag}_live`, lv.ext || 'mp4', createTimeMs),
        live: lv,
        urls: lv.fallbackUrls?.length ? lv.fallbackUrls : [lv.url],
      };
    });
  };

  const createDownloadStatusReporter = ({ ownerKey = '', titleText = '', initialMeta = '連線中...', barColor = '#25f4ee' } = {}) => {
    const startedAt = Date.now();
    let lastProgressAt = startedAt;
    let lastRenderAt = 0;
    let lastLoaded = 0;
    let lastTotal = 0;
    let stopped = false;
    const estimator = createSpeedEstimator(1500);

    showToast(titleText, false, 0, {
      sticky: true,
      allowClose: false,
      ownerKey,
      meta: initialMeta,
      metaColor: '#9dd9ff',
      progressPct: 0,
      barColor,
    });

    const timer = setInterval(() => {
      if (stopped) return;
      const now = Date.now();
      const idleMs = now - lastProgressAt;
      if (idleMs < 1500) return;
      if (lastLoaded === 0) {
        updateToastProgress({ meta: `等待 CDN 回應 (${Math.round((now - startedAt) / 1000)}s)...`, metaColor: '#fde68a' });
      } else {
        const pct = lastTotal > 0 ? Math.min(100, Math.round((lastLoaded / lastTotal) * 100)) : null;
        updateToastProgress({
          meta: `${pct !== null ? `${pct}% · ` : ''}${fmtByteProgress(lastLoaded, lastTotal)} · 0 KB/s (等待 CDN ${Math.round(idleMs / 1000)}s)`,
          metaColor: '#fde68a',
        });
      }
    }, 500);

    const onProgress = (loaded, total = 0) => {
      if (stopped) return;
      const now = Date.now();
      const hadBytes = lastLoaded > 0;
      lastProgressAt = now;
      lastLoaded = Math.max(0, Number(loaded) || 0);
      lastTotal = Math.max(0, Number(total) || 0);
      const st = estimator.update(lastLoaded, lastTotal, now);
      const isComplete = lastTotal > 0 && lastLoaded >= lastTotal;
      if (hadBytes && !isComplete && now - lastRenderAt < 120) return;
      lastRenderAt = now;
      updateToastProgress({
        meta: `${st.pct !== null ? `${st.pct}% · ` : ''}${st.sizeText}${st.speedText ? ` · ${st.speedText}` : ''}`,
        metaColor: '#9dd9ff',
        progressPct: st.pct !== null ? st.pct : lastLoaded > 0 ? 50 : 0,
        barColor,
      });
    };

    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
    };
    return { onProgress, stop };
  };

  const executeOneBatchTask = async (task, { onProgress = null } = {}) => {
    if (task.kind === 'video') return downloadOneVideo(task.stream, task.filename, { onProgress });
    if (task.kind === 'photo') return downloadOneImage(task.photo, task.filename, { onProgress });
    if (task.kind === 'audio') return downloadOneAudio(task.audio, task.filename, { onProgress });
    if (task.kind === 'live') {
      const { blob, ext } = await fetchVerifiedVideoBlob(task.urls, { timeoutMs: 120000, onProgress });
      const finalName = replaceFilenameExt(task.filename, ext);
      saveBlobViaAnchor(blob, finalName);
      return { size: blob.size, finalName };
    }
    if (task.kind === 'motion_photo') {
      return downloadOneMotionPhoto(task.photo, task.live, task.filename, { onProgress });
    }
    throw new Error('不支援的下載類型');
  };

  const openMediaItemsInBackgroundTabs = async (tasks, { sourceLabel = '原圖' } = {}) => {
    if (!tasks || !tasks.length) return { opened: 0, failedOpenTasks: [] };
    if (openTabBusy) {
      showToast('正在開啟背景分頁，請稍候...', true);
      return { opened: 0, failedOpenTasks: [], skipped: true };
    }
    openTabBusy = true;
    const hasGmTab = typeof GM_openInTab === 'function';
    let opened = 0;
    const failedOpenTasks = [];
    try {
      showToast(`🖼️ 正在於背景開啟 ${tasks.length} 個${sourceLabel}分頁...`, false, 12000);
      for (let i = tasks.length - 1; i >= 0; i--) {
        const task = tasks[i];
        const viewerUrl = encodeViewerPayload(task);
        let ok = false;
        if (hasGmTab) {
          try {
            GM_openInTab(viewerUrl, { active: false, insert: true, setParent: true });
            ok = true;
          } catch {}
        }
        if (!ok) {
          try {
            if (window.open(viewerUrl, '_blank')) ok = true;
          } catch {}
        }
        if (ok) opened++;
        else failedOpenTasks.push(task);
        if (i > 0) await sleep(140);
      }
      failedOpenTasks.reverse();
      return { opened, failedOpenTasks };
    } finally {
      openTabBusy = false;
    }
  };

  const runBatchDownloadTasks = async ({
    bundle, tasks, batchTitle, unitLabel, downloadedKind, isRetry = false, markDownloaded = true,
  }) => {
    if (downloadBusy) {
      showToast('下載進行中，請稍候...', true);
      return;
    }
    if (!tasks || !tasks.length) return;

    const ownerKey = bundle.awemeId || location.pathname;
    const batchStartAt = Date.now();
    downloadBusy = true;
    updateUi();
    const okTasks = [];
    const failedTasks = [];
    let lastSavedName = '';
    let totalBytesSaved = 0;

    try {
      for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];
        const prefix = isRetry ? '重試失敗項目' : `正在另存${batchTitle}`;
        const reporter = createDownloadStatusReporter({
          ownerKey,
          titleText: `⏳ ${prefix} (${i + 1}/${tasks.length}) [${task.label}]：${task.filename}`,
          initialMeta: '連線中...',
        });
        try {
          const res = await executeOneBatchTask(task, { onProgress: reporter.onProgress });
          totalBytesSaved += Number(res?.size) || 0;
          okTasks.push(task);
          lastSavedName = res?.finalName || task.filename;
        } catch (err) {
          failedTasks.push({ ...task, error: err?.message || String(err || '下載失敗') });
        } finally {
          reporter.stop();
        }
        if (i < tasks.length - 1) await sleep(240);
      }

      if (okTasks.length > 0 && markDownloaded) markAwemeDownloaded(bundle, downloadedKind, okTasks.length);
      const elapsedMs = Math.max(1, Date.now() - batchStartAt);
      const summaryMeta = [
        totalBytesSaved > 0 ? `共 ${fmtBytes(totalBytesSaved)}` : '',
        `耗時 ${fmtElapsed(elapsedMs)}`,
        totalBytesSaved > 0 ? `均速 ${fmtSpeed(totalBytesSaved / (elapsedMs / 1000))}` : '',
      ].filter(Boolean).join(' · ');

      if (failedTasks.length === 0) {
        showToast(
          `✓ 已完成另存 ${okTasks.length} ${unitLabel}${batchTitle}！（${lastSavedName}）`,
          false,
          0,
          { sticky: true, allowClose: true, ownerKey, meta: summaryMeta, metaColor: '#86efac', progressPct: 100, barColor: '#22c55e' }
        );
      } else {
        const failedSummary = failedTasks.map((t) => `${t.label}：${t.error}`).join('\n');
        const labels = failedTasks.map((t) => t.label).join('、');
        const actions = [
          {
            label: `🔄 重試失敗項目 (${failedTasks.length})`,
            bg: '#b45309',
            onClick: () => runBatchDownloadTasks({ bundle, tasks: failedTasks, batchTitle, unitLabel, downloadedKind, isRetry: true, markDownloaded }),
          },
        ];
        if (failedTasks.every((t) => t.kind === 'photo' || t.kind === 'live')) {
          actions.push({
            label: `🖼️ 背景開啟失敗項目 (${failedTasks.length})`,
            bg: '#0077b6',
            onClick: () => openMediaItemsInBackgroundTabs(failedTasks, { sourceLabel: '失敗項目' }),
          });
        }
        showToast(
          `⚠️ ${batchTitle}另存：成功 ${okTasks.length} ${unitLabel}、失敗 ${failedTasks.length} ${unitLabel}（${labels}）`,
          true,
          0,
          { sticky: true, allowClose: true, ownerKey, title: failedSummary, meta: summaryMeta, metaColor: '#fde68a', progressPct: 100, barColor: '#f59e0b', actions }
        );
      }
    } finally {
      downloadBusy = false;
      updateUi();
    }
  };

  // ====== 使用者指令處理 ======
  const handleCopyCleanUrl = () => {
    const bundle = getCurrentMediaBundle();
    copyText(bundle.cleanUrl);
    showToast(`✓ 已複製乾淨網址：${bundle.cleanUrl}`);
  };

  const handleCopyAuthorUrl = () => {
    const bundle = getCurrentMediaBundle();
    if (!bundle.authorUrl) {
      showToast('尚未偵測到作者主頁 sec_uid（可點「⚠️ 查API」或進入作者主頁）', true);
      return;
    }
    copyText(bundle.authorUrl);
    showToast(`✓ 已複製作者主頁${bundle.author ? ` (@${bundle.author})` : ''}：${bundle.authorUrl}`);
  };

  const handleSaveVideo = async () => {
    const bundle = getCurrentMediaBundle();
    if (bundle.isLive) { showToast('目前為直播間，無法直接另存點播影片', true); return; }
    const task = buildVideoTask(bundle);
    if (!task) { showToast('尚未攔截到本支影片的無浮水印流（可按 F5 或點「⚠️ 查API」）', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks: [task],
      batchTitle: `無浮水印影片 (${task.label})`,
      unitLabel: '支',
      downloadedKind: `影片(${task.label})`,
    });
  };

  const handleOpenMediaInViewer = async () => {
    const bundle = getCurrentMediaBundle();
    const isCoverMode = !bundle.images.length && Boolean(bundle.cover);
    const tasks = isCoverMode ? [buildCoverTask(bundle)] : buildPhotoTasks(bundle);
    if (!tasks.length || !tasks[0]) {
      showToast('本作品未偵測到圖片或封面', true);
      return;
    }
    const res = await openMediaItemsInBackgroundTabs(tasks, { sourceLabel: isCoverMode ? '封面原圖' : '原圖' });
    if (res?.skipped) return;
    showToast(
      res.failedOpenTasks.length === 0
        ? `✓ 已於背景開啟 ${res.opened} 張${isCoverMode ? '封面原圖' : '無損原圖'}檢視分頁`
        : `⚠️ 已開啟 ${res.opened} 張、遭阻擋 ${res.failedOpenTasks.length} 張`,
      res.failedOpenTasks.length > 0
    );
  };

  const handleSaveCover = async () => {
    const bundle = getCurrentMediaBundle();
    const task = buildCoverTask(bundle);
    if (!task) { showToast('本作品未偵測到封面圖', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks: [task],
      batchTitle: '作品封面',
      unitLabel: '張',
      downloadedKind: '封面',
      markDownloaded: false,
    });
  };

  const handleSaveAllPhotos = async () => {
    const bundle = getCurrentMediaBundle();
    const tasks = buildPhotoTasks(bundle);
    if (!tasks.length) { showToast('本作品非圖文或尚未偵測到原圖', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks,
      batchTitle: '圖文原圖',
      unitLabel: '張',
      downloadedKind: '圖文原圖',
    });
  };

  const handleSaveAllLive = async () => {
    const bundle = getCurrentMediaBundle();
    const mode = getLiveSaveMode();
    const tasks = buildLiveTasks(bundle, mode);
    if (!tasks.length) { showToast('本作品未偵測到 Live 實況圖短片', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks,
      batchTitle: mode === 'motion_photo' ? 'Motion Photo 實況圖' : 'Live 實況短片',
      unitLabel: mode === 'motion_photo' ? '張' : '部',
      downloadedKind: mode === 'motion_photo' ? 'MotionPhoto' : 'Live實況',
    });
  };

  const handleSaveAudio = async () => {
    const bundle = getCurrentMediaBundle();
    const task = buildAudioTask(bundle);
    if (!task) { showToast('本作品未偵測到原聲／BGM 連結', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks: [task],
      batchTitle: '原聲 BGM',
      unitLabel: '首',
      downloadedKind: '原聲',
      markDownloaded: false,
    });
  };

  const handleSaveEverything = async () => {
    const bundle = getCurrentMediaBundle();
    const tasks = [];
    if (bundle.isNote) {
      const liveMode = getLiveSaveMode();
      if (liveMode === 'motion_photo' && bundle.liveVideos.length) {
        const livePhotoIdxSet = new Set(bundle.liveVideos.map((lv) => lv.photoIndex));
        const normalPhotos = buildPhotoTasks(bundle).filter((_, i) => !livePhotoIdxSet.has(i));
        tasks.push(...normalPhotos, ...buildLiveTasks(bundle, 'motion_photo'));
      } else {
        tasks.push(...buildPhotoTasks(bundle), ...buildLiveTasks(bundle, 'separate'));
      }
    } else {
      const vidTask = buildVideoTask(bundle);
      if (vidTask) tasks.push(vidTask);
      const covTask = buildCoverTask(bundle);
      if (covTask) tasks.push(covTask);
    }
    const audTask = buildAudioTask(bundle);
    if (audTask) tasks.push(audTask);

    if (!tasks.length) { showToast('目前沒有可批次另存的媒體項目', true); return; }
    await runBatchDownloadTasks({
      bundle,
      tasks,
      batchTitle: '全部媒體',
      unitLabel: '個',
      downloadedKind: '全部媒體',
    });
  };

  const handleMarkCurrentDownloaded = () => {
    const bundle = getCurrentMediaBundle();
    if (!isValidAwemeId(bundle.awemeId)) {
      showToast('本頁無可辨識的作品 aweme_id，無法標記', true);
      return;
    }
    const kind = bundle.isNote ? '圖文' : '影片';
    const rec = markAwemeDownloaded(bundle, kind, Math.max(1, bundle.images.length || 1));
    updateUi();
    showToast(`✓ 已標記 [${bundle.awemeId}] 為已下載（${fmtTime(rec?.at)}）`);
  };

  const handleClearCurrentDownloaded = () => {
    const bundle = getCurrentMediaBundle();
    const removed = clearAwemeDownloaded(bundle.awemeId);
    updateUi();
    showToast(removed ? '✓ 已清除本作品的「已下載」標記' : '本作品目前沒有已下載標記');
  };

  const handleManageDownloadedRecords = () => {
    const map = loadDownloadedMap();
    const entries = Object.entries(map);
    if (!entries.length) { showToast('目前沒有任何本機「已下載」紀錄'); return; }
    const preview = entries
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, 25)
      .map(([k, r], i) => `${i + 1}. ${r.author ? `@${r.author} ` : ''}[${r.id || k}] ${r.kind}×${r.count} (${fmtTime(r.at)})`)
      .join('\n');
    const tail = entries.length > 25 ? `\n...（另有 ${entries.length - 25} 筆較舊紀錄）` : '';
    if (confirm(`本機抖音「已下載」紀錄（共 ${entries.length} 筆，顯示最近 25 筆）：\n\n${preview}${tail}\n\n按「確定」清空全部紀錄，按「取消」保留。`)) {
      saveDownloadedMap(Object.create(null));
      updateUi();
      showToast('✓ 已清空所有本機「已下載」紀錄');
    }
  };

  const handleExportDownloaded = () => {
    const map = loadDownloadedMap();
    const count = Object.keys(map).length;
    if (!count) { showToast('目前沒有任何已下載紀錄可匯出', true); return; }
    const plain = {};
    for (const [k, v] of Object.entries(map)) if (isSafeObjKey(k)) plain[k] = v;
    const payload = {
      schema: 'douyin-passive-helper-downloaded-v1',
      exportedAt: new Date().toISOString(),
      downloaded: plain,
    };
    copyText(JSON.stringify(payload, null, 2));
    showToast(`✓ 已將 ${count} 筆抖音已下載紀錄 JSON 複製到剪貼簿`);
  };

  const handleImportDownloaded = () => {
    const raw = prompt('請貼上先前匯出的已下載紀錄 JSON（自動過濾原型污染鍵並依較新時間戳合併）：');
    if (!raw || !raw.trim()) return;
    try {
      const parsed = JSON.parse(raw);
      const incoming = parsed?.downloaded && typeof parsed.downloaded === 'object' && !Array.isArray(parsed.downloaded)
        ? parsed.downloaded
        : parsed;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) throw new Error('JSON 結構無效');
      const current = loadDownloadedMap();
      let merged = 0;
      for (const k of Object.keys(incoming)) {
        if (!isSafeObjKey(k)) continue;
        const rec = incoming[k];
        if (!rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
        const inAt = Number(rec.at) || 0;
        const prevAt = Number(current[k]?.at) || 0;
        if (!current[k] || inAt >= prevAt) {
          current[k] = {
            at: inAt || Date.now(),
            kind: String(rec.kind || 'media'),
            count: Number(rec.count) || 1,
            id: String(rec.id || ''),
            author: String(rec.author || ''),
          };
          merged++;
        }
      }
      saveDownloadedMap(current);
      updateUi();
      showToast(`✓ 已成功匯入／合併 ${merged} 筆已下載紀錄`);
    } catch (e) {
      showToast(`匯入失敗：${e?.message || e}`, true);
    }
  };

  const handleToggleRightClick = () => {
    const next = !getUnlockRightClick();
    setUnlockRightClick(next);
    updateUi();
    showToast(next ? '🔓 已啟用解除圖片／影片右鍵限制' : '🔒 已停用右鍵解鎖（恢復抖音原生右鍵選單）');
  };

  const handleDumpDiagnosticReport = () => {
    const bundle = getCurrentMediaBundle();
    const dlRec = getDownloadedRecord(bundle.awemeId);
    const lines = [];
    lines.push('=== Douyin 媒體偵測與格式診斷報告 ===');
    lines.push(`頁面網址: ${location.href}`);
    lines.push(`乾淨網址: ${bundle.cleanUrl}`);
    lines.push(`作品 ID : ${bundle.awemeId || '-'} (來源: ${bundle.focus.source}${bundle.focus.inModal ? ' / 彈窗' : ''})`);
    lines.push(`作者資訊: ${bundle.author ? '@' + bundle.author : '(未知)'}${bundle.secUid ? ` | ${bundle.authorUrl}` : ''}`);
    lines.push(`發布日期: ${bundle.createTimeMs ? `${fmtDateCompact(bundle.createTimeMs)} (${fmtTime(bundle.createTimeMs)})` : '(未知)'}`);
    if (bundle.desc) lines.push(`作品文案: ${bundle.desc.slice(0, 140)}`);
    lines.push(`作品型態: ${bundle.isLive ? '直播' : bundle.isAd ? '廣告' : bundle.isNote ? '圖文/Slides' : '影片'} | 完整度評分: ${bundle.record?.score || 0}`);
    lines.push(`畫質偏好: ${bundle.qualityPref} | 圖文策略: ${getImageWatermarkPref()} | 實況圖模式: ${getLiveSaveMode()} | 快取總數: ${bundle.totalCached}`);
    lines.push(`已下載過: ${dlRec ? `是 (${dlRec.kind}×${dlRec.count} @ ${fmtTime(dlRec.at)})` : '否'}`);
    lines.push('');

    if (bundle.bitRates.length) {
      lines.push(`[影片 bit_rate 檔位清單 (${bundle.bitRates.length} 檔，依短邊/碼率/體積排序)]`);
      bundle.bitRates.forEach((b, i) => {
        const kbps = b.bitRate ? `${Math.round(b.bitRate / 1000)}kbps` : '-';
        const size = b.dataSize ? fmtBytes(b.dataSize) : '-';
        const host = (() => { try { return new URL(b.urls[0]).hostname; } catch { return '-'; } })();
        lines.push(`  #${i + 1} ${b.qualityLabel} (${b.width}x${b.height}, 短邊 ${b.shortSide}) | ${b.codec} | ${kbps} | ${size} | gear=${b.gearName || '-'} | 主節點=${host} (共${b.urls.length}節點)`);
      });
      lines.push('');
    } else if (bundle.preferredVideo) {
      lines.push(`[目前影片流] ${bundle.preferredVideo.qualityLabel} (${bundle.preferredVideo.codec}) -> ${bundle.preferredVideo.urls[0]}`);
      lines.push('');
    }

    if (bundle.images.length) {
      lines.push(`[圖文原圖 (${bundle.images.length} 張)]`);
      bundle.images.forEach((img, i) => {
        const wmTag = img.isWatermarked ? '[含浮水印]' : '[無浮水印]';
        const cleanCnt = Array.isArray(img.cleanUrls) ? img.cleanUrls.length : 0;
        const wmCnt = Array.isArray(img.watermarkedUrls) ? img.watermarkedUrls.length : 0;
        const tplMatch = (() => {
          try {
            const p = new URL(img.url).pathname;
            const ti = p.indexOf('~');
            return ti >= 0 ? ` | 模板=${p.slice(ti)}` : '';
          } catch { return ''; }
        })();
        const wmNote = wmCnt > 0 ? ` / 浮水印備援:${wmCnt}` : '';
        lines.push(`  P${img.slideIndex || i + 1}: ${img.width || '?'}x${img.height || '?'} ${wmTag}${img.isLive ? ' [含Live實況]' : ''} (無浮水印:${cleanCnt}${wmNote} / 總備援:${img.fallbackUrls.length})${tplMatch}`);
        lines.push(`      ${img.url}`);
      });
      lines.push('');
    }

    if (bundle.liveVideos.length) {
      lines.push(`[Live Photo 實況短片 (${bundle.liveVideos.length} 部)]`);
      bundle.liveVideos.forEach((lv, i) => {
        lines.push(`  L${lv.slideIndex || i + 1}: ${lv.url}`);
      });
      lines.push('');
    }

    if (bundle.cover) lines.push(`[封面圖] ${bundle.cover.url}`);
    if (bundle.audio) lines.push(`[原聲BGM] ${bundle.audio.title || '原聲'} - ${bundle.audio.author || '-'} -> ${bundle.audio.url}`);

    copyText(lines.join('\n'));
    showToast(`✓ 已複製抖音格式診斷報告（${bundle.bitRates.length} 影片檔位 / ${bundle.images.length} 原圖 / ${bundle.liveVideos.length} Live）`);
  };

  // ====== 選配功能：狀態感知自動最高畫質（.xgplayer-playclarity-setting，預設關閉）======
  const CLARITY_WRAP_SEL = '.xgplayer-playclarity-setting';
  const CLARITY_ITEM_SEL = '.gear .virtual .item';
  const autoQualState = {
    appliedId: '',
    userOverriddenId: '',
    timer: null,
  };

  const scoreClarityLabel = (text) => {
    const s = String(text || '').trim().toLowerCase();
    if (!s || /智能|自动|自動|流畅|流暢/.test(s)) return 0;
    if (/4k|2160/.test(s)) return 2160;
    if (/2k|1440/.test(s)) return 1440;
    if (/1080|超清/.test(s)) return 1080;
    if (/720|高清/.test(s)) return 720;
    if (/540|标清|標清/.test(s)) return 540;
    if (/480/.test(s)) return 480;
    if (/360/.test(s)) return 360;
    const m = s.match(/(\d{3,4})p/);
    return m ? Number(m[1]) : 0;
  };

  const stopAutoHighestQualityTimer = () => {
    if (autoQualState.timer) {
      clearTimeout(autoQualState.timer);
      autoQualState.timer = null;
    }
  };

  const scheduleAutoHighestQuality = (attempt = 0) => {
    stopAutoHighestQualityTimer();
    if (!getAutoHighestQuality() || document.hidden) return;
    const focus = resolveFocusIdentity();
    const awemeId = focus.awemeId;
    if (!isValidAwemeId(awemeId) || !focus.container) return;
    if (autoQualState.appliedId === awemeId || autoQualState.userOverriddenId === awemeId) return;

    const clarityWrap = focus.container.querySelector(CLARITY_WRAP_SEL);
    if (!clarityWrap) {
      if (attempt < 12) autoQualState.timer = setTimeout(() => scheduleAutoHighestQuality(attempt + 1), 450);
      return;
    }

    const items = Array.from(clarityWrap.querySelectorAll(CLARITY_ITEM_SEL));
    if (!items.length) {
      if (attempt < 12) autoQualState.timer = setTimeout(() => scheduleAutoHighestQuality(attempt + 1), 450);
      return;
    }

    if (attempt === 0) {
      autoQualState.timer = setTimeout(() => scheduleAutoHighestQuality(1), 500);
      return;
    }

    let selectedScore = -1;
    let bestItem = null;
    let bestScore = -1;
    for (const item of items) {
      const txt = (item.textContent || '').trim();
      // 跳過帶鎖或 VIP 專屬選項，避免彈出登入/會員窗
      if (/vip|大会员|會員|登录|登入/.test(txt.toLowerCase())) continue;
      const sc = scoreClarityLabel(txt);
      if (item.classList.contains('selected') || item.getAttribute('aria-selected') === 'true') {
        selectedScore = sc;
      }
      if (sc > bestScore) {
        bestScore = sc;
        bestItem = item;
      }
    }

    autoQualState.appliedId = awemeId;
    if (bestItem && bestScore > 0 && bestScore > selectedScore) {
      try { bestItem.click(); } catch {}
    }
  };

  const handleToggleAutoHighestQuality = () => {
    const next = !getAutoHighestQuality();
    setAutoHighestQuality(next);
    if (next) {
      autoQualState.appliedId = '';
      autoQualState.userOverriddenId = '';
      scheduleAutoHighestQuality();
      updateUi();
      showToast('🎬 已開啟：狀態感知自動最高畫質（切至新片自動選最高可用清晰度）');
    } else {
      stopAutoHighestQualityTimer();
      updateUi();
      showToast('🎬 已關閉：自動最高畫質');
    }
  };

  // ====== 播放自動收合（預設 0 停用，避免刷短片反覆縮起）======
  const autoCollapseState = {
    key: '',
    playedMs: 0,
    lastTickAt: 0,
    collapsedKey: '',
    cancelledKey: '',
    timer: null,
  };

  const stopVideoAutoCollapseTimer = () => {
    if (autoCollapseState.timer) {
      clearInterval(autoCollapseState.timer);
      autoCollapseState.timer = null;
    }
    autoCollapseState.lastTickAt = 0;
  };

  const cancelVideoAutoCollapseForCurrentVideo = () => {
    const focus = resolveFocusIdentity();
    if (!focus.awemeId) return;
    autoCollapseState.key = focus.awemeId;
    autoCollapseState.cancelledKey = focus.awemeId;
    if (autoCollapseState.collapsedKey === focus.awemeId) autoCollapseState.collapsedKey = '';
    stopVideoAutoCollapseTimer();
  };

  const tickVideoAutoCollapse = () => {
    const ms = getVideoAutoCollapseMs();
    if (!(ms > 0)) { stopVideoAutoCollapseTimer(); return; }
    const focus = resolveFocusIdentity();
    const key = focus.awemeId;
    if (!key) { stopVideoAutoCollapseTimer(); return; }
    if (autoCollapseState.key !== key) {
      autoCollapseState.key = key;
      autoCollapseState.playedMs = 0;
      autoCollapseState.lastTickAt = 0;
      autoCollapseState.collapsedKey = '';
      autoCollapseState.cancelledKey = '';
    }
    if (autoCollapseState.collapsedKey === key || autoCollapseState.cancelledKey === key) {
      stopVideoAutoCollapseTimer();
      return;
    }
    if (ui.settingsOpen || ui.userCollapsed || ui.panel?.style.display === 'none') {
      autoCollapseState.lastTickAt = 0;
      return;
    }
    const vidEl = findActiveMainVideoEl(focus.container);
    const playing = Boolean(vidEl && !vidEl.paused && !vidEl.ended && vidEl.readyState >= 2);
    if (!playing) { autoCollapseState.lastTickAt = 0; return; }
    const now = Date.now();
    if (autoCollapseState.lastTickAt > 0) {
      autoCollapseState.playedMs += Math.max(0, Math.min(now - autoCollapseState.lastTickAt, 2000));
    }
    autoCollapseState.lastTickAt = now;
    if (autoCollapseState.playedMs >= ms && !downloadBusy) {
      autoCollapseState.collapsedKey = key;
      stopVideoAutoCollapseTimer();
      setCollapsed(true, false);
    }
  };

  const syncVideoAutoCollapseRoute = () => {
    const ms = getVideoAutoCollapseMs();
    const key = resolveFocusIdentity().awemeId;
    if (!(ms > 0) || !key) {
      stopVideoAutoCollapseTimer();
      return;
    }
    if (autoCollapseState.key !== key) {
      autoCollapseState.key = key;
      autoCollapseState.playedMs = 0;
      autoCollapseState.lastTickAt = 0;
      autoCollapseState.collapsedKey = '';
      autoCollapseState.cancelledKey = '';
    }
    if (autoCollapseState.collapsedKey !== key && autoCollapseState.cancelledKey !== key && !autoCollapseState.timer) {
      autoCollapseState.timer = setInterval(tickVideoAutoCollapse, 500);
    }
  };
  // ====== 頁面懸浮控制列（100% 純 DOM API・深色毛玻璃・抖音紅 #fe2c55 / 青藍 #25f4ee・全螢幕跟隨）======
  const ui = {
    root: null, panel: null, miniBtn: null, settingsBtn: null,
    statusBadge: null, dlBadge: null, qualBadge: null,
    info: null, hint: null, hintText: null,
    btnRow: null, urlBtn: null, authorUrlBtn: null, markDlBtn: null, dumpBtn: null, apiBtn: null,
    mediaRow: null, saveVideoBtn: null, openMediaBtn: null, saveCoverBtn: null, savePhotosBtn: null,
    saveLiveBtn: null, saveAllBtn: null, saveAudioBtn: null, autoQualBtn: null, rcBtn: null,
    settingsDrawer: null, settingsOpen: false, layoutSig: '',
    toast: null, toastMsg: null, toastMeta: null, toastBarWrap: null, toastBarFill: null,
    toastActions: null, toastTimer: null, stickyToastOwnerKey: '',
    userCollapsed: false, miniWasDragged: false,
  };

  const makeEl = (tag, styles = {}, text = '') => {
    const el = document.createElement(tag);
    Object.assign(el.style, styles);
    if (text) el.textContent = text;
    return el;
  };

  const makeBtn = (label, bg, onClick) => {
    const btn = makeEl('button', {
      background: bg, color: '#fff', border: '1px solid rgba(255,255,255,0.18)',
      borderRadius: '6px', padding: '5px 8px', fontSize: '12px', fontWeight: '600',
      cursor: 'pointer', lineHeight: '1.2', whiteSpace: 'nowrap',
    }, label);
    btn.type = 'button';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!IS_BG_VIEWER_TAB && ui.panel?.contains(btn)) cancelVideoAutoCollapseForCurrentVideo();
      onClick();
    });
    return btn;
  };

  const getPreferredMountHost = () => {
    const fs = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement;
    if (fs && fs instanceof Element) return fs;
    return document.body || document.documentElement;
  };

  const ensureMountedInActiveHost = () => {
    if (!ui.root) return;
    const host = getPreferredMountHost();
    if (host && ui.root.parentNode !== host) {
      try { host.appendChild(ui.root); } catch {}
    }
  };

  const clampAndApplyPos = (left, top) => {
    if (!ui.root) return;
    const rect = ui.root.getBoundingClientRect();
    const w = rect.width || 320;
    const h = rect.height || 100;
    const clampedL = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - w - 8));
    const clampedT = Math.min(Math.max(8, top), Math.max(8, window.innerHeight - h - 8));
    ui.root.style.left = `${Math.round(clampedL)}px`;
    ui.root.style.top = `${Math.round(clampedT)}px`;
    ui.root.style.right = 'auto';
  };

  const applySavedPos = () => {
    if (!ui.root) return;
    const saved = loadSavedPos();
    if (saved) clampAndApplyPos(saved.left, saved.top);
    else {
      ui.root.style.left = 'auto';
      ui.root.style.right = '16px';
      ui.root.style.top = '72px';
    }
  };

  const resetPanelPos = () => {
    clearSavedPos();
    applySavedPos();
    showToast('✓ 已重置懸浮列位置至右上角');
  };

  const attachDrag = (handleEl, { isMini = false } = {}) => {
    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (!isMini && e.target.closest('button')) return;
      const rect = ui.root.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = rect.left;
      const origTop = rect.top;
      let dragged = false;
      if (!isMini) handleEl.style.cursor = 'grabbing';
      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 5) return;
        dragged = true;
        clampAndApplyPos(origLeft + dx, origTop + dy);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!isMini) handleEl.style.cursor = 'grab';
        if (dragged) {
          const finalRect = ui.root.getBoundingClientRect();
          savePos(finalRect.left, finalRect.top);
          if (isMini) {
            ui.miniWasDragged = true;
            setTimeout(() => { ui.miniWasDragged = false; }, 100);
          }
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  };

  const hideToast = () => {
    clearTimeout(ui.toastTimer);
    ui.toastTimer = null;
    ui.stickyToastOwnerKey = '';
    if (ui.toast) ui.toast.style.display = 'none';
    if (ui.toastMsg) { ui.toastMsg.textContent = ''; ui.toastMsg.removeAttribute('title'); }
    if (ui.toastMeta) { ui.toastMeta.textContent = ''; ui.toastMeta.style.display = 'none'; }
    if (ui.toastBarWrap) ui.toastBarWrap.style.display = 'none';
    if (ui.toastBarFill) ui.toastBarFill.style.width = '0%';
    if (ui.toastActions) {
      while (ui.toastActions.firstChild) ui.toastActions.removeChild(ui.toastActions.firstChild);
      ui.toastActions.style.display = 'none';
    }
  };

  const updateToastProgress = ({ meta = '', metaColor = '', progressPct = null, barColor = '' } = {}) => {
    if (ui.toastMeta) {
      ui.toastMeta.textContent = meta || '';
      ui.toastMeta.style.display = meta ? 'block' : 'none';
      if (metaColor) ui.toastMeta.style.color = metaColor;
    }
    if (ui.toastBarWrap && ui.toastBarFill && typeof progressPct === 'number' && Number.isFinite(progressPct)) {
      const pct = Math.min(100, Math.max(0, Math.round(progressPct)));
      ui.toastBarWrap.style.display = 'block';
      ui.toastBarFill.style.width = `${pct}%`;
      if (barColor) ui.toastBarFill.style.background = barColor;
    }
  };

  const showToast = (msg, isWarn = false, duration = 4500, options = null) => {
    if (!ui.toast || !ui.toastMsg || !ui.toastActions) { console.log('[Douyin Helper]', msg); return; }
    if (ui.panel && ui.panel.style.display === 'none') {
      ui.panel.style.display = 'flex';
      ui.miniBtn.style.display = 'none';
      applySavedPos();
    }
    clearTimeout(ui.toastTimer);
    ui.toastTimer = null;

    ui.toastMsg.textContent = msg;
    ui.toastMsg.style.color = isWarn ? '#ffd166' : '#7ef29d';
    if (options?.title) ui.toastMsg.title = String(options.title);
    else ui.toastMsg.removeAttribute('title');

    if (ui.toastMeta) {
      const metaText = typeof options?.meta === 'string' ? options.meta : '';
      ui.toastMeta.textContent = metaText;
      ui.toastMeta.style.display = metaText ? 'block' : 'none';
      ui.toastMeta.style.color = options?.metaColor || (isWarn ? '#fde68a' : '#25f4ee');
    }

    if (ui.toastBarWrap && ui.toastBarFill) {
      if (typeof options?.progressPct === 'number' && Number.isFinite(options.progressPct)) {
        ui.toastBarWrap.style.display = 'block';
        ui.toastBarFill.style.width = `${Math.min(100, Math.max(0, Math.round(options.progressPct)))}%`;
        ui.toastBarFill.style.background = options?.barColor || (isWarn ? '#f59e0b' : '#25f4ee');
      } else {
        ui.toastBarWrap.style.display = 'none';
        ui.toastBarFill.style.width = '0%';
      }
    }

    while (ui.toastActions.firstChild) ui.toastActions.removeChild(ui.toastActions.firstChild);
    const actions = Array.isArray(options?.actions) ? options.actions : [];
    const sticky = Boolean(options?.sticky || duration === 0);
    const allowClose = options?.allowClose !== false;

    if (actions.length || (sticky && allowClose)) {
      for (const act of actions) {
        if (!act || !act.label || typeof act.onClick !== 'function') continue;
        const btn = makeBtn(act.label, act.bg || '#3a3a46', () => act.onClick());
        Object.assign(btn.style, { padding: '3px 7px', fontSize: '11px' });
        ui.toastActions.appendChild(btn);
      }
      if (allowClose) {
        const closeBtn = makeBtn('✕', 'rgba(255,255,255,0.12)', () => hideToast());
        Object.assign(closeBtn.style, { padding: '3px 6px', fontSize: '11px', color: '#ccc', marginLeft: 'auto' });
        ui.toastActions.appendChild(closeBtn);
      }
      ui.toastActions.style.display = 'flex';
    } else {
      ui.toastActions.style.display = 'none';
    }

    ui.toast.style.display = 'flex';
    if (sticky) {
      ui.stickyToastOwnerKey = String(options?.ownerKey || '');
    } else {
      ui.stickyToastOwnerKey = '';
      ui.toastTimer = setTimeout(() => hideToast(), duration);
    }
    const saved = loadSavedPos();
    if (saved) clampAndApplyPos(saved.left, saved.top);
  };

  const syncSettingsBtnStyle = () => {
    if (!ui.settingsBtn) return;
    const open = Boolean(ui.settingsOpen);
    ui.settingsBtn.style.background = open ? 'rgba(254, 44, 85, 0.26)' : 'transparent';
    ui.settingsBtn.style.color = open ? '#ff8da1' : '#ccc';
    ui.settingsBtn.style.border = open ? '1px solid rgba(254, 44, 85, 0.55)' : '1px solid transparent';
  };

  const setCollapsed = (collapsed, manual = false) => {
    if (manual) {
      ui.userCollapsed = collapsed;
      if (!collapsed) cancelVideoAutoCollapseForCurrentVideo();
    }
    if (collapsed && ui.settingsOpen) {
      ui.settingsOpen = false;
      if (ui.settingsDrawer) ui.settingsDrawer.style.display = 'none';
      syncSettingsBtnStyle();
    }
    if (!ui.panel || !ui.miniBtn) return;
    ui.panel.style.display = collapsed ? 'none' : 'flex';
    ui.miniBtn.style.display = collapsed ? 'inline-flex' : 'none';
    const p = loadSavedPos();
    if (p) clampAndApplyPos(p.left, p.top);
  };

  const mountUi = () => {
    const host = getPreferredMountHost();
    if (!host) return;
    if (ui.root && host.contains(ui.root)) return;
    if (ui.root) {
      ensureMountedInActiveHost();
      return;
    }

    const root = makeEl('div', {
      position: 'fixed', top: '72px', right: '16px', zIndex: '2147483647',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', userSelect: 'none',
    });
    root.id = PANEL_ROOT_ID;
    root.addEventListener('click', (e) => e.stopPropagation());
    root.addEventListener('mousedown', (e) => e.stopPropagation());

    const miniBtn = makeBtn('DY ⬇', 'rgba(18, 18, 24, 0.94)', () => {
      if (ui.miniWasDragged) return;
      setCollapsed(false, true);
    });
    Object.assign(miniBtn.style, {
      display: 'none',
      border: '1.5px solid #fe2c55',
      color: '#ff8da1',
      boxShadow: '0 4px 14px rgba(254, 44, 85, 0.36)',
    });
    miniBtn.title = '點擊展開抖音下載列，按住可拖動位置';

    const panel = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '6px',
      minWidth: '320px', maxWidth: '485px', padding: '8px 10px',
      background: 'rgba(18, 18, 24, 0.93)', backdropFilter: 'blur(10px)', color: '#f4f4f6',
      border: '1px solid rgba(254, 44, 85, 0.32)', borderRadius: '10px',
      boxShadow: '0 6px 22px rgba(0,0,0,0.52)', fontSize: '12px',
    });

    const header = makeEl('div', {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '6px', cursor: 'grab', paddingBottom: '2px',
    });
    header.title = '按住此標題列可拖動位置；雙擊重置回右上角';
    header.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      e.stopPropagation();
      resetPanelPos();
    });

    const titleWrap = makeEl('div', { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' });
    const dragGrip = makeEl('span', { color: '#777', fontSize: '12px', letterSpacing: '-1px' }, '⋮⋮');
    const title = makeEl('span', { fontWeight: '700', letterSpacing: '0.2px', color: '#fe2c55' }, '抖音下載');
    const statusBadge = makeEl('span', {
      padding: '2px 5px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(255,255,255,0.1)', color: '#bbb',
    }, '...');
    const dlBadge = makeEl('span', {
      display: 'none', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(34, 197, 94, 0.25)', color: '#86efac', border: '1px solid rgba(134, 239, 172, 0.45)',
      cursor: 'pointer',
    }, '✓ 已下載');
    dlBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      if (confirm('要清除本作品的「✓ 已下載」標記嗎？')) handleClearCurrentDownloaded();
    });
    const qualBadge = makeEl('span', {
      padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(37, 244, 238, 0.16)', color: '#25f4ee',
    }, '偵測中');
    titleWrap.append(dragGrip, title, statusBadge, dlBadge, qualBadge);

    const headerActions = makeEl('div', { display: 'flex', alignItems: 'center', gap: '2px', flexShrink: '0' });
    const settingsBtn = makeBtn('⚙️', 'transparent', () => setSettingsOpen(!ui.settingsOpen));
    Object.assign(settingsBtn.style, { padding: '1px 5px', border: '1px solid transparent', borderRadius: '5px', color: '#ccc' });
    settingsBtn.title = '面板設定（畫質偏好・實況圖模式・按鈕排序・自動收合）';
    const hideBtn = makeBtn('—', 'transparent', () => setCollapsed(true, true));
    Object.assign(hideBtn.style, { padding: '1px 6px', border: 'none', color: '#aaa' });
    headerActions.append(settingsBtn, hideBtn);
    header.append(titleWrap, headerActions);

    const info = makeEl('div', {
      fontSize: '11px', color: '#c9c9d1', lineHeight: '1.35', wordBreak: 'break-all',
    }, '等待被動偵測抖音作品...');

    const hint = makeEl('div', {
      display: 'none', alignItems: 'center', gap: '6px',
      fontSize: '11px', lineHeight: '1.35', padding: '4px 6px', borderRadius: '5px',
      background: 'rgba(255,255,255,0.06)',
    });
    const hintText = makeEl('span', { flex: '1', wordBreak: 'break-word' });
    hint.appendChild(hintText);

    // 第一排按鈕
    const btnRow = makeEl('div', { display: 'flex', gap: '5px', flexWrap: 'wrap' });
    const urlBtn = makeBtn('🔗 複製乾淨網址', '#0f766e', handleCopyCleanUrl);
    const authorUrlBtn = makeBtn('👤 作者主頁', '#3a3a46', handleCopyAuthorUrl);
    const markDlBtn = makeBtn('✓ 標記已下載', '#264032', handleMarkCurrentDownloaded);
    const dumpBtn = makeBtn('📋 格式', '#3a3a46', handleDumpDiagnosticReport);
    const apiBtn = makeBtn('⚠️ 查API', '#8a4b08', handleManualApiLookup);
    btnRow.append(urlBtn, authorUrlBtn, markDlBtn, dumpBtn, apiBtn);

    // 第二排按鈕（無浮水印最高畫質影片為一等公民主按鈕）
    const mediaRow = makeEl('div', {
      display: 'none', gap: '5px', flexWrap: 'wrap',
      paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.1)',
    });
    const saveVideoBtn = makeBtn('💾 另存影片', '#fe2c55', handleSaveVideo);
    const openMediaBtn = makeBtn('🖼️ 背景開原圖', '#0077b6', handleOpenMediaInViewer);
    const saveCoverBtn = makeBtn('🖼️ 另存封面', '#2b593f', handleSaveCover);
    const savePhotosBtn = makeBtn('💾 另存全部照片', '#2b593f', handleSaveAllPhotos);
    const saveLiveBtn = makeBtn('🎞️ 另存 Live', '#6d28d9', handleSaveAllLive);
    const saveAllBtn = makeBtn('📦 全部另存', '#0e7490', handleSaveEverything);
    const saveAudioBtn = makeBtn('🎵 另存原聲', '#4c1d95', handleSaveAudio);
    const autoQualBtn = makeBtn('🎬 自動最高畫質:關', '#3a3a46', handleToggleAutoHighestQuality);
    const rcBtn = makeBtn('🔓 右鍵解鎖:開', '#1f6f4a', handleToggleRightClick);
    mediaRow.append(saveVideoBtn, openMediaBtn, saveCoverBtn, savePhotosBtn, saveLiveBtn, saveAllBtn, saveAudioBtn, autoQualBtn, rcBtn);

    const settingsDrawer = makeEl('div', {
      display: 'none', flexDirection: 'column', gap: '8px',
      maxHeight: '320px', overflowY: 'auto',
      padding: '8px', borderRadius: '8px',
      background: 'rgba(10, 10, 16, 0.94)',
      border: '1px solid rgba(254, 44, 85, 0.32)',
      fontSize: '11px',
    });

    const toast = makeEl('div', {
      display: 'none', flexDirection: 'column', gap: '5px',
      fontSize: '11px', lineHeight: '1.35',
      paddingTop: '5px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    const toastMsg = makeEl('div', { wordBreak: 'break-word' });
    const toastMeta = makeEl('div', {
      display: 'none', fontSize: '10.5px', color: '#25f4ee',
      fontVariantNumeric: 'tabular-nums', wordBreak: 'break-word',
    });
    const toastBarWrap = makeEl('div', {
      display: 'none', width: '100%', height: '3px', borderRadius: '2px',
      background: 'rgba(255,255,255,0.12)', overflow: 'hidden',
    });
    const toastBarFill = makeEl('div', {
      height: '100%', width: '0%', background: '#25f4ee', transition: 'width 0.12s linear',
    });
    toastBarWrap.appendChild(toastBarFill);
    const toastActions = makeEl('div', { display: 'none', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
    toast.append(toastMsg, toastMeta, toastBarWrap, toastActions);

    panel.append(header, info, hint, btnRow, mediaRow, settingsDrawer, toast);
    root.append(miniBtn, panel);
    host.appendChild(root);

    Object.assign(ui, {
      root, panel, miniBtn, settingsBtn, statusBadge, dlBadge, qualBadge, info, hint, hintText,
      btnRow, urlBtn, authorUrlBtn, markDlBtn, dumpBtn, apiBtn,
      mediaRow, saveVideoBtn, openMediaBtn, saveCoverBtn, savePhotosBtn, saveLiveBtn, saveAllBtn, saveAudioBtn, autoQualBtn, rcBtn,
      settingsDrawer, toast, toastMsg, toastMeta, toastBarWrap, toastBarFill, toastActions,
    });
    ui.settingsOpen = false;
    ui.layoutSig = '';
    reloadButtonLayoutFromStore();
    syncSettingsBtnStyle();

    attachDrag(header, { isMini: false });
    attachDrag(miniBtn, { isMini: true });
    applySavedPos();
    updateUi();
  };

  // ====== ⚙️ 設定抽屜（畫質偏好・實況圖模式・自動收合・跨排按鈕排序）======
  const moveLayoutButton = (id, fromRow, delta) => {
    const cur = getActiveButtonLayout();
    const rows = [cur.rows[0].slice(), cur.rows[1].slice()];
    const idx = rows[fromRow].indexOf(id);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= rows[fromRow].length) return;
    const [item] = rows[fromRow].splice(idx, 1);
    rows[fromRow].splice(targetIdx, 0, item);
    saveButtonLayout({ v: 1, rows, hidden: cur.hidden.slice() });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const moveLayoutButtonAcrossRows = (id, fromRow) => {
    const cur = getActiveButtonLayout();
    const rows = [cur.rows[0].slice(), cur.rows[1].slice()];
    const idx = rows[fromRow].indexOf(id);
    if (idx < 0) return;
    const [item] = rows[fromRow].splice(idx, 1);
    rows[1 - fromRow].push(item);
    saveButtonLayout({ v: 1, rows, hidden: cur.hidden.slice() });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const toggleLayoutButtonVisible = (id, show) => {
    const cur = getActiveButtonLayout();
    const hiddenSet = new Set(cur.hidden);
    if (show) hiddenSet.delete(id);
    else hiddenSet.add(id);
    saveButtonLayout({ v: 1, rows: [cur.rows[0].slice(), cur.rows[1].slice()], hidden: [...hiddenSet] });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const applyVideoAutoCollapseSetting = (rawMs) => {
    const nextMs = setVideoAutoCollapseMs(rawMs);
    if (nextMs === 0) {
      stopVideoAutoCollapseTimer();
      showToast('✓ 已停用播放自動收合');
    } else {
      cancelVideoAutoCollapseForCurrentVideo();
      showToast(`✓ 已設定播放 ${nextMs / 1000} 秒後自動收合（下支影片生效）`);
    }
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const resetAllPanelSettings = () => {
    resetButtonLayout();
    setVideoQualityPref('h264');
    setImageWatermarkPref('clean');
    setLiveSaveMode('separate');
    setVideoAutoCollapseMs(DEFAULT_VIDEO_AUTO_COLLAPSE_MS);
    stopVideoAutoCollapseTimer();
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
    showToast('✓ 已還原全部預設設定（H.264 優先・圖文無浮水印・實況圖分離・停用自動收合・預設按鈕佈局）');
  };

  const setSettingsOpen = (open) => {
    ui.settingsOpen = Boolean(open);
    if (!ui.settingsDrawer) return;
    if (ui.settingsOpen) {
      cancelVideoAutoCollapseForCurrentVideo();
      renderSettingsDrawer();
      ui.settingsDrawer.style.display = 'flex';
    } else {
      ui.settingsDrawer.style.display = 'none';
    }
    syncSettingsBtnStyle();
    const saved = loadSavedPos();
    if (saved) clampAndApplyPos(saved.left, saved.top);
  };

  const renderChipRow = (items, activeValue, onSelect) => {
    const row = makeEl('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
    for (const it of items) {
      const active = activeValue === it.value;
      const chip = makeBtn(it.label, active ? '#fe2c55' : '#2a2a35', () => onSelect(it.value));
      Object.assign(chip.style, {
        padding: '3px 7px', fontSize: '11px',
        border: active ? '1px solid #ff9eb1' : '1px solid rgba(255,255,255,0.16)',
      });
      if (it.title) chip.title = it.title;
      row.appendChild(chip);
    }
    return row;
  };

  const renderSettingsDrawer = () => {
    const drawer = ui.settingsDrawer;
    if (!drawer) return;
    const prevScroll = drawer.scrollTop || 0;
    while (drawer.firstChild) drawer.removeChild(drawer.firstChild);

    // 1. 影片畫質／編碼偏好
    const qualSec = makeEl('div', { display: 'flex', flexDirection: 'column', gap: '4px' });
    qualSec.appendChild(makeEl('div', { fontWeight: '700', color: '#25f4ee' }, '🎬 影片畫質與編碼偏好'));
    qualSec.appendChild(
      renderChipRow(
        [
          { value: 'h264', label: 'H.264 優先(預設)', title: '優先最高解析度 H.264（相容性最佳），無 H.264 才用 HEVC' },
          { value: 'best', label: '最高碼率(含HEVC)', title: '不限編碼取最高短邊解析度與碼率（含 H.265/ByteVC1）' },
          { value: 'original', label: '無浮水印原畫', title: '透過 play_addr.uri 請求 ratio=default 原畫流（自動走 GM_download 防 OOM）' },
        ],
        getVideoQualityPref(),
        (val) => {
          setVideoQualityPref(val);
          updateUi();
          renderSettingsDrawer();
          showToast(`✓ 已切換影片畫質偏好：${val === 'h264' ? 'H.264 優先' : val === 'best' ? '最高碼率 (含 HEVC)' : '無浮水印原畫'}`);
        }
      )
    );
    drawer.appendChild(qualSec);

    // 1.5 圖文浮水印策略
    const imgWmSec = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '4px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    imgWmSec.appendChild(makeEl('div', { fontWeight: '700', color: '#7ef29d' }, '🖼️ 圖文浮水印策略'));
    imgWmSec.appendChild(
      renderChipRow(
        [
          { value: 'clean', label: '無浮水印優先(預設)', title: '強制鎖定 url_list 無浮水印原圖，含浮水印／download_url_list 僅作最終備援' },
          { value: 'allow_watermarked', label: '允許含浮水印', title: '超長圖被限縮時可手動改為比對下載含浮水印高解析度版本（無浮水印 ~noop 仍最優先）' },
        ],
        getImageWatermarkPref(),
        (val) => {
          setImageWatermarkPref(val);
          updateUi();
          renderSettingsDrawer();
          showToast(`✓ 已切換圖文浮水印策略：${val === 'allow_watermarked' ? '允許含浮水印（供超長圖比對）' : '無浮水印優先（預設）'}`);
        }
      )
    );
    drawer.appendChild(imgWmSec);

    // 2. Live 實況圖儲存模式
    const liveSec = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '4px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    liveSec.appendChild(makeEl('div', { fontWeight: '700', color: '#c4b5fd' }, '🎞️ Live 實況圖儲存模式'));
    liveSec.appendChild(
      renderChipRow(
        [
          { value: 'separate', label: '分離保存 (圖+MP4)(預設)', title: '原圖與 _pN_live.mp4 分別儲存，相容桌面／iOS／封存' },
          { value: 'motion_photo', label: 'Android Motion Photo (.jpg)', title: '純前端寫入 APP1 XMP + 尾端拼接 MP4 合成單檔動態照片' },
        ],
        getLiveSaveMode(),
        (val) => {
          setLiveSaveMode(val);
          updateUi();
          renderSettingsDrawer();
          showToast(`✓ 已切換實況圖模式：${val === 'motion_photo' ? 'Android Motion Photo (.jpg)' : '分離保存 (原圖 + MP4)'}`);
        }
      )
    );
    drawer.appendChild(liveSec);

    // 3. 自動收合秒數
    const curMs = getVideoAutoCollapseMs();
    const colSec = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '4px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    colSec.appendChild(makeEl('div', { fontWeight: '700', color: '#9dd9ff' }, '⏱️ 播放自動收合秒數（預設停用）'));
    colSec.appendChild(
      renderChipRow(
        [
          { value: 0, label: '停用(0s)' },
          { value: 3000, label: '3s' },
          { value: 5000, label: '5s' },
          { value: 8000, label: '8s' },
          { value: 15000, label: '15s' },
          { value: 30000, label: '30s' },
        ],
        curMs,
        (ms) => applyVideoAutoCollapseSetting(ms)
      )
    );
    const customRow = makeEl('div', { display: 'flex', alignItems: 'center', gap: '5px' });
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.min = '0';
    numInput.max = String(MAX_VIDEO_AUTO_COLLAPSE_SEC);
    numInput.value = String(Math.round(curMs / 1000));
    Object.assign(numInput.style, {
      width: '58px', padding: '2px 5px', borderRadius: '5px',
      border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.08)',
      color: '#fff', fontSize: '11px', userSelect: 'text',
    });
    for (const evt of ['keydown', 'keyup', 'keypress']) {
      numInput.addEventListener(evt, (e) => {
        e.stopPropagation();
        if (evt === 'keydown' && e.key === 'Enter') {
          e.preventDefault();
          applyVideoAutoCollapseSetting(Number(numInput.value) <= 0 ? 0 : Number(numInput.value) * 1000);
        }
      });
    }
    const applySecBtn = makeBtn('套用', '#0077b6', () => {
      const v = Number(numInput.value);
      applyVideoAutoCollapseSetting(!Number.isFinite(v) || v <= 0 ? 0 : v * 1000);
    });
    Object.assign(applySecBtn.style, { padding: '2px 8px', fontSize: '11px' });
    customRow.append(makeEl('span', { color: '#ccc' }, '自訂：'), numInput, makeEl('span', { color: '#ccc' }, '秒'), applySecBtn);
    colSec.appendChild(customRow);
    drawer.appendChild(colSec);

    // 4. 按鈕顯示與跨排排序
    const layout = getActiveButtonLayout();
    const hiddenSet = new Set(layout.hidden || []);
    const laySec = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '5px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    const layHead = makeEl('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' });
    layHead.append(
      makeEl('div', { fontWeight: '700', color: '#ff8da1' }, '🎛️ 按鈕顯示與跨排排序'),
      makeBtn('↺ 還原按鈕', '#3a3a46', () => { resetButtonLayout(); updateUi(); renderSettingsDrawer(); })
    );
    laySec.appendChild(layHead);

    const rowTitles = ['第一排', '第二排'];
    const moveStyle = { padding: '1px 5px', fontSize: '10.5px', lineHeight: '1.2' };
    layout.rows.forEach((ids, rowIdx) => {
      const grp = makeEl('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
      grp.appendChild(makeEl('div', { color: '#9ca3af', fontWeight: '600', fontSize: '10.5px' }, rowTitles[rowIdx]));
      ids.forEach((id, idx) => {
        const def = BUTTON_DEF_MAP.get(id);
        if (!def) return;
        const hidden = hiddenSet.has(id);
        const item = makeEl('div', {
          display: 'flex', alignItems: 'center', gap: '4px',
          padding: '2px 4px', borderRadius: '4px', background: 'rgba(255,255,255,0.04)',
        });
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !hidden;
        cb.style.cursor = 'pointer';
        cb.addEventListener('click', (e) => e.stopPropagation());
        cb.addEventListener('change', () => toggleLayoutButtonVisible(id, Boolean(cb.checked)));

        const lbl = makeEl('span', {
          flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          color: hidden ? '#777' : '#f4f4f6', opacity: hidden ? '0.6' : '1',
        }, def.label);
        const tag = makeEl('span', {
          padding: '1px 4px', borderRadius: '3px', fontSize: '10px',
          background: 'rgba(255,255,255,0.08)', color: '#9ca3af', whiteSpace: 'nowrap',
        }, def.contextTag);

        const up = makeBtn('↑', '#2f2f3b', () => moveLayoutButton(id, rowIdx, -1));
        Object.assign(up.style, moveStyle);
        up.disabled = idx === 0;
        if (up.disabled) up.style.opacity = '0.35';

        const dn = makeBtn('↓', '#2f2f3b', () => moveLayoutButton(id, rowIdx, 1));
        Object.assign(dn.style, moveStyle);
        dn.disabled = idx === ids.length - 1;
        if (dn.disabled) dn.style.opacity = '0.35';

        const cross = makeBtn(rowIdx === 0 ? '↓二排' : '↑一排', '#3a3a46', () => moveLayoutButtonAcrossRows(id, rowIdx));
        Object.assign(cross.style, moveStyle);

        item.append(cb, lbl, tag, up, dn, cross);
        grp.appendChild(item);
      });
      laySec.appendChild(grp);
    });
    drawer.appendChild(laySec);

    const footer = makeEl('div', {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    footer.append(
      makeBtn('↺ 還原全部預設', '#5a2431', resetAllPanelSettings),
      makeBtn('✓ 完成', '#1f6f4a', () => setSettingsOpen(false))
    );
    drawer.appendChild(footer);
    drawer.scrollTop = prevScroll;
  };

  const applyButtonLayoutAndVisibility = (eligible) => {
    if (!ui.btnRow || !ui.mediaRow) return;
    const layout = getActiveButtonLayout();
    const hiddenSet = new Set(layout.hidden || []);
    const sig = `${layout.rows[0].join(',')}|${layout.rows[1].join(',')}`;

    if (ui.layoutSig !== sig) {
      const rowEls = [ui.btnRow, ui.mediaRow];
      layout.rows.forEach((ids, rowIdx) => {
        const container = rowEls[rowIdx];
        for (const id of ids) {
          const def = BUTTON_DEF_MAP.get(id);
          const btnEl = def ? ui[def.uiKey] : null;
          if (btnEl) container.appendChild(btnEl);
        }
      });
      ui.layoutSig = sig;
    }

    let r0 = 0;
    let r1 = 0;
    layout.rows.forEach((ids, rowIdx) => {
      for (const id of ids) {
        const def = BUTTON_DEF_MAP.get(id);
        const btnEl = def ? ui[def.uiKey] : null;
        if (!btnEl) continue;
        const show = Boolean(eligible[id]) && !hiddenSet.has(id);
        btnEl.style.display = show ? 'inline-block' : 'none';
        if (show) { if (rowIdx === 0) r0++; else r1++; }
      }
    });

    ui.btnRow.style.display = r0 > 0 ? 'flex' : 'none';
    ui.mediaRow.style.display = r1 > 0 ? 'flex' : 'none';
    const divider = r0 > 0 && r1 > 0;
    ui.mediaRow.style.borderTop = divider ? '1px solid rgba(255,255,255,0.1)' : 'none';
    ui.mediaRow.style.paddingTop = divider ? '4px' : '0px';
  };

  let lastInModal = false;

  const updateUi = () => {
    if (!ui.root || !getPreferredMountHost()?.contains(ui.root)) {
      mountUi();
      if (!ui.root) return;
    }

    const bundle = getCurrentMediaBundle();
    const ownerKey = bundle.awemeId || location.pathname;
    if (ui.stickyToastOwnerKey && ownerKey !== ui.stickyToastOwnerKey) hideToast();

    // 彈窗開啟自動展開；作者主頁網格閒置時自動收合為 DY ⬇ 藥丸
    const isAutoCollapsed = Boolean(bundle.awemeId && autoCollapseState.collapsedKey === bundle.awemeId);
    if (bundle.focus.inModal && !lastInModal) {
      ui.userCollapsed = false;
      setCollapsed(false, false);
    } else if (bundle.focus.isProfileGridIdle && !ui.userCollapsed && !ui.settingsOpen) {
      setCollapsed(true, false);
    } else if (!bundle.focus.isProfileGridIdle && !ui.userCollapsed && !isAutoCollapsed) {
      setCollapsed(false, false);
    }
    lastInModal = Boolean(bundle.focus.inModal);

    // 已下載徽章
    const dlRec = getDownloadedRecord(bundle.awemeId);
    if (dlRec) {
      ui.dlBadge.style.display = 'inline-block';
      ui.dlBadge.textContent = '✓ 已下載';
      ui.dlBadge.title = `已於 ${fmtTime(dlRec.at)} 下載（${dlRec.kind} ×${dlRec.count}）｜點擊清除標記`;
    } else {
      ui.dlBadge.style.display = 'none';
    }

    // 狀態與作者徽章
    const shortAuthor = bundle.author ? ` @${bundle.author.length > 14 ? bundle.author.slice(0, 14) + '…' : bundle.author}` : '';
    if (bundle.isLive) {
      ui.statusBadge.textContent = `🔴 直播中${shortAuthor}`;
      ui.statusBadge.style.background = 'rgba(254, 44, 85, 0.28)';
      ui.statusBadge.style.color = '#ff8da1';
    } else if (bundle.isAd) {
      ui.statusBadge.textContent = `📢 廣告${shortAuthor}`;
      ui.statusBadge.style.background = 'rgba(245, 158, 11, 0.24)';
      ui.statusBadge.style.color = '#fde68a';
    } else if (bundle.isNote) {
      ui.statusBadge.textContent = `🖼️ 圖文${shortAuthor}`;
      ui.statusBadge.style.background = 'rgba(37, 244, 238, 0.18)';
      ui.statusBadge.style.color = '#25f4ee';
    } else if (bundle.awemeId) {
      ui.statusBadge.textContent = `🎬 影片${shortAuthor}`;
      ui.statusBadge.style.background = 'rgba(46, 204, 113, 0.2)';
      ui.statusBadge.style.color = '#7ef29d';
    } else {
      ui.statusBadge.textContent = `—${shortAuthor}`;
      ui.statusBadge.style.background = 'rgba(255,255,255,0.1)';
      ui.statusBadge.style.color = '#aaa';
    }

    // API 按鈕狀態
    const hasRichRecord = Boolean(bundle.record && bundle.record.score >= 500);
    if (apiState.blocked) {
      ui.apiBtn.textContent = '⛔ 已熔斷';
      ui.apiBtn.disabled = true;
      ui.apiBtn.style.background = '#5a1e1e';
      ui.apiBtn.style.opacity = '0.6';
    } else if (apiState.busy) {
      ui.apiBtn.textContent = '⏳ 查詢中';
      ui.apiBtn.disabled = true;
      ui.apiBtn.style.background = '#8a4b08';
    } else if (hasRichRecord || apiState.queriedIds.has(bundle.awemeId)) {
      ui.apiBtn.textContent = '✓ 已就緒';
      ui.apiBtn.disabled = false;
      ui.apiBtn.style.background = '#2b593f';
      ui.apiBtn.style.opacity = '0.88';
    } else {
      ui.apiBtn.textContent = '⚠️ 查API';
      ui.apiBtn.disabled = false;
      ui.apiBtn.style.background = '#8a4b08';
      ui.apiBtn.style.opacity = isValidAwemeId(bundle.awemeId) && !bundle.isLive ? '1' : '0.45';
    }

    ui.authorUrlBtn.style.opacity = bundle.authorUrl ? '1' : '0.45';
    ui.markDlBtn.textContent = dlRec ? '✓ 已標記' : '✓ 標記已下載';
    ui.markDlBtn.style.opacity = isValidAwemeId(bundle.awemeId) ? '1' : '0.45';

    // 第二排媒體按鈕文字與可見資格
    const hasVideo = Boolean(!bundle.isLive && !bundle.isNote && bundle.preferredVideo?.urls?.length);
    const pCount = bundle.images.length;
    const lCount = bundle.liveVideos.length;
    const hasCover = Boolean(bundle.cover?.url);
    const hasAudio = Boolean(bundle.audio?.url);
    const totalMultiCount = (hasVideo ? 1 : 0) + (bundle.isNote ? pCount + lCount : (hasCover ? 1 : 0)) + (hasAudio ? 1 : 0);

    if (hasVideo) {
      const st = bundle.preferredVideo;
      const sizeTag = st.dataSize ? ` ${fmtBytes(st.dataSize)}` : '';
      ui.saveVideoBtn.textContent = downloadBusy ? '⏳ 下載中...' : `💾 另存影片 (${st.qualityLabel}${sizeTag})`;
      ui.saveVideoBtn.disabled = downloadBusy;
      ui.saveVideoBtn.style.background = '#fe2c55';
      ui.saveVideoBtn.style.border = '1px solid #ff9eb1';
      ui.saveVideoBtn.style.boxShadow = '0 0 8px rgba(254, 44, 85, 0.45)';
      ui.saveVideoBtn.title = `無浮水印直存｜偏好：${bundle.qualityPref}｜編碼：${st.codec}｜備援節點：${st.urls.length}`;
    }

    if (pCount > 0 || hasCover) {
      ui.openMediaBtn.textContent = pCount > 0 ? `🖼️ 背景開原圖 (${pCount})` : '🖼️ 背景開封面';
    }
    if (pCount > 0) {
      const greenLight = pCount >= PHOTO_RECOMMEND_THRESHOLD;
      ui.savePhotosBtn.textContent = downloadBusy
        ? '⏳ 另存中...'
        : greenLight
        ? `⭐ 另存全部照片 (${pCount}張)`
        : `💾 另存全部照片 (${pCount}張)`;
      ui.savePhotosBtn.disabled = downloadBusy;
      ui.savePhotosBtn.style.background = greenLight ? '#16a34a' : '#2b593f';
      ui.savePhotosBtn.style.border = greenLight ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';
      ui.savePhotosBtn.style.boxShadow = greenLight ? '0 0 8px rgba(22, 163, 74, 0.5)' : 'none';
    }
    if (lCount > 0) {
      const modeTag = getLiveSaveMode() === 'motion_photo' ? 'Motion' : 'Live';
      ui.saveLiveBtn.textContent = downloadBusy ? '⏳ 處理中...' : `🎞️ 另存 ${modeTag} (${lCount})`;
      ui.saveLiveBtn.disabled = downloadBusy;
    }
    if (totalMultiCount >= 2) {
      ui.saveAllBtn.textContent = downloadBusy ? '⏳ 處理中...' : `📦 全部另存 (${totalMultiCount})`;
      ui.saveAllBtn.disabled = downloadBusy;
    }
    if (hasAudio) {
      ui.saveAudioBtn.textContent = downloadBusy ? '⏳ 下載中...' : '🎵 另存原聲';
      ui.saveAudioBtn.disabled = downloadBusy;
    }

    const autoQOn = getAutoHighestQuality();
    ui.autoQualBtn.textContent = autoQOn ? '🎬 自動最高畫質:開' : '🎬 自動最高畫質:關';
    ui.autoQualBtn.style.background = autoQOn ? '#1f6f4a' : '#3a3a46';
    ui.autoQualBtn.style.border = autoQOn ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';

    const rcOn = getUnlockRightClick();
    ui.rcBtn.textContent = rcOn ? '🔓 右鍵解鎖:開' : '🔒 右鍵解鎖:關';
    ui.rcBtn.style.background = rcOn ? '#1f6f4a' : '#3a3a46';
    ui.rcBtn.style.border = rcOn ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';

    const eligible = {
      url: true,
      authorUrl: true,
      markDl: true,
      dump: true,
      api: true,
      saveVideo: hasVideo,
      openMedia: Boolean(!bundle.isLive && (pCount > 0 || hasCover)),
      saveCover: Boolean(!bundle.isLive && !bundle.isNote && hasCover),
      savePhotos: Boolean(!bundle.isLive && pCount > 0),
      saveLive: Boolean(!bundle.isLive && lCount > 0),
      saveAll: Boolean(!bundle.isLive && totalMultiCount >= 2),
      saveAudio: Boolean(!bundle.isLive && hasAudio),
      autoQual: Boolean(!bundle.isLive && !bundle.isNote && bundle.awemeId),
      rc: Boolean(bundle.awemeId),
    };
    applyButtonLayoutAndVisibility(eligible);

    // 頂部畫質徽章與摘要資訊列
    const dateStr = fmtDateCompact(bundle.createTimeMs);
    const dateSeg = dateStr ? ` · ${dateStr}` : '';
    const shortDesc = bundle.desc ? (bundle.desc.length > 34 ? bundle.desc.slice(0, 34) + '…' : bundle.desc) : '';

    if (bundle.isLive) {
      ui.qualBadge.textContent = 'LIVE';
      ui.info.textContent = `[${bundle.awemeId || '直播'}] 偵測到直播畫面（已自動排除直播流，不誤抓點播）`;
      ui.hint.style.display = 'none';
    } else if (bundle.isAd && !hasVideo && !pCount) {
      ui.qualBadge.textContent = 'AD';
      ui.info.textContent = `[${bundle.awemeId || '廣告'}] 偵測到廣告貼文`;
      ui.hint.style.display = 'none';
    } else if (hasVideo) {
      const st = bundle.preferredVideo;
      ui.qualBadge.textContent = `${st.qualityLabel} · ${st.codec}`;
      ui.info.textContent = `[${bundle.awemeId}${dateSeg}] ${shortDesc || bundle.cleanUrl}`;
      ui.hint.style.display = 'flex';
      const streamNote = st.isOriginalRatioDefault
        ? '已啟用原畫直鏈（未知大小自動切 GM_download 寫碟防 OOM）'
        : st.dataSize >= LARGE_VIDEO_BYTES_THRESHOLD
        ? `大檔 ${fmtBytes(st.dataSize)} 將自動切 GM_download 串流寫碟`
        : `共攔截 ${bundle.bitRates.length || 1} 檔無浮水印流（已優先 zjcdn / play 直鏈）`;
      ui.hintText.textContent = `💡 ${streamNote}`;
      ui.hintText.style.color = '#25f4ee';
    } else if (pCount > 0) {
      ui.qualBadge.textContent = `🖼️ ${pCount}圖${lCount ? `+${lCount}Live` : ''}`;
      ui.info.textContent = `[${bundle.awemeId}${dateSeg}] ${shortDesc || `圖文共 ${pCount} 張原圖`}`;
      ui.hint.style.display = 'flex';
      ui.hintText.textContent =
        pCount >= PHOTO_RECOMMEND_THRESHOLD
          ? `💡 共 ${pCount} 張無損原圖（達 ${PHOTO_RECOMMEND_THRESHOLD}+ 張）→ 推薦直接點「⭐ 另存全部照片」`
          : lCount > 0
          ? `💡 含 ${lCount} 張實況圖（目前模式：${getLiveSaveMode() === 'motion_photo' ? 'Android Motion Photo' : '分離保存'}，可於 ⚙️ 切換）`
          : `💡 共 ${pCount} 張簽名原圖（已保護簽名網址不改寫）`;
      ui.hintText.style.color = pCount >= PHOTO_RECOMMEND_THRESHOLD ? '#86efac' : '#25f4ee';
    } else {
      ui.qualBadge.textContent = bundle.awemeId ? '待攔截' : '待機';
      ui.info.textContent = bundle.awemeId
        ? `[${bundle.awemeId}${dateSeg}] 尚未攔截到媒體資料（可重整頁面或點「⚠️ 查API」）`
        : '請瀏覽抖音推薦流、點開作品彈窗或進入 /video/ /note/ 作品頁';
      ui.hint.style.display = 'none';
    }
  };

  // ====== 跨分頁即時同步（GM_addValueChangeListener）======
  const installCrossTabSync = () => {
    if (typeof GM_addValueChangeListener !== 'function') return;
    const keysToSync = [
      DOWNLOADED_STORE_KEY,
      BTN_LAYOUT_STORE_KEY,
      VIDEO_QUALITY_PREF_KEY,
      IMAGE_WATERMARK_PREF_KEY,
      LIVE_SAVE_MODE_KEY,
      AUTO_HIGHEST_QUALITY_KEY,
      UNLOCK_RC_KEY,
      VIDEO_AUTO_COLLAPSE_KEY,
    ];
    for (const k of keysToSync) {
      try {
        GM_addValueChangeListener(k, (name, _oldVal, _newVal, remote) => {
          if (!remote) return;
          if (name === BTN_LAYOUT_STORE_KEY) reloadButtonLayoutFromStore();
          if (name === UNLOCK_RC_KEY) unlockRightClickEnabled = getUnlockRightClick();
          scheduleUiUpdate(60);
          if (ui.settingsOpen) renderSettingsDrawer();
        });
      } catch {}
    }
  };

  // ====== 啟動、事件監視與 GM 選單註冊 ======
  let lastHref = location.href;
  let lastActiveVidSig = '';

  const startWatch = () => {
    scanSsrPassive();
    mountUi();
    installCrossTabSync();
    syncVideoAutoCollapseRoute();
    scheduleAutoHighestQuality();

    setTimeout(() => { scanSsrPassive(); updateUi(); }, 600);
    window.addEventListener('load', () => { scanSsrPassive(); updateUi(); }, { once: true });

    // 全螢幕自動跟隨掛載
    const onFullscreenChange = () => {
      ensureMountedInActiveHost();
      applySavedPos();
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    // 偵測使用者手動切換畫質（避免自動最高畫質與使用者搶控制權）
    document.addEventListener('click', (e) => {
      if (e.isTrusted && e.target instanceof Element && e.target.closest(CLARITY_WRAP_SEL)) {
        const curId = resolveFocusIdentity().awemeId;
        if (curId) {
          autoQualState.userOverriddenId = curId;
          stopAutoHighestQualityTimer();
        }
      }
      scheduleUiUpdate(150);
      setTimeout(() => { scanSsrPassive(); updateUi(); }, 450);
    }, true);

    // 作者主頁網格懸停預覽卡片
    document.addEventListener('mouseover', (e) => {
      if (!isAuthorProfilePage() || getVisibleModalContainer()) return;
      const t = e.target;
      if (!t || !(t instanceof Element) || t.closest(`#${PANEL_ROOT_ID}`)) return;
      const li = t.closest('[data-e2e="user-post-list"] > ul[data-e2e="scroll-list"] > li');
      if (!li) return;
      const link = li.querySelector('a[href*="/video/"], a[href*="/note/"], a[href*="/slides/"]');
      if (!link) return;
      const href = link.getAttribute('href') || '';
      const awemeId = extractAwemeIdFromUrl(href);
      if (!isValidAwemeId(awemeId)) return;
      if (hoveredProfileCard?.awemeId === awemeId) return;
      const kind = /\/note\//i.test(href) ? 'note' : /\/slides\//i.test(href) ? 'slides' : 'video';
      const h1 = document.querySelector('[data-e2e="user-info"] h1');
      const author = h1 && isCleanAuthorNickname(h1.textContent || '') ? (h1.textContent || '').trim() : '';
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href') || '';
      const secUid = extractSecUidFromHref(canonical) || extractSecUidFromHref(location.pathname);
      hoveredProfileCard = { awemeId, kind, author, secUid };
      scheduleUiUpdate(90);
    }, true);

    document.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(e.key)) {
        scheduleUiUpdate(150);
      }
    }, true);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        unlockRightClickEnabled = getUnlockRightClick();
        reloadButtonLayoutFromStore();
        scanSsrPassive();
        updateUi();
        scheduleAutoHighestQuality();
      }
    });

    window.addEventListener('resize', () => {
      const saved = loadSavedPos();
      if (saved) clampAndApplyPos(saved.left, saved.top);
    });

    document.addEventListener('play', () => { syncVideoAutoCollapseRoute(); tickVideoAutoCollapse(); }, true);
    document.addEventListener('playing', () => { syncVideoAutoCollapseRoute(); tickVideoAutoCollapse(); }, true);
    document.addEventListener('pause', () => tickVideoAutoCollapse(), true);
    document.addEventListener('ended', () => tickVideoAutoCollapse(), true);

    setInterval(() => {
      ensureMountedInActiveHost();
      scanSsrPassive();
      const focus = resolveFocusIdentity();
      const sig = `${focus.awemeId}|${focus.inModal ? 1 : 0}|${focus.source}`;
      if (location.href !== lastHref || sig !== lastActiveVidSig) {
        lastHref = location.href;
        lastActiveVidSig = sig;
        onSpaRouteChange();
        updateUi();
      }
    }, 700);
  };

  if (IS_BG_VIEWER_TAB) {
    runBackgroundMediaViewer();
    return;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startWatch, { once: true });
  } else {
    startWatch();
  }

  // ====== 腳本管理器選單指令 ======
  GM_registerMenuCommand('💾 另存當前最高畫質無浮水印影片', handleSaveVideo);
  GM_registerMenuCommand('🔗 複製乾淨作品網址 (/video/ 或 /note/)', handleCopyCleanUrl);
  GM_registerMenuCommand('👤 複製作者主頁網址 (/user/sec_uid)', handleCopyAuthorUrl);
  GM_registerMenuCommand('💾 批次另存全部圖文原圖', handleSaveAllPhotos);
  GM_registerMenuCommand('🖼️ 背景分頁開啟全部原圖 / 封面', handleOpenMediaInViewer);
  GM_registerMenuCommand('🎞️ 批次另存 Live 實況圖 / Motion Photo', handleSaveAllLive);
  GM_registerMenuCommand('🖼️ 另存當前作品封面', handleSaveCover);
  GM_registerMenuCommand('🎵 另存作品原聲 / BGM', handleSaveAudio);
  GM_registerMenuCommand('📦 一鍵另存本作品全部媒體', handleSaveEverything);
  GM_registerMenuCommand('✅ 手動標記本作品為「已下載」', handleMarkCurrentDownloaded);
  GM_registerMenuCommand('↩️ 清除本作品「已下載」標記', handleClearCurrentDownloaded);
  GM_registerMenuCommand('📋 複製完整格式與檔位診斷報告', handleDumpDiagnosticReport);
  GM_registerMenuCommand('⚠️ 手動單次補查 API（5秒冷卻＋熔斷保護）', handleManualApiLookup);
  GM_registerMenuCommand('⚙️ 開啟面板設定抽屜', () => {
    mountUi();
    setCollapsed(false, true);
    setSettingsOpen(true);
  });
  GM_registerMenuCommand('🎬 切換狀態感知自動最高畫質 (預設關閉)', handleToggleAutoHighestQuality);
  GM_registerMenuCommand('🔓 切換解除圖片／影片右鍵限制', handleToggleRightClick);
  GM_registerMenuCommand('📤 匯出「已下載」紀錄 JSON', handleExportDownloaded);
  GM_registerMenuCommand('📥 匯入並合併「已下載」紀錄 JSON', handleImportDownloaded);
  GM_registerMenuCommand('🗂️ 檢視／清空本機「已下載」紀錄名單', handleManageDownloadedRecords);
  GM_registerMenuCommand('📐 重置懸浮列位置 (回右上角)', resetPanelPos);
})();
