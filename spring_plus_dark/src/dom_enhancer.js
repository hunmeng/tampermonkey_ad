function syncBoardAnnouncementUI(docRef) {
    const d = docRef || document;
    if (!currentFid) return;
    const st = getBoardCollapseState();
    const cateThread = d.getElementById('cate_thread');
    if (cateThread && !st.ann && cateThread.style && cateThread.style.display === 'none') {
        cateThread.style.display = '';
    }
    if (annToggleBtn) {
        annToggleBtn.textContent = st.ann ? '展开公告 ▼' : '收起公告 ▲';
        annToggleBtn.setAttribute('aria-expanded', st.ann ? 'false' : 'true');
    }
}

function toggleBoardAnnouncement(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    setBoardCollapseField('ann', !getBoardCollapseState().ann);
    applyCollapseRootState();
    syncBoardAnnouncementUI(document);
}

function initBoardAnnouncementCollapse(docRef) {
    const d = docRef || document;
    annToggleBtn = null;
    if (!currentFid || !d.body) return;
    const cateThread = d.getElementById('cate_thread') || d.querySelector('.gonggao #tab_1');
    const headerBar = d.querySelector('ul.gongul') || d.querySelector('.gonggao');
    if (!cateThread || !headerBar) return;

    const nativeImg = d.getElementById('img_thread');
    if (nativeImg) {
        const anchor = nativeImg.closest ? nativeImg.closest('a') : nativeImg.parentNode;
        (anchor && anchor.tagName === 'A' ? anchor : nativeImg).classList.add('sp-ann-toggle-hidden');
    }

    // 清理站点仅含空格的占位 li（如 <li id="tab_t2"> </li>），让 ul.gongul li:empty 干净隐藏
    if (headerBar.tagName === 'UL' && headerBar.children) {
        const items = headerBar.children;
        for (let i = 0; i < items.length; i++) {
            const li = items[i];
            if (
                li.tagName === 'LI' &&
                (!li.children || li.children.length === 0) &&
                !(li.textContent || '').trim() &&
                !(li.classList && li.classList.contains('sp-ann-toggle-wrap'))
            ) {
                li.textContent = '';
            }
        }
    }

    const existing = headerBar.querySelector('.sp-ann-toggle-btn');
    if (existing) {
        annToggleBtn = existing;
    } else {
        annToggleBtn = d.createElement('button');
        annToggleBtn.type = 'button';
        annToggleBtn.className = 'sp-ann-toggle-btn';
        if (headerBar.tagName === 'UL') {
            const li = d.createElement('li');
            li.className = 'sp-ann-toggle-wrap';
            li.appendChild(annToggleBtn);
            headerBar.appendChild(li);
        } else {
            headerBar.appendChild(annToggleBtn);
        }
    }
    annToggleBtn.addEventListener('click', toggleBoardAnnouncement);
    if (!headerBar.getAttribute('data-sp-ann-bar-bound')) {
        headerBar.setAttribute('data-sp-ann-bar-bound', '1');
        headerBar.addEventListener('click', (e) => {
            if (e && e.target && e.target.closest) {
                if (e.target.closest('.sp-ann-toggle-btn')) return;
                if (e.target.closest('li.normal a')) return;
            }
            toggleBoardAnnouncement(e);
        });
    }
    syncBoardAnnouncementUI(d);
}

function syncPinnedThreadsUI() {
    if (!currentFid || !pinToggleRow) return;
    const st = getBoardCollapseState();
    const titleEl = pinToggleRow.querySelector('.sp-pin-bar-title-text');
    const badgeEl = pinToggleRow.querySelector('.sp-pin-bar-badge');
    const actionEl = pinToggleRow.querySelector('.sp-pin-bar-action');
    if (titleEl) titleEl.textContent = '📌 置顶与版块公告帖';
    if (badgeEl) badgeEl.textContent = st.pin ? `已收起 ${pinnedCount} 条` : `共 ${pinnedCount} 条`;
    if (actionEl) actionEl.textContent = st.pin ? '展开 ▼' : '收起 ▲';
    pinToggleRow.setAttribute('aria-expanded', st.pin ? 'false' : 'true');
}

function togglePinnedThreads(e) {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    setBoardCollapseField('pin', !getBoardCollapseState().pin);
    applyCollapseRootState();
    syncPinnedThreadsUI();
}

function initPinnedThreadsCollapse(docRef) {
    const d = docRef || document;
    pinToggleRow = null;
    pinnedCount = 0;
    if (!currentFid || !d.body) return;
    const table = d.getElementById('ajaxtable');
    if (!table) return;

    const allRows = Array.from(table.querySelectorAll('tr'));
    if (!allRows.length) return;

    let headerRowIdx = -1, normalSepRow = null, normalSepIdx = -1, colCount = 6;
    for (let i = 0; i < allRows.length; i++) {
        const r = allRows[i];
        if (!r.classList || !r.classList.contains('tr2')) continue;
        const txt = (r.textContent || '').replace(/\s+/g, '');
        if (txt.includes('普通主题')) {
            normalSepRow = r;
            normalSepIdx = i;
            const firstCell = r.children && r.children[0];
            const cs = firstCell ? parseInt(firstCell.getAttribute('colspan'), 10) : 0;
            if (cs > 0) colCount = cs;
            break;
        } else if (headerRowIdx === -1 && (txt.includes('文章') || txt.includes('主题') || txt.includes('作者'))) {
            headerRowIdx = i;
            let sum = 0;
            for (let c = 0; c < r.children.length; c++) {
                sum += parseInt(r.children[c].getAttribute('colspan'), 10) || 1;
            }
            if (sum > 0) colCount = sum;
        }
    }

    const pinnedRows = [];
    const start = headerRowIdx > -1 ? headerRowIdx + 1 : 0;
    if (normalSepIdx > -1) {
        for (let i = start; i < normalSepIdx; i++) {
            if (allRows[i].classList && allRows[i].classList.contains('tr3')) pinnedRows.push(allRows[i]);
        }
    } else {
        // 无「普通主题」分隔行时（如第 2 页起），严格只匹配真实置顶/公告图标行，绝不误判普通帖子
        for (let i = start; i < allRows.length; i++) {
            const r = allRows[i];
            if (!r.classList || !r.classList.contains('tr3')) continue;
            if (r.querySelector && r.querySelector('img[src*="headtopic"], img[src*="/anc.gif"]')) {
                pinnedRows.push(r);
            } else {
                break;
            }
        }
    }

    if (!pinnedRows.length) return;
    pinnedCount = pinnedRows.length;
    for (let i = 0; i < pinnedRows.length; i++) pinnedRows[i].setAttribute('data-sp-pinned', '1');
    if (normalSepRow) normalSepRow.setAttribute('data-sp-normal-sep', '1');

    const existingBar = table.querySelector('tr.sp-pin-toggle-row');
    if (existingBar) {
        pinToggleRow = existingBar;
    } else {
        const tr = d.createElement('tr');
        tr.className = 'sp-pin-toggle-row';
        const td = d.createElement('td');
        td.setAttribute('colspan', String(colCount));
        td.innerHTML = '<div class="sp-pin-bar-inner"><span class="sp-pin-bar-title"><span class="sp-pin-bar-title-text"></span><span class="sp-pin-bar-badge"></span></span><span class="sp-pin-bar-action"></span></div>';
        tr.appendChild(td);
        if (pinnedRows[0].parentNode) {
            pinnedRows[0].parentNode.insertBefore(tr, pinnedRows[0]);
            pinToggleRow = tr;
        }
    }
    if (pinToggleRow) pinToggleRow.addEventListener('click', togglePinnedThreads);
    syncPinnedThreadsUI();
}

function optimizeModeratorColumns(enable, rootNode) {
    const root = rootNode || document.body;
    if (!root) return;
    const tables = root.querySelectorAll('#content table, .t table');
    for (let i = 0; i < tables.length; i++) {
        const table = tables[i];
        if (!enable) {
            if (table.getAttribute('data-sp-empty-mod') === '1') {
                table.removeAttribute('data-sp-empty-mod');
                const headers = table.querySelectorAll('[data-sp-orig-colspan]');
                for (let h = 0; h < headers.length; h++) {
                    headers[h].setAttribute('colspan', headers[h].getAttribute('data-sp-orig-colspan'));
                    headers[h].removeAttribute('data-sp-orig-colspan');
                }
            }
            continue;
        }
        const tr2 = table.querySelector('tr.tr2');
        if (!tr2 || !tr2.children || tr2.children.length < 3) continue;
        const headCells = tr2.children;
        if ((headCells[headCells.length - 1].textContent || '').replace(/\s+/g, '') !== '版主') continue;
        const rows = table.querySelectorAll('tr.tr3');
        if (!rows.length) continue;

        let allEmpty = true;
        for (let r = 0; r < rows.length; r++) {
            const cells = rows[r].children;
            if (cells && cells.length && (cells[cells.length - 1].textContent || '').replace(/[\s\u00a0]+/g, '').length > 0) {
                allEmpty = false;
                break;
            }
        }
        if (allEmpty) {
            let totalCols = 0;
            for (let c = 0; c < headCells.length; c++) totalCols += parseInt(headCells[c].getAttribute('colspan'), 10) || 1;
            table.setAttribute('data-sp-empty-mod', '1');
            const spanCells = table.querySelectorAll('[colspan]');
            for (let h = 0; h < spanCells.length; h++) {
                const cell = spanCells[h];
                const curSpan = parseInt(cell.getAttribute('colspan'), 10);
                if (curSpan === totalCols && curSpan >= 3 && !cell.getAttribute('data-sp-orig-colspan')) {
                    cell.setAttribute('data-sp-orig-colspan', String(curSpan));
                    cell.setAttribute('colspan', String(curSpan - 1));
                }
            }
        }
    }
}

// ==================== 极速内联文字与背景修正（零 getComputedStyle） ====================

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

function scanInlineNodesIn(root) {
    if (!isDarkEffective() || !root || !root.querySelectorAll) return;
    const list = root.querySelectorAll(INLINE_SELECTOR);
    for (let i = 0; i < list.length; i++) adaptInlineElement(list[i]);
}

function syncSingleIframe(iframe) {
    const dark = isDarkEffective();
    try {
        const doc = iframe.contentDocument;
        if (!doc || !doc.documentElement) return;
        let st = doc.getElementById(IFRAME_STYLE_ID);
        if (dark) {
            if (!st) {
                st = doc.createElement('style');
                st.id = IFRAME_STYLE_ID;
                (doc.head || doc.documentElement).appendChild(st);
            }
            st.textContent = buildIframeCss(config.preset);
        } else if (st) {
            st.remove();
        }
    } catch (_) { /* cross-origin */ }
}

function enhanceFriendLinks(rootNode) {
    const scope = rootNode || document.body;
    if (!scope || !scope.querySelector) return;
    const cateInfo = scope.querySelector('#cate_info');
    if (!cateInfo) return;
    const cells = cateInfo.querySelectorAll('th');
    for (let i = 0; i < cells.length; i++) {
        const th = cells[i];
        const links = th.querySelectorAll('a[href]');
        if (links.length < 3) continue;
        th.setAttribute('data-sp-friend-links', '1');
        for (let j = 0; j < links.length; j++) {
            const a = links[j];
            const txt = (a.textContent || '').trim();
            if (txt.startsWith('[') && txt.endsWith(']') && txt.length > 2) {
                a.textContent = txt.slice(1, -1).trim();
            }
        }
    }
}

function enhanceSearchPage(rootNode) {
    if (pagePathType !== 'search') return;
    const scope = rootNode || document.body;
    if (!scope || !scope.querySelectorAll) return;
    const forms = scope.querySelectorAll('form');
    for (let i = 0; i < forms.length; i++) {
        const f = forms[i];
        const act = (f.getAttribute('action') || '').toLowerCase();
        if (act && !act.includes('search.php')) continue;
        f.setAttribute('data-sp-search-form', '1');
        const outerCard = f.closest ? f.closest('.t') : null;
        if (outerCard) {
            outerCard.setAttribute('data-sp-search-card', '1');
        } else {
            const innerCards = f.querySelectorAll('.t');
            for (let j = 0; j < innerCards.length; j++) innerCards[j].setAttribute('data-sp-search-card', '1');
        }
    }
}

function enhancePostEditorPage(rootNode) {
    const scope = rootNode || document.body;
    if (!scope || !scope.querySelector) return;
    if (!scope.querySelector('#editor-main')) return;
    const boldBtn = scope.querySelector('#editor-button #wy_bold');
    if (boldBtn && boldBtn.parentNode && !scope.querySelector('#editor-button .sp-ed-break')) {
        const brk = document.createElement('i');
        brk.className = 'sp-ed-break';
        brk.setAttribute('aria-hidden', 'true');
        boldBtn.parentNode.insertBefore(brk, boldBtn);
    }
    const titleInput = scope.querySelector('input[name="atc_title"]');
    if (!titleInput) return;
    if (!titleInput.getAttribute('placeholder')) {
        titleInput.setAttribute('placeholder', '请输入帖子标题...');
    }
    const wrap = titleInput.parentNode;
    if (wrap && wrap.nodeType === 1 && (wrap.tagName === 'DIV' || wrap.tagName === 'SPAN')) {
        wrap.setAttribute('data-sp-title-wrap', '1');
        const row = wrap.parentNode;
        if (row && row.nodeType === 1 && row.tagName === 'DIV' && row.id !== 'main' && row.id !== 'wrapA') {
            row.setAttribute('data-sp-title-row', '1');
        }
    }
}

function adaptSameOriginIframes() {
    const iframes = document.querySelectorAll('iframe');
    for (let i = 0; i < iframes.length; i++) {
        const iframe = iframes[i];
        if (!boundIframes.has(iframe)) {
            boundIframes.add(iframe);
            iframe.addEventListener('load', () => syncSingleIframe(iframe));
        }
        syncSingleIframe(iframe);
    }
}

// ==================== 失效图片与破损头像优化处理 ====================

const CSS_ICON_PROTECT_RE = /images\/(colorimagination|wind|post\/c_editor)\//i;
const AVATAR_SRC_RE = /attachment\/upload\/|\/images\/face\//i;
const brokenImageHandlerBound = { value: false };
const wysiwygIframeHookBound = { value: false };

function buildRetryUrl(origSrc) {
    try {
        const u = new URL(origSrc, window.location.href);
        u.searchParams.set('_sp_retry', String(Date.now()));
        return u.href;
    } catch (_) {
        const sep = origSrc.includes('?') ? '&' : '?';
        return origSrc + sep + '_sp_retry=' + Date.now();
    }
}

function getShortHost(urlStr) {
    try {
        return new URL(urlStr, window.location.href).hostname || '';
    } catch (_) {
        return '';
    }
}

function handleBrokenImage(img) {
    if (!img || img.nodeType !== 1 || img.tagName !== 'IMG') return;
    if (img.getAttribute('data-sp-img-fallback')) return;
    const rawSrc = img.getAttribute('src') || img.src || '';
    if (!rawSrc || /^data:|^blob:/i.test(rawSrc)) return;

    // 保留已由首帧 CSS SVG 替换的论坛 UI 图标，避免底层 gif 404 时误隐藏
    if (config.replaceIcons && CSS_ICON_PROTECT_RE.test(rawSrc) && !/\/(face|smile)\//i.test(rawSrc)) {
        return;
    }

    const isAvatar =
        (img.classList && img.classList.contains('pic')) ||
        Boolean(img.closest && img.closest('.user-pic, .avatar, #infobox, #u-portrait')) ||
        AVATAR_SRC_RE.test(rawSrc);

    if (isAvatar) {
        img.setAttribute('data-sp-broken-src', rawSrc);
        img.setAttribute('data-sp-img-fallback', 'avatar');
        img.setAttribute('alt', '');
        img.setAttribute('title', '头像加载失败');
        img.removeAttribute('width');
        img.removeAttribute('height');
        img.src = ICON_SVGS.avatar_fallback;
        return;
    }

    const isContentImg =
        Boolean(img.closest && img.closest('.tpc_content, .f14, #cate_thread, .gonggao, blockquote, .blockquote, [id^="att_"]')) ||
        img.hasAttribute('data-original-src');

    if (isContentImg && img.parentNode) {
        const origSrc = img.getAttribute('data-original-src') || rawSrc;
        img.setAttribute('data-sp-broken-src', origSrc);
        img.setAttribute('data-sp-img-fallback', 'card');

        const card = document.createElement('span');
        card.className = 'sp-img-fallback-card';

        const icon = document.createElement('img');
        icon.className = 'sp-img-fallback-icon';
        icon.src = ICON_SVGS.img_broken;
        icon.setAttribute('alt', '');
        icon.setAttribute('data-sp-img-fallback', 'ui');
        card.appendChild(icon);

        const label = document.createElement('span');
        label.textContent = '图片加载失败';
        card.appendChild(label);

        const host = getShortHost(origSrc);
        if (host) {
            const hostEl = document.createElement('span');
            hostEl.className = 'sp-img-fallback-host';
            hostEl.textContent = host;
            hostEl.title = origSrc;
            card.appendChild(hostEl);
        }

        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'sp-img-retry-btn';
        retryBtn.textContent = '重试加载';
        retryBtn.addEventListener('click', (ev) => {
            if (ev) { ev.preventDefault(); ev.stopPropagation(); }
            retryBtn.disabled = true;
            retryBtn.textContent = '加载中...';
            img.referrerPolicy = 'no-referrer';
            const onLoad = () => {
                img.removeEventListener('error', onErr);
                if (img.naturalWidth > 0) {
                    img.removeAttribute('data-sp-img-fallback');
                    if (card.parentNode) card.remove();
                } else {
                    onErr();
                }
            };
            const onErr = () => {
                img.removeEventListener('load', onLoad);
                retryBtn.disabled = false;
                retryBtn.textContent = '重试仍失败';
            };
            img.addEventListener('load', onLoad, { once: true });
            img.addEventListener('error', onErr, { once: true });
            img.src = buildRetryUrl(origSrc);
        });
        card.appendChild(retryBtn);

        if (/^https?:\/\/|^\/\//i.test(origSrc)) {
            const openLink = document.createElement('a');
            openLink.className = 'sp-img-open-link';
            openLink.href = origSrc;
            openLink.target = '_blank';
            openLink.rel = 'noreferrer noopener';
            openLink.textContent = '打开原图 ↗';
            card.appendChild(openLink);
        }

        if (img.nextSibling) img.parentNode.insertBefore(card, img.nextSibling);
        else img.parentNode.appendChild(card);
        return;
    }

    // 其余失效装饰/友链/横幅图静默隐藏，避免出现竖排残缺 alt 文字
    img.setAttribute('data-sp-broken-src', rawSrc);
    img.setAttribute('data-sp-img-fallback', 'hidden');
}

function repairBrokenImagesIn(root) {
    const scope = root || document.body;
    if (!scope || !scope.querySelectorAll) return;
    const imgs = scope.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i];
        if (img.complete && img.naturalWidth === 0) {
            handleBrokenImage(img);
        }
    }
}

function bindBrokenImageHandler() {
    if (brokenImageHandlerBound.value) return;
    brokenImageHandlerBound.value = true;
    document.addEventListener('error', (e) => {
        if (e && e.target && e.target.tagName === 'IMG') {
            handleBrokenImage(e.target);
        }
    }, true);
    if (!wysiwygIframeHookBound.value) {
        wysiwygIframeHookBound.value = true;
        document.addEventListener('click', (e) => {
            if (e && e.target && e.target.id === 'wy_htmlmode') {
                setTimeout(adaptSameOriginIframes, 80);
            }
        }, false);
    }
}
