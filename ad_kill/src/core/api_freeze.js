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
