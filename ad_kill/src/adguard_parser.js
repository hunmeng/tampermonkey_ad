// AdGuard 开放规则解析与预编译
// 支持：通配顶级域(xxx.*)、Top 12 Scriptlets、#?# 扩展CSS、$domain= 定向与路径规则

const UNSUPPORTED_CSS_MARKERS = [
    ':-abp-', ':has-text(', ':contains(', ':matches-css', ':xpath(',
    ':upward(', ':remove(', ':style(', ':watch-attr(', '[-ext-',
    ':matches-attr(', ':matches-property(', ':others(', ':nth-ancestor('
];
const TOO_BROAD_GLOBAL_SELECTORS = new Set([
    '*', 'html', 'body', 'div', 'span', 'a', 'p', 'img', 'iframe', 'script',
    'section', 'article', 'main', 'header', 'footer', 'nav', 'aside', 'ul', 'li', 'video'
]);
// 仅允许通用/脚本/子框架/XHR 修饰符进入域名级网络拦截表；
// 明确排除 popup / image / media / ping / beacon / other，防止把仅限弹窗或图片的规则误伤到视频流或播放器 fetch/iframe
const ALLOWED_NET_OPTIONS = new Set([
    'third-party', '3p', 'script', 'subdocument', 'frame',
    'xmlhttprequest', 'xhr', 'all', 'important'
]);

// 支持的 Top 12 高频 AdGuard / uBO Scriptlet 名称归一表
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
    'prevent-window-open': 'prevent-window-open',
    'nowoif': 'prevent-window-open',
    'noeval': 'noeval',
    'prevent-eval-if': 'prevent-eval-if',
    'noeval-if': 'prevent-eval-if',
    'remove-attr': 'remove-attr',
    'ra': 'remove-attr',
    'remove-class': 'remove-class',
    'rc': 'remove-class',
    'json-prune': 'json-prune'
};

// 支持普通域名与通配顶级域（如 example.com, sub.example.com, example.*, sub.example.*）
function isValidRuleDomain(domain) {
    if (!domain || domain.includes('/') || domain.length > 120) return false;
    if (/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) return true;
    if (/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.\*$/.test(domain)) return true;
    return false;
}

function isSafeCssSelector(selector, isGlobal) {
    if (!selector || selector.length > 260) return false;
    if (selector.includes('{') || selector.includes('}') || selector.includes(';')) return false;
    const lower = selector.toLowerCase();
    for (let i = 0; i < UNSUPPORTED_CSS_MARKERS.length; i++) {
        if (lower.includes(UNSUPPORTED_CSS_MARKERS[i])) return false;
    }
    if (isGlobal && TOO_BROAD_GLOBAL_SELECTORS.has(lower.trim())) return false;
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
        for (let i = argStart; i < expr.length; i++) {
            const ch = expr[i];
            if (ch === '\\') { i++; continue; }
            if (ch === '/' && i === argStart) inRegex = true;
            else if (ch === '/' && inRegex) inRegex = false;
            if (!inRegex) {
                if (ch === '(') depth++;
                else if (ch === ')') {
                    depth--;
                    if (depth === 0) { argEnd = i; break; }
                }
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

// 括号感知提取过程化伪类，如 :has-text(foo):upward(2) / :matches-css(position: fixed)
function parseExtendedCssSelector(rawSelector) {
    if (!rawSelector || rawSelector.length > 300) return null;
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
        lower.includes(':matches-property(') || lower.includes(':others(')
    ) {
        return null;
    }

    const pseudoRe = /:(?:has-text|contains|-abp-contains|matches-css|upward)\(/i;
    const firstMatch = pseudoRe.exec(normalized);
    if (!firstMatch) return null;

    // 处理 div.box:has(> a:has-text(广告)) 嵌套写法
    const prefix = normalized.slice(0, firstMatch.index);
    if (/:has\([^)]*$/i.test(prefix)) {
        const hasStart = prefix.toLowerCase().lastIndexOf(':has(');
        const outerBase = prefix.slice(0, hasStart).trim();
        if (!outerBase || TOO_BROAD_GLOBAL_SELECTORS.has(outerBase.toLowerCase()) || !isSafeCssSelector(outerBase, false)) {
            return null;
        }
        let depth = 0;
        let hasEnd = -1;
        for (let i = hasStart + 4; i < normalized.length; i++) {
            if (normalized[i] === '(') depth++;
            else if (normalized[i] === ')') {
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

function parseNetworkOptions(optStr) {
    if (!optStr) return { safe: true, posDomains: [], negDomains: [] };
    const posDomains = [];
    const negDomains = [];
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
        if (!ALLOWED_NET_OPTIONS.has(tok)) {
            return { safe: false, posDomains: [], negDomains: [] };
        }
    }
    return { safe: true, posDomains, negDomains };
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
    const hostPathMap = Object.create(null);

    const globalHideSet = new Set();
    const globalUnhideSet = new Set();
    const blockedDomainSet = new Set();
    const allowedDomainSet = new Set();
    let hostPathCount = 0;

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

            // 5. 网络规则：纯域名、主域+路径（||host/path）、$domain= 定向规则与 @@ 白名单
            const isAllowNet = line.startsWith('@@');
            const netBody = isAllowNet ? line.slice(2) : line;
            if (netBody.startsWith('/') && netBody.endsWith('/')) continue;

            const dollarIdx = netBody.indexOf('$');
            const patternPart = (dollarIdx >= 0 ? netBody.slice(0, dollarIdx) : netBody).trim();
            const optPart = (dollarIdx >= 0 ? netBody.slice(dollarIdx + 1) : '').trim();
            const parsedOpts = parseNetworkOptions(optPart);
            if (!parsedOpts.safe) continue;

            // 5a. 纯域名模式：||ad.com^
            const pureDomMatch = patternPart.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})\^?$/i);
            if (pureDomMatch && (patternPart.endsWith('^') || isAllowNet)) {
                const targetDom = pureDomMatch[1].toLowerCase();
                if (parsedOpts.posDomains.length > 0) {
                    const targetMap = isAllowNet ? domainNetAllowMap : domainNetBlockMap;
                    for (let d = 0; d < parsedOpts.posDomains.length; d++) {
                        addToMapSet(targetMap, parsedOpts.posDomains[d], `d:${targetDom}`, MAX_NET_RULES_PER_DOMAIN);
                    }
                } else if (parsedOpts.negDomains.length === 0) {
                    if (isAllowNet) {
                        allowedDomainSet.add(targetDom);
                    } else if (blockedDomainSet.size < MAX_BLOCKED_DOMAINS) {
                        blockedDomainSet.add(targetDom);
                    }
                }
                continue;
            }

            // 5b. 域名+路径模式：||cdn.com/ads/banner*
            const hostPathMatch = patternPart.match(/^\|\|([a-z0-9.-]+\.[a-z]{2,})(\/[^\s^|]+)$/i);
            if (hostPathMatch) {
                const host = hostPathMatch[1].toLowerCase();
                const path = hostPathMatch[2].toLowerCase().replace(/\^/g, '');
                if (path.length >= 6 && !path.includes('||')) {
                    const token = `p:${host}${path}`;
                    if (parsedOpts.posDomains.length > 0) {
                        const targetMap = isAllowNet ? domainNetAllowMap : domainNetBlockMap;
                        for (let d = 0; d < parsedOpts.posDomains.length; d++) {
                            addToMapSet(targetMap, parsedOpts.posDomains[d], token, MAX_NET_RULES_PER_DOMAIN);
                        }
                    } else if (!isAllowNet && parsedOpts.negDomains.length === 0 && hostPathCount < MAX_HOST_PATH_RULES) {
                        const base = getBaseDomain(host);
                        if (!hostPathMap[base]) hostPathMap[base] = new Set();
                        if (!hostPathMap[base].has(`${host}${path}`) && hostPathMap[base].size < 25) {
                            hostPathMap[base].add(`${host}${path}`);
                            hostPathCount++;
                        }
                    }
                }
                continue;
            }

            // 5c. 仅限 $domain= 定向的相对路径模式（如 /ads/popunder.js$domain=site.com）
            if (
                parsedOpts.posDomains.length > 0 &&
                patternPart.startsWith('/') &&
                patternPart.length >= 8 &&
                !patternPart.includes('|') &&
                !patternPart.includes('^')
            ) {
                const token = `p:${patternPart.toLowerCase()}`;
                const targetMap = isAllowNet ? domainNetAllowMap : domainNetBlockMap;
                for (let d = 0; d < parsedOpts.posDomains.length; d++) {
                    addToMapSet(targetMap, parsedOpts.posDomains[d], token, MAX_NET_RULES_PER_DOMAIN);
                }
            }
        }
    }

    globalUnhideSet.forEach(sel => globalHideSet.delete(sel));
    allowedDomainSet.forEach(dom => blockedDomainSet.delete(dom));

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
    const hostPathRes = serializeMap(hostPathMap, false);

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
            scriptletCount: scriptletRes.total,
            extCssCount: extCssRes.total,
            domainNetCount: netBlockRes.total,
            hostPathCount: hostPathRes.total,
            blockedDomainCount: blockedDomains.length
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
        hostPathBlocks: hostPathRes.out,
        blockedDomains,
        allowedDomains
    };
}
