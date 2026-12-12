const TURBO_ALLOWED_RE = /^\/($|(index|thread|read|post|u|notice|search|profile|message|plugin|hack|faq|sort|cate|member)\.php)/i;
const TURBO_JOB_ALLOWED_RE = /(action[-=](previous|tofloor|topost)|goto[-=](previous|next|lastpost))/i;
const TURBO_GLOBAL_BLOCKED_RE = /((action|actions|job|do|step)[-=](quit|logout|login|sign|clear|del|delete|erase|delfriend|addfriend)|\/simple\/|download\.php|attachment\/|rss\.php)/i;
const TURBO_PLUGIN_BLOCKED_RE = /((action|actions|job|do|step)[-=](apply|gain|get|buy|pay|sell|post|reply|job))/i;
const PREFETCH_TTL_MS = 30000;
const PREFETCH_MAX_ENTRIES = 20;
const prefetchCache = new Map(); // url -> { html, finalUrl, ts }
const inflightPrefetch = new Map(); // url -> Promise
let activeNavController = null;
let metaRefreshTimer = null;
let hoverTimer = null;
let hoverHref = '';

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

function isIndexSummaryWidgetAnchor(anchor) {
    if (pagePathType !== 'index' || !anchor || !anchor.closest) return false;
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

function isTurboBlankAllowedAnchor(anchor) {
    if (!anchor || !anchor.closest) return false;
    if (isIndexSummaryWidgetAnchor(anchor)) return true;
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

function getAnchorTurboUrl(anchor) {
    if (!anchor || anchor.tagName !== 'A') return null;
    if (anchor.hasAttribute('download') || anchor.getAttribute('onclick')) return null;
    const allowBlank = isTurboBlankAllowedAnchor(anchor);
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

function setCacheEntry(urlKey, entry) {
    if (prefetchCache.size >= PREFETCH_MAX_ENTRIES) {
        const oldestKey = prefetchCache.keys().next().value;
        if (oldestKey) prefetchCache.delete(oldestKey);
    }
    prefetchCache.set(urlKey, entry);
}

function fetchPageHtml(urlStr, signal, bypassCache, hop = 0) {
    if (!bypassCache) {
        const cached = prefetchCache.get(urlStr);
        if (cached && (Date.now() - cached.ts) < PREFETCH_TTL_MS) {
            return Promise.resolve(cached);
        }
        if (inflightPrefetch.has(urlStr)) {
            return inflightPrefetch.get(urlStr);
        }
    }

    const p = fetch(urlStr, {
        method: 'GET',
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'SP-Dark-Turbo' },
        signal
    }).then(async (resp) => {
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
        const buf = await resp.arrayBuffer();
        const html = decodeHtmlBuffer(buf, ct);

        // 若 job.php?action-previous 等返回即时 meta refresh / JS 跳转，后台无闪跟随至目标页
        const redir = extractHtmlRedirect(html, finalUrlObj.href);
        if (redir && redir.delaySec <= 1 && hop < 2 && isTurboEligibleUrl(redir.urlObj)) {
            const nextEntry = await fetchPageHtml(redir.urlObj.href, signal, bypassCache, hop + 1);
            setCacheEntry(urlStr, nextEntry);
            return nextEntry;
        }

        const entry = { html, finalUrl: finalUrlObj.href, ts: Date.now() };
        setCacheEntry(urlStr, entry);
        if (entry.finalUrl !== urlStr) setCacheEntry(entry.finalUrl, entry);
        return entry;
    }).finally(() => {
        if (!signal) inflightPrefetch.delete(urlStr);
    });

    if (!signal) inflightPrefetch.set(urlStr, p);
    return p;
}
