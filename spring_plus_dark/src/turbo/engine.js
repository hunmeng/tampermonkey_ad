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
    const cache = createPageCache(opts.cache);
    const runtime = createPhpwindRuntime();
    const plugins = Array.isArray(opts.plugins) ? opts.plugins.slice() : [];

    let route = parseRoute(getCurrentUrl());
    let activeNavController = null;
    let metaRefreshTimer = null;
    let hoverTimer = null;
    let hoverHref = '';
    let started = false;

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

    async function swapDocumentFromHtml(html, finalUrl, pushHistory, restoreScrollY) {
        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;

        const parser = new DOMParser();
        const nextDoc = parser.parseFromString(html, 'text/html');
        const pendingRedir = extractHtmlRedirect(html, finalUrl);
        if (
            !nextDoc ||
            !nextDoc.body ||
            (!nextDoc.getElementById('wrapA') && !nextDoc.getElementById('main')) ||
            (pendingRedir && !isTurboEligibleUrl(pendingRedir.urlObj))
        ) {
            window.location.href = finalUrl;
            return;
        }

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
            document
        };

        emitHook('onBeforeSwap', ctx);
        const nextScripts = runtime.extractScriptsWithSlots(nextDoc);

        // 1. 替换 body 前同步更新路由状态与根属性（0ms 无跳动）
        route = nextRoute;
        emitHook('onRouteChange', ctx);

        // 2. 同步 <head> + <body> 内嵌站点样式，并通知 UI 层编译/适配
        await runtime.syncHeadStylesheets(nextDoc, finalUrl);
        emitHook('onHeadStylesSynced', ctx);

        // 3. 在内存中预处理新 DOM，上屏即最终态（零回流跳动）
        emitHook('onTransformIncoming', ctx);

        // 4. 更新标题与历史栈
        if (nextDoc.title) document.title = nextDoc.title;
        if (pushHistory) {
            try {
                window.history.replaceState({ spTurbo: true, scrollY: window.scrollY || 0 }, '', window.location.href);
                window.history.pushState({ spTurbo: true, scrollY: 0 }, '', finalUrl);
            } catch (_) { /* ignore */ }
        }

        // 5. 默认 DOM 原子替换（或交由自定义 UI 的 customSwap 逃生舱按路由接管）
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

            // 6. 重置 PHPWind 运行时容器并执行上屏后挂载与脚本重放
            runtime.resetRuntimeState();
            const liveCtx = Object.assign({}, ctx, { body: document.body });
            emitHook('onAfterSwap', liveCtx);
            await runtime.hydratePageScripts(nextScripts, finalUrl);
            emitHook('onAfterHydrate', liveCtx);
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

        // 延时跳转站内提示页同样走无闪跟随
        if (pendingRedir && isTurboEligibleUrl(pendingRedir.urlObj)) {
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
    }

    async function navigate(urlStr, navOpts) {
        const o = navOpts || {};
        const pushHistory = o.pushHistory !== false;
        const restoreScrollY = typeof o.restoreScrollY === 'number' ? o.restoreScrollY : null;

        clearTimeout(metaRefreshTimer);
        metaRefreshTimer = null;
        if (activeNavController) {
            try { activeNavController.abort(); } catch (_) { /* ignore */ }
        }
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        activeNavController = controller;
        emitHook('onProgress', 35);

        try {
            const bypassCache = Boolean(o.bypassCache || (pushHistory && urlStr === route.url));
            const entry = await cache.fetchPageHtml(urlStr, controller ? controller.signal : undefined, bypassCache);
            if (activeNavController !== controller) return;
            emitHook('onProgress', 85);
            await swapDocumentFromHtml(entry.html, entry.finalUrl, pushHistory, restoreScrollY);
            emitHook('onProgress', 100);
        } catch (err) {
            if (err && err.name === 'AbortError') return;
            emitHook('onProgress', 0);
            window.location.href = urlStr;
        } finally {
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
                emitHook('onProgress', 85);
                await swapDocumentFromHtml(buyHtml, respUrl, true, 0);
                emitHook('onProgress', 100);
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
            const savedScrollY = window.scrollY || 0;
            const freshEntry = await cache.fetchPageHtml(targetUrl, undefined, true);
            emitHook('onProgress', 90);
            try {
                window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl);
            } catch (_) { /* ignore */ }
            await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
            emitHook('onProgress', 100);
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
                emitHook('onProgress', 100);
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
                        emitHook('onProgress', 100);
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
            emitHook('onProgress', 100);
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

    function prefetch(urlStr) {
        if (!urlStr || urlStr === route.url || cache.has(urlStr) || cache.isInflight(urlStr)) return;
        cache.fetchPageHtml(urlStr).catch(() => {});
    }

    function bindEvents() {
        // 0. 捕获阶段拦截 buytopic 购买按钮 -> 原地无白闪解锁
        document.addEventListener('click', (e) => {
            if (!isEnabled() || e.defaultPrevented) return;
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const btn = e.target && e.target.closest
                ? e.target.closest('input[type="button"][onclick*="job.php"], button[onclick*="job.php"]')
                : null;
            if (!btn) return;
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

        // 1. 悬停 65ms 静默预取 & pointerdown 抢跑预取
        document.addEventListener('pointerenter', (e) => {
            if (!isEnabled()) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            const urlObj = getAnchorTurboUrl(anchor, route);
            if (!urlObj) return;
            const href = urlObj.href;
            if (href === route.url || cache.has(href) || cache.isInflight(href)) return;
            if (hoverHref === href && hoverTimer) return;
            clearTimeout(hoverTimer);
            hoverHref = href;
            hoverTimer = setTimeout(() => {
                hoverTimer = null;
                hoverHref = '';
                prefetch(href);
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
            prefetch(urlObj.href);
        }, true);

        // 2. 拦截同站链接点击 -> 零白闪无缝切页
        document.addEventListener('click', (e) => {
            if (!isEnabled() || e.defaultPrevented) return;
            if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            const urlObj = getAnchorTurboUrl(anchor, route);
            if (!urlObj) return;
            e.preventDefault();
            navigate(urlObj.href, { pushHistory: true, restoreScrollY: null });
        }, false);

        // 3. 表单提交清空预取缓存；search.php 走 Turbo 无闪提交
        document.addEventListener('submit', (e) => {
            cache.clear();
            if (!isEnabled() || e.defaultPrevented) return;
            const form = e.target;
            if (!form || form.tagName !== 'FORM') return;
            const targetAttr = (form.getAttribute('target') || '').toLowerCase();
            if (targetAttr && targetAttr !== '_self') return;
            const rawAction = form.getAttribute('action') || window.location.href;
            let actionUrlObj = null;
            try { actionUrlObj = new URL(rawAction, window.location.href); } catch (_) { return; }
            if (actionUrlObj.origin !== window.location.origin) return;
            if (!/^\/search\.php$/i.test(actionUrlObj.pathname)) return;
            e.preventDefault();
            submitSearchForm(form, actionUrlObj, e.submitter || null);
        }, false);

        // 4. 浏览器前进 / 后退无缝还原
        window.addEventListener('popstate', (e) => {
            if (!isEnabled()) return;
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
        clearCache: () => cache.clear(),
        getRoute: () => route
    };
    return api;
}
