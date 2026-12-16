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
