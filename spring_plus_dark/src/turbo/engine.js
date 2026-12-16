/**
 * 独立无闪响应式 Turbo 引擎（与具体 UI 主题/样式完全解耦）
 * 任意第三方 UI 方案均可通过 turbo.use(plugin) 接入以下生命周期钩子：
 *   - isOwnedStyle(styleEl)      : 声明 UI 自有 <style>，避免切页时被当作站点样式清理
 *   - getPersistentNodes()       : 返回跨切页保活的 DOM 节点数组（如悬浮球/进度条/侧栏）
 *   - onProgress(pct)            : 接收 0~100 加载进度
 *   - onBeforeSwap(ctx)          : 即将替换页面前（卸载旧页组件/关闭浮层）
 *   - onRouteChange(ctx)         : 路由已切换、<body> 尚未替换前（0ms 更新 html 根属性防闪烁）
 *   - onHeadStylesSynced(ctx)    : <head> 站点样式同步完毕后（可重编自动主题样式表）
 *   - onTransformIncoming(ctx)   : 新页 DOM 仍在内存中、尚未上屏前（零回流预处理）
 *   - customSwap(ctx)            : 可选逃生舱，返回 true 可按路由接管整页渲染（用于彻底重构组件树）
 *   - onAfterSwap(ctx)           : 新页 DOM 上屏且 PHPWind 运行时复位后（挂载交互组件）
 *   - onAfterHydrate(ctx)        : 站点内联/缓存脚本与 onload 执行完毕后（后处理动态注入内容）
 */
function createTurboEngine(options) {
    const opts = options || {};
    const isEnabled = typeof opts.isEnabled === 'function' ? opts.isEnabled : () => true;
    const isMpaCompat = typeof opts.isMpaCompat === 'function' ? opts.isMpaCompat : () => isRinspPresent();
    const cache = createPageCache(opts.cache);
    const runtime = createPhpwindRuntime();
    const plugins = Array.isArray(opts.plugins) ? opts.plugins.slice() : [];

    let route = parseRoute(getCurrentUrl());
    let activeNavController = null;
    let metaRefreshTimer = null;
    let hoverTimer = null;
    let hoverHref = '';
    let hoverPrefetchInflight = 0;
    let started = false;
    const specPrefetchedUrls = [];
    let specRuleEl = null;

    // MPA 兼容模式（检测到凛+等依赖整页刷新的同站脚本时）：
    // 用浏览器原生 Speculation Rules prefetch（仅拉 HTML 到导航缓存、不提前执行 JS 避免误标已浏览/已读）
    // 或回落到 <link rel="prefetch">，保留悬停提速且 100% 不干扰凛+按页初始化
    function speculatePrefetch(urlStr) {
        if (!urlStr || urlStr === route.url) return;
        let urlObj = null;
        try { urlObj = new URL(urlStr, window.location.href); } catch (_) { return; }
        if (!isHoverPrefetchSafeUrl(urlObj)) return;
        const cleanHref = urlObj.href.split('#')[0];
        if (!cleanHref || specPrefetchedUrls.indexOf(cleanHref) !== -1) return;
        specPrefetchedUrls.push(cleanHref);
        if (specPrefetchedUrls.length > 6) specPrefetchedUrls.shift();

        const supportsSpec = typeof HTMLScriptElement === 'function' &&
            typeof HTMLScriptElement.supports === 'function' &&
            HTMLScriptElement.supports('speculationrules');
        const target = document.head || document.documentElement;
        if (!target) return;
        if (supportsSpec) {
            if (specRuleEl && specRuleEl.parentNode) specRuleEl.remove();
            const el = document.createElement('script');
            el.type = 'speculationrules';
            el.setAttribute('data-sp-speculation', '1');
            el.textContent = JSON.stringify({
                prefetch: [{ source: 'list', urls: specPrefetchedUrls.slice(), eagerness: 'immediate' }]
            });
            target.appendChild(el);
            specRuleEl = el;
            return;
        }
        const existingLinks = target.querySelectorAll ? target.querySelectorAll('link[data-sp-prefetch="1"]') : [];
        if (existingLinks.length >= 6 && existingLinks[0] && existingLinks[0].parentNode) {
            existingLinks[0].remove();
        }
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.as = 'document';
        link.href = cleanHref;
        link.setAttribute('data-sp-prefetch', '1');
        target.appendChild(link);
    }

    function isOwnedStyle(styleEl) {
        if (!styleEl) return false;
        if (styleEl.getAttribute && styleEl.getAttribute('data-sp-ui-style') === '1') return true;
        for (let i = 0; i < plugins.length; i++) {
            const fn = plugins[i].isOwnedStyle;
            if (typeof fn === 'function' && fn(styleEl)) return true;
        }
        return false;
    }

    function emitHook(name, payload) {
        for (let i = 0; i < plugins.length; i++) {
            const fn = plugins[i][name];
            if (typeof fn === 'function') fn(payload);
        }
    }

    function emitNotice(payload) {
        let handled = false;
        for (let i = 0; i < plugins.length; i++) {
            const fn = plugins[i].onNotice;
            if (typeof fn === 'function' && fn(payload) === true) handled = true;
        }
        if (!handled && payload && payload.message && typeof window.alert === 'function') {
            try { window.alert(payload.message); } catch (_) { /* ignore */ }
        }
        return handled;
    }

    function collectPersistentNodes() {
        const out = [];
        for (let i = 0; i < plugins.length; i++) {
            const fn = plugins[i].getPersistentNodes;
            if (typeof fn !== 'function') continue;
            const list = fn();
            if (!Array.isArray(list)) continue;
            for (let j = 0; j < list.length; j++) {
                const node = list[j];
                if (node && out.indexOf(node) === -1) out.push(node);
            }
        }
        return out;
    }

    // isPreview：渐进上屏的预览（仅用已到达的部分 HTML 上屏 + 挂载组件，不重放脚本），返回是否已上屏
    async function swapDocumentFromHtml(html, finalUrl, pushHistory, restoreScrollY, perfTrace, isPreview) {
        const outer = perfTrace || NOOP_PERF_TRACE;
        const trace = isPreview ? Object.assign({}, NOOP_PERF_TRACE, { markPaint: () => outer.markPaint() }) : outer;
        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        // 先于任何 DOM 改动读取：scrollY 会强制同步布局
        const prevScrollY = window.scrollY || 0;

        const parser = new DOMParser();
        const nextDoc = parser.parseFromString(html, 'text/html');
        const pendingRedir = extractHtmlRedirect(html, finalUrl);
        trace.lap('parse');
        if (
            !nextDoc ||
            !nextDoc.body ||
            (!nextDoc.getElementById('wrapA') && !nextDoc.getElementById('main')) ||
            (pendingRedir && !isTurboEligibleUrl(pendingRedir.urlObj))
        ) {
            if (isPreview) return false;
            trace.note('fallback', 'no-forum-shell');
            trace.end();
            window.location.href = finalUrl;
            return false;
        }
        if (isPreview && pendingRedir) return false;

        const prevRoute = route;
        const nextRoute = parseRoute(finalUrl);
        const ctx = {
            prevRoute,
            route: nextRoute,
            nextDoc,
            body: nextDoc.body,
            html,
            finalUrl,
            pushHistory,
            restoreScrollY,
            stylesChanged: true,
            isPreview: Boolean(isPreview),
            document
        };

        emitHook('onBeforeSwap', ctx);
        const nextScripts = runtime.extractScriptsWithSlots(nextDoc);

        // 1. 替换 body 前同步更新路由状态与根属性（0ms 无跳动）
        route = nextRoute;
        emitHook('onRouteChange', ctx);
        trace.lap('prepare');

        // 2. 同步 <head> + <body> 内嵌站点样式，并通知 UI 层编译/适配
        ctx.stylesChanged = (await runtime.syncHeadStylesheets(nextDoc, finalUrl)) !== false;
        emitHook('onHeadStylesSynced', ctx);
        trace.lap(ctx.stylesChanged ? 'styles' : 'styles(same)');

        // 3. 在内存中预处理新 DOM，上屏即最终态（零回流跳动）
        emitHook('onTransformIncoming', ctx);
        trace.lap('transform');

        // 4. 更新标题与历史栈
        if (nextDoc.title) document.title = nextDoc.title;
        if (pushHistory) {
            try {
                window.history.replaceState({ spTurbo: true, scrollY: prevScrollY }, '', window.location.href);
                window.history.pushState({ spTurbo: true, scrollY: 0 }, '', finalUrl);
            } catch (_) { /* ignore */ }
        }

        // 5. 默认 DOM 原子替换（或交由自定义 UI 的 customSwap 逃生舱按路由接管）
        // 新内容上屏即结束进度条；脚本重放（如首页 widget）在后台继续，不再拖住进度条
        let progressDone = false;
        const finishProgress = () => {
            if (progressDone) return;
            progressDone = true;
            emitHook('onProgress', 100);
        };
        runtime.cancelHydration();
        const defaultSwap = async () => {
            if (document.body) {
                document.body.id = nextDoc.body.id || '';
                document.body.className = nextDoc.body.className || '';
                if (document.body.getAttribute('style')) document.body.removeAttribute('style');
            }
            const frag = document.createDocumentFragment();
            const incoming = Array.from(nextDoc.body.childNodes);
            for (let i = 0; i < incoming.length; i++) {
                const node = incoming[i];
                if (node.nodeType === 1 && node.tagName === 'SCRIPT') continue;
                frag.appendChild(document.adoptNode(node));
            }
            const extras = collectPersistentNodes();
            if (typeof document.body.replaceChildren === 'function') {
                document.body.replaceChildren(frag, ...extras);
            } else {
                document.body.innerHTML = '';
                document.body.appendChild(frag);
                for (let i = 0; i < extras.length; i++) document.body.appendChild(extras[i]);
            }
            trace.markPaint();

            // 6. 重置 PHPWind 运行时容器并执行上屏后挂载与脚本重放
            runtime.resetRuntimeState();
            const liveCtx = Object.assign({}, ctx, { body: document.body });
            emitHook('onAfterSwap', liveCtx);
            if (isPreview) {
                emitHook('onProgress', 90);
                return;
            }
            finishProgress();
            trace.lap('swap');
            const hs = trace.enabled ? { inline: 0, replayed: 0, loaded: 0, waitMs: 0, slowMs: 0, slowSrc: '' } : null;
            await runtime.hydratePageScripts(nextScripts, finalUrl, hs);
            trace.lap('hydrate');
            if (hs) {
                trace.note('scripts', `${hs.inline}inline/${hs.replayed}replay/${hs.loaded}load`);
                trace.note('scriptWait', `${Math.round(hs.waitMs)}ms`);
                if (hs.slowMs >= 30) trace.note('slowest', `${shortUrl(hs.slowSrc)}(${Math.round(hs.slowMs)}ms)`);
            }
            emitHook('onAfterHydrate', liveCtx);
            trace.lap('afterHydrate');
        };

        let handledByCustomSwap = false;
        for (let i = 0; i < plugins.length; i++) {
            const fn = plugins[i].customSwap;
            if (typeof fn === 'function') {
                const handled = await fn(Object.assign({ defaultSwap, nextScripts }, ctx));
                if (handled === true) {
                    handledByCustomSwap = true;
                    break;
                }
            }
        }
        if (!handledByCustomSwap) {
            await defaultSwap();
        }
        if (!isPreview) finishProgress();

        // 延时跳转站内提示页同样走无闪跟随
        if (!isPreview && pendingRedir && isTurboEligibleUrl(pendingRedir.urlObj)) {
            const waitMs = Math.max(800, pendingRedir.delaySec * 1000);
            metaRefreshTimer = setTimeout(() => {
                metaRefreshTimer = null;
                navigate(pendingRedir.urlObj.href, { pushHistory: false, restoreScrollY: null });
            }, waitMs);
        }

        // 7. 恢复滚动位置或锚点定位
        if (typeof restoreScrollY === 'number') {
            window.scrollTo(0, restoreScrollY);
        } else {
            let hashTarget = null;
            try {
                const u = new URL(finalUrl);
                if (u.hash && u.hash.length > 1) {
                    const id = decodeURIComponent(u.hash.slice(1));
                    hashTarget = document.getElementById(id) || document.querySelector(`a[name="${id}"]`);
                }
            } catch (_) { /* ignore */ }
            if (hashTarget && hashTarget.scrollIntoView) hashTarget.scrollIntoView();
            else window.scrollTo(0, 0);
        }
        trace.lap('scroll');
        trace.end();
        return true;
    }

    function shortUrl(urlStr) {
        try {
            const u = new URL(urlStr, window.location.href);
            return (u.pathname + u.search).slice(0, 80);
        } catch (_) {
            return String(urlStr).slice(0, 80);
        }
    }

    // 渐进上屏：下载未完成时用已到达的部分 HTML 先上屏一次，下载完成后再做最终替换
    function createPreviewer(progress, nav) {
        if (!progress || !progress.subs || !isProgressiveEnabled()) return null;
        const result = { shown: false, scrollY: 0, atMs: 0, kb: 0, skip: '' };
        let routeOk = false;
        let mainAt = -1;
        let readyAt = 0;
        let timer = null;
        let stopped = false;
        let running = null;
        const check = () => {
            if (stopped || activeNavController !== nav.controller) return;
            if (!progress.headersAt || !progress.finalUrl) return;
            const text = progress.text;
            if (!routeOk) {
                if (PREVIEW_ROUTES.indexOf(parseRoute(progress.finalUrl).name) === -1) {
                    stopped = true;
                    return;
                }
                routeOk = true;
            }
            if (/<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(text.slice(0, 4096))) {
                stopped = true;
                result.skip = 'refresh';
                return;
            }
            if (mainAt < 0) mainAt = text.search(PREVIEW_MAIN_RE);
            if (mainAt < 0 || text.length - mainAt < PREVIEW_MIN_MAIN_CHARS) return;
            const now = perfNow();
            if (!readyAt) readyAt = now;
            const wait = Math.max(progress.headersAt + PREVIEW_DELAY_MS, readyAt + PREVIEW_GRACE_MS) - now;
            if (wait > 0) {
                if (!timer) timer = setTimeout(() => { timer = null; check(); }, wait);
                return;
            }
            stopped = true;
            // 截到最后一个完整标签，避免半截属性/标签进入解析
            const partial = text.slice(0, text.lastIndexOf('>') + 1);
            running = swapDocumentFromHtml(partial, progress.finalUrl, nav.pushHistory, nav.restoreScrollY, nav.trace, true)
                .then((ok) => {
                    if (!ok) {
                        result.skip = 'rejected';
                        return;
                    }
                    result.shown = true;
                    result.scrollY = window.scrollY || 0;
                    result.atMs = Math.round(perfNow() - nav.clickAt);
                    result.kb = Math.round(partial.length / 1024);
                }, () => {});
        };
        const stop = () => {
            stopped = true;
            clearTimeout(timer);
            const i = progress.subs.indexOf(check);
            if (i !== -1) progress.subs.splice(i, 1);
        };
        progress.subs.push(check);
        check();
        return {
            stop,
            async settle() {
                stop();
                if (running) await running;
                // 未预览原因：nomain=没有 #main；short=#main 后内容不足；ready@X=到 X ms（距响应头）才够，随即下完
                if (!result.shown && routeOk && !result.skip) {
                    result.skip = mainAt < 0 ? 'nomain' : (readyAt ? `ready@${Math.round(readyAt - progress.headersAt)}ms` : 'short');
                }
                return result;
            }
        };
    }

    // 边下载边预热 body 内同源脚本（如首页 widget），不必等整页下完才开始请求
    function warmScriptsWhileStreaming(progress) {
        if (!progress || !progress.subs || progress.warming) return;
        progress.warming = true;
        let scanned = 0;
        progress.subs.push(() => {
            const end = progress.text.lastIndexOf('>') + 1;
            if (end > scanned && progress.finalUrl) {
                scanned = runtime.warmPageScripts(progress.text.slice(0, end), progress.finalUrl, scanned);
            }
        });
    }

    async function navigate(urlStr, navOpts) {
        const o = navOpts || {};
        const pushHistory = o.pushHistory !== false;
        const restoreScrollY = typeof o.restoreScrollY === 'number' ? o.restoreScrollY : null;
        const trace = createPerfTrace(`nav ${shortUrl(urlStr)}`);

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        activeNavController = controller;
        emitHook('onProgress', 35);

        let previewer = null;
        try {
            const bypassCache = Boolean(o.bypassCache || (pushHistory && urlStr === route.url));
            const clickAt = perfNow();
            if (trace.enabled) {
                trace.note('cache', bypassCache ? 'bypass' : (cache.has(urlStr) ? 'hit' : (cache.isInflight(urlStr) ? 'inflight' : 'miss')));
            }
            const pending = cache.fetchPageHtml(urlStr, controller ? controller.signal : undefined, bypassCache);
            warmScriptsWhileStreaming(pending.progress);
            previewer = createPreviewer(pending.progress, { controller, pushHistory, restoreScrollY, trace, clickAt });
            const entry = await pending;
            trace.lap('fetch');
            const tm = entry.timing;
            // 命中缓存时 timing 属于早先那次下载，不再输出以免误读
            if (trace.enabled && tm && tm.done && tm.done >= clickAt) {
                // server=请求发出到响应头（服务器处理）；download=正文传输；headStart=预取比点击提前多少
                trace.note('server', `${Math.round(tm.headers - tm.start)}ms`);
                trace.note('download', `${Math.round(tm.done - tm.headers)}ms/${Math.round(entry.html.length / 1024)}KB`);
                if (tm.start < clickAt) trace.note('headStart', `${Math.round(clickAt - tm.start)}ms`);
                const bursts = pending.progress && pending.progress.bursts;
                if (bursts && bursts.length) {
                    trace.note('stream', bursts.map((b) => `${Math.max(0, Math.round(b[0]))}:${Math.round(b[1] / 1024)}K`).join(','));
                }
            }
            const pv = previewer ? await previewer.settle() : null;
            if (activeNavController !== controller) {
                trace.note('aborted', 'superseded');
                trace.end();
                return;
            }
            if (pv && pv.shown) {
                // 预览已推入历史；预览期间用户滚动过则保留其位置，否则沿用 restoreScrollY / 锚点 / 顶部
                trace.note('preview', `${pv.atMs}ms/${pv.kb}KB`);
                const curY = window.scrollY || 0;
                await swapDocumentFromHtml(entry.html, entry.finalUrl, false, curY !== pv.scrollY ? curY : restoreScrollY, trace);
            } else {
                if (pv && pv.skip) trace.note('preview', `skip(${pv.skip})`);
                emitHook('onProgress', 85);
                await swapDocumentFromHtml(entry.html, entry.finalUrl, pushHistory, restoreScrollY, trace);
            }
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            trace.note('fallback', (err && err.message) || 'error');
            trace.end();
            emitHook('onProgress', 0);
            window.location.href = urlStr;
        } finally {
            if (previewer) previewer.stop();
            if (activeNavController === controller) activeNavController = null;
        }
    }

    async function buyTopic(buyUrl, btn) {
        if (!btn || btn.getAttribute('data-sp-buying') === '1') return;
        const isInput = btn.tagName === 'INPUT';
        const origLabel = isInput ? btn.value : btn.textContent;
        const origDisabled = btn.disabled;
        btn.setAttribute('data-sp-buying', '1');
        btn.disabled = true;
        if (isInput) btn.value = '购买中...';
        else btn.textContent = '购买中...';

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
            activeNavController = null;
        }
        emitHook('onProgress', 35);

        try {
            const resp = await fetch(buyUrl, { method: 'GET', credentials: 'same-origin' });
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
            const respUrl = resp.url || buyUrl;
            const buf = await resp.arrayBuffer();
            const buyHtml = decodeHtmlBuffer(buf, ct);

            const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(buyHtml);
            const isSuccessMsg = /操作完成|购买成功/.test(buyHtml);

            if (hasForumShell && !isSuccessMsg) {
                cache.clear();
                if (isMpaCompat()) {
                    emitHook('onProgress', 100);
                    window.location.href = respUrl;
                    return;
                }
                emitHook('onProgress', 85);
                await swapDocumentFromHtml(buyHtml, respUrl, true, 0);
                return;
            }

            let targetUrl = route.url;
            const redir = extractHtmlRedirect(buyHtml, respUrl);
            if (redir && isTurboEligibleUrl(redir.urlObj)) {
                targetUrl = redir.urlObj.href;
            } else {
                const linkMatch = buyHtml.match(/<a\b[^>]*href\s*=\s*["']([^"']*read\.php[^"']*)["']/i);
                if (linkMatch) {
                    try {
                        const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), respUrl);
                        if (isTurboEligibleUrl(u)) targetUrl = u.href;
                    } catch (_) { /* keep current url */ }
                }
            }

            cache.clear();
            emitHook('onProgress', 70);
            if (isMpaCompat()) {
                emitHook('onProgress', 100);
                window.location.replace(targetUrl);
                return;
            }
            const savedScrollY = window.scrollY || 0;
            const freshEntry = await cache.fetchPageHtml(targetUrl, undefined, true);
            emitHook('onProgress', 90);
            try {
                window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl);
            } catch (_) { /* ignore */ }
            await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
        } catch (_) {
            btn.removeAttribute('data-sp-buying');
            btn.disabled = origDisabled;
            if (isInput) btn.value = origLabel;
            else btn.textContent = origLabel;
            emitHook('onProgress', 0);
            window.location.href = buyUrl;
        }
    }

    async function submitSearchForm(form, actionUrlObj, submitter) {
        const method = (form.getAttribute('method') || 'GET').toUpperCase();
        const params = serializeFormParams(form, submitter);

        if (method === 'GET') {
            const target = new URL(actionUrlObj.href);
            params.forEach((v, k) => target.searchParams.append(k, v));
            await navigate(target.href, { pushHistory: true, restoreScrollY: 0 });
            return;
        }

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        activeNavController = controller;

        const btn = submitter || (form.querySelector && form.querySelector('input[type="submit"], button[type="submit"]'));
        const isInputBtn = btn && btn.tagName === 'INPUT';
        const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
        const origDisabled = btn ? btn.disabled : false;
        if (btn) {
            btn.disabled = true;
            if (isInputBtn) btn.value = '搜索中...';
            else btn.textContent = '搜索中...';
        }
        emitHook('onProgress', 35);

        try {
            const resp = await fetch(actionUrlObj.href, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: params.toString(),
                signal: controller ? controller.signal : undefined
            });
            if (activeNavController !== controller) return;
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
            const finalUrlObj = new URL(resp.url || actionUrlObj.href, window.location.href);
            if (!isTurboEligibleUrl(finalUrlObj)) throw new Error('Out of scope');
            const buf = await resp.arrayBuffer();
            const html = decodeHtmlBuffer(buf, ct);

            const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(html);
            const redir = extractHtmlRedirect(html, finalUrlObj.href);
            if (redir && (redir.delaySec <= 1 || !hasForumShell) && isTurboEligibleUrl(redir.urlObj)) {
                emitHook('onProgress', 70);
                const nextEntry = await cache.fetchPageHtml(redir.urlObj.href, controller ? controller.signal : undefined, true);
                if (activeNavController !== controller) return;
                emitHook('onProgress', 90);
                await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
                return;
            }

            if (!hasForumShell) {
                const linkMatch = html.match(/<a\b[^>]*href\s*=\s*["']([^"']*search\.php[^"']*)["']/i);
                if (linkMatch) {
                    const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), finalUrlObj.href);
                    if (isTurboEligibleUrl(u)) {
                        const nextEntry = await cache.fetchPageHtml(u.href, controller ? controller.signal : undefined, true);
                        if (activeNavController !== controller) return;
                        await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
                        return;
                    }
                }
                throw new Error('No forum shell');
            }

            emitHook('onProgress', 85);
            if (finalUrlObj.search) {
                cache.set(finalUrlObj.href, { html, finalUrl: finalUrlObj.href, ts: Date.now() });
            }
            await swapDocumentFromHtml(html, finalUrlObj.href, true, 0);
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            if (btn) {
                btn.disabled = origDisabled;
                if (isInputBtn) btn.value = origLabel;
                else btn.textContent = origLabel;
            }
            emitHook('onProgress', 0);
            try { form.submit(); } catch (_) { window.location.href = actionUrlObj.href; }
        } finally {
            if (activeNavController === controller) activeNavController = null;
        }
    }

    function findPostSubmitButton(form, submitter) {
        if (submitter && (submitter.tagName === 'INPUT' || submitter.tagName === 'BUTTON')) return submitter;
        if (!form || !form.querySelector) return null;
        return form.querySelector('input[type="submit"][name="Submit"], button[type="submit"][name="Submit"]') ||
            form.querySelector('input[type="submit"], button[type="submit"]');
    }

    function getPostActionKind(form, actionUrlObj) {
        const actionEl = form && form.querySelector ? form.querySelector('input[name="action"], select[name="action"]') : null;
        let act = actionEl ? String(actionEl.value || (actionEl.getAttribute && actionEl.getAttribute('value')) || '') : '';
        if (!act && actionUrlObj && actionUrlObj.search) {
            const m = actionUrlObj.search.match(/(?:^|[?&-])action[-=]([a-z]+)/i);
            if (m) act = m[1];
        }
        return act.toLowerCase();
    }

    function getPostActionLabels(kind) {
        if (kind === 'new') return { pending: '发帖中...', failTitle: '发帖失败' };
        if (kind === 'reply' || kind === 'quote') return { pending: '回复中...', failTitle: '回复失败' };
        if (kind === 'modify') return { pending: '保存中...', failTitle: '编辑失败' };
        return { pending: '提交中...', failTitle: '提交失败' };
    }

    function isOnLastThreadPage() {
        try {
            const pager = document.querySelector && document.querySelector('.pages .pagesone');
            if (!pager) return true;
            const m = (pager.textContent || '').match(/Pages:\s*(\d+)\s*\/\s*(\d+)/i);
            return !m || m[1] === m[2];
        } catch (_) {
            return true;
        }
    }

    function extractTidFromUrl(urlStr) {
        const m = String(urlStr || '').match(/[?&-]tid[-=](\d+)/i);
        return m ? m[1] : '';
    }

    function shouldPushHistoryAfterPost(prevRoute, targetUrlObj) {
        if (!prevRoute || prevRoute.name === 'post') return false;
        if (prevRoute.name === 'read' && targetUrlObj && /^\/read\.php$/i.test(targetUrlObj.pathname)) {
            const curTid = extractTidFromUrl(prevRoute.url);
            const nextTid = extractTidFromUrl(targetUrlObj.href);
            if (curTid && nextTid && curTid === nextTid && isOnLastThreadPage()) return false;
        }
        return true;
    }

    async function submitPostForm(form, actionUrlObj, submitter) {
        if (!form || form.getAttribute('data-sp-submitting') === '1') return;

        const kind = getPostActionKind(form, actionUrlObj);
        const labels = getPostActionLabels(kind);
        const btn = findPostSubmitButton(form, submitter);
        const isInputBtn = Boolean(btn && btn.tagName === 'INPUT');
        const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
        const hasFileInput = Boolean(form.querySelector && form.querySelector('input[type="file"]'));
        const origEnctype = (form.getAttribute && form.getAttribute('enctype')) || (hasFileInput ? 'multipart/form-data' : '');

        // 先序列化表单，再修改按钮文案，避免将「回复中...」写入 POST 字段
        let body = null;
        let headers = undefined;
        if (typeof FormData === 'function') {
            try {
                const fd = new FormData(form);
                if (btn && btn.name && !fd.has(btn.name)) {
                    fd.append(btn.name, origLabel || '');
                }
                body = fd;
            } catch (_) { /* non-native mock form falls back to URLSearchParams */ }
        }
        if (!body) {
            body = serializeFormParams(form, btn).toString();
            headers = { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' };
        }

        form.setAttribute('data-sp-submitting', '1');
        if (btn) {
            btn.disabled = true;
            if (isInputBtn) btn.value = labels.pending;
            else btn.textContent = labels.pending;
        }

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        activeNavController = controller;
        emitHook('onProgress', 35);

        const savedScrollY = window.scrollY || 0;
        const unlockForm = () => {
            form.removeAttribute('data-sp-submitting');
            if (btn) {
                btn.disabled = false;
                if (isInputBtn) btn.value = origLabel;
                else btn.textContent = origLabel;
            }
            if (origEnctype || hasFileInput) {
                const enc = hasFileInput ? 'multipart/form-data' : origEnctype;
                try { form.enctype = enc; } catch (_) { /* ignore */ }
                try { form.encoding = enc; } catch (_) { /* ignore */ }
            }
            runtime.resetPostSubmitGuard();
        };

        try {
            const fetchInit = {
                method: 'POST',
                credentials: 'same-origin',
                body,
                signal: controller ? controller.signal : undefined
            };
            if (headers) fetchInit.headers = headers;
            const resp = await fetch(actionUrlObj.href, fetchInit);
            if (activeNavController !== controller) {
                unlockForm();
                return;
            }
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
            const respUrlObj = normalizeSameSiteHost(new URL(resp.url || actionUrlObj.href, window.location.href));
            const buf = await resp.arrayBuffer();
            const postHtml = decodeHtmlBuffer(buf, ct);
            if (activeNavController !== controller) {
                unlockForm();
                return;
            }

            const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(postHtml);
            if (!/^\/post\.php$/i.test(respUrlObj.pathname)) {
                if (isTurboEligibleUrl(respUrlObj) && hasForumShell) {
                    cache.clear();
                    if (isMpaCompat()) {
                        emitHook('onProgress', 100);
                        window.location.replace(respUrlObj.href);
                        return;
                    }
                    emitHook('onProgress', 90);
                    const usePush = shouldPushHistoryAfterPost(route, respUrlObj);
                    const keepScroll = (!usePush && route.name === 'read' && !respUrlObj.hash) ? savedScrollY : null;
                    if (!usePush) {
                        try { window.history.replaceState({ spTurbo: true, scrollY: keepScroll || 0 }, '', respUrlObj.href); } catch (_) { /* ignore */ }
                    }
                    await swapDocumentFromHtml(postHtml, respUrlObj.href, usePush, keepScroll);
                    return;
                }
                unlockForm();
                emitHook('onProgress', 0);
                emitNotice({
                    level: 'error',
                    title: labels.failTitle,
                    message: /login\.php/i.test(respUrlObj.pathname)
                        ? '登录状态已失效，草稿已保留，请重新登录后再提交。'
                        : '页面发生了异常跳转，草稿已保留，请检查后重试。',
                    form,
                    action: kind
                });
                return;
            }

            const info = extractPostResponseInfo(postHtml, respUrlObj.href);
            if (!info.ok) {
                unlockForm();
                emitHook('onProgress', 0);
                if (/验证码/.test(info.message || '') && form.querySelectorAll) {
                    const ckImgs = form.querySelectorAll('img[src*="ck.php"]');
                    for (let i = 0; i < ckImgs.length; i++) {
                        try {
                            const u = new URL(ckImgs[i].getAttribute('src'), window.location.href);
                            u.searchParams.set('nowtime', String(Date.now()));
                            ckImgs[i].src = u.href;
                        } catch (_) { /* ignore */ }
                    }
                }
                emitNotice({
                    level: 'error',
                    title: labels.failTitle,
                    message: info.message,
                    form,
                    action: kind
                });
                return;
            }

            cache.clear();
            emitHook('onProgress', 70);
            const targetUrlObj = new URL(info.targetUrl, window.location.href);
            const usePush = shouldPushHistoryAfterPost(route, targetUrlObj);
            if (isMpaCompat()) {
                emitHook('onProgress', 100);
                if (usePush) window.location.href = targetUrlObj.href;
                else window.location.replace(targetUrlObj.href);
                return;
            }
            const freshEntry = await cache.fetchPageHtml(targetUrlObj.href, controller ? controller.signal : undefined, true);
            if (activeNavController !== controller) {
                unlockForm();
                return;
            }
            emitHook('onProgress', 90);
            const keepScroll = (!usePush && route.name === 'read' && !targetUrlObj.hash) ? savedScrollY : null;
            if (!usePush) {
                try {
                    window.history.replaceState({ spTurbo: true, scrollY: keepScroll || 0 }, '', freshEntry.finalUrl);
                } catch (_) { /* ignore */ }
            }
            await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, usePush, keepScroll);
            if (info.needsModeration) {
                emitNotice({
                    level: 'info',
                    title: '已提交待审核',
                    message: info.message || '帖子已提交，需管理员审核后显示。',
                    action: kind
                });
            }
        } catch (err) {
            if (err && err.name === 'AbortError') {
                unlockForm();
                return;
            }
            unlockForm();
            emitHook('onProgress', 0);
            emitNotice({
                level: 'error',
                title: labels.failTitle,
                message: '提交请求失败（网络或服务器异常），已保留您输入的内容，请稍后重试。',
                form,
                action: kind
            });
        } finally {
            if (activeNavController === controller) activeNavController = null;
        }
    }

    async function submitVoteForm(form, actionUrlObj, submitter) {
        if (!form || form.getAttribute('data-sp-submitting') === '1') return;
        const voteInputs = form.querySelectorAll ? form.querySelectorAll('input[name^="voteid"]') : [];
        if (voteInputs.length) {
            let anyChecked = false;
            for (let i = 0; i < voteInputs.length; i++) {
                if (voteInputs[i].checked) { anyChecked = true; break; }
            }
            if (!anyChecked) {
                emitNotice({
                    level: 'error',
                    title: '请选择投票选项',
                    message: '请先勾选至少一个选项后再提交投票。',
                    form,
                    action: 'vote'
                });
                return;
            }
        }

        const btn = findPostSubmitButton(form, submitter);
        const isInputBtn = Boolean(btn && btn.tagName === 'INPUT');
        const origLabel = btn ? (isInputBtn ? btn.value : btn.textContent) : '';
        const params = serializeFormParams(form, btn);

        form.setAttribute('data-sp-submitting', '1');
        if (btn) {
            btn.disabled = true;
            if (isInputBtn) btn.value = '投票中...';
            else btn.textContent = '投票中...';
        }

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        activeNavController = controller;
        emitHook('onProgress', 35);

        const savedScrollY = window.scrollY || 0;
        const unlockVote = () => {
            form.removeAttribute('data-sp-submitting');
            if (btn) {
                btn.disabled = false;
                if (isInputBtn) btn.value = origLabel;
                else btn.textContent = origLabel;
            }
        };

        try {
            const resp = await fetch(actionUrlObj.href, {
                method: 'POST',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
                body: params.toString(),
                signal: controller ? controller.signal : undefined
            });
            if (activeNavController !== controller) { unlockVote(); return; }
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
            const respUrlObj = normalizeSameSiteHost(new URL(resp.url || actionUrlObj.href, window.location.href));
            const voteHtml = decodeHtmlBuffer(await resp.arrayBuffer(), ct);
            if (activeNavController !== controller) { unlockVote(); return; }

            const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(voteHtml);
            if (!/^\/job\.php$/i.test(respUrlObj.pathname) && isTurboEligibleUrl(respUrlObj) && hasForumShell) {
                cache.clear();
                if (isMpaCompat()) {
                    emitHook('onProgress', 100);
                    window.location.replace(respUrlObj.href);
                    return;
                }
                emitHook('onProgress', 90);
                try { window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', respUrlObj.href); } catch (_) { /* ignore */ }
                await swapDocumentFromHtml(voteHtml, respUrlObj.href, false, savedScrollY);
                emitNotice({ level: 'success', title: '投票成功', message: '已提交您的投票并更新结果。', action: 'vote' });
                return;
            }

            const info = extractPostResponseInfo(voteHtml, respUrlObj.href);
            if (!info.ok) {
                unlockVote();
                emitHook('onProgress', 0);
                emitNotice({ level: 'error', title: '投票失败', message: info.message, form, action: 'vote' });
                return;
            }

            cache.clear();
            emitHook('onProgress', 70);
            const targetUrl = info.targetUrl || route.url;
            if (isMpaCompat()) {
                emitHook('onProgress', 100);
                window.location.replace(targetUrl);
                return;
            }
            const freshEntry = await cache.fetchPageHtml(targetUrl, controller ? controller.signal : undefined, true);
            if (activeNavController !== controller) { unlockVote(); return; }
            emitHook('onProgress', 90);
            try { window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl); } catch (_) { /* ignore */ }
            await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
            emitNotice({ level: 'success', title: '投票成功', message: '已提交您的投票并更新结果。', action: 'vote' });
        } catch (err) {
            unlockVote();
            if (err && err.name === 'AbortError') return;
            emitHook('onProgress', 0);
            emitNotice({ level: 'error', title: '投票失败', message: '投票请求失败，请稍后重试。', form, action: 'vote' });
        } finally {
            if (activeNavController === controller) activeNavController = null;
        }
    }

    // isHover：悬停猜测，受并发上限约束；pointerdown 点击在即，不受限
    function prefetch(urlStr, isHover) {
        if (!urlStr || urlStr === route.url) return;
        if (isMpaCompat()) {
            speculatePrefetch(urlStr);
            return;
        }
        if (cache.has(urlStr) || cache.isInflight(urlStr)) return;
        if (isHover && hoverPrefetchInflight >= HOVER_PREFETCH_MAX_INFLIGHT) return;
        if (isHover) hoverPrefetchInflight++;
        const pending = cache.fetchPageHtml(urlStr);
        warmScriptsWhileStreaming(pending.progress);
        pending
            .then((entry) => runtime.warmPageScripts(entry.html, entry.finalUrl))
            .catch(() => {})
            .finally(() => {
                if (isHover) hoverPrefetchInflight--;
            });
    }

    function bindEvents() {
        // 0. 捕获阶段拦截 buytopic 购买按钮 -> 原地无白闪解锁（若凛+已接管免刷新购买则放行避免冲突）
        document.addEventListener('click', (e) => {
            if (!isEnabled() || e.defaultPrevented) return;
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const btn = e.target && e.target.closest
                ? e.target.closest('input[type="button"][onclick*="job.php"], button[onclick*="job.php"]')
                : null;
            if (!btn) return;
            if (btn.classList && (btn.classList.contains('rinsp-sell-enhanced') || btn.classList.contains('rinsp-sell-relay-button'))) return;
            const quoteBox = btn.closest ? btn.closest('.quote') : null;
            if (quoteBox && quoteBox.querySelector && quoteBox.querySelector('.rinsp-sell-relay-button')) return;
            const onclick = btn.getAttribute('onclick') || '';
            const m = onclick.match(/location(?:\.href)?\s*=\s*['"]([^'"]*job\.php\?[^'"]*action[-=]buy\w*[^'"]*)['"]/i);
            if (!m) return;
            let buyUrlObj = null;
            try { buyUrlObj = new URL(m[1].replace(/&amp;/gi, '&'), window.location.href); } catch (_) { return; }
            if (buyUrlObj.origin !== window.location.origin) return;
            e.preventDefault();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            else if (typeof e.stopPropagation === 'function') e.stopPropagation();
            buyTopic(buyUrlObj.href, btn);
        }, true);

        // 1. 悬停 65ms 静默预取 & pointerdown 抢跑预取（MPA 兼容模式下自动转为原生 Speculation Rules prefetch）
        document.addEventListener('pointerenter', (e) => {
            if (!isEnabled()) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            const urlObj = getAnchorTurboUrl(anchor, route);
            if (!urlObj || !isHoverPrefetchSafeUrl(urlObj)) return;
            const href = urlObj.href;
            if (href === route.url) return;
            if (!isMpaCompat() && (cache.has(href) || cache.isInflight(href))) return;
            if (hoverHref === href && hoverTimer) return;
            clearTimeout(hoverTimer);
            hoverHref = href;
            hoverTimer = setTimeout(() => {
                hoverTimer = null;
                hoverHref = '';
                prefetch(href, true);
            }, 65);
        }, true);

        document.addEventListener('pointerleave', (e) => {
            if (e.target && e.target.tagName === 'A') {
                clearTimeout(hoverTimer);
                hoverTimer = null;
                hoverHref = '';
            }
        }, true);

        document.addEventListener('pointerdown', (e) => {
            if (!isEnabled()) return;
            if (e.button && e.button !== 0) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            const urlObj = getAnchorTurboUrl(anchor, route);
            if (!urlObj) return;
            if (isMpaCompat() && !isHoverPrefetchSafeUrl(urlObj)) return;
            prefetch(urlObj.href, false);
        }, true);

        // 2. 拦截同站链接点击 -> 零白闪无缝切页（MPA 兼容模式下交由浏览器原生导航 + 预取缓存，完整保留凛+按页初始化）
        document.addEventListener('click', (e) => {
            if (!isEnabled() || isMpaCompat() || e.defaultPrevented) return;
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            const urlObj = getAnchorTurboUrl(anchor, route);
            if (!urlObj) return;
            e.preventDefault();
            navigate(urlObj.href, { pushHistory: true, restoreScrollY: null });
        }, false);

        // 2b. 分页「Go」输入框回车（站点内联 location= 跳转会整页白闪）-> 捕获阶段改走 Turbo
        // 2c. 发帖/快速回复 Ctrl+Enter / Alt+S（站点 quickpost 会直调 form.submit() 绕过 submit 事件）-> 捕获阶段走 requestSubmit + Turbo
        document.addEventListener('keydown', (e) => {
            if (!isEnabled() || e.defaultPrevented || e.isComposing) return;
            const isEnter = e.key === 'Enter' || e.keyCode === 13;
            const isAltS = e.altKey && !e.ctrlKey && !e.metaKey && ((e.key || '').toLowerCase() === 's' || e.keyCode === 83);
            const isQuickSubmitKey = (((e.ctrlKey || e.metaKey) && isEnter && !e.altKey && !e.shiftKey) || isAltS);
            if (isQuickSubmitKey) {
                const postForm = getQuickPostForm(e.target);
                if (postForm && !(postForm.classList && postForm.classList.contains('rinsp-reply-refresh-free'))) {
                    e.preventDefault();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                    else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                    if (postForm.getAttribute('data-sp-submitting') === '1') return;
                    const submitBtn = findPostSubmitButton(postForm, null);
                    if (typeof postForm.requestSubmit === 'function') {
                        if (submitBtn && !submitBtn.disabled && (submitBtn.type === 'submit' || submitBtn.tagName === 'BUTTON')) {
                            postForm.requestSubmit(submitBtn);
                        } else {
                            postForm.requestSubmit();
                        }
                    } else if (typeof postForm.dispatchEvent === 'function' && typeof Event === 'function') {
                        postForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                    }
                    return;
                }
            }
            if (isMpaCompat()) return;
            if (!isEnter || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const urlObj = getPageJumpTurboUrl(e.target);
            if (!urlObj) return;
            e.preventDefault();
            if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
            else if (typeof e.stopPropagation === 'function') e.stopPropagation();
            if (e.target.blur) e.target.blur();
            navigate(urlObj.href, { pushHistory: true, restoreScrollY: null });
        }, true);

        // 3. 表单提交清空预取缓存；search.php 与 post.php（发帖/回复/编辑）及 vote 走 Turbo 提交（避让凛+已接管的免刷新表单）
        document.addEventListener('submit', (e) => {
            cache.clear();
            if (!isEnabled() || e.defaultPrevented || typeof fetch !== 'function') return;
            const form = e.target;
            if (!form || form.tagName !== 'FORM') return;
            const targetAttr = (form.getAttribute('target') || '').toLowerCase();
            if (targetAttr && targetAttr !== '_self') return;
            const rawAction = form.getAttribute('action') || window.location.href;
            let actionUrlObj = null;
            try { actionUrlObj = normalizeSameSiteHost(new URL(rawAction, window.location.href)); } catch (_) { return; }
            if (actionUrlObj.origin !== window.location.origin) return;
            if (/^\/search\.php$/i.test(actionUrlObj.pathname)) {
                if (isMpaCompat()) return;
                e.preventDefault();
                submitSearchForm(form, actionUrlObj, e.submitter || null);
                return;
            }
            if (isPostFormEligible(form, actionUrlObj, e.submitter || null)) {
                if (form.classList && form.classList.contains('rinsp-reply-refresh-free')) return;
                e.preventDefault();
                submitPostForm(form, actionUrlObj, e.submitter || null);
                return;
            }
            if (isVoteFormEligible(form, actionUrlObj)) {
                e.preventDefault();
                submitVoteForm(form, actionUrlObj, e.submitter || null);
            }
        }, false);

        // 4. 浏览器前进 / 后退无缝还原（MPA 兼容模式走浏览器原生历史栈）
        window.addEventListener('popstate', (e) => {
            if (!isEnabled() || isMpaCompat()) return;
            const targetUrl = window.location.href;
            let urlObj = null;
            try { urlObj = new URL(targetUrl); } catch (_) { return; }
            if (!isTurboEligibleUrl(urlObj)) {
                window.location.reload();
                return;
            }
            const scrollY = (e.state && typeof e.state.scrollY === 'number') ? e.state.scrollY : 0;
            navigate(targetUrl, { pushHistory: false, restoreScrollY: scrollY });
        });
    }

    function use(plugin) {
        if (plugin && plugins.indexOf(plugin) === -1) plugins.push(plugin);
        return api;
    }

    function bootStart() {
        runtime.installEarlyCompatShims();
        return api;
    }

    function start() {
        if (started) return api;
        started = true;
        runtime.installEarlyCompatShims();
        runtime.recordInitialResources(isOwnedStyle);
        bindEvents();
        return api;
    }

    const api = {
        use,
        bootStart,
        start,
        navigate,
        prefetch,
        isMpaCompat,
        clearCache: () => cache.clear(),
        getRoute: () => route
    };
    return api;
}
