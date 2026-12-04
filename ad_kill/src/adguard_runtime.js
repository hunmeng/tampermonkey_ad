// AdGuard 订阅管理、外部拦截器实时探测、远端拉取、按主机提取子集与 CSS 注入
function isAdGuardScriptletsEnabled() {
    return GM_getValue(KEY_ADGUARD_SCRIPTLETS_ENABLED, true) !== false;
}

// 探测外部 AdGuard 广告拦截器（浏览器扩展 / 桌面客户端 / uBO 等）是否对当前网站处于开启状态
// 探测期间会同步临时停用本脚本自身的 <style> 节点，避免自检误判
function probeExternalAdBlockerSync() {
    // 信号 1：AdGuard 桌面客户端注入特征（若当前站被 AdGuard 放行，这些注入均不存在）
    try {
        const pageWin = (typeof unsafeWindow !== 'undefined' && unsafeWindow) ? unsafeWindow : window;
        if (typeof pageWin.AG_onLoad === 'function' || typeof pageWin.AG_removeElementById === 'function') {
            return { detected: true, reason: 'adguard_desktop_api' };
        }
        if (document.querySelector && document.querySelector('script[src*="local.adguard.org"], link[href*="local.adguard.org"]')) {
            return { detected: true, reason: 'adguard_desktop_tag' };
        }
    } catch (e) {}

    // 信号 2：高特异性真实 AdGuard 规则诱饵探测（覆盖 AdGuard 基础 2/2_optimized、EasyList 与中文 224 规则）
    // 仅使用站点自身 CSS 几乎不可能主动隐藏的高特异性特征，杜绝关掉外部 AdGuard 后被站点样式误判为“已开启”
    const mountParent = document.body || document.documentElement;
    if (!mountParent || typeof document.createElement !== 'function') {
        return { detected: false, reason: 'no_dom' };
    }

    const hadStyleDisabled = appliedAdGuardStyleEl ? Boolean(appliedAdGuardStyleEl.disabled) : false;
    const hadSheetDisabled = (appliedAdGuardStyleEl && appliedAdGuardStyleEl.sheet) ? Boolean(appliedAdGuardStyleEl.sheet.disabled) : false;
    let toggledOwnStyle = false;
    try {
        if (appliedAdGuardStyleEl) {
            if ('disabled' in appliedAdGuardStyleEl) {
                appliedAdGuardStyleEl.disabled = true;
                toggledOwnStyle = true;
            }
            if (appliedAdGuardStyleEl.sheet && 'disabled' in appliedAdGuardStyleEl.sheet) {
                appliedAdGuardStyleEl.sheet.disabled = true;
                toggledOwnStyle = true;
            }
        }
    } catch (e) {}

    const created = [];
    let hiddenHit = false;

    try {
        const winRef = (typeof unsafeWindow !== 'undefined' && unsafeWindow && typeof unsafeWindow.getComputedStyle === 'function')
            ? unsafeWindow
            : window;
        const parentStyle = winRef.getComputedStyle ? winRef.getComputedStyle(mountParent) : null;
        const parentVisHidden = Boolean(parentStyle && parentStyle.visibility === 'hidden');

        const baseStyle = 'position:fixed!important;left:-9999px!important;top:-9999px!important;width:2px;height:2px;pointer-events:none!important;';

        const makeBait = (tag, id, cls, attrs) => {
            const el = document.createElement(tag);
            if (id) el.id = id;
            if (cls) el.className = cls;
            if (attrs && typeof el.setAttribute === 'function') {
                const keys = Object.keys(attrs);
                for (let k = 0; k < keys.length; k++) {
                    el.setAttribute(keys[k], attrs[keys[k]]);
                }
            }
            el.setAttribute('style', baseStyle);
            el.textContent = '\u00a0';
            mountParent.appendChild(el);
            created.push(el);
            return el;
        };

        // 诱饵 1（英文 Base 2 / 2_optimized / EasyList）：匹配 ins.adsbygoogle[data-ad-slot] / .adsbygoogle-noablate / .adSlotCnt / .banner-advert
        makeBait('ins', '__ad_kill_bait_en__', 'adsbygoogle adsbygoogle-noablate adSlotCnt banner-advert', {
            'data-ad-slot': '1234567890',
            'data-ad-client': 'ca-pub-1234567890'
        });
        // 诱饵 2（英文 Base / EasyList / uBO 高特异性属性规则）：匹配 a[href^="https://ad.doubleclick.net/"]
        makeBait('a', '__ad_kill_bait_dbl__', '', {
            href: 'https://ad.doubleclick.net/ddm/ad/probe'
        });
        // 诱饵 3（中文 224 规则）：匹配 .Zi_ad_a_H / ._v_ad_container / .ad_content_mask / .ad_couplebanner
        makeBait('div', '__ad_kill_bait_cn__', 'Zi_ad_a_H _v_ad_container ad_content_mask ad_couplebanner', null);
        // 诱饵 4（中文 224 ID 规则）：若页面未占用 #crazy_ad_float，则探测 ###crazy_ad_float
        const hasExistingId = typeof document.getElementById === 'function' && document.getElementById('crazy_ad_float');
        if (!hasExistingId) {
            makeBait('div', 'crazy_ad_float', '', null);
        }

        for (let i = 0; i < created.length; i++) {
            const el = created[i];
            if (el.isConnected === false) {
                hiddenHit = true;
                break;
            }
            const style = winRef.getComputedStyle ? winRef.getComputedStyle(el) : null;
            if (
                style && (
                    style.display === 'none' ||
                    (!parentVisHidden && style.visibility === 'hidden') ||
                    parseFloat(style.opacity) === 0 ||
                    (style.width === '0px' && style.height === '0px')
                )
            ) {
                hiddenHit = true;
                break;
            }
        }
    } catch (e) {
    } finally {
        for (let i = 0; i < created.length; i++) {
            try { created[i].remove(); } catch (e) {}
        }
        if (toggledOwnStyle && appliedAdGuardStyleEl) {
            try {
                if ('disabled' in appliedAdGuardStyleEl) appliedAdGuardStyleEl.disabled = hadStyleDisabled;
                if (appliedAdGuardStyleEl.sheet && 'disabled' in appliedAdGuardStyleEl.sheet) {
                    appliedAdGuardStyleEl.sheet.disabled = hadSheetDisabled;
                }
            } catch (e) {}
        }
    }

    if (hiddenHit) {
        return { detected: true, reason: 'cosmetic_bait' };
    }
    return { detected: false, reason: 'none' };
}

function detectExternalAdBlocker(callback) {
    const runProbe = () => {
        // 留出短暂缓冲，确保外部 AdGuard 扩展已完成当前页的 CSS 规则注入
        setTimeout(() => {
            callback(probeExternalAdBlockerSync());
        }, 120);
    };

    if (document.readyState === 'interactive' || document.readyState === 'complete') {
        runProbe();
    } else {
        document.addEventListener('DOMContentLoaded', runProbe, { once: true });
    }
}

function getAdGuardSourceConfig() {
    const defaultIds = BUILTIN_FILTERS.filter(f => f.defaultEnabled).map(f => f.id);
    const saved = GM_getValue(KEY_ADGUARD_SOURCES, null);
    if (!saved || typeof saved !== 'object') {
        return { enabledIds: defaultIds, customUrls: [], knownDefaultIds: defaultIds };
    }
    const validIds = new Set(BUILTIN_FILTERS.map(f => f.id));
    let enabledIds = Array.isArray(saved.enabledIds)
        ? saved.enabledIds.filter(id => validIds.has(id))
        : defaultIds.slice();
    // 升级迁移：自动合入新版本新增的默认内置订阅源，而不覆盖用户已明确取消勾选的旧订阅源
    const knownDefaults = Array.isArray(saved.knownDefaultIds) ? new Set(saved.knownDefaultIds) : null;
    if (knownDefaults) {
        for (let i = 0; i < defaultIds.length; i++) {
            if (!knownDefaults.has(defaultIds[i]) && !enabledIds.includes(defaultIds[i])) {
                enabledIds.push(defaultIds[i]);
            }
        }
    } else if (!enabledIds.includes('adguard_annoyances') && enabledIds.length > 0) {
        enabledIds.push('adguard_annoyances');
    }
    const customUrls = Array.isArray(saved.customUrls)
        ? saved.customUrls.filter(u => typeof u === 'string' && /^https?:\/\//i.test(u))
        : [];
    return { enabledIds, customUrls, knownDefaultIds: defaultIds };
}

function saveAdGuardSourceConfig(cfg) {
    const defaultIds = BUILTIN_FILTERS.filter(f => f.defaultEnabled).map(f => f.id);
    GM_setValue(KEY_ADGUARD_SOURCES, {
        enabledIds: Array.isArray(cfg.enabledIds) ? cfg.enabledIds : defaultIds,
        customUrls: Array.isArray(cfg.customUrls) ? cfg.customUrls : [],
        knownDefaultIds: defaultIds
    });
}

function getActiveFilterUrls() {
    const cfg = getAdGuardSourceConfig();
    const urls = [];
    for (let i = 0; i < BUILTIN_FILTERS.length; i++) {
        const item = BUILTIN_FILTERS[i];
        if (cfg.enabledIds.includes(item.id)) {
            urls.push({ name: item.name, url: item.url });
        }
    }
    for (let i = 0; i < cfg.customUrls.length; i++) {
        urls.push({ name: `自定义规则 #${i + 1}`, url: cfg.customUrls[i] });
    }
    return urls;
}

function getAdGuardCache() {
    const cache = GM_getValue(KEY_ADGUARD_CACHE, null);
    if (!cache || typeof cache !== 'object') return null;
    return cache;
}

function fetchTextViaGM(url) {
    return new Promise((resolve, reject) => {
        if (typeof GM_xmlhttpRequest !== 'function') {
            reject(new Error('GM_xmlhttpRequest 不可用'));
            return;
        }
        GM_xmlhttpRequest({
            method: 'GET',
            url,
            timeout: 25000,
            onload(resp) {
                if (resp.status >= 200 && resp.status < 300 && typeof resp.responseText === 'string') {
                    resolve(resp.responseText);
                } else {
                    reject(new Error(`HTTP ${resp.status} (${url})`));
                }
            },
            onerror() {
                reject(new Error(`网络请求失败 (${url})`));
            },
            ontimeout() {
                reject(new Error(`请求超时 (${url})`));
            }
        });
    });
}

function updateAdGuardFilters(force) {
    const sources = getActiveFilterUrls();
    if (sources.length === 0) {
        return Promise.resolve({ ok: false, error: '未启用任何规则订阅源' });
    }
    if (!force) {
        const lastAttempt = GM_getValue(KEY_ADGUARD_LAST_ATTEMPT, 0);
        if (Date.now() - lastAttempt < ADGUARD_FETCH_COOLDOWN_MS) {
            return Promise.resolve({ ok: false, skipped: true });
        }
    }
    GM_setValue(KEY_ADGUARD_LAST_ATTEMPT, Date.now());

    const tasks = sources.map(s =>
        fetchTextViaGM(s.url)
            .then(text => ({ ok: true, name: s.name, text }))
            .catch(err => ({ ok: false, name: s.name, error: err.message }))
    );

    return Promise.all(tasks).then((results) => {
        const successTexts = results.filter(r => r.ok).map(r => r.text);
        const failedNames = results.filter(r => !r.ok).map(r => `${r.name}: ${r.error}`);
        if (successTexts.length === 0) {
            return { ok: false, error: failedNames.join('; ') || '所有订阅源拉取失败' };
        }
        const compiled = parseAdGuardFilterTexts(successTexts);
        GM_setValue(KEY_ADGUARD_CACHE, compiled);
        if (typeof GM_deleteValue === 'function') {
            for (let i = 0; i < LEGACY_CACHE_KEYS.length; i++) {
                try { GM_deleteValue(LEGACY_CACHE_KEYS[i]); } catch (e) {}
            }
        }
        console.log(
            `[终极防御系统] AdGuard v0.5 规则更新完成：CSS ${compiled.stats.domainCssCount}+${compiled.stats.globalCssCount}，` +
            `Scriptlet ${compiled.stats.scriptletCount}，扩展CSS ${compiled.stats.extCssCount}，` +
            `拦截域名 ${compiled.stats.blockedDomainCount}(图片+${compiled.stats.imageDomainCount || 0}/弹窗+${compiled.stats.popupDomainCount || 0})，` +
            `路径/定向规则 ${compiled.stats.hostPathCount}+${compiled.stats.domainNetCount}`
        );
        return { ok: true, cache: compiled, failedNames };
    });
}

// 按当前窗口主机名（含通配顶级域）O(1) 提取当前页面所需的 AdGuard 运行时配置子集
function extractHostRuleBundle(cache, hostname) {
    if (!cache || !hostname || hostname === 'local_environment') {
        return {
            cssText: '',
            scriptlets: [],
            extCssRules: [],
            domainNetBlocks: [],
            domainNetAllows: [],
            domainImageBlocks: [],
            domainPopupBlocks: [],
            blockedDomains: [],
            allowedDomains: [],
            imageBlockedDomains: [],
            popupBlockedDomains: [],
            hostPathBlocks: {},
            imageHostPathBlocks: {},
            popupHostPathBlocks: {}
        };
    }

    const keys = getHostnameMatchKeys(hostname);

    // 1. CSS 元素隐藏 & 样式注入
    const unhideSet = new Set();
    const domainUnhide = cache.domainUnhide || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainUnhide[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) unhideSet.add(list[j]);
        }
    }

    const hideSelectors = new Set();
    const domainHide = cache.domainHide || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainHide[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) {
                if (!unhideSet.has(list[j])) hideSelectors.add(list[j]);
            }
        }
    }
    const globalHide = cache.globalHide || [];
    for (let i = 0; i < globalHide.length; i++) {
        if (!unhideSet.has(globalHide[i])) hideSelectors.add(globalHide[i]);
    }

    const injectRules = [];
    const domainInjectCss = cache.domainInjectCss || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainInjectCss[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) injectRules.push(list[j]);
        }
    }

    const supportsSelectorCheck = (
        typeof CSS !== 'undefined' &&
        typeof CSS.supports === 'function' &&
        CSS.supports('selector(div)')
    );
    const validSelectors = [];
    hideSelectors.forEach((sel) => {
        // 仅对含伪类/转义的选择器调用 CSS.supports 校验，普通类/ID/属性选择器直接放行（提速 20x）
        if (supportsSelectorCheck && (sel.includes(':') || sel.includes('\\'))) {
            try {
                if (!CSS.supports(`selector(${sel})`)) return;
            } catch (e) {
                return;
            }
        }
        validSelectors.push(sel);
    });

    const cssChunks = [];
    const chunkSize = supportsSelectorCheck ? 80 : 1;
    for (let i = 0; i < validSelectors.length; i += chunkSize) {
        cssChunks.push(`${validSelectors.slice(i, i + chunkSize).join(',\n')} { display: none !important; }`);
    }
    for (let i = 0; i < injectRules.length; i++) {
        cssChunks.push(injectRules[i]);
    }

    // 2. 当前站点命中的 Scriptlets（仅在开启 Scriptlets 且扣除 #@%# 豁免时返回）
    const scExcSet = new Set();
    let allScExempt = !isAdGuardScriptletsEnabled();
    const domainScriptletExc = cache.domainScriptletExc || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainScriptletExc[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) {
                if (Array.isArray(list[j]) && list[j][0] === '*') allScExempt = true;
                scExcSet.add(JSON.stringify(list[j]));
            }
        }
    }
    const scriptlets = [];
    if (!allScExempt) {
        const scSeen = new Set();
        const domainScriptlets = cache.domainScriptlets || {};
        for (let i = 0; i < keys.length; i++) {
            const list = domainScriptlets[keys[i]];
            if (Array.isArray(list)) {
                for (let j = 0; j < list.length; j++) {
                    const sig = JSON.stringify(list[j]);
                    if (!scExcSet.has(sig) && !scSeen.has(sig)) {
                        scSeen.add(sig);
                        scriptlets.push(list[j]);
                    }
                }
            }
        }
    }

    // 3. 当前站点命中的 #?# 扩展 CSS 规则（扣除 #@?# 豁免）
    const extExcSet = new Set();
    const domainExtCssExc = cache.domainExtCssExc || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainExtCssExc[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) extExcSet.add(JSON.stringify(list[j]));
        }
    }
    const extCssRules = [];
    const extSeen = new Set();
    const domainExtCss = cache.domainExtCss || {};
    for (let i = 0; i < keys.length; i++) {
        const list = domainExtCss[keys[i]];
        if (Array.isArray(list)) {
            for (let j = 0; j < list.length; j++) {
                const sig = JSON.stringify(list[j]);
                if (!extExcSet.has(sig) && !extSeen.has(sig)) {
                    extSeen.add(sig);
                    extCssRules.push(list[j]);
                }
            }
        }
    }

    // 4. 当前站点命中的 $domain= 定向网络规则（通用 + 图片专用 + 弹窗专用）
    const netBlockSet = new Set();
    const netAllowSet = new Set();
    const imgBlockSet = new Set();
    const popBlockSet = new Set();
    const domainNetBlocks = cache.domainNetBlocks || {};
    const domainNetAllows = cache.domainNetAllows || {};
    const domainImageBlocks = cache.domainImageBlocks || {};
    const domainPopupBlocks = cache.domainPopupBlocks || {};
    for (let i = 0; i < keys.length; i++) {
        const bl = domainNetBlocks[keys[i]];
        if (Array.isArray(bl)) for (let j = 0; j < bl.length; j++) netBlockSet.add(bl[j]);
        const al = domainNetAllows[keys[i]];
        if (Array.isArray(al)) for (let j = 0; j < al.length; j++) netAllowSet.add(al[j]);
        const il = domainImageBlocks[keys[i]];
        if (Array.isArray(il)) for (let j = 0; j < il.length; j++) imgBlockSet.add(il[j]);
        const pl = domainPopupBlocks[keys[i]];
        if (Array.isArray(pl)) for (let j = 0; j < pl.length; j++) popBlockSet.add(pl[j]);
    }

    return {
        cssText: cssChunks.join('\n'),
        scriptlets,
        extCssRules,
        domainNetBlocks: Array.from(netBlockSet),
        domainNetAllows: Array.from(netAllowSet),
        domainImageBlocks: Array.from(imgBlockSet),
        domainPopupBlocks: Array.from(popBlockSet),
        blockedDomains: Array.isArray(cache.blockedDomains) ? cache.blockedDomains : [],
        allowedDomains: Array.isArray(cache.allowedDomains) ? cache.allowedDomains : [],
        imageBlockedDomains: Array.isArray(cache.imageBlockedDomains) ? cache.imageBlockedDomains : [],
        popupBlockedDomains: Array.isArray(cache.popupBlockedDomains) ? cache.popupBlockedDomains : [],
        hostPathBlocks: (cache.hostPathBlocks && typeof cache.hostPathBlocks === 'object') ? cache.hostPathBlocks : {},
        imageHostPathBlocks: (cache.imageHostPathBlocks && typeof cache.imageHostPathBlocks === 'object') ? cache.imageHostPathBlocks : {},
        popupHostPathBlocks: (cache.popupHostPathBlocks && typeof cache.popupHostPathBlocks === 'object') ? cache.popupHostPathBlocks : {}
    };
}

let appliedAdGuardStyleEl = null;
function clearAdGuardStyle() {
    if (appliedAdGuardStyleEl && typeof appliedAdGuardStyleEl.remove === 'function') {
        try { appliedAdGuardStyleEl.remove(); } catch (e) {}
    }
    appliedAdGuardStyleEl = null;
}

function applyAdGuardCssText(cssText) {
    if (!cssText) return;
    clearAdGuardStyle();
    if (typeof GM_addStyle === 'function') {
        try {
            appliedAdGuardStyleEl = GM_addStyle(cssText);
            return;
        } catch (e) {}
    }
    const injectStyle = () => {
        const root = document.head || document.documentElement;
        if (!root) {
            requestAnimationFrame(injectStyle);
            return;
        }
        const styleEl = document.createElement('style');
        styleEl.setAttribute('data-ad-kill-adguard', '1');
        styleEl.textContent = cssText;
        root.appendChild(styleEl);
        appliedAdGuardStyleEl = styleEl;
    };
    injectStyle();
}
