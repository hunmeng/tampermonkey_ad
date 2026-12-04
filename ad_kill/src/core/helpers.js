// 核心运行环境初始化、域名/路径匹配与基础状态
const win = targetWin || window;
const doc = win.document;
if (!win || !doc) return;

if (win.__AD_KILL_CORE_ACTIVE__) return;
try {
    Object.defineProperty(win, '__AD_KILL_CORE_ACTIVE__', {
        value: true,
        configurable: false,
        enumerable: false,
        writable: false
    });
} catch (e) {
    win.__AD_KILL_CORE_ACTIVE__ = true;
}

// 提前保留原生定时器引用，防止页面或 Scriptlet 包装 setTimeout 后误伤 ad_kill 自身调度
const nativeSetTimeout = win.setTimeout.bind(win);
const nativeSetInterval = win.setInterval.bind(win);

let defenseActive = true;
let topBaseDomain = (config && config.topBaseDomain) || '';
let isCrossOriginSubframe = Boolean(config && config.isCrossOriginSubframe);
let enableAdGuardNet = Boolean(config && config.enableAdGuardNet);
const eventBlockName = config && config.eventBlockName;
const eventBypassName = config && config.eventBypassName;
const eventUpdateConfigName = config && config.eventUpdateConfigName;

let adBlockedSet = new Set(Array.isArray(config && config.adBlockedDomains) ? config.adBlockedDomains : []);
let adAllowedSet = new Set(Array.isArray(config && config.adAllowedDomains) ? config.adAllowedDomains : []);
let hostPathBlocks = (config && config.hostPathBlocks && typeof config.hostPathBlocks === 'object') ? config.hostPathBlocks : {};
let domainNetBlockDomains = new Set();
let domainNetAllowDomains = new Set();
let domainNetBlockPatterns = [];
let domainNetAllowPatterns = [];
let extCssRules = Array.isArray(config && config.extCssRules) ? config.extCssRules : [];

function loadDomainNetRules(blocks, allows) {
    domainNetBlockDomains = new Set();
    domainNetAllowDomains = new Set();
    domainNetBlockPatterns = [];
    domainNetAllowPatterns = [];
    if (Array.isArray(blocks)) {
        for (let i = 0; i < blocks.length; i++) {
            const tok = blocks[i];
            if (typeof tok !== 'string') continue;
            if (tok.startsWith('d:')) domainNetBlockDomains.add(tok.slice(2));
            else if (tok.startsWith('p:')) domainNetBlockPatterns.push(tok.slice(2));
        }
    }
    if (Array.isArray(allows)) {
        for (let i = 0; i < allows.length; i++) {
            const tok = allows[i];
            if (typeof tok !== 'string') continue;
            if (tok.startsWith('d:')) domainNetAllowDomains.add(tok.slice(2));
            else if (tok.startsWith('p:')) domainNetAllowPatterns.push(tok.slice(2));
        }
    }
}
loadDomainNetRules(config && config.domainNetBlocks, config && config.domainNetAllows);

let tempBypassUntil = 0;
function isBypassedOrInactive() {
    return !defenseActive || (tempBypassUntil > 0 && Date.now() < tempBypassUntil);
}

function reportBlock(reason, detailUrl) {
    if (!eventBlockName) return;
    try {
        const payload = JSON.stringify({
            reason: String(reason || 'unknown'),
            url: String(detailUrl || '')
        });
        win.dispatchEvent(new win.CustomEvent(eventBlockName, { detail: payload }));
    } catch (e) {}
}

console.log("[终极防御系统] 核心引擎 v0.4 已在 document-start 阶段原生注入");

function compileMatcher(patternStr) {
    if (!patternStr) return null;
    let negated = false;
    let raw = String(patternStr);
    if (raw.startsWith('!')) {
        negated = true;
        raw = raw.slice(1);
    }
    let fn = null;
    if (raw.length >= 2 && raw.startsWith('/')) {
        const lastSlash = raw.lastIndexOf('/');
        if (lastSlash > 0) {
            const body = raw.slice(1, lastSlash);
            const flags = raw.slice(lastSlash + 1);
            try {
                const re = new RegExp(body, flags);
                fn = (s) => re.test(s);
            } catch (e) {}
        }
    }
    if (!fn) {
        fn = (s) => s.includes(raw);
    }
    return (text) => {
        const hit = fn(String(text || ''));
        return negated ? !hit : hit;
    };
}

// 无 ReDoS 风险的通配符 * 子串顺序匹配
function matchWildcardPattern(haystackLower, patternLower) {
    if (!patternLower) return false;
    if (!patternLower.includes('*')) {
        return haystackLower.includes(patternLower);
    }
    const segs = patternLower.split('*');
    let idx = 0;
    for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg) continue;
        const found = haystackLower.indexOf(seg, idx);
        if (found < 0) return false;
        idx = found + seg.length;
    }
    return true;
}

function getDomain(hostname) {
    if (!hostname) return "local_environment";
    const normalized = hostname.toLowerCase().replace(/\.$/, '');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':')) {
        return normalized;
    }
    const parts = normalized.split('.');
    if (parts.length <= 2) return normalized;
    const tld = parts[parts.length - 1];
    const secondLevel = parts[parts.length - 2];
    if (tld.length === 2 && ['com', 'net', 'org', 'edu', 'gov', 'co', 'ac'].includes(secondLevel)) {
        return parts.slice(-3).join('.');
    }
    return parts.slice(-2).join('.');
}

const currentBaseDomain = getDomain(win.location.hostname || "local_environment");
let allowedDomains = new Set([currentBaseDomain]);
function rebuildAllowedDomains() {
    allowedDomains = new Set([currentBaseDomain]);
    if (topBaseDomain) {
        allowedDomains.add(topBaseDomain);
    }
}
rebuildAllowedDomains();

const extHiddenElements = [];

const ADGUARD_INTERNAL_HOSTS = new Set(['local.adguard.org', 'injections.adguard.org']);

function isCrossDomain(urlStr) {
    if (!urlStr) return false;
    try {
        const targetUrl = new win.URL(urlStr, win.location.href);
        if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
        const host = targetUrl.hostname.toLowerCase().replace(/\.$/, '');
        if (ADGUARD_INTERNAL_HOSTS.has(host)) return false;
        return !allowedDomains.has(getDomain(host));
    } catch (e) {
        return false;
    }
}

// 综合判断 URL 是否命中 AdGuard 网络规则（全局域名 + 主域路径 + 当前站 $domain= 定向规则）
function isAdBlockedUrl(urlStr) {
    if (!urlStr) return false;
    if (
        adBlockedSet.size === 0 &&
        domainNetBlockDomains.size === 0 &&
        domainNetBlockPatterns.length === 0 &&
        Object.keys(hostPathBlocks).length === 0
    ) {
        return false;
    }
    try {
        const targetUrl = new win.URL(urlStr, win.location.href);
        if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
        const host = targetUrl.hostname.toLowerCase().replace(/\.$/, '');
        if (!host) return false;

        const hostAndPath = `${host}${targetUrl.pathname}${targetUrl.search}`.toLowerCase();
        const pathAndSearch = `${targetUrl.pathname}${targetUrl.search}`.toLowerCase();

        // 1. 当前站定向白名单与全局域名白名单
        for (let i = 0; i < domainNetAllowPatterns.length; i++) {
            if (matchWildcardPattern(hostAndPath, domainNetAllowPatterns[i])) return false;
        }

        const parts = host.split('.');
        const suffixes = [];
        if (parts.length >= 2) {
            for (let i = 0; i <= parts.length - 2; i++) {
                suffixes.push(parts.slice(i).join('.'));
            }
        }
        for (let i = 0; i < suffixes.length; i++) {
            if (domainNetAllowDomains.has(suffixes[i]) || adAllowedSet.has(suffixes[i])) {
                return false;
            }
        }

        // 2. 当前站定向路径规则（允许拦截同站广告路径，如 /ads/popunder.js$domain=site.com）
        for (let i = 0; i < domainNetBlockPatterns.length; i++) {
            const pat = domainNetBlockPatterns[i];
            const hay = pat.startsWith('/') ? pathAndSearch : hostAndPath;
            if (matchWildcardPattern(hay, pat)) return true;
        }

        // 3. 全局主域+路径规则（如 ||cdn.good.com/ads/banner.js）
        const targetBase = getDomain(host);
        const hpList = hostPathBlocks[targetBase];
        if (Array.isArray(hpList)) {
            for (let i = 0; i < hpList.length; i++) {
                if (matchWildcardPattern(hostAndPath, hpList[i])) return true;
            }
        }

        // 4. 域名级黑名单（永不整域拦截主站与当前框架自身域名）
        if (allowedDomains.has(targetBase)) return false;

        for (let i = 0; i < suffixes.length; i++) {
            if (domainNetBlockDomains.has(suffixes[i]) || adBlockedSet.has(suffixes[i])) {
                return true;
            }
        }
        return false;
    } catch (e) {
        return false;
    }
}
