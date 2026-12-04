// ==UserScript==
// @name         终极弹窗广告拦截器 (底层冻结+透明层粉碎+AdGuard规则)
// @namespace    http://tampermonkey.net/
// @version      0.3.1
// @description  暴力拦截流氓弹窗、粉碎全屏透明广告层、冻结 window.open，并接入 AdGuard 中英文开放广告过滤规则（元素隐藏 + 广告域名请求/脚本拦截）。仅开启站点生效，内嵌框架(iframe)默认跟随主站开启。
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

(function() {
    'use strict';

    const MSG_QUERY_TOP = '__ULTIMATE_AD_KILL_QUERY_TOP__';
    const MSG_REPLY_TOP = '__ULTIMATE_AD_KILL_REPLY_TOP__';
    const MSG_REGISTER_FRAME = '__ULTIMATE_AD_KILL_REGISTER_FRAME__';
    const MSG_REPORT_BLOCK = '__ULTIMATE_AD_KILL_REPORT_BLOCK__';
    const MSG_TEMP_BYPASS = '__ULTIMATE_AD_KILL_TEMP_BYPASS__';

    const KEY_SESSION_SECRET = '__ad_kill_session_secret__';
    const KEY_ADGUARD_ENABLED = 'adguard_rules_enabled';
    const KEY_ADGUARD_SOURCES = 'adguard_filter_sources';
    const KEY_ADGUARD_CACHE = 'adguard_compiled_cache_v2';
    const KEY_ADGUARD_CACHE_LEGACY = 'adguard_compiled_cache_v1';
    const KEY_ADGUARD_LAST_ATTEMPT = 'adguard_last_fetch_attempt';

    const TEMP_BYPASS_DURATION_MS = 15000;
    const ADGUARD_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
    const ADGUARD_FETCH_COOLDOWN_MS = 5 * 60 * 1000;
    const MAX_GLOBAL_HIDE_SELECTORS = 3000;
    const MAX_BLOCKED_DOMAINS = 25000;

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
    // 安全通信签名：基于 GM 私有密钥 + 纯 JS SHA-256
    // 页面内任何广告脚本均无法读取 GM_getValue，彻底杜绝伪造 postMessage 解除拦截或篡改主站
    // ==========================================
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
    // 域名解析与基础配置读写
    // ==========================================
    function getBaseDomain(hostname) {
        if (!hostname) return "local_environment";
        const normalized = hostname.toLowerCase().replace(/\.$/, '');
        // IPv4 / IPv6 地址直接返回，不做截断
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':')) {
            return normalized;
        }
        const parts = normalized.split('.');
        if (parts.length <= 2) return normalized;
        const tld = parts[parts.length - 1];
        const secondLevel = parts[parts.length - 2];
        // 兼容处理常见的国家级双后缀域名，如 .com.cn, .co.uk, .co.jp 等
        if (tld.length === 2 && ['com', 'net', 'org', 'edu', 'gov', 'co', 'ac'].includes(secondLevel)) {
            return parts.slice(-3).join('.');
        }
        return parts.slice(-2).join('.');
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

    function isSiteEnabled(domain) {
        return Boolean(GM_getValue(getEnabledKey(domain), false));
    }

    function isFollowSubframesEnabled(domain) {
        // 内嵌框架(iframe)默认跟随顶层主站开启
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
    // AdGuard 开放规则订阅：解析、预编译缓存与按需样式注入
    // 仅在站点已开启拦截时调用，未开启站点零开销
    // ==========================================
    function isAdGuardRulesEnabled() {
        return GM_getValue(KEY_ADGUARD_ENABLED, true) !== false;
    }

    function getAdGuardSourceConfig() {
        const defaultIds = BUILTIN_FILTERS.filter(f => f.defaultEnabled).map(f => f.id);
        const saved = GM_getValue(KEY_ADGUARD_SOURCES, null);
        if (!saved || typeof saved !== 'object') {
            return { enabledIds: defaultIds, customUrls: [] };
        }
        const validIds = new Set(BUILTIN_FILTERS.map(f => f.id));
        const enabledIds = Array.isArray(saved.enabledIds)
            ? saved.enabledIds.filter(id => validIds.has(id))
            : defaultIds;
        const customUrls = Array.isArray(saved.customUrls)
            ? saved.customUrls.filter(u => typeof u === 'string' && /^https?:\/\//i.test(u))
            : [];
        return { enabledIds, customUrls };
    }

    function saveAdGuardSourceConfig(cfg) {
        GM_setValue(KEY_ADGUARD_SOURCES, cfg);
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

    const UNSUPPORTED_CSS_MARKERS = [
        ':-abp-', ':has-text(', ':contains(', ':matches-css', ':xpath(',
        ':upward(', ':remove(', ':style(', ':watch-attr(', '[-ext-',
        ':matches-attr(', ':matches-property(', ':others(', ':nth-ancestor('
    ];
    const TOO_BROAD_GLOBAL_SELECTORS = new Set([
        '*', 'html', 'body', 'div', 'span', 'a', 'p', 'img', 'iframe', 'script',
        'section', 'article', 'main', 'header', 'footer', 'nav', 'aside', 'ul', 'li', 'video'
    ]);
    const ALLOWED_NET_OPTIONS = new Set([
        'third-party', '3p', 'script', 'subdocument', 'frame',
        'xmlhttprequest', 'xhr', 'image', 'popup', 'ping', 'beacon',
        'all', 'important', 'other', 'media'
    ]);

    function isSafeCssSelector(selector, isGlobal) {
        if (!selector || selector.length > 240) return false;
        if (selector.includes('{') || selector.includes('}') || selector.includes(';')) return false;
        const lower = selector.toLowerCase();
        for (let i = 0; i < UNSUPPORTED_CSS_MARKERS.length; i++) {
            if (lower.includes(UNSUPPORTED_CSS_MARKERS[i])) return false;
        }
        if (isGlobal && TOO_BROAD_GLOBAL_SELECTORS.has(lower.trim())) return false;
        // 检查基础括号匹配，避免畸形规则
        let round = 0, square = 0;
        for (let i = 0; i < selector.length; i++) {
            const ch = selector[i];
            if (ch === '(') round++;
            else if (ch === ')') round--;
            else if (ch === '[') square++;
            else if (ch === ']') square--;
            if (round < 0 || square < 0) return false;
        }
        return round === 0 && square === 0;
    }

    function isValidRuleDomain(domain) {
        if (!domain || domain.includes('*') || domain.includes('/') || domain.length > 120) return false;
        return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain);
    }

    function parseAdGuardFilterTexts(texts) {
        const domainHideMap = Object.create(null);
        const domainUnhideMap = Object.create(null);
        const domainInjectMap = Object.create(null);
        const globalHideSet = new Set();
        const globalUnhideSet = new Set();
        const blockedDomainSet = new Set();
        const allowedDomainSet = new Set();

        const addToMapSet = (map, domain, val) => {
            if (!map[domain]) map[domain] = new Set();
            map[domain].add(val);
        };

        let rawLines = 0;

        for (let t = 0; t < texts.length; t++) {
            const lines = String(texts[t] || '').split(/\r?\n/);
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line || line[0] === '!' || line[0] === '[') continue;
                rawLines++;

                // 跳过脚本注入、HTML 响应流过滤及扩展过程化伪类规则
                if (
                    line.includes('#%#') || line.includes('#@%#') ||
                    line.includes('#?#') || line.includes('#@?#') ||
                    line.includes('$$') || line.includes('$@$') ||
                    line.includes('#@$#')
                ) {
                    continue;
                }

                // 1. 域名级 CSS 样式注入规则：domains#$#selector { ... }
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

                // 2. 元素隐藏例外规则 (#@#) 与元素隐藏规则 (##)
                const unhideIdx = line.indexOf('#@#');
                const hideIdx = unhideIdx >= 0 ? -1 : line.indexOf('##');
                if (unhideIdx >= 0 || hideIdx >= 0) {
                    const isUnhide = unhideIdx >= 0;
                    const sepIdx = isUnhide ? unhideIdx : hideIdx;
                    const sepLen = isUnhide ? 3 : 2;
                    const domainsStr = line.slice(0, sepIdx).trim();
                    const selector = line.slice(sepIdx + sepLen).trim();

                    if (!domainsStr) {
                        if (isSafeCssSelector(selector, !isUnhide)) {
                            if (isUnhide) {
                                globalUnhideSet.add(selector);
                            } else if (globalHideSet.size < MAX_GLOBAL_HIDE_SELECTORS) {
                                globalHideSet.add(selector);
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

                    // 全部为排除域名（如 ~safe.com##.ad）视为全局规则 + 指定域名排除
                    if (posDomains.length === 0 && negDomains.length > 0 && !isUnhide) {
                        if (isSafeCssSelector(selector, true)) {
                            if (globalHideSet.size < MAX_GLOBAL_HIDE_SELECTORS) {
                                globalHideSet.add(selector);
                            }
                            for (let d = 0; d < negDomains.length; d++) {
                                addToMapSet(domainUnhideMap, negDomains[d], selector);
                            }
                        }
                        continue;
                    }

                    if (posDomains.length > 0 && isSafeCssSelector(selector, false)) {
                        const targetMap = isUnhide ? domainUnhideMap : domainHideMap;
                        for (let d = 0; d < posDomains.length; d++) {
                            addToMapSet(targetMap, posDomains[d], selector);
                        }
                        if (!isUnhide) {
                            for (let d = 0; d < negDomains.length; d++) {
                                addToMapSet(domainUnhideMap, negDomains[d], selector);
                            }
                        }
                    }
                    continue;
                }

                // 3. 纯域名网络拦截规则（||ad.com^）与白名单例外（@@||safe.com^）
                const allowMatch = line.match(/^@@\|\|([a-z0-9.-]+\.[a-z]{2,})\^?(?:\$([^$]+))?$/i);
                if (allowMatch) {
                    const dom = allowMatch[1].toLowerCase();
                    const opts = allowMatch[2] || '';
                    if (!opts || (!opts.includes('domain=') && !opts.includes('badfilter') && !opts.includes('elemhide'))) {
                        allowedDomainSet.add(dom);
                    }
                    continue;
                }

                const blockMatch = line.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^(?:\$([^$]+))?$/i);
                if (blockMatch && blockedDomainSet.size < MAX_BLOCKED_DOMAINS) {
                    const dom = blockMatch[1].toLowerCase();
                    const optStr = (blockMatch[2] || '').trim().toLowerCase();
                    let safeOpts = true;
                    if (optStr) {
                        const opts = optStr.split(',');
                        for (let o = 0; o < opts.length; o++) {
                            const tok = opts[o].trim();
                            if (!tok) continue;
                            if (!ALLOWED_NET_OPTIONS.has(tok)) {
                                safeOpts = false;
                                break;
                            }
                        }
                    }
                    if (safeOpts) {
                        blockedDomainSet.add(dom);
                    }
                }
            }
        }

        // 从全局隐藏规则中扣除全局白名单，从黑名单域名中扣除白名单域名
        globalUnhideSet.forEach(sel => globalHideSet.delete(sel));
        allowedDomainSet.forEach(dom => blockedDomainSet.delete(dom));

        const serializeMap = (map) => {
            const out = {};
            let total = 0;
            const keys = Object.keys(map);
            for (let i = 0; i < keys.length; i++) {
                const arr = Array.from(map[keys[i]]);
                if (arr.length > 0) {
                    out[keys[i]] = arr;
                    total += arr.length;
                }
            }
            return { out, total };
        };

        const hideRes = serializeMap(domainHideMap);
        const unhideRes = serializeMap(domainUnhideMap);
        const injectRes = serializeMap(domainInjectMap);
        const globalHide = Array.from(globalHideSet);
        const blockedDomains = Array.from(blockedDomainSet);
        const allowedDomains = Array.from(allowedDomainSet);

        return {
            updatedAt: Date.now(),
            stats: {
                rawLines,
                sourceCount: texts.length,
                domainCssCount: hideRes.total,
                globalCssCount: globalHide.length,
                injectCssCount: injectRes.total,
                blockedDomainCount: blockedDomains.length
            },
            domainHide: hideRes.out,
            domainUnhide: unhideRes.out,
            globalHide,
            domainInjectCss: injectRes.out,
            blockedDomains,
            allowedDomains
        };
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
                timeout: 20000,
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
                try { GM_deleteValue(KEY_ADGUARD_CACHE_LEGACY); } catch (e) {}
            }
            console.log(
                `[终极防御系统] AdGuard 规则更新完成：域名CSS ${compiled.stats.domainCssCount} 条，` +
                `通用CSS ${compiled.stats.globalCssCount} 条，拦截域名 ${compiled.stats.blockedDomainCount} 个`
            );
            return { ok: true, cache: compiled, failedNames };
        });
    }

    function buildCssForHost(cache, hostname) {
        if (!cache || !hostname || hostname === 'local_environment') return '';
        const normalized = hostname.toLowerCase().replace(/\.$/, '');
        const parts = normalized.split('.');
        const suffixes = [];
        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized) || normalized.includes(':') || parts.length <= 2) {
            suffixes.push(normalized);
        } else {
            for (let i = 0; i <= parts.length - 2; i++) {
                suffixes.push(parts.slice(i).join('.'));
            }
        }

        const unhideSet = new Set();
        const domainUnhide = cache.domainUnhide || {};
        for (let i = 0; i < suffixes.length; i++) {
            const list = domainUnhide[suffixes[i]];
            if (Array.isArray(list)) {
                for (let j = 0; j < list.length; j++) unhideSet.add(list[j]);
            }
        }

        const hideSelectors = new Set();
        const domainHide = cache.domainHide || {};
        for (let i = 0; i < suffixes.length; i++) {
            const list = domainHide[suffixes[i]];
            if (Array.isArray(list)) {
                for (let j = 0; j < list.length; j++) {
                    const sel = list[j];
                    if (!unhideSet.has(sel)) hideSelectors.add(sel);
                }
            }
        }

        const globalHide = cache.globalHide || [];
        for (let i = 0; i < globalHide.length; i++) {
            const sel = globalHide[i];
            if (!unhideSet.has(sel)) hideSelectors.add(sel);
        }

        const injectRules = [];
        const domainInjectCss = cache.domainInjectCss || {};
        for (let i = 0; i < suffixes.length; i++) {
            const list = domainInjectCss[suffixes[i]];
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
            if (supportsSelectorCheck) {
                try {
                    if (!CSS.supports(`selector(${sel})`)) return;
                } catch (e) {
                    return;
                }
            }
            validSelectors.push(sel);
        });

        const cssChunks = [];
        const chunkSize = supportsSelectorCheck ? 50 : 1;
        for (let i = 0; i < validSelectors.length; i += chunkSize) {
            const group = validSelectors.slice(i, i + chunkSize).join(',\n');
            cssChunks.push(`${group} { display: none !important; }`);
        }
        for (let i = 0; i < injectRules.length; i++) {
            cssChunks.push(injectRules[i]);
        }

        return cssChunks.join('\n');
    }

    let appliedAdGuardStyleEl = null;
    function clearAdGuardStyle() {
        if (appliedAdGuardStyleEl && typeof appliedAdGuardStyleEl.remove === 'function') {
            try { appliedAdGuardStyleEl.remove(); } catch (e) {}
        }
        appliedAdGuardStyleEl = null;
    }

    function applyAdGuardCss(cache, hostname) {
        if (!isAdGuardRulesEnabled() || !cache) return;
        const cssText = buildCssForHost(cache, hostname);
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
    // 窗口层级探测与跨框架安全通信
    // ==========================================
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

    // 异步向顶层主站确认域名（带 GM 私有密钥签名校验，杜绝页面脚本伪造）
    function queryTopDomainAsync(callback) {
        const requestId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
        const onMessage = (event) => {
            const data = event.data;
            if (!data || data.type !== MSG_REPLY_TOP || data.requestId !== requestId) return;
            if (typeof data.topBaseDomain !== 'string' || !data.topBaseDomain) return;
            const normalizedTop = getBaseDomain(data.topBaseDomain);
            if (!verifyBridgeMessage(data.proof, 'reply_top', requestId, normalizedTop)) {
                return;
            }
            window.removeEventListener('message', onMessage);
            callback(normalizedTop);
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

    // 向所有子级 iframe 广播已签名的临时放行时间戳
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

    // 获取当前网站的主域名
    const currentHostname = location.hostname || "local_environment";
    const baseDomain = getBaseDomain(currentHostname);

    // ==========================================
    // 核心注入函数：将所有拦截代码放入此处
    // 目的：突破油猴沙盒，直接在页面的原生 Window 对象中挂载防御逻辑；
    //       若页面开启严格 CSP 拦截了内联 <script>，自动降级以 targetWin=unsafeWindow 运行。
    // ==========================================
    function injectCoreLogic(config, targetWin) {
        const win = targetWin || window;
        const doc = win.document;
        if (!win || !doc) return;

        // 防止重复注入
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

        let defenseActive = true;
        let topBaseDomain = (config && config.topBaseDomain) || '';
        let isCrossOriginSubframe = Boolean(config && config.isCrossOriginSubframe);
        const eventBlockName = config && config.eventBlockName;
        const eventBypassName = config && config.eventBypassName;
        const eventUpdateConfigName = config && config.eventUpdateConfigName;

        let adBlockedSet = new Set(Array.isArray(config && config.adBlockedDomains) ? config.adBlockedDomains : []);
        let adAllowedSet = new Set(Array.isArray(config && config.adAllowedDomains) ? config.adAllowedDomains : []);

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

        console.log("[终极防御系统] 核心引擎已在 document-start 阶段原生注入，已开启最高权限");

        // --- 核心辅助：原生环境内的跨站与广告域名识别系统 ---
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

        // 监听来自油猴沙盒的动态配置更新（解决异步确认真实顶层主站后同步更新 allowedDomains 与规则表）
        if (eventUpdateConfigName) {
            win.addEventListener(eventUpdateConfigName, function(event) {
                try {
                    const patch = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
                    if (!patch || typeof patch !== 'object') return;
                    if (typeof patch.paused === 'boolean') {
                        defenseActive = !patch.paused;
                    }
                    if (typeof patch.topBaseDomain === 'string') {
                        topBaseDomain = patch.topBaseDomain;
                        rebuildAllowedDomains();
                    }
                    if (typeof patch.isCrossOriginSubframe === 'boolean') {
                        isCrossOriginSubframe = patch.isCrossOriginSubframe;
                    }
                    if (Array.isArray(patch.adBlockedDomains)) {
                        adBlockedSet = new Set(patch.adBlockedDomains);
                    }
                    if (Array.isArray(patch.adAllowedDomains)) {
                        adAllowedSet = new Set(patch.adAllowedDomains);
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

        function isCrossDomain(urlStr) {
            if (!urlStr) return false;
            try {
                const targetUrl = new win.URL(urlStr, win.location.href);
                // 仅校验 http/https 协议，放行 javascript:, mailto: 等
                if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
                return !allowedDomains.has(getDomain(targetUrl.hostname));
            } catch (e) {
                return false;
            }
        }

        // 检查目标 URL 是否命中 AdGuard 广告域名黑名单（永不拦截主站与当前框架自身域名）
        function isAdBlockedUrl(urlStr) {
            if (!urlStr || adBlockedSet.size === 0) return false;
            try {
                const targetUrl = new win.URL(urlStr, win.location.href);
                if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
                const host = targetUrl.hostname.toLowerCase().replace(/\.$/, '');
                if (!host || allowedDomains.has(getDomain(host))) return false;

                const parts = host.split('.');
                if (parts.length < 2) return false;
                // 先查白名单再查黑名单（支持子域名匹配）
                for (let i = 0; i <= parts.length - 2; i++) {
                    const suffix = parts.slice(i).join('.');
                    if (adAllowedSet.has(suffix)) return false;
                }
                for (let i = 0; i <= parts.length - 2; i++) {
                    const suffix = parts.slice(i).join('.');
                    if (adBlockedSet.has(suffix)) return true;
                }
                return false;
            } catch (e) {
                return false;
            }
        }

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

            // 无论目标窗口是什么(_blank 或 _self)，只要跳转到第三方主域名，一律掐死！
            if (isCrossDomain(targetUrl)) {
                console.warn(`[终极防御系统] 成功物理隔离跨站重定向/弹窗 -> ${targetUrl}`);
                reportBlock('window_open_cross', targetUrl);
                return createFakeWindowProxy();
            }

            // 若属于同站内跳转，则允许当前页面的正常加载
            if (target === '_self' || target === '_top' || target === '_parent') {
                return originalWindowOpen.apply(this, arguments);
            }

            // 同站新窗口也提示并接管
            console.warn(`[终极防御系统] 成功拦截同站未知的 window.open 弹窗 -> ${targetUrl}`);
            reportBlock('window_open_popup', targetUrl);
            return createFakeWindowProxy();
        };

        try {
            Object.defineProperty(win, 'open', {
                value: hijackedOpen,
                configurable: false,
                writable: false
            });
        } catch (e) {
            try { win.open = hijackedOpen; } catch (err) {}
        }

        // --- 1.5 同步冻结新建同源 iframe 的 contentWindow.open + AdGuard 动态脚本/框架 src 拦截 ---
        function freezeContentWindow(cw) {
            if (!cw) return;
            try {
                if (cw.open !== hijackedOpen) {
                    Object.defineProperty(cw, 'open', {
                        value: hijackedOpen,
                        configurable: false,
                        writable: false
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
            try {
                const desc = Object.getOwnPropertyDescriptor(proto, 'src');
                if (desc && typeof desc.set === 'function' && desc.configurable) {
                    Object.defineProperty(proto, 'src', {
                        configurable: true,
                        enumerable: desc.enumerable,
                        get: desc.get,
                        set: function(val) {
                            if (!isBypassedOrInactive() && typeof val === 'string' && isAdBlockedUrl(val)) {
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
                patchElementSrcSetter(iframeProto, 'iframe');
            }
            patchElementSrcSetter(win.HTMLScriptElement && win.HTMLScriptElement.prototype, 'script');
            patchElementSrcSetter(win.HTMLImageElement && win.HTMLImageElement.prototype, 'img');
        } catch (e) {}

        try {
            const elemProto = win.Element && win.Element.prototype;
            if (elemProto && typeof elemProto.setAttribute === 'function') {
                const origSetAttr = elemProto.setAttribute;
                elemProto.setAttribute = function(name, value) {
                    if (
                        !isBypassedOrInactive() &&
                        typeof name === 'string' &&
                        name.toLowerCase() === 'src' &&
                        (this.tagName === 'SCRIPT' || this.tagName === 'IFRAME' || this.tagName === 'IMG') &&
                        typeof value === 'string' &&
                        isAdBlockedUrl(value)
                    ) {
                        console.warn(`[终极防御系统] AdGuard 规则拦截 ${this.tagName} setAttribute(src) -> ${value}`);
                        reportBlock('adguard_attr_src', value);
                        return;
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
                    if (!isBypassedOrInactive()) {
                        const reqUrl = typeof input === 'string' ? input : (input && input.url);
                        if (reqUrl && isAdBlockedUrl(reqUrl)) {
                            console.warn(`[终极防御系统] AdGuard 规则拦截 fetch -> ${reqUrl}`);
                            reportBlock('adguard_fetch', reqUrl);
                            return Promise.reject(new win.TypeError('Blocked by ad_kill AdGuard filter'));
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
                    this.__adKillBlockedUrl = (!isBypassedOrInactive() && typeof url === 'string' && isAdBlockedUrl(url))
                        ? url
                        : '';
                    return origXhrOpen.apply(this, arguments);
                };
                xhrProto.send = function() {
                    if (this.__adKillBlockedUrl && !isBypassedOrInactive()) {
                        const blockedUrl = this.__adKillBlockedUrl;
                        console.warn(`[终极防御系统] AdGuard 规则拦截 XHR -> ${blockedUrl}`);
                        reportBlock('adguard_xhr', blockedUrl);
                        try {
                            if (typeof this.onerror === 'function') this.onerror(new win.Event('error'));
                        } catch (e) {}
                        return;
                    }
                    return origXhrSend.apply(this, arguments);
                };
            }
        } catch (e) {}

        try {
            if (win.navigator && typeof win.navigator.sendBeacon === 'function') {
                const origBeacon = win.navigator.sendBeacon.bind(win.navigator);
                win.navigator.sendBeacon = function(url, data) {
                    if (!isBypassedOrInactive() && typeof url === 'string' && isAdBlockedUrl(url)) {
                        console.warn(`[终极防御系统] AdGuard 规则拦截 sendBeacon -> ${url}`);
                        reportBlock('adguard_beacon', url);
                        return true;
                    }
                    return origBeacon(url, data);
                };
            }
        } catch (e) {}

        // --- 2. 程序触发的 a.click() 拦截（含幽灵节点与临时挂载 DOM 绕过） ---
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
                        const isCrossClick = isCrossDomain(href);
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

        // --- 3. 透明遮罩层粉碎机 + Meta Refresh + AdGuard DOM 资源清理（节流批处理防 layout thrashing） ---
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

        function isSuspiciousOverlay(node, vw, vh) {
            if (!node || node.nodeType !== win.Node.ELEMENT_NODE) return false;
            if (!OVERLAY_CANDIDATE_TAGS.has(node.tagName) || PROTECTED_TAGS.has(node.tagName)) return false;
            if (node.isConnected === false) return false;

            // 保护包含真实媒体或表单控件的容器，避免误杀播放器全屏外壳/登录弹窗
            if (node.querySelector && node.querySelector('video, audio, iframe, canvas, input, textarea')) {
                return false;
            }

            const style = win.getComputedStyle(node);
            if (!style || style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
                return false;
            }

            // 先检查 position 与 zIndex，不满足则绝不触发 getBoundingClientRect() 回流
            if (style.position !== 'absolute' && style.position !== 'fixed') return false;
            const zIndex = parseInt(style.zIndex, 10);
            if (isNaN(zIndex) || zIndex < 999) return false;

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
            if (match && match[1] && isCrossDomain(match[1])) {
                console.warn(`[终极防御系统] 拦截并移除跨站 meta refresh 重定向 -> ${match[1]}`);
                metaNode.remove();
                reportBlock('meta_refresh', match[1]);
            }
        }

        function checkAdResourceNode(node) {
            if (!node || isBypassedOrInactive()) return false;
            const tag = node.tagName;
            if (tag !== 'SCRIPT' && tag !== 'IFRAME' && tag !== 'IMG') return false;
            const src = (node.getAttribute && node.getAttribute('src')) || node.src || '';
            if (src && isAdBlockedUrl(src)) {
                console.warn(`[终极防御系统] AdGuard 规则移除广告 ${tag} -> ${src}`);
                node.remove();
                reportBlock('adguard_dom_el', src);
                return true;
            }
            return false;
        }

        // 节流批量队列：彻底分离读布局与写 DOM，避免在动画/进度条高频变更页面造成 layout thrashing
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

            // 阶段 1：只读收集待移除节点（每批上限 40 个，保证帧率）
            const batch = [];
            for (const node of pendingOverlayNodes) {
                pendingOverlayNodes.delete(node);
                batch.push(node);
                if (batch.length >= 40) break;
            }

            const toRemove = [];
            for (let i = 0; i < batch.length; i++) {
                const el = batch[i];
                if (isSuspiciousOverlay(el, vw, vh)) {
                    toRemove.push(el);
                }
            }

            // 阶段 2：统一执行 DOM 移除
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
            overlayFlushTimer = win.setTimeout(flushOverlayScan, 150);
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

                const resources = root.querySelectorAll('script[src], iframe, img[src]');
                const resLimit = Math.min(resources.length, 40);
                for (let i = 0; i < resLimit; i++) {
                    const r = resources[i];
                    if (!checkAdResourceNode(r) && r.tagName === 'IFRAME') {
                        freezeIframeElement(r);
                    }
                }

                const candidates = root.querySelectorAll('a, div, ins');
                const candLimit = Math.min(candidates.length, 40);
                for (let i = 0; i < candLimit; i++) {
                    enqueueOverlayCandidate(candidates[i]);
                }
            }
        }

        try {
            const observer = new win.MutationObserver((mutations) => {
                if (isBypassedOrInactive()) return;
                for (let i = 0; i < mutations.length; i++) {
                    const mutation = mutations[i];
                    if (mutation.type === 'attributes') {
                        const target = mutation.target;
                        if (!target || target.nodeType !== win.Node.ELEMENT_NODE) continue;
                        if (target.tagName === 'META') {
                            checkMetaRefresh(target);
                        } else if (OVERLAY_CANDIDATE_TAGS.has(target.tagName)) {
                            // 仅入队节流扫描，绝不在回调中同步触发回流
                            enqueueOverlayCandidate(target);
                        }
                        continue;
                    }
                    for (let j = 0; j < mutation.addedNodes.length; j++) {
                        handleAddedNodeFast(mutation.addedNodes[j]);
                    }
                }
            });

            const startObserver = () => {
                if (doc.documentElement) {
                    observer.observe(doc.documentElement, {
                        childList: true,
                        subtree: true,
                        attributes: true,
                        attributeFilter: ['style', 'class', 'content']
                    });
                } else {
                    win.requestAnimationFrame(startObserver);
                }
            };
            startObserver();

            // DOM 就绪后补扫存量节点（同样走批量队列）
            const sweepExisting = () => {
                if (isBypassedOrInactive()) return;
                if (doc.head) {
                    const metas = doc.head.querySelectorAll('meta[http-equiv]');
                    for (let i = 0; i < metas.length; i++) checkMetaRefresh(metas[i]);
                }
                if (doc.body) {
                    const candidates = doc.body.querySelectorAll('a, div, ins');
                    const limit = Math.min(candidates.length, 100);
                    for (let i = 0; i < limit; i++) {
                        enqueueOverlayCandidate(candidates[i]);
                    }
                }
            };
            doc.addEventListener('DOMContentLoaded', sweepExisting, { once: true });
        } catch (e) {}

        // --- 4. 全局点击事件极度净化（含跨站链接、iframe 同域 _blank 302 中转与伪造点击） ---
        doc.addEventListener('click', function(event) {
            if (isBypassedOrInactive()) return;

            let target = event.target;
            while (target && target.tagName !== 'A' && target !== doc.body) {
                target = target.parentElement;
            }

            if (target && target.tagName === 'A') {
                const href = target.href || '';
                const linkTarget = target.getAttribute ? target.getAttribute('target') : '';

                // 不管是不是 _blank，只要它的跳转目标是第三方主域名，统统拦截！
                if (isCrossDomain(href)) {
                    event.preventDefault();
                    event.stopPropagation();
                    console.warn(`[终极防御系统] 拦截到跨站点击重定向 -> ${href}`);
                    reportBlock('click_cross', href);
                    return;
                }

                // 在跨域内嵌框架(如播放器 iframe)中，拦截左键新标签页打开，防止同域 302 中转广告
                if (isCrossOriginSubframe && linkTarget === '_blank' && (event.button === 0 || event.isTrusted === false)) {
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
                if (isCrossDomain(action)) {
                    event.preventDefault();
                    event.stopPropagation();
                    console.warn(`[终极防御系统] 拦截到跨站表单提交重定向 -> ${action}`);
                    reportBlock('form_submit', action);
                }
            }
        }, true);

        // --- 6. Chromium Navigation API 跨站强跳防御（拦截 location.href / location.replace 跳转） ---
        try {
            if (win.navigation && typeof win.navigation.addEventListener === 'function') {
                win.navigation.addEventListener('navigate', function(event) {
                    if (isBypassedOrInactive()) return;
                    if (!event || !event.cancelable || event.downloadRequest) return;
                    if (event.navigationType !== 'push' && event.navigationType !== 'replace') return;
                    const destUrl = event.destination && event.destination.url;
                    if (destUrl && isCrossDomain(destUrl)) {
                        event.preventDefault();
                        console.warn(`[终极防御系统] 拦截到跨站页面强跳(Navigation API) -> ${destUrl}`);
                        reportBlock('navigation_redirect', destUrl);
                    }
                });
            }
        } catch (e) {}
    }

    // ==========================================
    // 执行代码注入与主站/内嵌框架控制逻辑
    // ==========================================
    let hasInjected = false;
    function activateDefense(topBaseDomain) {
        const useAdGuard = isAdGuardRulesEnabled();
        const adGuardCache = useAdGuard ? getAdGuardCache() : null;

        if (hasInjected) {
            // 已经注入过核心时，通过事件动态同步真实顶层主站与规则表（修复异步确认不同步问题）
            dispatchCoreConfigUpdate({
                paused: false,
                topBaseDomain: topBaseDomain || '',
                isCrossOriginSubframe: !isTopFrame && Boolean(topBaseDomain) && topBaseDomain !== baseDomain,
                adBlockedDomains: adGuardCache ? adGuardCache.blockedDomains : [],
                adAllowedDomains: adGuardCache ? adGuardCache.allowedDomains : []
            });
            if (useAdGuard && adGuardCache && !appliedAdGuardStyleEl) {
                applyAdGuardCss(adGuardCache, currentHostname);
            }
            return;
        }
        hasInjected = true;

        // 同步注入 AdGuard 命中当前站点的元素隐藏与样式规则
        if (useAdGuard && adGuardCache) {
            applyAdGuardCss(adGuardCache, currentHostname);
        }

        const config = {
            topBaseDomain: topBaseDomain || '',
            isCrossOriginSubframe: !isTopFrame && Boolean(topBaseDomain) && topBaseDomain !== baseDomain,
            eventBlockName: EVT_BLOCK_NOTIFY,
            eventBypassName: EVT_TEMP_BYPASS,
            eventUpdateConfigName: EVT_UPDATE_CONFIG,
            adBlockedDomains: adGuardCache ? adGuardCache.blockedDomains : [],
            adAllowedDomains: adGuardCache ? adGuardCache.allowedDomains : []
        };

        const runInjection = () => {
            if (!document.documentElement) {
                requestAnimationFrame(runInjection);
                return;
            }

            // 1. 优先通过内联 <script> 注入到原生页面环境
            const scriptNode = document.createElement('script');
            scriptNode.textContent = `(${injectCoreLogic.toString()})(${JSON.stringify(config)});`;
            document.documentElement.appendChild(scriptNode);
            scriptNode.remove();

            // 2. 检测是否被页面严格 CSP 拦截；若失败则自动降级到 unsafeWindow 兜底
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

    function deactivateSpeculativeDefense() {
        clearAdGuardStyle();
        if (hasInjected) {
            dispatchCoreConfigUpdate({ paused: true });
        }
    }

    // 监听当前页面/框架产生的拦截事件并上报（仅注册一次，避免重复计数）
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

    // 1. 顶层主站逻辑
    if (isTopFrame) {
        let blockedCount = 0;
        let menuRefreshTimer = null;
        let registeredMenuIds = [];
        const detectedSubframeDomains = new Set();

        function clearTopMenus() {
            if (typeof GM_unregisterMenuCommand === 'function') {
                for (let i = 0; i < registeredMenuIds.length; i++) {
                    try { GM_unregisterMenuCommand(registeredMenuIds[i]); } catch (e) {}
                }
            }
            registeredMenuIds = [];
        }

        function formatCacheSummary(cache) {
            if (!cache || !cache.stats) return '未拉取';
            const total = (cache.stats.domainCssCount || 0) + (cache.stats.globalCssCount || 0) + (cache.stats.blockedDomainCount || 0);
            return `${total} 条`;
        }

        function openAdGuardDialog() {
            const enabled = isAdGuardRulesEnabled();
            const srcCfg = getAdGuardSourceConfig();
            const cache = getAdGuardCache();
            const updatedStr = (cache && cache.updatedAt)
                ? new Date(cache.updatedAt).toLocaleString()
                : '尚未拉取';
            const statsStr = (cache && cache.stats)
                ? `域名CSS ${cache.stats.domainCssCount} / 通用CSS ${cache.stats.globalCssCount} / 广告域名 ${cache.stats.blockedDomainCount}`
                : '无缓存';

            const lines = [
                `AdGuard 规则引擎状态：${enabled ? '已开启（仅在已启用拦截的站点生效）' : '已关闭'}`,
                `上次更新：${updatedStr}`,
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
            lines.push('• 输入 toggle：开启/关闭 AdGuard 规则拦截');
            lines.push('• 输入 update：立即拉取并刷新全部已勾选规则');
            lines.push('• 输入 1 / 2 / 3 / 4：切换对应内置订阅源');
            lines.push('• 输入 add https://... ：添加自定义规则 URL');
            lines.push('• 输入 del 1：删除对应编号的自定义 URL');

            const input = prompt(lines.join('\n'), '');
            if (input === null) return;
            const trimmed = input.trim();
            if (!trimmed) return;
            const lower = trimmed.toLowerCase();

            if (lower === 'toggle') {
                const next = !isAdGuardRulesEnabled();
                GM_setValue(KEY_ADGUARD_ENABLED, next);
                if (confirm(`已${next ? '开启' : '关闭'} AdGuard 规则拦截（仅作用于已开启拦截的站点）。\n是否立即刷新页面生效？`)) {
                    location.reload();
                }
                return;
            }

            if (lower === 'update') {
                updateAdGuardFilters(true).then((res) => {
                    if (res.ok) {
                        applyAdGuardCss(res.cache, currentHostname);
                        dispatchCoreConfigUpdate({
                            adBlockedDomains: res.cache.blockedDomains,
                            adAllowedDomains: res.cache.allowedDomains
                        });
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
                                applyAdGuardCss(res.cache, currentHostname);
                                dispatchCoreConfigUpdate({
                                    adBlockedDomains: res.cache.blockedDomains,
                                    adAllowedDomains: res.cache.allowedDomains
                                });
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
                            applyAdGuardCss(res.cache, currentHostname);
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
                    if (k === KEY_ADGUARD_CACHE_LEGACY) return true;
                    if (k.startsWith('defense_enabled_') && GM_getValue(k, false) === false) return true;
                    if (k.startsWith('defense_follow_subframes_') && GM_getValue(k, true) === true) return true;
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
            const actionText = added ? `加入豁免列表（不再拦截）` : `移出豁免列表（恢复跟随拦截）`;
            if (confirm(`已将内嵌框架 ${targetDomain} ${actionText}。\n需要刷新页面以应用更改，是否立即刷新？`)) {
                location.reload();
            }
        }

        function renderTopMenus() {
            clearTopMenus();

            const enabled = isSiteEnabled(baseDomain);
            const followSubframes = isFollowSubframesEnabled(baseDomain);
            const countSuffix = (enabled && blockedCount > 0) ? `（已拦截 ${blockedCount} 次）` : '';

            // 1. 主站总开关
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

            // 2. 临时放行跨站跳转（免刷新，签名广播至所有内嵌框架）
            const id2 = GM_registerMenuCommand(
                `🔓 临时放行跨站跳转（${TEMP_BYPASS_DURATION_MS / 1000}秒）`,
                () => {
                    const until = Date.now() + TEMP_BYPASS_DURATION_MS;
                    const proof = signBridgeMessage('temp_bypass', String(until), baseDomain);
                    applyTempBypassLocally(until, baseDomain, proof);
                }
            );
            if (id2 !== undefined) registeredMenuIds.push(id2);

            // 3. 内嵌框架跟随开关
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

            // 4. AdGuard 规则引擎管理
            const adGuardOn = isAdGuardRulesEnabled();
            const adGuardCache = adGuardOn ? getAdGuardCache() : null;
            const adGuardLabel = adGuardOn
                ? `🛡️ AdGuard 规则拦截：已开启（${formatCacheSummary(adGuardCache)}）`
                : `🛡️ AdGuard 规则拦截：已关闭`;
            const id4 = GM_registerMenuCommand(adGuardLabel, openAdGuardDialog);
            if (id4 !== undefined) registeredMenuIds.push(id4);

            // 5. 框架豁免与配置清理
            const exemptCount = getExemptFrames(baseDomain).length;
            const exemptHint = exemptCount > 0 ? `（已豁免 ${exemptCount} 个）` : '';
            const id5 = GM_registerMenuCommand(
                `⚙️ 管理内嵌框架豁免 / 清理配置${exemptHint}`,
                openManageDialog
            );
            if (id5 !== undefined) registeredMenuIds.push(id5);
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

        // 响应内嵌框架(iframe)的顶层主站查询、框架登记与拦截计数上报（均校验签名）
        window.addEventListener('message', (event) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.type === MSG_QUERY_TOP && event.source && typeof data.requestId === 'string' && data.requestId) {
                try {
                    const proof = signBridgeMessage('reply_top', data.requestId, baseDomain);
                    event.source.postMessage({
                        type: MSG_REPLY_TOP,
                        requestId: data.requestId,
                        topBaseDomain: baseDomain,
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
                return;
            }

            if (data.type === MSG_REPORT_BLOCK && typeof data.frameDomain === 'string') {
                const frameDom = getBaseDomain(data.frameDomain);
                if (!verifyBridgeMessage(data.proof, 'report_block', frameDom)) return;
                recordBlockHit();
            }
        });

        renderTopMenus();

        // 当前主站未开启：静默退出（不读 AdGuard 规则缓存、不拉取、不注入、零开销）
        if (!isSiteEnabled(baseDomain)) {
            console.log(`[终极防御系统] 主站 (${baseDomain}) 拦截默认关闭。如遇流氓弹窗，请手动通过油猴菜单开启。`);
            return;
        }

        listenBlockEvents(() => {
            recordBlockHit();
        });

        activateDefense(baseDomain);

        // 主站已开启且启用 AdGuard 规则时：若无缓存或超过 24 小时，后台静默拉取并热更新
        if (isAdGuardRulesEnabled()) {
            const existingCache = getAdGuardCache();
            const needsRefresh = !existingCache || !existingCache.updatedAt ||
                (Date.now() - existingCache.updatedAt > ADGUARD_UPDATE_INTERVAL_MS);
            if (needsRefresh) {
                updateAdGuardFilters(false).then((res) => {
                    if (res && res.ok && res.cache) {
                        applyAdGuardCss(res.cache, currentHostname);
                        dispatchCoreConfigUpdate({
                            adBlockedDomains: res.cache.blockedDomains,
                            adAllowedDomains: res.cache.allowedDomains
                        });
                        renderTopMenus();
                    }
                });
            }
        }
        return;
    }

    // 2. 内嵌框架(iframe)逻辑：默认跟随顶层主站开关
    let confirmedTopDomain = '';

    // 监听来自顶层主站的临时放行广播（必须通过 GM 私有密钥签名校验且上限受控）
    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || data.type !== MSG_TEMP_BYPASS) return;
        const rawUntil = parseInt(data.until, 10);
        const senderTop = typeof data.topBaseDomain === 'string' ? getBaseDomain(data.topBaseDomain) : '';
        if (isNaN(rawUntil) || !senderTop) return;
        // 校验密码学签名，防止页面/iframe 内广告脚本自行伪造放行消息
        if (!verifyBridgeMessage(data.proof, 'temp_bypass', String(rawUntil), senderTop)) return;
        // 若已确认真实顶层主站，还需校验主站一致
        if (confirmedTopDomain && senderTop !== confirmedTopDomain) return;

        const now = Date.now();
        if (rawUntil <= now || rawUntil > now + TEMP_BYPASS_DURATION_MS + 2000) return;
        applyTempBypassLocally(rawUntil, senderTop, data.proof);
    });

    // 向顶层主站登记当前跨域框架，并把本框架内的拦截计数签名上报顶层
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

    const evaluateWithTopDomain = (resolvedTopDomain, fromAsync) => {
        confirmedTopDomain = resolvedTopDomain;
        const topEnabled = isSiteEnabled(resolvedTopDomain);
        const topFollow = isFollowSubframesEnabled(resolvedTopDomain);

        // 同主域框架直接共享主站开关，不重复注册菜单
        if (resolvedTopDomain === baseDomain) {
            if (topEnabled) {
                activateDefense(resolvedTopDomain);
            } else {
                if (fromAsync && hasInjected) deactivateSpeculativeDefense();
                else if (!fromAsync) console.log(`[终极防御系统] 同域框架 (${baseDomain}) 跟随主站处于关闭状态。`);
            }
            return;
        }

        // 默认模式：跨域 iframe 跟随主站开关，且不污染油猴菜单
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
                // 即使之前已基于猜测注入过，这里也会通过 EVT_UPDATE_CONFIG 同步更新真实顶层域名与 allowedDomains
                activateDefense(resolvedTopDomain);
            } else {
                if (fromAsync && hasInjected) deactivateSpeculativeDefense();
                else if (!fromAsync) {
                    console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 跟随主站 (${resolvedTopDomain}) 处于关闭状态。`);
                }
            }
            return;
        }

        // 用户手动关闭了该主站的“内嵌框架跟随”时，恢复框架独立开关与菜单
        registerSubframeMenu();
        if (selfEnabled) {
            activateDefense(resolvedTopDomain);
        } else {
            if (fromAsync && hasInjected) deactivateSpeculativeDefense();
            else if (!fromAsync) {
                console.log(`[终极防御系统] 主站 (${resolvedTopDomain}) 已关闭内嵌框架跟随，框架 (${baseDomain}) 当前独立关闭。`);
            }
        }
    };

    if (syncTopDomain) {
        if (isTopDomainExact) {
            evaluateWithTopDomain(syncTopDomain, false);
        } else {
            // 仅通过 document.referrer 推测到父级域名：先做同步快速判定，再向顶层主站签名确认并热更新配置
            const guessTopEnabled = isSiteEnabled(syncTopDomain);
            const guessTopFollow = isFollowSubframesEnabled(syncTopDomain);
            if (
                (syncTopDomain === baseDomain && guessTopEnabled) ||
                (guessTopFollow && guessTopEnabled && !isFrameExempt(syncTopDomain, baseDomain))
            ) {
                console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已先跟随上级页面 (${syncTopDomain}) 开启拦截，等待顶层确认。`);
                activateDefense(syncTopDomain);
            }
            queryTopDomainAsync((realTopDomain) => {
                evaluateWithTopDomain(realTopDomain, true);
            });
        }
    } else {
        // 无法同步识别顶层域名时：先兼容当前框架自身配置，并向顶层主站异步签名查询
        if (selfEnabled) {
            activateDefense('');
        }
        queryTopDomainAsync((realTopDomain) => {
            evaluateWithTopDomain(realTopDomain, true);
        });
    }

})();
