let config = loadConfig();
let collapseStore = loadCollapseStore();
let currentUrl = getCurrentUrl();
let currentFid = getFidFromUrl(currentUrl);
let pageLayoutType = getLayoutTypeFromUrl(currentUrl);
let pagePathType = getPagePathTypeFromUrl(currentUrl);

const systemDarkQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
let menuIds = [];
let mainStyleEl = null;
let autoStyleEl = null;
let fabEl = null;
let progressEl = null;
let annToggleBtn = null;
let pinToggleRow = null;
let pinnedCount = 0;

const boundIframes = new WeakSet();
const loadedExternalScripts = new Set();

function isDarkEffective() {
    if (config.mode === 'dark') return true;
    if (config.mode === 'light') return false;
    return systemDarkQuery ? systemDarkQuery.matches : true;
}

function getBoardCollapseState() {
    if (!currentFid) return { ann: false, pin: false };
    const defaultAnn = Boolean(config.autoCollapseAnn);
    const defaultPin = Boolean(config.autoCollapsePin);
    if (config.collapseScope === 'global') {
        return {
            ann: typeof collapseStore.global.ann === 'boolean' ? collapseStore.global.ann : defaultAnn,
            pin: typeof collapseStore.global.pin === 'boolean' ? collapseStore.global.pin : defaultPin
        };
    }
    const entry = collapseStore.boards[currentFid];
    return {
        ann: (entry && typeof entry.ann === 'boolean') ? entry.ann : defaultAnn,
        pin: (entry && typeof entry.pin === 'boolean') ? entry.pin : defaultPin
    };
}

function setBoardCollapseField(field, value) {
    if (!currentFid) return;
    const boolVal = Boolean(value);
    if (config.collapseScope === 'global') {
        collapseStore.global[field] = boolVal;
    } else {
        if (!collapseStore.boards[currentFid] || typeof collapseStore.boards[currentFid] !== 'object') {
            collapseStore.boards[currentFid] = {};
        }
        collapseStore.boards[currentFid][field] = boolVal;
    }
    saveCollapseStore(collapseStore);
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
    saveCollapseStore(collapseStore);
}

function applyCollapseRootState() {
    const root = document.documentElement;
    if (!root) return;
    if (!currentFid) {
        root.removeAttribute('data-sp-ann-collapsed');
        root.removeAttribute('data-sp-pin-collapsed');
        return;
    }
    const st = getBoardCollapseState();
    root.setAttribute('data-sp-ann-collapsed', st.ann ? '1' : '0');
    root.setAttribute('data-sp-pin-collapsed', st.pin ? '1' : '0');
}

function applyRootState() {
    const root = document.documentElement;
    if (!root) return;
    const dark = isDarkEffective();
    root.setAttribute('data-sp-dark', dark ? '1' : '0');
    root.setAttribute('data-sp-preset', config.preset);
    root.setAttribute('data-sp-width', config.widthMode);
    root.setAttribute('data-sp-page', pageLayoutType);
    if (pagePathType) root.setAttribute('data-sp-path', pagePathType);
    else root.removeAttribute('data-sp-path');
    root.setAttribute('data-sp-icons', config.replaceIcons ? '1' : '0');
    root.setAttribute('data-sp-dim-img', config.dimImages ? '1' : '0');
    if (dark) {
        root.style.setProperty('background-color', PRESETS[config.preset].vars['--sp-bg-base'], 'important');
        root.style.setProperty('color-scheme', 'dark');
    } else {
        root.style.removeProperty('background-color');
        root.style.removeProperty('color-scheme');
    }
    applyCollapseRootState();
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
        target.appendChild(autoStyleEl);
    }
    mainStyleEl = document.getElementById(STYLE_ID);
    if (!mainStyleEl) {
        mainStyleEl = document.createElement('style');
        mainStyleEl.id = STYLE_ID;
        mainStyleEl.type = 'text/css';
        mainStyleEl.textContent = buildMainCss();
        target.appendChild(mainStyleEl);
    }
}
