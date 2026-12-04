// ==UserScript==
// @name         终极弹窗广告拦截器 (底层冻结+透明层粉碎)
// @namespace    http://tampermonkey.net/
// @version      0.2.0
// @description  暴力拦截流氓弹窗、粉碎全屏透明广告层、冻结 window.open。支持按主站独立开启（默认关闭），内嵌框架(iframe)默认跟随主站开启，支持 CSP 兜底、临时放行、拦截计数与单框架豁免。
// @author       Tampermonkey Script Expert
// @match        *://*/*
// @match        <all_urls>
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        unsafeWindow
// @license      MIT
// ==/UserScript==

(function() {
    'use strict';

    const MSG_QUERY_TOP = '__ULTIMATE_AD_KILL_QUERY_TOP__';
    const MSG_REPLY_TOP = '__ULTIMATE_AD_KILL_REPLY_TOP__';
    const MSG_REGISTER_FRAME = '__ULTIMATE_AD_KILL_REGISTER_FRAME__';
    const MSG_REPORT_BLOCK = '__ULTIMATE_AD_KILL_REPORT_BLOCK__';
    const MSG_TEMP_BYPASS = '__ULTIMATE_AD_KILL_TEMP_BYPASS__';

    const TEMP_BYPASS_DURATION_MS = 15000;
    const INSTANCE_TOKEN = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
    const EVT_BLOCK_NOTIFY = `__ad_kill_blk_${INSTANCE_TOKEN}`;
    const EVT_TEMP_BYPASS = `__ad_kill_byp_${INSTANCE_TOKEN}`;

    // 智能提取主域名（处理子域名，使其对整个网站及其所有分站生效）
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

    // 检测当前是否为顶层窗口
    let isTopFrame = true;
    try {
        isTopFrame = (window.self === window.top);
    } catch (e) {
        isTopFrame = false;
    }

    // 在 iframe 中同步探测顶层主站域名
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

    // 异步向顶层主站确认域名（兜底处理 Firefox 无 ancestorOrigins 且嵌套 iframe / no-referrer 的情况）
    function queryTopDomainAsync(callback) {
        const requestId = `${Date.now()}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
        const onMessage = (event) => {
            const data = event.data;
            if (!data || data.type !== MSG_REPLY_TOP || data.requestId !== requestId) return;
            if (typeof data.topBaseDomain !== 'string' || !data.topBaseDomain) return;
            window.removeEventListener('message', onMessage);
            callback(getBaseDomain(data.topBaseDomain));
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

    // 向所有子级 iframe 广播临时放行时间戳
    function broadcastTempBypassToChildren(until) {
        try {
            const len = window.frames ? window.frames.length : 0;
            for (let i = 0; i < len; i++) {
                try {
                    window.frames[i].postMessage({
                        type: MSG_TEMP_BYPASS,
                        until
                    }, '*');
                } catch (e) {}
            }
        } catch (e) {}
    }

    function applyTempBypassLocally(until) {
        try {
            const Ctor = (typeof CustomEvent === 'function') ? CustomEvent : window.CustomEvent;
            window.dispatchEvent(new Ctor(EVT_TEMP_BYPASS, { detail: String(until) }));
        } catch (e) {}
        broadcastTempBypassToChildren(until);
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

        const topBaseDomain = (config && config.topBaseDomain) || '';
        const isCrossOriginSubframe = Boolean(config && config.isCrossOriginSubframe);
        const eventBlockName = config && config.eventBlockName;
        const eventBypassName = config && config.eventBypassName;

        let tempBypassUntil = 0;
        function isTempBypassed() {
            return tempBypassUntil > 0 && Date.now() < tempBypassUntil;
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

        // --- 核心辅助：原生环境内的跨站识别系统 ---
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
        const allowedDomains = new Set([currentBaseDomain]);
        if (topBaseDomain) {
            allowedDomains.add(topBaseDomain);
        }

        function isCrossDomain(urlStr) {
            if (!urlStr) return false;
            try {
                const targetUrl = new win.URL(urlStr, win.location.href);
                // 仅校验 http/https 协议，放行 javascript:, mailto: 等
                if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') return false;
                return !allowedDomains.has(getDomain(targetUrl.hostname));
            } catch (e) {
                return false; // 解析失败的畸形 URL 暂不当做跨域处理
            }
        }

        function createFakeWindowProxy() {
            return new win.Proxy({}, {
                get: function(t, prop) {
                    if (prop === 'closed') return true;
                    if (prop === 'focus' || prop === 'blur' || prop === 'close') return function() {};
                    return function() {};
                }
            });
        }

        // --- 1. 底层 API 绝对冻结 (window.open) ---
        const originalWindowOpen = win.open;
        const hijackedOpen = function(url, target, features) {
            const targetUrl = url || 'about:blank';

            if (isTempBypassed()) {
                console.log(`[终极防御系统] 临时放行生效中，允许 window.open -> ${targetUrl}`);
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

        // --- 1.5 同步冻结新建同源 iframe 的 contentWindow.open（防止同步借壳弹窗绕过） ---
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

                    if (!isTempBypassed()) {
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

        // --- 3. 透明遮罩层粉碎机 + Meta Refresh 清理 (MutationObserver + 延迟样式监测) ---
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

        function isSuspiciousOverlay(node) {
            if (!node || node.nodeType !== win.Node.ELEMENT_NODE) return false;
            if (PROTECTED_TAGS.has(node.tagName)) return false;
            if (node.isConnected === false) return false;

            // 保护包含真实媒体或表单控件的容器，避免误杀播放器全屏外壳/登录弹窗
            if (node.querySelector && node.querySelector('video, audio, iframe, canvas, input, textarea')) {
                return false;
            }

            const style = win.getComputedStyle(node);
            if (!style || style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
                return false;
            }

            const zIndex = parseInt(style.zIndex, 10);
            if ((style.position === 'absolute' || style.position === 'fixed') &&
                !isNaN(zIndex) && zIndex >= 999) {

                const vw = win.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 0;
                const vh = win.innerHeight || (doc.documentElement && doc.documentElement.clientHeight) || 0;
                if (vw <= 0 || vh <= 0) return false;

                const rect = node.getBoundingClientRect();
                const coversWidth = rect.width >= vw * 0.8;
                const coversHeight = rect.height >= vh * 0.8;

                if (coversWidth && coversHeight) {
                    const opacity = parseFloat(style.opacity);
                    const noBgImage = !style.backgroundImage || style.backgroundImage === 'none';
                    const transparentBg = noBgImage && isTransparentBg(style.backgroundColor);

                    if ((!isNaN(opacity) && opacity < 0.1) || transparentBg) {
                        const textLen = (node.textContent || '').trim().length;
                        if (textLen <= 20) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        function checkMetaRefresh(metaNode) {
            if (!metaNode || metaNode.tagName !== 'META') return;
            const httpEquiv = (metaNode.getAttribute && metaNode.getAttribute('http-equiv')) || '';
            if (httpEquiv.toLowerCase() !== 'refresh') return;
            const content = (metaNode.getAttribute && metaNode.getAttribute('content')) || '';
            const match = content.match(/url\s*=\s*['"]?([^'"\s;]+)['"]?/i);
            if (match && match[1] && isCrossDomain(match[1]) && !isTempBypassed()) {
                console.warn(`[终极防御系统] 拦截并移除跨站 meta refresh 重定向 -> ${match[1]}`);
                metaNode.remove();
                reportBlock('meta_refresh', match[1]);
            }
        }

        function inspectElementAndTree(root) {
            if (!root || root.nodeType !== win.Node.ELEMENT_NODE) return;
            if (root.tagName === 'META') {
                checkMetaRefresh(root);
                return;
            }
            if (root.tagName === 'IFRAME') {
                freezeIframeElement(root);
            }
            if (isSuspiciousOverlay(root)) {
                console.warn('[终极防御系统] 发现并粉碎全屏透明点击陷阱(Overlay)!', root);
                root.remove();
                reportBlock('overlay', root.href || root.tagName);
                return;
            }
            if (root.querySelectorAll) {
                const metas = root.querySelectorAll('meta[http-equiv]');
                for (let i = 0; i < metas.length; i++) {
                    checkMetaRefresh(metas[i]);
                }

                const iframes = root.querySelectorAll('iframe');
                for (let i = 0; i < iframes.length; i++) {
                    freezeIframeElement(iframes[i]);
                }

                const candidates = root.querySelectorAll('a, div, ins');
                const limit = Math.min(candidates.length, 60);
                for (let i = 0; i < limit; i++) {
                    const el = candidates[i];
                    if (el.isConnected !== false && isSuspiciousOverlay(el)) {
                        console.warn('[终极防御系统] 发现并粉碎嵌套透明点击陷阱(Overlay)!', el);
                        el.remove();
                        reportBlock('overlay_nested', el.href || el.tagName);
                    }
                }
            }
        }

        try {
            const observer = new win.MutationObserver((mutations) => {
                for (let i = 0; i < mutations.length; i++) {
                    const mutation = mutations[i];
                    if (mutation.type === 'attributes') {
                        const target = mutation.target;
                        if (target && target.nodeType === win.Node.ELEMENT_NODE) {
                            if (target.tagName === 'META') {
                                checkMetaRefresh(target);
                            } else if (isSuspiciousOverlay(target)) {
                                console.warn('[终极防御系统] 发现并粉碎延迟变形透明陷阱(Overlay)!', target);
                                target.remove();
                                reportBlock('overlay_attr', target.href || target.tagName);
                            }
                        }
                        continue;
                    }
                    for (let j = 0; j < mutation.addedNodes.length; j++) {
                        inspectElementAndTree(mutation.addedNodes[j]);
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

            // DOM 就绪后补扫存量节点，防止早期注入或延迟样式漏网
            const sweepExisting = () => {
                if (doc.head) {
                    const metas = doc.head.querySelectorAll('meta[http-equiv]');
                    for (let i = 0; i < metas.length; i++) checkMetaRefresh(metas[i]);
                }
                if (doc.body) {
                    const candidates = doc.body.querySelectorAll('a, div, ins');
                    const limit = Math.min(candidates.length, 120);
                    for (let i = 0; i < limit; i++) {
                        const el = candidates[i];
                        if (el.isConnected !== false && isSuspiciousOverlay(el)) {
                            console.warn('[终极防御系统] 存量扫描粉碎全屏透明陷阱(Overlay)!', el);
                            el.remove();
                            reportBlock('overlay_sweep', el.href || el.tagName);
                        }
                    }
                }
            };
            doc.addEventListener('DOMContentLoaded', sweepExisting, { once: true });
        } catch (e) {}

        // --- 4. 全局点击事件极度净化（含跨站链接、iframe 同域 _blank 302 中转与伪造点击） ---
        doc.addEventListener('click', function(event) {
            if (isTempBypassed()) return;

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
            if (isTempBypassed()) return;

            const target = event.target;
            if (target && target.tagName === 'FORM') {
                const action = target.action || win.location.href;
                // 如果广告试图通过提交隐藏表单来跳转到第三方网页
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
                    if (isTempBypassed()) return;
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
        if (hasInjected) return;
        hasInjected = true;

        const config = {
            topBaseDomain: topBaseDomain || '',
            isCrossOriginSubframe: !isTopFrame && Boolean(topBaseDomain) && topBaseDomain !== baseDomain,
            eventBlockName: EVT_BLOCK_NOTIFY,
            eventBypassName: EVT_TEMP_BYPASS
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

            // 2. 临时放行跨站跳转（免刷新）
            const id2 = GM_registerMenuCommand(
                `🔓 临时放行跨站跳转（${TEMP_BYPASS_DURATION_MS / 1000}秒）`,
                () => {
                    const until = Date.now() + TEMP_BYPASS_DURATION_MS;
                    applyTempBypassLocally(until);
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

            // 4. 框架豁免与配置清理
            const exemptCount = getExemptFrames(baseDomain).length;
            const exemptHint = exemptCount > 0 ? `（已豁免 ${exemptCount} 个）` : '';
            const id4 = GM_registerMenuCommand(
                `⚙️ 管理内嵌框架豁免 / 清理配置${exemptHint}`,
                openManageDialog
            );
            if (id4 !== undefined) registeredMenuIds.push(id4);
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

        // 响应内嵌框架(iframe)的顶层主站查询、框架登记与拦截计数上报
        window.addEventListener('message', (event) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;

            if (data.type === MSG_QUERY_TOP && event.source) {
                try {
                    event.source.postMessage({
                        type: MSG_REPLY_TOP,
                        requestId: data.requestId,
                        topBaseDomain: baseDomain
                    }, '*');
                } catch (e) {}
                return;
            }

            if (data.type === MSG_REGISTER_FRAME && typeof data.frameDomain === 'string' && data.frameDomain) {
                const frameDom = getBaseDomain(data.frameDomain);
                if (frameDom && frameDom !== baseDomain) {
                    detectedSubframeDomains.add(frameDom);
                }
                return;
            }

            if (data.type === MSG_REPORT_BLOCK) {
                recordBlockHit();
            }
        });

        renderTopMenus();

        if (!isSiteEnabled(baseDomain)) {
            console.log(`[终极防御系统] 主站 (${baseDomain}) 拦截默认关闭。如遇流氓弹窗，请手动通过油猴菜单开启。`);
            return;
        }

        listenBlockEvents(() => {
            recordBlockHit();
        });

        activateDefense(baseDomain);
        return;
    }

    // 2. 内嵌框架(iframe)逻辑：默认跟随顶层主站开关
    // 监听来自顶层主站的临时放行广播
    window.addEventListener('message', (event) => {
        const data = event.data;
        if (!data || data.type !== MSG_TEMP_BYPASS) return;
        const until = parseInt(data.until, 10);
        if (!isNaN(until) && until > Date.now()) {
            applyTempBypassLocally(until);
        }
    });

    // 向顶层主站登记当前跨域框架，并把本框架内的拦截计数上报顶层
    try {
        window.top.postMessage({
            type: MSG_REGISTER_FRAME,
            frameDomain: baseDomain
        }, '*');
    } catch (e) {}

    listenBlockEvents((reason, url) => {
        try {
            window.top.postMessage({
                type: MSG_REPORT_BLOCK,
                frameDomain: baseDomain,
                reason,
                url
            }, '*');
        } catch (e) {}
    });

    const { domain: syncTopDomain, exact: isTopDomainExact } = getTopBaseDomainSync();
    const selfEnabled = isSiteEnabled(baseDomain);

    const evaluateWithTopDomain = (resolvedTopDomain, fromAsync) => {
        const topEnabled = isSiteEnabled(resolvedTopDomain);
        const topFollow = isFollowSubframesEnabled(resolvedTopDomain);

        // 同主域框架直接共享主站开关，不重复注册菜单
        if (resolvedTopDomain === baseDomain) {
            if (topEnabled) {
                activateDefense(resolvedTopDomain);
            } else if (!fromAsync) {
                console.log(`[终极防御系统] 同域框架 (${baseDomain}) 跟随主站处于关闭状态。`);
            }
            return;
        }

        // 默认模式：跨域 iframe 跟随主站开关，且不污染油猴菜单
        if (topFollow) {
            if (topEnabled) {
                if (isFrameExempt(resolvedTopDomain, baseDomain)) {
                    if (!fromAsync) {
                        console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已在主站 (${resolvedTopDomain}) 豁免列表中，跳过拦截。`);
                    }
                    return;
                }
                if (!hasInjected) {
                    console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已跟随主站 (${resolvedTopDomain}) 自动开启拦截。`);
                }
                activateDefense(resolvedTopDomain);
            } else if (!fromAsync) {
                console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 跟随主站 (${resolvedTopDomain}) 处于关闭状态。`);
            }
            return;
        }

        // 用户手动关闭了该主站的“内嵌框架跟随”时，恢复框架独立开关与菜单
        registerSubframeMenu();
        if (selfEnabled) {
            activateDefense(resolvedTopDomain);
        } else if (!fromAsync) {
            console.log(`[终极防御系统] 主站 (${resolvedTopDomain}) 已关闭内嵌框架跟随，框架 (${baseDomain}) 当前独立关闭。`);
        }
    };

    if (syncTopDomain) {
        if (isTopDomainExact) {
            evaluateWithTopDomain(syncTopDomain, false);
        } else {
            // 仅通过 document.referrer 推测到父级域名：先做同步快速判定，再向顶层主站二次确认
            const guessTopEnabled = isSiteEnabled(syncTopDomain);
            const guessTopFollow = isFollowSubframesEnabled(syncTopDomain);
            if (
                (syncTopDomain === baseDomain && guessTopEnabled) ||
                (guessTopFollow && guessTopEnabled && !isFrameExempt(syncTopDomain, baseDomain))
            ) {
                console.log(`[终极防御系统] 内嵌框架 (${baseDomain}) 已跟随上级页面 (${syncTopDomain}) 自动开启拦截。`);
                activateDefense(syncTopDomain);
            }
            queryTopDomainAsync((realTopDomain) => {
                evaluateWithTopDomain(realTopDomain, true);
            });
        }
    } else {
        // 无法同步识别顶层域名时：先兼容当前框架自身配置，并向顶层主站异步查询
        if (selfEnabled) {
            activateDefense('');
        }
        queryTopDomainAsync((realTopDomain) => {
            evaluateWithTopDomain(realTopDomain, true);
        });
    }

})();
