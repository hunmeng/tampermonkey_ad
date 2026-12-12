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
