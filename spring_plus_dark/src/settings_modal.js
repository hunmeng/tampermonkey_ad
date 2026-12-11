let settingsMaskEl = null;

function buildSettingsModalMarkup() {
    const seg = (group, items, activeVal) => items.map(([val, label, dot]) => {
        const cls = val === activeVal ? 'sp-set-seg-btn active' : 'sp-set-seg-btn';
        const dotHtml = dot ? `<span class="sp-set-dot" style="background:${dot}"></span>` : '';
        return `<button type="button" class="${cls}" data-sp-set="${group}" data-sp-val="${val}">${dotHtml}${label}</button>`;
    }).join('');

    const sw = (key, checked, title, desc) => `
        <div class="sp-set-row">
            <div class="sp-set-info">
                <div class="sp-set-name">${title}</div>
                <div class="sp-set-desc">${desc}</div>
            </div>
            <button type="button" class="sp-set-switch${checked ? ' on' : ''}" role="switch" aria-checked="${checked ? 'true' : 'false'}" data-sp-toggle="${key}">
                <span class="sp-set-thumb"></span>
            </button>
        </div>`;

    const boardOverrideCount = Object.keys(collapseStore.boards || {}).length;
    const hasGlobalOverride = ('ann' in (collapseStore.global || {})) || ('pin' in (collapseStore.global || {}));
    const memoryHint = (boardOverrideCount || hasGlobalOverride)
        ? `当前已有 ${boardOverrideCount} 个版块单独记忆`
        : '当前所有版块均按上方默认开关生效';

    return `
        <div id="sp-dark-settings-modal" role="dialog" aria-modal="true" aria-label="南+ 深色模式设置">
            <div class="sp-set-header">
                <div class="sp-set-title-wrap">
                    <span class="sp-set-title">南+ 深色模式设置</span>
                    <span class="sp-set-ver">v4.2</span>
                </div>
                <button type="button" class="sp-set-close" data-sp-action="close" aria-label="关闭设置">×</button>
            </div>
            <div class="sp-set-body">
                <div class="sp-set-section">
                    <div class="sp-set-sec-title">外观与布局</div>
                    <div class="sp-set-row">
                        <div class="sp-set-info"><div class="sp-set-name">深色模式</div></div>
                        <div class="sp-set-seg">${seg('mode', [['dark', '始终深色'], ['auto', '跟随系统'], ['light', '关闭']], config.mode)}</div>
                    </div>
                    <div class="sp-set-row">
                        <div class="sp-set-info"><div class="sp-set-name">暗黑配色</div></div>
                        <div class="sp-set-seg">${seg('preset', [['slate', '现代深灰', '#151922'], ['midnight', '深蓝暗夜', '#101724'], ['oled', '纯黑 OLED', '#000000']], config.preset)}</div>
                    </div>
                    <div class="sp-set-row">
                        <div class="sp-set-info"><div class="sp-set-name">页面宽度</div><div class="sp-set-desc">用户中心/设置页自动保持原版 920px 防错位</div></div>
                        <div class="sp-set-seg">${seg('widthMode', [['wide', '1240px'], ['ultra', '1440px'], ['classic', '920px']], config.widthMode)}</div>
                    </div>
                </div>

                <div class="sp-set-section">
                    <div class="sp-set-sec-title">版块公告与置顶折叠</div>
                    ${sw('autoCollapseAnn', config.autoCollapseAnn, '默认自动收起板块公告', '进入任意版块时自动收起顶部版规公告（可在版块内手动展开）')}
                    ${sw('autoCollapsePin', config.autoCollapsePin, '默认自动收起置顶帖', '进入任意版块时自动收起置顶与版块公告帖（第 2 页起不影响普通帖）')}
                    <div class="sp-set-row">
                        <div class="sp-set-info">
                            <div class="sp-set-name">手动展开/收起记忆方式</div>
                            <div class="sp-set-desc">${memoryHint}</div>
                        </div>
                        <div class="sp-set-seg">${seg('collapseScope', [['board', '按版块独立'], ['global', '全站统一']], config.collapseScope)}</div>
                    </div>
                    <div class="sp-set-row sp-set-row-compact">
                        <div class="sp-set-info"><div class="sp-set-desc">清除已手动点过的版块记录，使全部版块立即按上方自动收起开关生效</div></div>
                        <button type="button" class="sp-set-ghost-btn" data-sp-action="clearMemory">清除折叠记忆</button>
                    </div>
                </div>

                <div class="sp-set-section">
                    <div class="sp-set-sec-title">极速浏览与界面细节</div>
                    ${sw('turboNav', config.turboNav, '无闪极速切页与预加载', '悬停/按下提前预加载，站内无缝切换 0 白屏（支持原地购买解锁）')}
                    ${sw('replaceIcons', config.replaceIcons, '矢量图标替换（去白底）', '首帧原生 CSS 将旧版白底图标替换为高清透明 SVG')}
                    ${sw('dimImages', config.dimImages, '帖子配图夜间柔光', '略微降低帖子正文配图亮度（悬停恢复原亮）')}
                    ${sw('showButton', config.showButton, '右下角悬浮按钮', '左键切换深/浅色，右键打开本设置面板')}
                </div>
            </div>
            <div class="sp-set-footer">
                <span class="sp-set-kbd">快捷键 Alt + Shift + D 快速切换深/浅色</span>
                <div class="sp-set-footer-actions">
                    <button type="button" class="sp-set-ghost-btn" data-sp-action="resetAll">恢复默认</button>
                    <button type="button" class="sp-set-primary-btn" data-sp-action="close">完成</button>
                </div>
            </div>
        </div>`;
}

function renderSettingsModal() {
    if (!settingsMaskEl || !settingsMaskEl.isConnected) return;
    settingsMaskEl.innerHTML = buildSettingsModalMarkup();
}

function closeSettingsModal() {
    if (settingsMaskEl && settingsMaskEl.parentNode) {
        settingsMaskEl.remove();
    }
    settingsMaskEl = null;
}

function handleSettingsModalClick(e) {
    if (!settingsMaskEl) return;
    if (e.target === settingsMaskEl) {
        closeSettingsModal();
        return;
    }
    const target = e.target && e.target.closest ? e.target.closest('[data-sp-set],[data-sp-toggle],[data-sp-action]') : null;
    if (!target) return;

    const action = target.getAttribute('data-sp-action');
    if (action === 'close') { closeSettingsModal(); return; }
    if (action === 'clearMemory') {
        clearCollapseFieldOverrides('all');
        applyCollapseRootState();
        syncBoardAnnouncementUI(document);
        syncPinnedThreadsUI();
        renderSettingsModal();
        return;
    }
    if (action === 'resetAll') {
        resetAllConfig();
        renderSettingsModal();
        return;
    }

    const segKey = target.getAttribute('data-sp-set');
    const segVal = target.getAttribute('data-sp-val');
    if (segKey && segVal) {
        if (segKey === 'mode') setMode(segVal);
        else if (segKey === 'preset') setPreset(segVal);
        else if (segKey === 'widthMode') setWidthMode(segVal);
        else if (segKey === 'collapseScope') setCollapseScope(segVal);
        renderSettingsModal();
        return;
    }

    const toggleKey = target.getAttribute('data-sp-toggle');
    if (toggleKey) {
        if (toggleKey === 'autoCollapseAnn') toggleAutoCollapseAnn();
        else if (toggleKey === 'autoCollapsePin') toggleAutoCollapsePin();
        else if (toggleKey === 'turboNav') toggleTurboNav();
        else if (toggleKey === 'replaceIcons') toggleReplaceIcons();
        else if (toggleKey === 'dimImages') toggleDimImages();
        else if (toggleKey === 'showButton') toggleShowButton();
        renderSettingsModal();
    }
}

function openSettingsModal() {
    if (!document.body) return;
    if (settingsMaskEl && settingsMaskEl.isConnected) {
        renderSettingsModal();
        return;
    }
    settingsMaskEl = document.getElementById(SETTINGS_MODAL_ID) || document.createElement('div');
    settingsMaskEl.id = SETTINGS_MODAL_ID;
    settingsMaskEl.addEventListener('click', handleSettingsModalClick);
    document.body.appendChild(settingsMaskEl);
    renderSettingsModal();
}
