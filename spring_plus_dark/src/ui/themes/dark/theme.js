function isLikelyAntiSpoiler(el, colorObj) {
    if (!colorObj || colorObj.a < 0.8) return false;
    const lum = relativeLuminance(colorObj);
    const { s } = rgbToHsl(colorObj);
    if (lum < 0.88 || s > 0.12) return false;
    const tag = el.tagName;
    if (tag !== 'FONT' && tag !== 'SPAN' && tag !== 'B' && tag !== 'I' && tag !== 'U' && tag !== 'STRONG' && tag !== 'P') return false;
    if (el.closest && el.closest('button, .btn, .h, .h2, #mainNav, #header, .pages')) return false;
    const inlineBg = el.style && el.style.backgroundColor ? parseColor(el.style.backgroundColor) : null;
    if (inlineBg && inlineBg.a >= 0.5 && relativeLuminance(inlineBg) < 0.35) return false;
    return true;
}

function adaptInlineElement(el) {
    if (!el || el.nodeType !== 1 || el.id === FAB_ID) return;
    if (el.closest && el.closest('#colorbox')) return;
    const bgRaw = el.style && el.style.backgroundColor;
    if (bgRaw) {
        const bg = parseColor(bgRaw);
        if (bg && bg.a >= 0.15) {
            const lum = relativeLuminance(bg);
            if (lum > 0.35) {
                const { h, s } = rgbToHsl(bg);
                if (h >= 32 && h <= 68 && s >= 0.25) el.setAttribute('data-sp-bg', 'tip');
                else if (lum > 0.85) el.setAttribute('data-sp-bg', 'surface');
                else el.setAttribute('data-sp-bg', 'elevated');
            }
        }
    }
    const fgRaw = (el.style && el.style.color) || (el.tagName === 'FONT' ? el.getAttribute('color') : '');
    if (!fgRaw) return;
    const fg = parseColor(fgRaw);
    if (!fg || fg.a < 0.3) return;
    if (isLikelyAntiSpoiler(el, fg)) {
        el.setAttribute('data-sp-spoiler', '1');
        return;
    }
    const lum = relativeLuminance(fg);
    if (lum < 0.22) {
        const boosted = brightenDarkTextColor(fg);
        if (boosted) {
            el.style.setProperty('--sp-fixed-fg', boosted);
            el.setAttribute('data-sp-fg', 'custom');
        } else {
            el.setAttribute('data-sp-fg', lum < 0.10 ? 'primary' : 'secondary');
        }
    }
}

/**
 * 护眼深色主题适配器（实现 Theme 契约，可整体替换为任意新皮肤）
 */
function createDarkTheme(options) {
    const store = options.store;
    const boundIframes = new WeakSet();
    let mainStyleEl = null;
    let autoStyleEl = null;
    let iframeHookBound = false;
    let earlyWatchBound = false;
    let iframeTimerA = 0;
    let iframeTimerB = 0;
    // 已适配节点（adoptNode 后身份不变），afterHydrate 复扫时跳过
    let adaptedInline = new WeakSet();
    let lastCompiledSheetCount = -1;

    function applyCollapseRootState(route) {
        const root = document.documentElement;
        if (!root) return;
        const r = route || store.getRoute();
        if (!r || !r.fid) {
            root.removeAttribute('data-sp-ann-collapsed');
            root.removeAttribute('data-sp-pin-collapsed');
            return;
        }
        const st = store.getBoardCollapseState(r.fid);
        root.setAttribute('data-sp-ann-collapsed', st.ann ? '1' : '0');
        root.setAttribute('data-sp-pin-collapsed', st.pin ? '1' : '0');
    }

    function applyRoot(route) {
        const root = document.documentElement;
        if (!root) return;
        const cfg = store.getConfig();
        const r = route || store.getRoute();
        const dark = store.isDarkEffective();
        root.setAttribute('data-sp-dark', dark ? '1' : '0');
        root.setAttribute('data-sp-preset', cfg.preset);
        root.setAttribute('data-sp-width', cfg.widthMode);
        root.setAttribute('data-sp-page', r.layout);
        if (r.pathAttr) root.setAttribute('data-sp-path', r.pathAttr);
        else root.removeAttribute('data-sp-path');
        root.setAttribute('data-sp-icons', cfg.replaceIcons ? '1' : '0');
        root.setAttribute('data-sp-dim-img', cfg.dimImages ? '1' : '0');
        if (isRinspPresent()) root.setAttribute('data-sp-rinsp', '1');
        else root.removeAttribute('data-sp-rinsp');
        if (dark) {
            root.style.setProperty('background-color', PRESETS[cfg.preset].vars['--sp-bg-base'], 'important');
            root.style.setProperty('color-scheme', 'dark');
        } else {
            root.style.removeProperty('background-color');
            root.style.removeProperty('color-scheme');
        }
        applyCollapseRootState(r);
    }

    function ensureStyleInjectedOnce() {
        if (mainStyleEl && mainStyleEl.isConnected) return;
        const target = document.documentElement;
        if (!target) return;
        autoStyleEl = document.getElementById(AUTO_STYLE_ID);
        if (!autoStyleEl) {
            autoStyleEl = document.createElement('style');
            autoStyleEl.id = AUTO_STYLE_ID;
            autoStyleEl.type = 'text/css';
            autoStyleEl.setAttribute('data-sp-ui-style', '1');
            target.appendChild(autoStyleEl);
        }
        mainStyleEl = document.getElementById(STYLE_ID);
        if (!mainStyleEl) {
            mainStyleEl = document.createElement('style');
            mainStyleEl.id = STYLE_ID;
            mainStyleEl.type = 'text/css';
            mainStyleEl.setAttribute('data-sp-ui-style', '1');
            mainStyleEl.textContent = buildMainCss();
            target.appendChild(mainStyleEl);
        }
    }

    function scanInlineNodesIn(root) {
        if (!store.isDarkEffective() || !root || !root.querySelectorAll) return;
        const list = root.querySelectorAll(INLINE_SELECTOR);
        for (let i = 0; i < list.length; i++) {
            const el = list[i];
            if (adaptedInline.has(el)) continue;
            adaptedInline.add(el);
            adaptInlineElement(el);
        }
    }

    function getSheetCount() {
        return document.styleSheets ? document.styleSheets.length : 0;
    }

    function isEditorIframe(iframe) {
        const p = iframe.parentNode;
        return (iframe.name || '').toLowerCase() === 'iframe' ||
            Boolean(p && (p.id === 'htmlarea' || /\bhtmlarea\b/.test(p.className || ''))) ||
            Boolean(iframe.closest && iframe.closest('#htmlarea,.wysiwyg'));
    }

    function syncSingleIframe(iframe) {
        const dark = store.isDarkEffective();
        try {
            const doc = iframe.contentDocument || (iframe.contentWindow && iframe.contentWindow.document);
            const root = doc && doc.documentElement;
            if (!root) return;
            const rs = root.style;
            let st = doc.getElementById(IFRAME_STYLE_ID);
            if (dark) {
                const preset = store.getConfig().preset;
                const css = buildIframeCss(preset, isEditorIframe(iframe));
                if (!st) {
                    st = doc.createElement('style');
                    st.id = IFRAME_STYLE_ID;
                    (doc.head || root).appendChild(st);
                }
                if (st.textContent !== css) st.textContent = css;
                if (rs && rs.setProperty) {
                    rs.setProperty('color-scheme', 'dark');
                    rs.setProperty('background-color', (PRESETS[preset] || PRESETS.slate).vars['--sp-bg-input'], 'important');
                }
            } else {
                if (st) st.remove();
                if (rs && rs.removeProperty) {
                    rs.removeProperty('color-scheme');
                    rs.removeProperty('background-color');
                }
            }
        } catch (_) { /* cross-origin */ }
    }

    function adaptSameOriginIframes() {
        const iframes = document.querySelectorAll('iframe');
        for (let i = 0; i < iframes.length; i++) {
            const iframe = iframes[i];
            if (!boundIframes.has(iframe)) {
                boundIframes.add(iframe);
                if (iframe.addEventListener) iframe.addEventListener('load', () => syncSingleIframe(iframe));
            }
            syncSingleIframe(iframe);
        }
    }

    function scheduleIframeAdapt() {
        if (typeof requestAnimationFrame === 'function') requestAnimationFrame(adaptSameOriginIframes);
        clearTimeout(iframeTimerA);
        clearTimeout(iframeTimerB);
        iframeTimerA = setTimeout(adaptSameOriginIframes, 0);
        iframeTimerB = setTimeout(adaptSameOriginIframes, 80);
    }

    function syncEarlyState() {
        if (!mainStyleEl || !mainStyleEl.isConnected) {
            applyRoot();
            ensureStyleInjectedOnce();
        }
        if (!store.isDarkEffective()) return;
        const count = getSheetCount();
        if (autoStyleEl && count > 0 && count !== lastCompiledSheetCount) {
            recompileSiteStylesheets(autoStyleEl);
            lastCompiledSheetCount = count;
        }
        if (document.querySelectorAll && document.querySelectorAll('iframe').length) {
            adaptSameOriginIframes();
        }
    }

    return {
        id: 'dark',
        isOwnedStyle(styleEl) {
            return Boolean(styleEl && (styleEl.id === STYLE_ID || styleEl.id === AUTO_STYLE_ID));
        },
        applyRoot,
        applyCollapseRootState,
        bootStart(ctx) {
            applyRoot(ctx.route);
            ensureStyleInjectedOnce();
            syncEarlyState();
            if (!earlyWatchBound && document.readyState === 'loading') {
                earlyWatchBound = true;
                if (!document.documentElement && typeof Promise === 'function') {
                    Promise.resolve().then(syncEarlyState);
                }
                if (document.addEventListener) {
                    document.addEventListener('readystatechange', syncEarlyState);
                }
                if (typeof requestAnimationFrame === 'function') {
                    let frames = 0;
                    const tick = () => {
                        syncEarlyState();
                        if (document.readyState === 'loading' && ++frames < 40) requestAnimationFrame(tick);
                    };
                    requestAnimationFrame(tick);
                }
            }
            if (!iframeHookBound) {
                iframeHookBound = true;
                // 捕获阶段监听：wind_c_editor.js 点击 #wy_htmlmode 时会 stopPropagation()
                document.addEventListener('click', (e) => {
                    const raw = e && e.target;
                    const t = raw && raw.nodeType === 3 ? raw.parentNode : raw;
                    if (t && (t.id === 'wy_htmlmode' || (t.closest && t.closest('#wy_htmlmode')))) scheduleIframeAdapt();
                }, true);
                if (typeof window !== 'undefined' && window.addEventListener) {
                    window.addEventListener('load', () => {
                        // 凛+ 在 complete 阶段会调用 documentElement.removeAttribute('style')，load 后补一次 applyRoot 恢复首帧锁色与 data-sp-rinsp
                        if (isRinspPresent()) applyRoot();
                        if (store.isDarkEffective()) {
                            if (isRinspPresent() && autoStyleEl) recompileSiteStylesheets(autoStyleEl);
                            adaptSameOriginIframes();
                        }
                    }, { once: true });
                }
            }
        },
        onHeadStylesSynced(ctx) {
            if (!mainStyleEl || !mainStyleEl.isConnected) {
                applyRoot(ctx && ctx.route);
                ensureStyleInjectedOnce();
            }
            // 站点样式未变且表数量一致时跳过重编
            const sheetCount = getSheetCount();
            if (ctx && ctx.stylesChanged === false && sheetCount === lastCompiledSheetCount) return;
            recompileSiteStylesheets(autoStyleEl);
            lastCompiledSheetCount = sheetCount;
        },
        transformIncoming(ctx) {
            if (store.isDarkEffective()) scanInlineNodesIn(ctx.body);
        },
        afterSwap() {
            if (store.isDarkEffective()) adaptSameOriginIframes();
        },
        afterHydrate(ctx) {
            if (!store.isDarkEffective()) return;
            if (!ctx.isInitial) scanInlineNodesIn(document.body);
            adaptSameOriginIframes();
        },
        sync(ctx) {
            applyRoot(ctx.route);
            ensureStyleInjectedOnce();
            adaptSameOriginIframes();
            adaptedInline = new WeakSet();
            if (store.isDarkEffective() && document.body) scanInlineNodesIn(document.body);
        }
    };
}
