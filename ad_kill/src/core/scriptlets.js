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
