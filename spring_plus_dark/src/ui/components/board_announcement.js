function createBoardAnnouncementComponent(options) {
    const store = options.store;
    const onCollapseChange = options.onCollapseChange;
    let annToggleBtn = null;

    function syncUI(docRef) {
        const d = docRef || document;
        const fid = store.getRoute().fid;
        if (!fid) return;
        const st = store.getBoardCollapseState(fid);
        const cateThread = d.getElementById('cate_thread');
        if (cateThread && !st.ann && cateThread.style && cateThread.style.display === 'none') {
            cateThread.style.display = '';
        }
        if (annToggleBtn) {
            annToggleBtn.textContent = st.ann ? '展开公告 ▼' : '收起公告 ▲';
            annToggleBtn.setAttribute('aria-expanded', st.ann ? 'false' : 'true');
        }
    }

    function toggle(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        const fid = store.getRoute().fid;
        if (!fid) return;
        store.setBoardCollapseField('ann', !store.getBoardCollapseState(fid).ann);
        if (typeof onCollapseChange === 'function') onCollapseChange();
        syncUI(document);
    }

    function mount(ctx) {
        const d = (ctx && ctx.document) || document;
        annToggleBtn = null;
        if (!store.getRoute().fid || !d.body) return;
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
        annToggleBtn.addEventListener('click', toggle);
        if (!headerBar.getAttribute('data-sp-ann-bar-bound')) {
            headerBar.setAttribute('data-sp-ann-bar-bound', '1');
            headerBar.addEventListener('click', (e) => {
                if (e && e.target && e.target.closest) {
                    if (e.target.closest('.sp-ann-toggle-btn')) return;
                    if (e.target.closest('li.normal a')) return;
                }
                toggle(e);
            });
        }
        syncUI(d);
    }

    return {
        id: 'board-announcement',
        routes: ['thread'],
        mount,
        update: (ctx) => syncUI(ctx && ctx.document),
        unmount() {
            annToggleBtn = null;
        },
        syncUI
    };
}
