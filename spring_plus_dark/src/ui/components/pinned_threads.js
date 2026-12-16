function createPinnedThreadsComponent(options) {
    const store = options.store;
    const onCollapseChange = options.onCollapseChange;
    let pinToggleRow = null;
    let pinnedCount = 0;

    function syncUI() {
        const fid = store.getRoute().fid;
        if (!fid || !pinToggleRow) return;
        const st = store.getBoardCollapseState(fid);
        const titleEl = pinToggleRow.querySelector('.sp-pin-bar-title-text');
        const badgeEl = pinToggleRow.querySelector('.sp-pin-bar-badge');
        const actionEl = pinToggleRow.querySelector('.sp-pin-bar-action');
        if (titleEl) titleEl.textContent = '📌 置顶与版块公告帖';
        if (badgeEl) badgeEl.textContent = st.pin ? `已收起 ${pinnedCount} 条` : `共 ${pinnedCount} 条`;
        if (actionEl) actionEl.textContent = st.pin ? '展开 ▼' : '收起 ▲';
        pinToggleRow.setAttribute('aria-expanded', st.pin ? 'false' : 'true');
    }

    function toggle(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        const fid = store.getRoute().fid;
        if (!fid) return;
        store.setBoardCollapseField('pin', !store.getBoardCollapseState(fid).pin);
        if (typeof onCollapseChange === 'function') onCollapseChange();
        syncUI();
    }

    function mount(ctx) {
        const d = (ctx && ctx.document) || document;
        pinToggleRow = null;
        pinnedCount = 0;
        if (!store.getRoute().fid || !d.body) return;
        const table = d.getElementById('ajaxtable');
        if (!table) return;
        // 若凛+已挂载论坛公告折叠控件，则让出置顶区折叠以免双重隐藏冲突
        if (table.querySelector && table.querySelector('.rinsp-announcement-toggler, .rinsp-top-announcement-row')) return;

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
        if (pinToggleRow) pinToggleRow.addEventListener('click', toggle);
        syncUI();
    }

    function yieldToRinspIfPresent() {
        const table = document.getElementById && document.getElementById('ajaxtable');
        if (!table || !(table.querySelector && table.querySelector('.rinsp-announcement-toggler, .rinsp-top-announcement-row'))) return;
        if (pinToggleRow && pinToggleRow.parentNode) pinToggleRow.remove();
        pinToggleRow = null;
        pinnedCount = 0;
        const marked = table.querySelectorAll ? table.querySelectorAll('[data-sp-pinned="1"], [data-sp-normal-sep="1"]') : [];
        for (let i = 0; i < marked.length; i++) {
            marked[i].removeAttribute('data-sp-pinned');
            marked[i].removeAttribute('data-sp-normal-sep');
        }
    }

    return {
        id: 'pinned-threads',
        routes: ['thread'],
        mount,
        update: () => syncUI(),
        unmount() {
            pinToggleRow = null;
            pinnedCount = 0;
        },
        recheck: yieldToRinspIfPresent,
        syncUI
    };
}
