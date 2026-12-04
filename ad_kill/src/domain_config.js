// 域名解析（支持通配顶级域 key，如 javbus.*）与基础配置存储
function getBaseDomain(hostname) {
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

// 生成当前主机名可命中的所有规则键（精确域名后缀 + 通配顶级域 example.* / sub.example.*）
function getHostnameMatchKeys(hostname) {
    if (!hostname || hostname === 'local_environment') return [];
    const normalized = hostname.toLowerCase().replace(/\.$/, '');
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':')) {
        return [normalized];
    }
    const parts = normalized.split('.');
    if (parts.length < 2) return [normalized];

    const keys = new Set();
    const tld = parts[parts.length - 1];
    const secondLevel = parts[parts.length - 2];
    const hasDoubleTld = parts.length >= 3 && tld.length === 2 &&
        ['com', 'net', 'org', 'edu', 'gov', 'co', 'ac'].includes(secondLevel);
    const tldPartsCount = hasDoubleTld ? 2 : 1;

    // 1. 精确后缀（如 v1.site.com -> v1.site.com, site.com）
    const maxExactStart = parts.length - (tldPartsCount + 1);
    for (let i = 0; i <= Math.max(0, maxExactStart); i++) {
        keys.add(parts.slice(i).join('.'));
    }

    // 2. 通配顶级域后缀（如 v1.site.tv -> v1.site.*, site.*；v1.site.com.cn -> v1.site.*, site.*）
    const stemParts = parts.slice(0, parts.length - tldPartsCount);
    for (let i = 0; i < stemParts.length; i++) {
        keys.add(`${stemParts.slice(i).join('.')}.*`);
    }

    return Array.from(keys);
}

function getEnabledKey(domain) {
    return `defense_enabled_${domain}`;
}

function getFollowSubframesKey(domain) {
    return `defense_follow_subframes_${domain}`;
}

function getExemptFramesKey(domain) {
    return `defense_iframe_exempt_${domain}`;
}

function getSiteAdGuardModeKey(domain) {
    return `defense_adguard_mode_${domain}`;
}

function getExternalAdGuardHintKey(domain) {
    return `adguard_ext_hint_${domain}`;
}

// 缓存上次探测到的外部 AdGuard 在该主站的开关状态（'on' | 'off' | ''），用于下次加载 0ms 极速启动，仍会每次实时复验自愈
function getExternalAdGuardHint(domain) {
    const val = GM_getValue(getExternalAdGuardHintKey(domain), '');
    if (val === 'on' || val === 'off') return val;
    return '';
}

function setExternalAdGuardHint(domain, state) {
    if (state === 'on' || state === 'off') {
        GM_setValue(getExternalAdGuardHintKey(domain), state);
    }
}

// 按主域名独立记录内置 AdGuard 效果模式：'auto'（默认自动跟随外部 AdGuard 反相开关）| 'off'（仅本站手动关闭）| 'on'（仅本站强制开启）
function getSiteAdGuardMode(domain) {
    const val = GM_getValue(getSiteAdGuardModeKey(domain), 'auto');
    if (val === 'off' || val === 'on') return val;
    return 'auto';
}

function setSiteAdGuardMode(domain, mode) {
    const normalized = (mode === 'off' || mode === 'on') ? mode : 'auto';
    GM_setValue(getSiteAdGuardModeKey(domain), normalized);
}

function isSiteEnabled(domain) {
    return Boolean(GM_getValue(getEnabledKey(domain), false));
}

function isFollowSubframesEnabled(domain) {
    return GM_getValue(getFollowSubframesKey(domain), true) !== false;
}

function getExemptFrames(topDomain) {
    const list = GM_getValue(getExemptFramesKey(topDomain), []);
    if (!Array.isArray(list)) return [];
    return Array.from(new Set(list.filter(item => typeof item === 'string' && item).map(getBaseDomain)));
}

function isFrameExempt(topDomain, frameDomain) {
    return getExemptFrames(topDomain).includes(frameDomain);
}

function toggleFrameExempt(topDomain, frameDomain) {
    const normalized = getBaseDomain(frameDomain);
    const list = getExemptFrames(topDomain);
    const idx = list.indexOf(normalized);
    let added = false;
    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.push(normalized);
        added = true;
    }
    GM_setValue(getExemptFramesKey(topDomain), list);
    return added;
}
