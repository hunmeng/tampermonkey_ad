function makeTextDecoder(charset) {
    try {
        return new TextDecoder(String(charset || 'utf-8').toLowerCase());
    } catch (_) {
        return new TextDecoder('utf-8');
    }
}

// 流式读取 HTML：边下载边解码，每到一块就回调 onText(已到达全文)，供渐进上屏使用。
// 不支持 ReadableStream 时退回一次性 arrayBuffer 解码（与 decodeHtmlBuffer 行为一致）
async function readHtmlStream(resp, contentType, onText) {
    const body = resp.body;
    if (!body || typeof body.getReader !== 'function' || typeof TextDecoder !== 'function') {
        return decodeHtmlBuffer(await resp.arrayBuffer(), contentType);
    }
    const reader = body.getReader();
    const ctMatch = (contentType || '').match(/charset\s*=\s*([^\s;]+)/i);
    let decoder = ctMatch ? makeTextDecoder(ctMatch[1].replace(/['"]/g, '')) : null;
    const pending = [];
    let pendingLen = 0;
    let text = '';
    // 响应头未声明字符集时，先攒够 1500 字节嗅探 <meta charset>（GBK 站点）
    const flushPending = () => {
        const all = new Uint8Array(pendingLen);
        let off = 0;
        for (let i = 0; i < pending.length; i++) {
            all.set(pending[i], off);
            off += pending[i].length;
        }
        pending.length = 0;
        pendingLen = 0;
        if (!decoder) {
            const head = new TextDecoder('utf-8').decode(all.subarray(0, 1500));
            decoder = makeTextDecoder(/charset\s*=\s*["']?\s*(gbk|gb2312|gb18030)/i.test(head) ? 'gb18030' : 'utf-8');
        }
        return decoder.decode(all, { stream: true });
    };
    for (;;) {
        const { done, value } = await reader.read();
        if (value && value.length) {
            if (decoder) {
                text += decoder.decode(value, { stream: true });
            } else {
                pending.push(value);
                pendingLen += value.length;
                if (pendingLen >= 1500) text += flushPending();
            }
            if (decoder && onText) onText(text);
        }
        if (done) break;
    }
    if (pendingLen) text += flushPending();
    if (decoder) text += decoder.decode();
    return text;
}

function createPageCache(options) {
    const opts = options || {};
    const ttlMs = opts.ttlMs || 30000;
    const maxEntries = opts.maxEntries || 20;
    const requestHeader = opts.requestHeader || 'SP-Dark-Turbo';
    const entries = new Map(); // url -> { html, finalUrl, ts, timing }
    const inflight = new Map(); // url -> Promise

    function set(urlKey, entry) {
        if (entries.has(urlKey)) {
            entries.delete(urlKey);
        } else if (entries.size >= maxEntries) {
            const oldestKey = entries.keys().next().value;
            if (oldestKey) entries.delete(oldestKey);
        }
        entries.set(urlKey, entry);
    }

    // 只认未过期条目，否则 has() 会让过期页跳过预取
    function getFresh(urlKey) {
        const cached = entries.get(urlKey);
        if (!cached) return null;
        if ((Date.now() - cached.ts) >= ttlMs) {
            entries.delete(urlKey);
            return null;
        }
        return cached;
    }

    // 返回的 Promise 上挂 progress：{ text, finalUrl, headersAt, subs }，
    // 下载中每到一块数据就同步更新 text 并通知 subs（点击时接上进行中的预取也能拿到）
    function fetchPageHtml(urlStr, signal, bypassCache, hop = 0) {
        if (!bypassCache) {
            const cached = getFresh(urlStr);
            if (cached) {
                return Promise.resolve(cached);
            }
            if (inflight.has(urlStr)) {
                return inflight.get(urlStr);
            }
        }

        // timing：start → headers（服务器响应）→ done（正文下载完），供性能埋点区分服务器与传输耗时
        const timing = { start: perfNow(), headers: 0, done: 0 };
        // bursts：[距响应头 ms, 累计字符]，相隔 ≥50ms 的数据算新一批（性能埋点看服务器在哪里停顿）
        const progress = { text: '', finalUrl: '', headersAt: 0, subs: [], bursts: [], lastChunkAt: 0 };
        const p = fetch(urlStr, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { 'X-Requested-With': requestHeader },
            signal
        }).then(async (resp) => {
            timing.headers = perfNow();
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
            const finalUrlObj = new URL(resp.url || urlStr, window.location.href);
            // fetch() 的 resp.url 会剥离 #hash，若原链接带锚点且最终页无新锚点则保留
            try {
                const origObj = new URL(urlStr, window.location.href);
                if (!finalUrlObj.hash && origObj.hash) finalUrlObj.hash = origObj.hash;
            } catch (_) { /* ignore */ }
            if (!isTurboEligibleUrl(finalUrlObj)) throw new Error('Redirected out of scope');
            progress.finalUrl = finalUrlObj.href;
            progress.headersAt = timing.headers;
            const html = await readHtmlStream(resp, ct, (text) => {
                progress.text = text;
                const now = perfNow();
                const b = progress.bursts;
                if (!b.length || (now - progress.lastChunkAt >= 50 && b.length < 8)) b.push([now - timing.headers, text.length]);
                else b[b.length - 1][1] = text.length;
                progress.lastChunkAt = now;
                const subs = progress.subs.slice();
                for (let i = 0; i < subs.length; i++) {
                    try { subs[i](); } catch (_) { /* subscriber errors must not break the download */ }
                }
            });
            progress.text = html;
            timing.done = perfNow();

            // 若 job.php?action-previous 等返回即时 meta refresh / JS 跳转，后台无闪跟随至目标页
            const redir = extractHtmlRedirect(html, finalUrlObj.href);
            if (redir && redir.delaySec <= 1 && hop < 2 && isTurboEligibleUrl(redir.urlObj)) {
                const nextEntry = await fetchPageHtml(redir.urlObj.href, signal, bypassCache, hop + 1);
                set(urlStr, nextEntry);
                return nextEntry;
            }

            const entry = { html, finalUrl: finalUrlObj.href, ts: Date.now(), timing };
            set(urlStr, entry);
            if (entry.finalUrl !== urlStr) set(entry.finalUrl, entry);
            return entry;
        }).finally(() => {
            progress.subs.length = 0;
            if (!signal) inflight.delete(urlStr);
        });

        p.progress = progress;
        if (!signal) inflight.set(urlStr, p);
        return p;
    }

    return {
        get: (url) => getFresh(url),
        has: (url) => Boolean(getFresh(url)),
        isInflight: (url) => inflight.has(url),
        set,
        clear: () => entries.clear(),
        fetchPageHtml
    };
}
