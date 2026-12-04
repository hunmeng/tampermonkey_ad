// 激活注入、AdGuard 热激活辅助与油猴交互弹窗
let hasInjected = false;
let builtInAdGuardApplied = false;

function buildBundleConfigFields(bundle) {
    return {
        adBlockedDomains: bundle ? bundle.blockedDomains : [],
        adAllowedDomains: bundle ? bundle.allowedDomains : [],
        adImageBlockedDomains: bundle ? bundle.imageBlockedDomains : [],
        adPopupBlockedDomains: bundle ? bundle.popupBlockedDomains : [],
        hostPathBlocks: bundle ? bundle.hostPathBlocks : {},
        imageHostPathBlocks: bundle ? bundle.imageHostPathBlocks : {},
        popupHostPathBlocks: bundle ? bundle.popupHostPathBlocks : {},
        domainNetBlocks: bundle ? bundle.domainNetBlocks : [],
        domainNetAllows: bundle ? bundle.domainNetAllows : [],
        domainImageBlocks: bundle ? bundle.domainImageBlocks : [],
        domainPopupBlocks: bundle ? bundle.domainPopupBlocks : [],
        scriptlets: bundle ? bundle.scriptlets : [],
        extCssRules: bundle ? bundle.extCssRules : []
    };
}

function activateDefense(topBaseDomain, enableAdGuardNow) {
    const useAdGuard = Boolean(enableAdGuardNow);
    const adGuardCache = useAdGuard ? getAdGuardCache() : null;
    const bundle = (useAdGuard && adGuardCache) ? extractHostRuleBundle(adGuardCache, currentHostname) : null;

    if (hasInjected) {
        const patch = {
            paused: false,
            topBaseDomain: topBaseDomain || '',
            isCrossOriginSubframe: !isTopFrame && Boolean(topBaseDomain) && topBaseDomain !== baseDomain
        };
        if (useAdGuard) {
            builtInAdGuardApplied = true;
            patch.enableAdGuardNet = true;
            if (bundle) {
                Object.assign(patch, buildBundleConfigFields(bundle));
                patch.sweepNow = true;
                if (bundle.cssText && !appliedAdGuardStyleEl) {
                    applyAdGuardCssText(bundle.cssText);
                }
            }
        }
        dispatchCoreConfigUpdate(patch);
        return;
    }
    hasInjected = true;

    if (useAdGuard) {
        builtInAdGuardApplied = true;
        if (bundle && bundle.cssText) {
            applyAdGuardCssText(bundle.cssText);
        }
    }

    const config = Object.assign({
        topBaseDomain: topBaseDomain || '',
        isCrossOriginSubframe: !isTopFrame && Boolean(topBaseDomain) && topBaseDomain !== baseDomain,
        enableAdGuardNet: useAdGuard,
        eventBlockName: EVT_BLOCK_NOTIFY,
        eventBypassName: EVT_TEMP_BYPASS,
        eventUpdateConfigName: EVT_UPDATE_CONFIG
    }, buildBundleConfigFields(bundle));

    const runInjection = () => {
        if (!document.documentElement) {
            requestAnimationFrame(runInjection);
            return;
        }

        const scriptNode = document.createElement('script');
        scriptNode.textContent = `(${injectCoreLogic.toString()})(${JSON.stringify(config)});`;
        document.documentElement.appendChild(scriptNode);
        scriptNode.remove();

        let injectedOk = false;
        try {
            const pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
            injectedOk = Boolean(pageWin.__AD_KILL_CORE_ACTIVE__);
        } catch (e) {}

        if (!injectedOk && typeof unsafeWindow !== 'undefined' && unsafeWindow) {
            try {
                injectCoreLogic(config, unsafeWindow);
                console.log('[终极防御系统] 检测到严格 CSP 限制，已自动通过 unsafeWindow 完成兜底注入。');
            } catch (e) {
                console.warn('[终极防御系统] unsafeWindow 兜底注入失败:', e);
            }
        }
    };

    runInjection();
}

function hotApplyCompiledCache(cache, enableNetAndSweep) {
    if (!cache) return;
    builtInAdGuardApplied = true;
    const bundle = extractHostRuleBundle(cache, currentHostname);
    if (bundle.cssText) {
        applyAdGuardCssText(bundle.cssText);
    }
    dispatchCoreConfigUpdate(Object.assign({
        enableAdGuardNet: enableNetAndSweep !== false,
        sweepNow: enableNetAndSweep !== false
    }, buildBundleConfigFields(bundle)));
}

function retreatBuiltInAdGuard() {
    clearAdGuardStyle();
    builtInAdGuardApplied = false;
    if (hasInjected) {
        dispatchCoreConfigUpdate({
            enableAdGuardNet: false,
            clearExtHidden: true,
            adBlockedDomains: [],
            adImageBlockedDomains: [],
            adPopupBlockedDomains: [],
            hostPathBlocks: {},
            imageHostPathBlocks: {},
            popupHostPathBlocks: {},
            domainNetBlocks: [],
            domainImageBlocks: [],
            domainPopupBlocks: [],
            extCssRules: []
        });
    }
}

function deactivateSpeculativeDefense() {
    clearAdGuardStyle();
    builtInAdGuardApplied = false;
    if (hasInjected) {
        dispatchCoreConfigUpdate({ paused: true, enableAdGuardNet: false, clearExtHidden: true });
    }
}

function listenBlockEvents(onBlock) {
    const handler = (event) => {
        let reason = 'unknown';
        let url = '';
        try {
            const parsed = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
            if (parsed) {
                reason = parsed.reason || reason;
                url = parsed.url || url;
            }
        } catch (e) {}
        onBlock(reason, url);
    };
    window.addEventListener(EVT_BLOCK_NOTIFY, handler);
}

let subMenuRegistered = false;
function registerSubframeMenu() {
    if (subMenuRegistered) return;
    subMenuRegistered = true;
    const subEnabled = isSiteEnabled(baseDomain);
    GM_registerMenuCommand(
        subEnabled ? `🔴 停用框架 [${baseDomain}] 独立拦截` : `🟢 启用框架 [${baseDomain}] 独立拦截`,
        () => {
            const nextEnabled = !isSiteEnabled(baseDomain);
            GM_setValue(getEnabledKey(baseDomain), nextEnabled);
            const statusStr = nextEnabled ? "启用" : "停用";
            if (confirm(`已${statusStr}对内嵌框架 ${baseDomain} 的独立广告拦截功能。\n需要刷新页面以应用更改，是否立即刷新？`)) {
                location.reload();
            }
        }
    );
}

function formatCacheSummary(cache) {
    if (!cache || !cache.stats) return '未拉取';
    const s = cache.stats;
    const total = (s.domainCssCount || 0) + (s.globalCssCount || 0) +
        (s.scriptletCount || 0) + (s.extCssCount || 0) +
        (s.blockedDomainCount || 0) + (s.imageDomainCount || 0) + (s.popupDomainCount || 0) +
        (s.domainNetCount || 0) + (s.hostPathCount || 0);
    return `${total} 条`;
}

function createTopMenuController(detectedSubframeDomains, getRuntimeStatus) {
    let blockedCount = 0;
    let menuRefreshTimer = null;
    let registeredMenuIds = [];

    function clearTopMenus() {
        if (typeof GM_unregisterMenuCommand === 'function') {
            for (let i = 0; i < registeredMenuIds.length; i++) {
                try { GM_unregisterMenuCommand(registeredMenuIds[i]); } catch (e) {}
            }
        }
        registeredMenuIds = [];
    }

    function openAdGuardDialog() {
        const siteMode = getSiteAdGuardMode(baseDomain);
        const rtStatus = getRuntimeStatus ? getRuntimeStatus() : 'detecting';
        const scriptletsOn = isAdGuardScriptletsEnabled();
        const srcCfg = getAdGuardSourceConfig();
        const cache = getAdGuardCache();
        const updatedStr = (cache && cache.updatedAt)
            ? new Date(cache.updatedAt).toLocaleString()
            : '尚未拉取';
        const s = (cache && cache.stats) || null;
        const statsStr = s
            ? `CSS ${s.domainCssCount}+${s.globalCssCount} | Scriptlet ${s.scriptletCount || 0} | 扩展CSS ${s.extCssCount || 0} | 广告域名 ${s.blockedDomainCount}(图+${s.imageDomainCount || 0}/弹+${s.popupDomainCount || 0}) | 路径/定向 ${(s.hostPathCount || 0) + (s.domainNetCount || 0)}`
            : '无缓存';

        const statusLabelMap = {
            detecting: '自动检测外部拦截器中...',
            auto_off: '自动关闭（检测到外部 AdGuard 已对本站开启）',
            auto_on: '自动开启（未检测到外部 AdGuard 对本站生效）',
            manual_off: '已手动关闭（仅对当前主站生效）',
            manual_on: '已手动强制开启（仅对当前主站生效）'
        };

        const lines = [
            `主站 [${baseDomain}] 内置 AdGuard 模式：${siteMode}（当前：${statusLabelMap[rtStatus] || rtStatus}）`,
            `全局 Scriptlets 开关：${scriptletsOn ? '已开启' : '已关闭'}`,
            `规则上次更新：${updatedStr}`,
            `已编译索引：${statsStr}`,
            '',
            '内置订阅源：'
        ];
        BUILTIN_FILTERS.forEach((f, idx) => {
            const checked = srcCfg.enabledIds.includes(f.id) ? '✅' : '⬜';
            lines.push(`  ${idx + 1}. ${checked} ${f.name}`);
        });

        if (srcCfg.customUrls.length > 0) {
            lines.push('');
            lines.push('自定义订阅 URL：');
            srcCfg.customUrls.forEach((u, idx) => {
                lines.push(`  C${idx + 1}. ${u}`);
            });
        }

        lines.push('');
        lines.push('操作说明：');
        lines.push('• 输入 auto / off / on：设置当前主站的内置 AdGuard 模式（仅对当前主域名生效）');
        lines.push('• 输入 scriptlets：全局开启/关闭 Scriptlets（排障视频/点击异常首选）');
        lines.push('• 输入 update：立即拉取并刷新全部已勾选规则');
        lines.push(`• 输入 1 ~ ${BUILTIN_FILTERS.length}：切换对应内置订阅源`);
        lines.push('• 输入 add https://... ：添加自定义规则 URL');
        lines.push('• 输入 del 1：删除对应编号的自定义 URL');

        const input = prompt(lines.join('\n'), '');
        if (input === null) return;
        const trimmed = input.trim();
        if (!trimmed) return;
        const lower = trimmed.toLowerCase();

        if (lower === 'auto' || lower === 'off' || lower === 'on') {
            setSiteAdGuardMode(baseDomain, lower);
            const descMap = {
                auto: '自动模式（外部 AdGuard 开启时自动关闭，外部关闭时自动开启）',
                off: '手动关闭（仅对当前主域名生效）',
                on: '手动强制开启（仅对当前主域名生效）'
            };
            if (confirm(`已将主站 ${baseDomain} 的内置 AdGuard 设为：${descMap[lower]}。\n需要刷新页面以应用更改，是否立即刷新？`)) {
                location.reload();
            }
            return;
        }

        if (lower === 'scriptlets') {
            const nextSc = GM_getValue(KEY_ADGUARD_SCRIPTLETS_ENABLED, true) === false;
            GM_setValue(KEY_ADGUARD_SCRIPTLETS_ENABLED, nextSc);
            if (confirm(`已${nextSc ? '开启' : '关闭'}内置 Scriptlets 执行。\n需要刷新页面生效，是否立即刷新？`)) {
                location.reload();
            }
            return;
        }

        if (lower === 'update') {
            updateAdGuardFilters(true).then((res) => {
                if (res.ok) {
                    if (builtInAdGuardApplied) {
                        hotApplyCompiledCache(res.cache, true);
                    }
                    renderTopMenus();
                    const failInfo = (res.failedNames && res.failedNames.length > 0)
                        ? `\n部分源拉取失败：${res.failedNames.join('; ')}`
                        : '';
                    alert(`规则更新成功！共索引 ${formatCacheSummary(res.cache)}。${failInfo}`);
                } else {
                    alert(`规则更新失败：${res.error || '未知错误'}`);
                }
            });
            return;
        }

        if (/^[1-9]\d*$/.test(lower)) {
            const idx = parseInt(lower, 10) - 1;
            if (idx >= 0 && idx < BUILTIN_FILTERS.length) {
                const targetId = BUILTIN_FILTERS[idx].id;
                const pos = srcCfg.enabledIds.indexOf(targetId);
                if (pos >= 0) srcCfg.enabledIds.splice(pos, 1);
                else srcCfg.enabledIds.push(targetId);
                saveAdGuardSourceConfig(srcCfg);
                if (confirm(`已切换「${BUILTIN_FILTERS[idx].name}」。是否立即重新拉取规则？`)) {
                    updateAdGuardFilters(true).then((res) => {
                        if (res.ok) {
                            if (builtInAdGuardApplied) {
                                hotApplyCompiledCache(res.cache, true);
                            }
                            renderTopMenus();
                            alert(`规则已更新：${formatCacheSummary(res.cache)}`);
                        } else {
                            alert(`拉取失败：${res.error || '未知错误'}`);
                        }
                    });
                }
            }
            return;
        }

        if (lower.startsWith('add ')) {
            const url = trimmed.slice(4).trim();
            if (!/^https?:\/\/\S+$/i.test(url)) {
                alert('请输入有效的 http:// 或 https:// 规则地址。');
                return;
            }
            if (!srcCfg.customUrls.includes(url)) {
                srcCfg.customUrls.push(url);
                saveAdGuardSourceConfig(srcCfg);
            }
            if (confirm('已添加自定义订阅地址，是否立即拉取更新？')) {
                updateAdGuardFilters(true).then((res) => {
                    if (res.ok) {
                        if (builtInAdGuardApplied) {
                            hotApplyCompiledCache(res.cache, true);
                        }
                        renderTopMenus();
                        alert(`规则已更新：${formatCacheSummary(res.cache)}`);
                    } else {
                        alert(`拉取失败：${res.error || '未知错误'}`);
                    }
                });
            }
            return;
        }

        if (lower.startsWith('del ')) {
            const idx = parseInt(lower.slice(4).trim(), 10) - 1;
            if (!isNaN(idx) && idx >= 0 && idx < srcCfg.customUrls.length) {
                const removed = srcCfg.customUrls.splice(idx, 1)[0];
                saveAdGuardSourceConfig(srcCfg);
                alert(`已删除自定义订阅：${removed}\n可输入 update 刷新缓存。`);
            } else {
                alert('未找到对应编号的自定义订阅 URL。');
            }
        }
    }

    function openManageDialog() {
        const exemptList = getExemptFrames(baseDomain);
        const allDomains = Array.from(new Set([...detectedSubframeDomains, ...exemptList]));
        const lines = [
            `主站 [${baseDomain}] 内嵌框架豁免与配置管理：`,
            ''
        ];

        if (allDomains.length > 0) {
            lines.push('当前页/已记录的跨域内嵌框架：');
            allDomains.forEach((d, idx) => {
                const isEx = exemptList.includes(d);
                const onPage = detectedSubframeDomains.has(d) ? '' : ' (历史豁免)';
                lines.push(`  ${idx + 1}. ${d} [${isEx ? '已豁免' : '拦截中'}]${onPage}`);
            });
        } else {
            lines.push('当前页面暂未检测到跨域内嵌框架(iframe)。');
        }

        lines.push('');
        lines.push('操作说明：');
        lines.push('• 输入编号或域名：切换该框架豁免状态（用于放行验证码/登录框）');
        lines.push('• 输入 clear-exempt：清空当前主站的全部框架豁免');
        lines.push('• 输入 clean：清理历史停用(false)或残留的无效站点配置');

        const input = prompt(lines.join('\n'), '');
        if (input === null) return;
        const trimmed = input.trim().toLowerCase();
        if (!trimmed) return;

        if (trimmed === 'clear-exempt') {
            GM_setValue(getExemptFramesKey(baseDomain), []);
            if (confirm(`已清空主站 ${baseDomain} 的全部框架豁免列表。\n是否立即刷新页面生效？`)) {
                location.reload();
            }
            return;
        }

        if (trimmed === 'clean') {
            if (typeof GM_listValues !== 'function' || typeof GM_deleteValue !== 'function') {
                alert('当前脚本管理器不支持 GM_listValues / GM_deleteValue，无法自动清理。');
                return;
            }
            const keys = GM_listValues();
            const staleKeys = keys.filter((k) => {
                if (LEGACY_CACHE_KEYS.includes(k)) return true;
                if (k.startsWith('defense_enabled_') && GM_getValue(k, false) === false) return true;
                if (k.startsWith('defense_follow_subframes_') && GM_getValue(k, true) === true) return true;
                if (k.startsWith('defense_adguard_mode_') && GM_getValue(k, 'auto') === 'auto') return true;
                if (k.startsWith('adguard_ext_hint_')) {
                    const dom = k.slice('adguard_ext_hint_'.length);
                    if (!isSiteEnabled(dom)) return true;
                }
                if (k.startsWith('defense_iframe_exempt_')) {
                    const v = GM_getValue(k, []);
                    return !Array.isArray(v) || v.length === 0;
                }
                return false;
            });
            if (staleKeys.length === 0) {
                alert('当前没有需要清理的冗余配置。');
                return;
            }
            if (confirm(`发现 ${staleKeys.length} 条默认/停用状态的冗余配置，是否一键清理？`)) {
                staleKeys.forEach((k) => GM_deleteValue(k));
                alert(`已清理 ${staleKeys.length} 条冗余配置。`);
            }
            return;
        }

        let targetDomain = '';
        if (/^\d+$/.test(trimmed)) {
            const idx = parseInt(trimmed, 10) - 1;
            if (idx >= 0 && idx < allDomains.length) {
                targetDomain = allDomains[idx];
            }
        } else {
            targetDomain = getBaseDomain(trimmed.replace(/^https?:\/\//, '').split('/')[0]);
        }

        if (!targetDomain || targetDomain === baseDomain) {
            alert('输入无效，或不能豁免顶层主站自身。');
            return;
        }

        const added = toggleFrameExempt(baseDomain, targetDomain);
        const actionText = added ? '加入豁免列表（不再拦截）' : '移出豁免列表（恢复跟随拦截）';
        if (confirm(`已将内嵌框架 ${targetDomain} ${actionText}。\n需要刷新页面以应用更改，是否立即刷新？`)) {
            location.reload();
        }
    }

    function renderTopMenus() {
        clearTopMenus();

        const enabled = isSiteEnabled(baseDomain);
        const followSubframes = isFollowSubframesEnabled(baseDomain);
        const countSuffix = (enabled && blockedCount > 0) ? `（已拦截 ${blockedCount} 次）` : '';

        const id1 = GM_registerMenuCommand(
            enabled ? `🔴 停用 [${baseDomain}] 全站拦截${countSuffix}` : `🟢 启用 [${baseDomain}] 全站拦截`,
            () => {
                const nextEnabled = !isSiteEnabled(baseDomain);
                GM_setValue(getEnabledKey(baseDomain), nextEnabled);
                const statusStr = nextEnabled ? "启用" : "停用";
                const followHint = isFollowSubframesEnabled(baseDomain) ? "及其所有分站/内嵌框架" : "及其同域分站";
                if (confirm(`已${statusStr}对主站 ${baseDomain} ${followHint}的广告拦截功能。\n需要刷新页面以应用更改，是否立即刷新？`)) {
                    location.reload();
                }
            }
        );
        if (id1 !== undefined) registeredMenuIds.push(id1);

        if (!enabled) return;

        const id2 = GM_registerMenuCommand(
            `🔓 临时放行跨站跳转（${TEMP_BYPASS_DURATION_MS / 1000}秒）`,
            () => {
                const until = Date.now() + TEMP_BYPASS_DURATION_MS;
                const proof = signBridgeMessage('temp_bypass', String(until), baseDomain);
                applyTempBypassLocally(until, baseDomain, proof);
            }
        );
        if (id2 !== undefined) registeredMenuIds.push(id2);

        const id3 = GM_registerMenuCommand(
            followSubframes ? `🔗 [${baseDomain}] 内嵌框架(iframe)跟随：已开启` : `⚪ [${baseDomain}] 内嵌框架(iframe)跟随：已关闭`,
            () => {
                const nextFollow = !isFollowSubframesEnabled(baseDomain);
                GM_setValue(getFollowSubframesKey(baseDomain), nextFollow);
                const statusStr = nextFollow ? "开启（内嵌框架自动跟随主站）" : "关闭（内嵌框架恢复独立开关）";
                if (confirm(`已将主站 ${baseDomain} 的内嵌框架跟随设为：${statusStr}。\n需要刷新页面以应用更改，是否立即刷新？`)) {
                    location.reload();
                }
            }
        );
        if (id3 !== undefined) registeredMenuIds.push(id3);

        // 按当前主域名独立控制的内置 AdGuard 开关（默认自动检测外部 AdGuard 状态）
        const siteMode = getSiteAdGuardMode(baseDomain);
        const rtStatus = getRuntimeStatus ? getRuntimeStatus() : 'detecting';
        const adGuardCache = (rtStatus === 'auto_on' || rtStatus === 'manual_on') ? getAdGuardCache() : null;
        let agMenuTitle = '';
        if (siteMode === 'off') {
            agMenuTitle = `⛔ [${baseDomain}] 内置 AdGuard：已手动关闭（点击恢复自动）`;
        } else if (siteMode === 'on') {
            agMenuTitle = `🛡️ [${baseDomain}] 内置 AdGuard：已手动开启（${formatCacheSummary(adGuardCache)}·点击关闭）`;
        } else if (rtStatus === 'auto_off') {
            agMenuTitle = `🤝 [${baseDomain}] 内置 AdGuard：自动关闭（外部 AdGuard 已开启）`;
        } else if (rtStatus === 'auto_on') {
            agMenuTitle = `🤖 [${baseDomain}] 内置 AdGuard：自动开启（${formatCacheSummary(adGuardCache)}·点击关闭）`;
        } else {
            agMenuTitle = `🤖 [${baseDomain}] 内置 AdGuard：自动检测中...（点击关闭）`;
        }

        const id4 = GM_registerMenuCommand(agMenuTitle, () => {
            const curMode = getSiteAdGuardMode(baseDomain);
            const nextMode = curMode === 'off' ? 'auto' : 'off';
            setSiteAdGuardMode(baseDomain, nextMode);
            const msg = nextMode === 'off'
                ? `已仅对主站 ${baseDomain} 手动关闭内置 AdGuard 效果（不影响其他网站，弹窗/透明层拦截仍保留）。`
                : `已恢复主站 ${baseDomain} 的内置 AdGuard 自动模式（外部 AdGuard 关闭时将自动启用）。`;
            if (confirm(`${msg}\n需要刷新页面以应用更改，是否立即刷新？`)) {
                location.reload();
            }
        });
        if (id4 !== undefined) registeredMenuIds.push(id4);

        const scTag = isAdGuardScriptletsEnabled() ? '' : '·无Scriptlet';
        const id5 = GM_registerMenuCommand(
            `📋 管理 AdGuard 规则源 / Scriptlets${scTag}`,
            openAdGuardDialog
        );
        if (id5 !== undefined) registeredMenuIds.push(id5);

        const exemptCount = getExemptFrames(baseDomain).length;
        const exemptHint = exemptCount > 0 ? `（已豁免 ${exemptCount} 个）` : '';
        const id6 = GM_registerMenuCommand(
            `⚙️ 管理内嵌框架豁免 / 清理配置${exemptHint}`,
            openManageDialog
        );
        if (id6 !== undefined) registeredMenuIds.push(id6);
    }

    function recordBlockHit() {
        blockedCount += 1;
        if (typeof GM_unregisterMenuCommand !== 'function') return;
        if (menuRefreshTimer) return;
        menuRefreshTimer = setTimeout(() => {
            menuRefreshTimer = null;
            renderTopMenus();
        }, 300);
    }

    return { renderTopMenus, recordBlockHit };
}
