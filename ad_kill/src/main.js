// 启动入口：顶层主站（自动感知外部 AdGuard + 按主域名手动关闭）与内嵌框架(iframe)跟随状态机
if (isTopFrame) {
    const detectedSubframeDomains = new Set();
    let adGuardRuntimeStatus = 'detecting'; // 'detecting' | 'auto_off' | 'auto_on' | 'manual_off' | 'manual_on'
    let resolvedAdGuardActive = null;       // null (检测中) | true | false

    const { renderTopMenus, recordBlockHit } = createTopMenuController(
        detectedSubframeDomains,
        () => adGuardRuntimeStatus
    );

    function syncAdGuardStateToChildren(active) {
        const proof = signBridgeMessage('adguard_state', String(Boolean(active)), baseDomain);
        broadcastAdGuardStateToChildren(Boolean(active), baseDomain, proof);
    }

    function ensureAdGuardRulesActiveOnTop(alreadyApplied) {
        const existingCache = getAdGuardCache();
        if (existingCache && !alreadyApplied) {
            hotApplyCompiledCache(existingCache, true);
        }
        const needsRefresh = !existingCache || !existingCache.updatedAt ||
            (Date.now() - existingCache.updatedAt > ADGUARD_UPDATE_INTERVAL_MS);
        if (needsRefresh) {
            updateAdGuardFilters(false).then((res) => {
                if (res && res.ok && res.cache && resolvedAdGuardActive === true) {
                    hotApplyCompiledCache(res.cache, true);
                    syncAdGuardStateToChildren(true);
                    renderTopMenus();
                }
            });
        }
    }

    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || typeof data !== 'object') return;

        if (data.type === MSG_QUERY_TOP && event.source && typeof data.requestId === 'string' && data.requestId) {
            try {
                const agState = typeof resolvedAdGuardActive === 'boolean' ? String(resolvedAdGuardActive) : 'pending';
                const proof = signBridgeMessage('reply_top', data.requestId, baseDomain, agState);
                event.source.postMessage({
                    type: MSG_REPLY_TOP,
                    requestId: data.requestId,
                    topBaseDomain: baseDomain,
                    adGuardActive: resolvedAdGuardActive,
                    proof
                }, '*');
            } catch (e) {}
            return;
        }

        if (data.type === MSG_REGISTER_FRAME && typeof data.frameDomain === 'string' && data.frameDomain) {
            const frameDom = getBaseDomain(data.frameDomain);
            if (!verifyBridgeMessage(data.proof, 'register_frame', frameDom)) return;
            if (frameDom && frameDom !== baseDomain) {
                detectedSubframeDomains.add(frameDom);
            }
            // 对延迟加载的新 iframe，立即定向回复当前已确认的内置 AdGuard 开关状态
            if (typeof resolvedAdGuardActive === 'boolean' && event.source) {
                try {
                    const proof = signBridgeMessage('adguard_state', String(resolvedAdGuardActive), baseDomain);
                    event.source.postMessage({
                        type: MSG_ADGUARD_STATE,
                        active: resolvedAdGuardActive,
                        topBaseDomain: baseDomain,
                        proof
                    }, '*');
                } catch (e) {}
            }
            return;
        }

        if (data.type === MSG_REPORT_BLOCK && typeof data.frameDomain === 'string') {
            const frameDom = getBaseDomain(data.frameDomain);
            if (!verifyBridgeMessage(data.proof, 'report_block', frameDom)) return;
            recordBlockHit();
        }
    });

    if (!isSiteEnabled(baseDomain)) {
        renderTopMenus();
        console.log(`[终极防御系统] 主站 (${baseDomain}) 拦截默认关闭。如遇流氓弹窗，请手动通过油猴菜单开启。`);
        return;
    }

    listenBlockEvents(() => {
        recordBlockHit();
    });

    const siteAdGuardMode = getSiteAdGuardMode(baseDomain);

    if (siteAdGuardMode === 'off') {
        adGuardRuntimeStatus = 'manual_off';
        resolvedAdGuardActive = false;
        renderTopMenus();
        activateDefense(baseDomain, false);
        console.log(`[终极防御系统] 主站 (${baseDomain}) 已手动关闭内置 AdGuard 效果，仅运行防弹窗/防透明层/防跨站拦截。`);
        return;
    }

    if (siteAdGuardMode === 'on') {
        adGuardRuntimeStatus = 'manual_on';
        resolvedAdGuardActive = true;
        renderTopMenus();
        activateDefense(baseDomain, true);
        ensureAdGuardRulesActiveOnTop(true);
        syncAdGuardStateToChildren(true);
        return;
    }

    // 默认 'auto' 模式：若上次已确认外部 AdGuard 对本站关闭，则 0ms document-start 极速启动并实时复验自愈；
    // 否则先以无冲突防弹窗引擎启动，待探测确认外部未开启后再热激活内置 AdGuard
    const extHint = getExternalAdGuardHint(baseDomain);
    if (extHint === 'off') {
        adGuardRuntimeStatus = 'auto_on';
        resolvedAdGuardActive = true;
        renderTopMenus();
        activateDefense(baseDomain, true);
        ensureAdGuardRulesActiveOnTop(true);
        syncAdGuardStateToChildren(true);
    } else {
        adGuardRuntimeStatus = 'detecting';
        resolvedAdGuardActive = null;
        renderTopMenus();
        activateDefense(baseDomain, false);
    }

    detectExternalAdBlocker((probe) => {
        // 再次确认站点模式未被改为手动关闭
        if (getSiteAdGuardMode(baseDomain) === 'off') {
            adGuardRuntimeStatus = 'manual_off';
            resolvedAdGuardActive = false;
            retreatBuiltInAdGuard();
            renderTopMenus();
            syncAdGuardStateToChildren(false);
            return;
        }

        if (probe && probe.detected) {
            setExternalAdGuardHint(baseDomain, 'on');
            adGuardRuntimeStatus = 'auto_off';
            resolvedAdGuardActive = false;
            if (builtInAdGuardApplied) {
                retreatBuiltInAdGuard();
            }
            renderTopMenus();
            syncAdGuardStateToChildren(false);
            console.log(`[终极防御系统] 检测到外部 AdGuard 已对主站 (${baseDomain}) 开启 (${probe.reason})，已自动关闭本脚本内置 AdGuard 效果以避免冲突。`);
        } else {
            setExternalAdGuardHint(baseDomain, 'off');
            adGuardRuntimeStatus = 'auto_on';
            resolvedAdGuardActive = true;
            ensureAdGuardRulesActiveOnTop(extHint === 'off' && builtInAdGuardApplied);
            syncAdGuardStateToChildren(true);
            renderTopMenus();
            console.log(`[终极防御系统] 未检测到外部 AdGuard 对主站 (${baseDomain}) 生效，已自动开启本脚本内置 AdGuard 规则引擎。`);
        }
    });
    return;
}

// ==========================================
// 2. 内嵌框架(iframe)逻辑：默认跟随顶层主站开关与内置 AdGuard 状态
// ==========================================
let confirmedTopDomain = '';
let pendingTopAdGuardActive = null;

function applyAdGuardDecisionInIframe(active) {
    pendingTopAdGuardActive = Boolean(active);
    if (!hasInjected) return;
    if (active) {
        // 跨域子框架在 auto 模式下额外探测本框架内外部 AdGuard 是否生效，避免仅放行主站时子框架双重拦截冲突
        const policyDom = confirmedTopDomain || baseDomain;
        const isCross = Boolean(confirmedTopDomain) && confirmedTopDomain !== baseDomain;
        if (isCross && getSiteAdGuardMode(policyDom) === 'auto') {
            const subProbe = probeExternalAdBlockerSync();
            if (subProbe && subProbe.detected) {
                retreatBuiltInAdGuard();
                return;
            }
        }
        const cache = getAdGuardCache();
        if (cache) {
            hotApplyCompiledCache(cache, true);
        } else {
            dispatchCoreConfigUpdate({ enableAdGuardNet: true });
        }
    } else {
        retreatBuiltInAdGuard();
    }
}

window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === MSG_TEMP_BYPASS) {
        const rawUntil = parseInt(data.until, 10);
        const senderTop = typeof data.topBaseDomain === 'string' ? getBaseDomain(data.topBaseDomain) : '';
        if (isNaN(rawUntil) || !senderTop) return;
        if (!verifyBridgeMessage(data.proof, 'temp_bypass', String(rawUntil), senderTop)) return;
        if (confirmedTopDomain && senderTop !== confirmedTopDomain) return;

        const now = Date.now();
        if (rawUntil <= now || rawUntil > now + TEMP_BYPASS_DURATION_MS + 2000) return;
        applyTempBypassLocally(rawUntil, senderTop, data.proof);
        return;
    }

    if (data.type === MSG_ADGUARD_STATE) {
        const senderTop = typeof data.topBaseDomain === 'string' ? getBaseDomain(data.topBaseDomain) : '';
        if (!senderTop || typeof data.active !== 'boolean') return;
        if (!verifyBridgeMessage(data.proof, 'adguard_state', String(data.active), senderTop)) return;
        if (confirmedTopDomain && senderTop !== confirmedTopDomain) return;

        applyAdGuardDecisionInIframe(data.active);
        // 向下继发给嵌套子框架
        broadcastAdGuardStateToChildren(data.active, senderTop, data.proof);
    }
});

try {
    window.top.postMessage({
        type: MSG_REGISTER_FRAME,
        frameDomain: baseDomain,
        proof: signBridgeMessage('register_frame', baseDomain)
    }, '*');
} catch (e) {}

listenBlockEvents((reason, url) => {
    try {
        window.top.postMessage({
            type: MSG_REPORT_BLOCK,
            frameDomain: baseDomain,
            reason,
            url,
            proof: signBridgeMessage('report_block', baseDomain)
        }, '*');
    } catch (e) {}
});

const { domain: syncTopDomain, exact: isTopDomainExact } = getTopBaseDomainSync();
const selfEnabled = isSiteEnabled(baseDomain);

function activateIframeWithPolicy(topDomain, policyDomain) {
    const mode = getSiteAdGuardMode(policyDomain);
    if (mode === 'off') {
        activateDefense(topDomain, false);
        return;
    }
    if (mode === 'on') {
        activateDefense(topDomain, true);
        return;
    }
    // 'auto' 模式：如果顶层已给出确定状态则直接采用，否则先启动无冲突核心防弹窗等待顶层状态广播
    if (typeof pendingTopAdGuardActive === 'boolean') {
        activateDefense(topDomain, pendingTopAdGuardActive);
    } else {
        activateDefense(topDomain, false);
    }
}

const evaluateWithTopDomain = (resolvedTopDomain, fromAsync, topAdGuardActiveFromReply) => {
    confirmedTopDomain = resolvedTopDomain;
    if (typeof topAdGuardActiveFromReply === 'boolean') {
        pendingTopAdGuardActive = topAdGuardActiveFromReply;
    }

    const topEnabled = isSiteEnabled(resolvedTopDomain);
    const topFollow = isFollowSubframesEnabled(resolvedTopDomain);

    if (resolvedTopDomain === baseDomain) {
        if (topEnabled) {
            activateIframeWithPolicy(resolvedTopDomain, resolvedTopDomain);
        } else {
            if (fromAsync && hasInjected) deactivateSpeculativeDefense();
            else if (!fromAsync) console.log(`[终极防御系统] 同域框架 (${baseDomain}) 跟随主站处于关闭状态。`);
        }
        return;
    }

    if (topFollow) {
        if (topEnabled) {
            if (isFrameExempt(resolvedTopDomain, baseDomain)) {
                if (fromAsync && hasInjected) deactivateSpeculativeDefense();
                else if (!fromAsync) {
                    console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已在主站 (${resolvedTopDomain}) 豁免列表中，跳过拦截。`);
                }
                return;
            }
            if (!hasInjected) {
                console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已跟随主站 (${resolvedTopDomain}) 自动开启拦截。`);
            }
            activateIframeWithPolicy(resolvedTopDomain, resolvedTopDomain);
        } else {
            if (fromAsync && hasInjected) deactivateSpeculativeDefense();
            else if (!fromAsync) {
                console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 跟随主站 (${resolvedTopDomain}) 处于关闭状态。`);
            }
        }
        return;
    }

    // 主站关闭了内嵌框架跟随时：按子框架自身配置运行
    registerSubframeMenu();
    if (selfEnabled) {
        const selfMode = getSiteAdGuardMode(baseDomain);
        activateDefense(resolvedTopDomain, selfMode === 'on');
        if (selfMode === 'auto') {
            detectExternalAdBlocker((probe) => {
                if (!probe || !probe.detected) {
                    applyAdGuardDecisionInIframe(true);
                }
            });
        }
    } else {
        if (fromAsync && hasInjected) deactivateSpeculativeDefense();
        else if (!fromAsync) {
            console.log(`[终极防御系统] 主站 (${resolvedTopDomain}) 已关闭内嵌框架跟随，框架 (${baseDomain}) 当前独立关闭。`);
        }
    }
};

if (syncTopDomain) {
    if (isTopDomainExact) {
        evaluateWithTopDomain(syncTopDomain, false, null);
    } else {
        const guessTopEnabled = isSiteEnabled(syncTopDomain);
        const guessTopFollow = isFollowSubframesEnabled(syncTopDomain);
        if (
            (syncTopDomain === baseDomain && guessTopEnabled) ||
            (guessTopFollow && guessTopEnabled && !isFrameExempt(syncTopDomain, baseDomain))
        ) {
            console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已先跟随上级页面 (${syncTopDomain}) 开启拦截，等待顶层确认。`);
            activateDefense(syncTopDomain, false);
        }
        queryTopDomainAsync((realTopDomain, agActive) => {
            evaluateWithTopDomain(realTopDomain, true, agActive);
        });
    }
} else {
    if (selfEnabled) {
        activateDefense('', getSiteAdGuardMode(baseDomain) === 'on');
    }
    queryTopDomainAsync((realTopDomain, agActive) => {
        evaluateWithTopDomain(realTopDomain, true, agActive);
    });
}
