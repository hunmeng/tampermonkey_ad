// 扩展 CSS (#?#) 过程化匹配引擎与动态配置热更新监听
function evaluateProceduralOps(el, ops) {
    let cur = el;
    for (let i = 0; i < ops.length; i++) {
        if (!cur) return null;
        const step = ops[i];
        if (step.op === 'text') {
            const matcher = step.__m || (step.__m = compileMatcher(step.val));
            if (!matcher || !matcher(cur.textContent || '')) return null;
        } else if (step.op === 'css') {
            const style = win.getComputedStyle(cur);
            if (!style) return null;
            const actual = style.getPropertyValue ? style.getPropertyValue(step.prop) : style[step.prop];
            const matcher = step.__m || (step.__m = compileMatcher(step.val));
            if (!matcher || !matcher(String(actual || '').trim())) return null;
        } else if (step.op === 'upward') {
            if (/^\d+$/.test(step.val)) {
                let steps = parseInt(step.val, 10);
                while (steps > 0 && cur) {
                    cur = cur.parentElement;
                    steps--;
                }
            } else if (cur.closest) {
                cur = cur.closest(step.val);
            } else {
                return null;
            }
        } else if (step.op === 'has-child') {
            if (!cur.querySelectorAll) return null;
            let matchedChild = false;
            try {
                let childSel = (step.childBase || '*').trim();
                // 浏览器 element.querySelectorAll 要求以 > / + / ~ 开头的相对选择器前置 :scope
                if (/^[>+~]/.test(childSel)) {
                    childSel = `:scope ${childSel}`;
                }
                const kids = cur.querySelectorAll(childSel);
                const lim = Math.min(kids.length, 300);
                for (let k = 0; k < lim; k++) {
                    if (evaluateProceduralOps(kids[k], step.childOps)) {
                        matchedChild = true;
                        break;
                    }
                }
            } catch (e) {}
            if (!matchedChild) return null;
        }
    }
    return cur;
}

let extCssTimer = null;
function runExtCssSweep() {
    extCssTimer = null;
    if (isBypassedOrInactive() || extCssRules.length === 0 || !doc.querySelectorAll) return;

    const toHide = [];
    for (let i = 0; i < extCssRules.length; i++) {
        const rule = extCssRules[i];
        if (!rule || !rule.base || !Array.isArray(rule.ops)) continue;
        let candidates;
        try {
            candidates = doc.querySelectorAll(rule.base);
        } catch (e) {
            continue;
        }
        const limit = Math.min(candidates.length, 1500);
        for (let j = 0; j < limit; j++) {
            const el = candidates[j];
            if (!el || el.__adKillExtHidden) continue;
            const target = evaluateProceduralOps(el, rule.ops);
            if (!target || target.__adKillExtHidden) continue;
            const tag = target.tagName;
            if (tag === 'HTML' || tag === 'BODY' || tag === 'HEAD') continue;
            if (target.querySelector && target.querySelector('video, audio')) continue;
            toHide.push({ target, base: rule.base });
        }
    }

    // 读/写分离：统一隐藏命中节点
    for (let i = 0; i < toHide.length; i++) {
        const { target, base } = toHide[i];
        if (target.__adKillExtHidden) continue;
        target.__adKillExtHidden = true;
        try {
            if (target.style && target.style.setProperty) {
                target.style.setProperty('display', 'none', 'important');
            } else if (target.style) {
                target.style.display = 'none';
            }
            extHiddenElements.push(target);
            reportBlock('adguard_ext_css', base);
        } catch (e) {}
    }
}

function scheduleExtCssSweep() {
    if (extCssRules.length === 0 && domCleanupScriptlets.length === 0) return;
    if (extCssTimer !== null) return;
    extCssTimer = nativeSetTimeout(() => {
        runExtCssSweep();
        runDomCleanupScriptlets();
    }, 220);
}

function restoreExtHiddenElements() {
    for (let i = 0; i < extHiddenElements.length; i++) {
        try {
            extHiddenElements[i].style.removeProperty('display');
            extHiddenElements[i].__adKillExtHidden = false;
        } catch (e) {}
    }
    extHiddenElements.length = 0;
}

// 监听来自油猴沙盒的动态配置更新与临时放行事件
if (eventUpdateConfigName) {
    win.addEventListener(eventUpdateConfigName, function(event) {
        try {
            const patch = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
            if (!patch || typeof patch !== 'object') return;
            if (typeof patch.paused === 'boolean') {
                defenseActive = !patch.paused;
                if (patch.paused) restoreExtHiddenElements();
            }
            if (patch.clearExtHidden) {
                restoreExtHiddenElements();
            }
            if (typeof patch.topBaseDomain === 'string') {
                topBaseDomain = patch.topBaseDomain;
                rebuildAllowedDomains();
            }
            if (typeof patch.isCrossOriginSubframe === 'boolean') {
                isCrossOriginSubframe = patch.isCrossOriginSubframe;
            }
            if (typeof patch.enableAdGuardNet === 'boolean') {
                enableAdGuardNet = patch.enableAdGuardNet;
                if (enableAdGuardNet && typeof ensureAdGuardNetHooksPatched === 'function') {
                    ensureAdGuardNetHooksPatched();
                }
            }
            if (Array.isArray(patch.adBlockedDomains)) {
                adBlockedSet = new Set(patch.adBlockedDomains);
            }
            if (Array.isArray(patch.adAllowedDomains)) {
                adAllowedSet = new Set(patch.adAllowedDomains);
            }
            if (Array.isArray(patch.adImageBlockedDomains)) {
                adImageBlockedSet = new Set(patch.adImageBlockedDomains);
            }
            if (Array.isArray(patch.adPopupBlockedDomains)) {
                adPopupBlockedSet = new Set(patch.adPopupBlockedDomains);
            }
            if (patch.hostPathBlocks && typeof patch.hostPathBlocks === 'object') {
                hostPathBlocks = patch.hostPathBlocks;
            }
            if (patch.imageHostPathBlocks && typeof patch.imageHostPathBlocks === 'object') {
                imageHostPathBlocks = patch.imageHostPathBlocks;
            }
            if (patch.popupHostPathBlocks && typeof patch.popupHostPathBlocks === 'object') {
                popupHostPathBlocks = patch.popupHostPathBlocks;
            }
            if (
                Array.isArray(patch.domainNetBlocks) ||
                Array.isArray(patch.domainNetAllows) ||
                Array.isArray(patch.domainImageBlocks) ||
                Array.isArray(patch.domainPopupBlocks)
            ) {
                loadDomainNetRules(
                    patch.domainNetBlocks,
                    patch.domainNetAllows,
                    patch.domainImageBlocks,
                    patch.domainPopupBlocks
                );
            }
            if (Array.isArray(patch.scriptlets)) {
                executeScriptletList(patch.scriptlets);
            }
            if (Array.isArray(patch.extCssRules)) {
                extCssRules = patch.extCssRules;
                scheduleExtCssSweep();
            }
            if (patch.sweepNow && typeof sweepStaticAdNodes === 'function') {
                sweepStaticAdNodes(false);
            }
        } catch (e) {}
    });
}

if (eventBypassName) {
    win.addEventListener(eventBypassName, function(event) {
        const parsed = parseInt(event && event.detail, 10);
        if (!isNaN(parsed) && parsed > tempBypassUntil) {
            tempBypassUntil = parsed;
            console.log(`[终极防御系统] 已启用临时跨站放行，持续至 ${new Date(tempBypassUntil).toLocaleTimeString()}`);
        }
    });
}
