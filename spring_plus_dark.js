// ==UserScript==
// @name         南+ 深色模式
// @namespace    http://tampermonkey.net/
// @version      1.0.3
// @description  为 spring-plus.net Spring-Plus / south-plus.net South-Plus（南+ Pu!mdHd colorImagination 主题）打造的极致流畅、零白闪全站深色模式：内置悬停预加载 + 无刷新无缝切页（彻底根治跨页白屏闪烁并大幅提速）、极简高性能 CSS 引擎（零 GPU 滤镜/零 :has()/零流式监听卡顿）、规则级自动暗化全站子页（u.php/设置/消息/搜索）、首帧原生 CSS 替换全部白底图标、宽屏自适应、现代胶囊分页、空版主列折叠、失效图片兜底与板块公告/置顶帖自动收起及本地记忆。
// @author       hunmeng
// @github       https://github.com/hunmeng/tampermonkey_ad
// @homepageURL  https://github.com/hunmeng/tampermonkey_ad
// @supportURL   https://github.com/hunmeng/tampermonkey_ad/issues
// @match        *://spring-plus.net/*
// @match        *://*.spring-plus.net/*
// @match        *://south-plus.net/*
// @match        *://*.south-plus.net/*
// @match        *://*.east-plus.net/*
// @match        *://east-plus.net/*
// @match        *://*.south-plus.org/*
// @match        *://south-plus.org/*
// @match        *://*.white-plus.net/*
// @match        *://white-plus.net/*
// @match        *://*.north-plus.net/*
// @match        *://north-plus.net/*
// @match        *://*.level-plus.net/*
// @match        *://level-plus.net/*
// @match        *://*.soul-plus.net/*
// @match        *://soul-plus.net/*
// @match        *://*.snow-plus.net/*
// @match        *://snow-plus.net/*
// @match        *://*.summer-plus.net/*
// @match        *://summer-plus.net/*
// @match        *://*.blue-plus.net/*
// @match        *://blue-plus.net/*
// @match        *://*.imoutolove.me/*
// @match        *://imoutolove.me/*
// @run-at       document-start
// @early-start
// @sandbox      DOM
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark.js
// @updateURL    https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark.js
// ==/UserScript==

// NOTE: 此文件由 spring_plus_dark/build.js 自动构建生成，请修改 spring_plus_dark/src/ 下的模块源码后重新构建。
(function () {
    'use strict';

    // ==========================================
    // [module] core/router.js
    // ==========================================
    function getCurrentUrl() {
        try {
            return (window.location && window.location.href) || '';
        } catch (_) {
            return '';
        }
    }

    function getFidFromUrl(urlStr) {
        if (!urlStr || !/thread(?:_new)?\.php/i.test(urlStr)) return null;
        const m = urlStr.match(/[?&-]fid[-=](\d+)/i);
        return m ? m[1] : null;
    }

    function getLayoutTypeFromUrl(urlStr) {
        if (urlStr && /\/(u|profile|message|login|register)\.php/i.test(urlStr)) return 'fixed';
        return 'fluid';
    }

    function getPagePathTypeFromUrl(urlStr) {
        if (!urlStr) return '';
        if (/\/search\.php(?:[?#]|$)/i.test(urlStr)) return 'search';
        if (/\/thread_new\.php(?:[?#]|$)/i.test(urlStr)) return 'thread_new';
        if (/^https?:\/\/[^/]+\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr) || /^\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr)) return 'index';
        return '';
    }

    function getRouteNameFromUrl(urlStr) {
        if (!urlStr) return 'other';
        if (/^https?:\/\/[^/]+\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr) || /^\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr)) return 'index';
        const m = urlStr.match(/\/(thread_new|thread|read|post|search|u|profile|message|notice|plugin|hack)\.php(?:[?#]|$)/i);
        if (!m) return 'other';
        const name = m[1].toLowerCase();
        return name === 'thread_new' ? 'thread' : name;
    }

    function parseRoute(urlStr) {
        const raw = urlStr || getCurrentUrl();
        let pathname = '';
        let search = '';
        let hash = '';
        try {
            const base = (window.location && window.location.href) || 'https://spring-plus.net/';
            const u = new URL(raw, base);
            pathname = u.pathname;
            search = u.search;
            hash = u.hash;
        } catch (_) {
            pathname = (window.location && window.location.pathname) || '';
            search = (window.location && window.location.search) || '';
        }
        return {
            url: raw,
            pathname,
            search,
            hash,
            name: getRouteNameFromUrl(raw),
            fid: getFidFromUrl(raw),
            layout: getLayoutTypeFromUrl(raw),
            pathAttr: getPagePathTypeFromUrl(raw)
        };
    }

    // ==========================================
    // [module] core/storage.js
    // ==========================================
    function readStoreValue(key, legacyKey) {
        let raw = null;
        try {
            if (typeof GM_getValue === 'function') {
                raw = GM_getValue(key, null);
                if (raw == null && legacyKey) raw = GM_getValue(legacyKey, null);
                if (raw && typeof raw.then === 'function') raw = null;
            }
        } catch (_) { /* ignore */ }
        if (raw == null) {
            try {
                const ls = window.localStorage.getItem(key) || (legacyKey ? window.localStorage.getItem(legacyKey) : null);
                if (ls) raw = JSON.parse(ls);
            } catch (_) { /* ignore */ }
        }
        return raw;
    }

    function writeStoreValue(key, value) {
        try { if (typeof GM_setValue === 'function') GM_setValue(key, value); } catch (_) { /* ignore */ }
        try { window.localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* ignore */ }
    }

    // ==========================================
    // [module] core/perf.js
    // ==========================================
    // 性能埋点：控制台执行 localStorage.spTurboDebug = '1' 开启；关闭时为空操作
    const PERF_DEBUG_KEY = 'spTurboDebug';

    const NOOP_PERF_TRACE = {
        enabled: false,
        lap() {},
        note() {},
        markPaint() {},
        end() {}
    };

    function isPerfDebugOn() {
        try {
            return Boolean(window.localStorage && window.localStorage.getItem(PERF_DEBUG_KEY) === '1');
        } catch (_) {
            return false;
        }
    }

    function perfNow() {
        if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') {
            return performance.now();
        }
        return Date.now();
    }

    // lap 分段计时，markPaint 记录首次上屏（rAF 后的下一个任务），end 输出一行日志
    function createPerfTrace(label) {
        if (!isPerfDebugOn()) return NOOP_PERF_TRACE;
        const t0 = perfNow();
        let last = t0;
        let ended = false;
        let paintPromise = null;
        const laps = [];
        const notes = [];

        return {
            enabled: true,
            lap(name) {
                const now = perfNow();
                laps.push(`${name} ${Math.round(now - last)}`);
                last = now;
            },
            note(key, value) {
                notes.push(`${key}=${value}`);
            },
            markPaint() {
                if (paintPromise) return;
                paintPromise = new Promise((resolve) => {
                    const done = () => {
                        notes.push(`firstPaint=${Math.round(perfNow() - t0)}ms`);
                        resolve();
                    };
                    const hidden = typeof document !== 'undefined' && document.hidden;
                    if (typeof requestAnimationFrame !== 'function' || hidden) {
                        done();
                        return;
                    }
                    requestAnimationFrame(() => setTimeout(done, 0));
                });
            },
            end() {
                if (ended) return;
                ended = true;
                const total = Math.round(perfNow() - t0);
                const print = () => {
                    const tail = notes.length ? ` | ${notes.join(' ')}` : '';
                    console.log(`[SP perf] ${label} total ${total}ms | ${laps.join(' | ')}${tail}`);
                };
                if (paintPromise) paintPromise.then(print);
                else print();
            }
        };
    }

    // ==========================================
    // [module] core/compat.js
    // ==========================================
    /**
     * 同站共存插件（如「南加北加论坛强化脚本(凛+)」）轻量探测与样式识别工具（UI 无关）
     */
    function isRinspPresent() {
        try {
            const root = document.documentElement;
            if (root) {
                if (root.dataset && root.dataset.rinspInstalled) return true;
                if (root.getAttribute && root.getAttribute('data-rinsp-installed')) return true;
                if (root.classList && (root.classList.contains('rinsp-dark-mode') || root.classList.contains('rinsp-safe-mode'))) {
                    return true;
                }
            }
            if (document.querySelector && document.querySelector('.rinsp-quick-action-overlay, .rinsp-notification-container, .rinsp-bmcontrol-container')) {
                return true;
            }
        } catch (_) { /* ignore */ }
        return false;
    }

    function isRinspDarkActive() {
        try {
            const root = document.documentElement;
            return Boolean(root && root.classList && root.classList.contains('rinsp-dark-mode'));
        } catch (_) {
            return false;
        }
    }

    function isRinspStyleNode(styleEl) {
        if (!styleEl || !styleEl.tagName || String(styleEl.tagName).toUpperCase() !== 'STYLE') return false;
        const text = styleEl.textContent || styleEl.innerHTML || '';
        return text.includes('--rinsp-') || text.includes('html.rinsp-dark-mode') || text.includes('.rinsp-quick-action');
    }

    // ==========================================
    // [module] turbo/rules.js
    // ==========================================
    const TURBO_ALLOWED_RE = /^\/($|(index|thread|thread_new|read|post|u|notice|search|profile|message|plugin|hack|faq|sort|cate|member)\.php)/i;
    const TURBO_JOB_ALLOWED_RE = /(action[-=](previous|tofloor|topost)|goto[-=](previous|next|lastpost))/i;
    const TURBO_GLOBAL_BLOCKED_RE = /((action|actions|job|do|step)[-=](quit|logout|login|sign|clear|del|delete|erase|delfriend|addfriend)|\/simple\/|download\.php|attachment\/|rss\.php)/i;
    const TURBO_PLUGIN_BLOCKED_RE = /((action|actions|job|do|step)[-=](apply|gain|get|buy|pay|sell|post|reply|job))/i;

    function isTurboEligibleUrl(urlObj) {
        if (!urlObj || urlObj.origin !== window.location.origin) return false;
        const pathAndQuery = urlObj.pathname + urlObj.search;
        if (TURBO_GLOBAL_BLOCKED_RE.test(pathAndQuery)) return false;
        if (/^\/job\.php$/i.test(urlObj.pathname)) {
            return TURBO_JOB_ALLOWED_RE.test(urlObj.search);
        }
        if (/^\/(plugin|hack)\.php$/i.test(urlObj.pathname) && TURBO_PLUGIN_BLOCKED_RE.test(urlObj.search)) {
            return false;
        }
        if (/^\/post\.php$/i.test(urlObj.pathname) && /step[-=]2/i.test(urlObj.search)) {
            return false;
        }
        return TURBO_ALLOWED_RE.test(urlObj.pathname);
    }

    // 悬停预取不请求有副作用的页面（message.php 打开即标记已读）
    const HOVER_PREFETCH_UNSAFE_RE = /^\/message\.php$/i;
    const HOVER_PREFETCH_MAX_INFLIGHT = 2;

    // 渐进上屏：仅大页面；已到达内容含 #main 且其后够多，响应头到达后再等一小段仍未下完时先显示
    // u.php 为只读个人页（实测偶发尾部停顿：主体已到、最后几 KB 卡 0.7s）；
    // profile/message/post 等表单页不预览，避免预览期间的输入被最终替换冲掉
    const PREVIEW_ROUTES = ['index', 'thread', 'read', 'search', 'u'];
    const PREVIEW_MIN_MAIN_CHARS = 8000;
    const PREVIEW_DELAY_MS = 100;
    // 数据常成批到达：条件满足后再等这么久，期间下载完成就跳过预览，免得白做一次替换
    const PREVIEW_GRACE_MS = 40;
    const PREVIEW_MAIN_RE = /\bid\s*=\s*["']?main["'\s>]/i;

    // localStorage.spTurboStream = '0' 关闭渐进上屏（对比用）
    function isProgressiveEnabled() {
        try {
            return !(window.localStorage && window.localStorage.getItem('spTurboStream') === '0');
        } catch (_) {
            return true;
        }
    }

    function isHoverPrefetchSafeUrl(urlObj) {
        return Boolean(urlObj) && !HOVER_PREFETCH_UNSAFE_RE.test(urlObj.pathname);
    }

    function isIndexSummaryWidgetAnchor(anchor, route) {
        if (!route || route.name !== 'index' || !anchor || !anchor.closest) return false;
        const cell = anchor.closest('td');
        if (
            !cell ||
            !cell.classList ||
            !cell.classList.contains('tal') ||
            !cell.classList.contains('y-style') ||
            !cell.classList.contains('e')
        ) {
            return false;
        }
        const card = cell.closest('.t');
        return Boolean(card && card.parentNode && card.parentNode.id === 'main');
    }

    function isTurboBlankAllowedAnchor(anchor, route) {
        if (!anchor || !anchor.closest) return false;
        if (isIndexSummaryWidgetAnchor(anchor, route)) return true;
        return Boolean(anchor.closest('#editor-main') || (/^\/post\.php$/i.test(window.location.pathname) && anchor.closest('form')));
    }

    function normalizeSameSiteHost(urlObj) {
        if (!urlObj) return urlObj;
        try {
            const cur = new URL(window.location.href);
            if (urlObj.origin === cur.origin) return urlObj;
            const curHost = cur.hostname.toLowerCase();
            const targetHost = urlObj.hostname.toLowerCase();
            const protoCompatible =
                urlObj.protocol === cur.protocol ||
                (cur.protocol === 'https:' && urlObj.protocol === 'http:');
            if (
                curHost &&
                targetHost &&
                protoCompatible &&
                targetHost.replace(/^www\./, '') === curHost.replace(/^www\./, '')
            ) {
                urlObj.protocol = cur.protocol;
                urlObj.hostname = curHost;
            }
        } catch (_) { /* ignore */ }
        return urlObj;
    }

    function getAnchorTurboUrl(anchor, route) {
        if (!anchor || anchor.tagName !== 'A') return null;
        if (anchor.hasAttribute('download') || anchor.getAttribute('onclick')) return null;
        const allowBlank = isTurboBlankAllowedAnchor(anchor, route);
        const target = (anchor.getAttribute('target') || '').toLowerCase();
        if (target && target !== '_self' && !(allowBlank && target === '_blank')) return null;
        const rawHref = anchor.getAttribute('href');
        if (!rawHref || rawHref.startsWith('#') || /^javascript:/i.test(rawHref) || /^mailto:/i.test(rawHref)) return null;
        let urlObj = null;
        try { urlObj = new URL(rawHref, window.location.href); } catch (_) { return null; }
        normalizeSameSiteHost(urlObj);
        if (!isTurboEligibleUrl(urlObj)) return null;
        // 仅同页 hash 跳转交给浏览器原生平滑滚动
        if (urlObj.pathname === window.location.pathname && urlObj.search === window.location.search && urlObj.hash) return null;
        return urlObj;
    }

    // PHPWind 分页「Go」输入框：onkeydown="if(event.keyCode==13){var value=parseInt(this.value);
    // var page=(value>N) ? N : value; location='thread.php?fid-9-page-'+page+'.html'; return false;}"
    // 解析内联跳转表达式，算出目标 URL（只认 '字面量' + page/value 拼接，其他写法返回 null 交还站点）
    function getPageJumpTurboUrl(input) {
        if (!input || input.tagName !== 'INPUT' || !input.getAttribute) return null;
        const code = input.getAttribute('onkeydown') || input.getAttribute('onkeypress') || input.getAttribute('onkeyup') || '';
        const m = code.match(/location(?:\.href)?\s*=\s*((?:'[^']*'|"[^"]*"|\w+)(?:\s*\+\s*(?:'[^']*'|"[^"]*"|\w+))*)\s*;?/);
        if (!m) return null;
        let page = parseInt(String(input.value || '').trim(), 10);
        if (!(page >= 1)) page = 1;
        const maxM = code.match(/value\s*>\s*(\d+)\s*\)?\s*\?/);
        if (maxM) page = Math.min(page, parseInt(maxM[1], 10) || page);
        const parts = m[1].split(/\s*\+\s*/);
        let raw = '';
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (/^['"]/.test(p)) raw += p.slice(1, -1);
            else if (p === 'page' || p === 'value') raw += String(page);
            else return null;
        }
        if (!raw) return null;
        let urlObj = null;
        try { urlObj = new URL(raw.replace(/&amp;/gi, '&'), window.location.href); } catch (_) { return null; }
        normalizeSameSiteHost(urlObj);
        return isTurboEligibleUrl(urlObj) ? urlObj : null;
    }

    function decodeHtmlBuffer(buffer, contentType) {
        let charset = 'utf-8';
        const ctMatch = (contentType || '').match(/charset\s*=\s*([^\s;]+)/i);
        if (ctMatch) {
            charset = ctMatch[1].replace(/['"]/g, '').toLowerCase();
        }
        let text = '';
        try {
            text = new TextDecoder(charset).decode(buffer);
        } catch (_) {
            text = new TextDecoder('utf-8').decode(buffer);
        }
        if (!ctMatch) {
            const headSnippet = text.slice(0, 1500);
            const metaMatch = headSnippet.match(/charset\s*=\s*["']?\s*(gbk|gb2312|gb18030)/i);
            if (metaMatch) {
                try { text = new TextDecoder('gb18030').decode(buffer); } catch (_) { /* keep utf-8 */ }
            }
        }
        return text;
    }

    function extractHtmlRedirect(html, baseUrl) {
        if (!html) return null;
        const headEnd = html.search(/<\/head>/i);
        const headSlice = html.slice(0, headEnd > 0 ? Math.min(headEnd + 7, 32768) : 8192);
        const metaTag = headSlice.match(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/i);
        if (metaTag) {
            const contentMatch = metaTag[0].match(/content\s*=\s*["']?\s*(\d+)\s*;\s*url\s*=\s*['"]?([^"'>\s]+)/i);
            if (contentMatch) {
                const delaySec = parseInt(contentMatch[1], 10) || 0;
                const rawTarget = contentMatch[2].replace(/&amp;/gi, '&');
                try {
                    return { delaySec, urlObj: normalizeSameSiteHost(new URL(rawTarget, baseUrl)) };
                } catch (_) { /* ignore */ }
            }
        }
        if (!/id\s*=\s*["']?(?:wrapA|main)["']?/i.test(html)) {
            const jsMatch = headSlice.match(/(?:window\.|document\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.replace\(\s*['"]([^'"]+)['"]\s*\)/i);
            const rawJsTarget = jsMatch && (jsMatch[1] || jsMatch[2]);
            if (rawJsTarget) {
                try {
                    return { delaySec: 0, urlObj: normalizeSameSiteHost(new URL(rawJsTarget.replace(/&amp;/gi, '&'), baseUrl)) };
                } catch (_) { /* ignore */ }
            }
        }
        return null;
    }

    function isVoteFormEligible(form, actionUrlObj) {
        if (!form || !actionUrlObj || !/^\/job\.php$/i.test(actionUrlObj.pathname)) return false;
        const method = (form.getAttribute('method') || 'GET').toUpperCase();
        if (method !== 'POST') return false;
        return /(?:^|[?&-])action[-=]vote\b/i.test(actionUrlObj.search);
    }

    function isPostFormEligible(form, actionUrlObj, submitter) {
        if (!form || !actionUrlObj || !/^\/post\.php$/i.test(actionUrlObj.pathname)) return false;
        const method = (form.getAttribute('method') || 'GET').toUpperCase();
        if (method !== 'POST') return false;
        if (/(?:^|[?&-])action[-=](?:preview|del|delete)\b/i.test(actionUrlObj.search)) return false;
        const actionField = form.querySelector ? form.querySelector('input[name="action"], select[name="action"]') : null;
        const actionVal = actionField ? String(actionField.value || (actionField.getAttribute && actionField.getAttribute('value')) || '') : '';
        if (/^preview$/i.test(actionVal.trim())) return false;
        if (submitter) {
            const sName = String(submitter.name || (submitter.getAttribute && submitter.getAttribute('name')) || '');
            const sVal = String(submitter.value || submitter.textContent || '');
            if (/preview/i.test(sName) || /预览/.test(sVal)) return false;
        }
        return true;
    }

    function getQuickPostForm(target) {
        if (!target || !target.closest) return null;
        const tag = target.tagName;
        if (tag !== 'TEXTAREA' && tag !== 'INPUT') return null;
        const form = target.closest('form');
        if (!form) return null;
        const targetAttr = (form.getAttribute('target') || '').toLowerCase();
        if (targetAttr && targetAttr !== '_self') return null;
        const rawAction = form.getAttribute('action') || '';
        if (!rawAction) return null;
        let actionUrlObj = null;
        try { actionUrlObj = normalizeSameSiteHost(new URL(rawAction, window.location.href)); } catch (_) { return null; }
        if (actionUrlObj.origin !== window.location.origin) return null;
        if (!isPostFormEligible(form, actionUrlObj, null)) return null;
        const keyAttr = (target.getAttribute && (target.getAttribute('onkeydown') || target.getAttribute('onkeypress'))) || '';
        const isNamedPostForm = (form.getAttribute('name') || '').toUpperCase() === 'FORM';
        const hasContentArea = Boolean(form.querySelector && form.querySelector('textarea[name="atc_content"]'));
        return (/quickpost/i.test(keyAttr) || isNamedPostForm || hasContentArea) ? form : null;
    }

    function cleanPostMessageText(raw) {
        if (!raw) return '';
        return String(raw)
            .replace(/&nbsp;/gi, ' ')
            .replace(/&amp;/gi, '&')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&quot;/gi, '"')
            .replace(/&#39;/gi, "'")
            .replace(/\s+/g, ' ')
            .replace(/如果您的浏览器没有自动跳转.*$/i, '')
            .replace(/点击(?:这里)?(?:返回|进入).*$/i, '')
            .replace(/返回上一页\s*$/i, '')
            .trim();
    }

    function extractPostMessageText(html) {
        if (!html) return '';
        try {
            if (typeof DOMParser === 'function') {
                const doc = new DOMParser().parseFromString(html, 'text/html');
                const node = doc && doc.querySelector &&
                    (doc.querySelector('#main .t .f_one center') || doc.querySelector('#main .f_one center') || doc.querySelector('.f_one center'));
                if (node && node.textContent) {
                    const txt = cleanPostMessageText(node.textContent);
                    if (txt) return txt;
                }
            }
        } catch (_) { /* fallback to regex */ }

        const stripTags = (s) => s
            .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
            .replace(/<(input|button)\b[^>]*>/gi, ' ')
            .replace(/<[^>]+>/g, ' ');
        const centerMatch = html.match(/<center\b[^>]*>([\s\S]*?)<\/center>/i);
        if (centerMatch) {
            const txt = cleanPostMessageText(stripTags(centerMatch[1]));
            if (txt) return txt;
        }
        const fOneMatch = html.match(/class\s*=\s*["'][^"']*\bf_one\b[^"']*["'][^>]*>([\s\S]*?)<\/t[dh]>/i);
        if (fOneMatch) {
            const txt = cleanPostMessageText(stripTags(fOneMatch[1]));
            if (txt) return txt;
        }
        return '';
    }

    function extractPostResponseInfo(html, baseUrl) {
        const message = extractPostMessageText(html);
        const isEligibleTarget = (u) => Boolean(u && isTurboEligibleUrl(u) && !/^\/post\.php$/i.test(u.pathname));

        let redirUrlObj = null;
        const headRedir = extractHtmlRedirect(html, baseUrl);
        if (headRedir && isEligibleTarget(headRedir.urlObj)) {
            redirUrlObj = headRedir.urlObj;
        }
        if (!redirUrlObj && html) {
            const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
            let sm;
            while ((sm = scriptRe.exec(html))) {
                const body = sm[1] || '';
                if (body.length > 1000) continue;
                const jm = body.match(/(?:window\.|document\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.replace\(\s*['"]([^'"]+)['"]\s*\)/i);
                const raw = jm && (jm[1] || jm[2]);
                if (!raw || /^(?:javascript:|#)/i.test(raw)) continue;
                try {
                    const u = normalizeSameSiteHost(new URL(raw.replace(/&amp;/gi, '&'), baseUrl));
                    if (isEligibleTarget(u)) {
                        redirUrlObj = u;
                        break;
                    }
                } catch (_) { /* ignore */ }
            }
        }

        let fallbackLinkUrlObj = null;
        if (!redirUrlObj && html) {
            const linkRe = /<a\b[^>]*href\s*=\s*["']([^"']*(?:read|thread|thread_new)\.php[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
            let lm;
            while ((lm = linkRe.exec(html))) {
                const rawHref = lm[1].replace(/&amp;/gi, '&');
                const label = (lm[2] || '').replace(/<[^>]+>/g, '');
                try {
                    const u = normalizeSameSiteHost(new URL(rawHref, baseUrl));
                    if (!isEligibleTarget(u)) continue;
                    if (/没有自动跳转|点击这里|进入.*主题|返回主题|查看/.test(label)) {
                        fallbackLinkUrlObj = u;
                        break;
                    }
                    if (!fallbackLinkUrlObj && /^\/read\.php$/i.test(u.pathname)) {
                        fallbackLinkUrlObj = u;
                    }
                } catch (_) { /* ignore */ }
            }
        }

        const isSuccessText = /发帖完毕|回复完毕|编辑完毕|操作完成|发表成功|回复成功|发布成功|修改成功|投票成功|感谢您参与投票|点击进入主题|进入刚才发表的主题/.test(html || '');
        const needsModeration = /需要.{0,8}审核|等待.{0,8}审核|进入审核|审核后.{0,6}显示/.test(message || html || '');
        const hasHistoryBack = /history\.(?:go\(\s*-1\s*\)|back\(\s*\))|返回上一页/i.test(html || '');
        const hasErrorText = /失败|错误|不能|不足|无权|没有权限|锁定|禁止|限制|灌水|验证码|违禁|敏感词|为空|超过|少于|请勿重复|未登录|还没有登录|不存在/.test(message);

        const targetUrlObj = redirUrlObj || ((isSuccessText && !hasHistoryBack) ? fallbackLinkUrlObj : null);
        if (targetUrlObj && (isSuccessText || needsModeration || (!hasHistoryBack && !hasErrorText))) {
            return {
                ok: true,
                targetUrl: targetUrlObj.href,
                needsModeration,
                message
            };
        }

        return {
            ok: false,
            targetUrl: '',
            needsModeration: false,
            message: message || '提交未成功，请检查填写内容后重试。'
        };
    }

    function serializeFormParams(form, submitter) {
        const params = new URLSearchParams();
        try {
            if (typeof FormData === 'function') {
                const fd = new FormData(form);
                fd.forEach((val, key) => {
                    if (typeof val === 'string') params.append(key, val);
                });
                if (submitter && submitter.name && !fd.has(submitter.name)) {
                    params.append(submitter.name, submitter.value || '');
                }
                return params;
            }
        } catch (_) { /* fallback for non-native mock forms */ }

        const fields = form.querySelectorAll ? form.querySelectorAll('input,select,textarea') : [];
        for (let i = 0; i < fields.length; i++) {
            const el = fields[i];
            const name = el.name || (el.getAttribute && el.getAttribute('name'));
            if (!name || el.disabled) continue;
            const type = (el.type || (el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
            if ((type === 'radio' || type === 'checkbox') && !el.checked) continue;
            if (type === 'submit' || type === 'button' || type === 'reset' || type === 'file') continue;
            params.append(name, el.value != null ? String(el.value) : (el.getAttribute && el.getAttribute('value')) || '');
        }
        if (submitter && submitter.name) {
            params.append(submitter.name, submitter.value || '');
        }
        return params;
    }

    // ==========================================
    // [module] turbo/cache.js
    // ==========================================
    function makeTextDecoder(charset) {
        try {
            return new TextDecoder(String(charset || 'utf-8').toLowerCase());
        } catch (_) {
            return new TextDecoder('utf-8');
        }
    }

    // 流式读取 HTML：边下载边解码，每到一块就回调 onText(已到达全文)，供渐进上屏使用。
    // 不支持 ReadableStream 时退回一次性 arrayBuffer 解码（与 decodeHtmlBuffer 行为一致）
    async function readHtmlStream(resp, contentType, onText) {
        const body = resp.body;
        if (!body || typeof body.getReader !== 'function' || typeof TextDecoder !== 'function') {
            return decodeHtmlBuffer(await resp.arrayBuffer(), contentType);
        }
        const reader = body.getReader();
        const ctMatch = (contentType || '').match(/charset\s*=\s*([^\s;]+)/i);
        let decoder = ctMatch ? makeTextDecoder(ctMatch[1].replace(/['"]/g, '')) : null;
        const pending = [];
        let pendingLen = 0;
        let text = '';
        // 响应头未声明字符集时，先攒够 1500 字节嗅探 <meta charset>（GBK 站点）
        const flushPending = () => {
            const all = new Uint8Array(pendingLen);
            let off = 0;
            for (let i = 0; i < pending.length; i++) {
                all.set(pending[i], off);
                off += pending[i].length;
            }
            pending.length = 0;
            pendingLen = 0;
            if (!decoder) {
                const head = new TextDecoder('utf-8').decode(all.subarray(0, 1500));
                decoder = makeTextDecoder(/charset\s*=\s*["']?\s*(gbk|gb2312|gb18030)/i.test(head) ? 'gb18030' : 'utf-8');
            }
            return decoder.decode(all, { stream: true });
        };
        for (;;) {
            const { done, value } = await reader.read();
            if (value && value.length) {
                if (decoder) {
                    text += decoder.decode(value, { stream: true });
                } else {
                    pending.push(value);
                    pendingLen += value.length;
                    if (pendingLen >= 1500) text += flushPending();
                }
                if (decoder && onText) onText(text);
            }
            if (done) break;
        }
        if (pendingLen) text += flushPending();
        if (decoder) text += decoder.decode();
        return text;
    }

    function createPageCache(options) {
        const opts = options || {};
        const ttlMs = opts.ttlMs || 30000;
        const maxEntries = opts.maxEntries || 20;
        const requestHeader = opts.requestHeader || 'SP-Dark-Turbo';
        const entries = new Map(); // url -> { html, finalUrl, ts, timing }
        const inflight = new Map(); // url -> Promise

        function set(urlKey, entry) {
            if (entries.has(urlKey)) {
                entries.delete(urlKey);
            } else if (entries.size >= maxEntries) {
                const oldestKey = entries.keys().next().value;
                if (oldestKey) entries.delete(oldestKey);
            }
            entries.set(urlKey, entry);
        }

        // 只认未过期条目，否则 has() 会让过期页跳过预取
        function getFresh(urlKey) {
            const cached = entries.get(urlKey);
            if (!cached) return null;
            if ((Date.now() - cached.ts) >= ttlMs) {
                entries.delete(urlKey);
                return null;
            }
            return cached;
        }

        // 返回的 Promise 上挂 progress：{ text, finalUrl, headersAt, subs }，
        // 下载中每到一块数据就同步更新 text 并通知 subs（点击时接上进行中的预取也能拿到）
        function fetchPageHtml(urlStr, signal, bypassCache, hop = 0) {
            if (!bypassCache) {
                const cached = getFresh(urlStr);
                if (cached) {
                    return Promise.resolve(cached);
                }
                if (inflight.has(urlStr)) {
                    return inflight.get(urlStr);
                }
            }

            // timing：start → headers（服务器响应）→ done（正文下载完），供性能埋点区分服务器与传输耗时
            const timing = { start: perfNow(), headers: 0, done: 0 };
            // bursts：[距响应头 ms, 累计字符]，相隔 ≥50ms 的数据算新一批（性能埋点看服务器在哪里停顿）
            const progress = { text: '', finalUrl: '', headersAt: 0, subs: [], bursts: [], lastChunkAt: 0 };
            const p = fetch(urlStr, {
                method: 'GET',
                credentials: 'same-origin',
                headers: { 'X-Requested-With': requestHeader },
                signal
            }).then(async (resp) => {
                timing.headers = perfNow();
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
                const finalUrlObj = new URL(resp.url || urlStr, window.location.href);
                // fetch() 的 resp.url 会剥离 #hash，若原链接带锚点且最终页无新锚点则保留
                try {
                    const origObj = new URL(urlStr, window.location.href);
                    if (!finalUrlObj.hash && origObj.hash) finalUrlObj.hash = origObj.hash;
                } catch (_) { /* ignore */ }
                if (!isTurboEligibleUrl(finalUrlObj)) throw new Error('Redirected out of scope');
                progress.finalUrl = finalUrlObj.href;
                progress.headersAt = timing.headers;
                const html = await readHtmlStream(resp, ct, (text) => {
                    progress.text = text;
                    const now = perfNow();
                    const b = progress.bursts;
                    if (!b.length || (now - progress.lastChunkAt >= 50 && b.length < 8)) b.push([now - timing.headers, text.length]);
                    else b[b.length - 1][1] = text.length;
                    progress.lastChunkAt = now;
                    const subs = progress.subs.slice();
                    for (let i = 0; i < subs.length; i++) {
                        try { subs[i](); } catch (_) { /* subscriber errors must not break the download */ }
                    }
                });
                progress.text = html;
                timing.done = perfNow();

                // 若 job.php?action-previous 等返回即时 meta refresh / JS 跳转，后台无闪跟随至目标页
                const redir = extractHtmlRedirect(html, finalUrlObj.href);
                if (redir && redir.delaySec <= 1 && hop < 2 && isTurboEligibleUrl(redir.urlObj)) {
                    const nextEntry = await fetchPageHtml(redir.urlObj.href, signal, bypassCache, hop + 1);
                    set(urlStr, nextEntry);
                    return nextEntry;
                }

                const entry = { html, finalUrl: finalUrlObj.href, ts: Date.now(), timing };
                set(urlStr, entry);
                if (entry.finalUrl !== urlStr) set(entry.finalUrl, entry);
                return entry;
            }).finally(() => {
                progress.subs.length = 0;
                if (!signal) inflight.delete(urlStr);
            });

            p.progress = progress;
            if (!signal) inflight.set(urlStr, p);
            return p;
        }

        return {
            get: (url) => getFresh(url),
            has: (url) => Boolean(getFresh(url)),
            isInflight: (url) => inflight.has(url),
            set,
            clear: () => entries.clear(),
            fetchPageHtml
        };
    }

    // ==========================================
    // [module] turbo/runtime.js
    // ==========================================
    const CORE_LIB_SCRIPT_RE = /(?:^|\/)(?:core|pw_ajax|global|jquery|bootstrap|pw_common|upload|color_picker)[^/]*\.js(?:\?|$)/i;
    const PAGE_REPLAY_SCRIPT_RE = /(?:^|\/)(?:wind_c_editor|pw_lwd)[^/]*\.js(?:\?|$)/i;

    // 动态脚本（如首页 widget）文本与页面缓存同为 30s；静态 .js 长期缓存
    const SCRIPT_TTL_MS = 30000;
    const BODY_SCRIPT_SRC_RE = /<script\b[^>]*?\bsrc\s*=\s*["']?([^"'\s>]+)/gi;

    function createPhpwindRuntime() {
        const loadedExternalScripts = new Set();
        const scriptTextCache = new Map(); // absUrl -> { text, ts, isStatic }
        const scriptInflight = new Map();
        let hydrateGen = 0;
        let hydrateActive = false;

        function execMainWorldScript(code, allowEarly) {
            const target = document.body || (allowEarly ? (document.head || document.documentElement) : null);
            if (!code || !target) return;
            try {
                const el = document.createElement('script');
                el.textContent = code;
                target.appendChild(el);
                el.remove();
            } catch (_) { /* ignore non-critical inline script errors */ }
        }

        let compatShimInstalled = false;
        function installEarlyCompatShims() {
            if (compatShimInstalled) return;
            compatShimInstalled = true;
            // 拦截站点旧版 post.js:209 的 window.onunload 赋值并转发至 onpagehide，消除现代 Chrome Permissions-Policy Violation 刷屏
            execMainWorldScript(`(function(){
                try {
                    if (window.__spUnloadShim || !('onpagehide' in window)) return;
                    window.__spUnloadShim = true;
                    var h = null;
                    Object.defineProperty(window, 'onunload', {
                        configurable: true,
                        enumerable: true,
                        get: function() { return h; },
                        set: function(v) {
                            if (h && window.onpagehide === h) window.onpagehide = null;
                            h = typeof v === 'function' ? v : null;
                            if (h) window.onpagehide = h;
                        }
                    });
                } catch (_) {}
            })();`, true);
        }

        function loadExternalScriptOnce(absUrl) {
            return new Promise((resolve) => {
                let settled = false;
                const done = () => { if (!settled) { settled = true; resolve(); } };
                const el = document.createElement('script');
                el.src = absUrl;
                el.async = false;
                el.addEventListener('load', done, { once: true });
                el.addEventListener('error', done, { once: true });
                setTimeout(done, 3000);
                (document.head || document.documentElement).appendChild(el);
            });
        }

        function fetchSameOriginScriptText(absUrl) {
            const cached = scriptTextCache.get(absUrl);
            if (cached && (cached.isStatic || Date.now() - cached.ts < SCRIPT_TTL_MS)) {
                return Promise.resolve(cached.text);
            }
            if (scriptInflight.has(absUrl)) return scriptInflight.get(absUrl);
            const isStatic = /\.js(?:\?|$)/i.test(absUrl);
            const p = fetch(absUrl, { method: 'GET', credentials: 'same-origin' }).then(async (resp) => {
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                const text = decodeHtmlBuffer(await resp.arrayBuffer(), ct);
                if (text) {
                    if (scriptTextCache.has(absUrl)) scriptTextCache.delete(absUrl);
                    else if (scriptTextCache.size >= 40) scriptTextCache.delete(scriptTextCache.keys().next().value);
                    scriptTextCache.set(absUrl, { text, ts: Date.now(), isStatic });
                }
                return text;
            }).finally(() => scriptInflight.delete(absUrl));
            scriptInflight.set(absUrl, p);
            return p;
        }

        // 预取到页面 HTML 后立即并发拉取其 body 内需重放的同源脚本，点击时多半已就绪。
        // fromIndex：流式预热时从上次扫描处继续；返回已扫描到的位置（尚未见到 <body 时为 0）
        function warmPageScripts(html, baseUrl, fromIndex) {
            const bodyAt = html ? html.search(/<body\b/i) : -1;
            if (bodyAt < 0) return 0;
            const re = new RegExp(BODY_SCRIPT_SRC_RE.source, 'gi');
            re.lastIndex = Math.max(bodyAt, fromIndex || 0);
            let m;
            while ((m = re.exec(html))) {
                let abs = '';
                try { abs = new URL(m[1].replace(/&amp;/gi, '&'), baseUrl).href; } catch (_) { continue; }
                if (!abs.startsWith(window.location.origin)) continue;
                if (CORE_LIB_SCRIPT_RE.test(abs) && !PAGE_REPLAY_SCRIPT_RE.test(abs)) continue;
                fetchSameOriginScriptText(abs).catch(() => {});
            }
            return html.length;
        }

        function recordInitialResources(isOwnedStyle) {
            const scripts = document.querySelectorAll('script');
            for (let i = 0; i < scripts.length; i++) {
                if (scripts[i].src) loadedExternalScripts.add(scripts[i].src);
            }
            const styles = document.querySelectorAll('style');
            for (let i = 0; i < styles.length; i++) {
                const owned = (typeof isOwnedStyle === 'function' && isOwnedStyle(styles[i])) ||
                    styles[i].getAttribute('data-sp-ui-style') === '1' ||
                    isRinspStyleNode(styles[i]);
                if (!owned) {
                    styles[i].setAttribute('data-sp-site-style', '1');
                }
            }
            if (!document.head) return;
            const links = document.head.querySelectorAll('link[rel="stylesheet"]');
            for (let i = 0; i < links.length; i++) {
                links[i].setAttribute('data-sp-site-link', '1');
            }
        }

        // 返回 Promise<boolean>：站点样式是否变化
        function syncHeadStylesheets(nextDoc, baseUrl) {
            if (!document.head) return Promise.resolve(true);

            // 同时收集 nextDoc 中 <head> 与 <body> 内的所有 <style>（如 profile.php/message.php 的内嵌样式）
            // 在替换 <body> 之前统一挂载到 <head>，确保 UI 主题可先重编样式表再上屏
            const nextStyles = Array.from(nextDoc.querySelectorAll('style'));
            const nextTexts = [];
            for (let i = 0; i < nextStyles.length; i++) {
                nextTexts.push(nextStyles[i].textContent || '');
                if (nextDoc.body && nextStyles[i].parentNode && nextStyles[i].parentNode !== nextDoc.head) {
                    nextStyles[i].remove();
                }
            }

            // 保留 <head> 中文本相同的最长公共前缀，只替换差异尾部
            const oldSiteStyles = Array.from(document.querySelectorAll('style[data-sp-site-style="1"]'));
            let keep = 0;
            while (
                keep < oldSiteStyles.length &&
                keep < nextTexts.length &&
                oldSiteStyles[keep].parentNode === document.head &&
                oldSiteStyles[keep].textContent === nextTexts[keep]
            ) {
                keep++;
            }
            let changed = keep !== oldSiteStyles.length || keep !== nextTexts.length;
            for (let i = keep; i < oldSiteStyles.length; i++) oldSiteStyles[i].remove();
            for (let i = keep; i < nextTexts.length; i++) {
                const st = document.createElement('style');
                st.type = 'text/css';
                st.setAttribute('data-sp-site-style', '1');
                st.textContent = nextTexts[i];
                document.head.appendChild(st);
            }

            const curLinks = Array.from(document.head.querySelectorAll('link[data-sp-site-link="1"]'));
            const curMap = new Map();
            for (let i = 0; i < curLinks.length; i++) {
                const href = curLinks[i].getAttribute('href');
                if (href) {
                    try { curMap.set(new URL(href, window.location.href).href, curLinks[i]); } catch (_) { /* ignore */ }
                }
            }
            const nextLinks = nextDoc.head ? Array.from(nextDoc.head.querySelectorAll('link[rel="stylesheet"]')) : [];
            const keepHrefs = new Set();
            const pendingLoads = [];
            for (let i = 0; i < nextLinks.length; i++) {
                const rawHref = nextLinks[i].getAttribute('href');
                if (!rawHref) continue;
                let absHref = '';
                try { absHref = new URL(rawHref, baseUrl).href; } catch (_) { continue; }
                keepHrefs.add(absHref);
                if (curMap.has(absHref)) continue;
                changed = true;
                const linkEl = document.createElement('link');
                linkEl.rel = 'stylesheet';
                linkEl.href = absHref;
                linkEl.setAttribute('data-sp-site-link', '1');
                pendingLoads.push(new Promise((resolve) => {
                    let done = false;
                    const finish = () => { if (!done) { done = true; resolve(); } };
                    linkEl.addEventListener('load', finish, { once: true });
                    linkEl.addEventListener('error', finish, { once: true });
                    setTimeout(finish, 600);
                }));
                document.head.appendChild(linkEl);
            }
            curMap.forEach((el, href) => {
                if (!keepHrefs.has(href)) {
                    el.remove();
                    changed = true;
                }
            });

            return pendingLoads.length ? Promise.all(pendingLoads).then(() => changed) : Promise.resolve(changed);
        }

        function resetRuntimeState() {
            execMainWorldScript(`(function(){
                try {
                    if (window.read) {
                        if (window.read.t) { clearTimeout(window.read.t); window.read.t = 0; }
                        window.read.obj = null;
                        window.read.pid = null;
                        if (window.read.menu) {
                            window.read.menu.innerHTML = '';
                            window.read.menu.className = 'menu';
                            window.read.menu.onmouseover = null;
                            window.read.menu.onmouseout = null;
                            window.read.menu.style.display = 'none';
                            window.read.menu.style.visibility = 'hidden';
                            if (document.body) {
                                var first = document.body.firstChild || (document.body.childNodes && document.body.childNodes[0]) || null;
                                if (first !== window.read.menu) document.body.insertBefore(window.read.menu, first);
                            }
                        } else if (typeof window.read.init === 'function') {
                            window.read.init();
                        }
                    }
                } catch (_) {}
                try {
                    if (window.ajax) {
                        if (window.ajax.t) { clearTimeout(window.ajax.t); window.ajax.t = null; }
                        if (window.ajax.time) { clearTimeout(window.ajax.time); window.ajax.time = null; }
                        window.ajax.request = null;
                        window.ajax.recall = null;
                        window.ajax.last = 0;
                    }
                } catch (_) {}
                try {
                    if (window.bbsNoticeO) { clearTimeout(window.bbsNoticeO); window.bbsNoticeO = 0; }
                    if (typeof window.openmenu !== 'undefined') window.openmenu = {};
                    if (window.newAtt && typeof window.newAtt.aid === 'number') window.newAtt.aid = 0;
                    if (typeof window.color_picker_div !== 'undefined') window.color_picker_div = false;
                    if (typeof window.WYSIWYD !== 'undefined') window.WYSIWYD = undefined;
                    if (typeof window.editor !== 'undefined') window.editor = undefined;
                    if (typeof cnt === 'number') cnt = 0;
                    if (typeof window.cnt === 'number') window.cnt = 0;
                    document.onmousemove = '';
                    document.onmouseup = '';
                    document.onclick = '';
                    document.onkeydown = null;
                } catch (_) {}
            })();`);
        }

        function installMainWorldHydrationHooks() {
            execMainWorldScript(`(function(){
                window.__spReadyQ = [];
                window.__spPrevOnload = window.onload;
                window.onload = null;
                if (!window.__spOrigDocAdd) {
                    window.__spOrigDocAdd = document.addEventListener;
                    document.addEventListener = function(t, fn) {
                        if (t === 'DOMContentLoaded' && typeof fn === 'function') { window.__spReadyQ.push(fn); return; }
                        return window.__spOrigDocAdd.apply(this, arguments);
                    };
                }
                if (!window.__spOrigWinAdd) {
                    window.__spOrigWinAdd = window.addEventListener;
                    window.addEventListener = function(t, fn) {
                        if ((t === 'load' || t === 'DOMContentLoaded') && typeof fn === 'function') { window.__spReadyQ.push(fn); return; }
                        return window.__spOrigWinAdd.apply(this, arguments);
                    };
                }
                window.__spWriteBegin = function() {
                    window.__spOrigWrite = document.write;
                    window.__spOrigWriteln = document.writeln;
                    window.__spWriteBuf = '';
                    document.write = function() {
                        for (var i = 0; i < arguments.length; i++) window.__spWriteBuf += String(arguments[i]);
                    };
                    document.writeln = function() {
                        for (var i = 0; i < arguments.length; i++) window.__spWriteBuf += String(arguments[i]);
                        window.__spWriteBuf += '\\n';
                    };
                };
                window.__spWriteEnd = function(slotIdx) {
                    if (window.__spOrigWrite) { document.write = window.__spOrigWrite; window.__spOrigWrite = null; }
                    if (window.__spOrigWriteln) { document.writeln = window.__spOrigWriteln; window.__spOrigWriteln = null; }
                    var buf = window.__spWriteBuf || '';
                    window.__spWriteBuf = '';
                    if (slotIdx >= 0) {
                        var slot = document.querySelector('span[data-sp-script-slot="' + slotIdx + '"]');
                        if (slot) {
                            if (buf && slot.parentNode) {
                                try {
                                    if (/<script\\b/i.test(buf) && document.createRange) {
                                        var range = document.createRange();
                                        range.selectNode(slot);
                                        var frag = range.createContextualFragment(buf);
                                        var sc = frag.querySelectorAll('script[src]');
                                        for (var k = 0; k < sc.length; k++) {
                                            try {
                                                var u = new URL(sc[k].getAttribute('src'), location.href);
                                                if (u.origin !== location.origin) sc[k].remove();
                                            } catch (_) { sc[k].remove(); }
                                        }
                                        slot.parentNode.insertBefore(frag, slot);
                                    } else if (slot.insertAdjacentHTML) {
                                        slot.insertAdjacentHTML('beforebegin', buf);
                                    }
                                } catch (_) {}
                            }
                            slot.remove();
                        }
                    }
                };
            })();`);
        }

        // runQueue=false：仅还原 addEventListener 并丢弃队列（作废旧页重放时）
        function flushMainWorldHydrationHooks(runQueue) {
            execMainWorldScript(`(function(){
                if (window.__spOrigDocAdd) { document.addEventListener = window.__spOrigDocAdd; window.__spOrigDocAdd = null; }
                if (window.__spOrigWinAdd) { window.addEventListener = window.__spOrigWinAdd; window.__spOrigWinAdd = null; }
                var q = window.__spReadyQ || [];
                window.__spReadyQ = [];${runQueue ? '' : '\n            return;'}
                if (typeof window.onload === 'function' && window.onload !== window.__spPrevOnload) q.push(window.onload);
                for (var i = 0; i < q.length; i++) {
                    try { q[i].call(window); } catch (_) {}
                }
                try {
                    if (window.read && window.read.menu && document.body) {
                        var first = document.body.firstChild || (document.body.childNodes && document.body.childNodes[0]) || null;
                        if (first !== window.read.menu) document.body.insertBefore(window.read.menu, first);
                    }
                } catch (_) {}
            })();`);
        }

        function runInlineCodeInSlot(rawCode, slotIdx) {
            let code = (rawCode || '').trim();
            if (!code) return;
            // 跳过 Cloudflare 首屏一次性 beacon，避免每次切页重复插入隐藏 iframe
            if (code.includes('__CF$cv$params') || code.includes('/cdn-cgi/challenge-platform/')) return;
            // jQuery 已在首屏加载并释放 $，二次切页直接重跑 $.noConflict() 会报 undefined.noConflict
            const noConflictMatch = code.match(/^(?:window\.)?\$\.noConflict\s*\(([^)]*)\)\s*;?$/);
            if (noConflictMatch) {
                code = `if(typeof window.$==='function'&&typeof window.$.noConflict==='function'){window.$.noConflict(${noConflictMatch[1]});}`;
            }
            // 站点旧版 post.js 注册 window.onunload 在现代 Chrome 会触发 Permissions-Policy Violation，平滑转为 onpagehide
            if (code.includes('window.onunload')) {
                code = code.replace(/\bwindow\.onunload\s*=/g, 'window.onpagehide =');
            }
            const hasBlockScoped = /\b(const|let)\s+[a-zA-Z_$]/.test(code);
            const runnable = hasBlockScoped ? `(function(){\n${code}\n})();` : code;
            const useWriteShim = slotIdx >= 0;
            if (useWriteShim) execMainWorldScript('window.__spWriteBegin && window.__spWriteBegin();');
            execMainWorldScript(runnable);
            if (useWriteShim) execMainWorldScript(`window.__spWriteEnd && window.__spWriteEnd(${slotIdx});`);
        }

        function extractScriptsWithSlots(nextDoc) {
            const rawNextScripts = Array.from(nextDoc.querySelectorAll('script'));
            const nextScripts = [];
            for (let i = 0; i < rawNextScripts.length; i++) {
                const s = rawNextScripts[i];
                const inBody = Boolean(nextDoc.body && (typeof nextDoc.body.contains === 'function' ? nextDoc.body.contains(s) : s.parentNode !== nextDoc.head));
                nextScripts.push({
                    idx: i,
                    inBody,
                    src: s.getAttribute('src') || '',
                    code: s.textContent || ''
                });
                if (inBody && s.parentNode && typeof s.parentNode.insertBefore === 'function') {
                    const slot = (typeof nextDoc.createElement === 'function' ? nextDoc : document).createElement('span');
                    slot.setAttribute('data-sp-script-slot', String(i));
                    slot.setAttribute('style', 'display:none');
                    s.parentNode.insertBefore(slot, s);
                }
                s.remove();
            }
            return nextScripts;
        }

        // 新页 DOM 上屏前调用：作废仍在等待网络的旧页重放，防止其脚本跑进新页、清掉新页槽位
        function cancelHydration() {
            hydrateGen++;
            if (hydrateActive) {
                hydrateActive = false;
                flushMainWorldHydrationHooks(false);
            }
        }

        // stats 仅性能埋点时传入
        async function hydratePageScripts(scriptItems, baseUrl, stats) {
            if (!scriptItems || !scriptItems.length) return;
            const gen = ++hydrateGen;
            const st = stats || null;
            const timedWait = async (promise, label) => {
                if (!st) return promise;
                const t = perfNow();
                const result = await promise;
                const ms = perfNow() - t;
                st.waitMs += ms;
                if (ms > st.slowMs) { st.slowMs = ms; st.slowSrc = label; }
                return result;
            };
            hydrateActive = true;
            installMainWorldHydrationHooks();

            // 并发预拉取 body 内同源内容脚本（及 post.php 编辑器等需按页重跑的脚本），执行仍严格保持原文档顺序
            const bodyScriptPromises = new Map();
            for (let i = 0; i < scriptItems.length; i++) {
                const item = scriptItems[i];
                if (!item.src) continue;
                let abs = '';
                try { abs = new URL(item.src, baseUrl).href; } catch (_) { continue; }
                if (!abs.startsWith(window.location.origin)) continue;
                const mustReplay = PAGE_REPLAY_SCRIPT_RE.test(abs);
                if (!mustReplay && (!item.inBody || CORE_LIB_SCRIPT_RE.test(abs))) continue;
                bodyScriptPromises.set(i, fetchSameOriginScriptText(abs).then(
                    (text) => ({ ok: true, text }),
                    () => ({ ok: false, text: '' })
                ));
            }

            try {
                for (let i = 0; i < scriptItems.length; i++) {
                    const item = scriptItems[i];
                    if (item.src) {
                        let abs = '';
                        try { abs = new URL(item.src, baseUrl).href; } catch (_) { continue; }
                        if (!abs.startsWith(window.location.origin)) continue;

                        if (!bodyScriptPromises.has(i)) {
                            if (loadedExternalScripts.has(abs)) continue;
                            loadedExternalScripts.add(abs);
                            await timedWait(loadExternalScriptOnce(abs), abs);
                            if (gen !== hydrateGen) return;
                            if (st) st.loaded++;
                        } else {
                            const prefetched = await timedWait(bodyScriptPromises.get(i), abs);
                            if (gen !== hydrateGen) return;
                            if (prefetched.ok) {
                                runInlineCodeInSlot(prefetched.text, item.inBody ? item.idx : -1);
                                if (st) st.replayed++;
                            } else if (!loadedExternalScripts.has(abs)) {
                                loadedExternalScripts.add(abs);
                                await timedWait(loadExternalScriptOnce(abs), abs);
                                if (gen !== hydrateGen) return;
                                if (st) st.loaded++;
                            }
                        }
                    } else if (item.code) {
                        runInlineCodeInSlot(item.code, item.inBody ? item.idx : -1);
                        if (st) st.inline++;
                    }
                }
            } finally {
                if (gen === hydrateGen) {
                    hydrateActive = false;
                    flushMainWorldHydrationHooks(true);
                    const leftoverSlots = document.querySelectorAll('span[data-sp-script-slot]');
                    for (let i = 0; i < leftoverSlots.length; i++) leftoverSlots[i].remove();
                }
            }
        }

        function resetPostSubmitGuard() {
            execMainWorldScript(`(function(){
                try {
                    if (typeof cnt === 'number') cnt = 0;
                    if (typeof window.cnt === 'number') window.cnt = 0;
                } catch (_) {}
            })();`);
        }

        return {
            installEarlyCompatShims,
            recordInitialResources,
            syncHeadStylesheets,
            resetRuntimeState,
            resetPostSubmitGuard,
            extractScriptsWithSlots,
            cancelHydration,
            hydratePageScripts,
            warmPageScripts
        };
    }

    // ==========================================
    // [module] turbo/engine.js
    // ==========================================
    /**
     * 独立无闪响应式 Turbo 引擎（与具体 UI 主题/样式完全解耦）
     * 任意第三方 UI 方案均可通过 turbo.use(plugin) 接入以下生命周期钩子：
     *   - isOwnedStyle(styleEl)      : 声明 UI 自有 <style>，避免切页时被当作站点样式清理
     *   - getPersistentNodes()       : 返回跨切页保活的 DOM 节点数组（如悬浮球/进度条/侧栏）
     *   - onProgress(pct)            : 接收 0~100 加载进度
     *   - onBeforeSwap(ctx)          : 即将替换页面前（卸载旧页组件/关闭浮层）
     *   - onRouteChange(ctx)         : 路由已切换、<body> 尚未替换前（0ms 更新 html 根属性防闪烁）
     *   - onHeadStylesSynced(ctx)    : <head> 站点样式同步完毕后（可重编自动主题样式表）
     *   - onTransformIncoming(ctx)   : 新页 DOM 仍在内存中、尚未上屏前（零回流预处理）
     *   - customSwap(ctx)            : 可选逃生舱，返回 true 可按路由接管整页渲染（用于彻底重构组件树）
     *   - onAfterSwap(ctx)           : 新页 DOM 上屏且 PHPWind 运行时复位后（挂载交互组件）
     *   - onAfterHydrate(ctx)        : 站点内联/缓存脚本与 onload 执行完毕后（后处理动态注入内容）
     */
    function createTurboEngine(options) {
        const opts = options || {};
        const isEnabled = typeof opts.isEnabled === 'function' ? opts.isEnabled : () => true;
        const isMpaCompat = typeof opts.isMpaCompat === 'function' ? opts.isMpaCompat : () => isRinspPresent();
        const cache = createPageCache(opts.cache);
        const runtime = createPhpwindRuntime();
        const plugins = Array.isArray(opts.plugins) ? opts.plugins.slice() : [];

        let route = parseRoute(getCurrentUrl());
        let activeNavController = null;
        let metaRefreshTimer = null;
        let hoverTimer = null;
        let hoverHref = '';
        let hoverPrefetchInflight = 0;
        let started = false;
        const specPrefetchedUrls = [];
        let specRuleEl = null;

        // MPA 兼容模式（检测到凛+等依赖整页刷新的同站脚本时）：
        // 用浏览器原生 Speculation Rules prefetch（仅拉 HTML 到导航缓存、不提前执行 JS 避免误标已浏览/已读）
        // 或回落到 <link rel="prefetch">，保留悬停提速且 100% 不干扰凛+按页初始化
        function speculatePrefetch(urlStr) {
            if (!urlStr || urlStr === route.url) return;
            let urlObj = null;
            try { urlObj = new URL(urlStr, window.location.href); } catch (_) { return; }
            if (!isHoverPrefetchSafeUrl(urlObj)) return;
            const cleanHref = urlObj.href.split('#')[0];
            if (!cleanHref || specPrefetchedUrls.indexOf(cleanHref) !== -1) return;
            specPrefetchedUrls.push(cleanHref);
            if (specPrefetchedUrls.length > 6) specPrefetchedUrls.shift();

            const supportsSpec = typeof HTMLScriptElement === 'function' &&
                typeof HTMLScriptElement.supports === 'function' &&
                HTMLScriptElement.supports('speculationrules');
            const target = document.head || document.documentElement;
            if (!target) return;
            if (supportsSpec) {
                if (specRuleEl && specRuleEl.parentNode) specRuleEl.remove();
                const el = document.createElement('script');
                el.type = 'speculationrules';
                el.setAttribute('data-sp-speculation', '1');
                el.textContent = JSON.stringify({
                    prefetch: [{ source: 'list', urls: specPrefetchedUrls.slice(), eagerness: 'immediate' }]
                });
                target.appendChild(el);
                specRuleEl = el;
                return;
            }
            const existingLinks = target.querySelectorAll ? target.querySelectorAll('link[data-sp-prefetch="1"]') : [];
            if (existingLinks.length >= 6 && existingLinks[0] && existingLinks[0].parentNode) {
                existingLinks[0].remove();
            }
            const link = document.createElement('link');
            link.rel = 'prefetch';
            link.as = 'document';
            link.href = cleanHref;
            link.setAttribute('data-sp-prefetch', '1');
            target.appendChild(link);
        }

        function isOwnedStyle(styleEl) {
            if (!styleEl) return false;
            if (styleEl.getAttribute && styleEl.getAttribute('data-sp-ui-style') === '1') return true;
            for (let i = 0; i < plugins.length; i++) {
                const fn = plugins[i].isOwnedStyle;
                if (typeof fn === 'function' && fn(styleEl)) return true;
            }
            return false;
        }

        function emitHook(name, payload) {
            for (let i = 0; i < plugins.length; i++) {
                const fn = plugins[i][name];
                if (typeof fn === 'function') fn(payload);
            }
        }

        function emitNotice(payload) {
            let handled = false;
            for (let i = 0; i < plugins.length; i++) {
                const fn = plugins[i].onNotice;
                if (typeof fn === 'function' && fn(payload) === true) handled = true;
            }
            if (!handled && payload && payload.message && typeof window.alert === 'function') {
                try { window.alert(payload.message); } catch (_) { /* ignore */ }
            }
            return handled;
        }

        function collectPersistentNodes() {
            const out = [];
            for (let i = 0; i < plugins.length; i++) {
                const fn = plugins[i].getPersistentNodes;
                if (typeof fn !== 'function') continue;
                const list = fn();
                if (!Array.isArray(list)) continue;
                for (let j = 0; j < list.length; j++) {
                    const node = list[j];
                    if (node && out.indexOf(node) === -1) out.push(node);
                }
            }
            return out;
        }

        // isPreview：渐进上屏的预览（仅用已到达的部分 HTML 上屏 + 挂载组件，不重放脚本），返回是否已上屏
        async function swapDocumentFromHtml(html, finalUrl, pushHistory, restoreScrollY, perfTrace, isPreview) {
            const outer = perfTrace || NOOP_PERF_TRACE;
            const trace = isPreview ? Object.assign({}, NOOP_PERF_TRACE, { markPaint: () => outer.markPaint() }) : outer;
            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            // 先于任何 DOM 改动读取：scrollY 会强制同步布局
            const prevScrollY = window.scrollY || 0;

            const parser = new DOMParser();
            const nextDoc = parser.parseFromString(html, 'text/html');
            const pendingRedir = extractHtmlRedirect(html, finalUrl);
            trace.lap('parse');
            if (
                !nextDoc ||
                !nextDoc.body ||
                (!nextDoc.getElementById('wrapA') && !nextDoc.getElementById('main')) ||
                (pendingRedir && !isTurboEligibleUrl(pendingRedir.urlObj))
            ) {
                if (isPreview) return false;
                trace.note('fallback', 'no-forum-shell');
                trace.end();
                window.location.href = finalUrl;
                return false;
            }
            if (isPreview && pendingRedir) return false;

            const prevRoute = route;
            const nextRoute = parseRoute(finalUrl);
            const ctx = {
                prevRoute,
                route: nextRoute,
                nextDoc,
                body: nextDoc.body,
                html,
                finalUrl,
                pushHistory,
                restoreScrollY,
                stylesChanged: true,
                isPreview: Boolean(isPreview),
                document
            };

            emitHook('onBeforeSwap', ctx);
            const nextScripts = runtime.extractScriptsWithSlots(nextDoc);

            // 1. 替换 body 前同步更新路由状态与根属性（0ms 无跳动）
            route = nextRoute;
            emitHook('onRouteChange', ctx);
            trace.lap('prepare');

            // 2. 同步 <head> + <body> 内嵌站点样式，并通知 UI 层编译/适配
            ctx.stylesChanged = (await runtime.syncHeadStylesheets(nextDoc, finalUrl)) !== false;
            emitHook('onHeadStylesSynced', ctx);
            trace.lap(ctx.stylesChanged ? 'styles' : 'styles(same)');

            // 3. 在内存中预处理新 DOM，上屏即最终态（零回流跳动）
            emitHook('onTransformIncoming', ctx);
            trace.lap('transform');

            // 4. 更新标题与历史栈
            if (nextDoc.title) document.title = nextDoc.title;
            if (pushHistory) {
                try {
                    window.history.replaceState({ spTurbo: true, scrollY: prevScrollY }, '', window.location.href);
                    window.history.pushState({ spTurbo: true, scrollY: 0 }, '', finalUrl);
                } catch (_) { /* ignore */ }
            }

            // 5. 默认 DOM 原子替换（或交由自定义 UI 的 customSwap 逃生舱按路由接管）
            // 新内容上屏即结束进度条；脚本重放（如首页 widget）在后台继续，不再拖住进度条
            let progressDone = false;
            const finishProgress = () => {
                if (progressDone) return;
                progressDone = true;
                emitHook('onProgress', 100);
            };
            runtime.cancelHydration();
            const defaultSwap = async () => {
                if (document.body) {
                    document.body.id = nextDoc.body.id || '';
                    document.body.className = nextDoc.body.className || '';
                    if (document.body.getAttribute('style')) document.body.removeAttribute('style');
                }
                const frag = document.createDocumentFragment();
                const incoming = Array.from(nextDoc.body.childNodes);
                for (let i = 0; i < incoming.length; i++) {
                    const node = incoming[i];
                    if (node.nodeType === 1 && node.tagName === 'SCRIPT') continue;
                    frag.appendChild(document.adoptNode(node));
                }
                const extras = collectPersistentNodes();
                if (typeof document.body.replaceChildren === 'function') {
                    document.body.replaceChildren(frag, ...extras);
                } else {
                    document.body.innerHTML = '';
                    document.body.appendChild(frag);
                    for (let i = 0; i < extras.length; i++) document.body.appendChild(extras[i]);
                }
                trace.markPaint();

                // 6. 重置 PHPWind 运行时容器并执行上屏后挂载与脚本重放
                runtime.resetRuntimeState();
                const liveCtx = Object.assign({}, ctx, { body: document.body });
                emitHook('onAfterSwap', liveCtx);
                if (isPreview) {
                    emitHook('onProgress', 90);
                    return;
                }
                finishProgress();
                trace.lap('swap');
                const hs = trace.enabled ? { inline: 0, replayed: 0, loaded: 0, waitMs: 0, slowMs: 0, slowSrc: '' } : null;
                await runtime.hydratePageScripts(nextScripts, finalUrl, hs);
                trace.lap('hydrate');
                if (hs) {
                    trace.note('scripts', `${hs.inline}inline/${hs.replayed}replay/${hs.loaded}load`);
                    trace.note('scriptWait', `${Math.round(hs.waitMs)}ms`);
                    if (hs.slowMs >= 30) trace.note('slowest', `${shortUrl(hs.slowSrc)}(${Math.round(hs.slowMs)}ms)`);
                }
                emitHook('onAfterHydrate', liveCtx);
                trace.lap('afterHydrate');
            };

            let handledByCustomSwap = false;
            for (let i = 0; i < plugins.length; i++) {
                const fn = plugins[i].customSwap;
                if (typeof fn === 'function') {
                    const handled = await fn(Object.assign({ defaultSwap, nextScripts }, ctx));
                    if (handled === true) {
                        handledByCustomSwap = true;
                        break;
                    }
                }
            }
            if (!handledByCustomSwap) {
                await defaultSwap();
            }
            if (!isPreview) finishProgress();

            // 延时跳转站内提示页同样走无闪跟随
            if (!isPreview && pendingRedir && isTurboEligibleUrl(pendingRedir.urlObj)) {
                const waitMs = Math.max(800, pendingRedir.delaySec * 1000);
                metaRefreshTimer = setTimeout(() => {
                    metaRefreshTimer = null;
                    navigate(pendingRedir.urlObj.href, { pushHistory: false, restoreScrollY: null });
                }, waitMs);
            }

            // 7. 恢复滚动位置或锚点定位
            if (typeof restoreScrollY === 'number') {
                window.scrollTo(0, restoreScrollY);
            } else {
                let hashTarget = null;
                try {
                    const u = new URL(finalUrl);
                    if (u.hash && u.hash.length > 1) {
                        const id = decodeURIComponent(u.hash.slice(1));
                        hashTarget = document.getElementById(id) || document.querySelector(`a[name="${id}"]`);
                    }
                } catch (_) { /* ignore */ }
                if (hashTarget && hashTarget.scrollIntoView) hashTarget.scrollIntoView();
                else window.scrollTo(0, 0);
            }
            trace.lap('scroll');
            trace.end();
            return true;
        }

        function shortUrl(urlStr) {
            try {
                const u = new URL(urlStr, window.location.href);
                return (u.pathname + u.search).slice(0, 80);
            } catch (_) {
                return String(urlStr).slice(0, 80);
            }
        }

        // 渐进上屏：下载未完成时用已到达的部分 HTML 先上屏一次，下载完成后再做最终替换
        function createPreviewer(progress, nav) {
            if (!progress || !progress.subs || !isProgressiveEnabled()) return null;
            const result = { shown: false, scrollY: 0, atMs: 0, kb: 0, skip: '' };
            let routeOk = false;
            let mainAt = -1;
            let readyAt = 0;
            let timer = null;
            let stopped = false;
            let running = null;
            const check = () => {
                if (stopped || activeNavController !== nav.controller) return;
                if (!progress.headersAt || !progress.finalUrl) return;
                const text = progress.text;
                if (!routeOk) {
                    if (PREVIEW_ROUTES.indexOf(parseRoute(progress.finalUrl).name) === -1) {
                        stopped = true;
                        return;
                    }
                    routeOk = true;
                }
                if (/<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(text.slice(0, 4096))) {
                    stopped = true;
                    result.skip = 'refresh';
                    return;
                }
                if (mainAt < 0) mainAt = text.search(PREVIEW_MAIN_RE);
                if (mainAt < 0 || text.length - mainAt < PREVIEW_MIN_MAIN_CHARS) return;
                const now = perfNow();
                if (!readyAt) readyAt = now;
                const wait = Math.max(progress.headersAt + PREVIEW_DELAY_MS, readyAt + PREVIEW_GRACE_MS) - now;
                if (wait > 0) {
                    if (!timer) timer = setTimeout(() => { timer = null; check(); }, wait);
                    return;
                }
                stopped = true;
                // 截到最后一个完整标签，避免半截属性/标签进入解析
                const partial = text.slice(0, text.lastIndexOf('>') + 1);
                running = swapDocumentFromHtml(partial, progress.finalUrl, nav.pushHistory, nav.restoreScrollY, nav.trace, true)
                    .then((ok) => {
                        if (!ok) {
                            result.skip = 'rejected';
                            return;
                        }
                        result.shown = true;
                        result.scrollY = window.scrollY || 0;
                        result.atMs = Math.round(perfNow() - nav.clickAt);
                        result.kb = Math.round(partial.length / 1024);
                    }, () => {});
            };
            const stop = () => {
                stopped = true;
                clearTimeout(timer);
                const i = progress.subs.indexOf(check);
                if (i !== -1) progress.subs.splice(i, 1);
            };
            progress.subs.push(check);
            check();
            return {
                stop,
                async settle() {
                    stop();
                    if (running) await running;
                    // 未预览原因：nomain=没有 #main；short=#main 后内容不足；ready@X=到 X ms（距响应头）才够，随即下完
                    if (!result.shown && routeOk && !result.skip) {
                        result.skip = mainAt < 0 ? 'nomain' : (readyAt ? `ready@${Math.round(readyAt - progress.headersAt)}ms` : 'short');
                    }
                    return result;
                }
            };
        }

        // 边下载边预热 body 内同源脚本（如首页 widget），不必等整页下完才开始请求
        function warmScriptsWhileStreaming(progress) {
            if (!progress || !progress.subs || progress.warming) return;
            progress.warming = true;
            let scanned = 0;
            progress.subs.push(() => {
                const end = progress.text.lastIndexOf('>') + 1;
                if (end > scanned && progress.finalUrl) {
                    scanned = runtime.warmPageScripts(progress.text.slice(0, end), progress.finalUrl, scanned);
                }
            });
        }

        async function navigate(urlStr, navOpts) {
            const o = navOpts || {};
            const pushHistory = o.pushHistory !== false;
            const restoreScrollY = typeof o.restoreScrollY === 'number' ? o.restoreScrollY : null;
            const trace = createPerfTrace(`nav ${shortUrl(urlStr)}`);

            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            if (activeNavController) {
                try { activeNavController.abort(); } catch (_) { /* ignore */ }
            }
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            activeNavController = controller;
            emitHook('onProgress', 35);

            let previewer = null;
            try {
                const bypassCache = Boolean(o.bypassCache || (pushHistory && urlStr === route.url));
                const clickAt = perfNow();
                if (trace.enabled) {
                    trace.note('cache', bypassCache ? 'bypass' : (cache.has(urlStr) ? 'hit' : (cache.isInflight(urlStr) ? 'inflight' : 'miss')));
                }
                const pending = cache.fetchPageHtml(urlStr, controller ? controller.signal : undefined, bypassCache);
                warmScriptsWhileStreaming(pending.progress);
                previewer = createPreviewer(pending.progress, { controller, pushHistory, restoreScrollY, trace, clickAt });
                const entry = await pending;
                trace.lap('fetch');
                const tm = entry.timing;
                // 命中缓存时 timing 属于早先那次下载，不再输出以免误读
                if (trace.enabled && tm && tm.done && tm.done >= clickAt) {
                    // server=请求发出到响应头（服务器处理）；download=正文传输；headStart=预取比点击提前多少
                    trace.note('server', `${Math.round(tm.headers - tm.start)}ms`);
                    trace.note('download', `${Math.round(tm.done - tm.headers)}ms/${Math.round(entry.html.length / 1024)}KB`);
                    if (tm.start < clickAt) trace.note('headStart', `${Math.round(clickAt - tm.start)}ms`);
                    const bursts = pending.progress && pending.progress.bursts;
                    if (bursts && bursts.length) {
                        trace.note('stream', bursts.map((b) => `${Math.max(0, Math.round(b[0]))}:${Math.round(b[1] / 1024)}K`).join(','));
                    }
                }
                const pv = previewer ? await previewer.settle() : null;
                if (activeNavController !== controller) {
                    trace.note('aborted', 'superseded');
                    trace.end();
                    return;
                }
                if (pv && pv.shown) {
                    // 预览已推入历史；预览期间用户滚动过则保留其位置，否则沿用 restoreScrollY / 锚点 / 顶部
                    trace.note('preview', `${pv.atMs}ms/${pv.kb}KB`);
                    const curY = window.scrollY || 0;
                    await swapDocumentFromHtml(entry.html, entry.finalUrl, false, curY !== pv.scrollY ? curY : restoreScrollY, trace);
                } else {
                    if (pv && pv.skip) trace.note('preview', `skip(${pv.skip})`);
                    emitHook('onProgress', 85);
                    await swapDocumentFromHtml(entry.html, entry.finalUrl, pushHistory, restoreScrollY, trace);
                }
            } catch (err) {
                if (err && err.name === 'AbortError') return;
                trace.note('fallback', (err && err.message) || 'error');
                trace.end();
                emitHook('onProgress', 0);
                window.location.href = urlStr;
            } finally {
                if (previewer) previewer.stop();
                if (activeNavController === controller) activeNavController = null;
            }
        }

        async function buyTopic(buyUrl, btn) {
            if (!btn || btn.getAttribute('data-sp-buying') === '1') return;
            const isInput = btn.tagName === 'INPUT';
            const origLabel = isInput ? btn.value : btn.textContent;
            const origDisabled = btn.disabled;
            btn.setAttribute('data-sp-buying', '1');
            btn.disabled = true;
            if (isInput) btn.value = '购买中...';
            else btn.textContent = '购买中...';

            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            if (activeNavController) {
                try { activeNavController.abort(); } catch (_) { /* ignore */ }
                activeNavController = null;
            }
            emitHook('onProgress', 35);

            try {
                const resp = await fetch(buyUrl, { method: 'GET', credentials: 'same-origin' });
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
                const respUrl = resp.url || buyUrl;
                const buf = await resp.arrayBuffer();
                const buyHtml = decodeHtmlBuffer(buf, ct);

                const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(buyHtml);
                const isSuccessMsg = /操作完成|购买成功/.test(buyHtml);

                if (hasForumShell && !isSuccessMsg) {
                    cache.clear();
                    if (isMpaCompat()) {
                        emitHook('onProgress', 100);
                        window.location.href = respUrl;
                        return;
                    }
                    emitHook('onProgress', 85);
                    await swapDocumentFromHtml(buyHtml, respUrl, true, 0);
                    return;
                }

                let targetUrl = route.url;
                const redir = extractHtmlRedirect(buyHtml, respUrl);
                if (redir && isTurboEligibleUrl(redir.urlObj)) {
                    targetUrl = redir.urlObj.href;
                } else {
                    const linkMatch = buyHtml.match(/<a\b[^>]*href\s*=\s*["']([^"']*read\.php[^"']*)["']/i);
                    if (linkMatch) {
                        try {
                            const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), respUrl);
                            if (isTurboEligibleUrl(u)) targetUrl = u.href;
                        } catch (_) { /* keep current url */ }
                    }
                }

                cache.clear();
                emitHook('onProgress', 70);
                if (isMpaCompat()) {
                    emitHook('onProgress', 100);
                    window.location.replace(targetUrl);
                    return;
                }
                const savedScrollY = window.scrollY || 0;
                const freshEntry = await cache.fetchPageHtml(targetUrl, undefined, true);
                emitHook('onProgress', 90);
                try {
                    window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl);
                } catch (_) { /* ignore */ }
                await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
            } catch (_) {
                btn.removeAttribute('data-sp-buying');
                btn.disabled = origDisabled;
                if (isInput) btn.value = origLabel;
                else btn.textContent = origLabel;
                emitHook('onProgress', 0);
                window.location.href = buyUrl;
            }
        }

        async function submitSearchForm(form, actionUrlObj, submitter) {
            const method = (form.getAttribute('method') || 'GET').toUpperCase();
            const params = serializeFormParams(form, submitter);

            if (method === 'GET') {
                const target = new URL(actionUrlObj.href);
                params.forEach((v, k) => target.searchParams.append(k, v));
                await navigate(target.href, { pushHistory: true, restoreScrollY: 0 });
                return;
            }

            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            if (activeNavController) {
                try { activeNavController.abort(); } catch (_) { /* ignore */ }
            }
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            activeNavController = controller;

            const btn = submitter || (form.querySelector && form.querySelector('input[type="submit"], button[type="submit"]'));
            const isInputBtn = btn && btn.tagName === 'INPUT';
            const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
            const origDisabled = btn ? btn.disabled : false;
            if (btn) {
                btn.disabled = true;
                if (isInputBtn) btn.value = '搜索中...';
                else btn.textContent = '搜索中...';
            }
            emitHook('onProgress', 35);

            try {
                const resp = await fetch(actionUrlObj.href, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: params.toString(),
                    signal: controller ? controller.signal : undefined
                });
                if (activeNavController !== controller) return;
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
                const finalUrlObj = new URL(resp.url || actionUrlObj.href, window.location.href);
                if (!isTurboEligibleUrl(finalUrlObj)) throw new Error('Out of scope');
                const buf = await resp.arrayBuffer();
                const html = decodeHtmlBuffer(buf, ct);

                const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(html);
                const redir = extractHtmlRedirect(html, finalUrlObj.href);
                if (redir && (redir.delaySec <= 1 || !hasForumShell) && isTurboEligibleUrl(redir.urlObj)) {
                    emitHook('onProgress', 70);
                    const nextEntry = await cache.fetchPageHtml(redir.urlObj.href, controller ? controller.signal : undefined, true);
                    if (activeNavController !== controller) return;
                    emitHook('onProgress', 90);
                    await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
                    return;
                }

                if (!hasForumShell) {
                    const linkMatch = html.match(/<a\b[^>]*href\s*=\s*["']([^"']*search\.php[^"']*)["']/i);
                    if (linkMatch) {
                        const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), finalUrlObj.href);
                        if (isTurboEligibleUrl(u)) {
                            const nextEntry = await cache.fetchPageHtml(u.href, controller ? controller.signal : undefined, true);
                            if (activeNavController !== controller) return;
                            await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
                            return;
                        }
                    }
                    throw new Error('No forum shell');
                }

                emitHook('onProgress', 85);
                if (finalUrlObj.search) {
                    cache.set(finalUrlObj.href, { html, finalUrl: finalUrlObj.href, ts: Date.now() });
                }
                await swapDocumentFromHtml(html, finalUrlObj.href, true, 0);
            } catch (err) {
                if (err && err.name === 'AbortError') return;
                if (btn) {
                    btn.disabled = origDisabled;
                    if (isInputBtn) btn.value = origLabel;
                    else btn.textContent = origLabel;
                }
                emitHook('onProgress', 0);
                try { form.submit(); } catch (_) { window.location.href = actionUrlObj.href; }
            } finally {
                if (activeNavController === controller) activeNavController = null;
            }
        }

        function findPostSubmitButton(form, submitter) {
            if (submitter && (submitter.tagName === 'INPUT' || submitter.tagName === 'BUTTON')) return submitter;
            if (!form || !form.querySelector) return null;
            return form.querySelector('input[type="submit"][name="Submit"], button[type="submit"][name="Submit"]') ||
                form.querySelector('input[type="submit"], button[type="submit"]');
        }

        function getPostActionKind(form, actionUrlObj) {
            const actionEl = form && form.querySelector ? form.querySelector('input[name="action"], select[name="action"]') : null;
            let act = actionEl ? String(actionEl.value || (actionEl.getAttribute && actionEl.getAttribute('value')) || '') : '';
            if (!act && actionUrlObj && actionUrlObj.search) {
                const m = actionUrlObj.search.match(/(?:^|[?&-])action[-=]([a-z]+)/i);
                if (m) act = m[1];
            }
            return act.toLowerCase();
        }

        function getPostActionLabels(kind) {
            if (kind === 'new') return { pending: '发帖中...', failTitle: '发帖失败' };
            if (kind === 'reply' || kind === 'quote') return { pending: '回复中...', failTitle: '回复失败' };
            if (kind === 'modify') return { pending: '保存中...', failTitle: '编辑失败' };
            return { pending: '提交中...', failTitle: '提交失败' };
        }

        function isOnLastThreadPage() {
            try {
                const pager = document.querySelector && document.querySelector('.pages .pagesone');
                if (!pager) return true;
                const m = (pager.textContent || '').match(/Pages:\s*(\d+)\s*\/\s*(\d+)/i);
                return !m || m[1] === m[2];
            } catch (_) {
                return true;
            }
        }

        function extractTidFromUrl(urlStr) {
            const m = String(urlStr || '').match(/[?&-]tid[-=](\d+)/i);
            return m ? m[1] : '';
        }

        function shouldPushHistoryAfterPost(prevRoute, targetUrlObj) {
            if (!prevRoute || prevRoute.name === 'post') return false;
            if (prevRoute.name === 'read' && targetUrlObj && /^\/read\.php$/i.test(targetUrlObj.pathname)) {
                const curTid = extractTidFromUrl(prevRoute.url);
                const nextTid = extractTidFromUrl(targetUrlObj.href);
                if (curTid && nextTid && curTid === nextTid && isOnLastThreadPage()) return false;
            }
            return true;
        }

        async function submitPostForm(form, actionUrlObj, submitter) {
            if (!form || form.getAttribute('data-sp-submitting') === '1') return;

            const kind = getPostActionKind(form, actionUrlObj);
            const labels = getPostActionLabels(kind);
            const btn = findPostSubmitButton(form, submitter);
            const isInputBtn = Boolean(btn && btn.tagName === 'INPUT');
            const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
            const hasFileInput = Boolean(form.querySelector && form.querySelector('input[type="file"]'));
            const origEnctype = (form.getAttribute && form.getAttribute('enctype')) || (hasFileInput ? 'multipart/form-data' : '');

            // 先序列化表单，再修改按钮文案，避免将「回复中...」写入 POST 字段
            let body = null;
            let headers = undefined;
            if (typeof FormData === 'function') {
                try {
                    const fd = new FormData(form);
                    if (btn && btn.name && !fd.has(btn.name)) {
                        fd.append(btn.name, origLabel || '');
                    }
                    body = fd;
                } catch (_) { /* non-native mock form falls back to URLSearchParams */ }
            }
            if (!body) {
                body = serializeFormParams(form, btn).toString();
                headers = { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' };
            }

            form.setAttribute('data-sp-submitting', '1');
            if (btn) {
                btn.disabled = true;
                if (isInputBtn) btn.value = labels.pending;
                else btn.textContent = labels.pending;
            }

            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            if (activeNavController) {
                try { activeNavController.abort(); } catch (_) { /* ignore */ }
            }
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            activeNavController = controller;
            emitHook('onProgress', 35);

            const savedScrollY = window.scrollY || 0;
            const unlockForm = () => {
                form.removeAttribute('data-sp-submitting');
                if (btn) {
                    btn.disabled = false;
                    if (isInputBtn) btn.value = origLabel;
                    else btn.textContent = origLabel;
                }
                if (origEnctype || hasFileInput) {
                    const enc = hasFileInput ? 'multipart/form-data' : origEnctype;
                    try { form.enctype = enc; } catch (_) { /* ignore */ }
                    try { form.encoding = enc; } catch (_) { /* ignore */ }
                }
                runtime.resetPostSubmitGuard();
            };

            try {
                const fetchInit = {
                    method: 'POST',
                    credentials: 'same-origin',
                    body,
                    signal: controller ? controller.signal : undefined
                };
                if (headers) fetchInit.headers = headers;
                const resp = await fetch(actionUrlObj.href, fetchInit);
                if (activeNavController !== controller) {
                    unlockForm();
                    return;
                }
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
                const respUrlObj = normalizeSameSiteHost(new URL(resp.url || actionUrlObj.href, window.location.href));
                const buf = await resp.arrayBuffer();
                const postHtml = decodeHtmlBuffer(buf, ct);
                if (activeNavController !== controller) {
                    unlockForm();
                    return;
                }

                const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(postHtml);
                if (!/^\/post\.php$/i.test(respUrlObj.pathname)) {
                    if (isTurboEligibleUrl(respUrlObj) && hasForumShell) {
                        cache.clear();
                        if (isMpaCompat()) {
                            emitHook('onProgress', 100);
                            window.location.replace(respUrlObj.href);
                            return;
                        }
                        emitHook('onProgress', 90);
                        const usePush = shouldPushHistoryAfterPost(route, respUrlObj);
                        const keepScroll = (!usePush && route.name === 'read' && !respUrlObj.hash) ? savedScrollY : null;
                        if (!usePush) {
                            try { window.history.replaceState({ spTurbo: true, scrollY: keepScroll || 0 }, '', respUrlObj.href); } catch (_) { /* ignore */ }
                        }
                        await swapDocumentFromHtml(postHtml, respUrlObj.href, usePush, keepScroll);
                        return;
                    }
                    unlockForm();
                    emitHook('onProgress', 0);
                    emitNotice({
                        level: 'error',
                        title: labels.failTitle,
                        message: /login\.php/i.test(respUrlObj.pathname)
                            ? '登录状态已失效，草稿已保留，请重新登录后再提交。'
                            : '页面发生了异常跳转，草稿已保留，请检查后重试。',
                        form,
                        action: kind
                    });
                    return;
                }

                const info = extractPostResponseInfo(postHtml, respUrlObj.href);
                if (!info.ok) {
                    unlockForm();
                    emitHook('onProgress', 0);
                    if (/验证码/.test(info.message || '') && form.querySelectorAll) {
                        const ckImgs = form.querySelectorAll('img[src*="ck.php"]');
                        for (let i = 0; i < ckImgs.length; i++) {
                            try {
                                const u = new URL(ckImgs[i].getAttribute('src'), window.location.href);
                                u.searchParams.set('nowtime', String(Date.now()));
                                ckImgs[i].src = u.href;
                            } catch (_) { /* ignore */ }
                        }
                    }
                    emitNotice({
                        level: 'error',
                        title: labels.failTitle,
                        message: info.message,
                        form,
                        action: kind
                    });
                    return;
                }

                cache.clear();
                emitHook('onProgress', 70);
                const targetUrlObj = new URL(info.targetUrl, window.location.href);
                const usePush = shouldPushHistoryAfterPost(route, targetUrlObj);
                if (isMpaCompat()) {
                    emitHook('onProgress', 100);
                    if (usePush) window.location.href = targetUrlObj.href;
                    else window.location.replace(targetUrlObj.href);
                    return;
                }
                const freshEntry = await cache.fetchPageHtml(targetUrlObj.href, controller ? controller.signal : undefined, true);
                if (activeNavController !== controller) {
                    unlockForm();
                    return;
                }
                emitHook('onProgress', 90);
                const keepScroll = (!usePush && route.name === 'read' && !targetUrlObj.hash) ? savedScrollY : null;
                if (!usePush) {
                    try {
                        window.history.replaceState({ spTurbo: true, scrollY: keepScroll || 0 }, '', freshEntry.finalUrl);
                    } catch (_) { /* ignore */ }
                }
                await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, usePush, keepScroll);
                if (info.needsModeration) {
                    emitNotice({
                        level: 'info',
                        title: '已提交待审核',
                        message: info.message || '帖子已提交，需管理员审核后显示。',
                        action: kind
                    });
                }
            } catch (err) {
                if (err && err.name === 'AbortError') {
                    unlockForm();
                    return;
                }
                unlockForm();
                emitHook('onProgress', 0);
                emitNotice({
                    level: 'error',
                    title: labels.failTitle,
                    message: '提交请求失败（网络或服务器异常），已保留您输入的内容，请稍后重试。',
                    form,
                    action: kind
                });
            } finally {
                if (activeNavController === controller) activeNavController = null;
            }
        }

        async function submitVoteForm(form, actionUrlObj, submitter) {
            if (!form || form.getAttribute('data-sp-submitting') === '1') return;
            const voteInputs = form.querySelectorAll ? form.querySelectorAll('input[name^="voteid"]') : [];
            if (voteInputs.length) {
                let anyChecked = false;
                for (let i = 0; i < voteInputs.length; i++) {
                    if (voteInputs[i].checked) { anyChecked = true; break; }
                }
                if (!anyChecked) {
                    emitNotice({
                        level: 'error',
                        title: '请选择投票选项',
                        message: '请先勾选至少一个选项后再提交投票。',
                        form,
                        action: 'vote'
                    });
                    return;
                }
            }

            const btn = findPostSubmitButton(form, submitter);
            const isInputBtn = Boolean(btn && btn.tagName === 'INPUT');
            const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
            const params = serializeFormParams(form, btn);

            form.setAttribute('data-sp-submitting', '1');
            if (btn) {
                btn.disabled = true;
                if (isInputBtn) btn.value = '投票中...';
                else btn.textContent = '投票中...';
            }

            clearTimeout(metaRefreshTimer);
            metaRefreshTimer = null;
            if (activeNavController) {
                try { activeNavController.abort(); } catch (_) { /* ignore */ }
            }
            const controller = typeof AbortController === 'function' ? new AbortController() : null;
            activeNavController = controller;
            emitHook('onProgress', 35);

            const savedScrollY = window.scrollY || 0;
            const unlockVote = () => {
                form.removeAttribute('data-sp-submitting');
                if (btn) {
                    btn.disabled = false;
                    if (isInputBtn) btn.value = origLabel;
                    else btn.textContent = origLabel;
                }
            };

            try {
                const resp = await fetch(actionUrlObj.href, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                    body: params.toString(),
                    signal: controller ? controller.signal : undefined
                });
                if (activeNavController !== controller) { unlockVote(); return; }
                if (!resp.ok) throw new Error('HTTP ' + resp.status);
                const ct = resp.headers.get('content-type') || '';
                if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
                const respUrlObj = normalizeSameSiteHost(new URL(resp.url || actionUrlObj.href, window.location.href));
                const voteHtml = decodeHtmlBuffer(await resp.arrayBuffer(), ct);
                if (activeNavController !== controller) { unlockVote(); return; }

                const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(voteHtml);
                if (!/^\/job\.php$/i.test(respUrlObj.pathname) && isTurboEligibleUrl(respUrlObj) && hasForumShell) {
                    cache.clear();
                    if (isMpaCompat()) {
                        emitHook('onProgress', 100);
                        window.location.replace(respUrlObj.href);
                        return;
                    }
                    emitHook('onProgress', 90);
                    try { window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', respUrlObj.href); } catch (_) { /* ignore */ }
                    await swapDocumentFromHtml(voteHtml, respUrlObj.href, false, savedScrollY);
                    emitNotice({ level: 'success', title: '投票成功', message: '已提交您的投票并更新结果。', action: 'vote' });
                    return;
                }

                const info = extractPostResponseInfo(voteHtml, respUrlObj.href);
                if (!info.ok) {
                    unlockVote();
                    emitHook('onProgress', 0);
                    emitNotice({ level: 'error', title: '投票失败', message: info.message, form, action: 'vote' });
                    return;
                }

                cache.clear();
                emitHook('onProgress', 70);
                const targetUrl = info.targetUrl || route.url;
                if (isMpaCompat()) {
                    emitHook('onProgress', 100);
                    window.location.replace(targetUrl);
                    return;
                }
                const freshEntry = await cache.fetchPageHtml(targetUrl, controller ? controller.signal : undefined, true);
                if (activeNavController !== controller) { unlockVote(); return; }
                emitHook('onProgress', 90);
                try { window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl); } catch (_) { /* ignore */ }
                await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
                emitNotice({ level: 'success', title: '投票成功', message: '已提交您的投票并更新结果。', action: 'vote' });
            } catch (err) {
                unlockVote();
                if (err && err.name === 'AbortError') return;
                emitHook('onProgress', 0);
                emitNotice({ level: 'error', title: '投票失败', message: '投票请求失败，请稍后重试。', form, action: 'vote' });
            } finally {
                if (activeNavController === controller) activeNavController = null;
            }
        }

        // isHover：悬停猜测，受并发上限约束；pointerdown 点击在即，不受限
        function prefetch(urlStr, isHover) {
            if (!urlStr || urlStr === route.url) return;
            if (isMpaCompat()) {
                speculatePrefetch(urlStr);
                return;
            }
            if (cache.has(urlStr) || cache.isInflight(urlStr)) return;
            if (isHover && hoverPrefetchInflight >= HOVER_PREFETCH_MAX_INFLIGHT) return;
            if (isHover) hoverPrefetchInflight++;
            const pending = cache.fetchPageHtml(urlStr);
            warmScriptsWhileStreaming(pending.progress);
            pending
                .then((entry) => runtime.warmPageScripts(entry.html, entry.finalUrl))
                .catch(() => {})
                .finally(() => {
                    if (isHover) hoverPrefetchInflight--;
                });
        }

        function bindEvents() {
            // 0. 捕获阶段拦截 buytopic 购买按钮 -> 原地无白闪解锁（若凛+已接管免刷新购买则放行避免冲突）
            document.addEventListener('click', (e) => {
                if (!isEnabled() || e.defaultPrevented) return;
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const btn = e.target && e.target.closest
                    ? e.target.closest('input[type="button"][onclick*="job.php"], button[onclick*="job.php"]')
                    : null;
                if (!btn) return;
                if (btn.classList && (btn.classList.contains('rinsp-sell-enhanced') || btn.classList.contains('rinsp-sell-relay-button'))) return;
                const quoteBox = btn.closest ? btn.closest('.quote') : null;
                if (quoteBox && quoteBox.querySelector && quoteBox.querySelector('.rinsp-sell-relay-button')) return;
                const onclick = btn.getAttribute('onclick') || '';
                const m = onclick.match(/location(?:\.href)?\s*=\s*['"]([^'"]*job\.php\?[^'"]*action[-=]buy\w*[^'"]*)['"]/i);
                if (!m) return;
                let buyUrlObj = null;
                try { buyUrlObj = new URL(m[1].replace(/&amp;/gi, '&'), window.location.href); } catch (_) { return; }
                if (buyUrlObj.origin !== window.location.origin) return;
                e.preventDefault();
                if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                buyTopic(buyUrlObj.href, btn);
            }, true);

            // 1. 悬停 65ms 静默预取 & pointerdown 抢跑预取（MPA 兼容模式下自动转为原生 Speculation Rules prefetch）
            document.addEventListener('pointerenter', (e) => {
                if (!isEnabled()) return;
                const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                const urlObj = getAnchorTurboUrl(anchor, route);
                if (!urlObj || !isHoverPrefetchSafeUrl(urlObj)) return;
                const href = urlObj.href;
                if (href === route.url) return;
                if (!isMpaCompat() && (cache.has(href) || cache.isInflight(href))) return;
                if (hoverHref === href && hoverTimer) return;
                clearTimeout(hoverTimer);
                hoverHref = href;
                hoverTimer = setTimeout(() => {
                    hoverTimer = null;
                    hoverHref = '';
                    prefetch(href, true);
                }, 65);
            }, true);

            document.addEventListener('pointerleave', (e) => {
                if (e.target && e.target.tagName === 'A') {
                    clearTimeout(hoverTimer);
                    hoverTimer = null;
                    hoverHref = '';
                }
            }, true);

            document.addEventListener('pointerdown', (e) => {
                if (!isEnabled()) return;
                if (e.button && e.button !== 0) return;
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                const urlObj = getAnchorTurboUrl(anchor, route);
                if (!urlObj) return;
                if (isMpaCompat() && !isHoverPrefetchSafeUrl(urlObj)) return;
                prefetch(urlObj.href, false);
            }, true);

            // 2. 拦截同站链接点击 -> 零白闪无缝切页（MPA 兼容模式下交由浏览器原生导航 + 预取缓存，完整保留凛+按页初始化）
            document.addEventListener('click', (e) => {
                if (!isEnabled() || isMpaCompat() || e.defaultPrevented) return;
                if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
                const urlObj = getAnchorTurboUrl(anchor, route);
                if (!urlObj) return;
                e.preventDefault();
                navigate(urlObj.href, { pushHistory: true, restoreScrollY: null });
            }, false);

            // 2b. 分页「Go」输入框回车（站点内联 location= 跳转会整页白闪）-> 捕获阶段改走 Turbo
            // 2c. 发帖/快速回复 Ctrl+Enter / Alt+S（站点 quickpost 会直调 form.submit() 绕过 submit 事件）-> 捕获阶段走 requestSubmit + Turbo
            document.addEventListener('keydown', (e) => {
                if (!isEnabled() || e.defaultPrevented || e.isComposing) return;
                const isEnter = e.key === 'Enter' || e.keyCode === 13;
                const isAltS = e.altKey && !e.ctrlKey && !e.metaKey && ((e.key || '').toLowerCase() === 's' || e.keyCode === 83);
                const isQuickSubmitKey = (((e.ctrlKey || e.metaKey) && isEnter && !e.altKey && !e.shiftKey) || isAltS);
                if (isQuickSubmitKey) {
                    const postForm = getQuickPostForm(e.target);
                    if (postForm && !(postForm.classList && postForm.classList.contains('rinsp-reply-refresh-free'))) {
                        e.preventDefault();
                        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                        else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                        if (postForm.getAttribute('data-sp-submitting') === '1') return;
                        const submitBtn = findPostSubmitButton(postForm, null);
                        if (typeof postForm.requestSubmit === 'function') {
                            if (submitBtn && !submitBtn.disabled && (submitBtn.type === 'submit' || submitBtn.tagName === 'BUTTON')) {
                                postForm.requestSubmit(submitBtn);
                            } else {
                                postForm.requestSubmit();
                            }
                        } else if (typeof postForm.dispatchEvent === 'function' && typeof Event === 'function') {
                            postForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                        }
                        return;
                    }
                }
                if (isMpaCompat()) return;
                if (!isEnter || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                const urlObj = getPageJumpTurboUrl(e.target);
                if (!urlObj) return;
                e.preventDefault();
                if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                if (e.target.blur) e.target.blur();
                navigate(urlObj.href, { pushHistory: true, restoreScrollY: null });
            }, true);

            // 3. 表单提交清空预取缓存；search.php 与 post.php（发帖/回复/编辑）及 vote 走 Turbo 提交（避让凛+已接管的免刷新表单）
            document.addEventListener('submit', (e) => {
                cache.clear();
                if (!isEnabled() || e.defaultPrevented || typeof fetch !== 'function') return;
                const form = e.target;
                if (!form || form.tagName !== 'FORM') return;
                const targetAttr = (form.getAttribute('target') || '').toLowerCase();
                if (targetAttr && targetAttr !== '_self') return;
                const rawAction = form.getAttribute('action') || window.location.href;
                let actionUrlObj = null;
                try { actionUrlObj = normalizeSameSiteHost(new URL(rawAction, window.location.href)); } catch (_) { return; }
                if (actionUrlObj.origin !== window.location.origin) return;
                if (/^\/search\.php$/i.test(actionUrlObj.pathname)) {
                    if (isMpaCompat()) return;
                    e.preventDefault();
                    submitSearchForm(form, actionUrlObj, e.submitter || null);
                    return;
                }
                if (isPostFormEligible(form, actionUrlObj, e.submitter || null)) {
                    if (form.classList && form.classList.contains('rinsp-reply-refresh-free')) return;
                    e.preventDefault();
                    submitPostForm(form, actionUrlObj, e.submitter || null);
                    return;
                }
                if (isVoteFormEligible(form, actionUrlObj)) {
                    e.preventDefault();
                    submitVoteForm(form, actionUrlObj, e.submitter || null);
                }
            }, false);

            // 4. 浏览器前进 / 后退无缝还原（MPA 兼容模式走浏览器原生历史栈）
            window.addEventListener('popstate', (e) => {
                if (!isEnabled() || isMpaCompat()) return;
                const targetUrl = window.location.href;
                let urlObj = null;
                try { urlObj = new URL(targetUrl); } catch (_) { return; }
                if (!isTurboEligibleUrl(urlObj)) {
                    window.location.reload();
                    return;
                }
                const scrollY = (e.state && typeof e.state.scrollY === 'number') ? e.state.scrollY : 0;
                navigate(targetUrl, { pushHistory: false, restoreScrollY: scrollY });
            });
        }

        function use(plugin) {
            if (plugin && plugins.indexOf(plugin) === -1) plugins.push(plugin);
            return api;
        }

        function bootStart() {
            runtime.installEarlyCompatShims();
            return api;
        }

        function start() {
            if (started) return api;
            started = true;
            runtime.installEarlyCompatShims();
            runtime.recordInitialResources(isOwnedStyle);
            bindEvents();
            return api;
        }

        const api = {
            use,
            bootStart,
            start,
            navigate,
            prefetch,
            isMpaCompat,
            clearCache: () => cache.clear(),
            getRoute: () => route
        };
        return api;
    }

    // ==========================================
    // [module] ui/manager.js
    // ==========================================
    /**
     * 可插拔 UI 组件与主题调度器
     * - 统一管理 Theme 适配器与按路由匹配的 Component 注册表
     * - 通过单个适配器插件挂载到 TurboEngine，实现“响应式 Turbo 内核”与“UI 方案”彻底解耦
     */
    function createUiManager(options) {
        const opts = options || {};
        const turbo = opts.turbo || null;
        const store = opts.store || null;
        const theme = opts.theme || null;
        const components = Array.isArray(opts.components) ? opts.components.slice() : [];
        const mounted = new Set();
        let initialBootSnap = null;

        function matchesRoute(comp, route) {
            if (!comp || !comp.routes || comp.routes === '*') return true;
            if (typeof comp.routes === 'function') return Boolean(comp.routes(route));
            if (Array.isArray(comp.routes)) return comp.routes.indexOf(route.name) !== -1;
            return comp.routes === route.name;
        }

        function makeCtx(extra) {
            const route = turbo ? turbo.getRoute() : (store ? store.getRoute() : parseRoute(getCurrentUrl()));
            return Object.assign({ route, document, body: document.body, store, turbo, theme }, extra || {});
        }

        function unmountActive(ctx) {
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (mounted.has(comp) && typeof comp.unmount === 'function') {
                    comp.unmount(ctx);
                }
            }
            mounted.clear();
        }

        function runTransform(ctx) {
            if (theme && typeof theme.transformIncoming === 'function') theme.transformIncoming(ctx);
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (matchesRoute(comp, ctx.route) && typeof comp.transform === 'function') {
                    comp.transform(ctx);
                }
            }
        }

        function runMount(ctx) {
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (!matchesRoute(comp, ctx.route)) continue;
                if (typeof comp.mount === 'function') comp.mount(ctx);
                mounted.add(comp);
            }
            if (theme && typeof theme.afterSwap === 'function') theme.afterSwap(ctx);
        }

        function runAfterHydrate(ctx) {
            if (theme && typeof theme.afterHydrate === 'function') theme.afterHydrate(ctx);
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (matchesRoute(comp, ctx.route) && typeof comp.afterHydrate === 'function') {
                    comp.afterHydrate(ctx);
                }
            }
        }

        const turboPlugin = {
            isOwnedStyle(styleEl) {
                return Boolean(theme && typeof theme.isOwnedStyle === 'function' && theme.isOwnedStyle(styleEl));
            },
            getPersistentNodes() {
                const nodes = [];
                const ctx = makeCtx();
                for (let i = 0; i < components.length; i++) {
                    const fn = components[i].getPersistentNodes;
                    if (typeof fn !== 'function') continue;
                    const list = fn(ctx);
                    if (!Array.isArray(list)) continue;
                    for (let j = 0; j < list.length; j++) {
                        if (list[j]) nodes.push(list[j]);
                    }
                }
                return nodes;
            },
            onProgress(pct) {
                const ctx = makeCtx();
                for (let i = 0; i < components.length; i++) {
                    if (typeof components[i].onProgress === 'function') components[i].onProgress(pct, ctx);
                }
            },
            onNotice(payload) {
                const ctx = makeCtx();
                let handled = false;
                for (let i = 0; i < components.length; i++) {
                    if (typeof components[i].onNotice === 'function' && components[i].onNotice(payload, ctx) === true) {
                        handled = true;
                    }
                }
                return handled;
            },
            onBeforeSwap(navCtx) {
                unmountActive(makeCtx(navCtx));
            },
            onRouteChange(navCtx) {
                if (store && typeof store.setRoute === 'function') store.setRoute(navCtx.route);
                if (theme && typeof theme.applyRoot === 'function') theme.applyRoot(navCtx.route);
            },
            onHeadStylesSynced(navCtx) {
                if (theme && typeof theme.onHeadStylesSynced === 'function') theme.onHeadStylesSynced(makeCtx(navCtx));
            },
            onTransformIncoming(navCtx) {
                runTransform(makeCtx(navCtx));
            },
            onAfterSwap(navCtx) {
                runMount(makeCtx(navCtx));
            },
            onAfterHydrate(navCtx) {
                runAfterHydrate(makeCtx(navCtx));
            }
        };

        if (turbo && typeof turbo.use === 'function') {
            turbo.use(turboPlugin);
        }

        function countSiteStyleSheets() {
            if (!document.styleSheets) return 0;
            const html = document.documentElement;
            let count = 0;
            for (let i = 0; i < document.styleSheets.length; i++) {
                const sheet = document.styleSheets[i];
                const owner = sheet && sheet.ownerNode;
                if (owner) {
                    if (owner.id === STYLE_ID) continue;
                    if (theme && typeof theme.isOwnedStyle === 'function' && theme.isOwnedStyle(owner)) continue;
                    if (isRinspStyleNode(owner)) continue;
                    const tag = owner.tagName ? String(owner.tagName).toUpperCase() : '';
                    // HTML 解析器生成的 <style> 总在 <head> 或 <body> 内；直接挂在 <html> 下的 <style> 为其他 document-start 脚本/扩展注入
                    if (tag === 'STYLE' && html && owner.parentNode === html) continue;
                    if (tag === 'STYLE') {
                        const sid = String(owner.id || '');
                        const scls = String(owner.className || '');
                        if (/^(?:stylus|stylish|darkreader|adguard|ublock|rinsp|sp-)/i.test(sid) ||
                            /(?:^|\s)(?:stylus|darkreader|rinsp-)/i.test(scls)) {
                            continue;
                        }
                    }
                }
                const href = sheet && sheet.href ? String(sheet.href) : '';
                if (/^(?:chrome|moz|safari-web|ms-browser)-extension:|^extension:/i.test(href)) continue;
                count++;
            }
            return count;
        }

        function bootStart() {
            const trace = createPerfTrace('boot (document-start)');
            const bodyEl = document.body;
            const rawSheetsCount = document.styleSheets ? document.styleSheets.length : 0;
            const siteSheetsCount = countSiteStyleSheets();
            initialBootSnap = {
                hasBody: Boolean(bodyEl),
                bodyChildren: bodyEl ? bodyEl.childNodes.length : 0,
                sheets: siteSheetsCount,
                siteSheets: siteSheetsCount,
                rawSheets: rawSheetsCount,
                hidden: document.visibilityState === 'hidden',
                bootAt: perfNow()
            };
            if (trace.enabled) {
                trace.note('at', `${Math.round(initialBootSnap.bootAt)}ms`);
                trace.note('rs', document.readyState || '');
                trace.note('root', document.documentElement ? '1' : '0');
                trace.note('body', bodyEl ? String(initialBootSnap.bodyChildren) : 'null');
                trace.note('sheets', `${siteSheetsCount}/${rawSheetsCount}`);
            }
            const ctx = makeCtx({ bootSnap: initialBootSnap });
            if (theme && typeof theme.bootStart === 'function') theme.bootStart(ctx);
            // 记录首帧暗色样式真正落盘完成的时间戳，用于与浏览器 first-paint 精确比对
            initialBootSnap.bootAt = perfNow();
            if (turbo && typeof turbo.bootStart === 'function') turbo.bootStart();
            trace.lap('theme');
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (typeof comp.bindGlobal === 'function') comp.bindGlobal(ctx);
                if (typeof comp.bootStart === 'function') comp.bootStart(ctx);
            }
            trace.lap('components');
            trace.end();
        }

        function mountInitial() {
            const ctx = makeCtx({ isInitial: true, bootSnap: initialBootSnap });
            const trace = createPerfTrace(`initial ${ctx.route.name}`);
            if (trace.enabled) trace.note('startedAt', `${Math.round(perfNow())}ms`);
            if (turbo && typeof turbo.start === 'function') turbo.start();
            trace.lap('turboStart');
            if (theme && typeof theme.onHeadStylesSynced === 'function') theme.onHeadStylesSynced(ctx);
            trace.lap('compileCss');
            runTransform(ctx);
            trace.lap('transform');
            runMount(ctx);
            trace.lap('mount');
            runAfterHydrate(ctx);
            trace.lap('afterHydrate');
            trace.markPaint();
            trace.end();
        }

        function syncAll() {
            const ctx = makeCtx();
            if (theme && typeof theme.sync === 'function') theme.sync(ctx);
            for (let i = 0; i < components.length; i++) {
                const comp = components[i];
                if (typeof comp.update === 'function' && (mounted.has(comp) || matchesRoute(comp, ctx.route))) {
                    comp.update(ctx);
                }
            }
        }

        function registerComponent(comp) {
            if (comp && components.indexOf(comp) === -1) components.push(comp);
        }

        function getComponent(id) {
            for (let i = 0; i < components.length; i++) {
                if (components[i].id === id) return components[i];
            }
            return null;
        }

        return {
            bootStart,
            mountInitial,
            syncAll,
            registerComponent,
            getComponent,
            turboPlugin
        };
    }

    // ==========================================
    // [module] ui/themes/dark/tokens.js
    // ==========================================
    const STORAGE_KEY = 'sp_dark_mode_config_v2';
    const LEGACY_STORAGE_KEY = 'sp_dark_mode_config_v1';
    const COLLAPSE_STORAGE_KEY = 'sp_dark_collapse_state_v1';
    const LATE_HINT_STORAGE_KEY = 'sp_dark_late_boot_v1';
    const STYLE_ID = 'sp-dark-mode-style';
    const AUTO_STYLE_ID = 'sp-dark-auto-css';
    const IFRAME_STYLE_ID = 'sp-dark-mode-iframe-style';
    const FAB_ID = 'sp-dark-fab';
    const PROGRESS_ID = 'sp-turbo-progress';
    const SETTINGS_MODAL_ID = 'sp-dark-settings-mask';
    const LATE_HINT_ID = 'sp-dark-late-hint';
    const NOTICE_ID = 'sp-turbo-notice';
    const LATE_HINT_THRESHOLD = 3;
    const LATE_HINT_IMG_URL = 'https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/dynamic_api.png';
    const INLINE_SELECTOR = '[style*="color"],[style*="COLOR"],[style*="background"],[style*="BACKGROUND"],font[color]';

    const DEFAULT_CONFIG = {
        mode: 'dark',            // 'dark' | 'auto' | 'light'
        preset: 'slate',         // 'slate' | 'midnight' | 'oled'
        widthMode: 'wide',       // 'wide' (1240px) | 'ultra' (1440px) | 'classic' (920px)
        turboNav: true,          // 悬停预加载 + 无刷新极速切页（根治跨页白闪并提速）
        replaceIcons: true,      // 首帧 CSS 矢量 SVG 替换白底图标
        dimImages: false,        // 夜间图片柔光（默认关闭以避免大量图片触发 GPU 滤镜掉帧）
        showButton: true,        // 右下角悬浮切换按钮
        collapseScope: 'board',  // 'board' (按版块独立记忆) | 'global' (全站统一记忆)
        autoCollapseAnn: false,  // 默认自动收起板块公告（未单独覆盖的版块生效）
        autoCollapsePin: false   // 默认自动收起置顶帖（未单独覆盖的版块生效）
    };

    const PRESETS = {
        slate: {
            label: '现代深灰',
            vars: {
                '--sp-bg-base': '#0d1016',
                '--sp-bg-surface': '#151922',
                '--sp-bg-alt': '#191e2a',
                '--sp-bg-header': '#1c2230',
                '--sp-bg-header-end': '#171c28',
                '--sp-bg-subheader': '#12161f',
                '--sp-bg-elevated': '#212838',
                '--sp-bg-hover': '#1f2636',
                '--sp-bg-input': '#10141c',
                '--sp-bg-code': '#0b0e14',
                '--sp-bg-tip': '#211e16',
                '--sp-bg-notice': '#161c28',
                '--sp-border': '#242c3c',
                '--sp-border-row': 'rgba(255, 255, 255, 0.055)',
                '--sp-border-strong': '#344056',
                '--sp-border-tip': '#5e4c24',
                '--sp-text-primary': '#b6c0cf',
                '--sp-text-title': '#cdd6e4',
                '--sp-text-secondary': '#838fa3',
                '--sp-text-muted': '#616d82',
                '--sp-text-heading': '#d2dbe8',
                '--sp-link': '#82acec',
                '--sp-link-soft': '#93a9c6',
                '--sp-link-hover': '#9ec2f5',
                '--sp-link-visited': '#9a8fc2',
                '--sp-accent': '#58a6ff',
                '--sp-accent-soft': 'rgba(88, 166, 255, 0.16)',
                '--sp-spoiler-bg': '#2b3344',
                '--sp-s1': '#ff7b72',
                '--sp-s2': '#f2a65a',
                '--sp-s3': '#6fdd8b',
                '--sp-s4': '#79c0ff',
                '--sp-s5': '#d2a8ff',
                '--sp-s6': '#8c97ac',
                '--sp-s7': '#56d4dd',
                '--sp-s8': '#93a8c8'
            }
        },
        midnight: {
            label: '深蓝暗夜',
            vars: {
                '--sp-bg-base': '#090d14',
                '--sp-bg-surface': '#101724',
                '--sp-bg-alt': '#141d2e',
                '--sp-bg-header': '#182338',
                '--sp-bg-header-end': '#131c2d',
                '--sp-bg-subheader': '#0e1420',
                '--sp-bg-elevated': '#1d2940',
                '--sp-bg-hover': '#1b273d',
                '--sp-bg-input': '#0c121c',
                '--sp-bg-code': '#070b11',
                '--sp-bg-tip': '#1f1d16',
                '--sp-bg-notice': '#131d2f',
                '--sp-border': '#202e47',
                '--sp-border-row': 'rgba(148, 185, 255, 0.065)',
                '--sp-border-strong': '#304468',
                '--sp-border-tip': '#625027',
                '--sp-text-primary': '#bac5d6',
                '--sp-text-title': '#cfd9e8',
                '--sp-text-secondary': '#8092ae',
                '--sp-text-muted': '#5c6e8b',
                '--sp-text-heading': '#d4deec',
                '--sp-link': '#74aff4',
                '--sp-link-soft': '#8fa8ca',
                '--sp-link-hover': '#98c1f8',
                '--sp-link-visited': '#a594d4',
                '--sp-accent': '#4ea1ff',
                '--sp-accent-soft': 'rgba(78, 161, 255, 0.17)',
                '--sp-spoiler-bg': '#24344f',
                '--sp-s1': '#ff7b72',
                '--sp-s2': '#f5ad62',
                '--sp-s3': '#6fdd8b',
                '--sp-s4': '#79c0ff',
                '--sp-s5': '#d2a8ff',
                '--sp-s6': '#899bb8',
                '--sp-s7': '#56d4dd',
                '--sp-s8': '#93a8c8'
            }
        },
        oled: {
            label: '纯黑 OLED',
            vars: {
                '--sp-bg-base': '#000000',
                '--sp-bg-surface': '#0a0c10',
                '--sp-bg-alt': '#101319',
                '--sp-bg-header': '#141821',
                '--sp-bg-header-end': '#0f1219',
                '--sp-bg-subheader': '#080a0e',
                '--sp-bg-elevated': '#181d28',
                '--sp-bg-hover': '#161b26',
                '--sp-bg-input': '#06080b',
                '--sp-bg-code': '#040507',
                '--sp-bg-tip': '#1a170f',
                '--sp-bg-notice': '#0f131b',
                '--sp-border': '#1f2532',
                '--sp-border-row': 'rgba(255, 255, 255, 0.055)',
                '--sp-border-strong': '#30384b',
                '--sp-border-tip': '#5c4a1f',
                '--sp-text-primary': '#adb6c4',
                '--sp-text-title': '#c4cddb',
                '--sp-text-secondary': '#7d889b',
                '--sp-text-muted': '#5c6678',
                '--sp-text-heading': '#c8d1df',
                '--sp-link': '#76aaea',
                '--sp-link-soft': '#8ea2bc',
                '--sp-link-hover': '#96bef5',
                '--sp-link-visited': '#9d8ec8',
                '--sp-accent': '#58a6ff',
                '--sp-accent-soft': 'rgba(88, 166, 255, 0.16)',
                '--sp-spoiler-bg': '#222836',
                '--sp-s1': '#ff7b72',
                '--sp-s2': '#f2a65a',
                '--sp-s3': '#6fdd8b',
                '--sp-s4': '#79c0ff',
                '--sp-s5': '#d2a8ff',
                '--sp-s6': '#8893a6',
                '--sp-s7': '#56d4dd',
                '--sp-s8': '#8e9eb8'
            }
        }
    };

    const PRESET_ORDER = ['slate', 'midnight', 'oled'];
    const MODE_ORDER = ['dark', 'auto', 'light'];
    const WIDTH_ORDER = ['wide', 'ultra', 'classic'];
    const WIDTH_LABELS = { wide: '宽屏 1240px', ultra: '超宽 1440px', classic: '原版 920px' };
    const MODE_LABELS = { dark: '始终深色', auto: '跟随系统', light: '已关闭(浅色)' };

    const NAMED_COLORS = {
        black: [0, 0, 0, 1], white: [255, 255, 255, 1], red: [255, 0, 0, 1],
        darkred: [139, 0, 0, 1], maroon: [128, 0, 0, 1], green: [0, 128, 0, 1],
        darkgreen: [0, 100, 0, 1], blue: [0, 0, 255, 1], darkblue: [0, 0, 139, 1],
        navy: [0, 0, 128, 1], midnightblue: [25, 25, 112, 1], purple: [128, 0, 128, 1],
        indigo: [75, 0, 130, 1], brown: [165, 42, 42, 1], gray: [128, 128, 128, 1],
        grey: [128, 128, 128, 1], darkgray: [169, 169, 169, 1], dimgray: [105, 105, 105, 1],
        silver: [192, 192, 192, 1], lightgray: [211, 211, 211, 1], lightgrey: [211, 211, 211, 1],
        whitesmoke: [245, 245, 245, 1], snow: [255, 250, 250, 1], ivory: [255, 255, 240, 1],
        beige: [245, 245, 220, 1], aliceblue: [240, 248, 255, 1], azure: [240, 255, 255, 1],
        lightyellow: [255, 255, 224, 1], yellow: [255, 255, 0, 1], cornsilk: [255, 248, 220, 1],
        lemonchiffon: [255, 250, 205, 1], transparent: [0, 0, 0, 0]
    };

    // ==========================================
    // [module] ui/themes/dark/color_utils.js
    // ==========================================
    function parseColor(str) {
        if (!str || typeof str !== 'string') return null;
        const s = str.trim().toLowerCase();
        if (!s || s === 'inherit' || s === 'initial' || s === 'unset' || s === 'currentcolor') return null;
        if (NAMED_COLORS[s]) {
            const c = NAMED_COLORS[s];
            return { r: c[0], g: c[1], b: c[2], a: c[3] };
        }
        if (s[0] === '#') {
            const hex = s.slice(1);
            if (hex.length === 3 || hex.length === 4) {
                const r = parseInt(hex[0] + hex[0], 16);
                const g = parseInt(hex[1] + hex[1], 16);
                const b = parseInt(hex[2] + hex[2], 16);
                const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
                if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b, a };
            } else if (hex.length === 6 || hex.length === 8) {
                const r = parseInt(hex.slice(0, 2), 16);
                const g = parseInt(hex.slice(2, 4), 16);
                const b = parseInt(hex.slice(4, 6), 16);
                const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
                if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b, a };
            }
            return null;
        }
        const m = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
        if (m) {
            const r = Math.min(255, Math.max(0, Math.round(parseFloat(m[1]))));
            const g = Math.min(255, Math.max(0, Math.round(parseFloat(m[2]))));
            const b = Math.min(255, Math.max(0, Math.round(parseFloat(m[3]))));
            let a = 1;
            if (m[4] !== undefined) {
                a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
                a = Math.min(1, Math.max(0, Number.isNaN(a) ? 1 : a));
            }
            return { r, g, b, a };
        }
        return null;
    }

    function relativeLuminance(c) {
        const toLin = (v) => {
            const n = v / 255;
            return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
    }

    function rgbToHsl(c) {
        const r = c.r / 255, g = c.g / 255, b = c.b / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const l = (max + min) / 2;
        let h = 0, s = 0;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
            else if (max === g) h = ((b - r) / d + 2) * 60;
            else h = ((r - g) / d + 4) * 60;
        }
        return { h, s, l };
    }

    function brightenDarkTextColor(c) {
        const { h, s } = rgbToHsl(c);
        if (s < 0.14) return null;
        const targetS = Math.round(Math.min(78, Math.max(48, s * 100)));
        const targetL = (h >= 210 && h <= 290) ? 68 : 64;
        return `hsl(${Math.round(h)}, ${targetS}%, ${targetL}%)`;
    }

    // ==========================================
    // [module] ui/themes/dark/icons.js
    // ==========================================
    function svgUri(svg) {
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    function svgIcon(w, h, body, vb) {
        return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb || `0 0 ${w} ${h}`}">${body}</svg>`);
    }

    const ICON_SVGS = {
        forum_old: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#1c2230" stroke="#2d364a" stroke-width="1.2"/><path d="M11 12.5A2.5 2.5 0 0 1 13.5 10h9A2.5 2.5 0 0 1 25 12.5v7A2.5 2.5 0 0 1 22.5 22H17l-4 3.5V22h-.5A2.5 2.5 0 0 1 11 19.5v-7z" fill="none" stroke="#75849e" stroke-width="1.7" stroke-linejoin="round"/><line x1="14.5" y1="14.5" x2="21.5" y2="14.5" stroke="#75849e" stroke-width="1.6" stroke-linecap="round"/><line x1="14.5" y1="18" x2="19.5" y2="18" stroke="#75849e" stroke-width="1.6" stroke-linecap="round"/>', '0 0 36 36'),
        forum_new: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#162742" stroke="#3b82f6" stroke-width="1.2"/><path d="M11 12.5A2.5 2.5 0 0 1 13.5 10h9A2.5 2.5 0 0 1 25 12.5v7A2.5 2.5 0 0 1 22.5 22H17l-4 3.5V22h-.5A2.5 2.5 0 0 1 11 19.5v-7z" fill="rgba(96,165,250,0.14)" stroke="#6cb6ff" stroke-width="1.7" stroke-linejoin="round"/><line x1="14.5" y1="14.5" x2="21.5" y2="14.5" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/><line x1="14.5" y1="18" x2="19.5" y2="18" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/><circle cx="27.5" cy="8.5" r="3.2" fill="#38bdf8" stroke="#162742" stroke-width="1.4"/>', '0 0 36 36'),
        forum_lock: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#231f1e" stroke="#4a3c31" stroke-width="1.2"/><rect x="12" y="16.5" width="12" height="9" rx="2.2" fill="rgba(210,153,88,0.15)" stroke="#d29958" stroke-width="1.7"/><path d="M14.5 16.5v-2.8a3.5 3.5 0 0 1 7 0v2.8" fill="none" stroke="#d29958" stroke-width="1.7" stroke-linecap="round"/><circle cx="18" cy="21" r="1.2" fill="#d29958"/>', '0 0 36 36'),
        forum_link: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#15262c" stroke="#2c5968" stroke-width="1.2"/><path d="M15 21l6-6m-4-1h5v5" fill="none" stroke="#56d4dd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 20v3a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" fill="none" stroke="#56d4dd" stroke-width="1.7" stroke-linecap="round"/>', '0 0 36 36'),
        group_admin: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(248,113,113,0.18)" stroke="#f87171" stroke-width="1.3" stroke-linejoin="round"/><path d="M8 4.8l.9 1.8 2 .3-1.45 1.4.35 2L8 9.35 6.2 10.3l.35-2L5.1 6.9l2-.3L8 4.8z" fill="#f87171"/>'),
        group_super: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.2 9.8l.7-3.4 2.1 1.6 2.1-1.6.7 3.4H5.2z" fill="#fbbf24"/>'),
        group_mod: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(96,165,250,0.18)" stroke="#60a5fa" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 8.2l1.6 1.6 3.3-3.4" fill="none" stroke="#60a5fa" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
        group_member: svgIcon(16, 16, '<circle cx="8" cy="5.5" r="2.6" fill="rgba(148,163,184,0.2)" stroke="#94a3b8" stroke-width="1.3"/><path d="M3.2 13.5c.6-2.5 2.4-3.9 4.8-3.9s4.2 1.4 4.8 3.9" fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/>'),
        cate_fold: svgIcon(16, 16, '<path d="M4.2 9.8L8 6l3.8 3.8" fill="none" stroke="#8c97ac" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
        cate_open: svgIcon(16, 16, '<path d="M4.2 6.2L8 10l3.8-3.8" fill="none" stroke="#8c97ac" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
        home: svgIcon(15, 15, '<path d="M2.5 7L8 2.3l5.5 4.7V13a.8.8 0 0 1-.8.8H9.8V9.6H6.2v4.2H3.3a.8.8 0 0 1-.8-.8V7z" fill="rgba(138,180,248,0.16)" stroke="#8ab4f8" stroke-width="1.3" stroke-linejoin="round"/>', '0 0 16 16'),
        notice: svgIcon(16, 16, '<path d="M2.5 6.8v2.4c0 .6.4 1 1 1h1.7l3.8 2.6c.4.3 1 0 1-.5V3.7c0-.5-.6-.8-1-.5L5.2 5.8H3.5c-.6 0-1 .4-1 1z" fill="rgba(245,158,11,0.2)" stroke="#f59e0b" stroke-width="1.3" stroke-linejoin="round"/><path d="M12.2 5.8a3.2 3.2 0 0 1 0 4.4" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-linecap="round"/>'),
        edit: svgIcon(14, 14, '<path d="M11.4 2.6l2 2L5.5 12.5 2.5 13.5l1-3 7.9-7.9z" fill="none" stroke="#8ab4f8" stroke-width="1.4" stroke-linejoin="round"/>', '0 0 16 16'),
        pm: svgIcon(15, 15, '<rect x="2" y="3.5" width="12" height="9" rx="1.6" fill="none" stroke="#79c0ff" stroke-width="1.3"/><path d="M2.6 4.5L8 8.6l5.4-4.1" fill="none" stroke="#79c0ff" stroke-width="1.3" stroke-linecap="round"/>', '0 0 16 16'),
        add_friend: svgIcon(15, 15, '<circle cx="6.2" cy="5.2" r="2.4" fill="rgba(111,221,139,0.16)" stroke="#6fdd8b" stroke-width="1.3"/><path d="M2 13c.5-2.3 2-3.6 4.2-3.6 1.5 0 2.7.6 3.5 1.7" fill="none" stroke="#6fdd8b" stroke-width="1.3" stroke-linecap="round"/><path d="M12.2 6.5v4.2M10.1 8.6h4.2" fill="none" stroke="#6fdd8b" stroke-width="1.4" stroke-linecap="round"/>', '0 0 16 16'),
        menu_down: svgIcon(12, 12, '<path d="M3 4.5L6 7.5L9 4.5" fill="none" stroke="#8c97ac" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
        pin_global: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(248,113,113,0.16)" stroke="#f87171" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#f87171"/>'),
        pin_cate: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#fbbf24"/>'),
        pin_board: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(96,165,250,0.16)" stroke="#60a5fa" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#60a5fa"/>'),
        topic_hot: svgIcon(18, 18, '<path d="M9.6 2.5c.3 2.1-1.3 3.4-1.3 5 0 .8.6 1.4 1.3 1.4.9 0 1.5-.8 1.7-1.9 1.6 1.2 2.5 2.8 2.5 4.7a4.8 4.8 0 1 1-9.6 0c0-2.6 1.8-5.1 4.2-7.6.4-.4 1-.6 1.2-1.6z" fill="rgba(251,146,60,0.22)" stroke="#fb923c" stroke-width="1.3" stroke-linejoin="round"/>'),
        topic_new: svgIcon(18, 18, '<path d="M4.5 3h6.2L14 6.3V15a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="rgba(96,165,250,0.15)" stroke="#60a5fa" stroke-width="1.3" stroke-linejoin="round"/><line x1="6.3" y1="9" x2="11.5" y2="9" stroke="#93c5fd" stroke-width="1.3" stroke-linecap="round"/><line x1="6.3" y1="12" x2="10" y2="12" stroke="#93c5fd" stroke-width="1.3" stroke-linecap="round"/>'),
        topic_old: svgIcon(18, 18, '<path d="M4.5 3h6.2L14 6.3V15a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="none" stroke="#6b7a94" stroke-width="1.3" stroke-linejoin="round"/><line x1="6.3" y1="9" x2="11.5" y2="9" stroke="#6b7a94" stroke-width="1.3" stroke-linecap="round"/><line x1="6.3" y1="12" x2="10" y2="12" stroke="#6b7a94" stroke-width="1.3" stroke-linecap="round"/>'),
        topic_lock: svgIcon(18, 18, '<rect x="4" y="8.2" width="10" height="7" rx="1.8" fill="rgba(210,153,88,0.18)" stroke="#d29958" stroke-width="1.3"/><path d="M6.2 8.2V6a2.8 2.8 0 0 1 5.6 0v2.2" fill="none" stroke="#d29958" stroke-width="1.3"/>'),
        vote: svgIcon(18, 18, '<rect x="3" y="9" width="3" height="6" rx="1" fill="#a78bfa"/><rect x="7.5" y="4" width="3" height="11" rx="1" fill="#c4b5fd"/><rect x="12" y="7" width="3" height="8" rx="1" fill="#8b5cf6"/>'),
        reward: svgIcon(18, 18, '<circle cx="9" cy="9" r="7.2" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.3"/><rect x="6.6" y="6.6" width="4.8" height="4.8" rx="0.9" fill="none" stroke="#fde68a" stroke-width="1.3"/>'),
        reward_done: svgIcon(18, 18, '<circle cx="9" cy="9" r="7.2" fill="rgba(52,211,153,0.16)" stroke="#34d399" stroke-width="1.3"/><path d="M5.8 9.2l2.1 2.2 4.3-4.5" fill="none" stroke="#6ee7b7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
        digest: svgIcon(16, 16, '<path d="M8 1.8l1.8 3.7 4.1.6-3 2.9.7 4.1L8 11.2l-3.6 1.9.7-4.1-3-2.9 4.1-.6L8 1.8z" fill="rgba(251,191,36,0.25)" stroke="#fbbf24" stroke-width="1.2" stroke-linejoin="round"/>'),
        img_att: svgIcon(15, 15, '<rect x="2" y="3" width="12" height="10" rx="1.8" fill="none" stroke="#38bdf8" stroke-width="1.3"/><circle cx="5.5" cy="6.2" r="1.2" fill="#38bdf8"/><path d="M3.2 11.5l3-3.2 2.2 2.1 2-2.2 2.4 3.3" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-linejoin="round"/>', '0 0 16 16'),
        zip_att: svgIcon(15, 15, '<path d="M4 2h5.5L13 5.5V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" fill="rgba(242,166,90,0.14)" stroke="#f2a65a" stroke-width="1.3" stroke-linejoin="round"/><path d="M7.5 4.5h1.2M7.5 6.8h1.2M7.5 9.1h1.2" stroke="#f2a65a" stroke-width="1.5" stroke-linecap="round"/>', '0 0 16 16'),
        badge_new: svgIcon(26, 13, '<rect x="0.5" y="0.5" width="25" height="12" rx="3.5" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="0.9"/><text x="13" y="9.2" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" fill="#7dd3fc">NEW</text>'),
        multipage: svgIcon(14, 14, '<rect x="2.5" y="4.5" width="8.5" height="9" rx="1.3" fill="none" stroke="#7d8da8" stroke-width="1.2"/><path d="M5.5 4.5V3.2A1.2 1.2 0 0 1 6.7 2h6.1A1.2 1.2 0 0 1 14 3.2v7.6a1.2 1.2 0 0 1-1.2 1.2H11" fill="none" stroke="#7d8da8" stroke-width="1.2"/>', '0 0 16 16'),
        btn_post: svgIcon(76, 28, '<rect x="0.75" y="0.75" width="74.5" height="26.5" rx="6" fill="#2459c9" stroke="#356ad8" stroke-width="1"/><path d="M16 14h8M20 10v8" stroke="#e2e8f4" stroke-width="1.8" stroke-linecap="round"/><text x="47" y="18" text-anchor="middle" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif" font-size="12" font-weight="600" fill="#e2e8f4">发新帖</text>'),
        btn_reply: svgIcon(68, 28, '<rect x="0.75" y="0.75" width="66.5" height="26.5" rx="6" fill="#1e293b" stroke="#356ad8" stroke-width="1"/><path d="M17 11.5L13 15l4 3.5M13.5 15h6.5a3 3 0 0 1 3 3v1" fill="none" stroke="#8fbcf5" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><text x="44" y="18" text-anchor="middle" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif" font-size="12" font-weight="600" fill="#cfd8e6">回复</text>'),
        avatar_fallback: svgIcon(120, 120, '<rect width="120" height="120" rx="10" fill="#181f2c"/><circle cx="60" cy="46" r="20" fill="#2c374b"/><path d="M26 102c4-21 18-32 34-32s30 11 34 32" fill="#2c374b"/>'),
        wall_no_cover: svgIcon(180, 180, '<rect x="52" y="48" width="76" height="58" rx="9" fill="none" stroke="#364156" stroke-width="4"/><circle cx="74" cy="68" r="7" fill="#364156"/><path d="M58 100l20-20 15 15 11-11 18 16" fill="none" stroke="#364156" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><text x="90" y="132" text-anchor="middle" fill="#52607a" font-family="sans-serif" font-size="13">暂无预览</text>'),
        img_broken: svgIcon(16, 16, '<rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="none" stroke="#8c97ac" stroke-width="1.3"/><circle cx="5.5" cy="6" r="1.1" fill="#8c97ac"/><path d="M2.5 11.5l3-3.2 2 2 2.2-2.4 3.8 3.6" fill="none" stroke="#8c97ac" stroke-width="1.2" stroke-linejoin="round"/><line x1="2.2" y1="13.5" x2="13.8" y2="2.5" stroke="#ff7b72" stroke-width="1.3" stroke-linecap="round"/>'),
        resize_up: svgIcon(14, 14, '<path d="M3.5 9L7 5.5L10.5 9" fill="none" stroke="#b6c0cf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><line x1="4" y1="3.5" x2="10" y2="3.5" stroke="#838fa3" stroke-width="1.3" stroke-linecap="round"/>'),
        resize_down: svgIcon(14, 14, '<path d="M3.5 5L7 8.5L10.5 5" fill="none" stroke="#b6c0cf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><line x1="4" y1="10.5" x2="10" y2="10.5" stroke="#838fa3" stroke-width="1.3" stroke-linecap="round"/>')
    };

    function buildCssIconRules() {
        const P = 'html[data-sp-dark="1"][data-sp-icons="1"]';
        const r = (sel, key, w, h) =>
            `${P} ${sel}{content:url("${ICON_SVGS[key]}")!important;width:${w}px!important;height:${h}px!important;vertical-align:middle!important;background:transparent!important;border:0!important;box-shadow:none!important;filter:none!important}`;
        return [
            r('img[src$="colorImagination/old.gif"]', 'forum_old', 34, 34),
            r('img[src$="colorImagination/new.gif"]', 'forum_new', 34, 34),
            r('img[src$="colorImagination/lock.gif"]', 'forum_lock', 34, 34),
            r('img[src$="colorImagination/link.gif"]', 'forum_link', 34, 34),
            r('img[src$="/group/3.gif"]', 'group_admin', 16, 16),
            r('img[src$="/group/4.gif"]', 'group_super', 16, 16),
            r('img[src$="/group/5.gif"]', 'group_mod', 16, 16),
            r('img[src$="/group/6.gif"]', 'group_member', 16, 16),
            r('img[src$="cate_fold.gif"]', 'cate_fold', 16, 16),
            r('img[src$="cate_open.gif"]', 'cate_open', 16, 16),
            r('img[src$="no-shortmail.gif"],img[src$="shortmail.gif"],img[src$="mail-icon.gif"]', 'pm', 15, 15),
            r('img[src$="u-adf.gif"]', 'add_friend', 15, 15),
            r('img[src$="infobox-edit.gif"]', 'edit', 14, 14),
            r('img[src$="menu-down.gif"]', 'menu_down', 12, 12),
            r('img[src$="home.gif"],img[src$="home-old.gif"],img[src$="home.png"]', 'home', 15, 15),
            r('img[src$="/thread/anc.gif"]', 'notice', 16, 16),
            r('img[src$="/thread/topiclock.gif"],img[src$="/thread/topicclose.gif"],img[src$="/thread/votelock.gif"],img[src$="/thread/rewardlock.gif"]', 'topic_lock', 18, 18),
            r('img[src$="/thread/topichot.gif"]', 'topic_hot', 18, 18),
            r('img[src$="/thread/topicnew.gif"]', 'topic_new', 18, 18),
            r('img[src$="/thread/topicold.gif"],img[src$="/thread/topic.gif"]', 'topic_old', 18, 18),
            r('img[src$="/thread/vote.gif"]', 'vote', 18, 18),
            r('img[src$="/thread/reward.gif"],img[src$="/thread/reward0.gif"],img[src$="/thread/reward1.gif"],img[src$="/thread/reward_1.gif"]', 'reward', 18, 18),
            r('img[src$="/thread/reward2.gif"],img[src$="/thread/reward_2.gif"],img[src$="/thread/rewarded.gif"],img[src$="/thread/rewardover.gif"]', 'reward_done', 18, 18),
            r('img[src$="/file/headtopic_3.gif"]', 'pin_global', 18, 18),
            r('img[src$="/file/headtopic_2.gif"]', 'pin_cate', 18, 18),
            r('img[src$="/file/headtopic_1.gif"],img[src$="/file/headtopic.gif"]', 'pin_board', 18, 18),
            r('img[src$="/file/digest_1.gif"],img[src$="/file/digest_2.gif"],img[src$="/file/digest_3.gif"]', 'digest', 16, 16),
            r('img[src$="/file/img.gif"]', 'img_att', 15, 15),
            r('img[src$="/file/zip.gif"]', 'zip_att', 15, 15),
            r('img[src$="/file/new.gif"]', 'badge_new', 26, 13),
            r('img[src$="/file/multipage.gif"]', 'multipage', 14, 14),
            r('img[src$="colorImagination/post.png"],img[id^="td_post"]', 'btn_post', 76, 28),
            r('img[src$="colorImagination/reply.png"]', 'btn_reply', 68, 28),
            r('img[src$="c_editor/resize_0.gif"]', 'resize_up', 14, 14),
            r('img[src$="c_editor/resize_1.gif"]', 'resize_down', 14, 14)
        ].join('\n');
    }

    // ==========================================
    // [module] ui/themes/dark/styles/base.js
    // ==========================================
    function buildPresetVarsCss() {
        return PRESET_ORDER.map((key) => {
            const vars = PRESETS[key].vars;
            const decls = Object.keys(vars).map((k) => `${k}:${vars[k]};`).join('');
            return `html[data-sp-dark="1"][data-sp-preset="${key}"]{${decls}}`;
        }).join('\n');
    }

    function buildBaseCss() {
        const D = 'html[data-sp-dark="1"]';
        const F = `${D}[data-sp-page="fluid"]`;
        return `
    @view-transition{navigation:auto}
    ::view-transition-old(root),::view-transition-new(root){animation-duration:90ms}
    ${buildPresetVarsCss()}
    html[data-sp-width="wide"]{--sp-page-width:min(94vw,1240px)}
    html[data-sp-width="ultra"]{--sp-page-width:min(95vw,1440px)}
    html[data-sp-width="classic"]{--sp-page-width:920px}

    ${D}{color-scheme:dark;background-color:var(--sp-bg-base)!important;color:var(--sp-text-primary)!important;scrollbar-color:var(--sp-border-strong) var(--sp-bg-base);-webkit-font-smoothing:antialiased}
    ${D} body{background-color:var(--sp-bg-base)!important;background-image:none!important;color:var(--sp-text-primary)!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.55}
    ${D} ::selection{background-color:rgba(88,166,255,.32)!important;color:#dce4f0!important}
    ${D} ::-webkit-scrollbar{width:10px;height:10px}
    ${D} ::-webkit-scrollbar-track{background:var(--sp-bg-base)}
    ${D} ::-webkit-scrollbar-thumb{background:var(--sp-border-strong);border-radius:6px;border:2px solid var(--sp-bg-base)}

    /* 顶部极速切页进度条 */
    #${PROGRESS_ID}{position:fixed;top:0;left:0;height:2px;width:0;z-index:2147483645;background:linear-gradient(90deg,#3b82f6,#38bdf8);pointer-events:none;opacity:0;transition:width .18s ease-out,opacity .15s ease}
    #${PROGRESS_ID}.active{opacity:1}

    /* 宽屏自适应（首页/板块/帖子宽屏；u.php 等固定分栏页保持 920px 避免撕裂） */
    ${F} #header,${F} #main,${F} #footer{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}
    ${F} #header>table,${F} #infobox>table,${F} #main>.t,${F} #main>.t3,${F} #main>.t5:not(.t_one),${F} #content>.contentwrap,${F} #content table,${F} .gonggao,${F} .t>table,${F} .t5:not(.t_one)>table{width:100%!important}
    ${F} #main>div[style*="920px"]{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;display:flex!important;justify-content:center!important;gap:10px!important;margin:6px auto!important}

    /* 基础链接 */
    ${D} a,${D} a:link,${D} .bl{color:var(--sp-link)!important;text-decoration:none}
    ${D} a:visited{color:var(--sp-link-visited)!important}
    ${D} a:hover,${D} a:active{color:var(--sp-link-hover)!important;text-decoration:underline}

    /* 顶层框架与页脚 */
    ${D} #wrapA,${D} #header,${D} #main,${D} #content,${D} .contentwrap,${D} .banner,${D} .bdbA,${D} #toptool{background:transparent!important;color:var(--sp-text-primary)!important}
    ${D} #footer,${D} .footer{background:transparent!important;color:var(--sp-text-muted)!important;border-top:1px solid var(--sp-border-row)!important;padding:16px 0 24px!important;margin-top:18px!important}
    ${D} img#season-logo{filter:invert(1) hue-rotate(180deg) brightness(.96) contrast(1.08)!important;mix-blend-mode:lighten!important;border:0!important;margin:4px 0 6px 2px!important}
    ${D} td.banner img:not(#season-logo),${D} .f_one img[width="88"]{border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important}

    /* 顶部导航栏 #mainNav（修复左上角折叠按钮与用户名栏 8px 垂直错位，统一现代胶囊风格） */
    ${D} #mainNav{position:relative!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;height:36px!important;line-height:34px!important;box-sizing:border-box!important}
    ${D} #mainNav>div:first-child{position:absolute!important;top:0!important;bottom:0!important;left:6px!important;width:auto!important;height:100%!important;margin:0!important;padding:0!important;display:flex!important;align-items:center!important;gap:6px!important}
    ${D} #mainNav #one-key{position:static!important;width:24px!important;height:24px!important;flex:0 0 24px!important;margin:0!important;padding:0!important;border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important;background:rgba(255,255,255,.045) url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 7.5L6 4l3.5 3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center no-repeat!important;box-sizing:border-box!important;cursor:pointer!important}
    ${D} #mainNav #one-key.one-show{background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")!important}
    ${D} #mainNav #one-key:hover{background-color:var(--sp-bg-hover)!important;border-color:var(--sp-border-strong)!important}
    ${D} #user-login{position:static!important;display:inline-flex!important;align-items:center!important;gap:4px!important;height:100%!important;padding:0!important;margin:0!important;line-height:1!important;font-size:0!important;white-space:nowrap!important;background:transparent!important;border:0!important}
    ${D} #user-login a,${D} #user-login a:link,${D} #user-login a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 8px!important;margin:0!important;border-radius:6px!important;font-size:12px!important;line-height:1!important;color:var(--sp-link-soft)!important;text-decoration:none!important;box-sizing:border-box!important}
    ${D} #user-login a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
    ${D} #user-login a:first-child,${D} #user-login a:first-child:visited{display:inline-block!important;line-height:22px!important;background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.09)!important;color:var(--sp-text-title)!important;font-weight:600!important;max-width:132px!important;overflow:hidden!important;text-overflow:ellipsis!important}
    ${D} #user-login a:first-child:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important}
    ${D} #user-login a#td_msg{width:26px!important;padding:0!important}
    ${D} #user-login a#td_msg img{display:block!important;margin:0!important}
    ${D} #user-login a[href*="quit"]:hover{background:rgba(255,123,114,.14)!important;color:var(--sp-s1)!important}
    ${D} .guide{background:transparent!important;border:0!important;padding-right:6px!important;white-space:nowrap!important}
    ${D} .guide li,${D} #peacemakerconfig{background:transparent!important;border:0!important;width:auto!important;height:34px!important;line-height:34px!important;padding:0 2px!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} .guide li a,${D} .guide li a:link,${D} .guide li a:visited{float:none!important;display:inline-flex!important;align-items:center!important;vertical-align:middle!important;color:var(--sp-text-primary)!important;background:transparent!important;height:26px!important;line-height:1!important;padding:0 11px!important;border-radius:6px!important;font-size:12.5px!important;white-space:nowrap!important;word-break:keep-all!important;text-decoration:none!important;box-sizing:border-box!important}
    ${D} .guide li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
    ${D} .guide li.current a,${D} .guide li.current a:link,${D} .guide li.current a:visited,${D} #guide>#h_hack.current~li>a[href*="tasks"]{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border:1px solid rgba(88,166,255,.32)!important;border-radius:6px!important;box-sizing:border-box!important;font-weight:600!important}

    /* 用户信息栏 #infobox */
    ${D} #infobox,${D} #profile-menubar{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin-top:6px!important;padding:8px 12px!important;box-sizing:border-box!important}
    ${D} #infobox td:not(#user_info){vertical-align:middle!important}
    ${D} #infobox a.link5,${D} #infobox a.link5:link,${D} #infobox a.link5:visited{color:var(--sp-link)!important}
    ${D} #infobox img:not([src*="infobox-edit"]){border-radius:6px!important;box-sizing:border-box!important}
    ${D} .user-pic img,${D} .avatar img,${D} img.pic{background:var(--sp-bg-elevated)!important;border-radius:8px!important;border:1px solid var(--sp-border)!important;padding:2px!important;box-sizing:border-box!important}
    ${D} #fav-fid{display:flex!important;align-items:center!important;justify-content:flex-end!important;flex-wrap:wrap!important;gap:6px 8px!important;padding:0!important;margin:0!important;line-height:1.4!important;background:transparent!important;color:var(--sp-text-secondary)!important}
    ${D} #shortcutname{float:none!important;margin:0!important;padding:0!important;font-size:12px!important;color:var(--sp-text-muted)!important;white-space:nowrap!important;flex-shrink:0!important}
    ${D} #shortcutforum{display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px!important;margin:0!important;padding:0!important;list-style:none!important;background:transparent!important}
    ${D} #shortcutforum li{float:none!important;display:inline-flex!important;align-items:center!important;padding:0!important;margin:0!important;background:transparent!important;background-image:none!important;font-size:0!important}
    ${D} #shortcutforum li a,${D} #shortcutforum li a:link,${D} #shortcutforum li a:visited{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 9px!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-link-soft)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} #shortcutforum li a:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important;text-decoration:none!important}

    /* 公告栏与面包屑 #breadcrumbs（36px Flex 垂直居中，清除 home 图标内联 margin-top:6px 与 1.3em 不对称留白） */
    ${D} .bdbA{width:100%!important;margin:0!important;padding:0!important;box-sizing:border-box!important}
    ${D} #breadcrumbs{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;width:100%!important;height:36px!important;min-height:36px!important;margin:8px 0!important;padding:0 12px 0 14px!important;line-height:1!important;background:var(--sp-bg-notice)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;box-shadow:inset 3px 0 0 0 var(--sp-accent)!important;border-radius:8px!important;overflow:hidden!important;box-sizing:border-box!important}
    ${D} #breadcrumbs>.fl,${D} #breadcrumbs>img,${D} #breadcrumbs>a:first-child:not(.crumbs-item){float:none!important;display:inline-flex!important;align-items:center!important;margin:0 8px 0 0!important;padding:0!important;flex-shrink:0!important}
    ${D} #breadcrumbs>span.crumbs-item:first-child{margin-right:8px!important}
    ${D} #breadcrumbs img[src*="home"]{display:block!important;margin:0!important;padding:0!important;flex-shrink:0!important}
    ${D} #breadcrumbs .crumbs-item{float:none!important;display:inline-flex!important;align-items:center!important;height:auto!important;line-height:1.25!important;background:transparent!important;background-image:none!important;color:var(--sp-text-secondary)!important;padding:0!important;margin:0!important;white-space:nowrap!important;flex-shrink:0!important}
    ${D} #breadcrumbs .crumbs-item.current{flex:0 1 auto!important;min-width:0!important;overflow:hidden!important}
    ${D} #breadcrumbs .crumbs-item i{display:none!important}
    ${D} #breadcrumbs a.crumbs-item+.crumbs-item::before,${D} #breadcrumbs .crumbs-item+.crumbs-item.current::before{content:"›";color:var(--sp-text-muted);margin:0 8px!important;font-weight:400!important;flex-shrink:0!important}
    ${D} #breadcrumbs .crumbs-item strong,${D} #breadcrumbs .crumbs-item.current a,${D} #breadcrumbs a.crumbs-item:first-child{color:var(--sp-text-heading)!important}
    ${D} #breadcrumbs .crumbs-item strong{display:block!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;min-width:0!important}
    ${D} #breadcrumbs .crumbs-item.current>a{display:inline-flex!important;align-items:center!important;flex-shrink:0!important}
    ${D} #breadcrumbs img:not([src*="home"]):not([src*="menu-down"]){display:block!important;margin:0 0 0 6px!important;flex-shrink:0!important}
    ${D} #breadcrumbs>.fr,${D} #breadcrumbs>form{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0 0 0 auto!important;padding:0!important;height:auto!important;flex-shrink:0!important}
    ${D} #breadcrumbs>.fr~.fr,${D} #breadcrumbs>.fr~form,${D} #breadcrumbs>form~.fr{margin-left:10px!important}
    ${D} #breadcrumbs>.fr>a[href^="thread"],${D} #breadcrumbs>.fr>a[href^="./thread"]{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 9px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-s3)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} #breadcrumbs>.fr>a[href^="thread"]:hover,${D} #breadcrumbs>.fr>a[href^="./thread"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    ${D} #breadcrumbs>.fr label{display:inline-flex!important;align-items:center!important;gap:5px!important;height:24px!important;margin:0!important;padding:0 2px!important;color:var(--sp-text-secondary)!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important}
    ${D} #breadcrumbs>.fr label input[type="checkbox"]{margin:0!important;vertical-align:middle!important}
    ${D} #breadcrumbs>.fr label span{margin-right:0!important;vertical-align:middle!important}
    ${D} #breadcrumbs .fr form{display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0!important;padding:0!important}
    ${D} #breadcrumbs .abtn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;height:24px!important;line-height:1!important;padding:0 10px!important;margin:0!important;font-size:12px!important;font-weight:500!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} #breadcrumbs .abtn img{display:block!important;margin:0!important;flex-shrink:0!important}
    ${D} #breadcrumbs #notice,${D} #breadcrumbs #notice0,${D} #breadcrumbs #notice ul,${D} #breadcrumbs #notice li,${D} #breadcrumbs #notice a{background:transparent!important;border:0!important}
    ${D} #breadcrumbs #notice{flex:1 1 auto!important;min-width:0!important;height:18px!important;padding:0!important;margin:0 0 0 12px!important;display:flex!important;align-items:center!important;overflow:hidden!important}
    ${D} #breadcrumbs #notice0{width:100%!important;height:18px!important;line-height:18px!important}
    ${D} #breadcrumbs #notice li{line-height:18px!important;height:18px!important;margin-right:14px!important}
    ${D} #breadcrumbs #notice a{padding-left:2px!important;margin-left:0!important}
    ${D} #breadcrumbs #notice li a::before{content:"▸";color:var(--sp-accent);margin-right:4px;font-size:11px}
    `;
    }

    // ==========================================
    // [module] ui/themes/dark/styles/pages.js
    // ==========================================
    function buildPagesCss() {
        const D = 'html[data-sp-dark="1"]';
        const SF = D + '[data-sp-path="search"] form[data-sp-search-form="1"]';
        const EB = D + ' #editor-button';
        const wyMono = '#wy_bold,#wy_italic,#wy_underline,#wy_strikethrough,#wy_inserthorizontalrule,#wy_br,#wy_justifyleft,#wy_justifycenter,#wy_justifyright,#wy_justifyfull,#wy_forecolor,#wy_hilitecolor,#wy_insertorderedlist,#wy_insertunorderedlist,#wy_outdent,#wy_indent,#wy_subscript,#wy_superscript,#wy_undo,#wy_redo,#wy_copy,#wy_cut,#wy_paste,#wy_removeformat,#wy_inserttable';
        return `
    /* 板块公告 .gonggao（统一现代卡片标题栏，去旧式突兀标签边框，整行可点击收起/展开） */
    ${D} .gonggao{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin:8px 0!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important}
    ${D} ul.gongul{display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:nowrap!important;gap:8px!important;min-height:36px!important;height:auto!important;margin:0!important;padding:6px 14px!important;list-style:none!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;background-image:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;border:0!important;border-bottom:1px solid var(--sp-border)!important;box-sizing:border-box!important;cursor:pointer!important}
    ${D} ul.gongul:hover{background:var(--sp-bg-hover)!important;background-image:none!important}
    ${D} ul.gongul li:empty{display:none!important}
    ${D} ul.gongul li,${D} ul.gongul li.normal,${D} ul.gongul li.active{position:static!important;top:auto!important;bottom:auto!important;float:none!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;line-height:1!important;display:inline-flex!important;align-items:center!important;flex-shrink:0!important;white-space:nowrap!important;word-break:keep-all!important}
    ${D} ul.gongul li a.lin,${D} ul.gongul li a.lin:link,${D} ul.gongul li a.lin:visited{position:static!important;top:auto!important;bottom:auto!important;display:inline-flex!important;align-items:center!important;gap:8px!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;background:transparent!important;background-image:none!important;color:var(--sp-text-secondary)!important;font-size:12.5px!important;font-weight:500!important;line-height:1.2!important;white-space:nowrap!important;word-break:keep-all!important;flex-shrink:0!important;text-decoration:none!important}
    ${D} ul.gongul li a.lin:hover{text-decoration:none!important;color:var(--sp-text-title)!important}
    ${D} ul.gongul li.active a.lin,${D} ul.gongul li.active a.lin:link,${D} ul.gongul li.active a.lin:visited{padding:0!important;color:var(--sp-text-heading)!important;font-weight:600!important}
    ${D} ul.gongul li.active a.lin::before{content:""!important;width:6px!important;height:6px!important;border-radius:50%!important;background:var(--sp-accent)!important;flex-shrink:0!important}
    ${D}[data-sp-ann-collapsed="1"] ul.gongul li.active a.lin::after{content:"已收起"!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;height:18px!important;padding:0 8px!important;border:0!important;border-radius:999px!important;background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-size:11px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;word-break:keep-all!important;flex-shrink:0!important;box-sizing:border-box!important}
    ${D} .gonggao #tab_1,${D} .gonggao #tab_2{padding:12px 16px!important}

    /* 用户中心 u.php 首帧直出暗色卡片与分栏适配（0ms 防白闪） */
    ${D} #u-wrap{background:var(--sp-bg-surface)!important;background-image:none!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:12px 0!important;color:var(--sp-text-primary)!important;box-sizing:border-box!important}
    ${D} #u-wrap2{background:transparent!important;background-image:none!important;padding:0 12px!important;box-sizing:border-box!important}
    ${D} #u-sidebar{width:196px!important;box-sizing:border-box!important}
    ${D} #u-content{width:calc(100% - 212px)!important;box-sizing:border-box!important}
    ${D} #u-contentmain{width:calc(100% - 200px)!important;box-sizing:border-box!important}
    ${D} #u-contentside{width:180px!important;border-left:1px solid var(--sp-border)!important;padding-left:14px!important;box-sizing:border-box!important}
    ${D} #u-portrait{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important}
    ${D} #u-top-nav li a,${D} #u-top-nav li a:link,${D} #u-top-nav li a:visited{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border)!important;border-radius:6px 6px 0 0!important}
    ${D} #u-top-nav li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
    ${D} #u-top-nav li.current a,${D} #u-top-nav li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border-color:var(--sp-accent)!important;font-weight:600!important}
    ${D} .u-h5{background:transparent!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-heading)!important;padding-bottom:4px!important}
    ${D} .u-h5 span,${D} .u-h5 .r{background:transparent!important;color:var(--sp-text-heading)!important}
    ${D} .feed-list,${D} .article-list{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-secondary)!important}
    ${D} .link1,${D} a.link1{color:var(--sp-text-primary)!important}
    ${D} .u-table td,${D} .u-table th{border-bottom:1px solid var(--sp-border-row)!important;color:var(--sp-text-secondary)!important}
    ${D} .u-table2{border:1px solid var(--sp-border)!important;border-radius:6px!important}
    ${D} .u-table2 td:hover,${D} .u-table2 td.current{background:var(--sp-bg-hover)!important}

    /* 设置中心 profile.php 与短消息 message.php 首帧直出暗色卡片（0ms 防白屏） */
    ${D} #set-wrap{background:transparent!important;color:var(--sp-text-primary)!important}
    ${D} #set-side-wrap,${D} #set-content,${D} #set-content-wrap{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important;border-radius:10px!important}
    ${D} #set-content{border:1px solid var(--sp-border)!important;overflow:hidden!important}
    ${D} #set-content-wrap{border:0!important;padding:14px 16px!important}
    ${D} #set-side-wrap{border:1px solid var(--sp-border)!important;overflow:hidden!important}
    ${D} .set-h2{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;height:32px!important;line-height:32px!important;padding:0 12px!important;font-weight:600!important}
    ${D} .color8{color:var(--sp-text-heading)!important}
    ${D} #set-menu{padding:8px!important;margin:0!important}
    ${D} #set-menu li{padding:0!important;margin:2px 0!important}
    ${D} #set-menu li a,${D} #set-menu li a:link,${D} #set-menu li a:visited{display:block!important;padding:6px 10px!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;text-decoration:none!important}
    ${D} #set-menu li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important}
    ${D} #set-menu li.current a,${D} #set-menu li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-weight:600!important}
    ${D} .set-tab-table{background:var(--sp-bg-header-end)!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;border-radius:8px 8px 0 0!important}
    ${D} .set-tab-table td{background:transparent!important;border-color:var(--sp-border)!important;color:var(--sp-text-secondary)!important;padding:6px 14px!important}
    ${D} .set-tab-table td.current{background:var(--sp-accent-soft)!important;border-color:var(--sp-border)!important}
    ${D} .set-tab-table td.current a{color:var(--sp-accent)!important;font-weight:600!important}
    ${D} .set-tab-box{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-top:0!important;border-radius:0 0 8px 8px!important;padding:10px 14px!important}
    ${D} .set-table2 td{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-primary)!important}
    ${D} .face{background:var(--sp-bg-alt)!important;border-radius:6px!important;padding:4px!important}
    ${D} .face img{border-color:var(--sp-border)!important;border-radius:4px!important}
    ${D} .li{border-bottom-color:var(--sp-border)!important}

    /* 搜索页 search.php 表单卡片居中精修、双栏左对齐排版与搜索结果优化 */
    ${D}[data-sp-path="search"] .t[data-sp-search-card="1"],${SF}>.t{width:100%!important;max-width:920px!important;margin:12px auto!important;box-sizing:border-box!important}
    ${SF}>.t>table{width:100%!important;table-layout:fixed!important}
    ${SF} tr.tr2{display:none!important}
    ${SF} tr.tr3:hover,${SF} tr.tr3:hover>td,${SF} tr.tr3:hover>th{background:var(--sp-bg-surface)!important}
    ${SF} tr.tr3.s5>td{padding:12px 20px 4px!important;border-bottom:0!important;color:var(--sp-accent)!important;font-size:12.5px!important;font-weight:600!important;line-height:1.4!important;text-align:left!important}
    ${SF} tr.tr3:not(.s5)>td,${SF} tr.tr3:not(.s5)>th,${SF} tr.tr1>td,${SF} tr.tr1>th{padding:14px 20px!important;line-height:1.75!important;vertical-align:top!important;text-align:left!important;font-weight:400!important;color:var(--sp-text-primary)!important;box-sizing:border-box!important}
    ${SF} tr.tr3.s5+tr.tr3>td,${SF} tr.tr3.s5+tr.tr3>th{padding-top:6px!important}
    ${SF} tr.tr3:not(.s5)>th:not([colspan]),${SF} tr.tr3:not(.s5)>td:not([colspan]){width:50%!important}
    ${SF} tr.tr3>th:not([colspan]) input[type="text"],${SF} tr.tr3>th:not([colspan]) input.input{display:block!important;width:100%!important;max-width:410px!important;height:34px!important;margin:6px 0 8px!important;padding:0 12px!important;font-size:13px!important;box-sizing:border-box!important}
    ${SF} tr.tr3>th:not([colspan]) select:not([multiple]):not([size]){display:block!important;width:100%!important;max-width:340px!important;height:34px!important;margin:6px 0 2px!important;padding:0 10px!important;font-size:12.5px!important;box-sizing:border-box!important}
    ${SF} input[type="text"],${SF} input.input{min-width:220px!important;height:34px!important;padding:0 12px!important;font-size:13px!important;box-sizing:border-box!important}
    ${SF} input[type="text"]:focus,${SF} input.input:focus{box-shadow:0 0 0 2px var(--sp-accent-soft)!important}
    ${SF} select:not([multiple]):not([size]){height:32px!important;min-width:150px!important;padding:0 10px!important;margin-right:10px!important;font-size:12.5px!important;vertical-align:middle!important}
    ${SF} select[multiple],${SF} select[size]:not([size="1"]){height:auto!important;min-height:210px!important;max-height:300px!important;width:min(100%,440px)!important;padding:6px!important;font-size:12.5px!important;line-height:1.7!important;border-radius:8px!important}
    ${SF} select[multiple] option,${SF} select[size] option{padding:4px 8px!important;border-radius:4px!important}
    ${SF} input[type="radio"],${SF} input[type="checkbox"]{margin:0 5px 0 16px!important;vertical-align:-2px!important}
    ${SF} input[type="radio"]:first-child,${SF} input[type="checkbox"]:first-child,${SF} input[type="text"]+input[type="radio"],${SF} br+input[type="radio"],${SF} br+input[type="checkbox"]{margin-left:0!important}
    ${SF} input:disabled{opacity:.45!important;cursor:not-allowed!important}
    ${SF}>div[style*="text-align"]{display:flex!important;align-items:center!important;justify-content:center!important;gap:14px!important;max-width:920px!important;margin:16px auto 28px!important}
    ${SF} input[type="submit"],${SF} input[type="reset"],${SF} button[type="submit"],${SF} .btn{height:36px!important;min-width:132px!important;padding:0 26px!important;margin:0!important;font-size:13px!important;font-weight:600!important;line-height:34px!important;border-radius:7px!important;box-sizing:border-box!important}
    ${SF} input[type="reset"]{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important}
    ${SF} input[type="reset"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    ${D}[data-sp-path="search"] tr.tr3>td.y-style,${D}[data-sp-path="search"] tr.tr3>td.f10{white-space:nowrap!important;font-variant-numeric:tabular-nums}

    /* 卡片化模块容器与 u.php/子页首帧暗色兜底 */
    ${D} :where(#u-body,.u-main,.u-side,.u-box,.bgA,.bgB,.boxA,.boxB,.contentA,.contentB,.sideB,.tabA){background-color:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
    ${D} .t,${D} .t2,${D} .t4,${D} .t5,${D} .t_b{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;color:var(--sp-text-primary)!important;overflow:visible!important;box-sizing:border-box!important}
    ${D} .t3{background:transparent!important;border:0!important;margin:8px auto!important;overflow:visible!important}
    ${D} .t3 table{border-collapse:collapse!important;background:transparent!important}
    ${D} .t3 td{vertical-align:middle!important;border:0!important}
    ${D} .t>table,${D} .t2>table,${D} .t4>table,${D} .t5>table{border-collapse:collapse!important;border-spacing:0!important;background:transparent!important;border:0!important}
    ${D} .t>table>tbody>tr:first-child>th.h,${D} .t>table>tbody>tr:first-child>td.h,${D} .t>h2.h{border-top-left-radius:9px!important;border-top-right-radius:9px!important}
    ${D} .t>table>tbody:last-child>tr:last-child>td:first-child,${D} .t>table>tbody:last-child>tr:last-child>th:first-child,${D} .t5>table>tbody:last-child>tr:last-child>td:first-child,${D} .t5>table>tbody:last-child>tr:last-child>th:first-child{border-bottom-left-radius:9px!important}
    ${D} .t>table>tbody:last-child>tr:last-child>td:last-child,${D} .t>table>tbody:last-child>tr:last-child>th:last-child,${D} .t5>table>tbody:last-child>tr:last-child>td:last-child,${D} .t5>table>tbody:last-child>tr:last-child>th:last-child{border-bottom-right-radius:9px!important}

    /* 分区标题栏 .h / .h2 */
    ${D} .h,${D} .h2,${D} .h3,${D} .head{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;font-weight:600!important;padding:8px 14px!important}
    ${D} .h a,${D} .h a:link,${D} .h a:visited,${D} .h2 a,${D} .h span,${D} .h span a,${D} .cfont,${D} a.cfont,${D} td.h2,${D} td.h2 b,${D} td.h2 a{color:var(--sp-text-heading)!important}
    ${D} div.h2{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;height:36px!important;min-height:36px!important;padding:0 14px!important;margin:0!important;line-height:1!important;border:1px solid var(--sp-border)!important;border-radius:10px 10px 0 0!important;box-sizing:border-box!important}
    ${D} div.h2+.t5{border-top:0!important;border-top-left-radius:0!important;border-top-right-radius:0!important}
    ${D} div.h2>.fl{float:none!important;display:inline-flex!important;align-items:center!important;gap:8px!important;font-size:12.5px!important;font-weight:600!important;line-height:1!important}
    ${D} div.h2>.fr{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin-left:auto!important;font-size:0!important;line-height:1!important}
    ${D} div.h2>.fr a{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} div.h2>.fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} .h a:hover,${D} a.cfont:hover{color:var(--sp-accent)!important}

    /* 分类筛选栏（thread.php） */
    ${D} .threadlist li a,${D} .threadlist li a:link,${D} .threadlist li a:visited{color:var(--sp-text-secondary)!important;background:transparent!important;border-color:transparent!important;border-radius:5px 5px 0 0!important}
    ${D} .threadlist li a:hover{color:var(--sp-text-title)!important;background:var(--sp-bg-hover)!important}
    ${D} .threadlist li.current a,${D} .threadlist li.current a:link{background:var(--sp-bg-surface)!important;color:var(--sp-accent)!important;border:1px solid var(--sp-border)!important;border-bottom:0!important;font-weight:600!important}
    ${D} .threadlist2 a{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important}

    /* 表格子标题 .tr2 */
    ${D} .tr2,${D} .tr2 td,${D} .tr2 th,${D} .tr4,${D} .tr4 td{background:var(--sp-bg-subheader)!important;color:var(--sp-text-muted)!important;border-bottom:1px solid var(--sp-border)!important;border-left:0!important;border-right:0!important;font-size:12px!important;padding:6px 12px!important}
    ${D} .tr2 .b{color:var(--sp-text-heading)!important;font-weight:600!important}

    /* 论坛行、单元格与悬停 */
    ${D} .f_one,${D} .t_one,${D} .r_one,${D} .tr1,${D} .tr1 td,${D} .tr1 th,${D} .tr3,${D} .tr3 td,${D} .tr3 th{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important}
    ${D} .tr3>td,${D} .tr3>th,${D} .tr5>td{border:0!important;border-bottom:1px solid var(--sp-border-row)!important;padding:7px 11px!important;vertical-align:middle!important}
    ${D} tbody>tr.tr3:last-child>td,${D} tbody>tr.tr3:last-child>th{border-bottom:0!important}
    ${D} .f_two,${D} .t_two,${D} .r_two,${D} .user-info,${D} .user-infoWrap,${D} .user-infoWraptwo{background:var(--sp-bg-alt)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
    ${D} .user-info .co{background-image:none!important}
    ${D} .t5 .r_two{border-right:1px solid var(--sp-border)!important}
    ${D} .z .tr3:hover,${D} tr.tr3:hover,${D} .z .tr3:hover>td,${D} .z .tr3:hover>th,${D} tr.tr3:hover>td,${D} tr.tr3:hover>th{background:var(--sp-bg-hover)!important}

    /* 板块帖子列表行高、列宽与超长特殊字符轻量裁剪（零 GPU clip-path） */
    ${D} table#ajaxtable tr.tr3>td,${D} table#ajaxtable tr.tr3>th{padding:6px 10px!important;vertical-align:middle!important}
    ${D} table#ajaxtable tr.tr3>td:first-child{width:34px!important;padding:6px 4px 6px 10px!important;text-align:center!important}
    ${D} table#ajaxtable td[id^="td_"]{line-height:1.5!important;overflow:clip!important}
    ${D} table#ajaxtable td[id^="td_"] h3{display:inline!important;margin:0!important;padding:0!important;font-size:13.5px!important;line-height:1.5!important}
    ${D} table#ajaxtable td[id^="td_"] img{margin-left:5px!important;vertical-align:-2px!important}
    ${D} table#ajaxtable td.tal.y-style{width:118px!important;line-height:1.38!important;white-space:nowrap!important}
    ${D} table#ajaxtable td.y-style.f10{width:84px!important;text-align:center!important;white-space:nowrap!important;font-variant-numeric:tabular-nums}
    ${D} table#ajaxtable td.y-style:last-child{width:142px!important;line-height:1.38!important;white-space:nowrap!important}
    ${D} table#ajaxtable tr.tr3 a.s8,${D} table#ajaxtable tr.tr3 a.s8:link,${D} table#ajaxtable tr.tr3 a.s8:visited{display:inline-block!important;padding:0 6px!important;margin-right:4px!important;border-radius:4px!important;background:rgba(147,168,200,.12)!important;color:var(--sp-link-soft)!important;font-size:11px!important;line-height:1.65!important;vertical-align:middle!important}
    ${D} table#ajaxtable tr.tr3 a.s8:hover{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} table#ajaxtable tr.tr2>td.tac{font-weight:600!important;letter-spacing:.08em!important;color:var(--sp-text-secondary)!important;padding:7px 12px!important}

    /* 图墙模式（thread_new.php：#wall / #thread_img / ul.stream 宽屏自适应暗黑卡片网格） */
    ${D} #wall,${D} #thread_img,${D} #thread_img .dcsns-content{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
    ${D} #wall{margin:10px 0 14px!important}
    ${D} #wall ul.stream{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(215px,1fr))!important;gap:12px!important;width:100%!important;height:auto!important;margin:0 0 12px!important;padding:0!important;list-style:none!important;box-sizing:border-box!important}
    ${D} #wall ul.stream>li{float:none!important;position:relative!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;overflow:hidden!important;box-shadow:0 2px 8px rgba(0,0,0,.22)!important;transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease!important;box-sizing:border-box!important}
    ${D} #wall ul.stream>li:hover{border-color:var(--sp-accent)!important;box-shadow:0 8px 22px rgba(0,0,0,.38)!important;transform:translateY(-2px)!important}
    ${D} #wall ul.stream>li>.inner{display:flex!important;flex-direction:column!important;height:100%!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
    ${D} #wall ul.stream>li .clear{display:none!important}
    ${D} #wall ul.stream>li .section-text{order:1!important;display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;gap:4px 8px!important;margin:0!important;padding:0!important;background:transparent!important}
    ${D} #wall ul.stream>li .section-text>div{order:-1!important;flex:0 0 100%!important;width:100%!important;height:230px!important;margin:0!important;padding:0!important;background:var(--sp-bg-input)!important;border-bottom:1px solid var(--sp-border-row)!important;overflow:hidden!important;display:flex!important;align-items:center!important;justify-content:center!important}
    ${D} #wall ul.stream>li .section-text>div>a{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;overflow:hidden!important}
    ${D} #wall ul.stream>li .section-text>div img{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;margin:0!important;padding:0!important;border:0!important;object-fit:contain!important;background:transparent!important}
    ${D} #wall ul.stream>li .section-text>div img[src*="noimageavailble_icon"],${D} img[src*="noimageavailble_icon"]{content:url("${ICON_SVGS.wall_no_cover}")!important;width:140px!important;height:140px!important;object-fit:contain!important;opacity:.92!important;filter:none!important;background:transparent!important}
    ${D} #wall ul.stream>li .section-text>div img[data-sp-img-fallback="wall-cover"]{width:140px!important;height:140px!important;object-fit:contain!important;opacity:.92!important;filter:none!important}
    ${D} #wall ul.stream>li .section-text>span{float:none!important;display:inline-flex!important;align-items:center!important;margin:6px 0 0!important;padding:0 10px!important;font-size:11.5px!important;line-height:1.4!important;color:var(--sp-text-muted)!important;font-variant-numeric:tabular-nums;filter:none!important}
    ${D} #wall ul.stream>li .section-text>span:first-child{padding-right:0!important}
    ${D} #wall ul.stream>li .section-text>span:first-child a{display:inline-flex!important;align-items:center!important;height:20px!important;padding:0 7px 0 4px!important;border-radius:4px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:11px!important;line-height:1!important;text-decoration:none!important;cursor:pointer!important}
    ${D} #wall ul.stream>li .section-text>span:first-child a:hover{border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    ${D} #wall ul.stream>li .section-title{order:2!important;flex:1 1 auto!important;position:relative!important;display:flex!important;align-items:flex-start!important;gap:6px!important;margin:0!important;padding:8px 10px 10px!important;font-size:13px!important;line-height:1.48!important;background:transparent!important;border:0!important;word-break:break-word!important}
    ${D} #wall ul.stream>li .section-title>a,${D} #wall ul.stream>li .section-title>a:link{flex:1 1 auto!important;min-width:0!important;display:-webkit-box!important;-webkit-line-clamp:3!important;-webkit-box-orient:vertical!important;overflow:hidden!important;color:var(--sp-text-title)!important;font-weight:500!important;text-decoration:none!important}
    ${D} #wall ul.stream>li .section-title>a:visited{color:var(--sp-text-secondary)!important}
    ${D} #wall ul.stream>li .section-title>a:hover{color:var(--sp-accent)!important;text-decoration:underline!important}
    ${D} #wall ul.stream>li .section-intro{order:3!important;position:relative!important;margin-top:auto!important;display:block!important;width:100%!important;padding:6px 10px!important;background:var(--sp-bg-alt)!important;background-color:var(--sp-bg-alt)!important;border-top:1px solid var(--sp-border-row)!important;filter:none!important;box-sizing:border-box!important}
    ${D} #wall ul.stream>li .section-intro table{width:100%!important;border-collapse:collapse!important;background:transparent!important;border:0!important;margin:0!important}
    ${D} #wall ul.stream>li .section-intro td{padding:0!important;border:0!important;background:transparent!important;color:var(--sp-text-muted)!important;font-size:11.5px!important;line-height:1.4!important;vertical-align:middle!important;white-space:nowrap!important}
    ${D} #wall ul.stream>li .section-intro td:first-child{overflow:hidden!important;text-overflow:ellipsis!important;max-width:130px!important}
    ${D} #wall ul.stream>li .section-intro td:last-child{text-align:right!important;font-variant-numeric:tabular-nums}
    ${D} #wall ul.stream>li .section-intro a.bl{color:var(--sp-link-soft)!important;text-decoration:none!important}
    ${D} #wall ul.stream>li .section-intro a.bl:hover{color:var(--sp-accent)!important;text-decoration:underline!important}

    /* 首页空版主列折叠与统计数字防折行 */
    ${D} #content td[style*="140px"]{width:1%!important;min-width:0!important;max-width:110px!important;padding-left:8px!important;padding-right:8px!important;white-space:nowrap!important;color:var(--sp-text-secondary)!important}
    ${D} table[data-sp-empty-mod="1"] tr.tr2>td:last-child,${D} table[data-sp-empty-mod="1"] tr.tr2>th:last-child,${D} table[data-sp-empty-mod="1"] tr.tr3>td:last-child{display:none!important}
    ${D} .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>th:nth-last-child(2),${D} .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>td:nth-last-child(2){border-bottom-right-radius:9px!important}
    ${D} #content tr.tr3>td.f10.e{width:1%!important;white-space:nowrap!important;text-align:center!important;padding:7px 14px!important;font-variant-numeric:tabular-nums}
    ${D} #content tr.tr3>td.icon{width:48px!important;padding:7px 8px 7px 12px!important;text-align:center!important}
    ${D} #content tr.tr3>th:nth-last-child(2){min-width:220px}
    ${D} .t5.t_one{padding:10px 16px!important;margin:12px auto!important}

    /* 首页底部「论坛相关 / 友情链接 / 在线用户」现代化卡片与胶囊标签 */
    ${D} #cate_info tr.tr2>td{padding:7px 14px!important;font-weight:600!important;color:var(--sp-text-secondary)!important}
    ${D} #cate_info tr.tr3:hover,${D} #cate_info tr.tr3:hover>th,${D} #cate_info tr.tr3:hover>td{background:var(--sp-bg-surface)!important}
    ${D} #cate_info tr.tr3>th.f_one{padding:10px 14px!important;font-weight:400!important;text-align:left!important}
    ${D} #cate_info .fl{float:left!important;margin-right:12px!important;padding:2px 4px!important;line-height:0!important;border-radius:6px!important;border:1px solid var(--sp-border)!important;background:var(--sp-bg-alt)!important;overflow:hidden!important}
    ${D} #cate_info .fl a{display:block!important;line-height:0!important}
    ${D} #cate_info .fl img,${D} #cate_info img[width="88"]{filter:invert(1) hue-rotate(180deg) brightness(.94) contrast(1.06)!important;mix-blend-mode:lighten!important;border:0!important;border-radius:0!important;display:block!important}
    ${D} #cate_info .fl+div{display:flex!important;flex-direction:column!important;justify-content:center!important;min-height:37px!important;gap:3px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.3!important}
    ${D} #cate_info .fl+div br{display:none!important}
    ${D} #cate_info .fl+div a{color:var(--sp-text-title)!important;font-weight:600!important;font-size:13px!important;line-height:1.25!important;align-self:flex-start!important}
    ${D} #cate_info tr.tr3>th[height],${D} #cate_info th[data-sp-friend-links="1"]{padding:10px 14px!important;line-height:1.6!important;font-size:0!important}
    ${D} #cate_info tr.tr3>th[height] a,${D} #cate_info th[data-sp-friend-links="1"] a,${D} #cate_info th[data-sp-friend-links="1"] a:visited{display:inline-flex!important;align-items:center!important;height:26px!important;padding:0 10px!important;margin:3px 6px 3px 0!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-link-soft)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
    ${D} #cate_info tr.tr3>th[height] a:hover,${D} #cate_info th[data-sp-friend-links="1"] a:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} #cate_info tr.tr3>td.f_one.tal{padding:10px 14px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.8!important}
    ${D} #cate_info tr.tr3>td.f_one.tal img{margin:0 4px 0 14px!important;vertical-align:-3px!important}
    ${D} #cate_info tr.tr3>td.f_one.tal img:first-child{margin-left:0!important}

    /* 标题、链接与语义色分层 */
    ${D} tr.tr3 h2 a,${D} tr.tr3 h2 a:link,${D} tr.tr3 h3 a,${D} tr.tr3 h3 a:link,${D} a[id^="fn_"],${D} a[id^="fn_"]:link,${D} a[id^="fn_"]:visited,${D} a[id^="a_ajax_"],${D} a[id^="a_ajax_"]:link,${D} a.subject,${D} a.subject:link{color:var(--sp-text-title)!important;font-weight:500}
    ${D} tr.tr3 div h3 a,${D} tr.tr3 div h3 a:link,${D} tr.tr3 div h3 a:visited{color:var(--sp-link-soft)!important;font-weight:400!important}
    ${D} tr.tr3 h2 a:hover,${D} tr.tr3 h3 a:hover,${D} a[id^="fn_"]:hover,${D} a[id^="a_ajax_"]:hover,${D} a.subject:hover{color:var(--sp-accent)!important}
    ${D} a[id^="a_ajax_"]:visited,${D} a.subject:visited{color:var(--sp-text-secondary)!important}
    ${D} tr.tr3 li a,${D} tr.tr3 li a:link,${D} tr.tr3>td.tal.y-style.e>a,${D} tr.tr3>td.tal.y-style.e>a:link{color:var(--sp-text-primary)!important}
    ${D} tr.tr3>td.tal.y-style.e{line-height:1.85!important;color:var(--sp-text-muted)!important}
    ${D}[data-sp-path="index"] #main>.bdbA~.t tr.tr3>td.tal.y-style.e{height:126px!important;vertical-align:top!important;box-sizing:border-box!important}
    html[data-sp-dark="0"][data-sp-path="index"] #main>.bdbA~.t tr.tr3>td.tal.y-style.e{height:86px!important;vertical-align:top!important;box-sizing:border-box!important}
    ${D} tr.tr3 li a:hover,${D} tr.tr3>td.tal.y-style.e>a:hover{color:var(--sp-accent)!important}
    ${D} .h1,${D} h1#subject_tpc{color:var(--sp-text-title)!important;font-weight:600!important}
    ${D} .tpc_content,${D} .f14{color:var(--sp-text-primary)!important;line-height:1.75!important}
    ${D} img[src*="/post/smile/"],${D} #smiliebox img{border-radius:6px!important;vertical-align:middle!important}
    ${D} .tiptop{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;gap:8px!important;height:36px!important;min-height:36px!important;line-height:1!important;padding:0 2px!important;margin:0 16px 12px!important;color:var(--sp-text-secondary)!important;border-bottom:1px solid var(--sp-border-row)!important;overflow:visible!important;box-sizing:border-box!important}
    ${D} .tiptop>.fl,${D} .tiptop>span{float:none!important;display:inline-flex!important;align-items:center!important;gap:4px!important;margin:0!important;padding:0!important;line-height:1!important;white-space:nowrap!important}
    ${D} .tiptop .fr{order:99!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0 0 0 auto!important;padding:0!important;line-height:1!important;overflow:visible!important;flex-shrink:0!important}
    ${D} .tiptop a{margin:0!important;line-height:1!important}
    ${D} .tiptop .dropdown{display:inline-flex!important;align-items:center!important;position:relative!important}
    ${D} .tipad{display:flex!important;align-items:center!important;justify-content:space-between!important;min-height:38px!important;margin:16px 16px 0!important;padding:8px 2px 10px!important;color:var(--sp-text-secondary)!important;border-top:1px solid var(--sp-border-row)!important;box-sizing:border-box!important}
    ${D} .tipad .content-dropB{display:none!important}
    ${D} .tipad .readbot{order:1!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:8px!important;margin:0!important;padding:0!important;list-style:none!important}
    ${D} .tipad .fr{order:2!important;float:none!important;display:inline-flex!important;align-items:center!important;margin:0 0 0 auto!important;padding:0!important}
    ${D} .smalltxt,${D} .f10,${D} .f9,${D} .gray,${D} .gray2,${D} .gray3,${D} .signature{color:var(--sp-text-secondary)!important}
    ${D} .sigline{background-image:none!important;border-top:1px dashed var(--sp-border)!important}
    ${D} .readbot li{float:none!important;display:inline-flex!important;align-items:center!important;width:auto!important;height:auto!important;padding:0!important;margin:0!important;border:0!important}
    ${D} .readbot li a,${D} .tipad .fr a{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
    ${D} .readbot li a:hover,${D} .tipad .fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} .dig,${D} .down{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
    ${D} .smalltxt a,${D} .f10 a,${D} .gray a,${D} .gray2 a,${D} .gray3 a,${D} .a2,${D} .a2:link,${D} #footer a{color:var(--sp-link-soft)!important}
    ${D} .black{color:var(--sp-text-primary)!important}
    ${[1, 2, 3, 4, 5, 6, 7].map((n) => `${D} .s${n},${D} a.s${n},${D} .s${n} a{color:var(--sp-s${n})!important}`).join('\n')}
    ${D} .s8,${D} a.s8,${D} .s8 a,${D} .link5{color:var(--sp-s8)!important}

    /* 引用、售价/隐藏内容、代码、提示、剧透与弹窗（.quote 头部与 .blockquote 正文无缝融合为一体化卡片，彻底消除按钮压字） */
    ${D} .quote{width:100%!important;max-width:780px!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 12px!important;background:var(--sp-bg-header)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px 8px 0 0!important;padding:9px 14px!important;margin:12px 0 0 0!important;font-size:13px!important;font-weight:500!important;line-height:1.5!important}
    ${D} .quote>span,${D} .quote .s3,${D} .quote .f12{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px 10px!important;font-size:13px!important;line-height:1.5!important;margin:0!important;padding:0!important;position:static!important;float:none!important}
    ${D} .quote>span:only-child{width:100%!important}
    ${D} .quote button,${D} .quote input[type="button"],${D} .quote input[type="submit"],${D} .quote .btn,${D} .quote .btn2,${D} .quote .abtn{position:static!important;float:none!important;margin:0 0 0 auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;height:28px!important;line-height:1!important;padding:0 14px!important;border-radius:6px!important;font-size:12.5px!important;font-weight:600!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;white-space:nowrap!important;box-sizing:border-box!important;cursor:pointer!important}
    ${D} .quote button:hover,${D} .quote input[type="button"]:hover,${D} .quote input[type="submit"]:hover,${D} .quote .btn:hover,${D} .quote .btn2:hover,${D} .quote .abtn:hover{background:#1d4ed8!important;border-color:#60a5fa!important}
    ${D} blockquote,${D} .blockquote,${D} .blockquote2,${D} .blockquote3{width:100%!important;max-width:780px!important;box-sizing:border-box!important;background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px!important;padding:11px 14px!important;margin:10px 0 12px 0!important;font-size:13px!important;line-height:1.65!important}
    ${D} .quote+blockquote,${D} .quote+.blockquote,${D} .quote+.blockquote2,${D} .quote+.blockquote3{border-top:0!important;border-top-left-radius:0!important;border-top-right-radius:0!important;margin-top:0!important}
    ${D} .quote2{background:transparent!important;background-image:none!important;border:0!important;padding:4px 6px!important;color:var(--sp-text-secondary)!important;font-size:13px!important;line-height:1.6!important}
    ${D} .blockquote2 ol li{background:var(--sp-bg-code)!important;border-left-color:var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
    ${D} pre,${D} code,${D} .code{background:var(--sp-bg-code)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
    ${D} .tips,${D} .tip,${D} .sell,${D} .f_sell,${D} .hide,${D} fieldset{background:var(--sp-bg-tip)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-tip)!important;border-radius:8px!important}
    ${D} fieldset#smiliebox{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important}
    ${D} #smiliebox #menu_show{background:transparent!important;border:0!important;box-shadow:none!important}
    ${D} legend{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border)!important;padding:2px 10px!important;border-radius:4px!important}

    /* 发帖页 post.php 编辑器暗黑 UI、标题框修整、顶栏单行合并与放大重排工具栏 */
    ${D} [data-sp-title-row="1"]{height:auto!important;margin:10px 0 8px 205px!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important}
    ${D} div.input[data-sp-title-wrap="1"],${D} [data-sp-title-wrap="1"]{float:none!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;width:100%!important;max-width:100%!important;height:auto!important;flex:1 1 auto!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important}
    ${D} [data-sp-title-wrap="1"]>span:not(.sp-title-wc){float:none!important;padding:0!important;margin:0!important;display:inline-flex!important;align-items:center!important;flex-shrink:0!important}
    ${D} [data-sp-title-wrap="1"] select{width:auto!important;min-width:108px!important;height:36px!important;padding:0 10px!important;margin:0!important;font-size:13px!important;border-radius:7px!important;box-sizing:border-box!important}
    ${D} [data-sp-title-wrap="1"] input[name="atc_title"],${D} form[name="FORM"] input[name="atc_title"]{flex:1 1 auto!important;width:100%!important;max-width:100%!important;height:36px!important;padding:0 12px!important;margin:0!important;font-size:14px!important;background:var(--sp-bg-input)!important;color:var(--sp-text-title)!important;border:1px solid var(--sp-border-strong)!important;border-radius:7px!important;box-sizing:border-box!important}
    ${D} [data-sp-title-wrap="1"] input[name="atc_title"]:focus,${D} form[name="FORM"] input[name="atc_title"]:focus{border-color:var(--sp-accent)!important;box-shadow:0 0 0 2px var(--sp-accent-soft)!important}
    ${D} #editor-main,${D} .editor-mwidth,${D} #editor-side,${D} #post-option,${D} #attach{background:transparent!important;color:var(--sp-text-primary)!important}
    ${D} #menu_editor{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important}
    ${D} #editor-side{margin-top:10px!important}
    ${D} #editor-content{position:relative!important;display:block!important;width:100%!important;padding:34px 0 0!important;margin:10px 0 0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
    ${D} #editor-tab{position:absolute!important;top:4px!important;left:0!important;right:auto!important;bottom:auto!important;float:none!important;display:inline-flex!important;align-items:flex-end!important;gap:6px!important;width:auto!important;height:30px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;z-index:3!important}
    ${D} #editor-tab span{position:static!important;float:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;width:auto!important;height:30px!important;padding:0 16px!important;margin:0!important;background:var(--sp-bg-alt)!important;background-image:none!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border)!important;border-bottom:0!important;border-radius:7px 7px 0 0!important;font-size:12.5px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;box-sizing:border-box!important;cursor:pointer!important}
    ${D} #editor-tab span:hover{color:var(--sp-text-title)!important;background:var(--sp-bg-hover)!important}
    ${D} #editor-tab span.buttonPressed{height:31px!important;background:var(--sp-bg-header)!important;color:var(--sp-accent)!important;border-color:var(--sp-border-strong)!important;border-right-width:1px!important;font-weight:600!important;margin-bottom:-1px!important;position:relative!important;z-index:4!important}
    ${D} #editor-tool{position:absolute!important;top:4px!important;right:0!important;left:auto!important;bottom:auto!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;width:auto!important;height:30px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;z-index:3!important}
    ${D} #editor-tool span{float:none!important;display:inline-flex!important;height:auto!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important}
    ${D} #editor-tool span a{display:inline-flex!important;align-items:center!important;height:26px!important;padding:0 10px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important;text-decoration:none!important;cursor:pointer!important;box-sizing:border-box!important}
    ${D} #editor-tool span a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${EB}{display:block!important;width:100%!important;float:none!important;clear:both!important;position:relative!important;z-index:1!important;height:auto!important;min-height:44px!important;background:var(--sp-bg-header)!important;background-image:none!important;border:1px solid var(--sp-border-strong)!important;border-bottom:1px solid var(--sp-border)!important;border-radius:0 8px 0 0!important;padding:10px 88px 10px 12px!important;box-sizing:border-box!important}
    ${EB}>div:first-child{position:absolute!important;right:12px!important;bottom:11px!important;height:28px!important;display:inline-flex!important;align-items:center!important;gap:6px!important;z-index:2!important}
    ${EB}>div:last-child{display:flex!important;flex-wrap:wrap!important;align-items:center!important;row-gap:0!important;column-gap:3px!important;padding:0!important;margin:0!important;width:100%!important;box-sizing:border-box!important}
    ${EB} .fl{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;width:auto!important;height:30px!important;padding:0 10px 0 0!important;margin:0 4px 0 0!important;border-right:1px solid var(--sp-border)!important;overflow:visible!important}
    ${EB} span.select{float:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;width:auto!important;height:28px!important;padding:0 10px!important;margin:0!important;background:var(--sp-bg-elevated)!important;background-image:none!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;color:var(--sp-text-primary)!important;font-size:12.5px!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important;box-sizing:border-box!important}
    ${EB} span.select img{display:block!important;margin:0!important;flex-shrink:0!important}
    ${EB} span.select:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-text-title)!important}
    ${EB} #wy_fontname>span{float:none!important;display:inline-flex!important;align-items:center!important;background-image:url("${ICON_SVGS.menu_down}")!important;background-position:right center!important;background-repeat:no-repeat!important;padding-right:16px!important;margin-right:0!important;line-height:1!important;color:var(--sp-text-primary)!important}
    ${EB} span.editor-button,${EB} span.editor-button>div{display:contents!important}
    ${EB} i.sp-ed-break{flex-basis:100%!important;height:1px!important;background:var(--sp-border-row)!important;margin:7px 0!important;display:block!important}
    html[data-sp-dark="0"] #editor-button i.sp-ed-break{display:none!important}
    ${EB} :where(.editor-button span[id^="wy_"]){float:none!important;display:inline-block!important;width:18px!important;height:18px!important;margin:5px 6px!important;transform:scale(1.32)!important;transform-origin:center center!important;border-radius:4px!important;border:1px solid transparent!important;background-color:transparent!important;box-sizing:content-box!important;cursor:pointer!important}
    ${EB} :where(.editor-button span[id^="wy_"]:hover,.editor-button span[id^="wy_"].buttonHover){background-color:rgba(255,255,255,.12)!important;border-color:var(--sp-border-strong)!important}
    ${EB} :where(.editor-button span[id^="wy_"].buttonPressed){background-color:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.45)!important}
    ${EB} :where(.editor-button span[id^="wy_"].buttonDisabled){opacity:.36!important;cursor:default!important}
    ${EB} .editor-button span.separator{float:none!important;display:inline-block!important;align-self:center!important;background:var(--sp-border-strong)!important;background-image:none!important;width:1px!important;height:18px!important;margin:0 6px!important;padding:0!important;border:0!important;opacity:.75!important}
    ${EB} :is(${wyMono}){filter:invert(.88) hue-rotate(180deg) brightness(1.14)!important}
    ${EB} :is(${wyMono}):is(:hover,.buttonHover){background-color:rgba(0,0,0,.14)!important;border-color:rgba(0,0,0,.28)!important}
    ${EB} :is(${wyMono}).buttonPressed{background-color:rgba(0,40,100,.24)!important;border-color:rgba(0,55,130,.45)!important}
    ${EB} :is(#wy_insertimage,#wy_media,#wy_sale,#wy_quote,#wy_code,#wy_post,#wy_sell,#wy_createlink,#wy_unlink,#wy_setform){filter:brightness(1.14) contrast(1.06)!important}
    ${EB} img[src*="c_editor/resize_"]{width:16px!important;height:16px!important;padding:5px 6px!important;margin:0!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;box-sizing:content-box!important}
    ${EB} img[src*="c_editor/resize_"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important}
    ${D} #editor-content .wysiwyg,${D} .wysiwyg{display:block!important;width:100%!important;padding:0!important;background:var(--sp-bg-input)!important;border:1px solid var(--sp-border-strong)!important;border-top:0!important;border-radius:0 0 8px 8px!important;overflow:hidden!important;box-sizing:border-box!important}
    ${D} .wysiwyg textarea,${D} textarea#textarea.textareaie6{width:100%!important;background:var(--sp-bg-input)!important;color:var(--sp-text-primary)!important;border:0!important;border-radius:0!important;padding:12px 14px!important;font-size:13.5px!important;line-height:1.7!important;box-sizing:border-box!important}
    ${D} #htmlarea,${D} .wysiwyg .htmlarea,${D} #htmlarea iframe,${D} .wysiwyg iframe{width:100%!important;margin:0!important;padding:0!important;border:0!important;background:var(--sp-bg-input)!important;box-sizing:border-box!important}
    ${D} #htmlarea iframe,${D} .wysiwyg iframe{color-scheme:dark!important;vertical-align:top!important}
    ${D} #post-option span{display:inline-flex!important;align-items:center!important;gap:5px!important;min-height:26px!important;line-height:1.2!important;vertical-align:middle!important}
    ${D} tr.tr3 .editor-mwidth>div>div:not(#attsize){display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px!important;margin:5px 0!important}
    ${D} .editor-mwidth select,${D} #attach select{width:auto!important;min-width:108px!important;height:30px!important;padding:0 10px!important;font-size:12.5px!important;border-radius:6px!important;box-sizing:border-box!important}
    ${D} .editor-mwidth input[name="atc_rvrc"],${D} .editor-mwidth input[name="atc_money"]{width:78px!important;height:30px!important;padding:0 8px!important;box-sizing:border-box!important}
    ${D} #attach td{padding:8px 10px 8px 0!important;vertical-align:middle!important}
    ${D} #attach input[type="text"]{height:30px!important;padding:0 8px!important;box-sizing:border-box!important}
    ${D} #attach input[type="file"]{height:30px!important;padding:2px 8px 2px 3px!important;box-sizing:border-box!important}
    ${D} .editor-mwidth a.abtn3,${D} a[onclick*="flashAtt"]{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 10px!important;margin-left:8px!important;border-radius:5px!important;background:var(--sp-bg-elevated)!important;background-image:none!important;color:var(--sp-accent)!important;border:1px solid var(--sp-border-strong)!important;font-size:12px!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
    ${D} .editor-mwidth a.abtn3:hover,${D} a[onclick*="flashAtt"]:hover{background:var(--sp-accent-soft)!important;border-color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} form[name="FORM"] input[type="submit"][name="Submit"],${D} form[name="FORM"] a.btn3{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:36px!important;min-width:108px!important;padding:0 24px!important;margin:0 6px!important;font-size:13px!important;font-weight:600!important;line-height:1!important;border-radius:7px!important;vertical-align:middle!important;text-decoration:none!important;box-sizing:border-box!important;cursor:pointer!important}
    ${D} form[name="FORM"] a.btn3{background:var(--sp-bg-elevated)!important;background-image:none!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important}
    ${D} form[name="FORM"] a.btn3:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} .spoiler,${D} [data-sp-spoiler="1"]{background:var(--sp-spoiler-bg)!important;color:var(--sp-spoiler-bg)!important;border-radius:4px!important;padding:1px 4px!important}
    ${D} .spoiler:hover,${D} [data-sp-spoiler="1"]:hover{color:var(--sp-text-primary)!important}
    ${D} .blockBTN>div,${D} #peacemakerconfig>div,${D} .blackListPlan,${D} .dropdown-content,${D} .menu,${D} .pw_menu,${D} .popout,${D} #pw_menu,${D} #menu_show{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important}
    ${D} .menu .bor{border:0!important;padding:0!important;background:transparent!important}
    ${D} .menu .bor table,${D} .menu .bor td,${D} #pw_menu table,${D} #pw_menu td{background:transparent!important;color:var(--sp-text-primary)!important}
    ${D} .menu .face{background:var(--sp-bg-header)!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;border-radius:7px 7px 0 0!important;padding:6px 8px 0!important;height:28px!important;box-sizing:border-box!important;color:var(--sp-text-secondary)!important}
    ${D} .menu .face div{color:var(--sp-text-secondary)!important;background:transparent!important;background-image:none!important;border-radius:5px 5px 0 0!important;height:21px!important;line-height:21px!important;padding:0!important;box-sizing:border-box!important;font-size:12px!important}
    ${D} .menu .face div.lian{background:var(--sp-bg-surface)!important;background-image:none!important;color:var(--sp-accent)!important;font-weight:600!important}
    ${D} #showface,${D} #showgeneralface{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-radius:0 0 7px 7px!important;padding:6px!important;box-sizing:border-box!important}
    ${D} #ajax_guide{background-color:var(--sp-bg-tip)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-tip)!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important}
    ${D} #peacemakerconfig>div>div,${D} .blackListItem{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
    ${D} .dropdown-content a{color:var(--sp-text-primary)!important}
    ${D} .dropdown-content a:hover,${D} .menu li:hover,${D} .menu a:hover{background:var(--sp-bg-hover)!important}

    /* 投票帖投票卡片 .tt2（现代进度条、整行可点、领先项高亮、深浅色适配） */
    ${D} form[data-sp-poll-form="1"]{margin:0!important;padding:0!important}
    ${D} .tt2[data-sp-poll="1"]{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;margin:10px auto 14px!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important}
    ${D} .tt2[data-sp-poll="1"]>table{width:100%!important;border-collapse:collapse!important;border-spacing:0!important;background:transparent!important;border:0!important;table-layout:fixed!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h{padding:10px 16px!important;font-size:12.5px!important;font-weight:500!important;line-height:24px!important;color:var(--sp-text-secondary)!important;text-align:left!important;border:0!important;border-bottom:1px solid var(--sp-border)!important;border-radius:0!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h b{color:var(--sp-accent)!important;font-weight:700!important;padding:0 3px!important;font-variant-numeric:tabular-nums!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr{float:right!important;margin:0 0 0 12px!important;line-height:1!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:link,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:visited{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 10px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>td{background:var(--sp-bg-surface)!important;border:0!important;border-bottom:1px solid var(--sp-border-row)!important;padding:9px 16px!important;vertical-align:middle!important;box-sizing:border-box!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>th{width:34%!important;text-align:left!important;font-weight:400!important;padding-right:12px!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>td{width:66%!important;text-align:left!important;padding-left:12px!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]:hover>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]:hover>td{background:var(--sp-bg-hover)!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"] td a{color:var(--sp-link-soft)!important;font-size:12px!important}
    .tt2[data-sp-poll="1"] .sp-poll-opt{display:flex!important;align-items:center!important;gap:10px!important;width:100%!important;min-height:22px!important;margin:0!important;padding:2px 0!important;cursor:pointer!important;user-select:none!important;box-sizing:border-box!important}
    .tt2[data-sp-poll="1"] .sp-poll-opt-readonly{cursor:default!important}
    .tt2[data-sp-poll="1"] .sp-poll-opt input{margin:0!important;flex:0 0 auto!important;width:15px!important;height:15px!important;cursor:pointer!important}
    .tt2[data-sp-poll="1"] .sp-poll-opt-text{font-size:13.5px!important;line-height:1.45!important;word-break:break-word!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-opt-text{color:var(--sp-text-primary)!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-opt-text{color:var(--sp-text-title)!important;font-weight:500!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-opt input:checked+.sp-poll-opt-text{color:var(--sp-accent)!important;font-weight:600!important}
    .tt2[data-sp-poll="1"] .sp-poll-meter{display:flex!important;align-items:center!important;gap:14px!important;width:100%!important}
    .tt2[data-sp-poll="1"] .sp-poll-track{flex:1 1 auto!important;min-width:80px!important;height:10px!important;border-radius:999px!important;overflow:hidden!important;box-sizing:border-box!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-track{background:var(--sp-bg-input)!important;border:1px solid var(--sp-border)!important}
    html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-track{background:#e5e7eb!important;border:1px solid #d1d5db!important}
    .tt2[data-sp-poll="1"] .sp-poll-fill{height:100%!important;border-radius:999px!important;transition:width .24s ease!important}
    .tt2[data-sp-poll="1"] .sp-poll-fill[data-sp-nonzero="1"]{min-width:6px!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-fill{background:linear-gradient(90deg,#2b4c7e 0%,#4f83cc 100%)!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-fill{background:linear-gradient(90deg,#2459c9 0%,#58a6ff 100%)!important}
    html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-fill{background:linear-gradient(90deg,#60a5fa 0%,#3b82f6 100%)!important}
    html[data-sp-dark="0"] .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-fill{background:linear-gradient(90deg,#2563eb 0%,#1d4ed8 100%)!important}
    .tt2[data-sp-poll="1"] .sp-poll-stat{flex:0 0 auto!important;min-width:108px!important;display:inline-flex!important;align-items:baseline!important;justify-content:flex-end!important;gap:8px!important;white-space:nowrap!important;font-variant-numeric:tabular-nums!important}
    .tt2[data-sp-poll="1"] .sp-poll-votes{font-size:12.5px!important;font-weight:600!important}
    .tt2[data-sp-poll="1"] .sp-poll-pct{font-size:12px!important;min-width:44px!important;text-align:right!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-votes{color:var(--sp-text-primary)!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-votes{color:var(--sp-accent)!important}
    ${D} .tt2[data-sp-poll="1"] .sp-poll-pct{color:var(--sp-text-muted)!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-pct{color:var(--sp-text-secondary)!important}
    html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-votes{color:#1f2937!important}
    html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-pct{color:#6b7280!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>td{background:var(--sp-bg-subheader)!important;border:0!important;border-top:1px solid var(--sp-border)!important;padding:10px 16px!important;vertical-align:middle!important;font-size:12px!important;text-align:left!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>td>div{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:10px!important}
    ${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"] input.btn,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"] input[type="submit"]{height:32px!important;min-width:96px!important;padding:0 20px!important;margin:0!important;font-size:13px!important;font-weight:600!important;line-height:30px!important;border-radius:7px!important;box-sizing:border-box!important}
    ${D} .tt2[data-sp-poll="1"] tbody>tr:last-child>th,${D} .tt2[data-sp-poll="1"] tbody>tr:last-child>td{border-bottom:0!important}
    `;
    }

    // ==========================================
    // [module] ui/themes/dark/styles/rinsp_compat.js
    // ==========================================
    /**
     * 「凛+」强化脚本（demo.js）深色主题与宽屏共存适配样式
     * - 仅在检测到凛+（html[data-sp-rinsp="1"]）时生效，未安装时零匹配开销
     * - 映射全部 --rinsp-* CSS 变量到本脚本护眼三套预设，修复 1240/1440px 宽屏侧栏悬浮重叠
     * - 保留凛+出售框色标、喜欢/屏蔽高亮与已购/已回等语义状态色
     */
    function buildRinspCompatCss() {
        const R = 'html[data-sp-rinsp="1"]';
        const DR = 'html[data-sp-dark="1"][data-sp-rinsp="1"]';
        const RW = `${DR}[data-sp-page="fluid"][data-sp-width="wide"]`;
        const RU = `${DR}[data-sp-page="fluid"][data-sp-width="ultra"]`;
        return `
    /* 凛+ 宽屏侧栏坐标自适应（仅在深色流式宽屏生效，浅色模式还原 940px 时自动恢复凛+原位） */
    ${RW} .rinsp-notification-container{left:max(8px,calc(50vw - 675px))!important}
    ${RW} .rinsp-spots-main{left:max(120px,calc(50vw - 638px))!important}
    ${RW} .rinsp-tpcontrol-container,${RW} .rinsp-bmcontrol-container,${RW} .rinsp-excontrol-container{left:min(calc(100vw - 44px),calc(50vw + 634px))!important;right:auto!important}
    ${RW} .rinsp-pinuser-main{left:min(calc(100vw - 56px),calc(50vw + 668px))!important}
    ${RU} .rinsp-notification-container{left:max(8px,calc(50vw - 775px))!important}
    ${RU} .rinsp-spots-main{left:max(120px,calc(50vw - 738px))!important}
    ${RU} .rinsp-tpcontrol-container,${RU} .rinsp-bmcontrol-container,${RU} .rinsp-excontrol-container{left:min(calc(100vw - 44px),calc(50vw + 734px))!important;right:auto!important}
    ${RU} .rinsp-pinuser-main{left:min(calc(100vw - 56px),calc(50vw + 768px))!important}
    @media only screen and (max-width:1360px){
    ${RW} .rinsp-notification-container{left:8px!important}
    ${RW} .rinsp-tpcontrol-container,${RW} .rinsp-bmcontrol-container,${RW} .rinsp-excontrol-container{left:auto!important;right:8px!important}
    }
    @media only screen and (max-width:1560px){
    ${RU} .rinsp-notification-container{left:8px!important}
    ${RU} .rinsp-tpcontrol-container,${RU} .rinsp-bmcontrol-container,${RU} .rinsp-excontrol-container{left:auto!important;right:8px!important}
    }

    /* 仅当视口收窄导致凛+返回顶部贴近右下角时，上移本脚本悬浮球与右下角提示卡避让；大屏保持原位 */
    @media only screen and (max-width:1140px){
    ${R} #${FAB_ID}{bottom:98px!important}
    ${R} #${LATE_HINT_ID},${R} #${NOTICE_ID}{bottom:144px!important}
    }
    @media only screen and (max-width:1460px){
    ${RW} #${FAB_ID}{bottom:98px!important}
    ${RW} #${LATE_HINT_ID},${RW} #${NOTICE_ID}{bottom:144px!important}
    }
    @media only screen and (max-width:1660px){
    ${RU} #${FAB_ID}{bottom:98px!important}
    ${RU} #${LATE_HINT_ID},${RU} #${NOTICE_ID}{bottom:144px!important}
    }

    /* 置顶与版块公告帖统一由本脚本折叠条接管：隐藏凛+重复箭头并覆盖其隐藏类，深浅色均零冲突 */
    ${R} table#ajaxtable tr[data-sp-pinned="1"] .rinsp-announcement-toggler{display:none!important}
    ${R}:not([data-sp-pin-collapsed="1"]) table#ajaxtable tr[data-sp-pinned="1"].rinsp-announcement-row-folded{display:table-row!important}
    ${R}:not([data-sp-pin-collapsed="1"]) table#ajaxtable tr[data-sp-pinned="1"].rinsp-top-announcement-row.rinsp-announcement-folded h3{display:inline!important}
    ${R} table#ajaxtable tr[data-sp-pinned="1"].rinsp-top-announcement-row.rinsp-announcement-folded{background-image:none!important}

    /* 映射凛+ CSS 变量到本脚本当前护眼暗黑预设 */
    ${DR}{
    --rinsp-active-toggler-bg-color:var(--sp-bg-elevated);
    --rinsp-active-toggler-fg-color:var(--sp-text-heading);
    --rinsp-visited-link-color:var(--sp-text-muted);
    --rinsp-visited-link-hover-color:var(--sp-text-title);
    --rinsp-visited-update-color:var(--sp-s5);
    --rinsp-visited-update-border-color:rgba(210,168,255,.45);
    --rinsp-blocked-row-bg:var(--sp-bg-subheader);
    --rinsp-blocked-row-label-color:var(--sp-text-muted);
    --rinsp-avatar-replace-default-text-color:var(--sp-text-secondary);
    --rinsp-avatar-replace-default-border-color:var(--sp-border);
    --rinsp-avatar-replace-default-bg:var(--sp-bg-alt);
    --rinsp-cell-background-grey-out:rgba(131,143,163,.14);
    --rinsp-cell-background-auto-watch:rgba(242,166,90,.14);
    --rinsp-cell-background-hgt-new:rgba(242,166,90,.18);
    --rinsp-cell-background-hgt-err:rgba(255,123,114,.18);
    --rinsp-cell-background-active:var(--sp-accent-soft);
    --rinsp-lightest-bg-color:var(--sp-bg-surface);
    --rinsp-darkest-text-color:var(--sp-text-primary);
    --rinsp-text-color-orange:var(--sp-s2);
    --rinsp-text-color-green:var(--sp-s3);
    --rinsp-text-color-red:var(--sp-s1);
    --rinsp-text-color-blue:var(--sp-s4);
    --rinsp-text-color-violet:var(--sp-s5);
    --rinsp-text-color-grey:var(--sp-text-secondary);
    --rinsp-infscroll-divider-text-color:var(--sp-text-secondary);
    --rinsp-infscroll-divider-border-color:var(--sp-border-strong);
    --rinsp-infscroll-divider-background:var(--sp-bg-header);
    --rinsp-infscroll-loader-border-color:var(--sp-border-strong);
    --rinsp-infscroll-loader-background:var(--sp-bg-surface);
    --rinsp-infscroll-loader-progress:var(--sp-bg-elevated);
    --rinsp-image-masking-filter:contrast(0%) brightness(32%) drop-shadow(0px 0px 1px #c8d2e2);
    }

    /* 凛+ 高频专属组件深色精修（浮窗、快捷菜单、筛选栏、出售框色标、短消息与评分面板） */
    ${DR} .rinsp-quick-action-overlay{background:transparent!important;border:0!important;box-shadow:none!important;color:var(--sp-text-primary)!important}
    ${DR} .rinsp-quick-action-overlay:hover>label{opacity:.75}
    ${DR} .rinsp-quick-action-overlay:focus{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:8px!important;padding:8px 10px!important;box-shadow:0 12px 32px rgba(0,0,0,.55)!important;outline:none!important}
    ${DR} .rinsp-quick-action-overlay:focus>label{filter:none!important;opacity:1!important;border-bottom:1px solid var(--sp-border)!important;padding-bottom:4px!important;margin-bottom:6px!important;color:var(--sp-text-heading)!important}
    ${DR} .rinsp-quick-action-overlay:focus>label::after{color:var(--sp-text-secondary)!important;margin-left:4px}
    ${DR} .rinsp-quick-action{padding:3px 6px!important;border-radius:4px!important}
    ${DR} .rinsp-quick-action,${DR} .rinsp-quick-action::before{color:var(--sp-text-primary)!important}
    ${DR} .rinsp-quick-action:hover{background:var(--sp-bg-hover)!important;color:var(--sp-accent)!important}
    ${DR} .rinsp-quick-action:hover::before{color:var(--sp-accent)!important;opacity:1!important}
    ${DR} .rinsp-quick-action-divider{border-top-color:var(--sp-border)!important;background:transparent!important}
    ${DR} .rinsp-notification-item,${DR} .rinsp-excontrol-item{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;box-shadow:0 2px 8px rgba(0,0,0,.35)!important}
    ${DR} .rinsp-excontrol-item.rinsp-active{background:var(--rinsp-active-toggler-bg-color)!important;color:var(--rinsp-active-toggler-fg-color)!important}
    ${DR} .rinsp-notification-item.rinsp-notification-item-type-pm{background:rgba(88,166,255,.16)!important;color:var(--sp-s4)!important}
    ${DR} .rinsp-notification-item.rinsp-status-error{background:rgba(255,123,114,.16)!important;color:var(--sp-s1)!important}
    ${DR} .rinsp-common-popup-menu,${DR} .rinsp-common-popup-menu>.bor{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border-strong)!important;border-radius:8px!important}
    ${DR} .rinsp-dialog-modal-mask{background:rgba(4,7,12,.72)!important}
    ${DR} .rinsp-config-item-tip{color:var(--sp-text-secondary)!important}
    ${DR} .rinsp-auto-watch-toggle,${DR} .rinsp-check-now{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
    ${DR} .rinsp-auto-watch-toggle:hover,${DR} .rinsp-check-now:hover{background:var(--sp-bg-hover)!important;color:var(--sp-accent)!important}
    ${DR} .rinsp-quick-filter-box{background:var(--sp-bg-alt)!important;border-color:var(--sp-border)!important;color:var(--sp-text-primary)!important}
    ${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-bought-checkbox{background:rgba(242,166,90,.16)!important;color:var(--sp-s2)!important}
    ${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-replied-checkbox{background:rgba(121,192,255,.16)!important;color:var(--sp-s4)!important}
    ${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-notmine-checkbox{background:rgba(210,168,255,.16)!important;color:var(--sp-s5)!important}
    ${DR} .rinsp-sharetype-filter{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
    ${DR} .rinsp-sharetype-filter>.rinsp-sharetype-item{color:var(--sp-text-secondary)!important;background:var(--sp-bg-elevated)!important;border-color:var(--sp-border-strong)!important}
    ${DR} .rinsp-sharetype-filter>.rinsp-sharetype-item:hover{color:var(--sp-accent)!important;border-color:var(--sp-accent)!important}
    ${DR} .rinsp-pinuser-item-face>div{background-color:var(--sp-bg-surface)!important;border-color:var(--sp-border)!important}
    ${DR} .rinsp-pinuser-item:hover .rinsp-pinuser-item-face>div{background-color:var(--sp-bg-hover)!important}
    ${DR} .rinsp-userframe-userinfo{background:linear-gradient(to bottom,transparent 0%,var(--sp-bg-alt) 85%)!important;color:var(--sp-text-primary)!important}
    ${DR} .rinsp-userframe-udata-online>dd,${DR} .rinsp-userframe-udata-login{color:var(--sp-text-secondary)!important}
    ${DR} th.r_two>.user-pic.rinsp-userpic-sticky{background-color:var(--sp-bg-alt)!important}
    ${DR} .rinsp-top-announcement-row.rinsp-announcement-folded:not([data-sp-pinned="1"]){background:var(--sp-bg-subheader)!important}
    ${DR} .rinsp-batchsel-form-item-unchecked{background:var(--sp-bg-subheader)!important}
    ${DR} .rinsp-batchsel-form-item-checked{background:linear-gradient(to right,rgba(111,221,139,.14) 0%,transparent 50%)!important}
    ${DR} .rinsp-batchping-form-item-unscore{background:linear-gradient(to right,rgba(255,123,114,.14) 0%,transparent 50%)!important}
    ${DR} .rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike){background:linear-gradient(to right,var(--sp-s3) 2px,rgba(111,221,139,.07) 3px,transparent 45%)!important}
    ${DR} .rinsp-thread-filter-menu-button:after{filter:brightness(2)}
    ${DR} #wall ul.stream>li .section-title>.rinsp-thread-filter-menu-button{float:none!important;flex:0 0 auto!important;margin:2px 0 0!important}
    ${DR} #wall ul.stream>li.rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike){background:var(--sp-bg-surface)!important;border-color:var(--sp-s3)!important;box-shadow:0 0 0 1px rgba(111,221,139,.35)!important}
    ${DR} #wall ul.stream>li.rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike) .section-intro{background:rgba(111,221,139,.14)!important;border-top-color:rgba(111,221,139,.35)!important}
    ${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-masked-bysharetype,${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-dislike:not(.rinsp-thread-filter-bypass){display:flex!important;align-items:center!important;justify-content:center!important;min-height:110px!important;background:var(--sp-bg-subheader)!important;border-style:dashed!important;box-shadow:none!important}
    ${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-masked-bysharetype:before,${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-dislike:not(.rinsp-thread-filter-bypass):before{width:auto!important;padding:10px 14px!important;font-size:12px!important}
    ${DR} #wall .section-intro .rinsp-thread-filter-hideop-button{background:var(--sp-bg-elevated)!important;padding:0 8px!important;display:inline-flex!important;align-items:center!important;border-right:1px solid var(--sp-border-strong)!important}
    ${DR} #wall ul.stream>li.rinsp-thread-visited-update .section-text>span+span{color:var(--rinsp-visited-update-color)!important;font-weight:600!important}
    ${DR} .rinsp-visited-thread-view-mode #wall ul.stream>li.rinsp-thread-visited .section-title>a:not(:hover){color:var(--rinsp-visited-link-color)!important}
    ${DR} .rinsp-thread-filter-pinned .tr1 .r_two,${DR} .rinsp-thread-filter-pinned th.r_two>.rinsp-userpic-sticky{background-color:var(--sp-bg-header)!important}
    ${DR} .rinsp-filter-ignored .r_one{background:transparent!important}
    ${DR} .rinsp-visited-thread-view-mode .rinsp-thread-visited:not(:hover){opacity:.72}
    ${DR} .rinsp-reply-refresh-free.rinsp-refresh-free-submitting::after{background:rgba(10,14,22,.65)!important}
    ${DR} .rinsp-message-selection-panel{background:var(--sp-bg-surface)!important;border-color:var(--sp-border)!important;color:var(--sp-text-primary)!important}
    ${DR} .rinsp-pm-origin-body{border-color:var(--sp-border)!important}
    ${DR} .rinsp-input-max-hint{color:var(--sp-text-secondary)!important;font-size:12px!important}
    ${DR} .rinsp-input-max-hint.rinsp-input-max-exceeded{color:var(--sp-s1)!important}
    ${DR} .quote.jumbotron.rinsp-sell-free .btn-danger{background:rgba(88,166,255,.18)!important;color:var(--sp-s4)!important;border-color:rgba(88,166,255,.45)!important}
    ${DR} .quote.jumbotron.rinsp-sell-5 .btn-danger{background:rgba(242,166,90,.2)!important;color:var(--sp-s2)!important;border-color:rgba(242,166,90,.48)!important}
    ${DR} .quote.jumbotron.rinsp-sell-99999 .btn-danger{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border-color:var(--sp-border-strong)!important;font-weight:500!important}
    ${DR} .rinsp-quickping-subject{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important}
    ${DR} .rinsp-quickping-preview-section,${DR} .rinsp-quickping-form dd{color:var(--sp-text-primary)!important}
    ${DR} .h2 a.rinsp-instantping-button{color:var(--sp-s3)!important}
    ${DR}[data-sp-path="search"] form[data-sp-search-form="1"] [class*="rinsp-"]{max-width:100%!important;box-sizing:border-box!important}
    `;
    }

    // ==========================================
    // [module] ui/themes/dark/styles/components.js
    // ==========================================
    function buildComponentsCss() {
        const D = 'html[data-sp-dark="1"]';
        const L = 'html[data-sp-dark="0"]';
        const M = `#${SETTINGS_MODAL_ID}`;
        const W = ['background', 'background-color']
            .flatMap((p) => [':#ffffff', ': #ffffff', ':#fff;', ': #fff;', ':white', ': white'].map((v) => `[style*="${p}${v}" i]`))
            .join(',');
        return `
    /* 现代胶囊分页栏 */
    ${D} .pages{background:transparent!important;border:0!important;padding:0!important;margin:2px 0!important;height:auto!important;line-height:normal!important}
    ${D} .pages ul{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:5px!important;margin:0!important;padding:0!important;list-style:none!important}
    ${D} .pages ul li{float:none!important;display:inline-flex!important;align-items:center!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;height:auto!important}
    ${D} .pages ul li a,${D} .pages a,${D} .pages a:link,${D} .pages a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important}
    ${D} .pages ul li a:hover,${D} .pages a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    ${D} .pages ul li b,${D} .pages b,${D} .pages strong,${D} .pages .current{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;font-size:12px!important;font-weight:600!important;line-height:1!important}
    ${D} .pages ul li.pagesone{display:inline-flex!important;align-items:center!important;gap:6px!important;height:28px!important;padding:0 9px!important;margin-left:4px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;font-size:12px!important;white-space:nowrap!important}
    ${D} .t3 a[href*="goto-next"],${D} .t3 a[href*="goto=next"],${D} .pages a[href*="goto-next"],${D} .pages a[href*="goto=next"]{margin-right:10px!important}
    ${D} .pages ul li.pagesone input,${D} .pages input{width:44px!important;height:20px!important;padding:0 5px!important;margin:0 2px!important;text-align:center!important;font-size:12px!important;border-radius:4px!important;box-sizing:border-box!important}

    /* 表单与按钮 */
    ${D} input[type="checkbox"],${D} input[type="radio"]{accent-color:var(--sp-accent)}
    ${D} input:where(:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]):not([type="file"])),${D} textarea,${D} select,${D} .input:not([data-sp-title-wrap="1"]),${D} .textarea{background:var(--sp-bg-input)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
    ${D} select{height:26px;padding:0 6px!important;vertical-align:middle!important}
    ${D} input[type="file"]{color:var(--sp-text-secondary)!important;background:transparent!important;border:0!important}
    ${D} input[type="file"]::file-selector-button{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important;padding:3px 10px!important;margin-right:8px!important;cursor:pointer!important}
    ${D} input:focus,${D} textarea:focus,${D} select:focus{border-color:var(--sp-accent)!important;outline:none!important}
    ${D} option{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important}
    ${D} button:not(#${FAB_ID}),${D} input[type="button"],${D} input[type="reset"],${D} .abtn,${D} .bt,${D} .btn2{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;cursor:pointer}
    ${D} input[type="submit"],${D} .btn,${D} .submit{background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;height:26px!important;padding:0 14px!important;line-height:24px!important;box-sizing:border-box!important;font-weight:600!important;vertical-align:middle!important;cursor:pointer}
    ${D} input[type="submit"]:hover,${D} .btn:hover{background:#1d4ed8!important}
    ${D} hr{border:0!important;border-top:1px solid var(--sp-border)!important;background:transparent!important}
    ${D} img.threadrss,${D} img.threadok,${D} img.threadno{filter:invert(.85) hue-rotate(180deg)!important}

    /* 属性与内联修正 */
    ${D} [bgcolor],${D} :where(${W}){background-color:var(--sp-bg-surface)!important}
    ${D} font[color="#000000"],${D} font[color="#000"],${D} font[color="black"]{color:var(--sp-text-primary)!important}
    ${D} font[color="#FF0000"],${D} font[color="#ff0000"],${D} font[color="red"]{color:var(--sp-s1)!important}
    ${D} [data-sp-bg="surface"]{background-color:var(--sp-bg-surface)!important;background-image:none!important}
    ${D} [data-sp-bg="elevated"]{background-color:var(--sp-bg-elevated)!important;background-image:none!important}
    ${D} [data-sp-bg="tip"]{background-color:var(--sp-bg-tip)!important;background-image:none!important}
    ${D} [data-sp-fg="primary"]{color:var(--sp-text-primary)!important}
    ${D} [data-sp-fg="secondary"]{color:var(--sp-text-secondary)!important}
    ${D} [data-sp-fg="custom"]{color:var(--sp-fixed-fg)!important}

    /* 0ms 矢量图标替换 */
    ${buildCssIconRules()}

    /* 可选夜间图片柔光（仅当开启时生效，避免默认给所有图建 GPU 滤镜层） */
    ${D}[data-sp-dim-img="1"] .tpc_content img{filter:brightness(.88)}
    ${D}[data-sp-dim-img="1"] .tpc_content img:hover{filter:none}

    /* 板块公告与置顶帖折叠（零 :has()，零跳动） */
    html[data-sp-ann-collapsed="1"] #cate_thread,html[data-sp-ann-collapsed="1"] .gonggao #tab_1{display:none!important}
    html[data-sp-ann-collapsed="1"] ul.gongul{border-bottom:0!important}
    html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-pinned="1"],html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-normal-sep="1"]{display:none!important}
    ${D} ul.gongul li.sp-ann-toggle-wrap,.sp-ann-toggle-wrap{position:static!important;top:auto!important;bottom:auto!important;margin-left:auto!important;float:none!important;list-style:none!important;border:0!important;background:transparent!important;padding:0!important;margin-top:0!important;margin-bottom:0!important;height:auto!important;display:inline-flex!important;align-items:center!important}
    .sp-ann-toggle-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;font-size:11.5px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;flex-shrink:0!important;cursor:pointer!important;user-select:none!important;box-sizing:border-box!important}
    ${D} .sp-ann-toggle-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
    ${D} .sp-ann-toggle-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    ${L} .sp-ann-toggle-btn{background:#f3f4f6!important;color:#374151!important;border:1px solid #d1d5db!important}
    .sp-ann-toggle-hidden{display:none!important}
    tr.sp-pin-toggle-row>td{padding:6px 12px!important;cursor:pointer!important;user-select:none!important}
    ${D} tr.sp-pin-toggle-row>td{background:var(--sp-bg-subheader)!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important}
    ${D} tr.sp-pin-toggle-row:hover>td{background:var(--sp-bg-hover)!important}
    ${L} tr.sp-pin-toggle-row>td{background:#f8fafc!important;border-bottom:1px solid #e2e8f0!important;color:#475569!important}
    .sp-pin-bar-inner{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;font-size:12px!important}
    .sp-pin-bar-title{display:inline-flex!important;align-items:center!important;gap:6px!important;font-weight:600!important}
    .sp-pin-bar-badge{display:inline-flex!important;align-items:center!important;padding:1px 7px!important;border-radius:999px!important;font-size:11px!important;font-weight:500!important}
    ${D} .sp-pin-bar-badge{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important}
    ${L} .sp-pin-bar-badge{background:#dbeafe!important;color:#1d4ed8!important}
    .sp-pin-bar-action{display:inline-flex!important;align-items:center!important;padding:2px 9px!important;border-radius:5px!important;font-size:11px!important;font-weight:500!important}
    ${D} .sp-pin-bar-action{background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
    ${L} .sp-pin-bar-action{background:#fff!important;border:1px solid #cbd5e1!important;color:#334155!important}

    /* 失效图片与破损头像防变形兜底（彻底消除 alt 竖排长条，支持一键重试与打开原图） */
    ${D} img{word-break:normal!important}
    ${D} img[data-sp-img-fallback="avatar"]{width:120px!important;height:120px!important;object-fit:cover!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:0!important;box-sizing:border-box!important}
    ${D} #infobox img[data-sp-img-fallback="avatar"]{width:40px!important;height:40px!important;border-radius:6px!important}
    img[data-sp-img-fallback="card"],img[data-sp-img-fallback="hidden"]{display:none!important}
    .sp-img-fallback-card{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 10px!important;max-width:100%!important;margin:6px 4px 6px 0!important;padding:7px 12px!important;border-radius:8px!important;font-size:12px!important;line-height:1.4!important;box-sizing:border-box!important;vertical-align:middle!important}
    ${D} .sp-img-fallback-card{background:var(--sp-bg-alt)!important;border:1px dashed var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important}
    ${L} .sp-img-fallback-card{background:#f8fafc!important;border:1px dashed #cbd5e1!important;color:#475569!important}
    .sp-img-fallback-icon{width:16px!important;height:16px!important;flex:0 0 16px!important;border:0!important;background:transparent!important;padding:0!important}
    .sp-img-fallback-host{max-width:200px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;opacity:.75!important;font-size:11px!important}
    .sp-img-retry-btn{display:inline-flex!important;align-items:center!important;height:22px!important;padding:0 9px!important;border-radius:5px!important;font-size:11.5px!important;font-weight:500!important;cursor:pointer!important}
    ${D} .sp-img-retry-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
    ${D} .sp-img-retry-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
    .sp-img-open-link{font-size:11.5px!important;text-decoration:none!important;white-space:nowrap!important}

    /* 悬浮按钮（无 backdrop-filter，零全屏合成开销） */
    #${FAB_ID}{all:initial;position:fixed!important;right:18px!important;bottom:24px!important;z-index:2147483640!important;width:36px!important;height:36px!important;border-radius:50%!important;display:flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;user-select:none!important;background:#1c2230!important;color:#c8d2e2!important;border:1px solid rgba(255,255,255,.14)!important;box-shadow:0 4px 12px rgba(0,0,0,.38)!important;opacity:.76!important}
    #${FAB_ID}:hover{opacity:1!important}
    ${L} #${FAB_ID}{background:#fff!important;color:#1f2937!important;border:1px solid rgba(0,0,0,.16)!important}
    #${FAB_ID} svg{width:17px!important;height:17px!important;display:block!important;pointer-events:none!important}

    /* 插件设置面板（零 backdrop-filter，深浅色均清晰） */
    ${M}{position:fixed!important;inset:0!important;z-index:2147483646!important;background:rgba(4,7,12,.72)!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important}
    ${M} #sp-dark-settings-modal{width:100%!important;max-width:540px!important;max-height:88vh!important;display:flex!important;flex-direction:column!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#2d374b)!important;border-radius:12px!important;box-shadow:0 18px 48px rgba(0,0,0,.6)!important;overflow:hidden!important;text-align:left!important}
    ${L} ${M} #sp-dark-settings-modal{background:#fff!important;color:#1f2937!important;border-color:#d1d5db!important}
    ${M} .sp-set-header{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:13px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-bottom:1px solid var(--sp-border,#242c3c)!important}
    ${L} ${M} .sp-set-header{background:#f8fafc!important;border-bottom-color:#e5e7eb!important}
    ${M} .sp-set-title-wrap{display:inline-flex!important;align-items:center!important;gap:8px!important}
    ${M} .sp-set-title{font-size:15px!important;font-weight:700!important;color:var(--sp-text-heading,#d2dbe8)!important}
    ${L} ${M} .sp-set-title{color:#111827!important}
    ${M} .sp-set-ver{font-size:11px!important;font-weight:600!important;padding:1px 7px!important;border-radius:999px!important;background:rgba(88,166,255,.16)!important;color:#58a6ff!important}
    ${M} .sp-set-close{width:28px!important;height:28px!important;padding:0!important;border-radius:6px!important;border:0!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:20px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
    ${M} .sp-set-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
    ${M} .sp-set-body{padding:14px 18px!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;gap:14px!important}
    ${M} .sp-set-section{background:var(--sp-bg-input,#10141c)!important;border:1px solid var(--sp-border,#242c3c)!important;border-radius:9px!important;padding:10px 14px!important;display:flex!important;flex-direction:column!important;gap:10px!important}
    ${L} ${M} .sp-set-section{background:#f9fafb!important;border-color:#e5e7eb!important}
    ${M} .sp-set-sec-title{font-size:11.5px!important;font-weight:700!important;letter-spacing:.04em!important;color:#79c0ff!important;padding-bottom:6px!important;border-bottom:1px solid rgba(255,255,255,.06)!important}
    ${L} ${M} .sp-set-sec-title{color:#2563eb!important;border-bottom-color:#e5e7eb!important}
    ${M} .sp-set-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}
    ${M} .sp-set-row-compact{padding-top:4px!important;border-top:1px dashed rgba(255,255,255,.07)!important}
    ${M} .sp-set-info{flex:1!important;min-width:0!important}
    ${M} .sp-set-name{font-size:13px!important;font-weight:500!important;color:var(--sp-text-title,#cdd6e4)!important;line-height:1.35!important}
    ${L} ${M} .sp-set-name{color:#111827!important}
    ${M} .sp-set-desc{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important;line-height:1.4!important;margin-top:2px!important}
    ${M} .sp-set-seg{display:inline-flex!important;align-items:center!important;gap:4px!important;background:var(--sp-bg-alt,#191e2a)!important;padding:3px!important;border-radius:7px!important;border:1px solid var(--sp-border,#242c3c)!important;flex-shrink:0!important}
    ${L} ${M} .sp-set-seg{background:#e5e7eb!important;border-color:#d1d5db!important}
    ${M} .sp-set-seg-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;height:25px!important;padding:0 9px!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:12px!important;font-weight:500!important;cursor:pointer!important;white-space:nowrap!important}
    ${M} .sp-set-seg-btn:hover{color:var(--sp-text-title,#cdd6e4)!important}
    ${M} .sp-set-seg-btn.active{background:#2459c9!important;color:#e2e8f4!important;font-weight:600!important}
    ${M} .sp-set-dot{width:8px!important;height:8px!important;border-radius:50%!important;border:1px solid rgba(255,255,255,.35)!important;display:inline-block!important}
    ${M} .sp-set-switch{position:relative!important;width:38px!important;height:22px!important;flex:0 0 38px!important;padding:0!important;border-radius:999px!important;border:1px solid var(--sp-border-strong,#344056)!important;background:var(--sp-bg-elevated,#1e2536)!important;cursor:pointer!important;box-sizing:border-box!important}
    ${M} .sp-set-switch.on{background:#2459c9!important;border-color:#356ad8!important}
    ${M} .sp-set-thumb{position:absolute!important;top:2px!important;left:2px!important;width:16px!important;height:16px!important;border-radius:50%!important;background:#c4cddb!important;transition:transform .14s ease!important}
    ${M} .sp-set-switch.on .sp-set-thumb{transform:translateX(16px)!important;background:#e2e8f4!important}
    ${M} .sp-set-footer{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:11px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-top:1px solid var(--sp-border,#242c3c)!important}
    ${L} ${M} .sp-set-footer{background:#f8fafc!important;border-top-color:#e5e7eb!important}
    ${M} .sp-set-kbd{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important}
    ${M} .sp-set-footer-actions{display:inline-flex!important;align-items:center!important;gap:8px!important}
    ${M} .sp-set-ghost-btn{height:28px!important;padding:0 11px!important;border-radius:6px!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;font-size:12px!important;cursor:pointer!important;white-space:nowrap!important}
    ${M} .sp-set-ghost-btn:hover{border-color:#58a6ff!important;color:#58a6ff!important}
    ${M} .sp-set-primary-btn{height:28px!important;padding:0 15px!important;border-radius:6px!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;font-size:12px!important;font-weight:600!important;cursor:pointer!important}
    ${M} .sp-set-primary-btn:hover{background:#1d4ed8!important}

    /* 注入偏晚（冷启动/刷新白闪）轻提示卡 */
    #${LATE_HINT_ID}{position:fixed!important;right:18px!important;bottom:70px!important;z-index:2147483641!important;width:348px!important;max-width:calc(100vw - 36px)!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;border-radius:10px!important;box-shadow:0 12px 32px rgba(0,0,0,.55)!important;padding:12px 14px!important;box-sizing:border-box!important;text-align:left!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:12.5px!important;line-height:1.55!important}
    #${LATE_HINT_ID}[data-sp-expanded="1"]{width:min(560px,calc(100vw - 36px))!important}
    #${LATE_HINT_ID} .sp-late-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin-bottom:6px!important}
    #${LATE_HINT_ID} .sp-late-title{font-size:13px!important;font-weight:600!important;color:var(--sp-text-heading,#d2dbe8)!important}
    ${D} #${LATE_HINT_ID} .sp-late-close{width:24px!important;height:24px!important;padding:0!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:18px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
    ${D} #${LATE_HINT_ID} .sp-late-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
    #${LATE_HINT_ID} .sp-late-desc{color:var(--sp-text-secondary,#838fa3)!important;font-size:12px!important;margin-bottom:10px!important}
    #${LATE_HINT_ID} .sp-late-preview{margin:0 0 10px!important;padding:8px!important;border-radius:7px!important;background:var(--sp-bg-input,#10141c)!important;border:1px solid var(--sp-border,#242c3c)!important}
    #${LATE_HINT_ID} .sp-late-img-link{display:block!important;text-decoration:none!important}
    #${LATE_HINT_ID} .sp-late-img{display:block!important;width:100%!important;height:auto!important;border-radius:5px!important;border:1px solid var(--sp-border,#242c3c)!important}
    #${LATE_HINT_ID} .sp-late-img-err{display:block!important;padding:6px 4px!important;color:var(--sp-accent,#58a6ff)!important;font-size:12px!important}
    #${LATE_HINT_ID} .sp-late-note{margin-top:6px!important;color:var(--sp-text-muted,#616d82)!important;font-size:11.5px!important}
    #${LATE_HINT_ID} .sp-late-actions{display:flex!important;align-items:center!important;gap:8px!important}
    ${D} #${LATE_HINT_ID} .sp-late-btn{height:26px!important;padding:0 11px!important;border-radius:6px!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;cursor:pointer!important}
    ${D} #${LATE_HINT_ID} .sp-late-btn:hover{border-color:var(--sp-accent,#58a6ff)!important;color:var(--sp-accent,#58a6ff)!important}
    ${D} #${LATE_HINT_ID} .sp-late-btn-primary{background:#2459c9!important;color:#e2e8f4!important;border-color:#356ad8!important;font-weight:600!important}
    ${D} #${LATE_HINT_ID} .sp-late-btn-primary:hover{background:#1d4ed8!important;color:#e2e8f4!important}

    /* 发帖/回复/操作轻提示条（统一固定在右下角悬浮球上方，支持深浅色，零 backdrop-filter） */
    #${NOTICE_ID}{position:fixed!important;right:18px!important;bottom:70px!important;z-index:2147483645!important;width:360px!important;max-width:calc(100vw - 36px)!important;display:flex!important;align-items:flex-start!important;gap:10px!important;padding:11px 14px!important;border-radius:10px!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;border-left:4px solid var(--sp-accent,#58a6ff)!important;box-shadow:0 12px 32px rgba(0,0,0,.5)!important;box-sizing:border-box!important;text-align:left!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:12.5px!important;line-height:1.5!important}
    #${NOTICE_ID}[data-sp-level="error"]{border-left-color:var(--sp-s1,#ff7b72)!important}
    #${NOTICE_ID}[data-sp-level="success"]{border-left-color:var(--sp-s3,#6fdd8b)!important}
    ${L} #${NOTICE_ID}{background:#ffffff!important;color:#1f2937!important;border-color:#cbd5e1!important;border-left-color:#2563eb!important;box-shadow:0 10px 28px rgba(15,23,42,.16)!important}
    ${L} #${NOTICE_ID}[data-sp-level="error"]{border-left-color:#dc2626!important}
    ${L} #${NOTICE_ID}[data-sp-level="success"]{border-left-color:#16a34a!important}
    #${NOTICE_ID} .sp-notice-body{flex:1 1 auto!important;min-width:0!important}
    #${NOTICE_ID} .sp-notice-title{font-size:13px!important;font-weight:600!important;color:var(--sp-text-heading,#d2dbe8)!important;margin-bottom:2px!important}
    ${L} #${NOTICE_ID} .sp-notice-title{color:#111827!important}
    #${NOTICE_ID} .sp-notice-msg{color:var(--sp-text-primary,#b6c0cf)!important;word-break:break-word!important;white-space:pre-line!important}
    ${L} #${NOTICE_ID} .sp-notice-msg{color:#374151!important}
    ${D} #${NOTICE_ID} .sp-notice-close,#${NOTICE_ID} .sp-notice-close{flex:0 0 auto!important;width:24px!important;height:24px!important;padding:0!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:18px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
    ${D} #${NOTICE_ID} .sp-notice-close:hover,#${NOTICE_ID} .sp-notice-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
    ${L} #${NOTICE_ID} .sp-notice-close:hover{background:rgba(15,23,42,.08)!important;color:#111827!important}

    /* 实时字数检查胶囊与标题字数计数 */
    [data-sp-word-check="1"],.sp-title-wc{font-variant-numeric:tabular-nums!important;white-space:nowrap!important}
    ${D} a.sp-wc-pill,.sp-wc-pill{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:26px!important;padding:0 10px!important;margin:0 0 0 8px!important;border-radius:6px!important;font-size:12px!important;font-weight:500!important;line-height:1!important;vertical-align:middle!important;text-decoration:none!important;cursor:pointer!important;box-sizing:border-box!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-secondary,#838fa3)!important;border:1px solid var(--sp-border-strong,#344056)!important}
    ${D} a.sp-wc-pill:hover{background:var(--sp-bg-hover,#1f2636)!important;border-color:var(--sp-accent,#58a6ff)!important;color:var(--sp-accent,#58a6ff)!important;text-decoration:none!important}
    ${L} a.sp-wc-pill{background:#f3f4f6!important;color:#4b5563!important;border:1px solid #d1d5db!important;text-decoration:none!important}
    ${L} a.sp-wc-pill:hover{background:#e5e7eb!important;border-color:#2563eb!important;color:#2563eb!important;text-decoration:none!important}
    .sp-title-wc{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex-shrink:0!important;height:24px!important;padding:0 8px!important;margin-left:6px!important;border-radius:6px!important;font-size:11.5px!important;font-weight:500!important;line-height:1!important;box-sizing:border-box!important}
    ${D} .sp-title-wc{background:var(--sp-bg-alt,#191e2a)!important;color:var(--sp-text-muted,#616d82)!important;border:1px solid var(--sp-border,#242c3c)!important}
    ${L} .sp-title-wc{background:#f3f4f6!important;color:#6b7280!important;border:1px solid #d1d5db!important}
    ${D} #editor-tool span a[data-sp-count-state="warn"],${D} a.sp-wc-pill[data-sp-count-state="warn"],${D} [data-sp-word-check="1"][data-sp-count-state="warn"],${D} .sp-title-wc[data-sp-count-state="warn"]{background:rgba(242,166,90,.14)!important;border-color:rgba(242,166,90,.48)!important;color:var(--sp-s2,#f2a65a)!important}
    ${D} #editor-tool span a[data-sp-count-state="error"],${D} a.sp-wc-pill[data-sp-count-state="error"],${D} [data-sp-word-check="1"][data-sp-count-state="error"],${D} .sp-title-wc[data-sp-count-state="error"]{background:rgba(255,123,114,.14)!important;border-color:rgba(255,123,114,.52)!important;color:var(--sp-s1,#ff7b72)!important}
    ${L} a.sp-wc-pill[data-sp-count-state="warn"],${L} [data-sp-word-check="1"][data-sp-count-state="warn"],${L} .sp-title-wc[data-sp-count-state="warn"]{background:#fffbeb!important;border-color:#f59e0b!important;color:#b45309!important}
    ${L} a.sp-wc-pill[data-sp-count-state="error"],${L} [data-sp-word-check="1"][data-sp-count-state="error"],${L} .sp-title-wc[data-sp-count-state="error"]{background:#fef2f2!important;border-color:#ef4444!important;color:#b91c1c!important}
    `;
    }

    function buildMainCss() {
        return [buildBaseCss(), buildPagesCss(), buildComponentsCss(), buildRinspCompatCss()].join('\n');
    }

    function buildIframeCss(presetKey, isEditor) {
        const v = (PRESETS[presetKey] || PRESETS.slate).vars;
        const bg = v['--sp-bg-input'], fg = v['--sp-text-primary'], bd = v['--sp-border-strong'];
        let css = `html,body{color-scheme:dark!important;background:${bg}!important;color:${fg}!important}html{scrollbar-color:${bd} ${bg}}body{caret-color:${v['--sp-accent']}!important}a{color:${v['--sp-link']}!important}a:visited{color:${v['--sp-link-visited']}!important}::selection{background:rgba(88,166,255,.32)!important;color:#dce4f0!important}::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:${bg}}::-webkit-scrollbar-thumb{background:${bd};border-radius:6px;border:2px solid ${bg}}`;
        if (isEditor) {
            css += `html{margin:0!important;padding:0!important;height:100%!important}body{margin:0!important;padding:12px 14px!important;min-height:100%!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:13.5px!important;line-height:1.7!important;overflow-wrap:break-word}.t,.t td,.t th{border:1px solid ${bd}!important;border-collapse:collapse!important}.t td,.t th{padding:4px 8px!important;min-width:24px}blockquote{background:${v['--sp-bg-elevated']}!important;border:1px solid ${v['--sp-border']}!important;border-left:3px solid ${v['--sp-accent']}!important;border-radius:6px!important;padding:8px 12px!important;margin:8px 0!important}pre,code{background:${v['--sp-bg-code']}!important;border:1px solid ${v['--sp-border']}!important;border-radius:4px!important;padding:2px 6px!important}hr{border:0!important;border-top:1px solid ${bd}!important;margin:10px 0!important}img{max-width:100%;height:auto;border:0}font[color="#000000"],font[color="#000"],font[color="black"]{color:${fg}!important}font[color="#FF0000"],font[color="#ff0000"],font[color="red"]{color:${v['--sp-s1']}!important}`;
        }
        return css;
    }

    // ==========================================
    // [module] ui/themes/dark/css_compiler.js
    // ==========================================
    const ICON_SPRITE_SELECTOR_RE = /(threadrss|threadno|one-key|\.dig\b|\.listread|sp-dark-fab)/i;

    function splitSelectorList(selText) {
        const out = [];
        let buf = '', depth = 0;
        for (let i = 0; i < selText.length; i++) {
            const ch = selText[i];
            if (ch === '(' || ch === '[') depth++;
            else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
            if (ch === ',' && depth === 0) {
                if (buf.trim()) out.push(buf.trim());
                buf = '';
            } else {
                buf += ch;
            }
        }
        if (buf.trim()) out.push(buf.trim());
        return out;
    }

    function buildSafeWhereSelector(rawSelText) {
        if (!rawSelText) return '';
        const parts = splitSelectorList(rawSelText);
        const valid = [];
        for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            const lower = p.toLowerCase();
            if (lower === 'html' || lower === 'body' || lower === ':root' || lower === '*') continue;
            if (p.includes('::') || /:before\b|:after\b/i.test(p)) continue;
            if (p.includes(FAB_ID) || p.includes('data-sp-')) continue;
            valid.push(p);
        }
        return valid.length ? `html[data-sp-dark="1"] :where(${valid.join(',')})` : '';
    }

    function compileCssRules(ruleList, out) {
        if (!ruleList) return;
        for (let i = 0; i < ruleList.length; i++) {
            const rule = ruleList[i];
            if (!rule) continue;
            if (rule.type === 4 && rule.cssRules) {
                const inner = [];
                compileCssRules(rule.cssRules, inner);
                if (inner.length && rule.conditionText) out.push(`@media ${rule.conditionText}{${inner.join('\n')}}`);
                continue;
            }
            if (rule.type !== 1 || !rule.style || !rule.selectorText) continue;

            const st = rule.style;
            const decls = [];
            let darkenedBg = false;

            if (st.backgroundColor) {
                const bg = parseColor(st.backgroundColor);
                if (bg && bg.a >= 0.15) {
                    const lum = relativeLuminance(bg);
                    if (lum > 0.35) {
                        const { h, s } = rgbToHsl(bg);
                        if (h >= 32 && h <= 68 && s >= 0.25) decls.push('background-color:var(--sp-bg-tip)!important;');
                        else if (lum > 0.94) decls.push('background-color:var(--sp-bg-surface)!important;');
                        else decls.push('background-color:var(--sp-bg-elevated)!important;');
                        darkenedBg = true;
                    }
                }
            }

            if (st.backgroundImage && st.backgroundImage !== 'none' && !ICON_SPRITE_SELECTOR_RE.test(rule.selectorText)) {
                const bgImg = st.backgroundImage;
                const rep = (st.backgroundRepeat || '').toLowerCase();
                const isTiled = rep === 'repeat' || rep === 'repeat-x' || rep === 'repeat-y';
                if (bgImg.includes('gradient(') || (bgImg.includes('url(') && (darkenedBg || isTiled || /images\/(colorimagination|wind|u|user|space|default|style)\//i.test(bgImg)))) {
                    decls.push('background-image:none!important;');
                }
            }

            if (st.color) {
                const fg = parseColor(st.color);
                if (fg && fg.a >= 0.3) {
                    const lum = relativeLuminance(fg);
                    if (lum < 0.22) {
                        const boosted = brightenDarkTextColor(fg);
                        decls.push(`color:${boosted || (lum < 0.10 ? 'var(--sp-text-primary)' : 'var(--sp-text-secondary)')}!important;`);
                    } else if (lum > 0.90 && rgbToHsl(fg).s < 0.15) {
                        decls.push('color:var(--sp-text-heading)!important;');
                    }
                }
            }

            const bcs = [st.borderColor, st.borderTopColor, st.borderBottomColor, st.borderLeftColor, st.borderRightColor];
            for (let b = 0; b < bcs.length; b++) {
                if (!bcs[b]) continue;
                const bc = parseColor(bcs[b]);
                if (bc && bc.a >= 0.3) {
                    const lum = relativeLuminance(bc);
                    if (lum > 0.45 || lum < 0.02) {
                        decls.push('border-color:var(--sp-border)!important;');
                        break;
                    }
                }
            }

            if (decls.length) {
                const scoped = buildSafeWhereSelector(rule.selectorText);
                if (scoped) out.push(`${scoped}{${decls.join('')}}`);
            }
        }
    }

    // 按样式表内容缓存编译结果
    const COMPILED_SHEET_CACHE_MAX = 40;
    const compiledSheetCache = new Map();
    let lastAutoCssText = null;

    function getSheetCacheKey(sheet, ruleCount) {
        const owner = sheet.ownerNode;
        if (!owner) return '';
        if (owner.tagName === 'STYLE') {
            const text = owner.textContent || '';
            return text ? `s${ruleCount}:${text}` : '';
        }
        return sheet.href ? `l${ruleCount}:${sheet.href}` : '';
    }

    function compileSheetCached(sheet) {
        const rules = sheet.cssRules;
        if (!rules || !rules.length) return '';
        const key = getSheetCacheKey(sheet, rules.length);
        if (key && compiledSheetCache.has(key)) return compiledSheetCache.get(key);
        const out = [];
        compileCssRules(rules, out);
        const css = out.join('\n');
        if (key) {
            if (compiledSheetCache.size >= COMPILED_SHEET_CACHE_MAX) {
                const oldest = compiledSheetCache.keys().next().value;
                compiledSheetCache.delete(oldest);
            }
            compiledSheetCache.set(key, css);
        }
        return css;
    }

    function recompileSiteStylesheets(autoStyleEl) {
        if (!document.styleSheets || !autoStyleEl) return;
        const parts = [];
        for (let i = 0; i < document.styleSheets.length; i++) {
            const sheet = document.styleSheets[i];
            const owner = sheet.ownerNode;
            if (owner && (owner.id === STYLE_ID || owner.id === AUTO_STYLE_ID || (owner.getAttribute && owner.getAttribute('data-sp-ui-style') === '1') || isRinspStyleNode(owner))) continue;
            try {
                const css = compileSheetCached(sheet);
                if (css) parts.push(css);
            } catch (_) { /* cross-origin */ }
        }
        const next = parts.join('\n');
        if (next === lastAutoCssText && autoStyleEl.textContent === next) return;
        lastAutoCssText = next;
        autoStyleEl.textContent = next;
    }

    // ==========================================
    // [module] ui/themes/dark/theme.js
    // ==========================================
    function isLikelyAntiSpoiler(el, colorObj) {
        if (!colorObj || colorObj.a < 0.8) return false;
        const lum = relativeLuminance(colorObj);
        const { s } = rgbToHsl(colorObj);
        if (lum < 0.88 || s > 0.12) return false;
        const tag = el.tagName;
        if (tag !== 'FONT' && tag !== 'SPAN' && tag !== 'B' && tag !== 'I' && tag !== 'U' && tag !== 'STRONG' && tag !== 'P') return false;
        if (el.closest && el.closest('button, .btn, .h, .h2, #mainNav, #header, .pages')) return false;
        const inlineBg = el.style && el.style.backgroundColor ? parseColor(el.style.backgroundColor) : null;
        if (inlineBg && inlineBg.a >= 0.5 && relativeLuminance(inlineBg) < 0.35) return false;
        return true;
    }

    function adaptInlineElement(el) {
        if (!el || el.nodeType !== 1 || el.id === FAB_ID) return;
        if (el.closest && el.closest('#colorbox')) return;
        const bgRaw = el.style && el.style.backgroundColor;
        if (bgRaw) {
            const bg = parseColor(bgRaw);
            if (bg && bg.a >= 0.15) {
                const lum = relativeLuminance(bg);
                if (lum > 0.35) {
                    const { h, s } = rgbToHsl(bg);
                    if (h >= 32 && h <= 68 && s >= 0.25) el.setAttribute('data-sp-bg', 'tip');
                    else if (lum > 0.85) el.setAttribute('data-sp-bg', 'surface');
                    else el.setAttribute('data-sp-bg', 'elevated');
                }
            }
        }
        const fgRaw = (el.style && el.style.color) || (el.tagName === 'FONT' ? el.getAttribute('color') : '');
        if (!fgRaw) return;
        const fg = parseColor(fgRaw);
        if (!fg || fg.a < 0.3) return;
        if (isLikelyAntiSpoiler(el, fg)) {
            el.setAttribute('data-sp-spoiler', '1');
            return;
        }
        const lum = relativeLuminance(fg);
        if (lum < 0.22) {
            const boosted = brightenDarkTextColor(fg);
            if (boosted) {
                el.style.setProperty('--sp-fixed-fg', boosted);
                el.setAttribute('data-sp-fg', 'custom');
            } else {
                el.setAttribute('data-sp-fg', lum < 0.10 ? 'primary' : 'secondary');
            }
        }
    }

    /**
     * 护眼深色主题适配器（实现 Theme 契约，可整体替换为任意新皮肤）
     */
    function createDarkTheme(options) {
        const store = options.store;
        const boundIframes = new WeakSet();
        let mainStyleEl = null;
        let autoStyleEl = null;
        let iframeHookBound = false;
        let earlyWatchBound = false;
        let iframeTimerA = 0;
        let iframeTimerB = 0;
        // 已适配节点（adoptNode 后身份不变），afterHydrate 复扫时跳过
        let adaptedInline = new WeakSet();
        let lastCompiledSheetCount = -1;

        function applyCollapseRootState(route) {
            const root = document.documentElement;
            if (!root) return;
            const r = route || store.getRoute();
            if (!r || !r.fid) {
                root.removeAttribute('data-sp-ann-collapsed');
                root.removeAttribute('data-sp-pin-collapsed');
                return;
            }
            const st = store.getBoardCollapseState(r.fid);
            root.setAttribute('data-sp-ann-collapsed', st.ann ? '1' : '0');
            root.setAttribute('data-sp-pin-collapsed', st.pin ? '1' : '0');
        }

        function applyRoot(route) {
            const root = document.documentElement;
            if (!root) return;
            const cfg = store.getConfig();
            const r = route || store.getRoute();
            const dark = store.isDarkEffective();
            root.setAttribute('data-sp-dark', dark ? '1' : '0');
            root.setAttribute('data-sp-preset', cfg.preset);
            root.setAttribute('data-sp-width', cfg.widthMode);
            root.setAttribute('data-sp-page', r.layout);
            if (r.pathAttr) root.setAttribute('data-sp-path', r.pathAttr);
            else root.removeAttribute('data-sp-path');
            root.setAttribute('data-sp-icons', cfg.replaceIcons ? '1' : '0');
            root.setAttribute('data-sp-dim-img', cfg.dimImages ? '1' : '0');
            if (isRinspPresent()) root.setAttribute('data-sp-rinsp', '1');
            else root.removeAttribute('data-sp-rinsp');
            if (dark) {
                root.style.setProperty('background-color', PRESETS[cfg.preset].vars['--sp-bg-base'], 'important');
                root.style.setProperty('color-scheme', 'dark');
            } else {
                root.style.removeProperty('background-color');
                root.style.removeProperty('color-scheme');
            }
            applyCollapseRootState(r);
        }

        function ensureStyleInjectedOnce() {
            if (mainStyleEl && mainStyleEl.isConnected) return;
            const target = document.documentElement;
            if (!target) return;
            autoStyleEl = document.getElementById(AUTO_STYLE_ID);
            if (!autoStyleEl) {
                autoStyleEl = document.createElement('style');
                autoStyleEl.id = AUTO_STYLE_ID;
                autoStyleEl.type = 'text/css';
                autoStyleEl.setAttribute('data-sp-ui-style', '1');
                target.appendChild(autoStyleEl);
            }
            mainStyleEl = document.getElementById(STYLE_ID);
            if (!mainStyleEl) {
                mainStyleEl = document.createElement('style');
                mainStyleEl.id = STYLE_ID;
                mainStyleEl.type = 'text/css';
                mainStyleEl.setAttribute('data-sp-ui-style', '1');
                mainStyleEl.textContent = buildMainCss();
                target.appendChild(mainStyleEl);
            }
        }

        function scanInlineNodesIn(root) {
            if (!store.isDarkEffective() || !root || !root.querySelectorAll) return;
            const list = root.querySelectorAll(INLINE_SELECTOR);
            for (let i = 0; i < list.length; i++) {
                const el = list[i];
                if (adaptedInline.has(el)) continue;
                adaptedInline.add(el);
                adaptInlineElement(el);
            }
        }

        function getSheetCount() {
            return document.styleSheets ? document.styleSheets.length : 0;
        }

        function isEditorIframe(iframe) {
            const p = iframe.parentNode;
            return (iframe.name || '').toLowerCase() === 'iframe' ||
                Boolean(p && (p.id === 'htmlarea' || /\bhtmlarea\b/.test(p.className || ''))) ||
                Boolean(iframe.closest && iframe.closest('#htmlarea,.wysiwyg'));
        }

        function syncSingleIframe(iframe) {
            const dark = store.isDarkEffective();
            try {
                const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
                const root = doc && doc.documentElement;
                if (!root) return;
                const rs = root.style;
                let st = doc.getElementById(IFRAME_STYLE_ID);
                if (dark) {
                    const preset = store.getConfig().preset;
                    const css = buildIframeCss(preset, isEditorIframe(iframe));
                    if (!st) {
                        st = doc.createElement('style');
                        st.id = IFRAME_STYLE_ID;
                        (doc.head || root).appendChild(st);
                    }
                    if (st.textContent !== css) st.textContent = css;
                    if (rs && rs.setProperty) {
                        rs.setProperty('color-scheme', 'dark');
                        rs.setProperty('background-color', (PRESETS[preset] || PRESETS.slate).vars['--sp-bg-input'], 'important');
                    }
                } else {
                    if (st) st.remove();
                    if (rs && rs.removeProperty) {
                        rs.removeProperty('color-scheme');
                        rs.removeProperty('background-color');
                    }
                }
            } catch (_) { /* cross-origin */ }
        }

        function adaptSameOriginIframes() {
            const iframes = document.querySelectorAll('iframe');
            for (let i = 0; i < iframes.length; i++) {
                const iframe = iframes[i];
                if (!boundIframes.has(iframe)) {
                    boundIframes.add(iframe);
                    if (iframe.addEventListener) iframe.addEventListener('load', () => syncSingleIframe(iframe));
                }
                syncSingleIframe(iframe);
            }
        }

        function scheduleIframeAdapt() {
            if (typeof requestAnimationFrame === 'function') requestAnimationFrame(adaptSameOriginIframes);
            clearTimeout(iframeTimerA);
            clearTimeout(iframeTimerB);
            iframeTimerA = setTimeout(adaptSameOriginIframes, 0);
            iframeTimerB = setTimeout(adaptSameOriginIframes, 80);
        }

        function syncEarlyState() {
            if (!mainStyleEl || !mainStyleEl.isConnected) {
                applyRoot();
                ensureStyleInjectedOnce();
            }
            if (!store.isDarkEffective()) return;
            const count = getSheetCount();
            if (autoStyleEl && count > 0 && count !== lastCompiledSheetCount) {
                recompileSiteStylesheets(autoStyleEl);
                lastCompiledSheetCount = count;
            }
            if (document.querySelectorAll && document.querySelectorAll('iframe').length) {
                adaptSameOriginIframes();
            }
        }

        return {
            id: 'dark',
            isOwnedStyle(styleEl) {
                return Boolean(styleEl && (styleEl.id === STYLE_ID || styleEl.id === AUTO_STYLE_ID));
            },
            applyRoot,
            applyCollapseRootState,
            bootStart(ctx) {
                applyRoot(ctx.route);
                ensureStyleInjectedOnce();
                syncEarlyState();
                if (!earlyWatchBound && document.readyState === 'loading') {
                    earlyWatchBound = true;
                    if (!document.documentElement && typeof Promise === 'function') {
                        Promise.resolve().then(syncEarlyState);
                    }
                    if (document.addEventListener) {
                        document.addEventListener('readystatechange', syncEarlyState);
                    }
                    if (typeof requestAnimationFrame === 'function') {
                        let frames = 0;
                        const tick = () => {
                            syncEarlyState();
                            if (document.readyState === 'loading' && ++frames < 40) requestAnimationFrame(tick);
                        };
                        requestAnimationFrame(tick);
                    }
                }
                if (!iframeHookBound) {
                    iframeHookBound = true;
                    // 捕获阶段监听：wind_c_editor.js 点击 #wy_htmlmode 时会 stopPropagation()
                    document.addEventListener('click', (e) => {
                        const raw = e && e.target;
                        const t = raw && raw.nodeType === 3 ? raw.parentNode : raw;
                        if (t && (t.id === 'wy_htmlmode' || (t.closest && t.closest('#wy_htmlmode')))) scheduleIframeAdapt();
                    }, true);
                    if (typeof window !== 'undefined' && window.addEventListener) {
                        window.addEventListener('load', () => {
                            // 凛+ 在 complete 阶段会调用 documentElement.removeAttribute('style')，load 后补一次 applyRoot 恢复首帧锁色与 data-sp-rinsp
                            if (isRinspPresent()) applyRoot();
                            if (store.isDarkEffective()) {
                                if (isRinspPresent() && autoStyleEl) recompileSiteStylesheets(autoStyleEl);
                                adaptSameOriginIframes();
                            }
                        }, { once: true });
                    }
                }
            },
            onHeadStylesSynced(ctx) {
                if (!mainStyleEl || !mainStyleEl.isConnected) {
                    applyRoot(ctx && ctx.route);
                    ensureStyleInjectedOnce();
                }
                // 站点样式未变且表数量一致时跳过重编
                const sheetCount = getSheetCount();
                if (ctx && ctx.stylesChanged === false && sheetCount === lastCompiledSheetCount) return;
                recompileSiteStylesheets(autoStyleEl);
                lastCompiledSheetCount = sheetCount;
            },
            transformIncoming(ctx) {
                if (store.isDarkEffective()) scanInlineNodesIn(ctx.body);
            },
            afterSwap() {
                if (store.isDarkEffective()) adaptSameOriginIframes();
            },
            afterHydrate(ctx) {
                if (!store.isDarkEffective()) return;
                if (!ctx.isInitial) scanInlineNodesIn(document.body);
                adaptSameOriginIframes();
            },
            sync(ctx) {
                applyRoot(ctx.route);
                ensureStyleInjectedOnce();
                adaptSameOriginIframes();
                adaptedInline = new WeakSet();
                if (store.isDarkEffective() && document.body) scanInlineNodesIn(document.body);
            }
        };
    }

    // ==========================================
    // [module] ui/components/progress_bar.js
    // ==========================================
    function createProgressBarComponent() {
        let progressEl = null;

        function ensureBar() {
            if (!document.body) return null;
            if (!progressEl || !progressEl.isConnected) {
                progressEl = document.getElementById(PROGRESS_ID) || document.createElement('div');
                progressEl.id = PROGRESS_ID;
                document.body.appendChild(progressEl);
            }
            return progressEl;
        }

        function onProgress(pct) {
            const bar = ensureBar();
            if (!bar) return;
            if (pct <= 0) {
                bar.classList.remove('active');
                bar.style.width = '0%';
            } else if (pct >= 100) {
                bar.style.width = '100%';
                setTimeout(() => {
                    if (progressEl) {
                        progressEl.classList.remove('active');
                        progressEl.style.width = '0%';
                    }
                }, 160);
            } else {
                bar.classList.add('active');
                bar.style.width = pct + '%';
            }
        }

        return {
            id: 'progress-bar',
            routes: '*',
            onProgress,
            getPersistentNodes() {
                return progressEl ? [progressEl] : [];
            }
        };
    }

    // ==========================================
    // [module] ui/components/turbo_notice.js
    // ==========================================
    /**
     * Turbo 操作轻提示条（发帖/回复报错保留草稿提示、待审核提示等）
     * - 声明 getPersistentNodes 以支持跨切页保留（如发帖后跳至版块列表的待审核提示）
     */
    function createTurboNoticeComponent() {
        let noticeEl = null;
        let hideTimer = null;
        let boundForm = null;
        let formInputHandler = null;
        let keyBound = false;

        function unbindForm() {
            if (boundForm && formInputHandler && typeof boundForm.removeEventListener === 'function') {
                boundForm.removeEventListener('input', formInputHandler);
            }
            boundForm = null;
            formInputHandler = null;
        }

        function hide() {
            clearTimeout(hideTimer);
            hideTimer = null;
            unbindForm();
            if (noticeEl && noticeEl.parentNode) noticeEl.remove();
            noticeEl = null;
        }

        function bindGlobal() {
            if (keyBound) return;
            keyBound = true;
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && noticeEl) hide();
            }, true);
        }

        function onNotice(payload) {
            if (!payload || !payload.message || !document.body) return false;
            hide();

            const level = payload.level === 'error' ? 'error' : (payload.level === 'success' ? 'success' : 'info');
            const el = document.createElement('div');
            el.id = NOTICE_ID;
            el.setAttribute('data-sp-level', level);
            el.setAttribute('role', level === 'error' ? 'alert' : 'status');
            el.setAttribute('aria-live', level === 'error' ? 'assertive' : 'polite');

            const body = document.createElement('div');
            body.className = 'sp-notice-body';
            if (payload.title) {
                const title = document.createElement('div');
                title.className = 'sp-notice-title';
                title.textContent = String(payload.title);
                body.appendChild(title);
            }
            const msg = document.createElement('div');
            msg.className = 'sp-notice-msg';
            msg.textContent = String(payload.message);
            body.appendChild(msg);

            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'sp-notice-close';
            closeBtn.setAttribute('aria-label', '关闭提示');
            closeBtn.textContent = '×';
            closeBtn.addEventListener('click', hide);

            el.appendChild(body);
            el.appendChild(closeBtn);
            document.body.appendChild(el);
            noticeEl = el;

            if (payload.form && typeof payload.form.addEventListener === 'function') {
                boundForm = payload.form;
                formInputHandler = () => hide();
                boundForm.addEventListener('input', formInputHandler, { once: true });
            }

            hideTimer = setTimeout(hide, level === 'error' ? 8000 : 5000);
            return true;
        }

        return {
            id: 'turbo-notice',
            routes: '*',
            bindGlobal,
            onNotice,
            unmount: hide,
            getPersistentNodes() {
                return noticeEl ? [noticeEl] : [];
            }
        };
    }

    // ==========================================
    // [module] ui/components/board_announcement.js
    // ==========================================
    function createBoardAnnouncementComponent(options) {
        const store = options.store;
        const onCollapseChange = options.onCollapseChange;
        let annToggleBtn = null;

        function syncUI(docRef) {
            const d = docRef || document;
            const fid = store.getRoute().fid;
            if (!fid) return;
            const st = store.getBoardCollapseState(fid);
            const cateThread = d.getElementById('cate_thread');
            if (cateThread && !st.ann && cateThread.style && cateThread.style.display === 'none') {
                cateThread.style.display = '';
            }
            if (annToggleBtn) {
                annToggleBtn.textContent = st.ann ? '展开公告 ▼' : '收起公告 ▲';
                annToggleBtn.setAttribute('aria-expanded', st.ann ? 'false' : 'true');
            }
        }

        function toggle(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const fid = store.getRoute().fid;
            if (!fid) return;
            store.setBoardCollapseField('ann', !store.getBoardCollapseState(fid).ann);
            if (typeof onCollapseChange === 'function') onCollapseChange();
            syncUI(document);
        }

        function mount(ctx) {
            const d = (ctx && ctx.document) || document;
            annToggleBtn = null;
            if (!store.getRoute().fid || !d.body) return;
            const cateThread = d.getElementById('cate_thread') || d.querySelector('.gonggao #tab_1');
            const headerBar = d.querySelector('ul.gongul') || d.querySelector('.gonggao');
            if (!cateThread || !headerBar) return;

            const nativeImg = d.getElementById('img_thread');
            if (nativeImg) {
                const anchor = nativeImg.closest ? nativeImg.closest('a') : nativeImg.parentNode;
                (anchor && anchor.tagName === 'A' ? anchor : nativeImg).classList.add('sp-ann-toggle-hidden');
            }

            // 清理站点仅含空格的占位 li（如 <li id="tab_t2"> </li>），让 ul.gongul li:empty 干净隐藏
            if (headerBar.tagName === 'UL' && headerBar.children) {
                const items = headerBar.children;
                for (let i = 0; i < items.length; i++) {
                    const li = items[i];
                    if (
                        li.tagName === 'LI' &&
                        (!li.children || li.children.length === 0) &&
                        !(li.textContent || '').trim() &&
                        !(li.classList && li.classList.contains('sp-ann-toggle-wrap'))
                    ) {
                        li.textContent = '';
                    }
                }
            }

            const existing = headerBar.querySelector('.sp-ann-toggle-btn');
            if (existing) {
                annToggleBtn = existing;
            } else {
                annToggleBtn = d.createElement('button');
                annToggleBtn.type = 'button';
                annToggleBtn.className = 'sp-ann-toggle-btn';
                if (headerBar.tagName === 'UL') {
                    const li = d.createElement('li');
                    li.className = 'sp-ann-toggle-wrap';
                    li.appendChild(annToggleBtn);
                    headerBar.appendChild(li);
                } else {
                    headerBar.appendChild(annToggleBtn);
                }
            }
            annToggleBtn.addEventListener('click', toggle);
            if (!headerBar.getAttribute('data-sp-ann-bar-bound')) {
                headerBar.setAttribute('data-sp-ann-bar-bound', '1');
                headerBar.addEventListener('click', (e) => {
                    if (e && e.target && e.target.closest) {
                        if (e.target.closest('.sp-ann-toggle-btn')) return;
                        if (e.target.closest('li.normal a')) return;
                    }
                    toggle(e);
                });
            }
            syncUI(d);
        }

        return {
            id: 'board-announcement',
            routes: ['thread'],
            mount,
            update: (ctx) => syncUI(ctx && ctx.document),
            unmount() {
                annToggleBtn = null;
            },
            syncUI
        };
    }

    // ==========================================
    // [module] ui/components/pinned_threads.js
    // ==========================================
    function createPinnedThreadsComponent(options) {
        const store = options.store;
        const onCollapseChange = options.onCollapseChange;
        let pinToggleRow = null;
        let pinnedCount = 0;

        function syncUI() {
            const fid = store.getRoute().fid;
            if (!fid || !pinToggleRow) return;
            const st = store.getBoardCollapseState(fid);
            const titleEl = pinToggleRow.querySelector('.sp-pin-bar-title-text');
            const badgeEl = pinToggleRow.querySelector('.sp-pin-bar-badge');
            const actionEl = pinToggleRow.querySelector('.sp-pin-bar-action');
            if (titleEl) titleEl.textContent = '📌 置顶与版块公告帖';
            if (badgeEl) badgeEl.textContent = st.pin ? `已收起 ${pinnedCount} 条` : `共 ${pinnedCount} 条`;
            if (actionEl) actionEl.textContent = st.pin ? '展开 ▼' : '收起 ▲';
            pinToggleRow.setAttribute('aria-expanded', st.pin ? 'false' : 'true');
        }

        function toggle(e) {
            if (e) { e.preventDefault(); e.stopPropagation(); }
            const fid = store.getRoute().fid;
            if (!fid) return;
            store.setBoardCollapseField('pin', !store.getBoardCollapseState(fid).pin);
            if (typeof onCollapseChange === 'function') onCollapseChange();
            syncUI();
        }

        function mount(ctx) {
            const d = (ctx && ctx.document) || document;
            pinToggleRow = null;
            pinnedCount = 0;
            if (!store.getRoute().fid || !d.body) return;
            const table = d.getElementById('ajaxtable');
            if (!table) return;

            const allRows = Array.from(table.querySelectorAll('tr'));
            if (!allRows.length) return;

            let headerRowIdx = -1, normalSepRow = null, normalSepIdx = -1, colCount = 6;
            for (let i = 0; i < allRows.length; i++) {
                const r = allRows[i];
                if (!r.classList || !r.classList.contains('tr2')) continue;
                const txt = (r.textContent || '').replace(/\s+/g, '');
                if (txt.includes('普通主题')) {
                    normalSepRow = r;
                    normalSepIdx = i;
                    const firstCell = r.children && r.children[0];
                    const cs = firstCell ? parseInt(firstCell.getAttribute('colspan'), 10) : 0;
                    if (cs > 0) colCount = cs;
                    break;
                } else if (headerRowIdx === -1 && (txt.includes('文章') || txt.includes('主题') || txt.includes('作者'))) {
                    headerRowIdx = i;
                    let sum = 0;
                    for (let c = 0; c < r.children.length; c++) {
                        sum += parseInt(r.children[c].getAttribute('colspan'), 10) || 1;
                    }
                    if (sum > 0) colCount = sum;
                }
            }

            const pinnedRows = [];
            const start = headerRowIdx > -1 ? headerRowIdx + 1 : 0;
            if (normalSepIdx > -1) {
                for (let i = start; i < normalSepIdx; i++) {
                    if (allRows[i].classList && allRows[i].classList.contains('tr3')) pinnedRows.push(allRows[i]);
                }
            } else {
                // 无「普通主题」分隔行时（如第 2 页起），严格只匹配真实置顶/公告图标行，绝不误判普通帖子
                for (let i = start; i < allRows.length; i++) {
                    const r = allRows[i];
                    if (!r.classList || !r.classList.contains('tr3')) continue;
                    if (r.querySelector && r.querySelector('img[src*="headtopic"], img[src*="/anc.gif"]')) {
                        pinnedRows.push(r);
                    } else {
                        break;
                    }
                }
            }

            if (!pinnedRows.length) return;
            pinnedCount = pinnedRows.length;
            for (let i = 0; i < pinnedRows.length; i++) pinnedRows[i].setAttribute('data-sp-pinned', '1');
            if (normalSepRow) normalSepRow.setAttribute('data-sp-normal-sep', '1');

            const existingBar = table.querySelector('tr.sp-pin-toggle-row');
            if (existingBar) {
                pinToggleRow = existingBar;
            } else {
                const tr = d.createElement('tr');
                tr.className = 'sp-pin-toggle-row';
                const td = d.createElement('td');
                td.setAttribute('colspan', String(colCount));
                td.innerHTML = '<div class="sp-pin-bar-inner"><span class="sp-pin-bar-title"><span class="sp-pin-bar-title-text"></span><span class="sp-pin-bar-badge"></span></span><span class="sp-pin-bar-action"></span></div>';
                tr.appendChild(td);
                if (pinnedRows[0].parentNode) {
                    pinnedRows[0].parentNode.insertBefore(tr, pinnedRows[0]);
                    pinToggleRow = tr;
                }
            }
            if (pinToggleRow) pinToggleRow.addEventListener('click', toggle);
            syncUI();
        }

        return {
            id: 'pinned-threads',
            routes: ['thread'],
            mount,
            update: () => syncUI(),
            unmount() {
                pinToggleRow = null;
                pinnedCount = 0;
            },
            syncUI
        };
    }

    // ==========================================
    // [module] ui/components/moderator_columns.js
    // ==========================================
    function optimizeModeratorColumns(enable, rootNode) {
        const root = rootNode || document.body;
        if (!root) return;
        const tables = root.querySelectorAll('#content table, .t table');
        for (let i = 0; i < tables.length; i++) {
            const table = tables[i];
            if (!enable) {
                if (table.getAttribute('data-sp-empty-mod') === '1') {
                    table.removeAttribute('data-sp-empty-mod');
                    const headers = table.querySelectorAll('[data-sp-orig-colspan]');
                    for (let h = 0; h < headers.length; h++) {
                        headers[h].setAttribute('colspan', headers[h].getAttribute('data-sp-orig-colspan'));
                        headers[h].removeAttribute('data-sp-orig-colspan');
                    }
                }
                continue;
            }
            const tr2 = table.querySelector('tr.tr2');
            if (!tr2 || !tr2.children || tr2.children.length < 3) continue;
            const headCells = tr2.children;
            if ((headCells[headCells.length - 1].textContent || '').replace(/\s+/g, '') !== '版主') continue;
            const rows = table.querySelectorAll('tr.tr3');
            if (!rows.length) continue;

            let allEmpty = true;
            for (let r = 0; r < rows.length; r++) {
                const cells = rows[r].children;
                if (cells && cells.length && (cells[cells.length - 1].textContent || '').replace(/[\s\u00a0]+/g, '').length > 0) {
                    allEmpty = false;
                    break;
                }
            }
            if (allEmpty) {
                let totalCols = 0;
                for (let c = 0; c < headCells.length; c++) totalCols += parseInt(headCells[c].getAttribute('colspan'), 10) || 1;
                table.setAttribute('data-sp-empty-mod', '1');
                const spanCells = table.querySelectorAll('[colspan]');
                for (let h = 0; h < spanCells.length; h++) {
                    const cell = spanCells[h];
                    const curSpan = parseInt(cell.getAttribute('colspan'), 10);
                    if (curSpan === totalCols && curSpan >= 3 && !cell.getAttribute('data-sp-orig-colspan')) {
                        cell.setAttribute('data-sp-orig-colspan', String(curSpan));
                        cell.setAttribute('colspan', String(curSpan - 1));
                    }
                }
            }
        }
    }

    function createModeratorColumnsComponent(options) {
        const store = options.store;
        return {
            id: 'moderator-columns',
            routes: '*',
            transform(ctx) {
                if (store.isDarkEffective()) optimizeModeratorColumns(true, ctx.body);
            },
            update() {
                optimizeModeratorColumns(store.isDarkEffective(), document.body);
            }
        };
    }

    // ==========================================
    // [module] ui/components/page_enhancers.js
    // ==========================================
    function enhanceFriendLinks(rootNode) {
        const scope = rootNode || document.body;
        if (!scope || !scope.querySelector) return;
        const cateInfo = scope.querySelector('#cate_info');
        if (!cateInfo) return;
        const cells = cateInfo.querySelectorAll('th');
        for (let i = 0; i < cells.length; i++) {
            const th = cells[i];
            const links = th.querySelectorAll('a[href]');
            if (links.length < 3) continue;
            th.setAttribute('data-sp-friend-links', '1');
            for (let j = 0; j < links.length; j++) {
                const a = links[j];
                const txt = (a.textContent || '').trim();
                if (txt.startsWith('[') && txt.endsWith(']') && txt.length > 2) {
                    a.textContent = txt.slice(1, -1).trim();
                }
            }
        }
    }

    function enhanceSearchPage(rootNode, route) {
        if (!route || route.name !== 'search') return;
        const scope = rootNode || document.body;
        if (!scope || !scope.querySelectorAll) return;
        const forms = scope.querySelectorAll('form');
        for (let i = 0; i < forms.length; i++) {
            const f = forms[i];
            const act = (f.getAttribute('action') || '').toLowerCase();
            if (act && !act.includes('search.php')) continue;
            f.setAttribute('data-sp-search-form', '1');
            const outerCard = f.closest ? f.closest('.t') : null;
            if (outerCard) {
                outerCard.setAttribute('data-sp-search-card', '1');
            } else {
                const innerCards = f.querySelectorAll('.t');
                for (let j = 0; j < innerCards.length; j++) innerCards[j].setAttribute('data-sp-search-card', '1');
            }
        }
    }

    function enhancePostEditorPage(rootNode) {
        const scope = rootNode || document.body;
        if (!scope || !scope.querySelector) return;
        if (!scope.querySelector('#editor-main')) return;
        const boldBtn = scope.querySelector('#editor-button #wy_bold');
        if (boldBtn && boldBtn.parentNode && !scope.querySelector('#editor-button .sp-ed-break')) {
            const brk = document.createElement('i');
            brk.className = 'sp-ed-break';
            brk.setAttribute('aria-hidden', 'true');
            boldBtn.parentNode.insertBefore(brk, boldBtn);
        }
        const titleInput = scope.querySelector('input[name="atc_title"]');
        if (!titleInput) return;
        if (!titleInput.getAttribute('placeholder')) {
            titleInput.setAttribute('placeholder', '请输入帖子标题...');
        }
        const wrap = titleInput.parentNode;
        if (wrap && wrap.nodeType === 1 && (wrap.tagName === 'DIV' || wrap.tagName === 'SPAN')) {
            wrap.setAttribute('data-sp-title-wrap', '1');
            const row = wrap.parentNode;
            if (row && row.nodeType === 1 && row.tagName === 'DIV' && row.id !== 'main' && row.id !== 'wrapA') {
                row.setAttribute('data-sp-title-row', '1');
            }
        }
    }

    function formatPollPercent(votes, total) {
        if (!(total > 0) || !(votes > 0)) return '0%';
        const pct = (votes / total) * 100;
        const rounded = Math.round(pct * 10) / 10;
        return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + '%';
    }

    function enhancePollForms(rootNode) {
        const scope = rootNode || document.body;
        if (!scope || !scope.querySelectorAll) return;
        const boxes = scope.querySelectorAll('.tt2');
        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            if (!box || (box.getAttribute && box.getAttribute('data-sp-poll') === '1')) continue;
            const form = box.closest ? box.closest('form') : null;
            const act = form ? (form.getAttribute('action') || '') : '';
            const isVoteForm = Boolean(form && (/(?:^|[?&-])action[-=]vote\b/i.test(act) || (form.getAttribute('name') || '').toLowerCase() === 'vote'));
            const hasVoteBar = Boolean(box.querySelector && box.querySelector('img[src*="tab-two.gif"]'));
            const hasVoteInput = Boolean(box.querySelector && box.querySelector('input[name^="voteid"]'));
            if (!isVoteForm && !hasVoteBar && !hasVoteInput) continue;

            box.setAttribute('data-sp-poll', '1');
            if (form) form.setAttribute('data-sp-poll-form', '1');

            const rows = box.querySelectorAll ? box.querySelectorAll('tr') : [];
            const optionRows = [];
            let sumVotes = 0;
            let maxVotes = 0;

            for (let r = 0; r < rows.length; r++) {
                const tr = rows[r];
                const th = tr.querySelector ? tr.querySelector('th') : null;
                const td = tr.querySelector ? tr.querySelector('td') : null;
                if (th && th.classList && th.classList.contains('h')) {
                    tr.setAttribute('data-sp-poll-head', '1');
                    continue;
                }
                if ((th && th.classList && th.classList.contains('tr4')) || (td && td.classList && td.classList.contains('tr4'))) {
                    tr.setAttribute('data-sp-poll-foot', '1');
                    if (td) {
                        const div = td.querySelector ? td.querySelector('div') : null;
                        const holder = div || td;
                        const kids = Array.from(holder.childNodes || []);
                        for (let k = 0; k < kids.length; k++) {
                            if (kids[k].nodeType === 3 && /^[\s\u00a0]+$/.test(kids[k].nodeValue || '')) {
                                kids[k].remove();
                            }
                        }
                    }
                    continue;
                }
                const hasOptionInput = Boolean(tr.querySelector && tr.querySelector('input[name^="voteid"]'));
                const barImg = td && td.querySelector ? td.querySelector('img[src*="tab-two.gif"]') : null;
                if (!hasOptionInput && !barImg) continue;

                let votes = null;
                if (td) {
                    const vm = (td.textContent || '').match(/(\d+)\s*票/);
                    if (vm) {
                        votes = parseInt(vm[1], 10) || 0;
                        sumVotes += votes;
                        if (votes > maxVotes) maxVotes = votes;
                    }
                }
                optionRows.push({ tr, th, td, barImg, votes });
            }

            for (let r = 0; r < optionRows.length; r++) {
                const { tr, th, td, barImg, votes } = optionRows[r];
                tr.setAttribute('data-sp-poll-row', '1');
                const isTop = maxVotes > 0 && votes === maxVotes;
                if (isTop) tr.setAttribute('data-sp-poll-top', '1');

                // 1. 左侧选项：用 <label class="sp-poll-opt"> 包裹，点击整项文字即可勾选单选/多选框
                const optCell = th || td;
                if (optCell && !(optCell.querySelector && optCell.querySelector('.sp-poll-opt'))) {
                    const inputEl = optCell.querySelector ? optCell.querySelector('input[type="radio"], input[type="checkbox"]') : null;
                    if (inputEl) {
                        const label = document.createElement('label');
                        label.className = 'sp-poll-opt';
                        const textSpan = document.createElement('span');
                        textSpan.className = 'sp-poll-opt-text';
                        const children = Array.from(optCell.childNodes || []);
                        label.appendChild(inputEl);
                        for (let c = 0; c < children.length; c++) {
                            if (children[c] !== inputEl) textSpan.appendChild(children[c]);
                        }
                        label.appendChild(textSpan);
                        optCell.appendChild(label);
                    } else if (th) {
                        const wrap = document.createElement('span');
                        wrap.className = 'sp-poll-opt sp-poll-opt-readonly';
                        const textSpan = document.createElement('span');
                        textSpan.className = 'sp-poll-opt-text';
                        const children = Array.from(th.childNodes || []);
                        for (let c = 0; c < children.length; c++) textSpan.appendChild(children[c]);
                        wrap.appendChild(textSpan);
                        th.appendChild(wrap);
                    }
                }

                // 2. 右侧票数条：替换老旧 tab-two.gif 为现代圆角进度条 + 百分比 + 票数（保留 viewvoter 会员列表等尾部节点）
                if (td && barImg && votes !== null && !(td.querySelector && td.querySelector('.sp-poll-meter'))) {
                    const voteTextRe = /^[\u00a0\s]*\d+[\u00a0\s]*票(?:[\u00a0\s]*\([\d.]+%\))?[\u00a0\s]*$/;
                    const dropNode = (n) => {
                        if (!n) return;
                        if (typeof n.remove === 'function') n.remove();
                        else if (n.parentNode && typeof n.parentNode.removeChild === 'function') n.parentNode.removeChild(n);
                    };
                    const nextNode = barImg.nextSibling;
                    if (nextNode && nextNode.nodeType === 3 && voteTextRe.test(nextNode.nodeValue || '')) {
                        dropNode(nextNode);
                    } else {
                        const kids = Array.from(td.childNodes || []);
                        for (let k = 0; k < kids.length; k++) {
                            if (kids[k].nodeType === 3 && voteTextRe.test(kids[k].nodeValue || '')) {
                                dropNode(kids[k]);
                                break;
                            }
                        }
                    }
                    const pctNum = sumVotes > 0 ? Math.min(100, Math.max(0, (votes / sumVotes) * 100)) : 0;
                    const meter = document.createElement('div');
                    meter.className = 'sp-poll-meter';
                    const track = document.createElement('div');
                    track.className = 'sp-poll-track';
                    const fill = document.createElement('div');
                    fill.className = 'sp-poll-fill';
                    if (votes > 0) fill.setAttribute('data-sp-nonzero', '1');
                    fill.style.width = `${pctNum.toFixed(1)}%`;
                    track.appendChild(fill);

                    const stat = document.createElement('span');
                    stat.className = 'sp-poll-stat';
                    const votesEl = document.createElement('strong');
                    votesEl.className = 'sp-poll-votes';
                    votesEl.textContent = `${votes} 票`;
                    const pctEl = document.createElement('span');
                    pctEl.className = 'sp-poll-pct';
                    pctEl.textContent = formatPollPercent(votes, sumVotes);
                    stat.appendChild(votesEl);
                    stat.appendChild(pctEl);

                    meter.appendChild(track);
                    meter.appendChild(stat);
                    if (barImg.parentNode) {
                        barImg.parentNode.insertBefore(meter, barImg);
                        barImg.remove();
                    } else {
                        td.insertBefore(meter, td.firstChild);
                    }
                }
            }
        }
    }

    function createPageEnhancersComponent() {
        return {
            id: 'page-enhancers',
            routes: '*',
            transform(ctx) {
                enhanceSearchPage(ctx.body, ctx.route);
                enhancePostEditorPage(ctx.body);
                enhanceFriendLinks(ctx.body);
                enhancePollForms(ctx.body);
            }
        };
    }

    // ==========================================
    // [module] ui/components/word_count.js
    // ==========================================
    let spWordCountEncoder = null;

    function getUtf8ByteLength(str) {
        if (!str) return 0;
        if (typeof TextEncoder === 'function') {
            if (!spWordCountEncoder) spWordCountEncoder = new TextEncoder();
            return spWordCountEncoder.encode(str).length;
        }
        let bytes = 0;
        for (let i = 0; i < str.length; i++) {
            const c = str.charCodeAt(i);
            if (c <= 0x7f) bytes += 1;
            else if (c <= 0x7ff) bytes += 2;
            else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i++; }
            else bytes += 3;
        }
        return bytes;
    }

    function getPhpwindByteLength(text, isMultiline) {
        if (!text) return 0;
        // 与 PHPWind 服务端保持一致：textarea 按 CRLF 换行并经 HTML 实体转义后计算 UTF-8 字节数
        const posted = (isMultiline ? String(text).replace(/\r\n|\r|\n/g, '\r\n') : String(text))
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
        return getUtf8ByteLength(posted);
    }

    function countUnicodeChars(str) {
        return str ? Array.from(String(str)).length : 0;
    }

    function parseSitePostLimits(ctx) {
        const route = ctx && ctx.route;
        if (route && route.name === 'message') {
            return { minBytes: 0, maxBytes: 1500, titleMaxChars: 0, titleMaxBytes: 75 };
        }
        let minBytes = 0;
        let maxBytes = 50000;
        const scanCode = (code) => {
            if (!code) return;
            const minM = code.match(/\bpostminchars\s*=\s*(?:parseInt\s*\(\s*['"]?)?(\d+)/);
            if (minM) minBytes = parseInt(minM[1], 10) || 0;
            const maxM = code.match(/\bpostmaxchars\s*=\s*(?:parseInt\s*\(\s*['"]?)?(\d+)/);
            if (maxM) {
                const v = parseInt(maxM[1], 10);
                if (v > 0) maxBytes = v;
            } else {
                const rangeM = code.match(/系统限制[^\d]{0,8}(\d+)\s*到\s*(\d+)/);
                if (rangeM) {
                    minBytes = parseInt(rangeM[1], 10) || 0;
                    const v = parseInt(rangeM[2], 10);
                    if (v > 0) maxBytes = v;
                }
            }
        };
        if (ctx && typeof ctx.html === 'string' && ctx.html) {
            scanCode(ctx.html);
        } else {
            const scripts = document.querySelectorAll ? document.querySelectorAll('script') : [];
            for (let i = 0; i < scripts.length; i++) {
                const s = scripts[i];
                if (s.src || (s.getAttribute && s.getAttribute('src'))) continue;
                scanCode(s.textContent || '');
            }
        }
        return { minBytes, maxBytes, titleMaxChars: 100, titleMaxBytes: 300 };
    }

    /**
     * 发帖 / 回复 / 短消息「字数检查」增强组件
     * - 捕获阶段拦截原生 checklength()，消除阻塞式白底 window.alert()，改用深/浅色轻提示展示完整统计
     * - 实时统计正文字符数、去空白字数、行数与 PHPWind UTF-8 字节数（兼容 WindCode 与所见即所得 iframe）
     * - 发帖页 / 短消息标题框旁显示实时字数与超限预警
     */
    function createWordCountComponent(options) {
        const opts = options || {};
        const notify = typeof opts.onNotice === 'function' ? opts.onNotice : null;

        let globalBound = false;
        let activeForm = null;
        let activeTextarea = null;
        let activeTitleInput = null;
        let activeTitleBadge = null;
        let activeTriggers = [];
        let activeLimits = { minBytes: 0, maxBytes: 50000, titleMaxChars: 100, titleMaxBytes: 300 };
        let debounceTimer = null;
        let iframeDelayTimer = null;
        const boundInputs = new WeakSet();
        const boundIframeDocs = new WeakSet();

        function isCheckLengthTrigger(node) {
            if (!node) return null;
            const el = node.nodeType === 3 ? node.parentNode : node;
            if (!el || el.nodeType !== 1) return null;
            const btn = el.closest ? el.closest('a, button, input[type="button"]') : el;
            if (!btn) return null;
            if (btn.getAttribute && btn.getAttribute('data-sp-word-check') === '1') return btn;
            const onclick = (btn.getAttribute && btn.getAttribute('onclick')) || '';
            const href = (btn.getAttribute && btn.getAttribute('href')) || '';
            if (/checklength\s*\(/i.test(onclick) || /checklength\s*\(/i.test(href)) return btn;
            const txt = (btn.tagName === 'INPUT' ? btn.value : btn.textContent) || '';
            if (btn.tagName === 'A' && btn.closest && btn.closest('#editor-tool') && txt.trim().startsWith('字数')) {
                return btn;
            }
            return null;
        }

        function findContentTextarea(scope) {
            const root = scope || document;
            if (!root || !root.querySelector) return null;
            return root.querySelector('textarea[name="atc_content"]') || root.querySelector('textarea#textarea');
        }

        function findFormForTrigger(trigger) {
            if (trigger && trigger.closest) {
                const f = trigger.closest('form');
                if (f && findContentTextarea(f)) return f;
            }
            if (activeForm && activeForm.isConnected) return activeForm;
            const ta = findContentTextarea(document);
            return ta && ta.closest ? ta.closest('form') : null;
        }

        function findEditorIframe(form) {
            const scope = form || document;
            if (!scope || !scope.querySelector) return null;
            return scope.querySelector('#htmlarea iframe') ||
                scope.querySelector('.wysiwyg iframe') ||
                (document.querySelector ? document.querySelector('#htmlarea iframe') : null);
        }

        function isWysiwygActive(form) {
            const tab = document.getElementById ? document.getElementById('wy_htmlmode') : null;
            if (tab && tab.classList && tab.classList.contains('buttonPressed')) return true;
            const ta = findContentTextarea(form);
            const ifr = findEditorIframe(form);
            return Boolean(ifr && ta && ta.style && ta.style.display === 'none');
        }

        function readContentText(form) {
            if (isWysiwygActive(form)) {
                const ifr = findEditorIframe(form);
                try {
                    const iDoc = ifr && (ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document));
                    if (iDoc && iDoc.body) {
                        const raw = typeof iDoc.body.innerText === 'string' ? iDoc.body.innerText : (iDoc.body.textContent || '');
                        const cleaned = raw === '\n' ? '' : raw.replace(/\r?\n$/, '');
                        return { text: cleaned, isWysiwyg: true };
                    }
                } catch (_) { /* fallback to textarea */ }
            }
            const ta = findContentTextarea(form);
            return { text: ta ? (ta.value || '') : '', isWysiwyg: false };
        }

        function computeStats(form, limits) {
            const lim = limits || activeLimits;
            const { text, isWysiwyg } = readContentText(form);
            const chars = countUnicodeChars(text);
            const nonSpaceChars = countUnicodeChars(text.replace(/\s+/g, ''));
            const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
            const bytes = getPhpwindByteLength(text, true);
            const overMax = lim.maxBytes > 0 && bytes > lim.maxBytes;
            const underMin = lim.minBytes > 0 && bytes < lim.minBytes;
            const nearMax = !overMax && lim.maxBytes > 0 && bytes >= Math.floor(lim.maxBytes * 0.85);

            const titleInput = (form && form.querySelector)
                ? (form.querySelector('input[name="atc_title"]') || form.querySelector('input[name="msg_title"]'))
                : null;
            let title = null;
            if (titleInput) {
                const rawTitle = (titleInput.value || '').trim();
                const titleChars = countUnicodeChars(rawTitle);
                const titleBytes = getPhpwindByteLength(rawTitle, false);
                const titleOver = (lim.titleMaxChars > 0 && titleChars > lim.titleMaxChars) ||
                    (lim.titleMaxBytes > 0 && titleBytes > lim.titleMaxBytes);
                const titleNear = !titleOver && (
                    (lim.titleMaxChars > 0 && titleChars >= Math.floor(lim.titleMaxChars * 0.85)) ||
                    (lim.titleMaxBytes > 0 && titleBytes >= Math.floor(lim.titleMaxBytes * 0.85))
                );
                title = {
                    chars: titleChars,
                    bytes: titleBytes,
                    maxChars: lim.titleMaxChars,
                    maxBytes: lim.titleMaxBytes,
                    over: titleOver,
                    near: titleNear
                };
            }

            return {
                chars,
                nonSpaceChars,
                lines,
                bytes,
                minBytes: lim.minBytes,
                maxBytes: lim.maxBytes,
                overMax,
                underMin,
                nearMax,
                isWysiwyg,
                title
            };
        }

        function formatCompactNumber(n) {
            return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        }

        function updateUI() {
            if (!activeForm || !activeForm.isConnected) return;
            const st = computeStats(activeForm, activeLimits);
            const state = st.overMax || (st.underMin && st.bytes > 0) ? 'error' : (st.nearMax ? 'warn' : '');
            let label = '字数检查';
            if (st.chars > 0 || st.bytes > 0) {
                if (st.overMax) label = `字数超限 · ${st.bytes}/${st.maxBytes}B`;
                else if (st.underMin) label = `字数不足 · ${st.bytes}/${st.minBytes}B`;
                else label = st.maxBytes > 0 ? `字数 ${st.chars} · ${st.bytes}/${st.maxBytes}B` : `字数 ${st.chars} · ${st.bytes}B`;
            }
            const tip = `正文 ${st.chars} 字（去空白 ${st.nonSpaceChars} 字）/ ${st.bytes} 字节（限制 ${st.minBytes}~${st.maxBytes} 字节），点击查看详情`;

            for (let i = 0; i < activeTriggers.length; i++) {
                const tr = activeTriggers[i];
                if (!tr || !tr.isConnected) continue;
                if (tr.tagName === 'INPUT') tr.value = label;
                else tr.textContent = label;
                tr.setAttribute('title', tip);
                if (state) tr.setAttribute('data-sp-count-state', state);
                else tr.removeAttribute('data-sp-count-state');
            }

            if (activeTitleBadge && activeTitleBadge.isConnected && st.title) {
                const rinspHint = activeTitleBadge.parentNode && activeTitleBadge.parentNode.querySelector &&
                    activeTitleBadge.parentNode.querySelector('.rinsp-input-max-hint');
                if (rinspHint) {
                    activeTitleBadge.style.display = 'none';
                } else {
                    if (activeTitleBadge.style && activeTitleBadge.style.display === 'none') activeTitleBadge.style.display = '';
                    const t = st.title;
                    let badgeText = '';
                    if (t.maxChars > 0) {
                        badgeText = (t.maxBytes > 0 && t.bytes > t.maxBytes)
                            ? `${t.bytes}/${t.maxBytes}B 超限`
                            : `${t.chars}/${t.maxChars} 字`;
                    } else if (t.maxBytes > 0) {
                        badgeText = `${t.bytes}/${t.maxBytes}B`;
                    }
                    activeTitleBadge.textContent = badgeText;
                    activeTitleBadge.setAttribute('title', `标题：${t.chars} 字 / ${t.bytes} 字节${t.maxBytes ? `（上限 ${t.maxChars ? `${t.maxChars} 字 / ` : ''}${t.maxBytes} 字节）` : ''}`);
                    const tState = t.over ? 'error' : (t.near ? 'warn' : '');
                    if (tState) activeTitleBadge.setAttribute('data-sp-count-state', tState);
                    else activeTitleBadge.removeAttribute('data-sp-count-state');
                }
            }
        }

        function scheduleUpdate(delayMs) {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                debounceTimer = null;
                updateUI();
            }, typeof delayMs === 'number' ? delayMs : 60);
        }

        function bindWysiwygIframeListeners() {
            if (!activeForm || !activeForm.isConnected) return;
            const ifr = findEditorIframe(activeForm);
            if (!ifr) return;
            try {
                const iDoc = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
                if (!iDoc || boundIframeDocs.has(iDoc) || typeof iDoc.addEventListener !== 'function') return;
                boundIframeDocs.add(iDoc);
                const onEdit = () => scheduleUpdate(60);
                iDoc.addEventListener('input', onEdit);
                iDoc.addEventListener('keyup', onEdit);
            } catch (_) { /* cross-origin */ }
        }

        function showDetailedCheck(trigger) {
            const form = findFormForTrigger(trigger);
            if (!form) return;
            if (form === activeForm) updateUI();
            const st = computeStats(form, activeLimits);
            const lines = [];
            const maxPart = st.maxBytes > 0 ? ` / ${formatCompactNumber(st.maxBytes)} 字节` : ' 字节';
            let statusNote = '';
            if (st.overMax) {
                statusNote = `（超出 ${formatCompactNumber(st.bytes - st.maxBytes)} 字节）`;
            } else if (st.underMin) {
                statusNote = `（最少需 ${formatCompactNumber(st.minBytes)} 字节，还差 ${formatCompactNumber(st.minBytes - st.bytes)} 字节）`;
            } else if (st.maxBytes > 0) {
                statusNote = `（剩余 ${formatCompactNumber(st.maxBytes - st.bytes)} 字节）`;
            }
            lines.push(`正文：${formatCompactNumber(st.chars)} 字（去空白 ${formatCompactNumber(st.nonSpaceChars)} 字${st.lines > 1 ? `，${st.lines} 行` : ''}）· ${formatCompactNumber(st.bytes)}${maxPart}${statusNote}${st.isWysiwyg ? ' [所见即所得]' : ''}`);

            if (st.title && (st.title.chars > 0 || st.title.over)) {
                const t = st.title;
                const charPart = t.maxChars > 0 ? `${t.chars} / ${t.maxChars} 字 · ` : `${t.chars} 字 · `;
                const bytePart = t.maxBytes > 0 ? `${t.bytes} / ${t.maxBytes} 字节` : `${t.bytes} 字节`;
                lines.push(`标题：${charPart}${bytePart}${t.over ? '（已超出上限）' : ''}`);
            }

            let level = 'info';
            let title = '字数检查';
            if (st.overMax) {
                level = 'error';
                title = '正文字数超出限制';
            } else if (st.underMin) {
                level = 'error';
                title = '正文字数不足';
            } else if (st.title && st.title.over) {
                level = 'error';
                title = '标题字数超出限制';
            } else if (st.bytes > 0) {
                level = 'success';
                title = '字数检查正常';
            }

            const payload = { level, title, message: lines.join('\n') };
            if (notify && notify(payload) === true) return;
            if (typeof window.alert === 'function') {
                try { window.alert(`${title}\n${payload.message}`); } catch (_) { /* ignore */ }
            }
        }

        function mountForm(ctx) {
            const ta = findContentTextarea(document);
            if (!ta) return;
            const form = ta.closest ? ta.closest('form') : null;
            if (!form) return;

            activeForm = form;
            activeTextarea = ta;
            activeLimits = parseSitePostLimits(ctx);
            activeTriggers = [];

            // 1. 收集页面原生「字数检查」入口（#editor-tool 或表单内 onclick/href="checklength(...)"）
            const candidates = form.querySelectorAll ? Array.from(form.querySelectorAll('a, button, input[type="button"]')) : [];
            const editorTool = document.getElementById ? document.getElementById('editor-tool') : null;
            if (editorTool && editorTool.querySelectorAll) {
                const toolLinks = editorTool.querySelectorAll('a, button');
                for (let i = 0; i < toolLinks.length; i++) {
                    if (candidates.indexOf(toolLinks[i]) === -1) candidates.push(toolLinks[i]);
                }
            }
            for (let i = 0; i < candidates.length; i++) {
                const tr = isCheckLengthTrigger(candidates[i]);
                if (tr && activeTriggers.indexOf(tr) === -1) {
                    tr.setAttribute('data-sp-word-check', '1');
                    activeTriggers.push(tr);
                }
            }

            // 2. 若快速回复/短消息表单未自带「字数检查」按钮，则在提交按钮旁补充一枚紧凑实时字数胶囊
            if (!activeTriggers.length) {
                const existing = form.querySelector ? form.querySelector('.sp-wc-pill[data-sp-word-check="1"]') : null;
                if (existing) {
                    activeTriggers.push(existing);
                } else {
                    const submitBtn = form.querySelector &&
                        (form.querySelector('input[type="submit"][name="Submit"], button[type="submit"][name="Submit"]') ||
                         form.querySelector('input[type="submit"], button[type="submit"]'));
                    const hostParent = (submitBtn && submitBtn.parentNode) || ta.parentNode;
                    if (hostParent && typeof hostParent.insertBefore === 'function') {
                        const pill = document.createElement('a');
                        pill.href = 'javascript:;';
                        pill.setAttribute('role', 'button');
                        pill.className = 'sp-wc-pill';
                        pill.setAttribute('data-sp-word-check', '1');
                        pill.textContent = '字数检查';
                        if (submitBtn && submitBtn.parentNode === hostParent) {
                            hostParent.insertBefore(pill, submitBtn.nextSibling);
                        } else {
                            hostParent.appendChild(pill);
                        }
                        activeTriggers.push(pill);
                    }
                }
            }

            // 3. 在发帖页标题行（[data-sp-title-wrap="1"]）或短消息标题框旁挂载实时标题字数计数
            activeTitleInput = form.querySelector
                ? (form.querySelector('input[name="atc_title"]') || form.querySelector('input[name="msg_title"]'))
                : null;
            activeTitleBadge = null;
            if (activeTitleInput && activeTitleInput.parentNode) {
                const titleParent = activeTitleInput.parentNode;
                const isPostTitleWrap = titleParent.getAttribute && titleParent.getAttribute('data-sp-title-wrap') === '1';
                const isMsgTitle = (activeTitleInput.name || activeTitleInput.getAttribute('name')) === 'msg_title';
                if (isPostTitleWrap || isMsgTitle) {
                    let badge = titleParent.querySelector ? titleParent.querySelector('.sp-title-wc') : null;
                    if (!badge) {
                        badge = document.createElement('span');
                        badge.className = 'sp-title-wc';
                        if (typeof titleParent.insertBefore === 'function') {
                            titleParent.insertBefore(badge, activeTitleInput.nextSibling);
                        } else {
                            titleParent.appendChild(badge);
                        }
                    }
                    activeTitleBadge = badge;
                }
            }

            // 4. 绑定实时输入事件（防抖 60ms，零卡顿）
            const bindField = (el) => {
                if (!el || boundInputs.has(el) || typeof el.addEventListener !== 'function') return;
                boundInputs.add(el);
                el.addEventListener('input', () => scheduleUpdate(60));
                el.addEventListener('change', () => updateUI());
            };
            bindField(activeTextarea);
            bindField(activeTitleInput);

            bindWysiwygIframeListeners();
            updateUI();
        }

        function unmount() {
            clearTimeout(debounceTimer);
            debounceTimer = null;
            clearTimeout(iframeDelayTimer);
            iframeDelayTimer = null;
            activeForm = null;
            activeTextarea = null;
            activeTitleInput = null;
            activeTitleBadge = null;
            activeTriggers = [];
        }

        function bindGlobal() {
            if (globalBound) return;
            globalBound = true;
            // 捕获阶段拦截「字数检查」点击，阻止原生阻塞式 alert()，并同步编辑器按钮/表情插入后的计数
            document.addEventListener('click', (e) => {
                if (!e) return;
                const trigger = isCheckLengthTrigger(e.target);
                if (trigger) {
                    e.preventDefault();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                    else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    showDetailedCheck(trigger);
                    return;
                }
                if (!activeForm || !activeForm.isConnected) return;
                const raw = e.target;
                const el = raw && raw.nodeType === 3 ? raw.parentNode : raw;
                if (!el || !el.closest) return;
                if (el.id === 'wy_htmlmode' || el.closest('#wy_htmlmode')) {
                    clearTimeout(iframeDelayTimer);
                    iframeDelayTimer = setTimeout(() => {
                        bindWysiwygIframeListeners();
                        updateUI();
                    }, 80);
                    return;
                }
                if (el.closest('#editor-tab, #editor-button, #editor-tool, #editor-side, #smiliebox, #menu_show, #showface')) {
                    scheduleUpdate(80);
                }
            }, true);
        }

        return {
            id: 'word-count',
            routes: '*',
            bindGlobal,
            mount: mountForm,
            afterHydrate(ctx) {
                if (!activeForm || !activeForm.isConnected) mountForm(ctx);
                else {
                    activeLimits = parseSitePostLimits(ctx);
                    bindWysiwygIframeListeners();
                    updateUI();
                }
            },
            recheck: updateUI,
            unmount
        };
    }

    // ==========================================
    // [module] ui/components/broken_images.js
    // ==========================================
    const CSS_ICON_PROTECT_RE = /images\/(colorimagination|wind|post\/c_editor)\//i;
    const AVATAR_SRC_RE = /attachment\/upload\/|\/images\/face\//i;

    function buildRetryUrl(origSrc) {
        try {
            const u = new URL(origSrc, window.location.href);
            u.searchParams.set('_sp_retry', String(Date.now()));
            return u.href;
        } catch (_) {
            const sep = origSrc.includes('?') ? '&' : '?';
            return origSrc + sep + '_sp_retry=' + Date.now();
        }
    }

    function getShortHost(urlStr) {
        try {
            return new URL(urlStr, window.location.href).hostname || '';
        } catch (_) {
            return '';
        }
    }

    function createBrokenImagesComponent(options) {
        const store = options.store;
        let errorBound = false;

        function handleBrokenImage(img) {
            if (!img || img.nodeType !== 1 || img.tagName !== 'IMG') return;
            if (img.getAttribute('data-sp-img-fallback')) return;
            // 兼容凛+延迟加载与安全模式占位图，避免把 defer 占位 GIF 误判为破损图
            if (img.hasAttribute('data-rinsp-defer-src') || (img.classList && img.classList.contains('rinsp-img-loading'))) return;
            if (document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('rinsp-safe-mode')) return;
            const rawSrc = img.getAttribute('src') || img.src || '';
            if (!rawSrc || /^data:|^blob:/i.test(rawSrc)) return;

            // 保留已由首帧 CSS SVG 替换的论坛 UI 图标，避免底层 gif 404 时误隐藏
            if (store.getConfig().replaceIcons && CSS_ICON_PROTECT_RE.test(rawSrc) && !/\/(face|smile)\//i.test(rawSrc)) {
                return;
            }

            const isAvatar =
                (img.classList && img.classList.contains('pic')) ||
                Boolean(img.closest && img.closest('.user-pic, .avatar, #infobox, #u-portrait')) ||
                AVATAR_SRC_RE.test(rawSrc);

            if (isAvatar) {
                img.setAttribute('data-sp-broken-src', rawSrc);
                img.setAttribute('data-sp-img-fallback', 'avatar');
                img.setAttribute('alt', '');
                img.setAttribute('title', '头像加载失败');
                img.removeAttribute('width');
                img.removeAttribute('height');
                img.src = ICON_SVGS.avatar_fallback;
                return;
            }

            if (img.closest && img.closest('#wall .section-text')) {
                img.setAttribute('data-sp-broken-src', rawSrc);
                img.setAttribute('data-sp-img-fallback', 'wall-cover');
                img.setAttribute('alt', '');
                img.setAttribute('title', '封面加载失败');
                img.src = ICON_SVGS.wall_no_cover;
                return;
            }

            const isContentImg =
                Boolean(img.closest && img.closest('.tpc_content, .f14, #cate_thread, .gonggao, blockquote, .blockquote, [id^="att_"]')) ||
                img.hasAttribute('data-original-src');

            if (isContentImg && img.parentNode) {
                const origSrc = img.getAttribute('data-original-src') || rawSrc;
                img.setAttribute('data-sp-broken-src', origSrc);
                img.setAttribute('data-sp-img-fallback', 'card');

                const card = document.createElement('span');
                card.className = 'sp-img-fallback-card';

                const icon = document.createElement('img');
                icon.className = 'sp-img-fallback-icon';
                icon.src = ICON_SVGS.img_broken;
                icon.setAttribute('alt', '');
                icon.setAttribute('data-sp-img-fallback', 'ui');
                card.appendChild(icon);

                const label = document.createElement('span');
                label.textContent = '图片加载失败';
                card.appendChild(label);

                const host = getShortHost(origSrc);
                if (host) {
                    const hostEl = document.createElement('span');
                    hostEl.className = 'sp-img-fallback-host';
                    hostEl.textContent = host;
                    hostEl.title = origSrc;
                    card.appendChild(hostEl);
                }

                const retryBtn = document.createElement('button');
                retryBtn.type = 'button';
                retryBtn.className = 'sp-img-retry-btn';
                retryBtn.textContent = '重试加载';
                retryBtn.addEventListener('click', (ev) => {
                    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
                    retryBtn.disabled = true;
                    retryBtn.textContent = '加载中...';
                    img.referrerPolicy = 'no-referrer';
                    const onLoad = () => {
                        img.removeEventListener('error', onErr);
                        if (img.naturalWidth > 0) {
                            img.removeAttribute('data-sp-img-fallback');
                            if (card.parentNode) card.remove();
                        } else {
                            onErr();
                        }
                    };
                    const onErr = () => {
                        img.removeEventListener('load', onLoad);
                        retryBtn.disabled = false;
                        retryBtn.textContent = '重试仍失败';
                    };
                    img.addEventListener('load', onLoad, { once: true });
                    img.addEventListener('error', onErr, { once: true });
                    img.src = buildRetryUrl(origSrc);
                });
                card.appendChild(retryBtn);

                if (/^https?:\/\/|^\/\//i.test(origSrc)) {
                    const openLink = document.createElement('a');
                    openLink.className = 'sp-img-open-link';
                    openLink.href = origSrc;
                    openLink.target = '_blank';
                    openLink.rel = 'noreferrer noopener';
                    openLink.textContent = '打开原图 ↗';
                    card.appendChild(openLink);
                }

                if (img.nextSibling) img.parentNode.insertBefore(card, img.nextSibling);
                else img.parentNode.appendChild(card);
                return;
            }

            // 其余失效装饰/友链/横幅图静默隐藏，避免出现竖排残缺 alt 文字
            img.setAttribute('data-sp-broken-src', rawSrc);
            img.setAttribute('data-sp-img-fallback', 'hidden');
        }

        function repairIn(root) {
            const scope = root || document.body;
            if (!scope || !scope.querySelectorAll) return;
            const imgs = scope.querySelectorAll('img');
            for (let i = 0; i < imgs.length; i++) {
                const img = imgs[i];
                if (img.complete && img.naturalWidth === 0) {
                    handleBrokenImage(img);
                }
            }
        }

        return {
            id: 'broken-images',
            routes: '*',
            bindGlobal() {
                if (errorBound) return;
                errorBound = true;
                document.addEventListener('error', (e) => {
                    if (e && e.target && e.target.tagName === 'IMG') {
                        handleBrokenImage(e.target);
                    }
                }, true);
            },
            afterHydrate(ctx) {
                repairIn(ctx && ctx.body);
            }
        };
    }

    // ==========================================
    // [module] ui/components/rinsp_compat.js
    // ==========================================
    /**
     * 「凛+」共存检测与运行期协调组件
     * - 覆盖凛+异步初始化（interactive/complete 之后）的时间差，同步 data-sp-rinsp、恢复 html 锁色
     * - 协调标题字数徽章避让，并在双暗黑同时开启时给出一次性轻提示
     */
    function createRinspCompatComponent(options) {
        const opts = options || {};
        const store = opts.store;
        const theme = opts.theme;
        const notify = typeof opts.onNotice === 'function' ? opts.onNotice : null;
        const onDetected = typeof opts.onDetected === 'function' ? opts.onDetected : null;
        let delayTimer = null;
        let loadBound = false;
        let dualWarned = false;

        function maybeWarnDualDark() {
            if (dualWarned || !notify || !store || !store.isDarkEffective() || !isRinspDarkActive()) return;
            try {
                if (typeof sessionStorage !== 'undefined' && sessionStorage && sessionStorage.getItem('sp_dark_rinsp_dual_warned') === '1') {
                    dualWarned = true;
                    return;
                }
                if (typeof sessionStorage !== 'undefined' && sessionStorage) {
                    sessionStorage.setItem('sp_dark_rinsp_dual_warned', '1');
                }
            } catch (_) { /* ignore */ }
            dualWarned = true;
            notify({
                level: 'info',
                title: '检测到「凛+」暗黑模式同时开启',
                message: '两套暗黑同时开启可能导致双重反色。建议在凛+悬浮菜单（⚙️ → 关闭暗黑模式）关闭凛+自带暗黑，由本脚本统一提供深色主题与凛+适配。'
            });
        }

        function syncCompat() {
            const present = isRinspPresent();
            const root = document.documentElement;
            if (!present) {
                if (root && root.getAttribute && root.getAttribute('data-sp-rinsp') === '1') {
                    root.removeAttribute('data-sp-rinsp');
                }
                return;
            }
            if (root && root.getAttribute && root.getAttribute('data-sp-rinsp') !== '1') {
                root.setAttribute('data-sp-rinsp', '1');
            }
            if (theme && typeof theme.applyRoot === 'function') theme.applyRoot();
            if (onDetected) onDetected();
            maybeWarnDualDark();
        }

        return {
            id: 'rinsp-compat',
            routes: '*',
            bindGlobal() {
                if (loadBound) return;
                loadBound = true;
                if (typeof window !== 'undefined' && window.addEventListener) {
                    window.addEventListener('load', () => {
                        syncCompat();
                        clearTimeout(delayTimer);
                        delayTimer = setTimeout(syncCompat, 180);
                    }, { once: true });
                }
            },
            mount() {
                syncCompat();
                clearTimeout(delayTimer);
                delayTimer = setTimeout(syncCompat, 180);
            },
            afterHydrate: syncCompat,
            update: maybeWarnDualDark,
            unmount() {
                clearTimeout(delayTimer);
                delayTimer = null;
            }
        };
    }

    // ==========================================
    // [module] ui/components/late_boot_hint.js
    // ==========================================
    function getNavigationType() {
        try {
            if (typeof performance !== 'undefined' && performance && typeof performance.getEntriesByType === 'function') {
                const list = performance.getEntriesByType('navigation');
                if (list && list[0] && list[0].type) return list[0].type;
            }
        } catch (_) { /* ignore */ }
        return '';
    }

    function getFirstPaintTime() {
        try {
            if (typeof performance !== 'undefined' && performance && typeof performance.getEntriesByType === 'function') {
                const list = performance.getEntriesByType('paint');
                if (list && list.length) {
                    let fcp = null;
                    for (let i = 0; i < list.length; i++) {
                        const entry = list[i];
                        if (!entry || typeof entry.startTime !== 'number' || !(entry.startTime > 0)) continue;
                        if (entry.name === 'first-paint') return entry.startTime;
                        if (entry.name === 'first-contentful-paint' && fcp === null) fcp = entry.startTime;
                    }
                    if (fcp !== null) return fcp;
                }
            }
        } catch (_) { /* ignore */ }
        return null;
    }

    function supportsPaintTiming() {
        return typeof PerformancePaintTiming === 'function';
    }

    function readLateHintState() {
        const saved = readStoreValue(LATE_HINT_STORAGE_KEY);
        return {
            streak: (saved && typeof saved.streak === 'number' && saved.streak > 0) ? saved.streak : 0,
            dismissed: Boolean(saved && saved.dismissed)
        };
    }

    /**
     * 注入偏晚（冷启动/刷新白闪）自检提示组件
     * - 仅在首屏 navigate / reload 且真实发生白闪（排除凛+等其他 document-start 插件样式表，并结合 first-paint 校验）连续 LATE_HINT_THRESHOLD 次时弹出
     * - 切到 UserScripts API Dynamic 或 Firefox 等真 document-start 环境后自动清零不再出现
     */
    function createLateBootHintComponent(options) {
        const store = options.store;
        let hintEl = null;
        let deferTimer = null;
        let deferLoadHandler = null;

        function cancelDeferred() {
            if (deferTimer !== null) {
                clearTimeout(deferTimer);
                deferTimer = null;
            }
            if (deferLoadHandler && typeof window.removeEventListener === 'function') {
                window.removeEventListener('load', deferLoadHandler);
            }
            deferLoadHandler = null;
        }

        function close() {
            cancelDeferred();
            if (hintEl && hintEl.parentNode) hintEl.remove();
            hintEl = null;
        }

        function show() {
            if (!document.body || (hintEl && hintEl.isConnected)) return;
            const el = document.createElement('div');
            el.id = LATE_HINT_ID;
            el.setAttribute('role', 'status');
            el.setAttribute('aria-live', 'polite');

            const head = document.createElement('div');
            head.className = 'sp-late-head';
            const title = document.createElement('span');
            title.className = 'sp-late-title';
            title.textContent = '检测到打开 / 刷新存在瞬间白闪';
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'sp-late-close';
            closeBtn.setAttribute('aria-label', '关闭提示');
            closeBtn.setAttribute('data-sp-late-action', 'close');
            closeBtn.textContent = '×';
            closeBtn.addEventListener('click', () => {
                writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: false });
                close();
            });
            head.appendChild(title);
            head.appendChild(closeBtn);

            const desc = document.createElement('div');
            desc.className = 'sp-late-desc';
            desc.textContent = '在 Tampermonkey（设置 → 高级 → 安全 → Content Script API）切换为 UserScripts API Dynamic，即可消除刷新与地址栏打开白闪。';

            const preview = document.createElement('div');
            preview.className = 'sp-late-preview';
            preview.style.display = 'none';
            let previewLoaded = false;

            const actions = document.createElement('div');
            actions.className = 'sp-late-actions';

            const guideBtn = document.createElement('button');
            guideBtn.type = 'button';
            guideBtn.className = 'sp-late-btn sp-late-btn-primary';
            guideBtn.setAttribute('data-sp-late-action', 'guide');
            guideBtn.textContent = '查看设置图示';
            guideBtn.addEventListener('click', () => {
                const open = el.getAttribute('data-sp-expanded') !== '1';
                el.setAttribute('data-sp-expanded', open ? '1' : '0');
                preview.style.display = open ? 'block' : 'none';
                guideBtn.textContent = open ? '收起图示' : '查看设置图示';
                if (open && !previewLoaded) {
                    previewLoaded = true;
                    const link = document.createElement('a');
                    link.className = 'sp-late-img-link';
                    link.href = LATE_HINT_IMG_URL;
                    link.target = '_blank';
                    link.rel = 'noreferrer noopener';
                    const img = document.createElement('img');
                    img.className = 'sp-late-img';
                    img.src = LATE_HINT_IMG_URL;
                    img.referrerPolicy = 'no-referrer';
                    img.setAttribute('alt', 'Tampermonkey UserScripts API Dynamic 设置图示');
                    img.setAttribute('data-sp-img-fallback', 'ui');
                    img.addEventListener('error', () => {
                        img.style.display = 'none';
                        const fb = document.createElement('span');
                        fb.className = 'sp-late-img-err';
                        fb.textContent = '图示加载失败，点此在新标签页打开 ↗';
                        link.appendChild(fb);
                    }, { once: true });
                    link.appendChild(img);
                    const note = document.createElement('div');
                    note.className = 'sp-late-note';
                    note.textContent = '需先在浏览器扩展详情中开启「允许用户脚本」；点击图片可看大图。';
                    preview.appendChild(link);
                    preview.appendChild(note);
                }
            });

            const dismissBtn = document.createElement('button');
            dismissBtn.type = 'button';
            dismissBtn.className = 'sp-late-btn';
            dismissBtn.setAttribute('data-sp-late-action', 'dismiss');
            dismissBtn.textContent = '不再提示';
            dismissBtn.addEventListener('click', () => {
                writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: true });
                close();
            });

            actions.appendChild(guideBtn);
            actions.appendChild(dismissBtn);

            el.appendChild(head);
            el.appendChild(desc);
            el.appendChild(preview);
            el.appendChild(actions);

            document.body.appendChild(el);
            hintEl = el;
        }

        function applyDecision(isLate) {
            const state = readLateHintState();
            if (!isLate) {
                if (state.streak !== 0) {
                    writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: state.dismissed });
                }
                close();
                return;
            }
            if (state.dismissed) return;
            const nextStreak = state.streak + 1;
            writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: nextStreak, dismissed: false });
            if (nextStreak >= LATE_HINT_THRESHOLD) {
                show();
            }
        }

        return {
            id: 'late-boot-hint',
            routes: '*',
            mount(ctx) {
                if (!ctx || !ctx.isInitial || !ctx.bootSnap) return;
                if (!store.isDarkEffective()) return;
                const navType = getNavigationType();
                if (navType !== 'navigate' && navType !== 'reload') return;

                const siteSheets = typeof ctx.bootSnap.siteSheets === 'number' ? ctx.bootSnap.siteSheets : (ctx.bootSnap.sheets || 0);
                const domLate = Boolean(ctx.bootSnap.hasBody || siteSheets > 0);
                if (!domLate) {
                    applyDecision(false);
                    return;
                }
                if (ctx.bootSnap.hidden || document.visibilityState === 'hidden') return;

                const fp = getFirstPaintTime();
                if (fp !== null && typeof ctx.bootSnap.bootAt === 'number') {
                    applyDecision(ctx.bootSnap.bootAt >= fp);
                    return;
                }
                if (supportsPaintTiming() && typeof ctx.bootSnap.bootAt === 'number') {
                    let settled = false;
                    const finalize = () => {
                        if (settled) return;
                        settled = true;
                        cancelDeferred();
                        if (!store.isDarkEffective()) return;
                        if (ctx.bootSnap.hidden || document.visibilityState === 'hidden') return;
                        const lateFp = getFirstPaintTime();
                        applyDecision(lateFp !== null ? ctx.bootSnap.bootAt >= lateFp : false);
                    };
                    deferLoadHandler = finalize;
                    if (typeof window.addEventListener === 'function') {
                        window.addEventListener('load', deferLoadHandler, { once: true });
                    }
                    deferTimer = setTimeout(finalize, document.readyState === 'complete' ? 60 : 200);
                    return;
                }
                applyDecision(true);
            },
            update() {
                if (!store.isDarkEffective()) close();
            },
            unmount: close
        };
    }

    // ==========================================
    // [module] ui/components/fab.js
    // ==========================================
    const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

    function createFabComponent(options) {
        const store = options.store;
        const actions = options.actions;
        let fabEl = null;

        function syncFab() {
            if (!document.body) return;
            const cfg = store.getConfig();
            if (!cfg.showButton) {
                if (fabEl && fabEl.parentNode) fabEl.remove();
                fabEl = null;
                return;
            }
            if (!fabEl || !fabEl.isConnected) {
                fabEl = document.getElementById(FAB_ID) || document.createElement('button');
                fabEl.id = FAB_ID;
                fabEl.type = 'button';
                fabEl.setAttribute('aria-label', '切换 Spring-Plus 深色模式');
                fabEl.addEventListener('click', actions.toggleDarkQuick);
                fabEl.addEventListener('contextmenu', (e) => {
                    e.preventDefault();
                    actions.openSettings();
                });
                document.body.appendChild(fabEl);
            }
            fabEl.innerHTML = store.isDarkEffective() ? ICON_MOON : ICON_SUN;
            fabEl.title = `Spring-Plus 深色模式：${MODE_LABELS[cfg.mode]}（${PRESETS[cfg.preset].label}）\n左键切换深/浅色 · 右键打开设置面板 · 快捷键 Alt+Shift+D`;
        }

        return {
            id: 'fab',
            routes: '*',
            mount: syncFab,
            update: syncFab,
            getPersistentNodes() {
                return (fabEl && store.getConfig().showButton) ? [fabEl] : [];
            }
        };
    }

    // ==========================================
    // [module] ui/components/settings_modal.js
    // ==========================================
    function createSettingsModalComponent(options) {
        const store = options.store;
        const actions = options.actions;
        let settingsMaskEl = null;

        function buildMarkup() {
            const cfg = store.getConfig();
            const collapse = store.getCollapseStore();
            const seg = (group, items, activeVal) => items.map(([val, label, dot]) => {
                const cls = val === activeVal ? 'sp-set-seg-btn active' : 'sp-set-seg-btn';
                const dotHtml = dot ? `<span class="sp-set-dot" style="background:${dot}"></span>` : '';
                return `<button type="button" class="${cls}" data-sp-set="${group}" data-sp-val="${val}">${dotHtml}${label}</button>`;
            }).join('');

            const sw = (key, checked, title, desc) => `
                <div class="sp-set-row">
                    <div class="sp-set-info">
                        <div class="sp-set-name">${title}</div>
                        <div class="sp-set-desc">${desc}</div>
                    </div>
                    <button type="button" class="sp-set-switch${checked ? ' on' : ''}" role="switch" aria-checked="${checked ? 'true' : 'false'}" data-sp-toggle="${key}">
                        <span class="sp-set-thumb"></span>
                    </button>
                </div>`;

            const boardOverrideCount = Object.keys(collapse.boards || {}).length;
            const hasGlobalOverride = ('ann' in (collapse.global || {})) || ('pin' in (collapse.global || {}));
            const memoryHint = (boardOverrideCount || hasGlobalOverride)
                ? `当前已有 ${boardOverrideCount} 个版块单独记忆`
                : '当前所有版块均按上方默认开关生效';
            const rinspPresent = isRinspPresent();
            const rinspDualDark = rinspPresent && store.isDarkEffective() && isRinspDarkActive();
            const turboDesc = rinspPresent
                ? '已检测到「凛+」：自动启用 MPA 兼容加速（原生悬停预取 + 平滑过渡），完整保留凛+全部功能'
                : '悬停/按下提前预加载，站内无缝切换 0 白屏（支持原地购买、发帖/回复与投票）';
            const darkModeDesc = rinspDualDark
                ? '<div class="sp-set-desc">⚠️ 检测到凛+自带暗黑同时开启，建议在凛+菜单关闭以防双重反色</div>'
                : (rinspPresent ? '<div class="sp-set-desc">已自动启用「凛+」深色主题与宽屏侧栏共存适配</div>' : '');

            return `
                <div id="sp-dark-settings-modal" role="dialog" aria-modal="true" aria-label="南+ 深色模式设置">
                    <div class="sp-set-header">
                        <div class="sp-set-title-wrap">
                            <span class="sp-set-title">南+ 深色模式设置</span>
                            <span class="sp-set-ver">v1.0.3</span>
                        </div>
                        <button type="button" class="sp-set-close" data-sp-action="close" aria-label="关闭设置">×</button>
                    </div>
                    <div class="sp-set-body">
                        <div class="sp-set-section">
                            <div class="sp-set-sec-title">外观与布局</div>
                            <div class="sp-set-row">
                                <div class="sp-set-info"><div class="sp-set-name">深色模式</div>${darkModeDesc}</div>
                                <div class="sp-set-seg">${seg('mode', [['dark', '始终深色'], ['auto', '跟随系统'], ['light', '关闭']], cfg.mode)}</div>
                            </div>
                            <div class="sp-set-row">
                                <div class="sp-set-info"><div class="sp-set-name">暗黑配色</div></div>
                                <div class="sp-set-seg">${seg('preset', [['slate', '现代深灰', '#151922'], ['midnight', '深蓝暗夜', '#101724'], ['oled', '纯黑 OLED', '#000000']], cfg.preset)}</div>
                            </div>
                            <div class="sp-set-row">
                                <div class="sp-set-info"><div class="sp-set-name">页面宽度</div><div class="sp-set-desc">用户中心/设置页自动保持原版 920px 防错位</div></div>
                                <div class="sp-set-seg">${seg('widthMode', [['wide', '1240px'], ['ultra', '1440px'], ['classic', '920px']], cfg.widthMode)}</div>
                            </div>
                        </div>

                        <div class="sp-set-section">
                            <div class="sp-set-sec-title">版块公告与置顶折叠</div>
                            ${sw('autoCollapseAnn', cfg.autoCollapseAnn, '默认自动收起板块公告', '进入任意版块时自动收起顶部版规公告（可在版块内手动展开）')}
                            ${sw('autoCollapsePin', cfg.autoCollapsePin, '默认自动收起置顶帖', '进入任意版块时自动收起置顶与版块公告帖（第 2 页起不影响普通帖）')}
                            <div class="sp-set-row">
                                <div class="sp-set-info">
                                    <div class="sp-set-name">手动展开/收起记忆方式</div>
                                    <div class="sp-set-desc">${memoryHint}</div>
                                </div>
                                <div class="sp-set-seg">${seg('collapseScope', [['board', '按版块独立'], ['global', '全站统一']], cfg.collapseScope)}</div>
                            </div>
                            <div class="sp-set-row sp-set-row-compact">
                                <div class="sp-set-info"><div class="sp-set-desc">清除已手动点过的版块记录，使全部版块立即按上方自动收起开关生效</div></div>
                                <button type="button" class="sp-set-ghost-btn" data-sp-action="clearMemory">清除折叠记忆</button>
                            </div>
                        </div>

                        <div class="sp-set-section">
                            <div class="sp-set-sec-title">极速浏览与界面细节</div>
                            ${sw('turboNav', cfg.turboNav, '无闪极速切页与预加载', turboDesc)}
                            ${sw('replaceIcons', cfg.replaceIcons, '矢量图标替换（去白底）', '首帧原生 CSS 将旧版白底图标替换为高清透明 SVG')}
                            ${sw('dimImages', cfg.dimImages, '帖子配图夜间柔光', '略微降低帖子正文配图亮度（悬停恢复原亮）')}
                            ${sw('showButton', cfg.showButton, '右下角悬浮按钮', '左键切换深/浅色，右键打开本设置面板')}
                        </div>
                    </div>
                    <div class="sp-set-footer">
                        <span class="sp-set-kbd">快捷键 Alt + Shift + D 快速切换深/浅色</span>
                        <div class="sp-set-footer-actions">
                            <button type="button" class="sp-set-ghost-btn" data-sp-action="resetAll">恢复默认</button>
                            <button type="button" class="sp-set-primary-btn" data-sp-action="close">完成</button>
                        </div>
                    </div>
                </div>`;
        }

        function render() {
            if (!settingsMaskEl || !settingsMaskEl.isConnected) return;
            settingsMaskEl.innerHTML = buildMarkup();
        }

        function close() {
            if (settingsMaskEl && settingsMaskEl.parentNode) {
                settingsMaskEl.remove();
            }
            settingsMaskEl = null;
        }

        function handleClick(e) {
            if (!settingsMaskEl) return;
            if (e.target === settingsMaskEl) { close(); return; }
            const target = e.target && e.target.closest ? e.target.closest('[data-sp-set],[data-sp-toggle],[data-sp-action]') : null;
            if (!target) return;

            const action = target.getAttribute('data-sp-action');
            if (action === 'close') { close(); return; }
            if (action === 'clearMemory') { actions.clearCollapseMemory(); render(); return; }
            if (action === 'resetAll') { actions.resetAllConfig(); render(); return; }

            const segKey = target.getAttribute('data-sp-set');
            const segVal = target.getAttribute('data-sp-val');
            if (segKey && segVal) {
                if (segKey === 'mode') actions.setMode(segVal);
                else if (segKey === 'preset') actions.setPreset(segVal);
                else if (segKey === 'widthMode') actions.setWidthMode(segVal);
                else if (segKey === 'collapseScope') actions.setCollapseScope(segVal);
                render();
                return;
            }

            const toggleKey = target.getAttribute('data-sp-toggle');
            if (toggleKey) {
                if (toggleKey === 'autoCollapseAnn') actions.toggleAutoCollapseAnn();
                else if (toggleKey === 'autoCollapsePin') actions.toggleAutoCollapsePin();
                else if (toggleKey === 'turboNav') actions.toggleTurboNav();
                else if (toggleKey === 'replaceIcons') actions.toggleReplaceIcons();
                else if (toggleKey === 'dimImages') actions.toggleDimImages();
                else if (toggleKey === 'showButton') actions.toggleShowButton();
                render();
            }
        }

        function open() {
            if (!document.body) return;
            if (settingsMaskEl && settingsMaskEl.isConnected) {
                render();
                return;
            }
            settingsMaskEl = document.getElementById(SETTINGS_MODAL_ID) || document.createElement('div');
            settingsMaskEl.id = SETTINGS_MODAL_ID;
            settingsMaskEl.addEventListener('click', handleClick);
            document.body.appendChild(settingsMaskEl);
            render();
        }

        return {
            id: 'settings-modal',
            routes: '*',
            open,
            close,
            render,
            isOpen: () => Boolean(settingsMaskEl && settingsMaskEl.isConnected),
            unmount: close
        };
    }

    // ==========================================
    // [module] ui/components/menu_shortcuts.js
    // ==========================================
    function createMenuShortcutsComponent(options) {
        const store = options.store;
        const actions = options.actions;
        let menuIds = [];
        let globalBound = false;

        function registerMenus() {
            if (typeof GM_registerMenuCommand !== 'function') return;
            if (typeof GM_unregisterMenuCommand === 'function') {
                for (const id of menuIds) {
                    try { GM_unregisterMenuCommand(id); } catch (_) { /* ignore */ }
                }
            }
            menuIds = [];
            const add = (label, fn) => {
                try {
                    const id = GM_registerMenuCommand(label, fn);
                    if (id !== undefined) menuIds.push(id);
                } catch (_) { /* ignore */ }
            };

            const cfg = store.getConfig();
            const modeIcon = cfg.mode === 'dark' ? '🌙' : (cfg.mode === 'auto' ? '🖥️' : '☀️');
            add('⚙️ 打开完整设置面板', actions.openSettings);
            add(`${modeIcon} 深色模式：${MODE_LABELS[cfg.mode]}`, actions.cycleMode);
            add(`🎨 暗黑配色：${PRESETS[cfg.preset].label}`, actions.cyclePreset);
            add(`📢 自动收起公告：${cfg.autoCollapseAnn ? '已开启' : '已关闭'}`, actions.toggleAutoCollapseAnn);
            add(`📌 自动收起置顶：${cfg.autoCollapsePin ? '已开启' : '已关闭'}`, actions.toggleAutoCollapsePin);
            add(`🚀 无闪极速切页：${cfg.turboNav ? '已开启' : '已关闭'}`, actions.toggleTurboNav);
        }

        function bindGlobal() {
            if (globalBound) return;
            globalBound = true;
            registerMenus();
            window.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && actions.isSettingsOpen()) {
                    actions.closeSettings();
                    return;
                }
                if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'D' || e.key === 'd')) {
                    e.preventDefault();
                    actions.toggleDarkQuick();
                }
            }, true);

            const sysQuery = store.getSystemDarkQuery();
            if (sysQuery) {
                const handler = () => { if (store.getConfig().mode === 'auto') actions.syncAll(); };
                if (typeof sysQuery.addEventListener === 'function') sysQuery.addEventListener('change', handler);
                else if (typeof sysQuery.addListener === 'function') sysQuery.addListener(handler);
            }
        }

        return {
            id: 'menu-shortcuts',
            routes: '*',
            bindGlobal,
            update: registerMenus,
            registerMenus
        };
    }

    // ==========================================
    // [module] app/store.js
    // ==========================================
    function loadConfigFromStorage() {
        const raw = readStoreValue(STORAGE_KEY, LEGACY_STORAGE_KEY);
        const merged = Object.assign({}, DEFAULT_CONFIG, (raw && typeof raw === 'object') ? raw : {});
        if (!MODE_ORDER.includes(merged.mode)) merged.mode = DEFAULT_CONFIG.mode;
        if (!PRESETS[merged.preset]) merged.preset = DEFAULT_CONFIG.preset;
        if (!WIDTH_ORDER.includes(merged.widthMode)) merged.widthMode = DEFAULT_CONFIG.widthMode;
        merged.turboNav = merged.turboNav !== false;
        merged.replaceIcons = Boolean(merged.replaceIcons);
        merged.dimImages = Boolean(merged.dimImages);
        merged.showButton = Boolean(merged.showButton);
        merged.collapseScope = merged.collapseScope === 'global' ? 'global' : 'board';
        merged.autoCollapseAnn = Boolean(merged.autoCollapseAnn);
        merged.autoCollapsePin = Boolean(merged.autoCollapsePin);
        return merged;
    }

    function loadCollapseFromStorage() {
        const raw = readStoreValue(COLLAPSE_STORAGE_KEY);
        const base = { global: {}, boards: {} };
        if (raw && typeof raw === 'object') {
            if (raw.global && typeof raw.global === 'object') {
                if (typeof raw.global.ann === 'boolean') base.global.ann = raw.global.ann;
                if (typeof raw.global.pin === 'boolean') base.global.pin = raw.global.pin;
            }
            if (raw.boards && typeof raw.boards === 'object') {
                const keys = Object.keys(raw.boards);
                for (let i = 0; i < keys.length; i++) {
                    const k = keys[i];
                    const entry = raw.boards[k];
                    if (entry && typeof entry === 'object') {
                        const clean = {};
                        if (typeof entry.ann === 'boolean') clean.ann = entry.ann;
                        if (typeof entry.pin === 'boolean') clean.pin = entry.pin;
                        if ('ann' in clean || 'pin' in clean) base.boards[k] = clean;
                    }
                }
            }
        }
        return base;
    }

    function createAppStore() {
        let config = loadConfigFromStorage();
        let collapseStore = loadCollapseFromStorage();
        let route = parseRoute(getCurrentUrl());

        const systemDarkQuery = typeof window.matchMedia === 'function'
            ? window.matchMedia('(prefers-color-scheme: dark)')
            : null;

        function isDarkEffective() {
            if (config.mode === 'dark') return true;
            if (config.mode === 'light') return false;
            return systemDarkQuery ? systemDarkQuery.matches : true;
        }

        function getBoardCollapseState(fidOverride) {
            const fid = fidOverride !== undefined ? fidOverride : route.fid;
            if (!fid) return { ann: false, pin: false };
            const defaultAnn = Boolean(config.autoCollapseAnn);
            const defaultPin = Boolean(config.autoCollapsePin);
            if (config.collapseScope === 'global') {
                return {
                    ann: typeof collapseStore.global.ann === 'boolean' ? collapseStore.global.ann : defaultAnn,
                    pin: typeof collapseStore.global.pin === 'boolean' ? collapseStore.global.pin : defaultPin
                };
            }
            const entry = collapseStore.boards[fid];
            return {
                ann: (entry && typeof entry.ann === 'boolean') ? entry.ann : defaultAnn,
                pin: (entry && typeof entry.pin === 'boolean') ? entry.pin : defaultPin
            };
        }

        function setBoardCollapseField(field, value) {
            const fid = route.fid;
            if (!fid) return;
            const boolVal = Boolean(value);
            if (config.collapseScope === 'global') {
                collapseStore.global[field] = boolVal;
            } else {
                if (!collapseStore.boards[fid] || typeof collapseStore.boards[fid] !== 'object') {
                    collapseStore.boards[fid] = {};
                }
                collapseStore.boards[fid][field] = boolVal;
            }
            writeStoreValue(COLLAPSE_STORAGE_KEY, collapseStore);
        }

        function clearCollapseFieldOverrides(field) {
            if (field === 'ann' || field === 'pin') {
                delete collapseStore.global[field];
                const keys = Object.keys(collapseStore.boards);
                for (let i = 0; i < keys.length; i++) {
                    const k = keys[i];
                    if (collapseStore.boards[k] && typeof collapseStore.boards[k] === 'object') {
                        delete collapseStore.boards[k][field];
                        if (!('ann' in collapseStore.boards[k]) && !('pin' in collapseStore.boards[k])) {
                            delete collapseStore.boards[k];
                        }
                    }
                }
            } else {
                collapseStore = { global: {}, boards: {} };
            }
            writeStoreValue(COLLAPSE_STORAGE_KEY, collapseStore);
        }

        function updateConfig(patch) {
            Object.assign(config, patch);
            writeStoreValue(STORAGE_KEY, config);
        }

        function resetConfig() {
            config = Object.assign({}, DEFAULT_CONFIG);
            writeStoreValue(STORAGE_KEY, config);
            clearCollapseFieldOverrides('all');
        }

        return {
            getConfig: () => config,
            getCollapseStore: () => collapseStore,
            getRoute: () => route,
            setRoute: (nextRoute) => { route = nextRoute; },
            getSystemDarkQuery: () => systemDarkQuery,
            isDarkEffective,
            getBoardCollapseState,
            setBoardCollapseField,
            clearCollapseFieldOverrides,
            updateConfig,
            resetConfig
        };
    }

    // ==========================================
    // [module] app/main.js
    // ==========================================
    // 应用装配入口：将独立的响应式 Turbo 内核与可替换的 UI 主题/组件方案组合起来
    // 若未来需要整体替换 UI，只需更换下方 theme 与 components 数组，无需改动 core/ 与 turbo/
    const appStore = createAppStore();

    const turbo = createTurboEngine({
        isEnabled: () => appStore.getConfig().turboNav
    });

    const darkTheme = createDarkTheme({ store: appStore });

    let uiManager = null;
    let boardAnnComp = null;
    let pinnedComp = null;
    let settingsComp = null;
    let menuComp = null;

    function syncCollapseUI() {
        darkTheme.applyCollapseRootState(appStore.getRoute());
        if (boardAnnComp) boardAnnComp.syncUI(document);
        if (pinnedComp) pinnedComp.syncUI();
    }

    const appActions = {
        syncAll() {
            if (uiManager) uiManager.syncAll();
        },
        setMode(mode) {
            if (!MODE_ORDER.includes(mode)) return;
            appStore.updateConfig({ mode });
            appActions.syncAll();
        },
        setPreset(preset) {
            if (!PRESETS[preset]) return;
            appStore.updateConfig({ preset });
            appActions.syncAll();
        },
        setWidthMode(widthMode) {
            if (!WIDTH_ORDER.includes(widthMode)) return;
            appStore.updateConfig({ widthMode });
            appActions.syncAll();
        },
        setCollapseScope(scope) {
            appStore.updateConfig({ collapseScope: scope === 'global' ? 'global' : 'board' });
            syncCollapseUI();
            if (menuComp) menuComp.registerMenus();
        },
        toggleDarkQuick() {
            appActions.setMode(appStore.isDarkEffective() ? 'light' : 'dark');
        },
        cycleMode() {
            const cur = appStore.getConfig().mode;
            appActions.setMode(MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length]);
        },
        cyclePreset() {
            const cur = appStore.getConfig().preset;
            appActions.setPreset(PRESET_ORDER[(PRESET_ORDER.indexOf(cur) + 1) % PRESET_ORDER.length]);
        },
        toggleAutoCollapseAnn() {
            appStore.updateConfig({ autoCollapseAnn: !appStore.getConfig().autoCollapseAnn });
            appStore.clearCollapseFieldOverrides('ann');
            syncCollapseUI();
            if (menuComp) menuComp.registerMenus();
        },
        toggleAutoCollapsePin() {
            appStore.updateConfig({ autoCollapsePin: !appStore.getConfig().autoCollapsePin });
            appStore.clearCollapseFieldOverrides('pin');
            syncCollapseUI();
            if (menuComp) menuComp.registerMenus();
        },
        clearCollapseMemory() {
            appStore.clearCollapseFieldOverrides('all');
            syncCollapseUI();
        },
        toggleTurboNav() {
            appStore.updateConfig({ turboNav: !appStore.getConfig().turboNav });
            if (menuComp) menuComp.registerMenus();
        },
        toggleReplaceIcons() {
            appStore.updateConfig({ replaceIcons: !appStore.getConfig().replaceIcons });
            appActions.syncAll();
        },
        toggleDimImages() {
            appStore.updateConfig({ dimImages: !appStore.getConfig().dimImages });
            appActions.syncAll();
        },
        toggleShowButton() {
            appStore.updateConfig({ showButton: !appStore.getConfig().showButton });
            appActions.syncAll();
        },
        resetAllConfig() {
            appStore.resetConfig();
            appActions.syncAll();
        },
        openSettings() {
            if (settingsComp) settingsComp.open();
        },
        closeSettings() {
            if (settingsComp) settingsComp.close();
        },
        isSettingsOpen() {
            return Boolean(settingsComp && settingsComp.isOpen());
        }
    };

    const noticeComp = createTurboNoticeComponent();
    const wordCountComp = createWordCountComponent({ onNotice: (payload) => noticeComp.onNotice(payload) });
    boardAnnComp = createBoardAnnouncementComponent({
        store: appStore,
        onCollapseChange: () => darkTheme.applyCollapseRootState(appStore.getRoute())
    });
    pinnedComp = createPinnedThreadsComponent({
        store: appStore,
        onCollapseChange: () => darkTheme.applyCollapseRootState(appStore.getRoute())
    });
    settingsComp = createSettingsModalComponent({ store: appStore, actions: appActions });
    menuComp = createMenuShortcutsComponent({ store: appStore, actions: appActions });
    const rinspCompatComp = createRinspCompatComponent({
        store: appStore,
        theme: darkTheme,
        onNotice: (payload) => noticeComp.onNotice(payload),
        onDetected: () => {
            if (wordCountComp && typeof wordCountComp.recheck === 'function') wordCountComp.recheck();
        }
    });

    uiManager = createUiManager({
        turbo,
        store: appStore,
        theme: darkTheme,
        components: [
            createProgressBarComponent(),
            noticeComp,
            boardAnnComp,
            pinnedComp,
            createModeratorColumnsComponent({ store: appStore }),
            createPageEnhancersComponent(),
            wordCountComp,
            createBrokenImagesComponent({ store: appStore }),
            rinspCompatComp,
            createLateBootHintComponent({ store: appStore }),
            createFabComponent({ store: appStore, actions: appActions }),
            settingsComp,
            menuComp
        ]
    });

    // 1. 首帧 0ms 同步锁死根背景与样式并挂载全局捕获监听器（零 MutationObserver）
    uiManager.bootStart();

    // 2. DOM 就绪后挂载初始组件、编译站点样式表并启动 Turbo 引擎
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => uiManager.mountInitial(), { once: true });
    } else {
        uiManager.mountInitial();
    }

})();
