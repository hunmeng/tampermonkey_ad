const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';

function updateFab() {
    if (!document.body) return;
    if (!config.showButton) {
        if (fabEl && fabEl.parentNode) fabEl.remove();
        fabEl = null;
        return;
    }
    if (!fabEl || !fabEl.isConnected) {
        fabEl = document.getElementById(FAB_ID) || document.createElement('button');
        fabEl.id = FAB_ID;
        fabEl.type = 'button';
        fabEl.setAttribute('aria-label', '切换 Spring-Plus 深色模式');
        fabEl.addEventListener('click', toggleDarkQuick);
        fabEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            openSettingsModal();
        });
        document.body.appendChild(fabEl);
    }
    fabEl.innerHTML = isDarkEffective() ? ICON_MOON : ICON_SUN;
    fabEl.title = `Spring-Plus 深色模式：${MODE_LABELS[config.mode]}（${PRESETS[config.preset].label}）\n左键切换深/浅色 · 右键打开设置面板 · 快捷键 Alt+Shift+D`;
}

// ==================== 交互与油猴菜单 ====================

function syncAll() {
    applyRootState();
    ensureStyleInjectedOnce();
    updateFab();
    adaptSameOriginIframes();
    const dark = isDarkEffective();
    optimizeModeratorColumns(dark, document.body);
    if (dark && document.body) scanInlineNodesIn(document.body);
    syncBoardAnnouncementUI(document);
    syncPinnedThreadsUI();
    registerMenus();
}

function setMode(mode) {
    if (!MODE_ORDER.includes(mode)) return;
    config.mode = mode;
    saveConfig(config);
    syncAll();
}

function setPreset(preset) {
    if (!PRESETS[preset]) return;
    config.preset = preset;
    saveConfig(config);
    syncAll();
}

function setWidthMode(widthMode) {
    if (!WIDTH_ORDER.includes(widthMode)) return;
    config.widthMode = widthMode;
    saveConfig(config);
    syncAll();
}

function setCollapseScope(scope) {
    config.collapseScope = scope === 'global' ? 'global' : 'board';
    saveConfig(config);
    applyCollapseRootState();
    syncBoardAnnouncementUI(document);
    syncPinnedThreadsUI();
    registerMenus();
}

function toggleDarkQuick() {
    setMode(isDarkEffective() ? 'light' : 'dark');
}

function cycleMode() {
    setMode(MODE_ORDER[(MODE_ORDER.indexOf(config.mode) + 1) % MODE_ORDER.length]);
}

function cyclePreset() {
    setPreset(PRESET_ORDER[(PRESET_ORDER.indexOf(config.preset) + 1) % PRESET_ORDER.length]);
}

function toggleAutoCollapseAnn() {
    config.autoCollapseAnn = !config.autoCollapseAnn;
    saveConfig(config);
    // 切换全局默认自动收起公告时清除旧的公告手动覆盖，使当前页及全站版块立即生效
    clearCollapseFieldOverrides('ann');
    applyCollapseRootState();
    syncBoardAnnouncementUI(document);
    registerMenus();
}

function toggleAutoCollapsePin() {
    config.autoCollapsePin = !config.autoCollapsePin;
    saveConfig(config);
    // 切换全局默认自动收起置顶时清除旧的置顶手动覆盖，使当前页及全站版块立即生效
    clearCollapseFieldOverrides('pin');
    applyCollapseRootState();
    syncPinnedThreadsUI();
    registerMenus();
}

function toggleTurboNav() {
    config.turboNav = !config.turboNav;
    saveConfig(config);
    registerMenus();
}

function toggleReplaceIcons() {
    config.replaceIcons = !config.replaceIcons;
    saveConfig(config);
    syncAll();
}

function toggleDimImages() {
    config.dimImages = !config.dimImages;
    saveConfig(config);
    syncAll();
}

function toggleShowButton() {
    config.showButton = !config.showButton;
    saveConfig(config);
    syncAll();
}

function resetAllConfig() {
    config = Object.assign({}, DEFAULT_CONFIG);
    saveConfig(config);
    clearCollapseFieldOverrides('all');
    syncAll();
}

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

    const modeIcon = config.mode === 'dark' ? '🌙' : (config.mode === 'auto' ? '🖥️' : '☀️');
    add('⚙️ 打开完整设置面板', openSettingsModal);
    add(`${modeIcon} 深色模式：${MODE_LABELS[config.mode]}`, cycleMode);
    add(`🎨 暗黑配色：${PRESETS[config.preset].label}`, cyclePreset);
    add(`📢 自动收起公告：${config.autoCollapseAnn ? '已开启' : '已关闭'}`, toggleAutoCollapseAnn);
    add(`📌 自动收起置顶：${config.autoCollapsePin ? '已开启' : '已关闭'}`, toggleAutoCollapsePin);
    add(`🚀 无闪极速切页：${config.turboNav ? '已开启' : '已关闭'}`, toggleTurboNav);
}

function bindShortcuts() {
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && settingsMaskEl && settingsMaskEl.isConnected) {
            closeSettingsModal();
            return;
        }
        if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'D' || e.key === 'd')) {
            e.preventDefault();
            toggleDarkQuick();
        }
    }, true);
}

function bindSystemThemeListener() {
    if (!systemDarkQuery) return;
    const handler = () => { if (config.mode === 'auto') syncAll(); };
    if (typeof systemDarkQuery.addEventListener === 'function') systemDarkQuery.addEventListener('change', handler);
    else if (typeof systemDarkQuery.addListener === 'function') systemDarkQuery.addListener(handler);
}
