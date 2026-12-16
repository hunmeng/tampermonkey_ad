/**
 * 可插拔 UI 组件与主题调度器
 * - 统一管理 Theme 适配器与按路由匹配的 Component 注册表
 * - 通过单个适配器插件挂载到 TurboEngine，实现“响应式 Turbo 内核”与“UI 方案”彻底解耦
 */
function createUiManager(options) {
    const opts = options || {};
    const turbo = opts.turbo || null;
    const store = opts.store || null;
    const theme = opts.theme || null;
    const components = Array.isArray(opts.components) ? opts.components.slice() : [];
    const mounted = new Set();
    let initialBootSnap = null;

    function matchesRoute(comp, route) {
        if (!comp || !comp.routes || comp.routes === '*') return true;
        if (typeof comp.routes === 'function') return Boolean(comp.routes(route));
        if (Array.isArray(comp.routes)) return comp.routes.indexOf(route.name) !== -1;
        return comp.routes === route.name;
    }

    function makeCtx(extra) {
        const route = turbo ? turbo.getRoute() : (store ? store.getRoute() : parseRoute(getCurrentUrl()));
        return Object.assign({ route, document, body: document.body, store, turbo, theme }, extra || {});
    }

    function unmountActive(ctx) {
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (mounted.has(comp) && typeof comp.unmount === 'function') {
                comp.unmount(ctx);
            }
        }
        mounted.clear();
    }

    function runTransform(ctx) {
        if (theme && typeof theme.transformIncoming === 'function') theme.transformIncoming(ctx);
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (matchesRoute(comp, ctx.route) && typeof comp.transform === 'function') {
                comp.transform(ctx);
            }
        }
    }

    function runMount(ctx) {
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (!matchesRoute(comp, ctx.route)) continue;
            if (typeof comp.mount === 'function') comp.mount(ctx);
            mounted.add(comp);
        }
        if (theme && typeof theme.afterSwap === 'function') theme.afterSwap(ctx);
    }

    function runAfterHydrate(ctx) {
        if (theme && typeof theme.afterHydrate === 'function') theme.afterHydrate(ctx);
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (matchesRoute(comp, ctx.route) && typeof comp.afterHydrate === 'function') {
                comp.afterHydrate(ctx);
            }
        }
    }

    const turboPlugin = {
        isOwnedStyle(styleEl) {
            return Boolean(theme && typeof theme.isOwnedStyle === 'function' && theme.isOwnedStyle(styleEl));
        },
        getPersistentNodes() {
            const nodes = [];
            const ctx = makeCtx();
            for (let i = 0; i < components.length; i++) {
                const fn = components[i].getPersistentNodes;
                if (typeof fn !== 'function') continue;
                const list = fn(ctx);
                if (!Array.isArray(list)) continue;
                for (let j = 0; j < list.length; j++) {
                    if (list[j]) nodes.push(list[j]);
                }
            }
            return nodes;
        },
        onProgress(pct) {
            const ctx = makeCtx();
            for (let i = 0; i < components.length; i++) {
                if (typeof components[i].onProgress === 'function') components[i].onProgress(pct, ctx);
            }
        },
        onNotice(payload) {
            const ctx = makeCtx();
            let handled = false;
            for (let i = 0; i < components.length; i++) {
                if (typeof components[i].onNotice === 'function' && components[i].onNotice(payload, ctx) === true) {
                    handled = true;
                }
            }
            return handled;
        },
        onBeforeSwap(navCtx) {
            unmountActive(makeCtx(navCtx));
        },
        onRouteChange(navCtx) {
            if (store && typeof store.setRoute === 'function') store.setRoute(navCtx.route);
            if (theme && typeof theme.applyRoot === 'function') theme.applyRoot(navCtx.route);
        },
        onHeadStylesSynced(navCtx) {
            if (theme && typeof theme.onHeadStylesSynced === 'function') theme.onHeadStylesSynced(makeCtx(navCtx));
        },
        onTransformIncoming(navCtx) {
            runTransform(makeCtx(navCtx));
        },
        onAfterSwap(navCtx) {
            runMount(makeCtx(navCtx));
        },
        onAfterHydrate(navCtx) {
            runAfterHydrate(makeCtx(navCtx));
        }
    };

    if (turbo && typeof turbo.use === 'function') {
        turbo.use(turboPlugin);
    }

    function countSiteStyleSheets() {
        if (!document.styleSheets) return 0;
        const html = document.documentElement;
        let count = 0;
        for (let i = 0; i < document.styleSheets.length; i++) {
            const sheet = document.styleSheets[i];
            const owner = sheet && sheet.ownerNode;
            if (owner) {
                if (owner.id === STYLE_ID) continue;
                if (theme && typeof theme.isOwnedStyle === 'function' && theme.isOwnedStyle(owner)) continue;
                if (isRinspStyleNode(owner)) continue;
                const tag = owner.tagName ? String(owner.tagName).toUpperCase() : '';
                // HTML 解析器生成的 <style> 总在 <head> 或 <body> 内；直接挂在 <html> 下的 <style> 为其他 document-start 脚本/扩展注入
                if (tag === 'STYLE' && html && owner.parentNode === html) continue;
                if (tag === 'STYLE') {
                    const sid = String(owner.id || '');
                    const scls = String(owner.className || '');
                    if (/^(?:stylus|stylish|darkreader|adguard|ublock|rinsp|sp-)/i.test(sid) ||
                        /(?:^|\s)(?:stylus|darkreader|rinsp-)/i.test(scls)) {
                        continue;
                    }
                }
            }
            const href = sheet && sheet.href ? String(sheet.href) : '';
            if (/^(?:chrome|moz|safari-web|ms-browser)-extension:|^extension:/i.test(href)) continue;
            count++;
        }
        return count;
    }

    function bootStart() {
        const trace = createPerfTrace('boot (document-start)');
        const bodyEl = document.body;
        const rawSheetsCount = document.styleSheets ? document.styleSheets.length : 0;
        const siteSheetsCount = countSiteStyleSheets();
        initialBootSnap = {
            hasBody: Boolean(bodyEl),
            bodyChildren: bodyEl ? bodyEl.childNodes.length : 0,
            sheets: siteSheetsCount,
            siteSheets: siteSheetsCount,
            rawSheets: rawSheetsCount,
            hidden: document.visibilityState === 'hidden',
            bootAt: perfNow()
        };
        if (trace.enabled) {
            trace.note('at', `${Math.round(initialBootSnap.bootAt)}ms`);
            trace.note('rs', document.readyState || '');
            trace.note('root', document.documentElement ? '1' : '0');
            trace.note('body', bodyEl ? String(initialBootSnap.bodyChildren) : 'null');
            trace.note('sheets', `${siteSheetsCount}/${rawSheetsCount}`);
        }
        const ctx = makeCtx({ bootSnap: initialBootSnap });
        if (theme && typeof theme.bootStart === 'function') theme.bootStart(ctx);
        // 记录首帧暗色样式真正落盘完成的时间戳，用于与浏览器 first-paint 精确比对
        initialBootSnap.bootAt = perfNow();
        if (turbo && typeof turbo.bootStart === 'function') turbo.bootStart();
        trace.lap('theme');
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (typeof comp.bindGlobal === 'function') comp.bindGlobal(ctx);
            if (typeof comp.bootStart === 'function') comp.bootStart(ctx);
        }
        trace.lap('components');
        trace.end();
    }

    function mountInitial() {
        const ctx = makeCtx({ isInitial: true, bootSnap: initialBootSnap });
        const trace = createPerfTrace(`initial ${ctx.route.name}`);
        if (trace.enabled) trace.note('startedAt', `${Math.round(perfNow())}ms`);
        if (turbo && typeof turbo.start === 'function') turbo.start();
        trace.lap('turboStart');
        if (theme && typeof theme.onHeadStylesSynced === 'function') theme.onHeadStylesSynced(ctx);
        trace.lap('compileCss');
        runTransform(ctx);
        trace.lap('transform');
        runMount(ctx);
        trace.lap('mount');
        runAfterHydrate(ctx);
        trace.lap('afterHydrate');
        trace.markPaint();
        trace.end();
    }

    function syncAll() {
        const ctx = makeCtx();
        if (theme && typeof theme.sync === 'function') theme.sync(ctx);
        for (let i = 0; i < components.length; i++) {
            const comp = components[i];
            if (typeof comp.update === 'function' && (mounted.has(comp) || matchesRoute(comp, ctx.route))) {
                comp.update(ctx);
            }
        }
    }

    function registerComponent(comp) {
        if (comp && components.indexOf(comp) === -1) components.push(comp);
    }

    function getComponent(id) {
        for (let i = 0; i < components.length; i++) {
            if (components[i].id === id) return components[i];
        }
        return null;
    }

    return {
        bootStart,
        mountInitial,
        syncAll,
        registerComponent,
        getComponent,
        turboPlugin
    };
}
