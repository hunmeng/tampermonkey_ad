function ensureProgressBar() {
    if (!document.body) return null;
    if (!progressEl || !progressEl.isConnected) {
        progressEl = document.getElementById(PROGRESS_ID) || document.createElement('div');
        progressEl.id = PROGRESS_ID;
        document.body.appendChild(progressEl);
    }
    return progressEl;
}

function setProgress(pct) {
    const bar = ensureProgressBar();
    if (!bar) return;
    if (pct <= 0) {
        bar.classList.remove('active');
        bar.style.width = '0%';
    } else if (pct >= 100) {
        bar.style.width = '100%';
        setTimeout(() => {
            if (progressEl) {
                progressEl.classList.remove('active');
                progressEl.style.width = '0%';
            }
        }, 160);
    } else {
        bar.classList.add('active');
        bar.style.width = pct + '%';
    }
}

function recordInitialHeadResources() {
    const scripts = document.querySelectorAll('script');
    for (let i = 0; i < scripts.length; i++) {
        if (scripts[i].src) loadedExternalScripts.add(scripts[i].src);
    }
    // 标记初始站点所有 <style>（含 head 与 body 内嵌样式，如 profile.php / message.php）与外部 CSS <link>
    const styles = document.querySelectorAll('style');
    for (let i = 0; i < styles.length; i++) {
        if (styles[i].id !== STYLE_ID && styles[i].id !== AUTO_STYLE_ID) {
            styles[i].setAttribute('data-sp-site-style', '1');
        }
    }
    if (!document.head) return;
    const links = document.head.querySelectorAll('link[rel="stylesheet"]');
    for (let i = 0; i < links.length; i++) {
        links[i].setAttribute('data-sp-site-link', '1');
    }
}

function syncHeadStylesheets(nextDoc, baseUrl) {
    if (!document.head) return Promise.resolve();
    const oldSiteStyles = document.querySelectorAll('style[data-sp-site-style="1"]');
    for (let i = 0; i < oldSiteStyles.length; i++) oldSiteStyles[i].remove();

    // 同时收集 nextDoc 中 <head> 与 <body> 内的所有 <style>（如 profile.php/message.php 的内嵌 #set-wrap 样式）
    // 在替换 <body> 之前统一挂载到 <head> 并重编 #sp-dark-auto-css，避免 body 内 <style> 漏编导致白屏！
    const nextStyles = Array.from(nextDoc.querySelectorAll('style'));
    for (let i = 0; i < nextStyles.length; i++) {
        const st = document.createElement('style');
        st.type = 'text/css';
        st.setAttribute('data-sp-site-style', '1');
        st.textContent = nextStyles[i].textContent;
        document.head.appendChild(st);
        if (nextDoc.body && nextStyles[i].parentNode && nextStyles[i].parentNode !== nextDoc.head) {
            nextStyles[i].remove();
        }
    }

    // 同步外部 <link rel="stylesheet">（复用相同链接避免重复下载，新链接加载完毕后再重编）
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
        if (!keepHrefs.has(href)) el.remove();
    });

    if (!pendingLoads.length) {
        recompileSiteStylesheets();
        return Promise.resolve();
    }
    return Promise.all(pendingLoads).then(() => {
        recompileSiteStylesheets();
    });
}

const CORE_LIB_SCRIPT_RE = /(?:^|\/)(?:core|pw_ajax|global|jquery|bootstrap|pw_common|upload|color_picker)[^/]*\.js(?:\?|$)/i;
const PAGE_REPLAY_SCRIPT_RE = /(?:^|\/)(?:wind_c_editor|pw_lwd)[^/]*\.js(?:\?|$)/i;
const externalScriptCache = new Map();

function execMainWorldScript(code) {
    if (!code || !document.body) return;
    try {
        const el = document.createElement('script');
        el.textContent = code;
        document.body.appendChild(el);
        el.remove();
    } catch (_) { /* ignore non-critical inline script errors */ }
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

async function fetchSameOriginScriptText(absUrl) {
    const isStaticJs = /\.js(?:\?|$)/i.test(absUrl);
    if (isStaticJs && externalScriptCache.has(absUrl)) {
        return externalScriptCache.get(absUrl);
    }
    const resp = await fetch(absUrl, { method: 'GET', credentials: 'same-origin' });
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const ct = resp.headers.get('content-type') || '';
    const buf = await resp.arrayBuffer();
    const text = decodeHtmlBuffer(buf, ct);
    if (isStaticJs && text) {
        if (externalScriptCache.size >= 30) {
            const oldest = externalScriptCache.keys().next().value;
            if (oldest) externalScriptCache.delete(oldest);
        }
        externalScriptCache.set(absUrl, text);
    }
    return text;
}

function resetPhpwindRuntimeState() {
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
                            if (/<script\b/i.test(buf) && document.createRange) {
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

function flushMainWorldHydrationHooks() {
    execMainWorldScript(`(function(){
        if (window.__spOrigDocAdd) { document.addEventListener = window.__spOrigDocAdd; window.__spOrigDocAdd = null; }
        if (window.__spOrigWinAdd) { window.addEventListener = window.__spOrigWinAdd; window.__spOrigWinAdd = null; }
        var q = window.__spReadyQ || [];
        window.__spReadyQ = [];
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
    const code = (rawCode || '').trim();
    if (!code) return;
    const hasBlockScoped = /\b(const|let)\s+[a-zA-Z_$]/.test(code);
    const runnable = hasBlockScoped ? `(function(){\n${code}\n})();` : code;
    const useWriteShim = slotIdx >= 0;
    if (useWriteShim) execMainWorldScript('window.__spWriteBegin && window.__spWriteBegin();');
    execMainWorldScript(runnable);
    if (useWriteShim) execMainWorldScript(`window.__spWriteEnd && window.__spWriteEnd(${slotIdx});`);
}

async function hydratePageScripts(scriptItems) {
    if (!scriptItems || !scriptItems.length) return;
    installMainWorldHydrationHooks();

    // 并发预拉取 body 内同源内容脚本（及 post.php 编辑器等需按页重跑的脚本），大幅降低等待时间；执行仍严格保持原文档顺序
    const bodyScriptPromises = new Map();
    const inflightStaticByUrl = new Map();
    for (let i = 0; i < scriptItems.length; i++) {
        const item = scriptItems[i];
        if (!item.src) continue;
        let abs = '';
        try { abs = new URL(item.src, currentUrl).href; } catch (_) { continue; }
        if (!abs.startsWith(window.location.origin)) continue;
        const mustReplay = PAGE_REPLAY_SCRIPT_RE.test(abs);
        if (!mustReplay && (!item.inBody || CORE_LIB_SCRIPT_RE.test(abs))) continue;
        const isStaticJs = /\.js(?:\?|$)/i.test(abs);
        let p = isStaticJs ? inflightStaticByUrl.get(abs) : null;
        if (!p) {
            p = fetchSameOriginScriptText(abs).then(
                (text) => ({ ok: true, text }),
                () => ({ ok: false, text: '' })
            );
            if (isStaticJs) inflightStaticByUrl.set(abs, p);
        }
        bodyScriptPromises.set(i, p);
    }

    try {
        for (let i = 0; i < scriptItems.length; i++) {
            const item = scriptItems[i];
            if (item.src) {
                let abs = '';
                try { abs = new URL(item.src, currentUrl).href; } catch (_) { continue; }
                if (!abs.startsWith(window.location.origin)) continue;

                const mustReplay = PAGE_REPLAY_SCRIPT_RE.test(abs);
                const isCoreLib = !mustReplay && (!item.inBody || CORE_LIB_SCRIPT_RE.test(abs));
                if (isCoreLib) {
                    if (loadedExternalScripts.has(abs)) continue;
                    loadedExternalScripts.add(abs);
                    await loadExternalScriptOnce(abs);
                } else {
                    // body 内的站点内容/缓存脚本（如表情/首页模块/编辑器）：支持缓存复用并带 document.write 槽位重跑
                    const prefetched = bodyScriptPromises.has(i)
                        ? await bodyScriptPromises.get(i)
                        : await fetchSameOriginScriptText(abs).then(
                            (text) => ({ ok: true, text }),
                            () => ({ ok: false, text: '' })
                        );
                    if (prefetched.ok) {
                        runInlineCodeInSlot(prefetched.text, item.inBody ? item.idx : -1);
                    } else if (!loadedExternalScripts.has(abs)) {
                        loadedExternalScripts.add(abs);
                        await loadExternalScriptOnce(abs);
                    }
                }
            } else if (item.code) {
                runInlineCodeInSlot(item.code, item.inBody ? item.idx : -1);
            }
        }
    } finally {
        flushMainWorldHydrationHooks();
        const leftoverSlots = document.querySelectorAll('span[data-sp-script-slot]');
        for (let i = 0; i < leftoverSlots.length; i++) leftoverSlots[i].remove();
    }
}

async function swapDocumentFromHtml(html, finalUrl, pushHistory, restoreScrollY) {
    clearTimeout(metaRefreshTimer);
    metaRefreshTimer = null;
    if (typeof closeSettingsModal === 'function') closeSettingsModal();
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

    // 先提取新页脚本清单，并在 <body> 原位留槽位锚点以支持 document.write 精准落点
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

    // 1. 更新当前页状态与根属性（在替换 body 之前完成，0ms 无跳动！）
    currentUrl = finalUrl;
    currentFid = getFidFromUrl(finalUrl);
    pageLayoutType = getLayoutTypeFromUrl(finalUrl);
    pagePathType = getPagePathTypeFromUrl(finalUrl);
    applyRootState();

    // 2. 替换 <head> 中站点专属 <style>/<link>，并立刻重编 #sp-dark-auto-css（不触碰主样式表！）
    await syncHeadStylesheets(nextDoc, finalUrl);

    // 3. 在内存中预处理新 DOM（空版主列折叠 + 搜索卡/发帖页/友链标记 + 内联色修复），上屏即最终态，零回流跳动！
    enhanceSearchPage(nextDoc.body);
    enhancePostEditorPage(nextDoc.body);
    enhanceFriendLinks(nextDoc.body);
    const dark = isDarkEffective();
    if (dark) {
        optimizeModeratorColumns(true, nextDoc.body);
        scanInlineNodesIn(nextDoc.body);
    }

    // 4. 更新标题、body 元属性与历史记录
    if (nextDoc.title) document.title = nextDoc.title;
    if (document.body) {
        document.body.id = nextDoc.body.id || '';
        document.body.className = nextDoc.body.className || '';
        if (document.body.getAttribute('style')) document.body.removeAttribute('style');
    }
    if (pushHistory) {
        try {
            window.history.replaceState({ spTurbo: true, scrollY: window.scrollY || 0 }, '', window.location.href);
            window.history.pushState({ spTurbo: true, scrollY: 0 }, '', finalUrl);
        } catch (_) { /* ignore */ }
    }

    // 5. 原子替换 <body> 内容（保留悬浮按钮与进度条）
    const frag = document.createDocumentFragment();
    const incoming = Array.from(nextDoc.body.childNodes);
    for (let i = 0; i < incoming.length; i++) {
        const node = incoming[i];
        if (node.nodeType === 1 && node.tagName === 'SCRIPT') continue;
        frag.appendChild(document.adoptNode(node));
    }
    const extras = [];
    if (fabEl && config.showButton) extras.push(fabEl);
    if (progressEl) extras.push(progressEl);
    if (typeof document.body.replaceChildren === 'function') {
        document.body.replaceChildren(frag, ...extras);
    } else {
        document.body.innerHTML = '';
        document.body.appendChild(frag);
        for (let i = 0; i < extras.length; i++) document.body.appendChild(extras[i]);
    }

    // 6. 重置并重挂 PHPWind 单例容器（read.menu 置顶 + ajax.request 置空），再挂载折叠控件、同源 iframe 暗化与页面脚本
    resetPhpwindRuntimeState();
    initBoardAnnouncementCollapse(document);
    initPinnedThreadsCollapse(document);
    adaptSameOriginIframes();
    await hydratePageScripts(nextScripts);
    if (isDarkEffective()) scanInlineNodesIn(document.body);
    repairBrokenImagesIn(document.body);

    // 若为带延时跳转的站内提示页（如“没有上一主题了”），到期后同样无白闪跳转
    if (pendingRedir && isTurboEligibleUrl(pendingRedir.urlObj)) {
        const waitMs = Math.max(800, pendingRedir.delaySec * 1000);
        metaRefreshTimer = setTimeout(() => {
            metaRefreshTimer = null;
            turboNavigate(pendingRedir.urlObj.href, false, null);
        }, waitMs);
    }

    // 7. 滚动到目标位置或锚点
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

async function turboNavigate(urlStr, pushHistory, restoreScrollY) {
    clearTimeout(metaRefreshTimer);
    metaRefreshTimer = null;
    if (activeNavController) {
        try { activeNavController.abort(); } catch (_) { /* ignore */ }
    }
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    activeNavController = controller;
    setProgress(35);

    try {
        const bypassCache = Boolean(pushHistory && urlStr === currentUrl);
        const entry = await fetchPageHtml(urlStr, controller ? controller.signal : undefined, bypassCache);
        if (activeNavController !== controller) return;
        setProgress(85);
        await swapDocumentFromHtml(entry.html, entry.finalUrl, pushHistory, restoreScrollY);
        setProgress(100);
    } catch (err) {
        if (err && err.name === 'AbortError') return;
        setProgress(0);
        window.location.href = urlStr;
    } finally {
        if (activeNavController === controller) activeNavController = null;
    }
}

async function turboBuyTopic(buyUrl, btn) {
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
    setProgress(35);

    try {
        const resp = await fetch(buyUrl, {
            method: 'GET',
            credentials: 'same-origin'
        });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        const ct = resp.headers.get('content-type') || '';
        if (ct && !/text\/html|application\/xhtml/i.test(ct)) throw new Error('Non-HTML');
        const respUrl = resp.url || buyUrl;
        const buf = await resp.arrayBuffer();
        const buyHtml = decodeHtmlBuffer(buf, ct);

        const hasForumShell = /id\s*=\s*["']?(?:wrapA|main)["']?/i.test(buyHtml);
        const isSuccessMsg = /操作完成|购买成功/.test(buyHtml);

        // 若返回完整论坛错误/提示页（如“SP币不足”或“您已经购买此帖”），直接无白闪展示该提示页
        if (hasForumShell && !isSuccessMsg) {
            prefetchCache.clear();
            setProgress(85);
            await swapDocumentFromHtml(buyHtml, respUrl, true, 0);
            setProgress(100);
            return;
        }

        // 购买成功：解析目标帖子链接，清空旧缓存，保留当前滚动位置原地无白闪解锁内容！
        let targetUrl = currentUrl;
        const redir = extractHtmlRedirect(buyHtml, respUrl);
        if (redir && isTurboEligibleUrl(redir.urlObj)) {
            targetUrl = redir.urlObj.href;
        } else {
            const linkMatch = buyHtml.match(/<a\b[^>]*href\s*=\s*["']([^"']*read\.php[^"']*)["']/i);
            if (linkMatch) {
                try {
                    const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), respUrl);
                    if (isTurboEligibleUrl(u)) targetUrl = u.href;
                } catch (_) { /* keep currentUrl */ }
            }
        }

        prefetchCache.clear();
        setProgress(70);
        const savedScrollY = window.scrollY || 0;
        const freshEntry = await fetchPageHtml(targetUrl, undefined, true);
        setProgress(90);
        try {
            window.history.replaceState({ spTurbo: true, scrollY: savedScrollY }, '', freshEntry.finalUrl);
        } catch (_) { /* ignore */ }
        await swapDocumentFromHtml(freshEntry.html, freshEntry.finalUrl, false, savedScrollY);
        setProgress(100);
    } catch (_) {
        btn.removeAttribute('data-sp-buying');
        btn.disabled = origDisabled;
        if (isInput) btn.value = origLabel;
        else btn.textContent = origLabel;
        setProgress(0);
        window.location.href = buyUrl;
    }
}

function serializeFormParams(form, submitter) {
    const params = new URLSearchParams();
    try {
        if (typeof FormData === 'function') {
            const fd = new FormData(form);
            fd.forEach((val, key) => {
                if (typeof val === 'string') params.append(key, val);
            });
            if (submitter && submitter.name && !fd.has(submitter.name)) {
                params.append(submitter.name, submitter.value || '');
            }
            return params;
        }
    } catch (_) { /* fallback for non-native mock forms */ }

    const fields = form.querySelectorAll ? form.querySelectorAll('input,select,textarea') : [];
    for (let i = 0; i < fields.length; i++) {
        const el = fields[i];
        const name = el.name || (el.getAttribute && el.getAttribute('name'));
        if (!name || el.disabled) continue;
        const type = (el.type || (el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        if ((type === 'radio' || type === 'checkbox') && !el.checked) continue;
        if (type === 'submit' || type === 'button' || type === 'reset' || type === 'file') continue;
        params.append(name, el.value != null ? String(el.value) : (el.getAttribute && el.getAttribute('value')) || '');
    }
    if (submitter && submitter.name) {
        params.append(submitter.name, submitter.value || '');
    }
    return params;
}

async function turboSubmitSearchForm(form, actionUrlObj, submitter) {
    const method = (form.getAttribute('method') || 'GET').toUpperCase();
    const params = serializeFormParams(form, submitter);

    if (method === 'GET') {
        const target = new URL(actionUrlObj.href);
        params.forEach((v, k) => target.searchParams.append(k, v));
        await turboNavigate(target.href, true, 0);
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
    setProgress(35);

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
            setProgress(70);
            const nextEntry = await fetchPageHtml(redir.urlObj.href, controller ? controller.signal : undefined, true);
            if (activeNavController !== controller) return;
            setProgress(90);
            await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
            setProgress(100);
            return;
        }

        if (!hasForumShell) {
            const linkMatch = html.match(/<a\b[^>]*href\s*=\s*["']([^"']*search\.php[^"']*)["']/i);
            if (linkMatch) {
                const u = new URL(linkMatch[1].replace(/&amp;/gi, '&'), finalUrlObj.href);
                if (isTurboEligibleUrl(u)) {
                    const nextEntry = await fetchPageHtml(u.href, controller ? controller.signal : undefined, true);
                    if (activeNavController !== controller) return;
                    await swapDocumentFromHtml(nextEntry.html, nextEntry.finalUrl, true, 0);
                    setProgress(100);
                    return;
                }
            }
            throw new Error('No forum shell');
        }

        setProgress(85);
        if (finalUrlObj.search) {
            setCacheEntry(finalUrlObj.href, { html, finalUrl: finalUrlObj.href, ts: Date.now() });
        }
        await swapDocumentFromHtml(html, finalUrlObj.href, true, 0);
        setProgress(100);
    } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (btn) {
            btn.disabled = origDisabled;
            if (isInputBtn) btn.value = origLabel;
            else btn.textContent = origLabel;
        }
        setProgress(0);
        try { form.submit(); } catch (_) { window.location.href = actionUrlObj.href; }
    } finally {
        if (activeNavController === controller) activeNavController = null;
    }
}

function bindTurboNavigation() {
    // 0. 捕获阶段拦截“愿意购买,我买,我付钱”等 buytopic 按钮，避免跳去白底 job.php 中转页与整页白闪重载
    document.addEventListener('click', (e) => {
        if (!config.turboNav || e.defaultPrevented) return;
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
        turboBuyTopic(buyUrlObj.href, btn);
    }, true);

    // 1. 悬停预加载（停留 65ms 即后台静默拉取；pointerdown 瞬间抢跑提前 80-120ms 发请求）
    document.addEventListener('pointerenter', (e) => {
        if (!config.turboNav) return;
        const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        const urlObj = getAnchorTurboUrl(anchor);
        if (!urlObj) return;
        const href = urlObj.href;
        if (href === currentUrl || prefetchCache.has(href) || inflightPrefetch.has(href)) return;
        if (hoverHref === href && hoverTimer) return;
        clearTimeout(hoverTimer);
        hoverHref = href;
        hoverTimer = setTimeout(() => {
            hoverTimer = null;
            hoverHref = '';
            fetchPageHtml(href).catch(() => {});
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
        if (!config.turboNav) return;
        if (e.button && e.button !== 0) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        const urlObj = getAnchorTurboUrl(anchor);
        if (!urlObj) return;
        const href = urlObj.href;
        if (href === currentUrl || prefetchCache.has(href) || inflightPrefetch.has(href)) return;
        fetchPageHtml(href).catch(() => {});
    }, true);

    // 2. 拦截同站浏览链接点击 -> 零白闪无缝切页
    document.addEventListener('click', (e) => {
        if (!config.turboNav || e.defaultPrevented) return;
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        const urlObj = getAnchorTurboUrl(anchor);
        if (!urlObj) return;
        e.preventDefault();
        turboNavigate(urlObj.href, true, null);
    }, false);

    // 提交表单时清空预取缓存；若为同站 search.php 搜索表单则走 Turbo 零白闪提交
    document.addEventListener('submit', (e) => {
        prefetchCache.clear();
        if (!config.turboNav || e.defaultPrevented) return;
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
        turboSubmitSearchForm(form, actionUrlObj, e.submitter || null);
    }, false);

    // 3. 浏览器前进 / 后退无缝还原（零白闪 + 记住滚动位置）
    window.addEventListener('popstate', (e) => {
        if (!config.turboNav) return;
        const targetUrl = window.location.href;
        let urlObj = null;
        try { urlObj = new URL(targetUrl); } catch (_) { return; }
        if (!isTurboEligibleUrl(urlObj)) {
            window.location.reload();
            return;
        }
        const scrollY = (e.state && typeof e.state.scrollY === 'number') ? e.state.scrollY : 0;
        turboNavigate(targetUrl, false, scrollY);
    });
}
