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

function createModeratorColumnsComponent(options) {
    const store = options.store;
    return {
        id: 'moderator-columns',
        routes: '*',
        transform(ctx) {
            if (store.isDarkEffective()) optimizeModeratorColumns(true, ctx.body);
        },
        update() {
            optimizeModeratorColumns(store.isDarkEffective(), document.body);
        }
    };
}
