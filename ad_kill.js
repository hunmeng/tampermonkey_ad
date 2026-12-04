// ==UserScript==
// @name         终极弹窗广告拦截器 (底层冻结+透明层粉碎+AdGuard引擎)
// @namespace    http://tampermonkey.net/
// @version      0.5.0
// @description  暴力拦截流氓弹窗、粉碎全屏透明广告层、冻结 window.open，内置高阶 AdGuard 规则引擎并自动感知外部 AdGuard 插件状态（外部已开启则自动关闭内置规则防冲突，外部关闭则自动开启；支持按主域名手动关闭）。仅开启站点生效，内嵌框架(iframe)默认跟随主站。
// @author       Tampermonkey Script Expert
// @github       https://github.com/hunmeng/tampermonkey_ad
// @homepageURL  https://github.com/hunmeng/tampermonkey_ad
// @supportURL   https://github.com/hunmeng/tampermonkey_ad/issues
// @match        *://*/*
// @match        <all_urls>
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        unsafeWindow
// @connect      filters.adtidy.org
// @connect      raw.githubusercontent.com
// @connect      *
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/ad_kill.js
// @updateURL    https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/ad_kill.js
// ==/UserScript==

// NOTE: 此文件由 ad_kill/build.js 自动构建生成，请修改 ad_kill/src/ 下的模块源码后重新构建。
(function() {
    'use strict';

    // ==========================================
    // [module] constants.js
    // ==========================================
    const MSG_QUERY_TOP = '__ULTIMATE_AD_KILL_QUERY_TOP__';
    const MSG_REPLY_TOP = '__ULTIMATE_AD_KILL_REPLY_TOP__';
    const MSG_REGISTER_FRAME = '__ULTIMATE_AD_KILL_REGISTER_FRAME__';
    const MSG_REPORT_BLOCK = '__ULTIMATE_AD_KILL_REPORT_BLOCK__';
    const MSG_TEMP_BYPASS = '__ULTIMATE_AD_KILL_TEMP_BYPASS__';
    const MSG_ADGUARD_STATE = '__ULTIMATE_AD_KILL_ADGUARD_STATE__';

    const KEY_SESSION_SECRET = '__ad_kill_session_secret__';
    const KEY_ADGUARD_SCRIPTLETS_ENABLED = 'adguard_scriptlets_enabled';
    const KEY_ADGUARD_SOURCES = 'adguard_filter_sources';
    const KEY_ADGUARD_CACHE = 'adguard_compiled_cache_v5';
    const LEGACY_CACHE_KEYS = [
        'adguard_compiled_cache_v1',
        'adguard_compiled_cache_v2',
        'adguard_compiled_cache_v3',
        'adguard_compiled_cache_v4',
        'adguard_last_fetch_attempt',
        'ad_kill_run_mode',
        'adguard_rules_enabled'
    ];
    const KEY_ADGUARD_LAST_ATTEMPT = 'adguard_last_fetch_attempt_v5';

    const TEMP_BYPASS_DURATION_MS = 15000;
    const ADGUARD_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
    const ADGUARD_FETCH_COOLDOWN_MS = 5 * 60 * 1000;
    const MAX_GLOBAL_HIDE_SELECTORS = 20000;
    const MAX_BLOCKED_DOMAINS = 80000;
    const MAX_HOST_PATH_RULES = 15000;
    const MAX_IMAGE_DOMAINS = 10000;
    const MAX_IMAGE_HOST_PATH_RULES = 5000;
    const MAX_POPUP_DOMAINS = 15000;
    const MAX_POPUP_HOST_PATH_RULES = 3000;
    const MAX_SCRIPTLETS_PER_DOMAIN = 40;
    const MAX_EXT_CSS_PER_DOMAIN = 60;
    const MAX_NET_RULES_PER_DOMAIN = 100;

    const BUILTIN_FILTERS = [
        {
            id: 'adguard_cn',
            name: 'AdGuard 中文规则 (224)',
            url: 'https://filters.adtidy.org/extension/chromium/filters/224.txt',
            defaultEnabled: true
        },
        {
            id: 'adguard_base',
            name: 'AdGuard 英文/基础规则·精简版 (2_optimized，含 EasyList)',
            url: 'https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt',
            defaultEnabled: true
        },
        {
            id: 'adguard_popup',
            name: 'AdGuard 弹窗规则 (19)',
            url: 'https://filters.adtidy.org/extension/chromium/filters/19.txt',
            defaultEnabled: true
        },
        {
            id: 'adguard_annoyances',
            name: 'AdGuard 烦人元素规则·精简版 (14_optimized，浮条/弹窗/遮罩)',
            url: 'https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt',
            defaultEnabled: true
        },
        {
            id: 'adguard_base_full',
            name: 'AdGuard 英文/基础规则·完整版 (2·体积较大)',
            url: 'https://filters.adtidy.org/extension/chromium/filters/2.txt',
            defaultEnabled: false
        }
    ];

    const INSTANCE_TOKEN = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
    const EVT_BLOCK_NOTIFY = `__ad_kill_blk_${INSTANCE_TOKEN}`;
    const EVT_TEMP_BYPASS = `__ad_kill_byp_${INSTANCE_TOKEN}`;
    const EVT_UPDATE_CONFIG = `__ad_kill_cfg_${INSTANCE_TOKEN}`;

    // ==========================================
    // [module] crypto_bridge.js
    // ==========================================
    // 安全通信签名：基于 GM 私有密钥 + 纯 JS SHA-256
    // 页面内任何广告脚本均无法读取 GM_getValue，杜绝伪造 postMessage 解除拦截或篡改主站
    function utf8ToBytes(str) {
        const bytes = [];
        for (let i = 0; i < str.length; i++) {
            let code = str.charCodeAt(i);
            if (code < 0x80) {
                bytes.push(code);
            } else if (code < 0x800) {
                bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
            } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
                const next = str.charCodeAt(++i);
                code = 0x10000 + (((code & 0x3ff) << 10) | (next & 0x3ff));
                bytes.push(
                    0xf0 | (code >> 18),
                    0x80 | ((code >> 12) & 0x3f),
                    0x80 | ((code >> 6) & 0x3f),
                    0x80 | (code & 0x3f)
                );
            } else {
                bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
            }
        }
        return bytes;
    }

    function sha256Hex(input) {
        const bytes = utf8ToBytes(String(input));
        const rightRotate = (val, amt) => (val >>> amt) | (val << (32 - amt));
        const maxWord = 4294967296;
        const hash = [
            0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
            0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
        ];
        const k = [
            0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
            0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
            0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
            0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
            0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
            0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
            0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
            0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
        ];

        const bitLength = bytes.length * 8;
        bytes.push(0x80);
        while ((bytes.length % 64) !== 56) bytes.push(0);

        const words = [];
        for (let i = 0; i < bytes.length; i += 4) {
            words.push(((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0);
        }
        words.push(Math.floor(bitLength / maxWord) >>> 0);
        words.push(bitLength >>> 0);

        for (let j = 0; j < words.length; j += 16) {
            const w = words.slice(j, j + 16);
            for (let i = 16; i < 64; i++) {
                const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
            }
            let [a, b, c, d, e, f, g, h] = hash;
            for (let i = 0; i < 64; i++) {
                const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
                const ch = (e & f) ^ ((~e) & g);
                const temp1 = (h + S1 + ch + k[i] + w[i]) | 0;
                const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (S0 + maj) | 0;
                h = g; g = f; f = e; e = (d + temp1) | 0;
                d = c; c = b; b = a; a = (temp1 + temp2) | 0;
            }
            hash[0] = (hash[0] + a) | 0;
            hash[1] = (hash[1] + b) | 0;
            hash[2] = (hash[2] + c) | 0;
            hash[3] = (hash[3] + d) | 0;
            hash[4] = (hash[4] + e) | 0;
            hash[5] = (hash[5] + f) | 0;
            hash[6] = (hash[6] + g) | 0;
            hash[7] = (hash[7] + h) | 0;
        }
        return hash.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
    }

    function getSessionSecret() {
        let secret = GM_getValue(KEY_SESSION_SECRET, '');
        if (!secret || typeof secret !== 'string' || secret.length < 16) {
            const randPart = () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
            secret = `${Date.now().toString(36)}_${randPart()}_${randPart()}`;
            GM_setValue(KEY_SESSION_SECRET, secret);
        }
        return secret;
    }

    function signBridgeMessage(kind, ...parts) {
        const secret = getSessionSecret();
        return sha256Hex(`${secret}|${kind}|${parts.join('|')}`);
    }

    function verifyBridgeMessage(proof, kind, ...parts) {
        if (typeof proof !== 'string' || proof.length !== 64) return false;
        return proof === signBridgeMessage(kind, ...parts);
    }

    // ==========================================
    // [module] domain_config.js
    // ==========================================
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

    // ==========================================
    // [module] adguard_parser.js
    // ==========================================
    // AdGuard 开放规则解析与预编译
    // 支持：通配顶级域(xxx.*)、高频 Scriptlets、#?# 扩展CSS、按资源类型分桶($image/$popup/通用/$redirect/$domain=)与路径规则

    const UNSUPPORTED_CSS_MARKERS = [
        ':-abp-', ':has-text(', ':contains(', ':matches-css', ':xpath(',
        ':upward(', ':remove(', ':style(', ':watch-attr(', '[-ext-',
        ':matches-attr(', ':matches-property(', ':others(', ':nth-ancestor('
    ];
    const TOO_BROAD_GLOBAL_SELECTORS = new Set([
        '*', 'html', 'body', 'div', 'span', 'a', 'p', 'img', 'iframe', 'script',
        'section', 'article', 'main', 'header', 'footer', 'nav', 'aside', 'ul', 'li', 'video'
    ]);

    const GENERAL_NET_TYPES = new Set([
        'script', 'subdocument', 'frame', 'xmlhttprequest', 'xhr',
        'all', 'stylesheet', 'font', 'ping', 'beacon', 'other'
    ]);
    const SAFE_NOOP_REDIRECT_RE = /^(?:noop|empty|1x1-transparent|2x2-transparent|3x2-transparent|prevent-fab|googlesyndication|google-analytics|scorecardresearch|doubleclick|popads)/i;
    const IMAGE_REDIRECT_RE = /transparent|\.(?:gif|png|jpg|webp|svg)$/i;

    // 支持的高频 AdGuard / uBO Scriptlet 名称归一表
    const SCRIPTLET_ALIAS_MAP = {
        'abort-on-property-read': 'abort-on-property-read',
        'aopr': 'abort-on-property-read',
        'abort-on-property-write': 'abort-on-property-write',
        'aopw': 'abort-on-property-write',
        'abort-current-inline-script': 'abort-current-inline-script',
        'acis': 'abort-current-inline-script',
        'set-constant': 'set-constant',
        'set': 'set-constant',
        'prevent-addeventlistener': 'prevent-addEventListener',
        'aeld': 'prevent-addEventListener',
        'no-addeventlistener-if': 'prevent-addEventListener',
        'prevent-settimeout': 'prevent-setTimeout',
        'nostif': 'prevent-setTimeout',
        'no-settimeout-if': 'prevent-setTimeout',
        'prevent-setinterval': 'prevent-setInterval',
        'nosiif': 'prevent-setInterval',
        'no-setinterval-if': 'prevent-setInterval',
        'adjust-settimeout': 'adjust-setTimeout',
        'nano-settimeout-booster': 'adjust-setTimeout',
        'adjust-setinterval': 'adjust-setInterval',
        'nano-setinterval-booster': 'adjust-setInterval',
        'prevent-window-open': 'prevent-window-open',
        'nowoif': 'prevent-window-open',
        'prevent-fetch': 'prevent-fetch',
        'no-fetch-if': 'prevent-fetch',
        'prevent-xhr': 'prevent-xhr',
        'no-xhr-if': 'prevent-xhr',
        'prevent-element-src-loading': 'prevent-element-src-loading',
        'noeval': 'noeval',
        'prevent-eval-if': 'prevent-eval-if',
        'noeval-if': 'prevent-eval-if',
        'remove-attr': 'remove-attr',
        'ra': 'remove-attr',
        'remove-class': 'remove-class',
        'rc': 'remove-class',
        'json-prune': 'json-prune'
    };

    // 支持普通域名、Punycode 顶级域、IPv4 与通配顶级域（如 example.com, sub.example.com, example.*, sub.example.*）
    function isValidRuleDomain(domain) {
        if (!domain || domain.includes('/') || domain.length > 120) return false;
        if (/^[a-z0-9.-]+\.(?:[a-z]{2,}|xn--[a-z0-9-]{2,})$/.test(domain)) return true;
        if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(domain)) return true;
        if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.\*$/.test(domain)) return true;
        return false;
    }

    // 允许引号或 [...] 属性选择器内的分号（如 div[style="width: 100%; height: 90px;"]），仅拒绝选择器外部的 { } ;
    function isSafeCssSelector(selector, isGlobal) {
        if (!selector || selector.length > 500) return false;
        const lower = selector.toLowerCase();
        for (let i = 0; i < UNSUPPORTED_CSS_MARKERS.length; i++) {
            if (lower.includes(UNSUPPORTED_CSS_MARKERS[i])) return false;
        }
        if (isGlobal && TOO_BROAD_GLOBAL_SELECTORS.has(lower.trim())) return false;
        let round = 0;
        let square = 0;
        let quote = '';
        for (let i = 0; i < selector.length; i++) {
            const ch = selector[i];
            if (ch === '\\') { i++; continue; }
            if (quote) {
                if (ch === quote) quote = '';
                continue;
            }
            if (ch === '\'' || ch === '"') {
                quote = ch;
                continue;
            }
            if (ch === '{' || ch === '}') return false;
            if (ch === ';' && square === 0) return false;
            if (ch === '(') round++;
            else if (ch === ')') round--;
            else if (ch === '[') square++;
            else if (ch === ']') square--;
            if (round < 0 || square < 0) return false;
        }
        return !quote && round === 0 && square === 0;
    }

    // 解析 AdGuard //scriptlet('name', 'arg1', ...) 或 uBO +js(name, arg1, ...)
    function parseScriptletInvocation(body) {
        if (!body) return null;
        let inner = '';
        let isUbo = false;
        if (body.startsWith('//scriptlet(') && body.endsWith(')')) {
            inner = body.slice(12, -1).trim();
        } else if (body.startsWith('+js(') && body.endsWith(')')) {
            inner = body.slice(4, -1).trim();
            isUbo = true;
        } else {
            return null;
        }
        if (!inner) return { name: '*', args: [] };

        const rawArgs = [];
        let cur = '';
        let quote = '';
        let escaped = false;
        for (let i = 0; i < inner.length; i++) {
            const ch = inner[i];
            if (escaped) {
                cur += ch;
                escaped = false;
                continue;
            }
            if (ch === '\\' && quote) {
                escaped = true;
                continue;
            }
            if (!quote && (ch === '\'' || ch === '"')) {
                quote = ch;
                continue;
            }
            if (quote && ch === quote) {
                quote = '';
                continue;
            }
            if (!quote && ch === ',') {
                rawArgs.push(cur.trim());
                cur = '';
                continue;
            }
            cur += ch;
        }
        if (quote) return null;
        rawArgs.push(cur.trim());
        if (rawArgs.length === 0 || !rawArgs[0]) return null;

        let rawName = rawArgs[0].toLowerCase();
        if (isUbo && rawName.endsWith('.js')) rawName = rawName.slice(0, -3);
        const canonical = SCRIPTLET_ALIAS_MAP[rawName];
        if (!canonical) return null;
        return { name: canonical, args: rawArgs.slice(1) };
    }

    function parseProceduralChain(expr) {
        const pseudoRe = /:(has-text|contains|-abp-contains|matches-css|upward)\(/ig;
        const first = pseudoRe.exec(expr);
        if (!first) return null;
        const base = expr.slice(0, first.index).trim();
        const ops = [];

        let pos = first.index;
        while (pos < expr.length) {
            if (expr[pos] !== ':') return null;
            const slice = expr.slice(pos);
            const m = /^:(has-text|contains|-abp-contains|matches-css|upward)\(/i.exec(slice);
            if (!m) return null;
            const rawOp = m[1].toLowerCase();
            const argStart = pos + m[0].length;
            let depth = 1;
            let argEnd = -1;
            let inRegex = false;
            let quote = '';
            for (let i = argStart; i < expr.length; i++) {
                const ch = expr[i];
                if (ch === '\\') { i++; continue; }
                if (!quote && ch === '/' && i === argStart) { inRegex = true; continue; }
                if (inRegex) {
                    if (ch === '/') inRegex = false;
                    continue;
                }
                if (quote) {
                    if (ch === quote) quote = '';
                    continue;
                }
                if (ch === '\'' || ch === '"') { quote = ch; continue; }
                if (ch === '(') depth++;
                else if (ch === ')') {
                    depth--;
                    if (depth === 0) { argEnd = i; break; }
                }
            }
            if (argEnd < 0) return null;
            let arg = expr.slice(argStart, argEnd).trim();
            if ((arg.startsWith('\'') && arg.endsWith('\'')) || (arg.startsWith('"') && arg.endsWith('"'))) {
                arg = arg.slice(1, -1);
            }
            if (!arg) return null;

            if (rawOp === 'has-text' || rawOp === 'contains' || rawOp === '-abp-contains') {
                ops.push({ op: 'text', val: arg });
            } else if (rawOp === 'matches-css') {
                const colonIdx = arg.indexOf(':');
                if (colonIdx <= 0) return null;
                ops.push({
                    op: 'css',
                    prop: arg.slice(0, colonIdx).trim().toLowerCase(),
                    val: arg.slice(colonIdx + 1).trim()
                });
            } else if (rawOp === 'upward') {
                ops.push({ op: 'upward', val: arg });
            }
            pos = argEnd + 1;
            while (pos < expr.length && expr[pos] === ' ') pos++;
        }

        return ops.length > 0 ? { base, ops } : null;
    }

    // 查找包裹指定位置的最内层未闭合 :has( 的起始索引（兼容 :has(> div:not(.x) > span:contains(AD))）
    function findEnclosingHasIndex(prefix) {
        let depth = 0;
        let quote = '';
        for (let i = prefix.length - 1; i >= 0; i--) {
            const ch = prefix[i];
            if (quote) {
                if (ch === quote && prefix[i - 1] !== '\\') quote = '';
                continue;
            }
            if (ch === '\'' || ch === '"') { quote = ch; continue; }
            if (ch === ')') depth++;
            else if (ch === '(') {
                if (depth > 0) {
                    depth--;
                } else {
                    const before = prefix.slice(0, i).toLowerCase();
                    if (before.endsWith(':has')) {
                        return i - 4;
                    }
                    return -1;
                }
            }
        }
        return -1;
    }

    // 括号感知提取过程化伪类，如 :has-text(foo):upward(2) / :matches-css(position: fixed)
    function parseExtendedCssSelector(rawSelector) {
        if (!rawSelector || rawSelector.length > 500) return null;
        // 先将 :-abp-has( 统一转换为原生 :has(
        const normalized = rawSelector.replace(/:-abp-has\(/gi, ':has(').trim();

        // 若转换后已不含任何过程化伪类，可直接晋升为原生 CSS（零 JS 开销）
        if (isSafeCssSelector(normalized, false)) {
            return { nativeCss: normalized };
        }

        const lower = normalized.toLowerCase();
        if (
            lower.includes(':xpath(') || lower.includes(':style(') ||
            lower.includes(':remove(') || lower.includes(':watch-attr(') ||
            lower.includes(':matches-property(') || lower.includes(':matches-attr(') ||
            lower.includes(':others(') || lower.includes(':nth-ancestor(')
        ) {
            return null;
        }

        const pseudoRe = /:(?:has-text|contains|-abp-contains|matches-css|upward)\(/i;
        const firstMatch = pseudoRe.exec(normalized);
        if (!firstMatch) return null;

        // 处理 div.box:has(> div:not(.x) > a:has-text(广告)) 嵌套写法
        const prefix = normalized.slice(0, firstMatch.index);
        const hasStart = findEnclosingHasIndex(prefix);
        if (hasStart >= 0) {
            const outerBase = prefix.slice(0, hasStart).trim();
            if (!outerBase || TOO_BROAD_GLOBAL_SELECTORS.has(outerBase.toLowerCase()) || !isSafeCssSelector(outerBase, false)) {
                return null;
            }
            let depth = 0;
            let hasEnd = -1;
            let quote = '';
            for (let i = hasStart + 4; i < normalized.length; i++) {
                const ch = normalized[i];
                if (ch === '\\') { i++; continue; }
                if (quote) {
                    if (ch === quote) quote = '';
                    continue;
                }
                if (ch === '\'' || ch === '"') { quote = ch; continue; }
                if (ch === '(') depth++;
                else if (ch === ')') {
                    depth--;
                    if (depth === 0) { hasEnd = i; break; }
                }
            }
            if (hasEnd < 0) return null;
            const innerExpr = normalized.slice(hasStart + 5, hasEnd).trim();
            const trailing = normalized.slice(hasEnd + 1).trim();
            const innerParsed = parseProceduralChain(innerExpr);
            if (!innerParsed || innerParsed.ops.length === 0) return null;

            const ops = [{ op: 'has-child', childBase: innerParsed.base || '*', childOps: innerParsed.ops }];
            if (trailing) {
                const tailParsed = parseProceduralChain('div' + trailing);
                if (!tailParsed) return null;
                for (let i = 0; i < tailParsed.ops.length; i++) ops.push(tailParsed.ops[i]);
            }
            return { procedural: { base: outerBase, ops } };
        }

        const chain = parseProceduralChain(normalized);
        if (!chain || !chain.base || chain.ops.length === 0) return null;
        const baseLower = chain.base.toLowerCase();
        if (baseLower === '*' || baseLower === 'html' || baseLower === 'body') return null;
        if (!isSafeCssSelector(chain.base, false)) return null;
        return { procedural: chain };
    }

    function parseNetworkOptions(optStr, isAllowNet) {
        if (!optStr) {
            return { safe: true, posDomains: [], negDomains: [], buckets: ['general'], party: 'any' };
        }
        const posDomains = [];
        const negDomains = [];
        let thirdPartyOnly = false;
        let firstPartyOnly = false;
        let hasGeneralType = false;
        let hasImageType = false;
        let hasPopupType = false;
        let hasMediaType = false;
        let hasRedirect = false;
        let redirectIsImage = false;

        const tokens = optStr.split(',');
        for (let i = 0; i < tokens.length; i++) {
            const tok = tokens[i].trim().toLowerCase();
            if (!tok) continue;
            if (tok.startsWith('domain=')) {
                const domList = tok.slice(7).split('|');
                for (let j = 0; j < domList.length; j++) {
                    const entry = domList[j].trim();
                    if (!entry) continue;
                    if (entry[0] === '~') {
                        const d = entry.slice(1);
                        if (isValidRuleDomain(d)) negDomains.push(d);
                    } else if (isValidRuleDomain(entry)) {
                        posDomains.push(entry);
                    }
                }
                continue;
            }
            if (tok === 'third-party' || tok === '3p') {
                thirdPartyOnly = true;
                continue;
            }
            if (tok === '~third-party' || tok === '1p' || tok === 'first-party') {
                firstPartyOnly = true;
                continue;
            }
            if (tok === 'important' || tok === 'match-case') {
                continue;
            }
            if (GENERAL_NET_TYPES.has(tok)) {
                hasGeneralType = true;
                continue;
            }
            if (tok === 'image') {
                hasImageType = true;
                continue;
            }
            if (tok === 'popup') {
                hasPopupType = true;
                continue;
            }
            if (tok === 'media') {
                hasMediaType = true;
                continue;
            }
            if (tok.startsWith('redirect=') || tok.startsWith('redirect-rule=')) {
                if (isAllowNet) return { safe: false };
                const target = tok.slice(tok.indexOf('=') + 1).trim();
                if (!SAFE_NOOP_REDIRECT_RE.test(target)) return { safe: false };
                hasRedirect = true;
                if (IMAGE_REDIRECT_RE.test(target)) redirectIsImage = true;
                continue;
            }
            // 其他修饰符（badfilter / document / generichide / elemhide / stealth / csp / removeparam 等）跳过以免误伤
            return { safe: false };
        }

        if (thirdPartyOnly && firstPartyOnly) return { safe: false };
        // 纯 $media 规则明确跳过，防止误伤视频流
        if (hasMediaType && !hasGeneralType && !hasImageType && !hasPopupType) {
            return { safe: false };
        }

        const buckets = [];
        if (!hasGeneralType && !hasImageType && !hasPopupType) {
            buckets.push(hasRedirect && redirectIsImage ? 'image' : 'general');
        } else {
            if (hasGeneralType) {
                buckets.push('general');
            } else {
                if (hasImageType) buckets.push('image');
                if (hasPopupType) buckets.push('popup');
            }
        }

        const party = thirdPartyOnly ? '3p' : (firstPartyOnly ? '1p' : 'any');
        return { safe: true, posDomains, negDomains, buckets, party };
    }

    function parseAdGuardFilterTexts(texts) {
        const domainHideMap = Object.create(null);
        const domainUnhideMap = Object.create(null);
        const domainInjectMap = Object.create(null);
        const domainScriptletMap = Object.create(null);
        const domainScriptletExcMap = Object.create(null);
        const domainExtCssMap = Object.create(null);
        const domainExtCssExcMap = Object.create(null);
        const domainNetBlockMap = Object.create(null);
        const domainNetAllowMap = Object.create(null);
        const domainImageBlockMap = Object.create(null);
        const domainPopupBlockMap = Object.create(null);
        const hostPathMap = Object.create(null);
        const imageHostPathMap = Object.create(null);
        const popupHostPathMap = Object.create(null);

        const globalHideSet = new Set();
        const globalUnhideSet = new Set();
        const blockedDomainSet = new Set();
        const allowedDomainSet = new Set();
        const imageDomainSet = new Set();
        const popupDomainSet = new Set();
        let hostPathCount = 0;
        let imageHostPathCount = 0;
        let popupHostPathCount = 0;

        const addToMapSet = (map, domain, val, maxPerDomain) => {
            if (!map[domain]) map[domain] = new Set();
            if (maxPerDomain && map[domain].size >= maxPerDomain) return;
            map[domain].add(val);
        };

        let rawLines = 0;

        for (let t = 0; t < texts.length; t++) {
            const lines = String(texts[t] || '').split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line || line[0] === '!' || line[0] === '[') continue;
                rawLines++;

                if (line.includes('$$') || line.includes('$@$') || line.includes('#@$#')) {
                    continue;
                }

                // 1. Scriptlet 例外 (#@%#) 与 Scriptlet 注入 (#%# / ##+js)
                const scExcIdx = line.indexOf('#@%#');
                const scIdx = scExcIdx >= 0 ? -1 : line.indexOf('#%#');
                const uboJsIdx = (scExcIdx < 0 && scIdx < 0) ? line.indexOf('##+js(') : -1;
                if (scExcIdx > 0 || scIdx > 0 || uboJsIdx > 0) {
                    const isExc = scExcIdx > 0;
                    const sepIdx = isExc ? scExcIdx : (scIdx > 0 ? scIdx : uboJsIdx);
                    const sepLen = isExc ? 4 : (scIdx > 0 ? 3 : 2);
                    const domainsStr = line.slice(0, sepIdx).trim();
                    const body = line.slice(sepIdx + sepLen).trim();
                    if (!domainsStr) continue;

                    const parsedSc = parseScriptletInvocation(body);
                    if (!parsedSc) continue;
                    const serializedSc = JSON.stringify([parsedSc.name, ...parsedSc.args]);

                    const rawDomains = domainsStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                    const targetMap = isExc ? domainScriptletExcMap : domainScriptletMap;
                    for (let d = 0; d < rawDomains.length; d++) {
                        const entry = rawDomains[d];
                        if (entry[0] === '~') {
                            const dom = entry.slice(1);
                            if (!isExc && isValidRuleDomain(dom)) {
                                addToMapSet(domainScriptletExcMap, dom, serializedSc, MAX_SCRIPTLETS_PER_DOMAIN);
                            }
                        } else if (isValidRuleDomain(entry)) {
                            addToMapSet(targetMap, entry, serializedSc, MAX_SCRIPTLETS_PER_DOMAIN);
                        }
                    }
                    continue;
                }

                // 2. 扩展 CSS 规则 (#?# / #@?#)
                const extExcIdx = line.indexOf('#@?#');
                const extIdx = extExcIdx >= 0 ? -1 : line.indexOf('#?#');
                if (extExcIdx > 0 || extIdx > 0) {
                    const isExc = extExcIdx > 0;
                    const sepIdx = isExc ? extExcIdx : extIdx;
                    const sepLen = isExc ? 4 : 3;
                    const domainsStr = line.slice(0, sepIdx).trim();
                    const selector = line.slice(sepIdx + sepLen).trim();
                    if (!domainsStr || !selector) continue;

                    const parsedExt = parseExtendedCssSelector(selector);
                    if (!parsedExt) continue;

                    const rawDomains = domainsStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                    for (let d = 0; d < rawDomains.length; d++) {
                        const entry = rawDomains[d];
                        const isNeg = entry[0] === '~';
                        const dom = isNeg ? entry.slice(1) : entry;
                        if (!isValidRuleDomain(dom)) continue;

                        if (parsedExt.nativeCss) {
                            const map = (isExc || isNeg) ? domainUnhideMap : domainHideMap;
                            addToMapSet(map, dom, parsedExt.nativeCss);
                        } else if (parsedExt.procedural) {
                            const serializedExt = JSON.stringify(parsedExt.procedural);
                            const map = (isExc || isNeg) ? domainExtCssExcMap : domainExtCssMap;
                            addToMapSet(map, dom, serializedExt, MAX_EXT_CSS_PER_DOMAIN);
                        }
                    }
                    continue;
                }

                // 3. 域名级 CSS 样式注入规则：domains#$#selector { ... }
                const injectIdx = line.indexOf('#$#');
                if (injectIdx > 0) {
                    const domainsStr = line.slice(0, injectIdx).trim();
                    const cssBody = line.slice(injectIdx + 3).trim();
                    if (
                        domainsStr && cssBody &&
                        cssBody.includes('{') && cssBody.includes('}') &&
                        !/url\s*\(/i.test(cssBody) && !/@import/i.test(cssBody)
                    ) {
                        const domains = domainsStr.split(',');
                        for (let d = 0; d < domains.length; d++) {
                            const rawD = domains[d].trim().toLowerCase();
                            if (!rawD || rawD[0] === '~') continue;
                            if (isValidRuleDomain(rawD)) {
                                addToMapSet(domainInjectMap, rawD, cssBody);
                            }
                        }
                    }
                    continue;
                }

                // 4. 元素隐藏例外规则 (#@#) 与元素隐藏规则 (##)
                const unhideIdx = line.indexOf('#@#');
                const hideIdx = unhideIdx >= 0 ? -1 : line.indexOf('##');
                if (unhideIdx >= 0 || hideIdx >= 0) {
                    const isUnhide = unhideIdx >= 0;
                    const sepIdx = isUnhide ? unhideIdx : hideIdx;
                    const sepLen = isUnhide ? 3 : 2;
                    const domainsStr = line.slice(0, sepIdx).trim();
                    const selector = line.slice(sepIdx + sepLen).trim();

                    const maybeExt = (domainsStr && !isSafeCssSelector(selector, false))
                        ? parseExtendedCssSelector(selector)
                        : null;
                    if (maybeExt && maybeExt.procedural) {
                        const serializedExt = JSON.stringify(maybeExt.procedural);
                        const rawDomains = domainsStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                        for (let d = 0; d < rawDomains.length; d++) {
                            const entry = rawDomains[d];
                            const isNeg = entry[0] === '~';
                            const dom = isNeg ? entry.slice(1) : entry;
                            if (!isValidRuleDomain(dom)) continue;
                            const map = (isUnhide || isNeg) ? domainExtCssExcMap : domainExtCssMap;
                            addToMapSet(map, dom, serializedExt, MAX_EXT_CSS_PER_DOMAIN);
                        }
                        continue;
                    }

                    const effectiveSelector = (maybeExt && maybeExt.nativeCss) ? maybeExt.nativeCss : selector;

                    if (!domainsStr) {
                        if (isSafeCssSelector(effectiveSelector, !isUnhide)) {
                            if (isUnhide) {
                                globalUnhideSet.add(effectiveSelector);
                            } else if (globalHideSet.size < MAX_GLOBAL_HIDE_SELECTORS) {
                                globalHideSet.add(effectiveSelector);
                            }
                        }
                        continue;
                    }

                    const rawDomains = domainsStr.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
                    if (rawDomains.length === 0) continue;

                    const posDomains = [];
                    const negDomains = [];
                    for (let d = 0; d < rawDomains.length; d++) {
                        const entry = rawDomains[d];
                        if (entry[0] === '~') {
                            const dom = entry.slice(1);
                            if (isValidRuleDomain(dom)) negDomains.push(dom);
                        } else if (isValidRuleDomain(entry)) {
                            posDomains.push(entry);
                        }
                    }

                    if (posDomains.length === 0 && negDomains.length > 0 && !isUnhide) {
                        if (isSafeCssSelector(effectiveSelector, true)) {
                            if (globalHideSet.size < MAX_GLOBAL_HIDE_SELECTORS) {
                                globalHideSet.add(effectiveSelector);
                            }
                            for (let d = 0; d < negDomains.length; d++) {
                                addToMapSet(domainUnhideMap, negDomains[d], effectiveSelector);
                            }
                        }
                        continue;
                    }

                    if (posDomains.length > 0 && isSafeCssSelector(effectiveSelector, false)) {
                        const targetMap = isUnhide ? domainUnhideMap : domainHideMap;
                        for (let d = 0; d < posDomains.length; d++) {
                            addToMapSet(targetMap, posDomains[d], effectiveSelector);
                        }
                        if (!isUnhide) {
                            for (let d = 0; d < negDomains.length; d++) {
                                addToMapSet(domainUnhideMap, negDomains[d], effectiveSelector);
                            }
                        }
                    }
                    continue;
                }

                // 5. 网络规则：按资源类型分桶（general / image / popup）+ 纯域名/IP、主域+路径（||host/path）、$domain= 定向规则与 @@ 白名单
                const isAllowNet = line.startsWith('@@');
                const netBody = isAllowNet ? line.slice(2) : line;
                if (netBody.startsWith('/') && netBody.endsWith('/')) continue;

                const dollarIdx = netBody.indexOf('$');
                const patternPart = (dollarIdx >= 0 ? netBody.slice(0, dollarIdx) : netBody).trim();
                const optPart = (dollarIdx >= 0 ? netBody.slice(dollarIdx + 1) : '').trim();
                const parsedOpts = parseNetworkOptions(optPart, isAllowNet);
                if (!parsedOpts.safe) continue;

                const partySuffix = parsedOpts.party === '3p' ? '3' : (parsedOpts.party === '1p' ? '1' : '');
                const addScopedTokenToBuckets = (token) => {
                    if (isAllowNet) {
                        for (let d = 0; d < parsedOpts.posDomains.length; d++) {
                            addToMapSet(domainNetAllowMap, parsedOpts.posDomains[d], token, MAX_NET_RULES_PER_DOMAIN);
                        }
                        return;
                    }
                    for (let b = 0; b < parsedOpts.buckets.length; b++) {
                        const bkt = parsedOpts.buckets[b];
                        const tMap = bkt === 'image' ? domainImageBlockMap : (bkt === 'popup' ? domainPopupBlockMap : domainNetBlockMap);
                        for (let d = 0; d < parsedOpts.posDomains.length; d++) {
                            addToMapSet(tMap, parsedOpts.posDomains[d], token, MAX_NET_RULES_PER_DOMAIN);
                        }
                    }
                };

                // 5a. 纯域名/IP 模式：||ad.com^ / ||ad.com / ||ad.com/ / ||1.2.3.4^
                const pureDomMatch = patternPart.match(/^\|\|([a-z0-9.-]+\.(?:[a-z]{2,}|xn--[a-z0-9-]{2,})|(?:\d{1,3}\.){3}\d{1,3})[\^\/]?$/i);
                if (pureDomMatch) {
                    const targetDom = pureDomMatch[1].toLowerCase();
                    if (parsedOpts.party === '1p' && !isAllowNet) continue;
                    if (parsedOpts.posDomains.length > 0) {
                        const tok = `d${partySuffix}:${targetDom}`;
                        addScopedTokenToBuckets(tok);
                    } else if (parsedOpts.negDomains.length === 0) {
                        if (isAllowNet) {
                            allowedDomainSet.add(targetDom);
                        } else {
                            for (let b = 0; b < parsedOpts.buckets.length; b++) {
                                const bkt = parsedOpts.buckets[b];
                                if (bkt === 'general' && blockedDomainSet.size < MAX_BLOCKED_DOMAINS) {
                                    blockedDomainSet.add(targetDom);
                                } else if (bkt === 'image' && imageDomainSet.size < MAX_IMAGE_DOMAINS) {
                                    imageDomainSet.add(targetDom);
                                } else if (bkt === 'popup' && popupDomainSet.size < MAX_POPUP_DOMAINS) {
                                    popupDomainSet.add(targetDom);
                                }
                            }
                        }
                    }
                    continue;
                }

                // 5b. 域名/IP+路径模式：||cdn.com/ads/banner* / ||91rb.com/fc/$image
                const hostPathMatch = patternPart.match(/^\|\|([a-z0-9.-]+\.(?:[a-z]{2,}|xn--[a-z0-9-]{2,})|(?:\d{1,3}\.){3}\d{1,3})(\/[^\s|]+)\|?$/i);
                if (hostPathMatch) {
                    const host = hostPathMatch[1].toLowerCase();
                    const path = hostPathMatch[2].toLowerCase().replace(/\^/g, '');
                    if (path.length >= 4 && !path.includes('||')) {
                        const fullHostPath = `${host}${path}`;
                        const token = `p${partySuffix}:${fullHostPath}`;
                        if (parsedOpts.posDomains.length > 0) {
                            addScopedTokenToBuckets(token);
                        } else if (!isAllowNet && parsedOpts.negDomains.length === 0) {
                            const base = getBaseDomain(host);
                            for (let b = 0; b < parsedOpts.buckets.length; b++) {
                                const bkt = parsedOpts.buckets[b];
                                if (bkt === 'general' && hostPathCount < MAX_HOST_PATH_RULES) {
                                    if (!hostPathMap[base]) hostPathMap[base] = new Set();
                                    if (!hostPathMap[base].has(fullHostPath) && hostPathMap[base].size < 80) {
                                        hostPathMap[base].add(fullHostPath);
                                        hostPathCount++;
                                    }
                                } else if (bkt === 'image' && imageHostPathCount < MAX_IMAGE_HOST_PATH_RULES) {
                                    if (!imageHostPathMap[base]) imageHostPathMap[base] = new Set();
                                    if (!imageHostPathMap[base].has(fullHostPath) && imageHostPathMap[base].size < 80) {
                                        imageHostPathMap[base].add(fullHostPath);
                                        imageHostPathCount++;
                                    }
                                } else if (bkt === 'popup' && popupHostPathCount < MAX_POPUP_HOST_PATH_RULES) {
                                    if (!popupHostPathMap[base]) popupHostPathMap[base] = new Set();
                                    if (!popupHostPathMap[base].has(fullHostPath) && popupHostPathMap[base].size < 80) {
                                        popupHostPathMap[base].add(fullHostPath);
                                        popupHostPathCount++;
                                    }
                                }
                            }
                        }
                    }
                    continue;
                }

                // 5c. $domain= 定向的相对路径与图片后缀模式（如 /ads/popunder.js$domain=site.com、.gif|$image,third-party,domain=site.com、.gif^$image,domain=site.com）
                if (parsedOpts.posDomains.length > 0 && !patternPart.startsWith('||')) {
                    const lowerPat = patternPart.toLowerCase();
                    if (lowerPat.startsWith('/') && lowerPat.length >= 4 && !lowerPat.includes('|') && !lowerPat.includes('^')) {
                        addScopedTokenToBuckets(`p${partySuffix}:${lowerPat}`);
                    } else if (
                        parsedOpts.buckets.includes('image') &&
                        /^\*?\.?(?:gif|jpg|jpeg|png|webp|bmp|svg)[\^|]?$/i.test(lowerPat)
                    ) {
                        const cleaned = lowerPat.replace(/^\*/, '').replace(/[\^|]$/, '');
                        if (cleaned.startsWith('.')) {
                            addScopedTokenToBuckets(`e${partySuffix}:${cleaned}`);
                        }
                    }
                }
            }
        }

        globalUnhideSet.forEach(sel => globalHideSet.delete(sel));
        allowedDomainSet.forEach((dom) => {
            blockedDomainSet.delete(dom);
            imageDomainSet.delete(dom);
            popupDomainSet.delete(dom);
        });

        const serializeMap = (map, parseJson) => {
            const out = {};
            let total = 0;
            const keys = Object.keys(map);
            for (let i = 0; i < keys.length; i++) {
                const rawArr = Array.from(map[keys[i]]);
                if (rawArr.length > 0) {
                    out[keys[i]] = parseJson ? rawArr.map(s => JSON.parse(s)) : rawArr;
                    total += rawArr.length;
                }
            }
            return { out, total };
        };

        const hideRes = serializeMap(domainHideMap, false);
        const unhideRes = serializeMap(domainUnhideMap, false);
        const injectRes = serializeMap(domainInjectMap, false);
        const scriptletRes = serializeMap(domainScriptletMap, true);
        const scriptletExcRes = serializeMap(domainScriptletExcMap, true);
        const extCssRes = serializeMap(domainExtCssMap, true);
        const extCssExcRes = serializeMap(domainExtCssExcMap, true);
        const netBlockRes = serializeMap(domainNetBlockMap, false);
        const netAllowRes = serializeMap(domainNetAllowMap, false);
        const imageBlockRes = serializeMap(domainImageBlockMap, false);
        const popupBlockRes = serializeMap(domainPopupBlockMap, false);
        const hostPathRes = serializeMap(hostPathMap, false);
        const imageHostPathRes = serializeMap(imageHostPathMap, false);
        const popupHostPathRes = serializeMap(popupHostPathMap, false);

        const globalHide = Array.from(globalHideSet);
        const blockedDomains = Array.from(blockedDomainSet);
        const allowedDomains = Array.from(allowedDomainSet);
        const imageBlockedDomains = Array.from(imageDomainSet);
        const popupBlockedDomains = Array.from(popupDomainSet);

        return {
            updatedAt: Date.now(),
            stats: {
                rawLines,
                sourceCount: texts.length,
                domainCssCount: hideRes.total,
                globalCssCount: globalHide.length,
                injectCssCount: injectRes.total,
                scriptletCount: scriptletRes.total,
                extCssCount: extCssRes.total,
                domainNetCount: netBlockRes.total + imageBlockRes.total + popupBlockRes.total,
                hostPathCount: hostPathRes.total + imageHostPathRes.total + popupHostPathRes.total,
                blockedDomainCount: blockedDomains.length,
                imageDomainCount: imageBlockedDomains.length,
                popupDomainCount: popupBlockedDomains.length
            },
            domainHide: hideRes.out,
            domainUnhide: unhideRes.out,
            globalHide,
            domainInjectCss: injectRes.out,
            domainScriptlets: scriptletRes.out,
            domainScriptletExc: scriptletExcRes.out,
            domainExtCss: extCssRes.out,
            domainExtCssExc: extCssExcRes.out,
            domainNetBlocks: netBlockRes.out,
            domainNetAllows: netAllowRes.out,
            domainImageBlocks: imageBlockRes.out,
            domainPopupBlocks: popupBlockRes.out,
            hostPathBlocks: hostPathRes.out,
            imageHostPathBlocks: imageHostPathRes.out,
            popupHostPathBlocks: popupHostPathRes.out,
            blockedDomains,
            allowedDomains,
            imageBlockedDomains,
            popupBlockedDomains
        };
    }

    // ==========================================
    // [module] adguard_runtime.js
    // ==========================================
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

    // ==========================================
    // [module] frame_comm.js
    // ==========================================
    // 窗口层级探测与跨框架签名通信
    let isTopFrame = true;
    try {
        isTopFrame = (window.self === window.top);
    } catch (e) {
        isTopFrame = false;
    }

    function getTopBaseDomainSync() {
        // 1. 同源 iframe 直接读取 window.top.location
        try {
            if (window.top && window.top.location && window.top.location.hostname) {
                return { domain: getBaseDomain(window.top.location.hostname), exact: true };
            }
        } catch (e) {}

        // 2. Chromium / Safari 原生支持 location.ancestorOrigins（最后一项即为顶层主站）
        try {
            const origins = window.location.ancestorOrigins;
            if (origins && origins.length > 0) {
                for (let i = origins.length - 1; i >= 0; i--) {
                    const origin = origins[i];
                    if (origin && origin !== 'null') {
                        const host = new URL(origin).hostname;
                        if (host) {
                            return { domain: getBaseDomain(host), exact: true };
                        }
                    }
                }
            }
        } catch (e) {}

        // 3. 降级方案：通过 document.referrer 获取父页面域名（兼容 Firefox；嵌套 iframe 下可能仅为直接父级）
        try {
            if (document.referrer) {
                const refUrl = new URL(document.referrer);
                if (refUrl.hostname) {
                    return { domain: getBaseDomain(refUrl.hostname), exact: false };
                }
            }
        } catch (e) {}

        return { domain: null, exact: false };
    }

    function queryTopDomainAsync(callback) {
        const requestId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
        const onMessage = (event) => {
            const data = event.data;
            if (!data || data.type !== MSG_REPLY_TOP || data.requestId !== requestId) return;
            if (typeof data.topBaseDomain !== 'string' || !data.topBaseDomain) return;
            const normalizedTop = getBaseDomain(data.topBaseDomain);
            const agState = typeof data.adGuardActive === 'boolean' ? String(data.adGuardActive) : 'pending';
            if (!verifyBridgeMessage(data.proof, 'reply_top', requestId, normalizedTop, agState)) {
                return;
            }
            window.removeEventListener('message', onMessage);
            callback(normalizedTop, typeof data.adGuardActive === 'boolean' ? data.adGuardActive : null);
        };
        window.addEventListener('message', onMessage);
        try {
            window.top.postMessage({
                type: MSG_QUERY_TOP,
                requestId
            }, '*');
        } catch (e) {
            window.removeEventListener('message', onMessage);
            return;
        }
        setTimeout(() => {
            window.removeEventListener('message', onMessage);
        }, 3000);
    }

    function broadcastTempBypassToChildren(until, topDomain, proof) {
        try {
            const len = window.frames ? window.frames.length : 0;
            for (let i = 0; i < len; i++) {
                try {
                    window.frames[i].postMessage({
                        type: MSG_TEMP_BYPASS,
                        until,
                        topBaseDomain: topDomain,
                        proof
                    }, '*');
                } catch (e) {}
            }
        } catch (e) {}
    }

    function broadcastAdGuardStateToChildren(active, topDomain, proof) {
        try {
            const len = window.frames ? window.frames.length : 0;
            for (let i = 0; i < len; i++) {
                try {
                    window.frames[i].postMessage({
                        type: MSG_ADGUARD_STATE,
                        active: Boolean(active),
                        topBaseDomain: topDomain,
                        proof
                    }, '*');
                } catch (e) {}
            }
        } catch (e) {}
    }

    function applyTempBypassLocally(until, topDomain, proof) {
        try {
            const Ctor = (typeof CustomEvent === 'function') ? CustomEvent : window.CustomEvent;
            window.dispatchEvent(new Ctor(EVT_TEMP_BYPASS, { detail: String(until) }));
        } catch (e) {}
        broadcastTempBypassToChildren(until, topDomain, proof);
    }

    function dispatchCoreConfigUpdate(patch) {
        try {
            const Ctor = (typeof CustomEvent === 'function') ? CustomEvent : window.CustomEvent;
            window.dispatchEvent(new Ctor(EVT_UPDATE_CONFIG, { detail: JSON.stringify(patch) }));
        } catch (e) {}
    }

    const currentHostname = location.hostname || "local_environment";
    const baseDomain = getBaseDomain(currentHostname);

    // ==========================================
    // [module] injectCoreLogic (page context / unsafeWindow fallback)
    // ==========================================
    function injectCoreLogic(config, targetWin) {
        // ==========================================
        // [module] core/helpers.js
        // ==========================================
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

        // ==========================================
        // [module] core/scriptlets.js
        // ==========================================
        // AdGuard 高频 Scriptlets 原生执行引擎（支持 16 种核心脚本小片）
        const ABORT_MAGIC = `__ad_kill_abort_${Math.random().toString(36).slice(2)}__`;
        const preventWindowOpenPatterns = [];
        const preventFetchRules = [];
        const preventXhrRules = [];
        const preventElementSrcRules = [];
        const adjustTimeoutRules = [];
        const adjustIntervalRules = [];
        const executedScriptletKeys = new Set();
        let abortErrorSilenced = false;

        function parsePropsToMatchSpec(spec) {
            if (!spec || spec === '*') return null;
            const str = String(spec).trim();
            if (!str) return null;
            // 兼容 AdGuard prevent-fetch/xhr 的 'url:pattern method:GET' 与纯模式写法
            const urlTokenMatch = str.match(/(?:^|\s)url:(\S+)/i);
            if (urlTokenMatch) {
                return compileMatcher(urlTokenMatch[1]);
            }
            if (/\s(?:method|body|mode|credentials|headers):/i.test(str)) {
                const firstTok = str.split(/\s+/)[0];
                return firstTok ? compileMatcher(firstTok) : null;
            }
            return compileMatcher(str);
        }

        function matchesPreventFetchScriptlet(url) {
            if (preventFetchRules.length === 0 || !url) return false;
            for (let i = 0; i < preventFetchRules.length; i++) {
                if (preventFetchRules[i](url)) return true;
            }
            return false;
        }

        function matchesPreventXhrScriptlet(url) {
            if (preventXhrRules.length === 0 || !url) return false;
            for (let i = 0; i < preventXhrRules.length; i++) {
                if (preventXhrRules[i](url)) return true;
            }
            return false;
        }

        function matchesElementSrcScriptlet(tagName, url) {
            if (preventElementSrcRules.length === 0 || !url) return false;
            const upper = String(tagName || '').toUpperCase();
            for (let i = 0; i < preventElementSrcRules.length; i++) {
                const r = preventElementSrcRules[i];
                if (r.tag && r.tag !== '*' && r.tag !== upper) continue;
                if (r.match && r.match(url)) return true;
            }
            return false;
        }

        function ensureAbortErrorSilenced() {
            if (abortErrorSilenced) return;
            abortErrorSilenced = true;
            try {
                win.addEventListener('error', function(e) {
                    const msg = (e && e.message) || (e && e.error && e.error.message) || '';
                    if (String(msg).includes(ABORT_MAGIC)) {
                        e.preventDefault();
                        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                    }
                }, true);
                const prevOnError = win.onerror;
                win.onerror = function(msg, src, line, col, err) {
                    if (String(msg || '').includes(ABORT_MAGIC) || (err && String(err.message || '').includes(ABORT_MAGIC))) {
                        return true;
                    }
                    if (typeof prevOnError === 'function') {
                        return prevOnError.apply(this, arguments);
                    }
                    return false;
                };
            } catch (e) {}
        }

        function throwAbortError(label) {
            ensureAbortErrorSilenced();
            reportBlock('scriptlet_abort', label);
            throw new win.ReferenceError(ABORT_MAGIC);
        }

        // 支持深层点路径属性劫持（通过 getOwnPropertyDescriptor 安全探测，避免触发 AdGuard 已挂载的 getter）
        function hookPropertyChain(owner, chain, onLeaf) {
            if (!owner || !chain) return;
            const segments = chain.split('.').filter(Boolean);
            if (segments.length === 0) return;

            const attach = (obj, idx) => {
                if (!obj || (typeof obj !== 'object' && typeof obj !== 'function')) return;
                const prop = segments[idx];
                let desc = null;
                try {
                    desc = Object.getOwnPropertyDescriptor(obj, prop);
                } catch (e) {
                    return;
                }

                if (idx === segments.length - 1) {
                    // 若该属性已被其他扩展（如 AdGuard）挂载为不可配置或已带 getter，礼让不覆盖，避免冲突
                    if (desc && (desc.configurable === false || typeof desc.get === 'function')) return;
                    onLeaf(obj, prop, desc);
                    return;
                }

                if (desc && typeof desc.get === 'function') {
                    // 已有 getter（可能是 AdGuard 的拦截钩子），绝不直接读取 obj[prop] 以免触发对方中止异常
                    return;
                }
                const existing = desc && 'value' in desc ? desc.value : undefined;
                if (existing && (typeof existing === 'object' || typeof existing === 'function')) {
                    attach(existing, idx + 1);
                    return;
                }
                let holder = existing;
                try {
                    if (desc && desc.configurable === false) return;
                    Object.defineProperty(obj, prop, {
                        configurable: true,
                        enumerable: true,
                        get() { return holder; },
                        set(nextVal) {
                            holder = nextVal;
                            if (nextVal && (typeof nextVal === 'object' || typeof nextVal === 'function')) {
                                attach(nextVal, idx + 1);
                            }
                        }
                    });
                } catch (e) {}
            };
            attach(owner, 0);
        }

        function parseConstantValue(rawVal) {
            if (rawVal === undefined || rawVal === 'undefined') return undefined;
            if (rawVal === 'false') return false;
            if (rawVal === 'true') return true;
            if (rawVal === 'null') return null;
            if (rawVal === 'emptyObj') return {};
            if (rawVal === 'emptyArr') return [];
            if (rawVal === 'emptyStr' || rawVal === '') return '';
            if (rawVal === 'noopFunc') return function() {};
            if (rawVal === 'trueFunc') return function() { return true; };
            if (rawVal === 'falseFunc') return function() { return false; };
            if (rawVal === 'noopPromiseResolve') return function() { return Promise.resolve(); };
            if (rawVal === 'noopPromiseReject') return function() { return Promise.reject(); };
            if (/^-?\d+(\.\d+)?$/.test(rawVal)) return Number(rawVal);
            return rawVal;
        }

        const aelRules = [];
        let aelPatched = false;
        function ensureAelPatched() {
            if (aelPatched) return;
            aelPatched = true;
            try {
                const proto = (win.EventTarget && win.EventTarget.prototype) || win;
                const origAel = proto.addEventListener;
                if (typeof origAel !== 'function') return;
                proto.addEventListener = function(type, listener, options) {
                    if (!isBypassedOrInactive() && aelRules.length > 0 && listener) {
                        const typeStr = String(type || '');
                        // 绝不拦截自身通信事件与关键生命周期事件
                        if (
                            typeStr === 'DOMContentLoaded' || typeStr === 'error' ||
                            typeStr === eventBlockName || typeStr === eventBypassName || typeStr === eventUpdateConfigName
                        ) {
                            return origAel.apply(this, arguments);
                        }
                        let fnStr = null;
                        for (let i = 0; i < aelRules.length; i++) {
                            const r = aelRules[i];
                            if (r.typeMatch && !r.typeMatch(typeStr)) continue;
                            if (r.fnMatch) {
                                if (fnStr === null) {
                                    try {
                                        fnStr = typeof listener === 'function'
                                            ? Function.prototype.toString.call(listener)
                                            : String(listener.handleEvent || listener);
                                    } catch (e) { fnStr = ''; }
                                }
                                if (!r.fnMatch(fnStr)) continue;
                            }
                            console.warn(`[终极防御系统] Scriptlet prevent-addEventListener 拦截 -> ${typeStr}`);
                            reportBlock('scriptlet_ael', typeStr);
                            return;
                        }
                    }
                    return origAel.apply(this, arguments);
                };
            } catch (e) {}
        }

        const timeoutRules = [];
        let timeoutPatched = false;
        function ensureTimeoutPatched() {
            if (timeoutPatched) return;
            timeoutPatched = true;
            try {
                const origSetTimeout = win.setTimeout;
                win.setTimeout = function(cb, delay) {
                    if (!isBypassedOrInactive() && cb && (timeoutRules.length > 0 || adjustTimeoutRules.length > 0)) {
                        const cbStr = typeof cb === 'function' ? String(cb) : String(cb || '');
                        const dNum = Number(delay) || 0;
                        for (let i = 0; i < timeoutRules.length; i++) {
                            const r = timeoutRules[i];
                            if (r.cbMatch && !r.cbMatch(cbStr)) continue;
                            if (r.delayMatch && !r.delayMatch(dNum)) continue;
                            console.warn('[终极防御系统] Scriptlet prevent-setTimeout 拦截');
                            reportBlock('scriptlet_timeout', cbStr.slice(0, 80));
                            return origSetTimeout.call(win, function() {}, delay);
                        }
                        for (let i = 0; i < adjustTimeoutRules.length; i++) {
                            const r = adjustTimeoutRules[i];
                            if (r.cbMatch && !r.cbMatch(cbStr)) continue;
                            if (r.delayMatch && !r.delayMatch(dNum)) continue;
                            const args = Array.prototype.slice.call(arguments);
                            args[1] = Math.max(0, Math.round(dNum * r.boost));
                            return origSetTimeout.apply(this, args);
                        }
                    }
                    return origSetTimeout.apply(this, arguments);
                };
            } catch (e) {}
        }

        const intervalRules = [];
        let intervalPatched = false;
        function ensureIntervalPatched() {
            if (intervalPatched) return;
            intervalPatched = true;
            try {
                const origSetInterval = win.setInterval;
                win.setInterval = function(cb, delay) {
                    if (!isBypassedOrInactive() && cb && (intervalRules.length > 0 || adjustIntervalRules.length > 0)) {
                        const cbStr = typeof cb === 'function' ? String(cb) : String(cb || '');
                        const dNum = Number(delay) || 0;
                        for (let i = 0; i < intervalRules.length; i++) {
                            const r = intervalRules[i];
                            if (r.cbMatch && !r.cbMatch(cbStr)) continue;
                            if (r.delayMatch && !r.delayMatch(dNum)) continue;
                            console.warn('[终极防御系统] Scriptlet prevent-setInterval 拦截');
                            reportBlock('scriptlet_interval', cbStr.slice(0, 80));
                            return origSetInterval.call(win, function() {}, 86400000);
                        }
                        for (let i = 0; i < adjustIntervalRules.length; i++) {
                            const r = adjustIntervalRules[i];
                            if (r.cbMatch && !r.cbMatch(cbStr)) continue;
                            if (r.delayMatch && !r.delayMatch(dNum)) continue;
                            const args = Array.prototype.slice.call(arguments);
                            args[1] = Math.max(10, Math.round(dNum * r.boost));
                            return origSetInterval.apply(this, args);
                        }
                    }
                    return origSetInterval.apply(this, arguments);
                };
            } catch (e) {}
        }

        const evalRules = [];
        let evalPatched = false;
        function ensureEvalPatched() {
            if (evalPatched) return;
            evalPatched = true;
            try {
                const origEval = win.eval;
                win.eval = function(code) {
                    if (!isBypassedOrInactive() && evalRules.length > 0) {
                        const codeStr = String(code || '');
                        for (let i = 0; i < evalRules.length; i++) {
                            const r = evalRules[i];
                            if (!r.match || r.match(codeStr)) {
                                console.warn('[终极防御系统] Scriptlet noeval/prevent-eval-if 拦截');
                                reportBlock('scriptlet_eval', codeStr.slice(0, 80));
                                return undefined;
                            }
                        }
                    }
                    return origEval.apply(this, arguments);
                };
            } catch (e) {}
        }

        const jsonPruneRules = [];
        let jsonPrunePatched = false;
        function prunePathInObject(obj, pathStr) {
            if (!obj || typeof obj !== 'object') return false;
            const segs = pathStr.split('.').filter(Boolean);
            if (segs.length === 0) return false;
            let removed = false;
            const walk = (cur, idx) => {
                if (!cur || typeof cur !== 'object') return;
                const key = segs[idx];
                if (idx === segs.length - 1) {
                    if (Object.prototype.hasOwnProperty.call(cur, key)) {
                        delete cur[key];
                        removed = true;
                    }
                    return;
                }
                if (key === '[]' && Array.isArray(cur)) {
                    for (let i = 0; i < cur.length; i++) walk(cur[i], idx + 1);
                } else if (Object.prototype.hasOwnProperty.call(cur, key)) {
                    walk(cur[key], idx + 1);
                }
            };
            walk(obj, 0);
            return removed;
        }
        function applyJsonPrune(parsed) {
            if (!parsed || typeof parsed !== 'object' || isBypassedOrInactive()) return parsed;
            for (let i = 0; i < jsonPruneRules.length; i++) {
                const r = jsonPruneRules[i];
                let pruned = false;
                for (let j = 0; j < r.paths.length; j++) {
                    if (prunePathInObject(parsed, r.paths[j])) pruned = true;
                }
                if (pruned) reportBlock('scriptlet_json_prune', r.paths.join(','));
            }
            return parsed;
        }
        function ensureJsonPrunePatched() {
            if (jsonPrunePatched) return;
            jsonPrunePatched = true;
            try {
                if (win.JSON && typeof win.JSON.parse === 'function') {
                    const origParse = win.JSON.parse;
                    win.JSON.parse = function() {
                        const res = origParse.apply(this, arguments);
                        return applyJsonPrune(res);
                    };
                }
                if (win.Response && win.Response.prototype && typeof win.Response.prototype.json === 'function') {
                    const origRespJson = win.Response.prototype.json;
                    win.Response.prototype.json = function() {
                        return origRespJson.apply(this, arguments).then(applyJsonPrune);
                    };
                }
            } catch (e) {}
        }

        const domCleanupScriptlets = [];
        function runDomCleanupScriptlets() {
            if (isBypassedOrInactive() || domCleanupScriptlets.length === 0 || !doc.querySelectorAll) return;
            for (let i = 0; i < domCleanupScriptlets.length; i++) {
                const rule = domCleanupScriptlets[i];
                try {
                    const sel = rule.selector || (rule.type === 'attr'
                        ? rule.tokens.map(a => `[${a}]`).join(',')
                        : rule.tokens.map(c => `.${c}`).join(','));
                    if (!sel) continue;
                    const els = doc.querySelectorAll(sel);
                    const limit = Math.min(els.length, 100);
                    for (let j = 0; j < limit; j++) {
                        const el = els[j];
                        for (let k = 0; k < rule.tokens.length; k++) {
                            const tok = rule.tokens[k];
                            if (rule.type === 'attr' && el.hasAttribute && el.hasAttribute(tok)) {
                                el.removeAttribute(tok);
                                reportBlock('scriptlet_remove_attr', tok);
                            } else if (rule.type === 'class' && el.classList && el.classList.contains(tok)) {
                                el.classList.remove(tok);
                                reportBlock('scriptlet_remove_class', tok);
                            }
                        }
                    }
                } catch (e) {}
            }
        }

        function compileDelayMatcher(delayArg) {
            if (!delayArg || delayArg === '*') return null;
            const negated = delayArg.startsWith('!');
            const num = parseInt(negated ? delayArg.slice(1) : delayArg, 10);
            if (isNaN(num)) return null;
            return (actual) => negated ? actual !== num : actual === num;
        }

        function executeScriptlet(entry) {
            if (!Array.isArray(entry) || entry.length === 0) return;
            const sig = JSON.stringify(entry);
            if (executedScriptletKeys.has(sig)) return;
            executedScriptletKeys.add(sig);

            const [name, arg0, arg1, arg2] = entry;
            try {
                if (name === 'abort-on-property-read' && arg0) {
                    hookPropertyChain(win, arg0, (obj, prop) => {
                        try {
                            Object.defineProperty(obj, prop, {
                                configurable: true,
                                get() {
                                    if (!isBypassedOrInactive()) throwAbortError(`aopr:${arg0}`);
                                    return undefined;
                                },
                                set() {}
                            });
                        } catch (e) {}
                    });
                } else if (name === 'abort-on-property-write' && arg0) {
                    hookPropertyChain(win, arg0, (obj, prop, desc) => {
                        let val = (desc && 'value' in desc) ? desc.value : undefined;
                        try {
                            Object.defineProperty(obj, prop, {
                                configurable: true,
                                get() { return val; },
                                set(v) {
                                    if (!isBypassedOrInactive()) throwAbortError(`aopw:${arg0}`);
                                    val = v;
                                }
                            });
                        } catch (e) {}
                    });
                } else if (name === 'abort-current-inline-script' && arg0) {
                    const searchMatch = arg1 ? compileMatcher(arg1) : null;
                    hookPropertyChain(win, arg0, (obj, prop, desc) => {
                        let val = (desc && 'value' in desc) ? desc.value : undefined;
                        try {
                            Object.defineProperty(obj, prop, {
                                configurable: true,
                                get() {
                                    const cs = doc.currentScript;
                                    if (!isBypassedOrInactive() && cs && (!searchMatch || searchMatch(cs.textContent || ''))) {
                                        throwAbortError(`acis:${arg0}`);
                                    }
                                    return val;
                                },
                                set(v) { val = v; }
                            });
                        } catch (e) {}
                    });
                } else if (name === 'set-constant' && arg0) {
                    const constVal = parseConstantValue(arg1);
                    hookPropertyChain(win, arg0, (obj, prop) => {
                        try {
                            Object.defineProperty(obj, prop, {
                                configurable: true,
                                enumerable: true,
                                get() { return constVal; },
                                set() {}
                            });
                        } catch (e) {}
                    });
                } else if (name === 'prevent-addEventListener' && arg0 && arg1 && arg0 !== '*' && arg1 !== '*') {
                    // 安全要求：必须同时具备事件名和回调特征，绝不误杀整页所有 click 监听
                    aelRules.push({
                        typeMatch: compileMatcher(arg0),
                        fnMatch: compileMatcher(arg1)
                    });
                    ensureAelPatched();
                } else if (name === 'prevent-setTimeout' && arg0 && arg0 !== '*') {
                    timeoutRules.push({
                        cbMatch: compileMatcher(arg0),
                        delayMatch: compileDelayMatcher(arg1)
                    });
                    ensureTimeoutPatched();
                } else if (name === 'prevent-setInterval' && arg0 && arg0 !== '*') {
                    intervalRules.push({
                        cbMatch: compileMatcher(arg0),
                        delayMatch: compileDelayMatcher(arg1)
                    });
                    ensureIntervalPatched();
                } else if (name === 'adjust-setTimeout' && arg0 && arg0 !== '*') {
                    const boostNum = parseFloat(arg2);
                    const boost = (!isNaN(boostNum) && boostNum > 0) ? boostNum : 0.05;
                    adjustTimeoutRules.push({
                        cbMatch: compileMatcher(arg0),
                        delayMatch: compileDelayMatcher(arg1),
                        boost
                    });
                    ensureTimeoutPatched();
                } else if (name === 'adjust-setInterval' && arg0 && arg0 !== '*') {
                    const boostNum = parseFloat(arg2);
                    const boost = (!isNaN(boostNum) && boostNum > 0) ? boostNum : 0.05;
                    adjustIntervalRules.push({
                        cbMatch: compileMatcher(arg0),
                        delayMatch: compileDelayMatcher(arg1),
                        boost
                    });
                    ensureIntervalPatched();
                } else if (name === 'prevent-fetch' && arg0 && arg0 !== '*') {
                    const m = parsePropsToMatchSpec(arg0);
                    if (m) preventFetchRules.push(m);
                } else if (name === 'prevent-xhr' && arg0 && arg0 !== '*') {
                    const m = parsePropsToMatchSpec(arg0);
                    if (m) preventXhrRules.push(m);
                } else if (name === 'prevent-element-src-loading' && arg0 && arg1) {
                    const m = compileMatcher(arg1);
                    if (m) {
                        preventElementSrcRules.push({
                            tag: String(arg0).trim().toUpperCase(),
                            match: m
                        });
                    }
                } else if (name === 'prevent-window-open') {
                    const pat = arg0 ? compileMatcher(arg0) : () => true;
                    if (pat) preventWindowOpenPatterns.push(pat);
                } else if (name === 'noeval') {
                    evalRules.push({ match: null });
                    ensureEvalPatched();
                } else if (name === 'prevent-eval-if' && arg0) {
                    evalRules.push({ match: compileMatcher(arg0) });
                    ensureEvalPatched();
                } else if (name === 'remove-attr' && arg0) {
                    const tokens = arg0.split('|').map(s => s.trim()).filter(Boolean);
                    if (tokens.length > 0) domCleanupScriptlets.push({ type: 'attr', tokens, selector: arg1 || '' });
                } else if (name === 'remove-class' && arg0) {
                    const tokens = arg0.split('|').map(s => s.trim()).filter(Boolean);
                    if (tokens.length > 0) domCleanupScriptlets.push({ type: 'class', tokens, selector: arg1 || '' });
                } else if (name === 'json-prune' && arg0) {
                    const paths = arg0.split(/\s+/).map(s => s.trim()).filter(Boolean);
                    if (paths.length > 0) {
                        jsonPruneRules.push({ paths });
                        ensureJsonPrunePatched();
                    }
                }
            } catch (e) {}
        }

        function executeScriptletList(list) {
            if (!Array.isArray(list) || list.length === 0) return;
            for (let i = 0; i < list.length; i++) {
                executeScriptlet(list[i]);
            }
        }
        executeScriptletList(config && config.scriptlets);

        // ==========================================
        // [module] core/ext_css.js
        // ==========================================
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

        // ==========================================
        // [module] core/api_freeze.js
        // ==========================================
        // 底层 API 冻结：window.open、同步 iframe 借壳弹窗、动态 src、fetch/XHR/beacon 与 a.click()
        function createFakeWindowProxy() {
            return new win.Proxy({}, {
                get: function(t, prop) {
                    if (prop === 'closed') return true;
                    return function() {};
                }
            });
        }

        // --- 1. 底层 API 绝对冻结 (window.open) ---
        const originalWindowOpen = win.open;
        const hijackedOpen = function(url, target, features) {
            const targetUrl = url || 'about:blank';

            if (isBypassedOrInactive()) {
                return originalWindowOpen.apply(this, arguments);
            }

            for (let i = 0; i < preventWindowOpenPatterns.length; i++) {
                if (preventWindowOpenPatterns[i](targetUrl)) {
                    console.warn(`[终极防御系统] Scriptlet prevent-window-open 拦截 -> ${targetUrl}`);
                    reportBlock('scriptlet_window_open', targetUrl);
                    return createFakeWindowProxy();
                }
            }

            if (isCrossDomain(targetUrl) || isAdBlockedUrl(targetUrl, 'popup')) {
                console.warn(`[终极防御系统] 成功物理隔离跨站/广告弹窗 -> ${targetUrl}`);
                reportBlock('window_open_cross', targetUrl);
                return createFakeWindowProxy();
            }

            if (target === '_self' || target === '_top' || target === '_parent') {
                return originalWindowOpen.apply(this, arguments);
            }

            console.warn(`[终极防御系统] 成功拦截同站未知的 window.open 弹窗 -> ${targetUrl}`);
            reportBlock('window_open_popup', targetUrl);
            return createFakeWindowProxy();
        };

        // 采用 configurable: true + 空 setter：既能静默免疫页面脚本覆盖 window.open，
        // 又不会像 configurable: false 那样导致 AdGuard 插件的 prevent-window-open 抛出 TypeError
        try {
            Object.defineProperty(win, 'open', {
                configurable: true,
                enumerable: true,
                get() { return hijackedOpen; },
                set() {}
            });
        } catch (e) {
            try { win.open = hijackedOpen; } catch (err) {}
        }

        // --- 1.5 同步冻结新建同源 iframe 的 contentWindow.open + 动态脚本/框架/图片 src 拦截 ---
        function freezeContentWindow(cw) {
            if (!cw) return;
            try {
                if (cw.open !== hijackedOpen) {
                    Object.defineProperty(cw, 'open', {
                        configurable: true,
                        enumerable: true,
                        get() { return hijackedOpen; },
                        set() {}
                    });
                }
            } catch (e) {}
        }

        function freezeIframeElement(iframeEl) {
            if (!iframeEl || iframeEl.tagName !== 'IFRAME') return;
            try {
                freezeContentWindow(iframeEl.contentWindow);
            } catch (e) {}
        }

        function patchElementSrcSetter(proto, tagLabel) {
            if (!proto) return;
            const kind = tagLabel === 'img' ? 'image' : 'general';
            const upperTag = tagLabel.toUpperCase();
            try {
                const desc = Object.getOwnPropertyDescriptor(proto, 'src');
                if (desc && typeof desc.set === 'function' && desc.configurable) {
                    Object.defineProperty(proto, 'src', {
                        configurable: true,
                        enumerable: desc.enumerable,
                        get: desc.get,
                        set: function(val) {
                            if (
                                enableAdGuardNet &&
                                !isBypassedOrInactive() &&
                                typeof val === 'string' &&
                                (isAdBlockedUrl(val, kind) || matchesElementSrcScriptlet(upperTag, val))
                            ) {
                                console.warn(`[终极防御系统] AdGuard 规则拦截动态 ${tagLabel}.src -> ${val}`);
                                reportBlock('adguard_src', val);
                                return;
                            }
                            return desc.set.call(this, val);
                        }
                    });
                }
            } catch (e) {}
        }

        try {
            const iframeProto = win.HTMLIFrameElement && win.HTMLIFrameElement.prototype;
            if (iframeProto) {
                const cwDesc = Object.getOwnPropertyDescriptor(iframeProto, 'contentWindow');
                if (cwDesc && typeof cwDesc.get === 'function' && cwDesc.configurable) {
                    Object.defineProperty(iframeProto, 'contentWindow', {
                        configurable: true,
                        enumerable: cwDesc.enumerable,
                        get: function() {
                            const cw = cwDesc.get.call(this);
                            freezeContentWindow(cw);
                            return cw;
                        }
                    });
                }
                const cdDesc = Object.getOwnPropertyDescriptor(iframeProto, 'contentDocument');
                if (cdDesc && typeof cdDesc.get === 'function' && cdDesc.configurable) {
                    Object.defineProperty(iframeProto, 'contentDocument', {
                        configurable: true,
                        enumerable: cdDesc.enumerable,
                        get: function() {
                            const cd = cdDesc.get.call(this);
                            if (cd) {
                                try { freezeContentWindow(cd.defaultView); } catch (e) {}
                            }
                            return cd;
                        }
                    });
                }
                // iframe contentWindow / contentDocument 同步防借壳始终启用；src 劫持按需延迟挂载
            }
        } catch (e) {}

        // 按需挂载 AdGuard 网络与动态资源钩子：仅当内置 AdGuard 生效时才挂载，外部 AdGuard 开启时零钩子冲突
        let adGuardNetHooksPatched = false;
        function ensureAdGuardNetHooksPatched() {
            if (adGuardNetHooksPatched || !enableAdGuardNet) return;
            adGuardNetHooksPatched = true;

            try {
                patchElementSrcSetter(win.HTMLIFrameElement && win.HTMLIFrameElement.prototype, 'iframe');
                patchElementSrcSetter(win.HTMLScriptElement && win.HTMLScriptElement.prototype, 'script');
                patchElementSrcSetter(win.HTMLImageElement && win.HTMLImageElement.prototype, 'img');
            } catch (e) {}

            try {
                const elemProto = win.Element && win.Element.prototype;
                if (elemProto && typeof elemProto.setAttribute === 'function') {
                    const origSetAttr = elemProto.setAttribute;
                    elemProto.setAttribute = function(name, value) {
                        if (
                            enableAdGuardNet &&
                            !isBypassedOrInactive() &&
                            typeof name === 'string' &&
                            typeof value === 'string'
                        ) {
                            const lowerName = name.toLowerCase();
                            const tag = this.tagName;
                            if (
                                (lowerName === 'src' && (tag === 'SCRIPT' || tag === 'IFRAME' || tag === 'IMG')) ||
                                (lowerName === 'href' && tag === 'LINK')
                            ) {
                                const kind = tag === 'IMG' ? 'image' : 'general';
                                if (isAdBlockedUrl(value, kind) || matchesElementSrcScriptlet(tag, value)) {
                                    console.warn(`[终极防御系统] AdGuard 规则拦截 ${tag} setAttribute(${lowerName}) -> ${value}`);
                                    reportBlock('adguard_attr_src', value);
                                    return;
                                }
                            }
                        }
                        return origSetAttr.apply(this, arguments);
                    };
                }
            } catch (e) {}

            // --- 1.6 AdGuard 页面层网络请求拦截 (fetch / XHR / sendBeacon) ---
            try {
                if (typeof win.fetch === 'function') {
                    const origFetch = win.fetch;
                    win.fetch = function(input, init) {
                        if (enableAdGuardNet && !isBypassedOrInactive()) {
                            const reqUrl = typeof input === 'string' ? input : (input && input.url);
                            if (reqUrl) {
                                if (matchesPreventFetchScriptlet(reqUrl, init)) {
                                    console.warn(`[终极防御系统] Scriptlet prevent-fetch 拦截 -> ${reqUrl}`);
                                    reportBlock('scriptlet_fetch', reqUrl);
                                    if (typeof win.Response === 'function') {
                                        return win.Promise.resolve(new win.Response('', { status: 200, statusText: 'OK' }));
                                    }
                                    return win.Promise.resolve({ ok: true, status: 200, text: () => win.Promise.resolve(''), json: () => win.Promise.resolve({}) });
                                }
                                if (isAdBlockedUrl(reqUrl, 'general')) {
                                    console.warn(`[终极防御系统] AdGuard 规则拦截 fetch -> ${reqUrl}`);
                                    reportBlock('adguard_fetch', reqUrl);
                                    return win.Promise.reject(new win.TypeError('Blocked by ad_kill AdGuard filter'));
                                }
                            }
                        }
                        return origFetch.apply(this, arguments);
                    };
                }
            } catch (e) {}

            try {
                const xhrProto = win.XMLHttpRequest && win.XMLHttpRequest.prototype;
                if (xhrProto && typeof xhrProto.open === 'function' && typeof xhrProto.send === 'function') {
                    const origXhrOpen = xhrProto.open;
                    const origXhrSend = xhrProto.send;
                    xhrProto.open = function(method, url) {
                        this.__adKillBlockedUrl = '';
                        this.__adKillPreventXhrUrl = '';
                        if (enableAdGuardNet && !isBypassedOrInactive() && typeof url === 'string') {
                            if (matchesPreventXhrScriptlet(url, method)) {
                                this.__adKillPreventXhrUrl = url;
                            } else if (isAdBlockedUrl(url, 'general')) {
                                this.__adKillBlockedUrl = url;
                            }
                        }
                        return origXhrOpen.apply(this, arguments);
                    };
                    xhrProto.send = function() {
                        if (enableAdGuardNet && !isBypassedOrInactive()) {
                            if (this.__adKillPreventXhrUrl) {
                                const blockedUrl = this.__adKillPreventXhrUrl;
                                console.warn(`[终极防御系统] Scriptlet prevent-xhr 拦截 -> ${blockedUrl}`);
                                reportBlock('scriptlet_xhr', blockedUrl);
                                try {
                                    Object.defineProperty(this, 'readyState', { configurable: true, value: 4 });
                                    Object.defineProperty(this, 'status', { configurable: true, value: 200 });
                                    Object.defineProperty(this, 'responseText', { configurable: true, value: '' });
                                    Object.defineProperty(this, 'response', { configurable: true, value: '' });
                                } catch (e) {}
                                try { if (typeof this.onreadystatechange === 'function') this.onreadystatechange(new win.Event('readystatechange')); } catch (e) {}
                                try { if (typeof this.onload === 'function') this.onload(new win.Event('load')); } catch (e) {}
                                return;
                            }
                            if (this.__adKillBlockedUrl) {
                                const blockedUrl = this.__adKillBlockedUrl;
                                console.warn(`[终极防御系统] AdGuard 规则拦截 XHR -> ${blockedUrl}`);
                                reportBlock('adguard_xhr', blockedUrl);
                                try {
                                    if (typeof this.onerror === 'function') this.onerror(new win.Event('error'));
                                } catch (e) {}
                                return;
                            }
                        }
                        return origXhrSend.apply(this, arguments);
                    };
                }
            } catch (e) {}

            try {
                if (win.navigator && typeof win.navigator.sendBeacon === 'function') {
                    const origBeacon = win.navigator.sendBeacon.bind(win.navigator);
                    win.navigator.sendBeacon = function(url, data) {
                        if (enableAdGuardNet && !isBypassedOrInactive() && typeof url === 'string' && isAdBlockedUrl(url, 'general')) {
                            console.warn(`[终极防御系统] AdGuard 规则拦截 sendBeacon -> ${url}`);
                            reportBlock('adguard_beacon', url);
                            return true;
                        }
                        return origBeacon(url, data);
                    };
                }
            } catch (e) {}
        }

        if (enableAdGuardNet) {
            ensureAdGuardNetHooksPatched();
        }

        // --- 2. 程序触发的 a.click() 拦截 ---
        try {
            const anchorProto = win.HTMLAnchorElement && win.HTMLAnchorElement.prototype;
            if (anchorProto && typeof anchorProto.click === 'function') {
                const originalAnchorClick = anchorProto.click;
                anchorProto.click = function() {
                    const target = this.getAttribute ? this.getAttribute('target') : '';
                    const href = this.href || '';

                    if (!isBypassedOrInactive()) {
                        const isDownload = Boolean(this.hasAttribute && this.hasAttribute('download'));
                        const isHttpLike = /^https?:/i.test(href);
                        const isGhostPopup = !isDownload && isHttpLike && (target === '_blank' || !target) && !doc.contains(this);
                        const isCrossClick = isCrossDomain(href) || isAdBlockedUrl(href, 'popup');
                        const isSubframeBlank = isCrossOriginSubframe && target === '_blank';

                        if (isGhostPopup || isCrossClick || isSubframeBlank) {
                            console.warn(`[终极防御系统] 成功拦截程序触发的 a.click() -> ${href}`);
                            reportBlock('anchor_click', href);
                            return;
                        }
                    }
                    return originalAnchorClick.apply(this, arguments);
                };
            }
        } catch (e) {}

        // ==========================================
        // [module] core/dom_defense.js
        // ==========================================
        // DOM 防御：节流透明遮罩层粉碎、meta refresh、静态广告清扫、点击/表单/Navigation API 净化
        const OVERLAY_CANDIDATE_TAGS = new Set(['A', 'DIV', 'INS', 'SECTION']);
        const PROTECTED_TAGS = new Set([
            'HTML', 'HEAD', 'BODY', 'VIDEO', 'AUDIO', 'CANVAS',
            'IFRAME', 'SVG', 'SCRIPT', 'STYLE', 'LINK', 'META'
        ]);

        function isTransparentBg(bg) {
            if (!bg || bg === 'transparent') return true;
            const match = bg.match(/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*[,/]\s*([\d.]+))?\s*\)$/i);
            if (match && match[1] !== undefined) {
                return parseFloat(match[1]) < 0.05;
            }
            return false;
        }

        // 保护播放器交互层、AdGuard 手动元素选框、验证码与正常弹窗，防止误删导致视频无法播放或点击失效
        const SAFE_OVERLAY_HINT_RE = /adguard|ag-assistant|player|video|plyr|vjs-|jw-|dplayer|artplayer|xgplayer|ckplayer|controls|subtitle|danmaku|captcha|turnstile|recaptcha|hcaptcha|modal|dialog/i;

        function isProtectedUiElement(node) {
            // 保护挂载了 Shadow DOM 的容器（如外部 AdGuard 元素选框/助手或现代播放器控制壳）
            if (node.shadowRoot) return true;
            const idStr = typeof node.id === 'string' ? node.id : '';
            const clsStr = typeof node.className === 'string' ? node.className : '';
            if ((idStr && SAFE_OVERLAY_HINT_RE.test(idStr)) || (clsStr && SAFE_OVERLAY_HINT_RE.test(clsStr))) {
                return true;
            }
            // 若非 <a> 的 <div> 与 <video> 同处一个父容器，大概率是播放器的点击暂停/全屏热区，放行
            if (node.tagName !== 'A' && node.parentElement && node.parentElement.querySelector) {
                try {
                    if (node.parentElement.querySelector('video, audio')) return true;
                } catch (e) {}
            }
            return false;
        }

        function isSuspiciousOverlay(node, vw, vh) {
            if (!node || node.nodeType !== win.Node.ELEMENT_NODE) return false;
            if (!OVERLAY_CANDIDATE_TAGS.has(node.tagName) || PROTECTED_TAGS.has(node.tagName)) return false;
            if (node.isConnected === false) return false;
            if (isProtectedUiElement(node)) return false;
            if (node.querySelector && node.querySelector('video, audio, iframe, canvas, input, textarea')) {
                return false;
            }

            const style = win.getComputedStyle(node);
            if (!style || style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
                return false;
            }

            if (style.position !== 'absolute' && style.position !== 'fixed') return false;
            const zIndex = parseInt(style.zIndex, 10);
            // 保持 > 9999 高阈值，避免误伤常规播放器内部 z-index: 999~1000 的控制层
            if (isNaN(zIndex) || zIndex <= 9999) return false;

            const rect = node.getBoundingClientRect();
            if (rect.width < vw * 0.8 || rect.height < vh * 0.8) return false;

            const opacity = parseFloat(style.opacity);
            const noBgImage = !style.backgroundImage || style.backgroundImage === 'none';
            const transparentBg = noBgImage && isTransparentBg(style.backgroundColor);

            if ((!isNaN(opacity) && opacity < 0.1) || transparentBg) {
                const textLen = (node.textContent || '').trim().length;
                if (textLen <= 20) {
                    return true;
                }
            }
            return false;
        }

        function checkMetaRefresh(metaNode) {
            if (!metaNode || metaNode.tagName !== 'META' || isBypassedOrInactive()) return;
            const httpEquiv = (metaNode.getAttribute && metaNode.getAttribute('http-equiv')) || '';
            if (httpEquiv.toLowerCase() !== 'refresh') return;
            const content = (metaNode.getAttribute && metaNode.getAttribute('content')) || '';
            const match = content.match(/url\s*=\s*['"]?([^'"\s;]+)['"]?/i);
            if (match && match[1] && (isCrossDomain(match[1]) || isAdBlockedUrl(match[1]))) {
                console.warn(`[终极防御系统] 拦截并移除跨站 meta refresh 重定向 -> ${match[1]}`);
                metaNode.remove();
                reportBlock('meta_refresh', match[1]);
            }
        }

        function hideAdElementReversibly(el) {
            if (!el || el.__adKillExtHidden) return false;
            el.__adKillExtHidden = true;
            try {
                if (el.style && el.style.setProperty) {
                    el.style.setProperty('display', 'none', 'important');
                } else if (el.style) {
                    el.style.display = 'none';
                } else {
                    el.remove();
                    return true;
                }
                extHiddenElements.push(el);
                return true;
            } catch (e) {
                return false;
            }
        }

        function getImgCandidateUrls(node) {
            const out = [];
            const directSrc = (node.getAttribute && node.getAttribute('src')) || node.src || '';
            if (directSrc) out.push(directSrc);
            if (node.getAttribute) {
                const lazyAttrs = ['data-src', 'data-original', 'data-lazy-src'];
                for (let i = 0; i < lazyAttrs.length; i++) {
                    const v = node.getAttribute(lazyAttrs[i]);
                    if (v && !out.includes(v)) out.push(v);
                }
            }
            return out;
        }

        function collapseEmptyAdAnchorWrapper(parentEl) {
            if (!parentEl || parentEl.tagName !== 'A' || parentEl.__adKillExtHidden) return;
            if (parentEl.querySelector && parentEl.querySelector('video, audio, input, textarea, img')) return;
            const textLen = (parentEl.textContent || '').trim().length;
            if (textLen <= 20) {
                hideAdElementReversibly(parentEl);
            }
        }

        function checkAdResourceNode(node) {
            if (!node || !enableAdGuardNet || isBypassedOrInactive()) return false;
            const tag = node.tagName;
            if (tag === 'SCRIPT' || tag === 'IFRAME') {
                const src = (node.getAttribute && node.getAttribute('src')) || node.src || '';
                if (src && (isAdBlockedUrl(src, 'general') || matchesElementSrcScriptlet(tag, src))) {
                    console.warn(`[终极防御系统] AdGuard 规则移除广告 ${tag} -> ${src}`);
                    node.remove();
                    reportBlock('adguard_dom_el', src);
                    return true;
                }
                return false;
            }
            if (tag === 'IMG') {
                const urls = getImgCandidateUrls(node);
                for (let i = 0; i < urls.length; i++) {
                    const u = urls[i];
                    if (isAdBlockedUrl(u, 'image') || matchesElementSrcScriptlet('IMG', u)) {
                        const parentEl = node.parentElement;
                        console.warn(`[终极防御系统] AdGuard 规则移除广告 IMG -> ${u}`);
                        node.remove();
                        collapseEmptyAdAnchorWrapper(parentEl);
                        reportBlock('adguard_dom_img', u);
                        return true;
                    }
                }
                return false;
            }
            // 清扫指向广告/弹窗域名的静态图片横幅链接
            if (tag === 'A' && !node.__adKillExtHidden) {
                const href = node.href || (node.getAttribute && node.getAttribute('href')) || '';
                if (href && isAdBlockedUrl(href, 'popup')) {
                    if (node.querySelector && node.querySelector('video, audio, input, textarea')) return false;
                    const textLen = (node.textContent || '').trim().length;
                    if (textLen <= 50) {
                        if (hideAdElementReversibly(node)) {
                            console.warn(`[终极防御系统] AdGuard 规则隐藏广告横幅链接 -> ${href}`);
                            reportBlock('adguard_ad_link', href);
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        const pendingOverlayNodes = new Set();
        let overlayFlushTimer = null;

        function flushOverlayScan() {
            overlayFlushTimer = null;
            if (isBypassedOrInactive() || pendingOverlayNodes.size === 0) {
                pendingOverlayNodes.clear();
                return;
            }
            const vw = win.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 0;
            const vh = win.innerHeight || (doc.documentElement && doc.documentElement.clientHeight) || 0;
            if (vw <= 0 || vh <= 0) {
                pendingOverlayNodes.clear();
                return;
            }

            const batch = [];
            for (const node of pendingOverlayNodes) {
                pendingOverlayNodes.delete(node);
                batch.push(node);
                if (batch.length >= 40) break;
            }

            const toRemove = [];
            for (let i = 0; i < batch.length; i++) {
                if (isSuspiciousOverlay(batch[i], vw, vh)) {
                    toRemove.push(batch[i]);
                }
            }

            for (let i = 0; i < toRemove.length; i++) {
                const el = toRemove[i];
                if (el.isConnected !== false) {
                    console.warn('[终极防御系统] 发现并粉碎全屏透明点击陷阱(Overlay)!', el);
                    el.remove();
                    reportBlock('overlay', el.href || el.tagName);
                }
            }

            if (pendingOverlayNodes.size > 0) {
                scheduleOverlayFlush();
            }
        }

        function scheduleOverlayFlush() {
            if (overlayFlushTimer !== null) return;
            overlayFlushTimer = nativeSetTimeout(flushOverlayScan, 150);
        }

        function enqueueOverlayCandidate(node) {
            if (!node || node.nodeType !== win.Node.ELEMENT_NODE) return;
            if (OVERLAY_CANDIDATE_TAGS.has(node.tagName)) {
                pendingOverlayNodes.add(node);
                scheduleOverlayFlush();
            }
        }

        function handleAddedNodeFast(root) {
            if (!root || root.nodeType !== win.Node.ELEMENT_NODE) return;
            if (root.tagName === 'META') {
                checkMetaRefresh(root);
                return;
            }
            if (checkAdResourceNode(root)) return;
            if (root.tagName === 'IFRAME') {
                freezeIframeElement(root);
            }
            enqueueOverlayCandidate(root);

            if (root.querySelectorAll) {
                const metas = root.querySelectorAll('meta[http-equiv]');
                for (let i = 0; i < metas.length; i++) checkMetaRefresh(metas[i]);

                const resources = root.querySelectorAll('script[src], iframe, img[src], img[data-src], img[data-original], img[data-lazy-src], a[href]');
                const resLimit = Math.min(resources.length, 400);
                for (let i = 0; i < resLimit; i++) {
                    const r = resources[i];
                    if (!checkAdResourceNode(r) && r.tagName === 'IFRAME') {
                        freezeIframeElement(r);
                    }
                }

                const candidates = root.querySelectorAll('a, div, ins');
                const candLimit = Math.min(candidates.length, 80);
                for (let i = 0; i < candLimit; i++) {
                    enqueueOverlayCandidate(candidates[i]);
                }
            }
        }

        let delayedSweepTimer = null;
        function scheduleDelayedAdSweep() {
            if (!enableAdGuardNet || delayedSweepTimer !== null) return;
            delayedSweepTimer = nativeSetTimeout(() => {
                delayedSweepTimer = null;
                sweepStaticAdNodes(true);
            }, 900);
        }

        // DOM 就绪或热激活 AdGuard 规则后全页清扫静态与延迟渲染广告（不再 200 节点截断，完整覆盖视频下方广告区）
        function sweepStaticAdNodes(isFollowUp) {
            if (isBypassedOrInactive()) return;
            if (doc.head) {
                const metas = doc.head.querySelectorAll('meta[http-equiv]');
                for (let i = 0; i < metas.length; i++) checkMetaRefresh(metas[i]);
            }
            if (doc.body && doc.body.querySelectorAll) {
                if (enableAdGuardNet) {
                    const adNodes = doc.body.querySelectorAll('iframe[src], img[src], img[data-src], img[data-original], img[data-lazy-src], a[href]');
                    const adLim = Math.min(adNodes.length, 3000);
                    for (let i = 0; i < adLim; i++) {
                        checkAdResourceNode(adNodes[i]);
                    }
                }
                const candidates = doc.body.querySelectorAll('a, div, ins');
                const lim = Math.min(candidates.length, 300);
                for (let i = 0; i < lim; i++) {
                    enqueueOverlayCandidate(candidates[i]);
                }
            }
            runExtCssSweep();
            runDomCleanupScriptlets();
            if (!isFollowUp && enableAdGuardNet) {
                scheduleDelayedAdSweep();
            }
        }

        try {
            const observer = new win.MutationObserver((mutations) => {
                if (isBypassedOrInactive()) return;
                let sawAddedNodes = false;
                for (let i = 0; i < mutations.length; i++) {
                    const mutation = mutations[i];
                    if (mutation.type === 'attributes') {
                        const target = mutation.target;
                        if (!target || target.nodeType !== win.Node.ELEMENT_NODE) continue;
                        const attrName = mutation.attributeName;
                        if (target.tagName === 'META') {
                            checkMetaRefresh(target);
                        } else if (attrName === 'src' || attrName === 'href' || attrName === 'data-src') {
                            checkAdResourceNode(target);
                        } else if (OVERLAY_CANDIDATE_TAGS.has(target.tagName)) {
                            enqueueOverlayCandidate(target);
                        }
                        continue;
                    }
                    if (mutation.addedNodes.length > 0) sawAddedNodes = true;
                    for (let j = 0; j < mutation.addedNodes.length; j++) {
                        handleAddedNodeFast(mutation.addedNodes[j]);
                    }
                }
                if (sawAddedNodes) {
                    scheduleExtCssSweep();
                }
            });

            const startObserver = () => {
                if (doc.documentElement) {
                    observer.observe(doc.documentElement, {
                        childList: true,
                        subtree: true,
                        attributes: true,
                        attributeFilter: ['style', 'class', 'content', 'src', 'href', 'data-src']
                    });
                } else {
                    win.requestAnimationFrame(startObserver);
                }
            };
            startObserver();

            doc.addEventListener('DOMContentLoaded', () => sweepStaticAdNodes(false), { once: true });
        } catch (e) {}

        // --- 4. 全局点击事件极度净化 ---
        doc.addEventListener('click', function(event) {
            if (isBypassedOrInactive()) return;

            let target = event.target;
            while (target && target.tagName !== 'A' && target !== doc.body) {
                target = target.parentElement;
            }

            if (target && target.tagName === 'A') {
                const href = target.href || '';
                const linkTarget = target.getAttribute ? target.getAttribute('target') : '';

                if (isCrossDomain(href) || isAdBlockedUrl(href, 'popup')) {
                    event.preventDefault();
                    event.stopPropagation();
                    console.warn(`[终极防御系统] 拦截到跨站/广告点击重定向 -> ${href}`);
                    reportBlock('click_cross', href);
                    return;
                }

                // 在跨域内嵌框架(如播放器 iframe)中，仅拦截真实 http/https 的左键新标签页跳转，不误伤 # / javascript: 按钮
                const rawHrefAttr = (target.getAttribute && target.getAttribute('href')) || '';
                const isRealHttpLink = /^https?:/i.test(href) && rawHrefAttr !== '#' && !rawHrefAttr.startsWith('javascript:');
                if (isCrossOriginSubframe && linkTarget === '_blank' && isRealHttpLink && (event.button === 0 || event.isTrusted === false)) {
                    event.preventDefault();
                    event.stopPropagation();
                    console.warn(`[终极防御系统] 拦截到内嵌框架新标签页中转跳转 -> ${href}`);
                    reportBlock('iframe_blank_click', href);
                }
            }
        }, true);

        // --- 5. 全局表单提交重定向净化 ---
        doc.addEventListener('submit', function(event) {
            if (isBypassedOrInactive()) return;

            const target = event.target;
            if (target && target.tagName === 'FORM') {
                const action = target.action || win.location.href;
                if (isCrossDomain(action) || isAdBlockedUrl(action, 'popup')) {
                    event.preventDefault();
                    event.stopPropagation();
                    console.warn(`[终极防御系统] 拦截到跨站表单提交重定向 -> ${action}`);
                    reportBlock('form_submit', action);
                }
            }
        }, true);

        // --- 6. Chromium Navigation API 跨站强跳防御 ---
        try {
            if (win.navigation && typeof win.navigation.addEventListener === 'function') {
                win.navigation.addEventListener('navigate', function(event) {
                    if (isBypassedOrInactive()) return;
                    if (!event || !event.cancelable || event.downloadRequest) return;
                    if (event.navigationType !== 'push' && event.navigationType !== 'replace') return;
                    const destUrl = event.destination && event.destination.url;
                    if (destUrl && (isCrossDomain(destUrl) || isAdBlockedUrl(destUrl, 'popup'))) {
                        event.preventDefault();
                        console.warn(`[终极防御系统] 拦截到跨站页面强跳(Navigation API) -> ${destUrl}`);
                        reportBlock('navigation_redirect', destUrl);
                    }
                });
            }
        } catch (e) {}
    }

    // ==========================================
    // [module] ui_dialogs.js
    // ==========================================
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

    // ==========================================
    // [module] main.js
    // ==========================================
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

})();
