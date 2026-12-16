const CORE_LIB_SCRIPT_RE = /(?:^|\/)(?:core|pw_ajax|global|jquery|bootstrap|pw_common|upload|color_picker)[^/]*\.js(?:\?|$)/i;
const PAGE_REPLAY_SCRIPT_RE = /(?:^|\/)(?:wind_c_editor|pw_lwd)[^/]*\.js(?:\?|$)/i;

// 动态脚本（如首页 widget）文本与页面缓存同为 30s；静态 .js 长期缓存
const SCRIPT_TTL_MS = 30000;
const BODY_SCRIPT_SRC_RE = /<script\b[^>]*?\bsrc\s*=\s*["']?([^"'\s>]+)/gi;

function createPhpwindRuntime() {
    const loadedExternalScripts = new Set();
    const scriptTextCache = new Map(); // absUrl -> { text, ts, isStatic }
    const scriptInflight = new Map();
    let hydrateGen = 0;
    let hydrateActive = false;

    function execMainWorldScript(code, allowEarly) {
        const target = document.body || (allowEarly ? (document.head || document.documentElement) : null);
        if (!code || !target) return;
        try {
            const el = document.createElement('script');
            el.textContent = code;
            target.appendChild(el);
            el.remove();
        } catch (_) { /* ignore non-critical inline script errors */ }
    }

    let compatShimInstalled = false;
    function installEarlyCompatShims() {
        if (compatShimInstalled) return;
        compatShimInstalled = true;
        // 拦截站点旧版 post.js:209 的 window.onunload 赋值并转发至 onpagehide，消除现代 Chrome Permissions-Policy Violation 刷屏
        execMainWorldScript(`(function(){
            try {
                if (window.__spUnloadShim || !('onpagehide' in window)) return;
                window.__spUnloadShim = true;
                var h = null;
                Object.defineProperty(window, 'onunload', {
                    configurable: true,
                    enumerable: true,
                    get: function() { return h; },
                    set: function(v) {
                        if (h && window.onpagehide === h) window.onpagehide = null;
                        h = typeof v === 'function' ? v : null;
                        if (h) window.onpagehide = h;
                    }
                });
            } catch (_) {}
        })();`, true);
    }

    function loadExternalScriptOnce(absUrl) {
        return new Promise((resolve) => {
            let settled = false;
            const done = () => { if (!settled) { settled = true; resolve(); } };
            const el = document.createElement('script');
            el.src = absUrl;
            el.async = false;
            el.addEventListener('load', done, { once: true });
            el.addEventListener('error', done, { once: true });
            setTimeout(done, 3000);
            (document.head || document.documentElement).appendChild(el);
        });
    }

    function fetchSameOriginScriptText(absUrl) {
        const cached = scriptTextCache.get(absUrl);
        if (cached && (cached.isStatic || Date.now() - cached.ts < SCRIPT_TTL_MS)) {
            return Promise.resolve(cached.text);
        }
        if (scriptInflight.has(absUrl)) return scriptInflight.get(absUrl);
        const isStatic = /\.js(?:\?|$)/i.test(absUrl);
        const p = fetch(absUrl, { method: 'GET', credentials: 'same-origin' }).then(async (resp) => {
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            const ct = resp.headers.get('content-type') || '';
            const text = decodeHtmlBuffer(await resp.arrayBuffer(), ct);
            if (text) {
                if (scriptTextCache.has(absUrl)) scriptTextCache.delete(absUrl);
                else if (scriptTextCache.size >= 40) scriptTextCache.delete(scriptTextCache.keys().next().value);
                scriptTextCache.set(absUrl, { text, ts: Date.now(), isStatic });
            }
            return text;
        }).finally(() => scriptInflight.delete(absUrl));
        scriptInflight.set(absUrl, p);
        return p;
    }

    // 预取到页面 HTML 后立即并发拉取其 body 内需重放的同源脚本，点击时多半已就绪。
    // fromIndex：流式预热时从上次扫描处继续；返回已扫描到的位置（尚未见到 <body 时为 0）
    function warmPageScripts(html, baseUrl, fromIndex) {
        const bodyAt = html ? html.search(/<body\b/i) : -1;
        if (bodyAt < 0) return 0;
        const re = new RegExp(BODY_SCRIPT_SRC_RE.source, 'gi');
        re.lastIndex = Math.max(bodyAt, fromIndex || 0);
        let m;
        while ((m = re.exec(html))) {
            let abs = '';
            try { abs = new URL(m[1].replace(/&amp;/gi, '&'), baseUrl).href; } catch (_) { continue; }
            if (!abs.startsWith(window.location.origin)) continue;
            if (CORE_LIB_SCRIPT_RE.test(abs) && !PAGE_REPLAY_SCRIPT_RE.test(abs)) continue;
            fetchSameOriginScriptText(abs).catch(() => {});
        }
        return html.length;
    }

    function recordInitialResources(isOwnedStyle) {
        const scripts = document.querySelectorAll('script');
        for (let i = 0; i < scripts.length; i++) {
            if (scripts[i].src) loadedExternalScripts.add(scripts[i].src);
        }
        const styles = document.querySelectorAll('style');
        for (let i = 0; i < styles.length; i++) {
            const owned = (typeof isOwnedStyle === 'function' && isOwnedStyle(styles[i])) ||
                styles[i].getAttribute('data-sp-ui-style') === '1' ||
                isRinspStyleNode(styles[i]);
            if (!owned) {
                styles[i].setAttribute('data-sp-site-style', '1');
            }
        }
        if (!document.head) return;
        const links = document.head.querySelectorAll('link[rel="stylesheet"]');
        for (let i = 0; i < links.length; i++) {
            links[i].setAttribute('data-sp-site-link', '1');
        }
    }

    // 返回 Promise<boolean>：站点样式是否变化
    function syncHeadStylesheets(nextDoc, baseUrl) {
        if (!document.head) return Promise.resolve(true);

        // 同时收集 nextDoc 中 <head> 与 <body> 内的所有 <style>（如 profile.php/message.php 的内嵌样式）
        // 在替换 <body> 之前统一挂载到 <head>，确保 UI 主题可先重编样式表再上屏
        const nextStyles = Array.from(nextDoc.querySelectorAll('style'));
        const nextTexts = [];
        for (let i = 0; i < nextStyles.length; i++) {
            nextTexts.push(nextStyles[i].textContent || '');
            if (nextDoc.body && nextStyles[i].parentNode && nextStyles[i].parentNode !== nextDoc.head) {
                nextStyles[i].remove();
            }
        }

        // 保留 <head> 中文本相同的最长公共前缀，只替换差异尾部
        const oldSiteStyles = Array.from(document.querySelectorAll('style[data-sp-site-style="1"]'));
        let keep = 0;
        while (
            keep < oldSiteStyles.length &&
            keep < nextTexts.length &&
            oldSiteStyles[keep].parentNode === document.head &&
            oldSiteStyles[keep].textContent === nextTexts[keep]
        ) {
            keep++;
        }
        let changed = keep !== oldSiteStyles.length || keep !== nextTexts.length;
        for (let i = keep; i < oldSiteStyles.length; i++) oldSiteStyles[i].remove();
        for (let i = keep; i < nextTexts.length; i++) {
            const st = document.createElement('style');
            st.type = 'text/css';
            st.setAttribute('data-sp-site-style', '1');
            st.textContent = nextTexts[i];
            document.head.appendChild(st);
        }

        const curLinks = Array.from(document.head.querySelectorAll('link[data-sp-site-link="1"]'));
        const curMap = new Map();
        for (let i = 0; i < curLinks.length; i++) {
            const href = curLinks[i].getAttribute('href');
            if (href) {
                try { curMap.set(new URL(href, window.location.href).href, curLinks[i]); } catch (_) { /* ignore */ }
            }
        }
        const nextLinks = nextDoc.head ? Array.from(nextDoc.head.querySelectorAll('link[rel="stylesheet"]')) : [];
        const keepHrefs = new Set();
        const pendingLoads = [];
        for (let i = 0; i < nextLinks.length; i++) {
            const rawHref = nextLinks[i].getAttribute('href');
            if (!rawHref) continue;
            let absHref = '';
            try { absHref = new URL(rawHref, baseUrl).href; } catch (_) { continue; }
            keepHrefs.add(absHref);
            if (curMap.has(absHref)) continue;
            changed = true;
            const linkEl = document.createElement('link');
            linkEl.rel = 'stylesheet';
            linkEl.href = absHref;
            linkEl.setAttribute('data-sp-site-link', '1');
            pendingLoads.push(new Promise((resolve) => {
                let done = false;
                const finish = () => { if (!done) { done = true; resolve(); } };
                linkEl.addEventListener('load', finish, { once: true });
                linkEl.addEventListener('error', finish, { once: true });
                setTimeout(finish, 600);
            }));
            document.head.appendChild(linkEl);
        }
        curMap.forEach((el, href) => {
            if (!keepHrefs.has(href)) {
                el.remove();
                changed = true;
            }
        });

        return pendingLoads.length ? Promise.all(pendingLoads).then(() => changed) : Promise.resolve(changed);
    }

    function resetRuntimeState() {
        execMainWorldScript(`(function(){
            try {
                if (window.read) {
                    if (window.read.t) { clearTimeout(window.read.t); window.read.t = 0; }
                    window.read.obj = null;
                    window.read.pid = null;
                    if (window.read.menu) {
                        window.read.menu.innerHTML = '';
                        window.read.menu.className = 'menu';
                        window.read.menu.onmouseover = null;
                        window.read.menu.onmouseout = null;
                        window.read.menu.style.display = 'none';
                        window.read.menu.style.visibility = 'hidden';
                        if (document.body) {
                            var first = document.body.firstChild || (document.body.childNodes && document.body.childNodes[0]) || null;
                            if (first !== window.read.menu) document.body.insertBefore(window.read.menu, first);
                        }
                    } else if (typeof window.read.init === 'function') {
                        window.read.init();
                    }
                }
            } catch (_) {}
            try {
                if (window.ajax) {
                    if (window.ajax.t) { clearTimeout(window.ajax.t); window.ajax.t = null; }
                    if (window.ajax.time) { clearTimeout(window.ajax.time); window.ajax.time = null; }
                    window.ajax.request = null;
                    window.ajax.recall = null;
                    window.ajax.last = 0;
                }
            } catch (_) {}
            try {
                if (window.bbsNoticeO) { clearTimeout(window.bbsNoticeO); window.bbsNoticeO = 0; }
                if (typeof window.openmenu !== 'undefined') window.openmenu = {};
                if (window.newAtt && typeof window.newAtt.aid === 'number') window.newAtt.aid = 0;
                if (typeof window.color_picker_div !== 'undefined') window.color_picker_div = false;
                if (typeof window.WYSIWYD !== 'undefined') window.WYSIWYD = undefined;
                if (typeof window.editor !== 'undefined') window.editor = undefined;
                if (typeof cnt === 'number') cnt = 0;
                if (typeof window.cnt === 'number') window.cnt = 0;
                document.onmousemove = '';
                document.onmouseup = '';
                document.onclick = '';
                document.onkeydown = null;
            } catch (_) {}
        })();`);
    }

    function installMainWorldHydrationHooks() {
        execMainWorldScript(`(function(){
            window.__spReadyQ = [];
            window.__spPrevOnload = window.onload;
            window.onload = null;
            if (!window.__spOrigDocAdd) {
                window.__spOrigDocAdd = document.addEventListener;
                document.addEventListener = function(t, fn) {
                    if (t === 'DOMContentLoaded' && typeof fn === 'function') { window.__spReadyQ.push(fn); return; }
                    return window.__spOrigDocAdd.apply(this, arguments);
                };
            }
            if (!window.__spOrigWinAdd) {
                window.__spOrigWinAdd = window.addEventListener;
                window.addEventListener = function(t, fn) {
                    if ((t === 'load' || t === 'DOMContentLoaded') && typeof fn === 'function') { window.__spReadyQ.push(fn); return; }
                    return window.__spOrigWinAdd.apply(this, arguments);
                };
            }
            window.__spWriteBegin = function() {
                window.__spOrigWrite = document.write;
                window.__spOrigWriteln = document.writeln;
                window.__spWriteBuf = '';
                document.write = function() {
                    for (var i = 0; i < arguments.length; i++) window.__spWriteBuf += String(arguments[i]);
                };
                document.writeln = function() {
                    for (var i = 0; i < arguments.length; i++) window.__spWriteBuf += String(arguments[i]);
                    window.__spWriteBuf += '\\n';
                };
            };
            window.__spWriteEnd = function(slotIdx) {
                if (window.__spOrigWrite) { document.write = window.__spOrigWrite; window.__spOrigWrite = null; }
                if (window.__spOrigWriteln) { document.writeln = window.__spOrigWriteln; window.__spOrigWriteln = null; }
                var buf = window.__spWriteBuf || '';
                window.__spWriteBuf = '';
                if (slotIdx >= 0) {
                    var slot = document.querySelector('span[data-sp-script-slot="' + slotIdx + '"]');
                    if (slot) {
                        if (buf && slot.parentNode) {
                            try {
                                if (/<script\\b/i.test(buf) && document.createRange) {
                                    var range = document.createRange();
                                    range.selectNode(slot);
                                    var frag = range.createContextualFragment(buf);
                                    var sc = frag.querySelectorAll('script[src]');
                                    for (var k = 0; k < sc.length; k++) {
                                        try {
                                            var u = new URL(sc[k].getAttribute('src'), location.href);
                                            if (u.origin !== location.origin) sc[k].remove();
                                        } catch (_) { sc[k].remove(); }
                                    }
                                    slot.parentNode.insertBefore(frag, slot);
                                } else if (slot.insertAdjacentHTML) {
                                    slot.insertAdjacentHTML('beforebegin', buf);
                                }
                            } catch (_) {}
                        }
                        slot.remove();
                    }
                }
            };
        })();`);
    }

    // runQueue=false：仅还原 addEventListener 并丢弃队列（作废旧页重放时）
    function flushMainWorldHydrationHooks(runQueue) {
        execMainWorldScript(`(function(){
            if (window.__spOrigDocAdd) { document.addEventListener = window.__spOrigDocAdd; window.__spOrigDocAdd = null; }
            if (window.__spOrigWinAdd) { window.addEventListener = window.__spOrigWinAdd; window.__spOrigWinAdd = null; }
            var q = window.__spReadyQ || [];
            window.__spReadyQ = [];${runQueue ? '' : '\n            return;'}
            if (typeof window.onload === 'function' && window.onload !== window.__spPrevOnload) q.push(window.onload);
            for (var i = 0; i < q.length; i++) {
                try { q[i].call(window); } catch (_) {}
            }
            try {
                if (window.read && window.read.menu && document.body) {
                    var first = document.body.firstChild || (document.body.childNodes && document.body.childNodes[0]) || null;
                    if (first !== window.read.menu) document.body.insertBefore(window.read.menu, first);
                }
            } catch (_) {}
        })();`);
    }

    function runInlineCodeInSlot(rawCode, slotIdx) {
        let code = (rawCode || '').trim();
        if (!code) return;
        // 跳过 Cloudflare 首屏一次性 beacon，避免每次切页重复插入隐藏 iframe
        if (code.includes('__CF$cv$params') || code.includes('/cdn-cgi/challenge-platform/')) return;
        // jQuery 已在首屏加载并释放 $，二次切页直接重跑 $.noConflict() 会报 undefined.noConflict
        const noConflictMatch = code.match(/^(?:window\.)?\$\.noConflict\s*\(([^)]*)\)\s*;?$/);
        if (noConflictMatch) {
            code = `if(typeof window.$==='function'&&typeof window.$.noConflict==='function'){window.$.noConflict(${noConflictMatch[1]});}`;
        }
        // 站点旧版 post.js 注册 window.onunload 在现代 Chrome 会触发 Permissions-Policy Violation，平滑转为 onpagehide
        if (code.includes('window.onunload')) {
            code = code.replace(/\bwindow\.onunload\s*=/g, 'window.onpagehide =');
        }
        const hasBlockScoped = /\b(const|let)\s+[a-zA-Z_$]/.test(code);
        const runnable = hasBlockScoped ? `(function(){\n${code}\n})();` : code;
        const useWriteShim = slotIdx >= 0;
        if (useWriteShim) execMainWorldScript('window.__spWriteBegin && window.__spWriteBegin();');
        execMainWorldScript(runnable);
        if (useWriteShim) execMainWorldScript(`window.__spWriteEnd && window.__spWriteEnd(${slotIdx});`);
    }

    function extractScriptsWithSlots(nextDoc) {
        const rawNextScripts = Array.from(nextDoc.querySelectorAll('script'));
        const nextScripts = [];
        for (let i = 0; i < rawNextScripts.length; i++) {
            const s = rawNextScripts[i];
            const inBody = Boolean(nextDoc.body && (typeof nextDoc.body.contains === 'function' ? nextDoc.body.contains(s) : s.parentNode !== nextDoc.head));
            nextScripts.push({
                idx: i,
                inBody,
                src: s.getAttribute('src') || '',
                code: s.textContent || ''
            });
            if (inBody && s.parentNode && typeof s.parentNode.insertBefore === 'function') {
                const slot = (typeof nextDoc.createElement === 'function' ? nextDoc : document).createElement('span');
                slot.setAttribute('data-sp-script-slot', String(i));
                slot.setAttribute('style', 'display:none');
                s.parentNode.insertBefore(slot, s);
            }
            s.remove();
        }
        return nextScripts;
    }

    // 新页 DOM 上屏前调用：作废仍在等待网络的旧页重放，防止其脚本跑进新页、清掉新页槽位
    function cancelHydration() {
        hydrateGen++;
        if (hydrateActive) {
            hydrateActive = false;
            flushMainWorldHydrationHooks(false);
        }
    }

    // stats 仅性能埋点时传入
    async function hydratePageScripts(scriptItems, baseUrl, stats) {
        if (!scriptItems || !scriptItems.length) return;
        const gen = ++hydrateGen;
        const st = stats || null;
        const timedWait = async (promise, label) => {
            if (!st) return promise;
            const t = perfNow();
            const result = await promise;
            const ms = perfNow() - t;
            st.waitMs += ms;
            if (ms > st.slowMs) { st.slowMs = ms; st.slowSrc = label; }
            return result;
        };
        hydrateActive = true;
        installMainWorldHydrationHooks();

        // 并发预拉取 body 内同源内容脚本（及 post.php 编辑器等需按页重跑的脚本），执行仍严格保持原文档顺序
        const bodyScriptPromises = new Map();
        for (let i = 0; i < scriptItems.length; i++) {
            const item = scriptItems[i];
            if (!item.src) continue;
            let abs = '';
            try { abs = new URL(item.src, baseUrl).href; } catch (_) { continue; }
            if (!abs.startsWith(window.location.origin)) continue;
            const mustReplay = PAGE_REPLAY_SCRIPT_RE.test(abs);
            if (!mustReplay && (!item.inBody || CORE_LIB_SCRIPT_RE.test(abs))) continue;
            bodyScriptPromises.set(i, fetchSameOriginScriptText(abs).then(
                (text) => ({ ok: true, text }),
                () => ({ ok: false, text: '' })
            ));
        }

        try {
            for (let i = 0; i < scriptItems.length; i++) {
                const item = scriptItems[i];
                if (item.src) {
                    let abs = '';
                    try { abs = new URL(item.src, baseUrl).href; } catch (_) { continue; }
                    if (!abs.startsWith(window.location.origin)) continue;

                    if (!bodyScriptPromises.has(i)) {
                        if (loadedExternalScripts.has(abs)) continue;
                        loadedExternalScripts.add(abs);
                        await timedWait(loadExternalScriptOnce(abs), abs);
                        if (gen !== hydrateGen) return;
                        if (st) st.loaded++;
                    } else {
                        const prefetched = await timedWait(bodyScriptPromises.get(i), abs);
                        if (gen !== hydrateGen) return;
                        if (prefetched.ok) {
                            runInlineCodeInSlot(prefetched.text, item.inBody ? item.idx : -1);
                            if (st) st.replayed++;
                        } else if (!loadedExternalScripts.has(abs)) {
                            loadedExternalScripts.add(abs);
                            await timedWait(loadExternalScriptOnce(abs), abs);
                            if (gen !== hydrateGen) return;
                            if (st) st.loaded++;
                        }
                    }
                } else if (item.code) {
                    runInlineCodeInSlot(item.code, item.inBody ? item.idx : -1);
                    if (st) st.inline++;
                }
            }
        } finally {
            if (gen === hydrateGen) {
                hydrateActive = false;
                flushMainWorldHydrationHooks(true);
                const leftoverSlots = document.querySelectorAll('span[data-sp-script-slot]');
                for (let i = 0; i < leftoverSlots.length; i++) leftoverSlots[i].remove();
            }
        }
    }

    function resetPostSubmitGuard() {
        execMainWorldScript(`(function(){
            try {
                if (typeof cnt === 'number') cnt = 0;
                if (typeof window.cnt === 'number') window.cnt = 0;
            } catch (_) {}
        })();`);
    }

    return {
        installEarlyCompatShims,
        recordInitialResources,
        syncHeadStylesheets,
        resetRuntimeState,
        resetPostSubmitGuard,
        extractScriptsWithSlots,
        cancelHydration,
        hydratePageScripts,
        warmPageScripts
    };
}
