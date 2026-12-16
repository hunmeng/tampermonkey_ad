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

function formatPollPercent(votes, total) {
    if (!(total > 0) || !(votes > 0)) return '0%';
    const pct = (votes / total) * 100;
    const rounded = Math.round(pct * 10) / 10;
    return (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)) + '%';
}

function enhancePollForms(rootNode) {
    const scope = rootNode || document.body;
    if (!scope || !scope.querySelectorAll) return;
    const boxes = scope.querySelectorAll('.tt2');
    for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        if (!box || (box.getAttribute && box.getAttribute('data-sp-poll') === '1')) continue;
        const form = box.closest ? box.closest('form') : null;
        const act = form ? (form.getAttribute('action') || '') : '';
        const isVoteForm = Boolean(form && (/(?:^|[?&-])action[-=]vote\b/i.test(act) || (form.getAttribute('name') || '').toLowerCase() === 'vote'));
        const hasVoteBar = Boolean(box.querySelector && box.querySelector('img[src*="tab-two.gif"]'));
        const hasVoteInput = Boolean(box.querySelector && box.querySelector('input[name^="voteid"]'));
        if (!isVoteForm && !hasVoteBar && !hasVoteInput) continue;

        box.setAttribute('data-sp-poll', '1');
        if (form) form.setAttribute('data-sp-poll-form', '1');

        const rows = box.querySelectorAll ? box.querySelectorAll('tr') : [];
        const optionRows = [];
        let sumVotes = 0;
        let maxVotes = 0;

        for (let r = 0; r < rows.length; r++) {
            const tr = rows[r];
            const th = tr.querySelector ? tr.querySelector('th') : null;
            const td = tr.querySelector ? tr.querySelector('td') : null;
            if (th && th.classList && th.classList.contains('h')) {
                tr.setAttribute('data-sp-poll-head', '1');
                continue;
            }
            if ((th && th.classList && th.classList.contains('tr4')) || (td && td.classList && td.classList.contains('tr4'))) {
                tr.setAttribute('data-sp-poll-foot', '1');
                if (td) {
                    const div = td.querySelector ? td.querySelector('div') : null;
                    const holder = div || td;
                    const kids = Array.from(holder.childNodes || []);
                    for (let k = 0; k < kids.length; k++) {
                        if (kids[k].nodeType === 3 && /^[\s\u00a0]+$/.test(kids[k].nodeValue || '')) {
                            kids[k].remove();
                        }
                    }
                }
                continue;
            }
            const hasOptionInput = Boolean(tr.querySelector && tr.querySelector('input[name^="voteid"]'));
            const barImg = td && td.querySelector ? td.querySelector('img[src*="tab-two.gif"]') : null;
            if (!hasOptionInput && !barImg) continue;

            let votes = null;
            if (td) {
                const vm = (td.textContent || '').match(/(\d+)\s*票/);
                if (vm) {
                    votes = parseInt(vm[1], 10) || 0;
                    sumVotes += votes;
                    if (votes > maxVotes) maxVotes = votes;
                }
            }
            optionRows.push({ tr, th, td, barImg, votes });
        }

        for (let r = 0; r < optionRows.length; r++) {
            const { tr, th, td, barImg, votes } = optionRows[r];
            tr.setAttribute('data-sp-poll-row', '1');
            const isTop = maxVotes > 0 && votes === maxVotes;
            if (isTop) tr.setAttribute('data-sp-poll-top', '1');

            // 1. 左侧选项：用 <label class="sp-poll-opt"> 包裹，点击整项文字即可勾选单选/多选框
            const optCell = th || td;
            if (optCell && !(optCell.querySelector && optCell.querySelector('.sp-poll-opt'))) {
                const inputEl = optCell.querySelector ? optCell.querySelector('input[type="radio"], input[type="checkbox"]') : null;
                if (inputEl) {
                    const label = document.createElement('label');
                    label.className = 'sp-poll-opt';
                    const textSpan = document.createElement('span');
                    textSpan.className = 'sp-poll-opt-text';
                    const children = Array.from(optCell.childNodes || []);
                    label.appendChild(inputEl);
                    for (let c = 0; c < children.length; c++) {
                        if (children[c] !== inputEl) textSpan.appendChild(children[c]);
                    }
                    label.appendChild(textSpan);
                    optCell.appendChild(label);
                } else if (th) {
                    const wrap = document.createElement('span');
                    wrap.className = 'sp-poll-opt sp-poll-opt-readonly';
                    const textSpan = document.createElement('span');
                    textSpan.className = 'sp-poll-opt-text';
                    const children = Array.from(th.childNodes || []);
                    for (let c = 0; c < children.length; c++) textSpan.appendChild(children[c]);
                    wrap.appendChild(textSpan);
                    th.appendChild(wrap);
                }
            }

            // 2. 右侧票数条：替换老旧 tab-two.gif 为现代圆角进度条 + 百分比 + 票数（保留 viewvoter 会员列表等尾部节点）
            if (td && barImg && votes !== null && !(td.querySelector && td.querySelector('.sp-poll-meter'))) {
                const voteTextRe = /^[\u00a0\s]*\d+[\u00a0\s]*票(?:[\u00a0\s]*\([\d.]+%\))?[\u00a0\s]*$/;
                const dropNode = (n) => {
                    if (!n) return;
                    if (typeof n.remove === 'function') n.remove();
                    else if (n.parentNode && typeof n.parentNode.removeChild === 'function') n.parentNode.removeChild(n);
                };
                const nextNode = barImg.nextSibling;
                if (nextNode && nextNode.nodeType === 3 && voteTextRe.test(nextNode.nodeValue || '')) {
                    dropNode(nextNode);
                } else {
                    const kids = Array.from(td.childNodes || []);
                    for (let k = 0; k < kids.length; k++) {
                        if (kids[k].nodeType === 3 && voteTextRe.test(kids[k].nodeValue || '')) {
                            dropNode(kids[k]);
                            break;
                        }
                    }
                }
                const pctNum = sumVotes > 0 ? Math.min(100, Math.max(0, (votes / sumVotes) * 100)) : 0;
                const meter = document.createElement('div');
                meter.className = 'sp-poll-meter';
                const track = document.createElement('div');
                track.className = 'sp-poll-track';
                const fill = document.createElement('div');
                fill.className = 'sp-poll-fill';
                if (votes > 0) fill.setAttribute('data-sp-nonzero', '1');
                fill.style.width = `${pctNum.toFixed(1)}%`;
                track.appendChild(fill);

                const stat = document.createElement('span');
                stat.className = 'sp-poll-stat';
                const votesEl = document.createElement('strong');
                votesEl.className = 'sp-poll-votes';
                votesEl.textContent = `${votes} 票`;
                const pctEl = document.createElement('span');
                pctEl.className = 'sp-poll-pct';
                pctEl.textContent = formatPollPercent(votes, sumVotes);
                stat.appendChild(votesEl);
                stat.appendChild(pctEl);

                meter.appendChild(track);
                meter.appendChild(stat);
                if (barImg.parentNode) {
                    barImg.parentNode.insertBefore(meter, barImg);
                    barImg.remove();
                } else {
                    td.insertBefore(meter, td.firstChild);
                }
            }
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
            enhancePollForms(ctx.body);
        }
    };
}
