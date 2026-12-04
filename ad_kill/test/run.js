#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const assert = require('assert');

const builtScriptPath = path.resolve(__dirname, '..', '..', 'ad_kill.js');
const scriptCode = fs.readFileSync(builtScriptPath, 'utf8');

function createStorage(initial = {}) {
    const store = { ...initial };
    return {
        store,
        GM_getValue(k, def) {
            return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : def;
        },
        GM_setValue(k, v) {
            store[k] = v;
        },
        GM_deleteValue(k) {
            delete store[k];
        },
        GM_listValues() {
            return Object.keys(store);
        }
    };
}

class FakeCustomEvent {
    constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
    }
}

class FakeEvent {
    constructor(type) {
        this.type = type;
    }
}

const SAMPLE_CN = `
! AdGuard Chinese Sample
[Adblock Plus 2.0]
mainsite.com##.ad-top-banner
mainsite.com#@#.safe-widget
javbus.*##.jav-ad-banner
javbus.*#%#//scriptlet('set-constant', 'popFlag', 'false')
javbus.*#%#//scriptlet('set-constant', 'adblock.detected', 'false')
javbus.*#%#//scriptlet('abort-on-property-read', 'ExoLoader.init')
javbus.*#%#//scriptlet('abort-on-property-write', 'popConfig')
javbus.*#%#//scriptlet('abort-current-inline-script', 'inlineAdProp', 'evilInlineMarker')
javbus.*#%#//scriptlet('prevent-addEventListener', 'click', 'popunderTrigger')
javbus.*#%#//scriptlet('prevent-setTimeout', 'launchAdModal', '500')
javbus.*#%#//scriptlet('prevent-setInterval', 'checkAdBlockLoop')
javbus.*#%#//scriptlet('prevent-window-open', '/promo_redirect/')
javbus.*#%#//scriptlet('prevent-eval-if', 'obfuscatedAd')
javbus.*#%#//scriptlet('remove-attr', 'onclick|data-ad', '.ad-btn')
javbus.*#%#//scriptlet('remove-class', 'no-scroll', 'body')
javbus.*#%#//scriptlet('json-prune', 'adPlacements playerAds')
safe.javbus.*#@%#//scriptlet('set-constant', 'popFlag', 'false')
javbus.*#?#div.item:-abp-has(> a[href*="ads"])
javbus.*#?#div.card:has-text(澳门)
javbus.*#?#a:contains(下载APP):upward(2)
javbus.*#?#div.float:matches-css(position: fixed)
javbus.*#?#div.box:has(a:has-text(赞助))
safe.javbus.*#@?#div.card:has-text(澳门)
||cdn.good.com/ads/banner*
||only-here-ad.net^$domain=javbus.*
/ads/popunder.js$domain=javbus.*
@@||allowed-here.net^$domain=javbus.*
`;

const SAMPLE_EN = `
! AdGuard Base Optimized Sample
||exoclick.com^$third-party
||doubleclick.net^
@@||safe.doubleclick.net^
##.adsbygoogle
`;

const SAMPLE_POPUP = `
! AdGuard Popups Sample
||popunder.evil.biz^$popup
||video-stream-host.net^$popup
mainsite.com##.popup-mask-card
`;

const SAMPLE_ANNOYANCES = `
! AdGuard Annoyances Optimized Sample
mainsite.com##.app-download-bar
##.cookie-floating-nag
`;

const DEFAULT_HTTP_MAP = {
    'https://filters.adtidy.org/extension/chromium/filters/224.txt': SAMPLE_CN,
    'https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt': SAMPLE_EN,
    'https://filters.adtidy.org/extension/chromium/filters/19.txt': SAMPLE_POPUP,
    'https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt': SAMPLE_ANNOYANCES
};

function createFakeEl({
    tagName = 'DIV',
    id = '',
    style = {},
    rect = { width: 1280, height: 720 },
    textContent = '',
    href = '',
    src = '',
    attributes = {},
    classes = [],
    children = [],
    parentElement = null,
    shadowRoot = null,
    hasProtectedDescendant = false,
    onRectRead = null
} = {}) {
    const attrs = {};
    for (const [k, v] of Object.entries(attributes)) attrs[k.toLowerCase()] = v;
    if (src) attrs.src = src;
    if (href) attrs.href = href;
    const classSet = new Set(classes);
    const inlineStyles = {};

    const el = {
        nodeType: 1,
        tagName: tagName.toUpperCase(),
        id,
        className: classes.join(' '),
        isConnected: true,
        removed: false,
        textContent,
        href,
        src,
        parentElement,
        shadowRoot,
        __computedStyle: {
            display: 'block',
            visibility: 'visible',
            pointerEvents: 'auto',
            position: 'static',
            zIndex: 'auto',
            opacity: '1',
            backgroundColor: 'rgb(255, 255, 255)',
            backgroundImage: 'none',
            getPropertyValue(p) { return this[p] || ''; },
            ...style
        },
        style: {
            setProperty(k, v) { inlineStyles[k] = v; this[k] = v; },
            removeProperty(k) { delete inlineStyles[k]; delete this[k]; }
        },
        __inlineStyles: inlineStyles,
        classList: {
            contains: (c) => classSet.has(c),
            remove: (c) => classSet.delete(c),
            add: (c) => classSet.add(c)
        },
        hasAttribute: (k) => Object.prototype.hasOwnProperty.call(attrs, k.toLowerCase()),
        getAttribute: (k) => attrs[k.toLowerCase()] ?? null,
        removeAttribute: (k) => { delete attrs[k.toLowerCase()]; },
        getBoundingClientRect() {
            if (onRectRead) onRectRead();
            return rect;
        },
        remove() {
            this.removed = true;
            this.isConnected = false;
            if (this.parentElement && Array.isArray(this.parentElement.__children)) {
                const idx = this.parentElement.__children.indexOf(this);
                if (idx >= 0) this.parentElement.__children.splice(idx, 1);
            }
        },
        __children: children,
        closest(sel) {
            let cur = this;
            while (cur) {
                if (sel.startsWith('.') && cur.classList && cur.classList.contains(sel.slice(1))) return cur;
                if (cur.tagName === sel.toUpperCase()) return cur;
                cur = cur.parentElement;
            }
            return null;
        },
        querySelector(sel) {
            if (hasProtectedDescendant && sel.includes('video')) return { tagName: 'VIDEO' };
            if (sel.includes('img') && children.some(c => c.tagName === 'IMG' && !c.removed)) {
                return children.find(c => c.tagName === 'IMG' && !c.removed);
            }
            return null;
        },
        querySelectorAll(sel) {
            if (/^\s*[>+~]/.test(sel)) {
                throw new SyntaxError(`Invalid relative selector without :scope: ${sel}`);
            }
            const normalizedSel = sel.replace(/^\s*:scope\s*>\s*/, '');
            const parts = normalizedSel.split(',').map(s => s.trim().toLowerCase());
            return children.filter(c => !c.removed).filter(c => {
                const tag = c.tagName.toLowerCase();
                return parts.some(p => {
                    if (p === '*' || p === tag) return true;
                    if (p.startsWith('.') && c.classList.contains(p.slice(1))) return true;
                    if (p.includes('[') && p.startsWith(tag + '[')) return true;
                    if (p.startsWith(tag + '.') && c.classList.contains(p.slice(tag.length + 1))) return true;
                    return false;
                });
            });
        }
    };
    children.forEach(c => { if (!c.parentElement) c.parentElement = el; });
    return el;
}

function createFrameEnv({
    href,
    isTop = true,
    topWindow = null,
    ancestorOrigins = undefined,
    referrer = '',
    sameOriginWithTop = false,
    strictCSP = false,
    storage,
    promptHandler = () => null,
    httpMap = DEFAULT_HTTP_MAP,
    bodyElements = [],
    beforeRun = null,
    externalAdGuardActive = false,
    externalAdGuardDesktop = false
}) {
    const url = new URL(href.startsWith('about:') ? 'http://placeholder/' : href);
    const hostname = href.startsWith('about:') ? '' : url.hostname;
    const winListeners = {};
    const docListeners = {};
    const navListeners = {};
    let nextMenuId = 1;
    const menusMap = new Map();
    const addedStyles = [];
    const httpCalls = [];
    const logs = [];
    const openedCalls = [];
    const fetchCalls = [];
    const xhrSentUrls = [];
    const beaconCalls = [];
    const childFrames = [];
    const timerCalls = [];
    const intervalCalls = [];
    const evalCalls = [];
    const aelRegistered = [];
    let computedStyleCalls = 0;
    let mutationObserverCallback = null;
    let reloaded = false;

    const loc = {
        href,
        hostname,
        reload() { reloaded = true; }
    };
    if (ancestorOrigins !== undefined) loc.ancestorOrigins = ancestorOrigins;

    function FakeXHR() { this.__url = ''; this.onerror = null; }
    FakeXHR.prototype.open = function(method, u) { this.__url = u; };
    FakeXHR.prototype.send = function() { xhrSentUrls.push(this.__url); };

    function FakeEventTarget() {}
    FakeEventTarget.prototype.addEventListener = function(type, fn) {
        aelRegistered.push({ type, fn });
    };

    function FakeElementBase() {}
    FakeElementBase.prototype.setAttribute = function(k, v) {
        this.__attrs = this.__attrs || {};
        this.__attrs[k] = v;
    };

    const makeProtoWithSrc = () => {
        const proto = Object.create(FakeElementBase.prototype);
        Object.defineProperty(proto, 'src', {
            configurable: true,
            enumerable: true,
            get() { return this.__src || ''; },
            set(v) { this.__src = v; }
        });
        return proto;
    };

    const bodyEl = createFakeEl({ tagName: 'BODY', classes: ['no-scroll'], children: bodyElements });
    const allElements = [bodyEl];
    const collectAll = (el) => {
        if (!el || !el.querySelectorAll) return;
        const kids = el.querySelectorAll('*');
        for (const k of kids) {
            if (!allElements.includes(k)) {
                allElements.push(k);
                collectAll(k);
            }
        }
    };
    collectAll(bodyEl);

    const matchSelectorList = (sel) => {
        const parts = sel.split(',').map(s => s.trim().toLowerCase());
        return allElements.filter(el => {
            const tag = el.tagName.toLowerCase();
            return parts.some(p => {
                if (p === '*' || p === tag) return true;
                if (p.startsWith('.') && el.classList.contains(p.slice(1))) return true;
                if (p.startsWith('[') && p.endsWith(']') && el.hasAttribute(p.slice(1, -1))) return true;
                if (p.startsWith(tag + '[') && p.endsWith(']')) {
                    const attr = p.slice(tag.length + 1, -1);
                    return el.hasAttribute(attr);
                }
                if (p.startsWith(tag + '.') && el.classList.contains(p.slice(tag.length + 1))) return true;
                return false;
            });
        });
    };

    const pageWin = {
        location: loc,
        innerWidth: 1280,
        innerHeight: 720,
        URL,
        Set,
        Array,
        Proxy,
        Object,
        Function,
        RegExp,
        TypeError,
        ReferenceError,
        Promise,
        Date,
        Math,
        JSON: {
            parse: (s) => JSON.parse(s),
            stringify: (v) => JSON.stringify(v)
        },
        Response: {
            prototype: {
                json() { return Promise.resolve(this.__jsonBody); }
            }
        },
        setTimeout(cb, delay) {
            timerCalls.push({ cb, delay });
            return setTimeout(cb, delay);
        },
        clearTimeout,
        setInterval(cb, delay) {
            intervalCalls.push({ cb, delay });
            return 1;
        },
        eval(code) {
            evalCalls.push(code);
            return 'eval_ran:' + code;
        },
        CustomEvent: FakeCustomEvent,
        Event: FakeEvent,
        EventTarget: FakeEventTarget,
        Node: { ELEMENT_NODE: 1 },
        Element: { prototype: FakeElementBase.prototype },
        HTMLAnchorElement: { prototype: { click() { this.__nativeClicked = true; } } },
        HTMLIFrameElement: { prototype: makeProtoWithSrc() },
        HTMLScriptElement: { prototype: makeProtoWithSrc() },
        HTMLImageElement: { prototype: makeProtoWithSrc() },
        XMLHttpRequest: FakeXHR,
        fetch(input) {
            const reqUrl = typeof input === 'string' ? input : input.url;
            fetchCalls.push(reqUrl);
            return Promise.resolve({ ok: true, url: reqUrl });
        },
        navigator: {
            sendBeacon(u) { beaconCalls.push(u); return true; }
        },
        MutationObserver: class {
            constructor(cb) { mutationObserverCallback = cb; }
            observe() {}
        },
        navigation: {
            addEventListener(type, fn) { (navListeners[type] ||= []).push(fn); }
        },
        getComputedStyle(node) {
            computedStyleCalls++;
            // Simulate external AdGuard extension hiding cosmetic bait elements when enabled on this site
            if (externalAdGuardActive && node && (node.id === '__ad_kill_bait_en__' || node.id === '__ad_kill_bait_dbl__' || node.id === '__ad_kill_bait_cn__')) {
                return {
                    display: 'none', visibility: 'visible', pointerEvents: 'auto',
                    position: 'fixed', zIndex: 'auto', opacity: '1',
                    backgroundColor: 'transparent', backgroundImage: 'none',
                    getPropertyValue(p) { return this[p] || ''; }
                };
            }
            // Simulate own injected CSS hiding bait ONLY if our own style is NOT disabled during probe!
            if (
                node && node.id === '__ad_kill_bait_en__' &&
                addedStyles.some(s => !s.removed && !s.disabled && !(s.sheet && s.sheet.disabled) && s.css.includes('.adsbygoogle'))
            ) {
                return {
                    display: 'none', visibility: 'visible', pointerEvents: 'auto',
                    position: 'fixed', zIndex: 'auto', opacity: '1',
                    backgroundColor: 'transparent', backgroundImage: 'none',
                    getPropertyValue(p) { return this[p] || ''; }
                };
            }
            return node.__computedStyle || {
                display: 'block', visibility: 'visible', pointerEvents: 'auto',
                position: 'static', zIndex: 'auto', opacity: '1',
                backgroundColor: 'rgb(255, 255, 255)', backgroundImage: 'none',
                getPropertyValue(p) { return this[p] || ''; }
            };
        },
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        open(u, t) { openedCalls.push({ u, t }); return { real: true }; },
        addEventListener(type, fn) { (winListeners[type] ||= []).push(fn); },
        removeEventListener(type, fn) {
            if (!winListeners[type]) return;
            winListeners[type] = winListeners[type].filter(f => f !== fn);
        },
        dispatchEvent(ev) {
            (winListeners[ev.type] || []).slice().forEach(fn => fn(ev));
            return true;
        },
        postMessage(data, _origin, _sourceOverride) {
            const src = _sourceOverride;
            setTimeout(() => {
                (winListeners['message'] || []).slice().forEach(fn => fn({ data, source: src }));
            }, 0);
        },
        console: {
            log: (...a) => logs.push(a.join(' ')),
            warn: (...a) => logs.push('WARN: ' + a.join(' ')),
            error: (...a) => logs.push('ERR: ' + a.join(' '))
        },
        frames: childFrames
    };

    Object.defineProperty(pageWin.HTMLIFrameElement.prototype, 'contentWindow', {
        configurable: true, enumerable: true, get() { return this.__cw; }
    });
    Object.defineProperty(pageWin.HTMLIFrameElement.prototype, 'contentDocument', {
        configurable: true, enumerable: true, get() { return this.__cd; }
    });

    const doc = {
        readyState: 'interactive',
        referrer,
        currentScript: null,
        body: Object.assign(bodyEl, {
            querySelectorAll: matchSelectorList,
            appendChild(child) { return child; }
        }),
        head: { querySelectorAll: () => [] },
        querySelector: () => null,
        querySelectorAll: matchSelectorList,
        contains(el) { return Boolean(el && el.__inDoc); },
        addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
        documentElement: {
            clientWidth: 1280,
            clientHeight: 720,
            appendChild(node) {
                if (!strictCSP && node.tagName === 'SCRIPT') vm.runInNewContext(node.textContent, pageWin);
            }
        },
        createElement(tag) {
            return {
                tagName: tag.toUpperCase(),
                id: '',
                className: '',
                isConnected: true,
                textContent: '',
                setAttribute() {},
                remove() { this.isConnected = false; }
            };
        }
    };
    if (externalAdGuardDesktop) {
        pageWin.AG_onLoad = function() {};
    }
    pageWin.document = doc;
    pageWin.window = pageWin;
    pageWin.self = pageWin;

    const sandboxWin = {
        location: loc,
        frames: childFrames,
        CustomEvent: FakeCustomEvent,
        addEventListener: pageWin.addEventListener.bind(pageWin),
        removeEventListener: pageWin.removeEventListener.bind(pageWin),
        dispatchEvent: pageWin.dispatchEvent.bind(pageWin),
        postMessage: pageWin.postMessage.bind(pageWin)
    };
    sandboxWin.self = sandboxWin;
    sandboxWin.window = sandboxWin;

    if (isTop) {
        sandboxWin.top = sandboxWin;
        pageWin.top = pageWin;
    } else {
        if (topWindow && topWindow.frames) {
            topWindow.frames.push({
                postMessage(data, origin) { sandboxWin.postMessage(data, origin, topWindow); }
            });
        }
        sandboxWin.top = new Proxy(topWindow, {
            get(target, prop) {
                if (prop === 'location' && !sameOriginWithTop) throw new Error('SecurityError');
                if (prop === 'postMessage') {
                    return (data, origin) => target.postMessage(data, origin, {
                        postMessage(replyData, replyOrigin) {
                            sandboxWin.postMessage(replyData, replyOrigin, sandboxWin.top);
                        }
                    });
                }
                return target[prop];
            }
        });
        pageWin.top = sandboxWin.top;
    }

    const sandbox = {
        window: sandboxWin,
        self: sandboxWin,
        top: sandboxWin.top,
        unsafeWindow: pageWin,
        location: loc,
        document: doc,
        CustomEvent: FakeCustomEvent,
        CSS: { supports(expr) { return !expr.includes(':-abp-') && !expr.includes(':has-text'); } },
        URL, Set, Array, Promise, JSON, Date, Math,
        setTimeout, clearTimeout,
        requestAnimationFrame: (fn) => setTimeout(fn, 0),
        confirm: () => true,
        prompt: promptHandler,
        alert: () => {},
        console: pageWin.console,
        GM_getValue: storage.GM_getValue,
        GM_setValue: storage.GM_setValue,
        GM_deleteValue: storage.GM_deleteValue,
        GM_listValues: storage.GM_listValues,
        GM_addStyle(css) {
            const el = {
                css,
                disabled: false,
                sheet: { disabled: false },
                removed: false,
                remove() { this.removed = true; }
            };
            addedStyles.push(el);
            return el;
        },
        GM_xmlhttpRequest(opts) {
            httpCalls.push(opts.url);
            setTimeout(() => {
                if (Object.prototype.hasOwnProperty.call(httpMap, opts.url)) {
                    opts.onload({ status: 200, responseText: httpMap[opts.url] });
                } else {
                    opts.onerror(new Error('not mocked'));
                }
            }, 5);
        },
        GM_registerMenuCommand(title, cb) {
            const id = nextMenuId++;
            menusMap.set(id, { id, title, cb });
            return id;
        },
        GM_unregisterMenuCommand(id) { menusMap.delete(id); }
    };

    if (typeof beforeRun === 'function') beforeRun(pageWin);
    vm.runInNewContext(scriptCode, sandbox);

    return {
        win: sandboxWin,
        pageWin,
        doc,
        bodyEl,
        getMenus: () => Array.from(menusMap.values()),
        addedStyles,
        httpCalls,
        openedCalls,
        fetchCalls,
        xhrSentUrls,
        beaconCalls,
        timerCalls,
        intervalCalls,
        evalCalls,
        aelRegistered,
        logs,
        getLayoutCount: () => computedStyleCalls,
        wasReloaded: () => reloaded,
        fireDOMContentLoaded() {
            (docListeners.DOMContentLoaded || []).slice().forEach(fn => fn());
        },
        clickLink(linkHref, { target = '', rawHrefAttr = undefined, button = 0, isTrusted = true } = {}) {
            let prevented = false;
            const ev = {
                button, isTrusted,
                target: {
                    tagName: 'A', href: linkHref, parentElement: null,
                    getAttribute: (a) => {
                        if (a === 'target') return target;
                        if (a === 'href') return rawHrefAttr !== undefined ? rawHrefAttr : linkHref;
                        return null;
                    }
                },
                preventDefault() { prevented = true; },
                stopPropagation() {}
            };
            (docListeners.click || []).forEach(fn => fn(ev));
            return { prevented };
        },
        triggerNavigate(destUrl, { navigationType = 'push', cancelable = true, downloadRequest = null } = {}) {
            let prevented = false;
            const ev = {
                cancelable, navigationType, downloadRequest,
                destination: { url: destUrl },
                preventDefault() { prevented = true; }
            };
            (navListeners.navigate || []).forEach(fn => fn(ev));
            return { prevented };
        },
        triggerMutation(mutations) {
            assert(mutationObserverCallback, 'MutationObserver must exist');
            mutationObserverCallback(mutations);
        }
    };
}

async function runTests() {
    // Test 1: Disabled site has zero overhead
    {
        const storage = createStorage({});
        const top = createFrameEnv({ href: 'https://www.mainsite.com/v/1', isTop: true, storage });
        await new Promise(r => setTimeout(r, 30));
        assert.strictEqual(top.pageWin.__AD_KILL_CORE_ACTIVE__, undefined);
        assert.strictEqual(top.httpCalls.length, 0);
        assert.strictEqual(top.addedStyles.length, 0);
        assert.strictEqual(top.getMenus().length, 1);
        console.log('PASS Test 1: Disabled site has zero AdGuard / hook overhead');
    }

    // Test 2: Auto-detects external AdGuard OFF -> automatically fetches 4 filters to v5 cache & cleans legacy caches
    {
        const storage = createStorage({
            'defense_enabled_mainsite.com': true,
            'adguard_compiled_cache_v1': { old: 1 },
            'adguard_compiled_cache_v2': { old: 2 },
            'adguard_compiled_cache_v3': { old: 3 },
            'adguard_compiled_cache_v4': { old: 4 },
            'adguard_last_fetch_attempt': Date.now() // Legacy cooldown MUST NOT block fresh v5 fetch!
        });
        const top = createFrameEnv({
            href: 'https://www.mainsite.com/v/1',
            isTop: true,
            storage,
            externalAdGuardActive: false
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(top.httpCalls.length, 4, 'Auto-fetched all 4 default filters when external AdGuard is OFF');
        assert.strictEqual(storage.store['adguard_compiled_cache_v1'], undefined);
        assert.strictEqual(storage.store['adguard_compiled_cache_v2'], undefined);
        assert.strictEqual(storage.store['adguard_compiled_cache_v3'], undefined);
        assert.strictEqual(storage.store['adguard_compiled_cache_v4'], undefined);
        assert.strictEqual(storage.store['adguard_last_fetch_attempt'], undefined);
        assert(storage.store['adguard_compiled_cache_v5'], 'Saved compiled v5 cache');
        assert(!storage.store['adguard_compiled_cache_v5'].blockedDomains.includes('video-stream-host.net'), '$popup rule MUST NOT enter general blockedDomains');
        assert(storage.store['adguard_compiled_cache_v5'].popupBlockedDomains.includes('video-stream-host.net'), '$popup rule routed to popupBlockedDomains');
        assert.strictEqual(storage.store['adguard_ext_hint_mainsite.com'], 'off', 'Cached external AdGuard OFF hint for 0ms next load');
        const css = top.addedStyles[top.addedStyles.length - 1].css;
        assert(css.includes('.app-download-bar'), 'Annoyances filter (14_optimized) applied');
        assert(css.includes('.adsbygoogle'), 'English filter (2_optimized) applied');
        assert.match(top.getMenus()[3].title, /自动开启/, 'Menu reflects auto-enabled status');
        console.log('PASS Test 2: External AdGuard OFF -> auto-enables built-in AdGuard, fetches 4 filters to v5 cache');
    }

    // Test 3: Wildcard TLD (javbus.*) + Top 12 Scriptlets + #@%# subdomain exception (using per-site 'on' for 0ms document-start)
    {
        const storage = createStorage({
            'defense_adguard_mode_javbus.tv': 'on',
            'defense_adguard_mode_javbus.com.cn': 'on',
            'defense_enabled_javbus.tv': true,
            'defense_enabled_javbus.com.cn': true
        });
        // Warm cache first via a quick load
        createFrameEnv({ href: 'https://www.javbus.tv/1', isTop: true, storage });
        await new Promise(r => setTimeout(r, 50));

        // Now test fresh page load on www.javbus.tv with pre-warmed v3 cache (0ms document-start execution!)
        const adBtn = createFakeEl({ tagName: 'DIV', classes: ['ad-btn'], attributes: { onclick: 'pop()', 'data-ad': '1' } });
        const page = createFrameEnv({
            href: 'https://www.javbus.tv/watch/1',
            isTop: true,
            storage,
            bodyElements: [adBtn]
        });

        // 3a: Wildcard TLD CSS + :-abp-has promoted to native :has()!
        assert(page.addedStyles.length === 1);
        assert(page.addedStyles[0].css.includes('.jav-ad-banner'), 'javbus.* CSS rule matched javbus.tv');
        assert(page.addedStyles[0].css.includes('div.item:has(> a[href*="ads"])'), ':-abp-has promoted to native :has() CSS');

        // 3b: set-constant (top-level & nested chain)
        assert.strictEqual(page.pageWin.popFlag, false, 'set-constant popFlag=false');
        page.pageWin.adblock = {};
        assert.strictEqual(page.pageWin.adblock.detected, false, 'nested set-constant adblock.detected=false');

        // 3c: abort-on-property-read (nested ExoLoader.init)
        page.pageWin.ExoLoader = {};
        assert.throws(() => { return page.pageWin.ExoLoader.init; }, /__ad_kill_abort_/);

        // 3d: abort-on-property-write (popConfig)
        assert.throws(() => { page.pageWin.popConfig = { url: 'ad' }; }, /__ad_kill_abort_/);

        // 3e: abort-current-inline-script (only aborts when currentScript matches search!)
        page.doc.currentScript = { textContent: 'var safe = 1;' };
        assert.doesNotThrow(() => page.pageWin.inlineAdProp, 'Non-matching inline script allowed');
        page.doc.currentScript = { textContent: 'var x = evilInlineMarker();' };
        assert.throws(() => page.pageWin.inlineAdProp, /__ad_kill_abort_/, 'Matching inline script aborted');
        page.doc.currentScript = null;

        // 3f: prevent-addEventListener
        const et = new page.pageWin.EventTarget();
        et.addEventListener('click', function popunderTrigger() { return 1; });
        et.addEventListener('click', function normalPlayerClick() { return 2; });
        assert.strictEqual(page.aelRegistered.length, 1, 'Blocked ad listener, allowed normal listener');
        assert(String(page.aelRegistered[0].fn).includes('normalPlayerClick'));

        // 3g: prevent-setTimeout & prevent-setInterval
        const tBefore = page.timerCalls.length;
        page.pageWin.setTimeout(function launchAdModal() {}, 500);
        assert(!String(page.timerCalls[page.timerCalls.length - 1].cb).includes('launchAdModal'), 'Ad setTimeout neutralized');
        page.pageWin.setTimeout(function normalTimer() {}, 500);
        assert(String(page.timerCalls[page.timerCalls.length - 1].cb).includes('normalTimer'), 'Normal setTimeout preserved');
        assert(page.timerCalls.length >= tBefore + 2);

        page.pageWin.setInterval(function checkAdBlockLoop() {}, 1000);
        assert(!String(page.intervalCalls[page.intervalCalls.length - 1].cb).includes('checkAdBlockLoop'), 'Ad setInterval neutralized');

        // 3h: prevent-window-open (even for _self!)
        const w = page.pageWin.open('https://www.javbus.tv/promo_redirect/1', '_self');
        assert.strictEqual(w.closed, true, 'prevent-window-open blocked same-domain _self promo_redirect');

        // 3i: prevent-eval-if
        assert.strictEqual(page.pageWin.eval('obfuscatedAd()'), undefined, 'Blocked matching eval');
        assert.strictEqual(page.pageWin.eval('safeMath()'), 'eval_ran:safeMath()', 'Allowed normal eval');

        // 3j: json-prune
        const pruned = page.pageWin.JSON.parse('{"video":"ok","adPlacements":[1,2],"playerAds":[3]}');
        assert.strictEqual(pruned.video, 'ok');
        assert.strictEqual(pruned.adPlacements, undefined, 'json-prune removed adPlacements');
        assert.strictEqual(pruned.playerAds, undefined, 'json-prune removed playerAds');

        // 3k: remove-attr & remove-class on DOMContentLoaded
        page.fireDOMContentLoaded();
        assert.strictEqual(adBtn.hasAttribute('onclick'), false, 'remove-attr stripped onclick');
        assert.strictEqual(adBtn.hasAttribute('data-ad'), false, 'remove-attr stripped data-ad');
        assert.strictEqual(page.bodyEl.classList.contains('no-scroll'), false, 'remove-class stripped no-scroll');

        // 3l: Wildcard TLD with double ccTLD (m.javbus.com.cn) & #@%# exception (safe.javbus.tv)
        const cnPage = createFrameEnv({ href: 'https://m.javbus.com.cn/1', isTop: true, storage });
        assert.strictEqual(cnPage.pageWin.popFlag, false, 'javbus.* matched double-TLD m.javbus.com.cn');

        const excPage = createFrameEnv({ href: 'https://safe.javbus.tv/1', isTop: true, storage });
        assert.strictEqual(excPage.pageWin.popFlag, undefined, 'safe.javbus.* #@%# exception suppressed popFlag scriptlet');
        console.log('PASS Test 3: Wildcard TLDs (xxx.*) + Top 12 Scriptlets + #@%# exception all verified');
    }

    // Test 4: #?# Extended CSS (:has-text, :contains + :upward, :matches-css, :has(:has-text), video protection, #@?# exception)
    {
        const storage = createStorage({ 'defense_adguard_mode_javbus.tv': 'on', 'defense_enabled_javbus.tv': true });
        createFrameEnv({ href: 'https://www.javbus.tv/init', isTop: true, storage });
        await new Promise(r => setTimeout(r, 50));

        const cardAd = createFakeEl({ tagName: 'DIV', classes: ['card'], textContent: '澳门新葡京娱乐城' });
        const cardNormal = createFakeEl({ tagName: 'DIV', classes: ['card'], textContent: '正常影片介绍' });
        const cardVideoProtected = createFakeEl({ tagName: 'DIV', classes: ['card'], textContent: '澳门纪录片', hasProtectedDescendant: true });

        const appLink = createFakeEl({ tagName: 'A', textContent: '点击下载APP观看' });
        const midWrap = createFakeEl({ tagName: 'DIV', children: [appLink] });
        const outerBanner = createFakeEl({ tagName: 'DIV', classes: ['outer-ad'], children: [midWrap] });

        const floatAd = createFakeEl({ tagName: 'DIV', classes: ['float'], style: { position: 'fixed' } });
        const sponsorLink = createFakeEl({ tagName: 'A', textContent: '官方赞助商' });
        const sponsorBox = createFakeEl({ tagName: 'DIV', classes: ['box'], children: [sponsorLink] });

        const page = createFrameEnv({
            href: 'https://www.javbus.tv/list',
            isTop: true,
            storage,
            bodyElements: [cardAd, cardNormal, cardVideoProtected, outerBanner, floatAd, sponsorBox]
        });
        page.fireDOMContentLoaded();

        assert.strictEqual(cardAd.__inlineStyles.display, 'none', ':has-text(澳门) hid ad card');
        assert.strictEqual(cardNormal.__inlineStyles.display, undefined, 'Normal card untouched');
        assert.strictEqual(cardVideoProtected.__inlineStyles.display, undefined, 'Video container protected');
        assert.strictEqual(outerBanner.__inlineStyles.display, 'none', ':contains(下载APP):upward(2) hid outer ancestor');
        assert.strictEqual(floatAd.__inlineStyles.display, 'none', ':matches-css(position: fixed) hid float div');
        assert.strictEqual(sponsorBox.__inlineStyles.display, 'none', ':has(a:has-text(赞助)) hid sponsor box');

        // #@?# exception on safe.javbus.tv
        const cardSafe = createFakeEl({ tagName: 'DIV', classes: ['card'], textContent: '澳门' });
        const safePage = createFrameEnv({
            href: 'https://safe.javbus.tv/list',
            isTop: true,
            storage,
            bodyElements: [cardSafe]
        });
        safePage.fireDOMContentLoaded();
        assert.strictEqual(cardSafe.__inlineStyles.display, undefined, '#@?# exception honored on safe.javbus.tv');
        console.log('PASS Test 4: #?# Extended CSS (:has-text, :upward, :matches-css, :has, #@?#) verified');
    }

    // Test 5: $domain= scoped network rules, global ||host/path rules, and static ad element + ad-link sweeper!
    {
        const storage = createStorage({
            'defense_adguard_mode_javbus.tv': 'on',
            'defense_adguard_mode_other.com': 'on',
            'defense_enabled_javbus.tv': true,
            'defense_enabled_other.com': true
        });
        createFrameEnv({ href: 'https://www.javbus.tv/init', isTop: true, storage });
        await new Promise(r => setTimeout(r, 50));

        const staticAdImg = createFakeEl({ tagName: 'IMG', src: 'https://cdn.good.com/ads/banner_300.png' });
        const staticGoodImg = createFakeEl({ tagName: 'IMG', src: 'https://cdn.good.com/video/poster.jpg' });
        const staticAdBannerLink = createFakeEl({
            tagName: 'A',
            href: 'https://exoclick.com/click?id=99',
            textContent: ''
        });

        const javPage = createFrameEnv({
            href: 'https://www.javbus.tv/watch',
            isTop: true,
            storage,
            bodyElements: [staticAdImg, staticGoodImg, staticAdBannerLink]
        });
        javPage.fireDOMContentLoaded();

        // Global ||host/path rule blocks /ads/banner* while preserving /video/poster.jpg!
        assert.strictEqual(staticAdImg.removed, true, 'Static ||cdn.good.com/ads/banner* image removed');
        assert.strictEqual(staticGoodImg.removed, false, 'Same CDN legitimate poster preserved');
        assert.strictEqual(staticAdBannerLink.__inlineStyles.display, 'none', 'Static <a href="exoclick.com"> banner link hidden');

        // $domain=javbus.* blocks only-here-ad.net & same-domain /ads/popunder.js!
        let blockedDomainScoped = false;
        try { await javPage.pageWin.fetch('https://only-here-ad.net/a.js'); } catch (e) { blockedDomainScoped = true; }
        assert.strictEqual(blockedDomainScoped, true, '$domain=javbus.* blocked only-here-ad.net on javbus.tv');

        let blockedRelPath = false;
        try { await javPage.pageWin.fetch('https://www.javbus.tv/ads/popunder.js'); } catch (e) { blockedRelPath = true; }
        assert.strictEqual(blockedRelPath, true, 'Relative /ads/popunder.js$domain=javbus.* blocked even on same domain');

        // On other.com, only-here-ad.net is NOT blocked (domain-scoped isolation!)
        const otherPage = createFrameEnv({ href: 'https://www.other.com/page', isTop: true, storage });
        const okOther = await otherPage.pageWin.fetch('https://only-here-ad.net/a.js');
        assert.strictEqual(okOther.ok, true, '$domain=javbus.* did NOT leak to other.com');
        console.log('PASS Test 5: $domain= network rules, ||host/path rules & static ad element/link sweeper verified');
    }

    // Test 6: Security & Perf & Correctness regressions (SHA-256 verification, anti-spoof, zero sync reflow, EVT_UPDATE_CONFIG, CSP fallback)
    {
        // 6a: Verify SHA-256 matches Node crypto on UTF-8
        const shaMatch = scriptCode.match(/function utf8ToBytes[\s\S]*?function getSessionSecret/);
        const shaFn = new Function(shaMatch[0].replace('function getSessionSecret', '') + '; return sha256Hex;')();
        assert.strictEqual(
            shaFn('中文签名校验|12345|javbus.tv'),
            crypto.createHash('sha256').update('中文签名校验|12345|javbus.tv').digest('hex')
        );

        // 6b: Spoofed MSG_TEMP_BYPASS rejected, genuine signed bypass propagates
        const storage = createStorage({ 'defense_enabled_mainsite.com': true, 'defense_adguard_mode_mainsite.com': 'off' });
        const top = createFrameEnv({ href: 'https://www.mainsite.com/v/1', isTop: true, strictCSP: true, storage });
        assert.strictEqual(top.pageWin.__AD_KILL_CORE_ACTIVE__, true, 'Strict CSP fallback works');
        const iframe = createFrameEnv({
            href: 'https://player.cdn999.xyz/e/1',
            isTop: false,
            topWindow: top.win,
            ancestorOrigins: ['https://www.mainsite.com'],
            storage
        });
        iframe.pageWin.postMessage({
            type: '__ULTIMATE_AD_KILL_TEMP_BYPASS__',
            until: Date.now() + 999999,
            topBaseDomain: 'mainsite.com',
            proof: 'f'.repeat(64)
        }, '*');
        await new Promise(r => setTimeout(r, 30));
        assert.strictEqual(iframe.clickLink('https://evil.com').prevented, true, 'Spoofed bypass rejected');

        top.getMenus()[1].cb();
        await new Promise(r => setTimeout(r, 30));
        assert.strictEqual(iframe.clickLink('https://evil.com').prevented, false, 'Signed bypass propagated');

        // 6c: Zero sync layout read on 50 rapid attribute mutations
        const bar = createFakeEl({ tagName: 'DIV', style: { position: 'static' } });
        const beforeLayout = top.getLayoutCount();
        top.triggerMutation(Array.from({ length: 50 }, () => ({ type: 'attributes', target: bar })));
        assert.strictEqual(top.getLayoutCount(), beforeLayout, 'Zero sync layout reads in MutationObserver');
        console.log('PASS Test 6: Security, SHA-256, CSP fallback & zero sync layout regressions verified');
    }

    // Test 7: Auto-detection of external AdGuard (ON -> auto off; OFF -> auto on + iframe sync) + per-main-domain manual off isolation + anti-conflict fixes!
    {
        // 7a: External AdGuard IS ON (cosmetic bait hidden) -> built-in AdGuard auto-sleeps on top + iframe (ZERO fetches, ZERO CSS, ZERO network hooks!)
        const storage1 = createStorage({ 'defense_enabled_mainsite.com': true });
        const topWithAg = createFrameEnv({
            href: 'https://www.mainsite.com/watch/1',
            isTop: true,
            storage: storage1,
            externalAdGuardActive: true
        });
        const iframeWithAg = createFrameEnv({
            href: 'https://player.cdn999.xyz/e/1',
            isTop: false,
            topWindow: topWithAg.win,
            ancestorOrigins: ['https://www.mainsite.com'],
            storage: storage1
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(topWithAg.httpCalls.length, 0, 'External AdGuard ON -> zero filter fetches');
        assert.strictEqual(topWithAg.addedStyles.length, 0, 'External AdGuard ON -> zero built-in CSS on top');
        assert.strictEqual(iframeWithAg.addedStyles.length, 0, 'External AdGuard ON -> zero built-in CSS on iframe');
        assert.match(topWithAg.getMenus()[3].title, /自动关闭（外部 AdGuard 已开启）/, 'Menu shows auto-off due to external AdGuard');
        // Core popup/cross-domain protection STILL active!
        assert.strictEqual(topWithAg.clickLink('https://evil.com').prevented, true);
        assert.strictEqual(iframeWithAg.clickLink('https://evil.com').prevented, true);

        // 7b: AdGuard Desktop detected via AG_onLoad -> also auto-sleeps!
        const storageDesktop = createStorage({ 'defense_enabled_mainsite.com': true });
        const topDesktopAg = createFrameEnv({
            href: 'https://www.mainsite.com/watch/1',
            isTop: true,
            storage: storageDesktop,
            externalAdGuardDesktop: true
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(topDesktopAg.httpCalls.length, 0, 'AdGuard Desktop detected -> zero built-in AdGuard fetches');
        assert.match(topDesktopAg.getMenus()[3].title, /自动关闭/, 'AdGuard Desktop detected -> menu shows auto-off');

        // 7c: External AdGuard OFF -> auto-enables built-in AdGuard on top AND syncs to early + late iframes, AND manual off ONLY affects current baseDomain!
        const storage2 = createStorage({
            'defense_enabled_sitea.com': true,
            'defense_enabled_siteb.com': true
        });
        const topA = createFrameEnv({
            href: 'https://www.sitea.com/v/1',
            isTop: true,
            storage: storage2,
            externalAdGuardActive: false
        });
        const earlyIframeA = createFrameEnv({
            href: 'https://player.cdn999.xyz/e/1',
            isTop: false,
            topWindow: topA.win,
            ancestorOrigins: ['https://www.sitea.com'],
            storage: storage2
        });
        await new Promise(r => setTimeout(r, 220));
        assert(topA.addedStyles.length >= 1, 'External AdGuard OFF -> topA auto-enabled built-in AdGuard CSS');
        assert(earlyIframeA.addedStyles.length >= 1, 'External AdGuard OFF -> early iframe synced & applied built-in AdGuard CSS');
        // Lazy network hook now blocks exoclick.com in both topA and iframe!
        let fetchBlockedOnTopA = false;
        try { await topA.pageWin.fetch('https://exoclick.com/ad.js'); } catch (e) { fetchBlockedOnTopA = true; }
        assert.strictEqual(fetchBlockedOnTopA, true, 'Lazy fetch hook activated after auto-detect');

        // Late-loading iframe inserted AFTER detection finished ALSO gets active=true via MSG_REGISTER_FRAME reply!
        const lateIframeA = createFrameEnv({
            href: 'https://player2.cdn999.xyz/e/2',
            isTop: false,
            topWindow: topA.win,
            ancestorOrigins: ['https://www.sitea.com'],
            storage: storage2
        });
        await new Promise(r => setTimeout(r, 40));
        assert(lateIframeA.addedStyles.length >= 1, 'Late-loading iframe immediately received signed MSG_ADGUARD_STATE=true');

        // Spoofed MSG_ADGUARD_STATE(active:false) from rogue page script in iframe MUST be ignored!
        lateIframeA.pageWin.postMessage({
            type: '__ULTIMATE_AD_KILL_ADGUARD_STATE__',
            active: false,
            topBaseDomain: 'sitea.com',
            proof: '0'.repeat(64)
        }, '*');
        await new Promise(r => setTimeout(r, 30));
        assert.strictEqual(lateIframeA.addedStyles[0].removed, false, 'Spoofed MSG_ADGUARD_STATE rejected');

        // User manually clicks menu item #4 on sitea.com -> sets defense_adguard_mode_sitea.com = 'off' ONLY for sitea.com!
        topA.getMenus()[3].cb();
        assert.strictEqual(storage2.store['defense_adguard_mode_sitea.com'], 'off', 'Manual off stored for sitea.com');
        assert.strictEqual(storage2.store['defense_adguard_mode_siteb.com'], undefined, 'siteb.com untouched');

        // Reload sitea.com -> built-in AdGuard stays manually OFF even though external AdGuard is OFF!
        const topAReloaded = createFrameEnv({
            href: 'https://m.sitea.com/v/2',
            isTop: true,
            storage: storage2,
            externalAdGuardActive: false
        });
        const iframeAReloaded = createFrameEnv({
            href: 'https://player.cdn999.xyz/e/3',
            isTop: false,
            topWindow: topAReloaded.win,
            ancestorOrigins: ['https://m.sitea.com'],
            storage: storage2
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(topAReloaded.addedStyles.length, 0, 'Manual off honored on m.sitea.com (same baseDomain)');
        assert.strictEqual(iframeAReloaded.addedStyles.length, 0, 'Manual off also respected by following iframe on sitea.com');
        assert.match(topAReloaded.getMenus()[3].title, /已手动关闭/, 'Menu shows manually off');

        // Meanwhile on siteb.com -> STILL auto-enables built-in AdGuard (per-main-domain isolation)!
        const topB = createFrameEnv({
            href: 'https://www.siteb.com/v/1',
            isTop: true,
            storage: storage2,
            externalAdGuardActive: false
        });
        await new Promise(r => setTimeout(r, 200));
        assert(topB.addedStyles.length >= 1, 'siteb.com unaffected by sitea.com manual off -> auto-enabled!');

        // 7d: window.open is configurable:true, local.adguard.org allowed, overlays protected, iframe #/_blank buttons safe
        topWithAg.pageWin.open = () => ({ rogue: true });
        assert.strictEqual(topWithAg.pageWin.open('https://evil.com', '_blank').closed, true);
        assert.doesNotThrow(() => {
            Object.defineProperty(topWithAg.pageWin, 'open', { configurable: true, value: () => ({ adguard: true }) });
        }, 'AdGuard redefining window.open MUST NOT throw TypeError');
        assert.strictEqual(topWithAg.clickLink('https://local.adguard.org/assistant').prevented, false);

        const agPicker = createFakeEl({ tagName: 'DIV', id: 'adguard-element-picker', style: { position: 'fixed', zIndex: '2147483647', backgroundColor: 'transparent' } });
        const playerClickLayer = createFakeEl({ tagName: 'DIV', classes: ['jw-click-layer'], style: { position: 'absolute', zIndex: '99999', backgroundColor: 'transparent' } });
        const lowZDiv = createFakeEl({ tagName: 'DIV', style: { position: 'fixed', zIndex: '1000', backgroundColor: 'transparent' } });
        const videoSiblingLayer = createFakeEl({ tagName: 'DIV', style: { position: 'absolute', zIndex: '99999', backgroundColor: 'transparent' } });
        createFakeEl({ tagName: 'DIV', hasProtectedDescendant: true, children: [videoSiblingLayer] });
        const realTrap = createFakeEl({ tagName: 'A', href: 'https://evil.com', style: { position: 'fixed', zIndex: '99999', backgroundColor: 'rgba(0,0,0,0)' } });

        topWithAg.triggerMutation([{ type: 'childList', addedNodes: [agPicker, playerClickLayer, lowZDiv, videoSiblingLayer, realTrap] }]);
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(agPicker.removed, false);
        assert.strictEqual(playerClickLayer.removed, false);
        assert.strictEqual(lowZDiv.removed, false);
        assert.strictEqual(videoSiblingLayer.removed, false);
        assert.strictEqual(realTrap.removed, true);

        assert.strictEqual(iframeWithAg.clickLink('https://player.cdn999.xyz/e/1#', { target: '_blank', rawHrefAttr: '#' }).prevented, false);
        assert.strictEqual(iframeWithAg.clickLink('javascript:void(0)', { target: '_blank', rawHrefAttr: 'javascript:void(0)' }).prevented, false);
        assert.strictEqual(iframeWithAg.clickLink('https://player.cdn999.xyz/go?ad=1', { target: '_blank', rawHrefAttr: '/go?ad=1' }).prevented, true);

        // 7e: Pre-existing AdGuard abort getter yields cleanly & independent Scriptlets toggle works
        const storageSc = createStorage({
            'defense_adguard_mode_javbus.tv': 'on',
            'defense_enabled_javbus.tv': true,
            'adguard_compiled_cache_v5': {
                updatedAt: Date.now(),
                stats: {},
                domainScriptlets: {
                    'javbus.*': [
                        ['abort-on-property-read', 'PreExistingAgProp.sub'],
                        ['abort-on-property-write', 'PreExistingAgProp']
                    ]
                }
            }
        });
        let agGetterTriggered = false;
        createFrameEnv({
            href: 'https://www.javbus.tv/1',
            isTop: true,
            storage: storageSc,
            beforeRun(pw) {
                Object.defineProperty(pw, 'PreExistingAgProp', {
                    configurable: true,
                    get() { agGetterTriggered = true; throw new Error('AdGuard abort!'); }
                });
            }
        });
        assert.strictEqual(agGetterTriggered, false, 'Pre-existing AdGuard getter never triggered');

        const storageNoSc = createStorage({
            'defense_adguard_mode_javbus.tv': 'on',
            'adguard_scriptlets_enabled': false,
            'defense_enabled_javbus.tv': true,
            'adguard_compiled_cache_v5': {
                updatedAt: Date.now(),
                stats: {},
                domainHide: { 'javbus.*': ['.ad-x'] },
                domainScriptlets: { 'javbus.*': [['set-constant', 'popFlag', 'false']] }
            }
        });
        const pageNoSc = createFrameEnv({ href: 'https://www.javbus.tv/1', isTop: true, storage: storageNoSc });
        assert.strictEqual(pageNoSc.pageWin.popFlag, undefined);
        assert(pageNoSc.addedStyles[0].css.includes('.ad-x'));

        console.log('PASS Test 7: External AdGuard auto-detect, per-domain manual off isolation, iframe sync & anti-conflict fixes verified');
    }

    // Test 8: v0.5.0 video-page ad-blocking & coexistence upgrades
    // - CSS selectors containing `;` inside `[style="...;..."]`
    // - Resource-typed `$image` / `$popup` / `$redirect=noopjs` / `.gif|$image,third-party,domain=...` / IP host rules
    // - Full-page static sweep beyond 200 nodes + lazy `data-src` + empty `<a>` wrapper collapse
    // - `:scope` fix for `#?#.row:has(> a:contains(...))`
    // - Shadow DOM overlay protection
    // - 0ms cached-hint document-start + self-healing retreat when external AdGuard re-enabled + cross-origin iframe probe
    // - New scriptlets: prevent-fetch, prevent-xhr, prevent-element-src-loading, adjust-setTimeout
    {
        const V5_RULES = `
! v0.5.0 Real-World Video Site Rules
videosite.com##div[style="height:160px; max-width:100%; width:945px;"]
videosite.com#?#.content > div:not([class]):has(> [style="display: flex; justify-content: space-between; width: 100%;"])
videosite.com#?#.row:has(> a:contains(/^AD$/))
||banner-img-cdn.com^$third-party,image
||videosite.com/fc/$image
||popup-promo.biz^$popup
||redirect-ad.net^$script,redirect=noopjs
||192.151.218.66^$third-party
.gif|$image,third-party,domain=videosite.com
videosite.com#%#//scriptlet('prevent-fetch', 'url:/api/get_banner_ads')
videosite.com#%#//scriptlet('prevent-xhr', '/api/xhr_ads')
videosite.com#%#//scriptlet('prevent-element-src-loading', 'script', 'evil_loader.js')
videosite.com#%#//scriptlet('adjust-setTimeout', 'countdownTimer', '1000', '0.1')
##.adsbygoogle
`;
        const v5Http = {
            'https://filters.adtidy.org/extension/chromium/filters/224.txt': V5_RULES,
            'https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt': '##.adsbygoogle',
            'https://filters.adtidy.org/extension/chromium/filters/19.txt': '',
            'https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt': ''
        };
        const storage = createStorage({ 'defense_enabled_videosite.com': true });

        // First load warms v5 cache & records adguard_ext_hint_videosite.com = 'off'
        const firstVisit = createFrameEnv({
            href: 'https://www.videosite.com/v/1',
            isTop: true,
            storage,
            httpMap: v5Http,
            externalAdGuardActive: false
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(storage.store['adguard_ext_hint_videosite.com'], 'off');

        // Build a realistic video page: 250 normal links ABOVE the video + ads BELOW the video at index > 250!
        const aboveLinks = Array.from({ length: 250 }, (_, i) =>
            createFakeEl({ tagName: 'A', href: `https://www.videosite.com/v/${i}`, textContent: `Video ${i}` })
        );
        const belowLazyAdImg = createFakeEl({
            tagName: 'IMG',
            attributes: { 'data-src': 'https://banner-img-cdn.com/below_video.webp' }
        });
        const belowAdAnchorWrap = createFakeEl({
            tagName: 'A',
            href: 'https://www.videosite.com/go/1',
            textContent: '',
            children: [belowLazyAdImg]
        });
        const belowSameDomImgAd = createFakeEl({
            tagName: 'IMG',
            src: 'https://www.videosite.com/fc/ad1.jpg'
        });
        const belowThirdPartyGif = createFakeEl({
            tagName: 'IMG',
            src: 'https://othercdn.xyz/promo.gif'
        });
        const sameDomainNormalGif = createFakeEl({
            tagName: 'IMG',
            src: 'https://www.videosite.com/static/loading.gif'
        });
        const belowPopupBannerLink = createFakeEl({
            tagName: 'A',
            href: 'https://popup-promo.biz/click',
            textContent: '免费看片'
        });
        const scopedAdBadge = createFakeEl({ tagName: 'A', textContent: 'AD' });
        const scopedAdRow = createFakeEl({ tagName: 'DIV', classes: ['row'], children: [scopedAdBadge] });

        // Visit #2: Cached hint === 'off' -> 0ms document-start activation!
        const secondVisit = createFrameEnv({
            href: 'https://www.videosite.com/v/2',
            isTop: true,
            storage,
            httpMap: v5Http,
            bodyElements: [
                ...aboveLinks,
                belowAdAnchorWrap,
                belowSameDomImgAd,
                belowThirdPartyGif,
                sameDomainNormalGif,
                belowPopupBannerLink,
                scopedAdRow
            ],
            externalAdGuardActive: false
        });

        // 8a: 0ms CSS applied immediately at document-start including `;` attribute selectors!
        assert.strictEqual(secondVisit.addedStyles.length, 1, '0ms document-start CSS applied via cached hint');
        assert(secondVisit.addedStyles[0].css.includes('div[style="height:160px; max-width:100%; width:945px;"]'), 'CSS with ; inside [style="..."] preserved');
        assert(secondVisit.addedStyles[0].css.includes('[style="display: flex; justify-content: space-between; width: 100%;"]'), '#?# :has(> [style="...;..."]) promoted to native CSS');

        // 8b: Resource-typed isolation!
        // $image-only rule MUST NOT block fetch/XHR, MUST block <img>!
        const fetchImgDomOk = await secondVisit.pageWin.fetch('https://banner-img-cdn.com/stream.m3u8');
        assert.strictEqual(fetchImgDomOk.ok, true, '$image-only rule NEVER blocks fetch/video stream');
        // $popup-only rule MUST NOT block fetch/XHR, MUST block window.open & <a> banner!
        const fetchPopupDomOk = await secondVisit.pageWin.fetch('https://popup-promo.biz/video.m3u8');
        assert.strictEqual(fetchPopupDomOk.ok, true, '$popup-only rule NEVER blocks fetch/video stream');
        // $redirect=noopjs & IP rule DO block fetch!
        let redirectBlocked = false;
        try { await secondVisit.pageWin.fetch('https://redirect-ad.net/a.js'); } catch (e) { redirectBlocked = true; }
        assert.strictEqual(redirectBlocked, true, '$redirect=noopjs blocked fetch');
        let ipBlocked = false;
        try { await secondVisit.pageWin.fetch('https://192.151.218.66/ad.js'); } catch (e) { ipBlocked = true; }
        assert.strictEqual(ipBlocked, true, 'IP host rule blocked fetch');

        // 8c: New scriptlets (prevent-fetch, prevent-xhr, prevent-element-src-loading, adjust-setTimeout)!
        const pfRes = await secondVisit.pageWin.fetch('https://www.videosite.com/api/get_banner_ads?p=1');
        assert.strictEqual(pfRes.status, 200, 'prevent-fetch returned synthetic 200 response');
        assert.strictEqual(secondVisit.fetchCalls.length, 2, 'prevent-fetch did not reach real network');
        const xhr = new secondVisit.pageWin.XMLHttpRequest();
        let xhrLoaded = false;
        xhr.onload = () => { xhrLoaded = true; };
        xhr.open('GET', 'https://www.videosite.com/api/xhr_ads');
        xhr.send();
        assert.strictEqual(xhrLoaded, true, 'prevent-xhr fired synthetic onload');
        assert.strictEqual(secondVisit.xhrSentUrls.length, 0, 'prevent-xhr never hit network');
        const fakeScript = Object.create(secondVisit.pageWin.HTMLScriptElement.prototype);
        fakeScript.src = 'https://www.videosite.com/js/evil_loader.js';
        assert.strictEqual(fakeScript.__src, undefined, 'prevent-element-src-loading blocked matching script src');
        secondVisit.pageWin.setTimeout(function countdownTimer() {}, 1000);
        assert.strictEqual(secondVisit.timerCalls[secondVisit.timerCalls.length - 1].delay, 100, 'adjust-setTimeout boosted 1000ms -> 100ms');

        // 8d: Full-page sweep past 200 elements + lazy data-src + empty <a> collapse + .gif| 3p vs 1p + :scope > fix!
        secondVisit.fireDOMContentLoaded();
        assert.strictEqual(belowLazyAdImg.removed, true, 'Lazy data-src ad image past index 250 removed');
        assert.strictEqual(belowAdAnchorWrap.__inlineStyles.display, 'none', 'Empty parent <a> wrapper collapsed');
        assert.strictEqual(belowSameDomImgAd.removed, true, '||videosite.com/fc/$image removed same-domain ad image');
        assert.strictEqual(belowThirdPartyGif.removed, true, '.gif|$image,third-party removed third-party GIF');
        assert.strictEqual(sameDomainNormalGif.removed, false, '.gif|$image,third-party preserved same-domain GIF');
        assert.strictEqual(belowPopupBannerLink.__inlineStyles.display, 'none', '$popup banner link past index 250 hidden');
        assert.strictEqual(scopedAdRow.__inlineStyles.display, 'none', ':scope > fix matched #?#.row:has(> a:contains(/^AD$/))');

        // 8e: Self-probe check does NOT false-detect own CSS (after 200ms style still active!)
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(secondVisit.addedStyles[0].removed, false, 'Own CSS temporarily disabled during probe -> no false self-detection');
        assert.strictEqual(storage.store['adguard_ext_hint_videosite.com'], 'off');

        // 8f: Shadow DOM host overlay protected (AdGuard Assistant picker)
        const shadowOverlay = createFakeEl({
            tagName: 'DIV',
            shadowRoot: {},
            style: { position: 'fixed', zIndex: '2147483647', backgroundColor: 'transparent' }
        });
        secondVisit.triggerMutation([{ type: 'childList', addedNodes: [shadowOverlay] }]);
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(shadowOverlay.removed, false, 'Shadow DOM host overlay protected');

        // 8g: Cross-origin iframe with external AdGuard active yields even when top has external AdGuard OFF!
        const crossIframeWithExtAg = createFrameEnv({
            href: 'https://player.othercdn.xyz/e/1',
            isTop: false,
            topWindow: secondVisit.win,
            ancestorOrigins: ['https://www.videosite.com'],
            storage,
            externalAdGuardActive: true
        });
        await new Promise(r => setTimeout(r, 60));
        assert.strictEqual(crossIframeWithExtAg.addedStyles.length, 0, 'Cross-origin iframe detected external AdGuard ON and yielded');

        // 8h: Self-healing retreat! User turns external AdGuard BACK ON for videosite.com -> cached hint auto-retreats cleanly!
        const thirdVisitWithExtOn = createFrameEnv({
            href: 'https://www.videosite.com/v/3',
            isTop: true,
            storage,
            httpMap: v5Http,
            bodyElements: [belowPopupBannerLink],
            externalAdGuardActive: true
        });
        await new Promise(r => setTimeout(r, 200));
        assert.strictEqual(thirdVisitWithExtOn.addedStyles[0].removed, true, 'Retreated built-in CSS when external AdGuard turned back ON');
        assert.strictEqual(storage.store['adguard_ext_hint_videosite.com'], 'on', 'Updated cached hint to ON');
        assert.match(thirdVisitWithExtOn.getMenus()[3].title, /自动关闭（外部 AdGuard 已开启）/);

        console.log('PASS Test 8: v0.5.0 CSS semicolons, $image/$popup buckets, >200 sweep, :scope, ShadowDOM, 0ms hint & self-healing retreat verified');
    }

    console.log('ALL 8 COMPREHENSIVE V0.5.0 TEST SUITES PASSED!');
}

runTests().catch(err => {
    console.error(err);
    process.exit(1);
});
