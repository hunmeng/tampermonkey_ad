// 1. 首帧同步锁死根背景与属性并一次性注入精简主样式表（绝不挂载流式 MutationObserver！）
applyRootState();
ensureStyleInjectedOnce();
bindBrokenImageHandler();
registerMenus();
bindShortcuts();
bindSystemThemeListener();

// 2. DOM 就绪后一次性完成样式表自动暗化、折叠控件、空版主列、失效图修复与 Turbo 导航挂载
function onReady() {
    recordInitialHeadResources();
    recompileSiteStylesheets();
    updateFab();
    initBoardAnnouncementCollapse(document);
    initPinnedThreadsCollapse(document);
    enhanceSearchPage(document.body);
    enhancePostEditorPage(document.body);
    enhanceFriendLinks(document.body);
    if (isDarkEffective()) {
        optimizeModeratorColumns(true, document.body);
        scanInlineNodesIn(document.body);
        adaptSameOriginIframes();
    }
    repairBrokenImagesIn(document.body);
    bindTurboNavigation();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady, { once: true });
} else {
    onReady();
}
