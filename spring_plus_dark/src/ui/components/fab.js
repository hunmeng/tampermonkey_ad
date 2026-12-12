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
