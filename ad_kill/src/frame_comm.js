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
