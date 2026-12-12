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

function enhanceSearchPage(rootNode, route) {
    if (!route || route.name !== 'search') return;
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

function createPageEnhancersComponent() {
    return {
        id: 'page-enhancers',
        routes: '*',
        transform(ctx) {
            enhanceSearchPage(ctx.body, ctx.route);
            enhancePostEditorPage(ctx.body);
            enhanceFriendLinks(ctx.body);
        }
    };
}
