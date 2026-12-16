function getNavigationType() {
    try {
        if (typeof performance !== 'undefined' && performance && typeof performance.getEntriesByType === 'function') {
            const list = performance.getEntriesByType('navigation');
            if (list && list[0] && list[0].type) return list[0].type;
        }
    } catch (_) { /* ignore */ }
    return '';
}

function getFirstPaintTime() {
    try {
        if (typeof performance !== 'undefined' && performance && typeof performance.getEntriesByType === 'function') {
            const list = performance.getEntriesByType('paint');
            if (list && list.length) {
                let fcp = null;
                for (let i = 0; i < list.length; i++) {
                    const entry = list[i];
                    if (!entry || typeof entry.startTime !== 'number' || !(entry.startTime > 0)) continue;
                    if (entry.name === 'first-paint') return entry.startTime;
                    if (entry.name === 'first-contentful-paint' && fcp === null) fcp = entry.startTime;
                }
                if (fcp !== null) return fcp;
            }
        }
    } catch (_) { /* ignore */ }
    return null;
}

function supportsPaintTiming() {
    return typeof PerformancePaintTiming === 'function';
}

function readLateHintState() {
    const saved = readStoreValue(LATE_HINT_STORAGE_KEY);
    return {
        streak: (saved && typeof saved.streak === 'number' && saved.streak > 0) ? saved.streak : 0,
        dismissed: Boolean(saved && saved.dismissed)
    };
}

/**
 * 注入偏晚（冷启动/刷新白闪）自检提示组件
 * - 仅在首屏 navigate / reload 且真实发生白闪（排除凛+等其他 document-start 插件样式表，并结合 first-paint 校验）连续 LATE_HINT_THRESHOLD 次时弹出
 * - 切到 UserScripts API Dynamic 或 Firefox 等真 document-start 环境后自动清零不再出现
 */
function createLateBootHintComponent(options) {
    const store = options.store;
    let hintEl = null;
    let deferTimer = null;
    let deferLoadHandler = null;

    function cancelDeferred() {
        if (deferTimer !== null) {
            clearTimeout(deferTimer);
            deferTimer = null;
        }
        if (deferLoadHandler && typeof window.removeEventListener === 'function') {
            window.removeEventListener('load', deferLoadHandler);
        }
        deferLoadHandler = null;
    }

    function close() {
        cancelDeferred();
        if (hintEl && hintEl.parentNode) hintEl.remove();
        hintEl = null;
    }

    function show() {
        if (!document.body || (hintEl && hintEl.isConnected)) return;
        const el = document.createElement('div');
        el.id = LATE_HINT_ID;
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');

        const head = document.createElement('div');
        head.className = 'sp-late-head';
        const title = document.createElement('span');
        title.className = 'sp-late-title';
        title.textContent = '检测到打开 / 刷新存在瞬间白闪';
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'sp-late-close';
        closeBtn.setAttribute('aria-label', '关闭提示');
        closeBtn.setAttribute('data-sp-late-action', 'close');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => {
            writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: false });
            close();
        });
        head.appendChild(title);
        head.appendChild(closeBtn);

        const desc = document.createElement('div');
        desc.className = 'sp-late-desc';
        desc.textContent = '在 Tampermonkey（设置 → 高级 → 安全 → Content Script API）切换为 UserScripts API Dynamic，即可消除刷新与地址栏打开白闪。';

        const preview = document.createElement('div');
        preview.className = 'sp-late-preview';
        preview.style.display = 'none';
        let previewLoaded = false;

        const actions = document.createElement('div');
        actions.className = 'sp-late-actions';

        const guideBtn = document.createElement('button');
        guideBtn.type = 'button';
        guideBtn.className = 'sp-late-btn sp-late-btn-primary';
        guideBtn.setAttribute('data-sp-late-action', 'guide');
        guideBtn.textContent = '查看设置图示';
        guideBtn.addEventListener('click', () => {
            const open = el.getAttribute('data-sp-expanded') !== '1';
            el.setAttribute('data-sp-expanded', open ? '1' : '0');
            preview.style.display = open ? 'block' : 'none';
            guideBtn.textContent = open ? '收起图示' : '查看设置图示';
            if (open && !previewLoaded) {
                previewLoaded = true;
                const link = document.createElement('a');
                link.className = 'sp-late-img-link';
                link.href = LATE_HINT_IMG_URL;
                link.target = '_blank';
                link.rel = 'noreferrer noopener';
                const img = document.createElement('img');
                img.className = 'sp-late-img';
                img.src = LATE_HINT_IMG_URL;
                img.referrerPolicy = 'no-referrer';
                img.setAttribute('alt', 'Tampermonkey UserScripts API Dynamic 设置图示');
                img.setAttribute('data-sp-img-fallback', 'ui');
                img.addEventListener('error', () => {
                    img.style.display = 'none';
                    const fb = document.createElement('span');
                    fb.className = 'sp-late-img-err';
                    fb.textContent = '图示加载失败，点此在新标签页打开 ↗';
                    link.appendChild(fb);
                }, { once: true });
                link.appendChild(img);
                const note = document.createElement('div');
                note.className = 'sp-late-note';
                note.textContent = '需先在浏览器扩展详情中开启「允许用户脚本」；点击图片可看大图。';
                preview.appendChild(link);
                preview.appendChild(note);
            }
        });

        const dismissBtn = document.createElement('button');
        dismissBtn.type = 'button';
        dismissBtn.className = 'sp-late-btn';
        dismissBtn.setAttribute('data-sp-late-action', 'dismiss');
        dismissBtn.textContent = '不再提示';
        dismissBtn.addEventListener('click', () => {
            writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: true });
            close();
        });

        actions.appendChild(guideBtn);
        actions.appendChild(dismissBtn);

        el.appendChild(head);
        el.appendChild(desc);
        el.appendChild(preview);
        el.appendChild(actions);

        document.body.appendChild(el);
        hintEl = el;
    }

    function applyDecision(isLate) {
        const state = readLateHintState();
        if (!isLate) {
            if (state.streak !== 0) {
                writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: 0, dismissed: state.dismissed });
            }
            close();
            return;
        }
        if (state.dismissed) return;
        const nextStreak = state.streak + 1;
        writeStoreValue(LATE_HINT_STORAGE_KEY, { streak: nextStreak, dismissed: false });
        if (nextStreak >= LATE_HINT_THRESHOLD) {
            show();
        }
    }

    return {
        id: 'late-boot-hint',
        routes: '*',
        mount(ctx) {
            if (!ctx || !ctx.isInitial || !ctx.bootSnap) return;
            if (!store.isDarkEffective()) return;
            const navType = getNavigationType();
            if (navType !== 'navigate' && navType !== 'reload') return;

            const siteSheets = typeof ctx.bootSnap.siteSheets === 'number' ? ctx.bootSnap.siteSheets : (ctx.bootSnap.sheets || 0);
            const domLate = Boolean(ctx.bootSnap.hasBody || siteSheets > 0);
            if (!domLate) {
                applyDecision(false);
                return;
            }
            if (ctx.bootSnap.hidden || document.visibilityState === 'hidden') return;

            const fp = getFirstPaintTime();
            if (fp !== null && typeof ctx.bootSnap.bootAt === 'number') {
                applyDecision(ctx.bootSnap.bootAt >= fp);
                return;
            }
            if (supportsPaintTiming() && typeof ctx.bootSnap.bootAt === 'number') {
                let settled = false;
                const finalize = () => {
                    if (settled) return;
                    settled = true;
                    cancelDeferred();
                    if (!store.isDarkEffective()) return;
                    if (ctx.bootSnap.hidden || document.visibilityState === 'hidden') return;
                    const lateFp = getFirstPaintTime();
                    applyDecision(lateFp !== null ? ctx.bootSnap.bootAt >= lateFp : false);
                };
                deferLoadHandler = finalize;
                if (typeof window.addEventListener === 'function') {
                    window.addEventListener('load', deferLoadHandler, { once: true });
                }
                deferTimer = setTimeout(finalize, document.readyState === 'complete' ? 60 : 200);
                return;
            }
            applyDecision(true);
        },
        update() {
            if (!store.isDarkEffective()) close();
        },
        unmount: close
    };
}
