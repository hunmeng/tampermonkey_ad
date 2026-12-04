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
let adImageBlockedSet = new Set(Array.isArray(config && config.adImageBlockedDomains) ? config.adImageBlockedDomains : []);
let adPopupBlockedSet = new Set(Array.isArray(config && config.adPopupBlockedDomains) ? config.adPopupBlockedDomains : []);
let hostPathBlocks = (config && config.hostPathBlocks && typeof config.hostPathBlocks === 'object') ? config.hostPathBlocks : {};
let imageHostPathBlocks = (config && config.imageHostPathBlocks && typeof config.imageHostPathBlocks === 'object') ? config.imageHostPathBlocks : {};
let popupHostPathBlocks = (config && config.popupHostPathBlocks && typeof config.popupHostPathBlocks === 'object') ? config.popupHostPathBlocks : {};
let extCssRules = Array.isArray(config && config.extCssRules) ? config.extCssRules : [];

function createEmptyScopedBucket() {
    return { anyDomains: new Set(), thirdDomains: new Set(), patterns: [] };
}

let domainNetBlockBucket = createEmptyScopedBucket();
let domainNetAllowBucket = createEmptyScopedBucket();
let domainImageBlockBucket = createEmptyScopedBucket();
let domainPopupBlockBucket = createEmptyScopedBucket();

function parseScopedBucket(tokens) {
    const bucket = createEmptyScopedBucket();
    if (!Array.isArray(tokens)) return bucket;
    for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (typeof tok !== 'string') continue;
        const colon = tok.indexOf(':');
        if (colon <= 0) continue;
        const prefix = tok.slice(0, colon);
        const val = tok.slice(colon + 1);
        if (!val) continue;
        const type = prefix[0];
        const party = prefix[1] === '3' ? '3p' : (prefix[1] === '1' ? '1p' : 'any');
        if (type === 'd') {
            if (party === '3p') bucket.thirdDomains.add(val);
            else bucket.anyDomains.add(val);
        } else if (type === 'p' || type === 'e') {
            bucket.patterns.push({ kind: type, party, val });
        }
    }
    return bucket;
}

function loadDomainNetRules(blocks, allows, imageBlocks, popupBlocks) {
    if (blocks !== undefined) domainNetBlockBucket = parseScopedBucket(blocks);
    if (allows !== undefined) domainNetAllowBucket = parseScopedBucket(allows);
    if (imageBlocks !== undefined) domainImageBlockBucket = parseScopedBucket(imageBlocks);
    if (popupBlocks !== undefined) domainPopupBlockBucket = parseScopedBucket(popupBlocks);
}
loadDomainNetRules(
    (config && config.domainNetBlocks) || [],
    (config && config.domainNetAllows) || [],
    (config && config.domainImageBlocks) || [],
    (config && config.domainPopupBlocks) || []
);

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

console.log("[终极防御系统] 核心引擎 v0.5 已在 document-start 阶段原生注入");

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

function matchesScopedBucket(bucket, suffixes, hostAndPath, pathAndSearch, pathnameLower, isFirstParty, allowFirstPartyDomain) {
    if (!bucket) return false;
    const pats = bucket.patterns;
    for (let i = 0; i < pats.length; i++) {
        const p = pats[i];
        if (p.party === '3p' && isFirstParty) continue;
        if (p.party === '1p' && !isFirstParty) continue;
        if (p.kind === 'e') {
            if (pathnameLower.endsWith(p.val) || pathAndSearch.endsWith(p.val)) return true;
        } else {
            const hay = p.val.startsWith('/') ? pathAndSearch : hostAndPath;
            if (matchWildcardPattern(hay, p.val)) return true;
        }
    }
    if (bucket.anyDomains.size > 0 || bucket.thirdDomains.size > 0) {
        for (let i = 0; i < suffixes.length; i++) {
            const s = suffixes[i];
            if (!isFirstParty && bucket.thirdDomains.has(s)) return true;
            if ((allowFirstPartyDomain || !isFirstParty) && bucket.anyDomains.has(s)) return true;
        }
    }
    return false;
}

function matchesHostPathMap(map, targetBase, hostAndPath) {
    if (!map) return false;
    const list = map[targetBase];
    if (!Array.isArray(list)) return false;
    for (let i = 0; i < list.length; i++) {
        if (matchWildcardPattern(hostAndPath, list[i])) return true;
    }
    return false;
}

// 综合判断 URL 是否命中 AdGuard 网络规则（按资源类型分桶：'general' | 'image' | 'popup'）
// 仅在内置 AdGuard 生效时工作；$image / $popup 专用规则绝不误伤视频流 fetch / XHR / iframe
function isAdBlockedUrl(urlStr, resourceKind) {
    if (!urlStr || !enableAdGuardNet) return false;
    const kind = resourceKind || 'general';
    try {
        const targetUrl = new win.URL(urlStr, win.location.href);
        if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
        const host = targetUrl.hostname.toLowerCase().replace(/\.$/, '');
        if (!host || ADGUARD_INTERNAL_HOSTS.has(host)) return false;

        const pathnameLower = (targetUrl.pathname || '').toLowerCase();
        const pathAndSearch = `${pathnameLower}${(targetUrl.search || '').toLowerCase()}`;
        const hostAndPath = `${host}${pathAndSearch}`;
        const targetBase = getDomain(host);
        const isFirstParty = allowedDomains.has(targetBase);

        const suffixes = [];
        if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
            suffixes.push(host);
        } else {
            const parts = host.split('.');
            if (parts.length >= 2) {
                for (let i = 0; i <= parts.length - 2; i++) {
                    suffixes.push(parts.slice(i).join('.'));
                }
            }
        }

        // 1. 白名单优先（当前站定向 @@ 与全局 @@）
        if (matchesScopedBucket(domainNetAllowBucket, suffixes, hostAndPath, pathAndSearch, pathnameLower, isFirstParty, true)) {
            return false;
        }
        for (let i = 0; i < suffixes.length; i++) {
            if (adAllowedSet.has(suffixes[i])) return false;
        }

        // 2. 通用桶（对所有资源类型生效）
        if (matchesScopedBucket(domainNetBlockBucket, suffixes, hostAndPath, pathAndSearch, pathnameLower, isFirstParty, false)) {
            return true;
        }
        if (matchesHostPathMap(hostPathBlocks, targetBase, hostAndPath)) {
            return true;
        }
        if (!isFirstParty && adBlockedSet.size > 0) {
            for (let i = 0; i < suffixes.length; i++) {
                if (adBlockedSet.has(suffixes[i])) return true;
            }
        }

        // 3. 图片专用桶（$image 规则：仅拦截 <img> 与广告图链接，永不干扰视频流与播放器 XHR/fetch）
        if (kind === 'image') {
            if (matchesScopedBucket(domainImageBlockBucket, suffixes, hostAndPath, pathAndSearch, pathnameLower, isFirstParty, false)) {
                return true;
            }
            if (matchesHostPathMap(imageHostPathBlocks, targetBase, hostAndPath)) {
                return true;
            }
            if (!isFirstParty && adImageBlockedSet.size > 0) {
                for (let i = 0; i < suffixes.length; i++) {
                    if (adImageBlockedSet.has(suffixes[i])) return true;
                }
            }
        }

        // 4. 弹窗专用桶（$popup 规则：仅拦截 window.open / 点击重定向 / 广告横幅 <a>，永不干扰视频流）
        if (kind === 'popup') {
            if (matchesScopedBucket(domainPopupBlockBucket, suffixes, hostAndPath, pathAndSearch, pathnameLower, isFirstParty, false)) {
                return true;
            }
            if (matchesHostPathMap(popupHostPathBlocks, targetBase, hostAndPath)) {
                return true;
            }
            if (!isFirstParty && adPopupBlockedSet.size > 0) {
                for (let i = 0; i < suffixes.length; i++) {
                    if (adPopupBlockedSet.has(suffixes[i])) return true;
                }
            }
        }

        return false;
    } catch (e) {
        return false;
    }
}
