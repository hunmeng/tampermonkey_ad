function createPageCache(options) {
    const opts = options || {};
    const ttlMs = opts.ttlMs || 30000;
    const maxEntries = opts.maxEntries || 20;
    const requestHeader = opts.requestHeader || 'SP-Dark-Turbo';
    const entries = new Map(); // url -> { html, finalUrl, ts }
    const inflight = new Map(); // url -> Promise

    function set(urlKey, entry) {
        if (entries.size >= maxEntries) {
            const oldestKey = entries.keys().next().value;
            if (oldestKey) entries.delete(oldestKey);
        }
        entries.set(urlKey, entry);
    }

    function fetchPageHtml(urlStr, signal, bypassCache, hop = 0) {
        if (!bypassCache) {
            const cached = entries.get(urlStr);
            if (cached && (Date.now() - cached.ts) < ttlMs) {
                return Promise.resolve(cached);
            }
            if (inflight.has(urlStr)) {
                return inflight.get(urlStr);
            }
        }

        const p = fetch(urlStr, {
            method: 'GET',
            credentials: 'same-origin',
            headers: { 'X-Requested-With': requestHeader },
            signal
        }).then(async (resp) => {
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
            const buf = await resp.arrayBuffer();
            const html = decodeHtmlBuffer(buf, ct);

            // 若 job.php?action-previous 等返回即时 meta refresh / JS 跳转，后台无闪跟随至目标页
            const redir = extractHtmlRedirect(html, finalUrlObj.href);
            if (redir && redir.delaySec <= 1 && hop < 2 && isTurboEligibleUrl(redir.urlObj)) {
                const nextEntry = await fetchPageHtml(redir.urlObj.href, signal, bypassCache, hop + 1);
                set(urlStr, nextEntry);
                return nextEntry;
            }

            const entry = { html, finalUrl: finalUrlObj.href, ts: Date.now() };
            set(urlStr, entry);
            if (entry.finalUrl !== urlStr) set(entry.finalUrl, entry);
            return entry;
        }).finally(() => {
            if (!signal) inflight.delete(urlStr);
        });

        if (!signal) inflight.set(urlStr, p);
        return p;
    }

    return {
        get: (url) => entries.get(url),
        has: (url) => entries.has(url),
        isInflight: (url) => inflight.has(url),
        set,
        clear: () => entries.clear(),
        fetchPageHtml
    };
}
