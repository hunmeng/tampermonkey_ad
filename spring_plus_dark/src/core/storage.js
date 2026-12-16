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
