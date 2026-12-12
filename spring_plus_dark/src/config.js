function loadConfig() {
    let raw = null;
    try {
        if (typeof GM_getValue === 'function') {
            raw = GM_getValue(STORAGE_KEY, null);
            if (raw == null) raw = GM_getValue(LEGACY_STORAGE_KEY, null);
        }
    } catch (_) { /* ignore */ }
    if (raw == null) {
        try {
            const ls = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
            if (ls) raw = JSON.parse(ls);
        } catch (_) { /* ignore */ }
    }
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

function saveConfig(cfg) {
    try { if (typeof GM_setValue === 'function') GM_setValue(STORAGE_KEY, cfg); } catch (_) { /* ignore */ }
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) { /* ignore */ }
}

function loadCollapseStore() {
    let raw = null;
    try { if (typeof GM_getValue === 'function') raw = GM_getValue(COLLAPSE_STORAGE_KEY, null); } catch (_) { /* ignore */ }
    if (raw == null) {
        try {
            const ls = window.localStorage.getItem(COLLAPSE_STORAGE_KEY);
            if (ls) raw = JSON.parse(ls);
        } catch (_) { /* ignore */ }
    }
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

function saveCollapseStore(store) {
    try { if (typeof GM_setValue === 'function') GM_setValue(COLLAPSE_STORAGE_KEY, store); } catch (_) { /* ignore */ }
    try { window.localStorage.setItem(COLLAPSE_STORAGE_KEY, JSON.stringify(store)); } catch (_) { /* ignore */ }
}

function getFidFromUrl(urlStr) {
    if (!urlStr || !/thread\.php/i.test(urlStr)) return null;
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
    if (/^https?:\/\/[^/]+\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr) || /^\/(?:$|index\.php(?:[?#]|$))/i.test(urlStr)) return 'index';
    return '';
}

function getCurrentUrl() {
    try {
        return (window.location && window.location.href) || '';
    } catch (_) {
        return '';
    }
}
