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
