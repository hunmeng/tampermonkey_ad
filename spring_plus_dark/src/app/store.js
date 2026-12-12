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
