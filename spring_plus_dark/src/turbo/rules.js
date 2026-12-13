const TURBO_ALLOWED_RE = /^\/($|(index|thread|read|post|u|notice|search|profile|message|plugin|hack|faq|sort|cate|member)\.php)/i;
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
    const headSlice = html.slice(0, 4096);
    const metaTag = headSlice.match(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/i);
    if (metaTag) {
        const contentMatch = metaTag[0].match(/content\s*=\s*["']?\s*(\d+)\s*;\s*url\s*=\s*['"]?([^"'>\s]+)/i);
        if (contentMatch) {
            const delaySec = parseInt(contentMatch[1], 10) || 0;
            const rawTarget = contentMatch[2].replace(/&amp;/gi, '&');
            try {
                return { delaySec, urlObj: new URL(rawTarget, baseUrl) };
            } catch (_) { /* ignore */ }
        }
    }
    if (!/id\s*=\s*["']?(?:wrapA|main)["']?/i.test(html)) {
        const jsMatch = headSlice.match(/(?:window\.|document\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.replace\(\s*['"]([^'"]+)['"]\s*\)/i);
        const rawJsTarget = jsMatch && (jsMatch[1] || jsMatch[2]);
        if (rawJsTarget) {
            try {
                return { delaySec: 0, urlObj: new URL(rawJsTarget.replace(/&amp;/gi, '&'), baseUrl) };
            } catch (_) { /* ignore */ }
        }
    }
    return null;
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
