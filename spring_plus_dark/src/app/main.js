// 应用装配入口：将独立的响应式 Turbo 内核与可替换的 UI 主题/组件方案组合起来
// 若未来需要整体替换 UI，只需更换下方 theme 与 components 数组，无需改动 core/ 与 turbo/
const appStore = createAppStore();

const turbo = createTurboEngine({
    isEnabled: () => appStore.getConfig().turboNav
});

const darkTheme = createDarkTheme({ store: appStore });

let uiManager = null;
let boardAnnComp = null;
let pinnedComp = null;
let settingsComp = null;
let menuComp = null;

function syncCollapseUI() {
    darkTheme.applyCollapseRootState(appStore.getRoute());
    if (boardAnnComp) boardAnnComp.syncUI(document);
    if (pinnedComp) pinnedComp.syncUI();
}

const appActions = {
    syncAll() {
        if (uiManager) uiManager.syncAll();
    },
    setMode(mode) {
        if (!MODE_ORDER.includes(mode)) return;
        appStore.updateConfig({ mode });
        appActions.syncAll();
    },
    setPreset(preset) {
        if (!PRESETS[preset]) return;
        appStore.updateConfig({ preset });
        appActions.syncAll();
    },
    setWidthMode(widthMode) {
        if (!WIDTH_ORDER.includes(widthMode)) return;
        appStore.updateConfig({ widthMode });
        appActions.syncAll();
    },
    setCollapseScope(scope) {
        appStore.updateConfig({ collapseScope: scope === 'global' ? 'global' : 'board' });
        syncCollapseUI();
        if (menuComp) menuComp.registerMenus();
    },
    toggleDarkQuick() {
        appActions.setMode(appStore.isDarkEffective() ? 'light' : 'dark');
    },
    cycleMode() {
        const cur = appStore.getConfig().mode;
        appActions.setMode(MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length]);
    },
    cyclePreset() {
        const cur = appStore.getConfig().preset;
        appActions.setPreset(PRESET_ORDER[(PRESET_ORDER.indexOf(cur) + 1) % PRESET_ORDER.length]);
    },
    toggleAutoCollapseAnn() {
        appStore.updateConfig({ autoCollapseAnn: !appStore.getConfig().autoCollapseAnn });
        appStore.clearCollapseFieldOverrides('ann');
        syncCollapseUI();
        if (menuComp) menuComp.registerMenus();
    },
    toggleAutoCollapsePin() {
        appStore.updateConfig({ autoCollapsePin: !appStore.getConfig().autoCollapsePin });
        appStore.clearCollapseFieldOverrides('pin');
        syncCollapseUI();
        if (menuComp) menuComp.registerMenus();
    },
    clearCollapseMemory() {
        appStore.clearCollapseFieldOverrides('all');
        syncCollapseUI();
    },
    toggleTurboNav() {
        appStore.updateConfig({ turboNav: !appStore.getConfig().turboNav });
        if (menuComp) menuComp.registerMenus();
    },
    toggleReplaceIcons() {
        appStore.updateConfig({ replaceIcons: !appStore.getConfig().replaceIcons });
        appActions.syncAll();
    },
    toggleDimImages() {
        appStore.updateConfig({ dimImages: !appStore.getConfig().dimImages });
        appActions.syncAll();
    },
    toggleShowButton() {
        appStore.updateConfig({ showButton: !appStore.getConfig().showButton });
        appActions.syncAll();
    },
    resetAllConfig() {
        appStore.resetConfig();
        appActions.syncAll();
    },
    openSettings() {
        if (settingsComp) settingsComp.open();
    },
    closeSettings() {
        if (settingsComp) settingsComp.close();
    },
    isSettingsOpen() {
        return Boolean(settingsComp && settingsComp.isOpen());
    }
};

const noticeComp = createTurboNoticeComponent();
const wordCountComp = createWordCountComponent({ onNotice: (payload) => noticeComp.onNotice(payload) });
boardAnnComp = createBoardAnnouncementComponent({
    store: appStore,
    onCollapseChange: () => darkTheme.applyCollapseRootState(appStore.getRoute())
});
pinnedComp = createPinnedThreadsComponent({
    store: appStore,
    onCollapseChange: () => darkTheme.applyCollapseRootState(appStore.getRoute())
});
settingsComp = createSettingsModalComponent({ store: appStore, actions: appActions });
menuComp = createMenuShortcutsComponent({ store: appStore, actions: appActions });
const rinspCompatComp = createRinspCompatComponent({
    store: appStore,
    theme: darkTheme,
    onNotice: (payload) => noticeComp.onNotice(payload),
    onDetected: () => {
        if (pinnedComp && typeof pinnedComp.recheck === 'function') pinnedComp.recheck();
        if (wordCountComp && typeof wordCountComp.recheck === 'function') wordCountComp.recheck();
    }
});

uiManager = createUiManager({
    turbo,
    store: appStore,
    theme: darkTheme,
    components: [
        createProgressBarComponent(),
        noticeComp,
        boardAnnComp,
        pinnedComp,
        createModeratorColumnsComponent({ store: appStore }),
        createPageEnhancersComponent(),
        wordCountComp,
        createBrokenImagesComponent({ store: appStore }),
        rinspCompatComp,
        createLateBootHintComponent({ store: appStore }),
        createFabComponent({ store: appStore, actions: appActions }),
        settingsComp,
        menuComp
    ]
});

// 1. 首帧 0ms 同步锁死根背景与样式并挂载全局捕获监听器（零 MutationObserver）
uiManager.bootStart();

// 2. DOM 就绪后挂载初始组件、编译站点样式表并启动 Turbo 引擎
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => uiManager.mountInitial(), { once: true });
} else {
    uiManager.mountInitial();
}
