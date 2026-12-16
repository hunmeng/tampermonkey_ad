#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const builtScriptPath = path.resolve(__dirname, '..', '..', 'spring_plus_dark.js');
const source = fs.readFileSync(builtScriptPath, 'utf8');

// ============================================================
// Suite 1: Static Performance & Modular Build Audit
// ============================================================
function runStaticAudit() {
    assert.ok(source.includes('// @match        *://*.spring-plus.net/*'), 'matches spring-plus.net');
    assert.ok(source.includes('// @match        *://*.south-plus.net/*'), 'matches south-plus.net');
    assert.ok(source.includes('// @early-start'), 'declares @early-start for ScriptCat v1.1.0+');
    assert.ok(source.includes('// @sandbox      DOM'), 'declares @sandbox DOM for faster isolated-world document-start injection');
    assert.ok(source.includes('// [module] core/router.js'), 'built bundle contains core/router.js');
    assert.ok(source.includes('// [module] core/compat.js'), 'built bundle contains core/compat.js');
    assert.ok(source.includes('// [module] turbo/engine.js'), 'built bundle contains turbo/engine.js');
    assert.ok(source.includes('// [module] ui/manager.js'), 'built bundle contains ui/manager.js');
    assert.ok(source.includes('// [module] ui/themes/dark/styles/rinsp_compat.js'), 'built bundle contains rinsp_compat.js styles');
    assert.ok(source.includes('// [module] ui/themes/dark/theme.js'), 'built bundle contains ui/themes/dark/theme.js');
    assert.ok(source.includes('// [module] ui/components/turbo_notice.js'), 'built bundle contains turbo_notice.js');
    assert.ok(source.includes('// [module] ui/components/word_count.js'), 'built bundle contains word_count.js');
    assert.ok(source.includes('// [module] ui/components/rinsp_compat.js'), 'built bundle contains rinsp_compat.js component');
    assert.ok(source.includes('// [module] ui/components/late_boot_hint.js'), 'built bundle contains late_boot_hint.js');
    assert.ok(source.includes('// [module] ui/components/settings_modal.js'), 'built bundle contains settings_modal.js');
    assert.ok(source.includes('// [module] app/main.js'), 'built bundle contains app/main.js');

    const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    assert.ok(!codeOnly.includes('MutationObserver'), 'must have ZERO MutationObserver overhead during page load');
    assert.ok(!codeOnly.includes('getComputedStyle'), 'must have ZERO getComputedStyle calls');
    assert.ok(!codeOnly.includes('clip-path'), 'must have ZERO GPU clip-path layers');
    assert.ok(!codeOnly.includes('backdrop-filter'), 'must have ZERO backdrop-filter GPU readbacks');
    assert.ok(!codeOnly.includes(':has('), 'must have ZERO streaming :has() invalidators');
    assert.ok(source.includes('.input:not([data-sp-title-wrap="1"])'), 'components.js .input rule must not re-border post.php title wrapper');
    assert.ok(source.includes('input:where(:not([type="checkbox"])'), 'components.js input base rule uses :where() so :focus and title input win specificity');
    assert.ok(source.length < 430000, `built bundle should stay lean (<430KB), got ${source.length} chars`);
    console.log(`[PASS] Suite 1: Static performance & modular build audit (${(source.length / 1024).toFixed(1)} KB)`);
}

// ============================================================
// Suite 2: 3,000+ Node Benchmark, Empty Moderator Column & Light Mode Restore
// ============================================================
function runPerfAndModColumnTests() {
    class MockNode {
        constructor(nodeType, nodeValue = '') {
            this.nodeType = nodeType;
            this.nodeValue = nodeValue;
            this.parentNode = null;
            this.childNodes = [];
        }
        get isConnected() {
            let cur = this;
            while (cur) {
                if (cur === doc.documentElement) return true;
                cur = cur.parentNode;
            }
            return false;
        }
    }

    class MockStyle {
        constructor(init = {}) { this._props = {}; Object.assign(this, init); }
        setProperty(k, v) { this._props[k] = v; }
        getPropertyValue(k) { return this._props[k] || ''; }
        removeProperty(k) { delete this._props[k]; }
    }

    let styleAppendCount = 0;
    let getComputedStyleCalls = 0;

    class MockElement extends MockNode {
        constructor(tagName, opts = {}) {
            super(1);
            this.tagName = tagName.toUpperCase();
            this.id = opts.id || '';
            this.className = opts.className || '';
            this._attrs = Object.assign({}, opts.attrs || {});
            if (this.id) this._attrs.id = this.id;
            this.style = new MockStyle(opts.style || {});
            if (opts.style && (opts.style.color || opts.style.backgroundColor)) {
                this._attrs.style = [
                    opts.style.color ? `color:${opts.style.color}` : '',
                    opts.style.backgroundColor ? `background-color:${opts.style.backgroundColor}` : ''
                ].filter(Boolean).join(';');
            }
            this._listeners = {};
            this._text = opts.textContent || '';
            this.innerHTML = '';
        }
        get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
        get textContent() {
            if (this._text) return this._text;
            return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
        }
        set textContent(v) { this._text = String(v); }
        setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        removeAttribute(k) { delete this._attrs[k]; }
        appendChild(child) {
            if (child.id === 'sp-dark-mode-style') styleAppendCount++;
            if (child.parentNode) {
                const idx = child.parentNode.childNodes.indexOf(child);
                if (idx >= 0) child.parentNode.childNodes.splice(idx, 1);
            }
            child.parentNode = this;
            this.childNodes.push(child);
            return child;
        }
        remove() {
            if (this.parentNode) {
                const idx = this.parentNode.childNodes.indexOf(this);
                if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
                this.parentNode = null;
            }
        }
        addEventListener(type, fn) {
            if (!this._listeners[type]) this._listeners[type] = [];
            if (!this._listeners[type].includes(fn)) this._listeners[type].push(fn);
        }
        dispatchEvent(type, ev = {}) { (this._listeners[type] || []).forEach((fn) => fn(ev)); }
        matches(sel) {
            const parts = sel.split(',').map((x) => x.trim());
            for (const p of parts) {
                if (p.includes('style*="color"') || p.includes('style*="background"') || p === 'font[color]') {
                    const st = (this._attrs.style || '').toLowerCase();
                    if (st.includes('color') || st.includes('background')) return true;
                    if (this.tagName === 'FONT' && this.hasAttribute('color')) return true;
                    continue;
                }
                if (p === '#content table') { if (this.tagName === 'TABLE' && this.closest('#content')) return true; continue; }
                if (p === '.t table') { if (this.tagName === 'TABLE' && this.closest('.t')) return true; continue; }
                if (p === 'tr.tr2') { if (this.tagName === 'TR' && this.className.split(/\s+/).includes('tr2')) return true; continue; }
                if (p === 'tr.tr3') { if (this.tagName === 'TR' && this.className.split(/\s+/).includes('tr3')) return true; continue; }
                if (p === '[colspan]') { if (this.hasAttribute('colspan')) return true; continue; }
                if (p === '[data-sp-orig-colspan]') { if (this.hasAttribute('data-sp-orig-colspan')) return true; continue; }
                if (p.startsWith('.') && this.className.split(/\s+/).includes(p.slice(1))) return true;
                if (p.startsWith('#') && this.id === p.slice(1)) return true;
                if (p.toUpperCase() === this.tagName) return true;
            }
            return false;
        }
        closest(sel) {
            let cur = this;
            while (cur && cur.nodeType === 1) {
                if (cur.matches(sel)) return cur;
                cur = cur.parentNode;
            }
            return null;
        }
        querySelector(sel) { const all = this.querySelectorAll(sel); return all.length ? all[0] : null; }
        querySelectorAll(sel) {
            const res = [];
            const walk = (node) => {
                for (const c of node.childNodes) {
                    if (c.nodeType === 1) {
                        if (sel === '*' || c.matches(sel)) res.push(c);
                        walk(c);
                    }
                }
            };
            walk(this);
            return res;
        }
    }

    const gmStore = new Map();
    const docListeners = {};
    const doc = {
        readyState: 'loading',
        documentElement: new MockElement('html'),
        head: new MockElement('head'),
        body: new MockElement('body'),
        createElement(tag) { return new MockElement(tag); },
        getElementById(id) {
            const all = [this.documentElement, ...this.documentElement.querySelectorAll('*')];
            return all.find((el) => el.id === id) || null;
        },
        querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); },
        addEventListener(type, fn) { if (!docListeners[type]) docListeners[type] = []; docListeners[type].push(fn); }
    };
    doc.documentElement.appendChild(doc.head);
    doc.documentElement.appendChild(doc.body);

    function buildForumTable(mods) {
        const wrap = new MockElement('div', { className: 't' });
        const tbl = new MockElement('table');
        const tbody = new MockElement('tbody');
        const trH = new MockElement('tr');
        const thH = new MockElement('th', { className: 'h', attrs: { colspan: '5' }, textContent: '综合交流' });
        trH.appendChild(thH);
        const tr2 = new MockElement('tr', { className: 'tr2' });
        tr2.appendChild(new MockElement('td', { attrs: { colspan: '2' }, textContent: '版块' }));
        tr2.appendChild(new MockElement('td', { textContent: '主题/文章' }));
        tr2.appendChild(new MockElement('td', { textContent: '最后发表' }));
        tr2.appendChild(new MockElement('td', { textContent: '版主' }));
        tbody.appendChild(trH);
        tbody.appendChild(tr2);
        mods.forEach((m, idx) => {
            const tr3 = new MockElement('tr', { className: 'tr3' });
            tr3.appendChild(new MockElement('td', { className: 'icon' }));
            tr3.appendChild(new MockElement('th', { textContent: `Board ${idx}` }));
            tr3.appendChild(new MockElement('td', { className: 'f10 e', textContent: '969028 / 6229764' }));
            tr3.appendChild(new MockElement('th', { textContent: 'Re: test' }));
            tr3.appendChild(new MockElement('td', { textContent: m }));
            tbody.appendChild(tr3);
        });
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);
        return { wrap, tbl, thH };
    }

    const content = new MockElement('div', { id: 'content' });
    const emptyModCat = buildForumTable(['', '  \u00a0 ']);
    const populatedModCat = buildForumTable(['', 'admin_user']);
    content.appendChild(emptyModCat.wrap);
    content.appendChild(populatedModCat.wrap);
    doc.body.appendChild(content);

    const colorbox = new MockElement('div', { id: 'colorbox' });
    const swatch = new MockElement('div', { style: { backgroundColor: '#FFFF00' } });
    colorbox.appendChild(swatch);
    doc.body.appendChild(colorbox);

    for (let i = 0; i < 3000; i++) doc.body.appendChild(new MockElement('td', { className: 'f_one' }));

    const sandbox = {
        console, setTimeout, clearTimeout, document: doc,
        window: {
            localStorage: { getItem: () => null, setItem: () => {} },
            matchMedia: () => ({ matches: true, addEventListener: () => {} }),
            getComputedStyle: () => { getComputedStyleCalls++; return {}; },
            addEventListener: () => {}
        },
        GM_getValue: (k, def) => (gmStore.has(k) ? gmStore.get(k) : def),
        GM_setValue: (k, v) => gmStore.set(k, v),
        GM_addStyle: () => {},
        GM_registerMenuCommand: () => 1,
        GM_unregisterMenuCommand: () => {}
    };

    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: builtScriptPath });

    const t0 = performance.now();
    doc.readyState = 'interactive';
    (docListeners.DOMContentLoaded || []).forEach((fn) => fn());
    const elapsed = performance.now() - t0;

    assert.strictEqual(emptyModCat.tbl.getAttribute('data-sp-empty-mod'), '1', 'empty mod table collapsed');
    assert.strictEqual(emptyModCat.thH.getAttribute('colspan'), '4', 'colspan adjusted 5 -> 4');
    assert.strictEqual(populatedModCat.tbl.getAttribute('data-sp-empty-mod'), null, 'populated mod table preserved');
    assert.strictEqual(populatedModCat.thH.getAttribute('colspan'), '5', 'populated colspan stays 5');
    assert.strictEqual(swatch.getAttribute('data-sp-bg'), null, '#colorbox palette swatches MUST NOT be darkened');

    const fab = doc.getElementById('sp-dark-fab');
    fab.dispatchEvent('click');
    assert.strictEqual(emptyModCat.tbl.getAttribute('data-sp-empty-mod'), null, 'light mode restores empty mod column');
    assert.strictEqual(emptyModCat.thH.getAttribute('colspan'), '5', 'light mode restores colspan back to 5');

    assert.strictEqual(getComputedStyleCalls, 0, 'ZERO getComputedStyle calls');
    assert.strictEqual(styleAppendCount, 1, 'style appended ONCE');

    const css = doc.getElementById('sp-dark-mode-style').textContent;
    assert.ok(css.includes('pages ul li.pagesone'), 'modern pagination pagesone CSS present');
    assert.ok(css.includes('a[href*="goto-next"]') && css.includes('a[href*="goto=next"]{margin-right:10px!important}'), 'next-topic button adds right spacing before pagination');
    assert.ok(css.includes('table[data-sp-empty-mod="1"]'), 'empty moderator collapse CSS present');
    assert.ok(css.includes('table#ajaxtable tr.tr3 a.s8'), 'thread category tag pill CSS present');
    assert.ok(css.includes('#set-side-wrap'), 'profile.php/message.php frame-0 dark CSS present');
    assert.ok(css.includes('.quote+blockquote'), 'fused .quote + .blockquote paid/quote card CSS present');
    assert.ok(css.includes('ul.gongul li a.lin') && css.includes('width:auto!important') && css.includes('white-space:nowrap!important') && css.includes('border:0!important;border-radius:0!important'), 'announcement a.lin prevents narrow vertical wrapping and strips legacy tab border');
    assert.ok(css.includes('#cate_info .fl+div br{display:none!important}'), 'friend links banner hides flex-breaking <br>');
    assert.ok(css.includes('#cate_info .fl img') && css.includes('mix-blend-mode:lighten!important;border:0!important'), 'friend links banner moves border outside invert filter');
    assert.ok(css.includes('#showface') && css.includes('#ajax_guide') && css.includes('.menu .face div.lian'), 'dark popup CSS for smilie [更多] & history menus present');
    assert.ok(css.includes('html[data-sp-dark="1"][data-sp-path="index"] #main>.bdbA~.t tr.tr3>td.tal.y-style.e{height:126px!important;vertical-align:top!important;box-sizing:border-box!important}'), 'index 4-column dynamic widget reserves default dark height to prevent layout shift');
    assert.ok(css.includes('form[data-sp-search-form="1"]>div[style*="text-align"]{display:flex!important') && css.includes('gap:14px!important') && !css.includes('width:148px!important;min-width:128px!important;text-align:right!important'), 'search.php uses symmetric 2-column left-aligned layout & spaced submit/reset buttons');
    assert.ok(css.includes('#editor-button :is(#wy_bold,') && css.includes('c_editor/resize_0.gif') && css.includes('textarea#textarea.textareaie6'), 'post.php editor toolbar dark icon inversion & resize SVG rules present');
    assert.ok(css.includes('#htmlarea,') && css.includes('#htmlarea iframe,') && css.includes('color-scheme:dark!important') && !/#htmlarea iframe[^{]*\{[^}]*display\s*:\s*block/i.test(css), 'post.php WYSIWYG #htmlarea/iframe styled dark with 100% width and color-scheme:dark without breaking display:none toggle');
    assert.ok(css.includes('#editor-main,') && css.includes('form[name="FORM"] input[name="atc_title"]') && css.includes('[style*="background:#ffffff" i]'), 'frame-0 static dark CSS covers post.php containers, title input & inline white styles before DOMContentLoaded');
    assert.ok(css.includes('#editor-content{position:relative!important;display:block!important;width:100%!important;padding:34px 0 0!important') && css.includes('#editor-tab{position:absolute!important;top:4px!important;left:0!important') && css.includes('#editor-tool{position:absolute!important;top:4px!important;right:0!important') && css.includes('[data-sp-title-wrap="1"]') && css.includes('transform:scale(1.32)!important') && css.includes('box-sizing:content-box!important') && css.includes('i.sp-ed-break{flex-basis:100%!important') && css.includes('.editor-mwidth select,html[data-sp-dark="1"] #attach select{width:auto!important;min-width:108px!important'), 'post.php merges tab/tool onto single rail, centers toolbar rows, widens selects, and scales icons without clipping');
    assert.ok(css.includes('#breadcrumbs{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;width:100%!important;height:36px!important') && css.includes('#breadcrumbs>span.crumbs-item:first-child{margin-right:8px!important}') && css.includes('#breadcrumbs img[src*="home"]{display:block!important;margin:0!important') && css.includes('#breadcrumbs .abtn{display:inline-flex!important;align-items:center!important') && css.includes('#breadcrumbs>.fr~.fr'), '#breadcrumbs centers home icon (strips inline margin-top:6px), adds 8px gap, aligns multiple .fr controls on right, and uses 36px flex alignment');
    assert.ok(css.includes('#fav-fid{display:flex!important;align-items:center!important') && css.includes('div.h2{display:flex!important;align-items:center!important') && css.includes('.tiptop{display:flex!important;align-items:center!important') && css.includes('.tipad .readbot{order:1!important'), '#infobox hot-boards, read.php div.h2, .tiptop and .tipad/.readbot use flex vertical centering and pill spacing');
    assert.ok(css.includes('.tt2[data-sp-poll="1"]') && css.includes('.sp-poll-meter') && css.includes('.sp-poll-opt input:checked+.sp-poll-opt-text'), 'poll card CSS enhances .tt2 poll list with modern bars and checked highlight');
    assert.ok(css.includes('@view-transition{navigation:auto}') && css.includes('html[data-sp-dark="1"][data-sp-rinsp="1"]') && css.includes('--rinsp-active-toggler-bg-color:var(--sp-bg-elevated)') && css.includes('html[data-sp-dark="1"][data-sp-rinsp="1"][data-sp-page="fluid"][data-sp-width="wide"] .rinsp-notification-container{left:max(8px,calc(50vw - 675px))!important}') && !css.includes('html[data-sp-rinsp="1"][data-sp-page="fluid"]') && /@media only screen and \(max-width:1140px\)\{\s*html\[data-sp-rinsp="1"\] #sp-dark-fab\{bottom:98px!important\}/.test(css), 'Rin+ dark variable mapping, dark-only wide-screen sidebar offsets, viewport-gated FAB offset & @view-transition present');
    assert.ok(css.includes('.rinsp-quick-action-overlay{background:transparent!important;border:0!important;box-shadow:none!important') && css.includes('.rinsp-quick-action-overlay:focus{background:var(--sp-bg-surface)!important') && css.includes('.rinsp-quick-action-overlay:focus>label{filter:none!important') && css.includes('.rinsp-userframe-userinfo{background:linear-gradient(to bottom,transparent 0%,var(--sp-bg-alt) 85%)!important'), 'Rin+ quick-action overlay stays transparent until focused and userinfo strips light gradient');
    assert.ok(css.includes('#sp-turbo-notice{position:fixed!important;right:18px!important;bottom:70px!important') && !css.includes('#sp-turbo-notice{position:fixed!important;top:18px'), '#sp-turbo-notice is unified to bottom-right corner above FAB');
    assert.ok(css.includes('tr[data-sp-pinned="1"] .rinsp-announcement-toggler{display:none!important}') && css.includes(':not([data-sp-pin-collapsed="1"]) table#ajaxtable tr[data-sp-pinned="1"].rinsp-announcement-row-folded{display:table-row!important}') && css.includes('tr[data-sp-pinned="1"].rinsp-top-announcement-row.rinsp-announcement-folded h3{display:inline!important}'), 'pinned_threads CSS takes clean precedence over Rin+ duplicate announcement toggler and folded classes');
    assert.ok(css.includes('#wall ul.stream{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(215px,1fr))!important') && css.includes('img[src*="noimageavailble_icon"]{content:url(') && css.includes('#wall ul.stream>li .section-intro{order:3!important'), 'thread_new.php pic-wall responsive dark card grid & dark noimageavailble SVG placeholder present');

    console.log(`[PASS] Suite 2: 3,000+ node benchmark (${elapsed.toFixed(2)}ms) & empty mod column collapse`);
}

// ============================================================
// Suite 3: Announcement / Pinned Threads Collapse, Persistence & Page 2+
// ============================================================
function runCollapsePersistenceTests() {
    const gmStore = new Map();
    const localStore = new Map();

    function runSimulatedPage(urlStr, pageOpts = {}) {
        class MockNode {
            constructor(nodeType, nodeValue = '') {
                this.nodeType = nodeType;
                this.nodeValue = nodeValue;
                this.parentNode = null;
                this.childNodes = [];
            }
            get isConnected() {
                let cur = this;
                while (cur) {
                    if (cur === doc.documentElement) return true;
                    cur = cur.parentNode;
                }
                return false;
            }
        }
        class MockStyle {
            constructor(init = {}) { this._props = {}; Object.assign(this, init); }
            setProperty(k, v) { this._props[k] = v; }
            getPropertyValue(k) { return this._props[k] || ''; }
            removeProperty(k) { delete this._props[k]; }
        }
        class MockElement extends MockNode {
            constructor(tagName, opts = {}) {
                super(1);
                this.tagName = tagName.toUpperCase();
                this.id = opts.id || '';
                this.className = opts.className || '';
                this._attrs = Object.assign({}, opts.attrs || {});
                if (this.id) this._attrs.id = this.id;
                this.style = new MockStyle(opts.style || {});
                this._listeners = {};
                this._text = opts.textContent || '';
                this._innerHTML = '';
                this.classList = {
                    contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
                    add: (c) => { if (!this.classList.contains(c)) this.className = (this.className + ' ' + c).trim(); }
                };
            }
            get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
            get textContent() {
                if (this._text) return this._text;
                return this.childNodes.map((c) => (c.nodeType === 3 ? c.nodeValue : c.textContent)).join('');
            }
            set textContent(v) { this._text = String(v); }
            get innerHTML() { return this._innerHTML; }
            set innerHTML(v) {
                this._innerHTML = String(v);
                if (this._innerHTML.includes('sp-pin-bar-title-text')) {
                    this.childNodes = [];
                    const wrap = new MockElement('div', { className: 'sp-pin-bar-inner' });
                    const tWrap = new MockElement('span', { className: 'sp-pin-bar-title' });
                    tWrap.appendChild(new MockElement('span', { className: 'sp-pin-bar-title-text' }));
                    tWrap.appendChild(new MockElement('span', { className: 'sp-pin-bar-badge' }));
                    wrap.appendChild(tWrap);
                    wrap.appendChild(new MockElement('span', { className: 'sp-pin-bar-action' }));
                    this.appendChild(wrap);
                }
            }
            setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
            getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
            hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
            removeAttribute(k) { delete this._attrs[k]; }
            appendChild(child) {
                if (child.parentNode) {
                    const idx = child.parentNode.childNodes.indexOf(child);
                    if (idx >= 0) child.parentNode.childNodes.splice(idx, 1);
                }
                child.parentNode = this;
                this.childNodes.push(child);
                return child;
            }
            insertBefore(newNode, refNode) {
                if (newNode.parentNode) {
                    const oldIdx = newNode.parentNode.childNodes.indexOf(newNode);
                    if (oldIdx >= 0) newNode.parentNode.childNodes.splice(oldIdx, 1);
                }
                const idx = this.childNodes.indexOf(refNode);
                newNode.parentNode = this;
                if (idx >= 0) this.childNodes.splice(idx, 0, newNode);
                else this.childNodes.push(newNode);
                return newNode;
            }
            remove() {
                if (this.parentNode) {
                    const idx = this.parentNode.childNodes.indexOf(this);
                    if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
                    this.parentNode = null;
                }
            }
            addEventListener(type, fn) {
                if (!this._listeners[type]) this._listeners[type] = [];
                if (!this._listeners[type].includes(fn)) this._listeners[type].push(fn);
            }
            dispatchEvent(type, ev = { preventDefault() {}, stopPropagation() {} }) {
                (this._listeners[type] || []).forEach((fn) => fn(ev));
            }
            matches(sel) {
                const parts = sel.split(',').map((x) => x.trim());
                for (const p of parts) {
                    if (p === '[data-sp-set]') { if (this.hasAttribute('data-sp-set')) return true; continue; }
                    if (p === '[data-sp-toggle]') { if (this.hasAttribute('data-sp-toggle')) return true; continue; }
                    if (p === '[data-sp-action]') { if (this.hasAttribute('data-sp-action')) return true; continue; }
                    if (p === 'img[src*="headtopic"]') { if (this.tagName === 'IMG' && (this.getAttribute('src') || '').includes('headtopic')) return true; continue; }
                    if (p === 'img[src*="/anc.gif"]') { if (this.tagName === 'IMG' && (this.getAttribute('src') || '').includes('/anc.gif')) return true; continue; }
                    if (p === 'ul.gongul') { if (this.tagName === 'UL' && this.classList.contains('gongul')) return true; continue; }
                    if (p === '.gonggao #tab_1') { if (this.id === 'tab_1' && this.closest('.gonggao')) return true; continue; }
                    if (p === 'tr.sp-pin-toggle-row') { if (this.tagName === 'TR' && this.classList.contains('sp-pin-toggle-row')) return true; continue; }
                    if (p.includes('style*="color"') || p.includes('style*="background"') || p === 'font[color]') return false;
                    if (p === '#content table' || p === '.t table') return false;
                    if (p.startsWith('.') && this.classList.contains(p.slice(1))) return true;
                    if (p.startsWith('#') && this.id === p.slice(1)) return true;
                    if (p.toUpperCase() === this.tagName) return true;
                }
                return false;
            }
            closest(sel) {
                let cur = this;
                while (cur && cur.nodeType === 1) {
                    if (cur.matches(sel)) return cur;
                    cur = cur.parentNode;
                }
                return null;
            }
            querySelector(sel) { const all = this.querySelectorAll(sel); return all.length ? all[0] : null; }
            querySelectorAll(sel) {
                const res = [];
                const walk = (node) => {
                    for (const c of node.childNodes) {
                        if (c.nodeType === 1) {
                            if (sel === '*' || c.matches(sel)) res.push(c);
                            walk(c);
                        }
                    }
                };
                walk(this);
                return res;
            }
        }

        const docListeners = {};
        const menus = [];
        const doc = {
            readyState: 'loading',
            documentElement: new MockElement('html'),
            head: new MockElement('head'),
            body: new MockElement('body'),
            createElement(tag) { return new MockElement(tag); },
            getElementById(id) {
                const all = [this.documentElement, ...this.documentElement.querySelectorAll('*')];
                return all.find((el) => el.id === id) || null;
            },
            querySelector(sel) { return this.documentElement.querySelector(sel); },
            querySelectorAll(sel) { return this.documentElement.querySelectorAll(sel); },
            addEventListener(type, fn) { if (!docListeners[type]) docListeners[type] = []; docListeners[type].push(fn); }
        };
        doc.documentElement.appendChild(doc.head);
        doc.documentElement.appendChild(doc.body);

        const gonggao = new MockElement('div', { className: 'gonggao' });
        const gongul = new MockElement('ul', { className: 'gongul' });
        gongul.appendChild(new MockElement('li', { id: 'tab_t1', className: 'active', textContent: '版块公告' }));
        const tabT2 = new MockElement('li', { id: 'tab_t2', className: 'normal', textContent: ' ' });
        gongul.appendChild(tabT2);
        const nativeA = new MockElement('a', { className: 'closeicon fr' });
        nativeA.appendChild(new MockElement('img', { id: 'img_thread', attrs: { src: 'images/colorImagination/index/cate_fold.gif' } }));
        gongul.appendChild(nativeA);
        const cateThread = new MockElement('div', { id: 'cate_thread' });
        cateThread.appendChild(new MockElement('div', { id: 'tab_1', className: 'tr1', textContent: '超长版规公告内容...' }));
        gonggao.appendChild(gongul);
        gonggao.appendChild(cateThread);
        doc.body.appendChild(gonggao);

        const ajaxTable = new MockElement('table', { id: 'ajaxtable' });
        const tbody = new MockElement('tbody');
        const trHead = new MockElement('tr', { className: 'tr2' });
        trHead.appendChild(new MockElement('td', { attrs: { colspan: '3' }, textContent: '文章' }));
        trHead.appendChild(new MockElement('td', { textContent: '作者' }));
        trHead.appendChild(new MockElement('td', { textContent: '回复/人气' }));
        trHead.appendChild(new MockElement('td', { textContent: '最后发表' }));
        tbody.appendChild(trHead);

        const pin1 = new MockElement('tr', { className: 'tr3 t_one', textContent: '全局公告 1' });
        pin1.appendChild(new MockElement('img', { attrs: { src: 'images/colorImagination/thread/anc.gif' } }));
        const pin2 = new MockElement('tr', { className: 'tr3 t_one', textContent: '版块置顶 2' });
        pin2.appendChild(new MockElement('img', { attrs: { src: 'images/colorImagination/file/headtopic_2.gif' } }));
        const pin3 = new MockElement('tr', { className: 'tr3 t_one', textContent: '版块置顶 3' });
        pin3.appendChild(new MockElement('img', { attrs: { src: 'images/colorImagination/file/headtopic_3.gif' } }));
        const normalSep = new MockElement('tr', { className: 'tr2' });
        normalSep.appendChild(new MockElement('td', { attrs: { colspan: '6' }, className: 'tac', textContent: '普通主题' }));
        const norm1 = new MockElement('tr', { className: 'tr3 t_one', textContent: '普通帖子 A' });
        norm1.appendChild(new MockElement('img', { attrs: { src: 'images/colorImagination/thread/topicnew.gif' } }));
        const norm2 = new MockElement('tr', { className: 'tr3 t_one', textContent: '普通悬赏帖 B' });
        norm2.appendChild(new MockElement('img', { attrs: { src: 'images/colorImagination/thread/reward.gif' } }));

        if (pageOpts.mode === 'page2_no_pins') [norm1, norm2].forEach((r) => tbody.appendChild(r));
        else if (pageOpts.mode === 'no_sep_one_anc') [pin1, norm1, norm2].forEach((r) => tbody.appendChild(r));
        else [pin1, pin2, pin3, normalSep, norm1, norm2].forEach((r) => tbody.appendChild(r));
        ajaxTable.appendChild(tbody);
        doc.body.appendChild(ajaxTable);

        const parsedUrl = new URL(urlStr);
        const sandbox = {
            console, setTimeout, clearTimeout, document: doc,
            window: {
                location: { href: urlStr, pathname: parsedUrl.pathname, search: parsedUrl.search },
                localStorage: {
                    getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
                    setItem: (k, v) => localStore.set(k, String(v))
                },
                matchMedia: () => ({ matches: true, addEventListener: () => {} }),
                addEventListener: () => {}
            },
            GM_getValue: (k, def) => (gmStore.has(k) ? JSON.parse(JSON.stringify(gmStore.get(k))) : def),
            GM_setValue: (k, v) => gmStore.set(k, JSON.parse(JSON.stringify(v))),
            GM_addStyle: () => {},
            GM_registerMenuCommand: (label, fn) => { const id = menus.length + 1; menus.push({ id, label, fn, active: true }); return id; },
            GM_unregisterMenuCommand: (id) => { const m = menus.find((x) => x.id === id); if (m) m.active = false; }
        };

        vm.createContext(sandbox);
        vm.runInContext(source, sandbox, { filename: builtScriptPath });
        const startAnn = doc.documentElement.getAttribute('data-sp-ann-collapsed');
        const startPin = doc.documentElement.getAttribute('data-sp-pin-collapsed');

        doc.readyState = 'interactive';
        (docListeners.DOMContentLoaded || []).forEach((fn) => fn());

        return {
            doc, menus, startAnn, startPin,
            annBtn: doc.querySelector('.sp-ann-toggle-btn'),
            pinRow: doc.querySelector('tr.sp-pin-toggle-row'),
            cateThread, nativeA, tabT2, pin1, pin3, normalSep, norm1, norm2
        };
    }

    const v1 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-195.html');
    assert.strictEqual(v1.startAnn, '0');
    assert.strictEqual(v1.startPin, '0');
    assert.strictEqual(v1.annBtn.textContent, '收起公告 ▲');
    assert.ok(v1.nativeA.classList.contains('sp-ann-toggle-hidden'));
    assert.strictEqual(v1.tabT2.textContent, '', 'whitespace-only placeholder li#tab_t2 cleared for :empty hiding');
    assert.strictEqual(v1.pinRow.querySelector('.sp-pin-bar-badge').textContent, '共 3 条');
    assert.strictEqual(v1.norm1.getAttribute('data-sp-pinned'), null);

    v1.annBtn.dispatchEvent('click');
    v1.pinRow.dispatchEvent('click');
    assert.strictEqual(v1.doc.documentElement.getAttribute('data-sp-ann-collapsed'), '1');
    assert.strictEqual(v1.doc.documentElement.getAttribute('data-sp-pin-collapsed'), '1');

    const v2 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-195-page-2.html');
    assert.strictEqual(v2.startAnn, '1', 'announcement stays collapsed at 0ms document-start');
    assert.strictEqual(v2.startPin, '1', 'pinned threads stay collapsed at 0ms document-start');

    const v2p2 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-195-page-2.html', { mode: 'page2_no_pins' });
    assert.strictEqual(v2p2.norm1.getAttribute('data-sp-pinned'), null, 'page 2 normal row 1 MUST NOT be collapsed');
    assert.strictEqual(v2p2.norm2.getAttribute('data-sp-pinned'), null, 'page 2 normal row 2 MUST NOT be collapsed');
    assert.strictEqual(v2p2.pinRow, null, 'no pin bar when page 2 has 0 pinned rows');

    const v2anc = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-195-page-3.html', { mode: 'no_sep_one_anc' });
    assert.strictEqual(v2anc.pin1.getAttribute('data-sp-pinned'), '1', 'anc.gif row marked pinned');
    assert.strictEqual(v2anc.norm1.getAttribute('data-sp-pinned'), null, 'normal row after anc.gif NOT marked pinned');

    const v3 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-8.html');
    assert.strictEqual(v3.startAnn, '0', 'per-board mode keeps fid-8 independent');

    // Verify reorganized 6-item Tampermonkey menu structure!
    const activeMenus = v3.menus.filter((m) => m.active);
    assert.strictEqual(activeMenus.length, 6, `Expected streamlined 6-item menu, got ${activeMenus.length}`);
    assert.ok(activeMenus[0].label.includes('设置面板'), '1st menu item opens full Settings Panel');
    const autoAnnMenu = activeMenus.find((m) => m.label.includes('自动收起公告'));
    const autoPinMenu = activeMenus.find((m) => m.label.includes('自动收起置顶'));
    assert.ok(autoAnnMenu && autoPinMenu, 'direct auto-collapse announcement & pinned menus exist');

    // Enable autoCollapseAnn & autoCollapsePin directly via Tampermonkey menu -> immediately collapses current board & new boards at 0ms!
    autoAnnMenu.fn();
    autoPinMenu.fn();
    assert.strictEqual(v3.doc.documentElement.getAttribute('data-sp-ann-collapsed'), '1', 'autoCollapseAnn immediately collapses current board');
    assert.strictEqual(v3.doc.documentElement.getAttribute('data-sp-pin-collapsed'), '1', 'autoCollapsePin immediately collapses current board');

    const vNewBoard = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-777.html');
    assert.strictEqual(vNewBoard.startAnn, '1', 'brand-new board fid-777 auto-collapses announcement at 0ms!');
    assert.strictEqual(vNewBoard.startPin, '1', 'brand-new board fid-777 auto-collapses pinned threads at 0ms!');

    // Manually expand ONLY announcement on fid-777 -> fid-777 remembers exception while pinned stays collapsed & fid-888 still auto-collapses both!
    vNewBoard.annBtn.dispatchEvent('click');
    const v777Reload = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-777.html');
    assert.strictEqual(v777Reload.startAnn, '0', 'manual exception on fid-777 announcement remembered');
    assert.strictEqual(v777Reload.startPin, '1', 'manual ann toggle on fid-777 did NOT overwrite autoCollapsePin!');
    const v888 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-888.html');
    assert.strictEqual(v888.startAnn, '1', 'other board fid-888 still auto-collapses announcement');
    assert.strictEqual(v888.startPin, '1', 'other board fid-888 still auto-collapses pinned threads');

    // Open full Settings Panel via menu item 1 & switch collapseScope to global via modal click handler
    const openPanelMenu = v888.menus.filter((m) => m.active)[0];
    openPanelMenu.fn();
    const modalMask = v888.doc.getElementById('sp-dark-settings-mask');
    assert.ok(modalMask && modalMask.innerHTML.includes('默认自动收起板块公告'), 'Settings Panel mounted with auto-collapse controls');
    const globalBtn = v888.doc.createElement('button');
    globalBtn.setAttribute('data-sp-set', 'collapseScope');
    globalBtn.setAttribute('data-sp-val', 'global');
    modalMask.dispatchEvent('click', { target: globalBtn });

    // Disable autoCollapseAnn via menu -> resets overrides & expands across boards, then test global manual collapse
    v888.menus.filter((m) => m.active).find((m) => m.label.includes('自动收起公告')).fn();
    v888.menus.filter((m) => m.active).find((m) => m.label.includes('自动收起置顶')).fn();
    const v888AfterOff = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-888.html');
    assert.strictEqual(v888AfterOff.startAnn, '0', 'turning off autoCollapseAnn expands boards');
    assert.strictEqual(v888AfterOff.startPin, '0', 'turning off autoCollapsePin expands boards');
    v888AfterOff.annBtn.dispatchEvent('click');
    v888AfterOff.pinRow.dispatchEvent('click');

    const v4 = runSimulatedPage('https://www.spring-plus.net/thread.php?fid-9.html');
    assert.strictEqual(v4.startAnn, '1', 'global mode persists announcement state to fid-9');
    assert.strictEqual(v4.startPin, '1', 'global mode persists pinned state to fid-9');

    v4.cateThread.style.display = 'none';
    v4.annBtn.dispatchEvent('click');
    assert.strictEqual(v4.cateThread.style.display, '', 'expanding clears PHPWind inline display:none');

    // Pic-wall page (thread_new.php) shares fid collapse memory & mounts announcement/pinned controls
    const vWall = runSimulatedPage('https://www.spring-plus.net/thread_new.php?fid-9-page-1.html');
    assert.strictEqual(vWall.doc.documentElement.getAttribute('data-sp-path'), 'thread_new', 'thread_new.php sets data-sp-path="thread_new"');
    assert.strictEqual(vWall.startPin, '1', 'thread_new.php inherits fid-9 pinned collapse state');
    assert.ok(vWall.annBtn && vWall.pinRow, 'thread_new.php mounts both board announcement & pinned toggle bar');

    console.log('[PASS] Suite 3: Announcement/pinned auto-collapse, settings modal, streamlined 6-item menu & page 2+ regression');
}

// ============================================================
// Suite 4: CSSOM Stylesheet Auto-Darkener & Fixed/Fluid Layout
// ============================================================
function runStylesheetCompilerTests() {
    class MockStyle {
        constructor() { this._props = {}; }
        setProperty(k, v) { this._props[k] = v; }
        getPropertyValue(k) { return this._props[k] || ''; }
        removeProperty(k) { delete this._props[k]; }
    }
    class MockEl {
        constructor(tag, id = '') {
            this.nodeType = 1;
            this.tagName = tag.toUpperCase();
            this.id = id;
            this._attrs = {};
            if (id) this._attrs.id = id;
            this.style = new MockStyle();
            this.childNodes = [];
            this.parentNode = null;
            this.textContent = '';
            this.innerHTML = '';
        }
        get isConnected() { return true; }
        setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        removeAttribute(k) { delete this._attrs[k]; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; }
        addEventListener() {}
        querySelector() { return null; }
        querySelectorAll() { return []; }
    }

    function runOn(urlStr) {

        const docListeners = {};
        const html = new MockEl('html');
        const head = new MockEl('head');
        const body = new MockEl('body');
        html.appendChild(head);
        html.appendChild(body);

        const uSiteSheet = {
            ownerNode: new MockEl('style'),
            cssRules: [
                { type: 1, selectorText: '#u-wrap, .u-panel', style: { backgroundColor: 'rgb(255, 255, 255)', borderColor: 'rgb(221, 221, 221)' } },
                { type: 1, selectorText: '.u-tab li a', style: { backgroundColor: 'rgb(243, 243, 243)', color: 'rgb(51, 51, 51)' } },
                { type: 1, selectorText: '.u-notice', style: { backgroundColor: 'rgb(255, 250, 205)', backgroundImage: 'url("images/u/bg.gif")', backgroundRepeat: 'repeat-x' } },
                { type: 1, selectorText: '.threadrss', style: { backgroundImage: 'url("images/colorImagination/thread/threadicon.png")', backgroundRepeat: 'no-repeat' } },
                { type: 1, selectorText: 'body, .u-line', style: { backgroundColor: 'rgb(255, 255, 255)' } },
                { type: 1, selectorText: '.u-dark-ok', style: { backgroundColor: 'rgb(15, 20, 28)', color: 'rgb(230, 235, 245)' } }
            ]
        };

        const doc = {
            readyState: 'loading',
            documentElement: html,
            head,
            body,
            styleSheets: [uSiteSheet],
            createElement(t) { return new MockEl(t); },
            getElementById(id) {
                const find = (n) => {
                    if (n.id === id) return n;
                    for (const c of n.childNodes) { const r = find(c); if (r) return r; }
                    return null;
                };
                return find(html);
            },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            addEventListener(t, fn) { if (!docListeners[t]) docListeners[t] = []; docListeners[t].push(fn); }
        };

        const parsed = new URL(urlStr);
        const sandbox = {
            console, setTimeout, clearTimeout, document: doc,
            window: {
                location: { href: urlStr, pathname: parsed.pathname, search: parsed.search },
                localStorage: { getItem: () => null, setItem: () => {} },
                matchMedia: () => ({ matches: true, addEventListener: () => {} }),
                addEventListener: () => {}
            },
            GM_getValue: (_k, d) => d,
            GM_setValue: () => {},
            GM_addStyle: () => {},
            GM_registerMenuCommand: () => 1,
            GM_unregisterMenuCommand: () => {}
        };

        const t0 = performance.now();
        vm.createContext(sandbox);
        vm.runInContext(source, sandbox, { filename: builtScriptPath });
        const earlyAutoCss = (doc.getElementById('sp-dark-auto-css') || {}).textContent || '';
        doc.readyState = 'interactive';
        (docListeners.DOMContentLoaded || []).forEach((fn) => fn());
        return { doc, html, earlyAutoCss, elapsed: performance.now() - t0 };
    }

    const uRes = runOn('https://www.spring-plus.net/u.php');
    assert.strictEqual(uRes.html.getAttribute('data-sp-page'), 'fixed');
    const autoEl = uRes.doc.getElementById('sp-dark-auto-css');
    const mainEl = uRes.doc.getElementById('sp-dark-mode-style');
    assert.ok(uRes.html.childNodes.indexOf(autoEl) < uRes.html.childNodes.indexOf(mainEl), 'auto CSS precedes main CSS');
    assert.ok(uRes.earlyAutoCss.includes('html[data-sp-dark="1"] :where(#u-wrap,.u-panel)'), 'site stylesheets compiled during loading BEFORE DOMContentLoaded');

    // Early document-start with documentElement === null (Tampermonkey Instant mode): recovers on readystatechange before DOMContentLoaded
    {
        const lateHtml = new MockEl('html');
        const lateHead = new MockEl('head');
        const lateBody = new MockEl('body');
        lateHtml.appendChild(lateHead);
        lateHtml.appendChild(lateBody);
        const lateListeners = {};
        const lateDoc = {
            readyState: 'loading',
            documentElement: null,
            head: null,
            body: null,
            styleSheets: [],
            createElement(t) { return new MockEl(t); },
            getElementById(id) {
                if (!this.documentElement) return null;
                const find = (n) => {
                    if (n.id === id) return n;
                    for (const c of n.childNodes) { const r = find(c); if (r) return r; }
                    return null;
                };
                return find(this.documentElement);
            },
            querySelector() { return null; },
            querySelectorAll() { return []; },
            addEventListener(t, fn) { if (!lateListeners[t]) lateListeners[t] = []; lateListeners[t].push(fn); }
        };
        const lateSb = {
            console, setTimeout, clearTimeout, document: lateDoc,
            window: {
                location: { href: 'https://www.spring-plus.net/post.php?fid-9.html', pathname: '/post.php', search: '?fid-9.html' },
                localStorage: { getItem: () => null, setItem: () => {} },
                matchMedia: () => ({ matches: true, addEventListener: () => {} }),
                addEventListener: () => {}
            },
            GM_getValue: (_k, d) => d, GM_setValue: () => {},
            GM_registerMenuCommand: () => 1, GM_unregisterMenuCommand: () => {}
        };
        vm.createContext(lateSb);
        vm.runInContext(source, lateSb, { filename: builtScriptPath });
        lateDoc.documentElement = lateHtml;
        lateDoc.head = lateHead;
        lateDoc.body = lateBody;
        lateDoc.styleSheets.push({
            ownerNode: new MockEl('style'),
            cssRules: [{ type: 1, selectorText: '#post-custom-box', style: { backgroundColor: 'rgb(255, 255, 255)' } }]
        });
        (lateListeners.readystatechange || []).forEach((fn) => fn());
        assert.strictEqual(lateHtml.getAttribute('data-sp-dark'), '1', 'null documentElement at document-start recovers on readystatechange');
        assert.ok(lateDoc.getElementById('sp-dark-mode-style'), 'main dark stylesheet injected on early recovery');
        assert.ok((lateDoc.getElementById('sp-dark-auto-css') || {}).textContent.includes('#post-custom-box'), 'auto CSS compiles on early readystatechange before DOMContentLoaded');
    }

    const autoCss = autoEl.textContent;
    assert.ok(autoCss.includes('html[data-sp-dark="1"] :where(#u-wrap,.u-panel)'));
    assert.ok(autoCss.includes('html[data-sp-dark="1"] :where(.u-tab li a){background-color:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;}'));
    assert.ok(autoCss.includes('html[data-sp-dark="1"] :where(.u-notice){background-color:var(--sp-bg-tip)!important;background-image:none!important;}'));
    assert.ok(!autoCss.includes('.threadrss'), 'icon sprite protected');
    assert.ok(autoCss.includes('html[data-sp-dark="1"] :where(.u-line)'), 'bare body stripped from selector list');
    assert.ok(!autoCss.includes('.u-dark-ok'), 'already dark rule untouched');

    const indexRes = runOn('https://www.spring-plus.net/index.php');
    assert.strictEqual(indexRes.html.getAttribute('data-sp-page'), 'fluid');
    assert.strictEqual(indexRes.html.getAttribute('data-sp-path'), 'index', 'index.php sets data-sp-path="index"');
    assert.strictEqual(runOn('https://www.spring-plus.net/').html.getAttribute('data-sp-path'), 'index', 'root / sets data-sp-path="index"');
    assert.strictEqual(runOn('https://www.south-plus.net/thread.php?fid-9.html').html.getAttribute('data-sp-page'), 'fluid');
    assert.strictEqual(runOn('https://www.south-plus.net/thread.php?fid-9.html').html.getAttribute('data-sp-path'), null, 'thread.php does not set index/search data-sp-path');
    assert.strictEqual(runOn('https://www.south-plus.net/u.php').html.getAttribute('data-sp-page'), 'fixed');
    const searchRes = runOn('https://www.spring-plus.net/search.php');
    assert.strictEqual(searchRes.html.getAttribute('data-sp-path'), 'search', 'search.php sets data-sp-path="search"');
    assert.strictEqual(runOn('https://www.spring-plus.net/thread.php?fid-195.html').html.getAttribute('data-sp-page'), 'fluid');
    assert.strictEqual(runOn('https://www.spring-plus.net/profile.php').html.getAttribute('data-sp-page'), 'fixed');
    assert.strictEqual(runOn('https://www.spring-plus.net/message.php').html.getAttribute('data-sp-page'), 'fixed');

    console.log(`[PASS] Suite 4: CSSOM auto-darkener & fixed/fluid layout (${uRes.elapsed.toFixed(2)}ms)`);
}

// ============================================================
// Suite 5: Turbo Zero-Flash Navigation, Prefetch, Prev/Next, BuyTopic & Body-Style Lift
// ============================================================
async function runTurboNavigationTests() {
    class MockStyle {
        constructor() { this._props = {}; }
        setProperty(k, v) { this._props[k] = v; }
        getPropertyValue(k) { return this._props[k] || ''; }
        removeProperty(k) { delete this._props[k]; }
    }

    class MockEl {
        constructor(tag, opts = {}) {
            this.nodeType = 1;
            this.tagName = tag.toUpperCase();
            this.id = opts.id || '';
            this.className = opts.className || '';
            this._attrs = Object.assign({}, opts.attrs || {});
            if (this.id) this._attrs.id = this.id;
            this.style = new MockStyle();
            this.childNodes = [];
            this.parentNode = null;
            this._text = opts.textContent || '';
            this._innerHTML = '';
            this.src = this._attrs.src || '';
            this.complete = Boolean(opts.complete);
            this.naturalWidth = typeof opts.naturalWidth === 'number' ? opts.naturalWidth : 100;
            this._listeners = {};
            this.classList = {
                contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
                add: (c) => { if (!this.classList.contains(c)) this.className = (this.className + ' ' + c).trim(); },
                remove: (c) => { this.className = this.className.split(/\s+/).filter((x) => x && x !== c).join(' '); }
            };
        }
        get isConnected() {
            let cur = this;
            while (cur) { if (cur === htmlEl) return true; cur = cur.parentNode; }
            return false;
        }
        get firstChild() { return this.childNodes.length ? this.childNodes[0] : null; }
        get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
        get textContent() { return this._text || this.childNodes.map((c) => c.textContent).join(''); }
        set textContent(v) { this._text = String(v); }
        get innerHTML() { return this._innerHTML; }
        set innerHTML(v) { this._innerHTML = String(v); if (v === '') this.childNodes = []; }
        setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        removeAttribute(k) { delete this._attrs[k]; }
        get nextSibling() {
            if (!this.parentNode) return null;
            const i = this.parentNode.childNodes.indexOf(this);
            return (i >= 0 && i + 1 < this.parentNode.childNodes.length) ? this.parentNode.childNodes[i + 1] : null;
        }
        contains(target) {
            let cur = target;
            while (cur) { if (cur === this) return true; cur = cur.parentNode; }
            return false;
        }
        insertBefore(newNode, refNode) {
            if (newNode.parentNode) {
                const oi = newNode.parentNode.childNodes.indexOf(newNode);
                if (oi >= 0) newNode.parentNode.childNodes.splice(oi, 1);
            }
            const idx = this.childNodes.indexOf(refNode);
            newNode.parentNode = this;
            if (idx >= 0) this.childNodes.splice(idx, 0, newNode);
            else this.childNodes.push(newNode);
            return newNode;
        }
        insertAdjacentHTML(pos, htmlStr) {
            if (pos === 'beforebegin' && this.parentNode) {
                const holder = new MockEl('div', { className: 'sp-written-html', textContent: htmlStr });
                this.parentNode.insertBefore(holder, this);
            }
        }
        appendChild(c) {
            if (c.tagName === '#FRAGMENT') {
                c.childNodes.slice().forEach((n) => this.appendChild(n));
                return c;
            }
            if (c.tagName === 'SCRIPT' && c.textContent && (this === bodyEl || this === headEl)) {
                executedScripts.push(c.textContent);
                try { vm.runInContext(c.textContent, sandbox); } catch (_) { /* ignore mock script quirks */ }
            }
            if (c.id === 'sp-dark-mode-style') mainStyleAppends++;
            if (c.parentNode) {
                const idx = c.parentNode.childNodes.indexOf(c);
                if (idx >= 0) c.parentNode.childNodes.splice(idx, 1);
            }
            c.parentNode = this;
            this.childNodes.push(c);
            return c;
        }
        replaceChildren(...nodes) {
            this.childNodes = [];
            nodes.forEach((n) => this.appendChild(n));
        }
        remove() {
            if (this.parentNode) {
                const idx = this.parentNode.childNodes.indexOf(this);
                if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
                this.parentNode = null;
            }
        }
        addEventListener(t, fn) { if (!this._listeners[t]) this._listeners[t] = []; this._listeners[t].push(fn); }
        matches(sel) {
            const parts = sel.split(',').map((s) => s.trim());
            for (const p of parts) {
                if (p === 'span[data-sp-script-slot]') { if (this.tagName === 'SPAN' && this.hasAttribute('data-sp-script-slot')) return true; continue; }
                if (p === 'input[name="atc_title"]') { if (this.tagName === 'INPUT' && this.getAttribute('name') === 'atc_title') return true; continue; }
                if (p === 'input[name="action"]') { if (this.tagName === 'INPUT' && (this.name === 'action' || this.getAttribute('name') === 'action')) return true; continue; }
                if (p === 'select[name="action"]') { if (this.tagName === 'SELECT' && (this.name === 'action' || this.getAttribute('name') === 'action')) return true; continue; }
                if (p === 'textarea[name="atc_content"]') { if (this.tagName === 'TEXTAREA' && (this.name === 'atc_content' || this.getAttribute('name') === 'atc_content')) return true; continue; }
                if (p === 'textarea#textarea') { if (this.tagName === 'TEXTAREA' && this.id === 'textarea') return true; continue; }
                if (p === 'input[name="msg_title"]') { if (this.tagName === 'INPUT' && (this.name === 'msg_title' || this.getAttribute('name') === 'msg_title')) return true; continue; }
                if (p === '#htmlarea iframe') { if (this.tagName === 'IFRAME' && this.closest('#htmlarea')) return true; continue; }
                if (p === '.wysiwyg iframe') { if (this.tagName === 'IFRAME' && this.closest('.wysiwyg')) return true; continue; }
                if (p === '.sp-wc-pill[data-sp-word-check="1"]') { if (this.classList.contains('sp-wc-pill') && this.getAttribute('data-sp-word-check') === '1') return true; continue; }
                if (p === 'input[type="button"]') { if (this.tagName === 'INPUT' && (this.type === 'button' || this.getAttribute('type') === 'button')) return true; continue; }
                if (p === 'input[type="submit"][name="Submit"]') { if (this.tagName === 'INPUT' && (this.type === 'submit' || this.getAttribute('type') === 'submit') && (this.name === 'Submit' || this.getAttribute('name') === 'Submit')) return true; continue; }
                if (p === 'button[type="submit"][name="Submit"]') { if (this.tagName === 'BUTTON' && (this.type === 'submit' || this.getAttribute('type') === 'submit') && (this.name === 'Submit' || this.getAttribute('name') === 'Submit')) return true; continue; }
                if (p === 'input[type="submit"]') { if (this.tagName === 'INPUT' && (this.type === 'submit' || this.getAttribute('type') === 'submit')) return true; continue; }
                if (p === 'button[type="submit"]') { if (this.tagName === 'BUTTON' && (this.type === 'submit' || this.getAttribute('type') === 'submit')) return true; continue; }
                if (p === 'input[type="file"]') { if (this.tagName === 'INPUT' && (this.type === 'file' || this.getAttribute('type') === 'file')) return true; continue; }
                if (p === 'img[src*="ck.php"]') { if (this.tagName === 'IMG' && (this.src || this.getAttribute('src') || '').includes('ck.php')) return true; continue; }
                if (p === 'img[src*="tab-two.gif"]') { if (this.tagName === 'IMG' && (this.src || this.getAttribute('src') || '').includes('tab-two.gif')) return true; continue; }
                if (p === 'input[name^="voteid"]') { if (this.tagName === 'INPUT' && (this.name || this.getAttribute('name') || '').startsWith('voteid')) return true; continue; }
                if (p === 'input[type="radio"]') { if (this.tagName === 'INPUT' && (this.type === 'radio' || this.getAttribute('type') === 'radio')) return true; continue; }
                if (p === 'input[type="checkbox"]') { if (this.tagName === 'INPUT' && (this.type === 'checkbox' || this.getAttribute('type') === 'checkbox')) return true; continue; }
                if (p === '.pages .pagesone') { if (this.classList.contains('pagesone') && this.closest('.pages')) return true; continue; }
                const anchorNameMatch = p.match(/^a\[name="([^"]+)"\]$/);
                if (anchorNameMatch) { if (this.tagName === 'A' && this.getAttribute('name') === anchorNameMatch[1]) return true; continue; }
                if (p === '#editor-button #wy_bold') { if (this.id === 'wy_bold' && this.closest('#editor-button')) return true; continue; }
                if (p === '#editor-button .sp-ed-break') { if (this.classList.contains('sp-ed-break') && this.closest('#editor-button')) return true; continue; }
                const slotMatch = p.match(/^span\[data-sp-script-slot="(\d+)"\]$/);
                if (slotMatch) { if (this.tagName === 'SPAN' && this.getAttribute('data-sp-script-slot') === slotMatch[1]) return true; continue; }
                if (p === 'a[href]') { if (this.tagName === 'A' && this.hasAttribute('href')) return true; continue; }
                if (p === 'input[type="button"][onclick*="job.php"]') { if (this.tagName === 'INPUT' && this.getAttribute('type') === 'button' && (this.getAttribute('onclick') || '').includes('job.php')) return true; continue; }
                if (p === 'button[onclick*="job.php"]') { if (this.tagName === 'BUTTON' && (this.getAttribute('onclick') || '').includes('job.php')) return true; continue; }
                if (p === 'style[data-sp-site-style="1"]') { if (this.tagName === 'STYLE' && this.getAttribute('data-sp-site-style') === '1') return true; continue; }
                if (p === 'link[data-sp-site-link="1"]') { if (this.tagName === 'LINK' && this.getAttribute('data-sp-site-link') === '1') return true; continue; }
                if (p === 'link[rel="stylesheet"]') { if (this.tagName === 'LINK' && this.getAttribute('rel') === 'stylesheet') return true; continue; }
                if (p.startsWith('meta[http-equiv')) { if (this.tagName === 'META' && (this.getAttribute('http-equiv') || '').toLowerCase() === 'refresh') return true; continue; }
                if (p.startsWith('#') && this.id === p.slice(1)) return true;
                if (p.startsWith('.') && this.classList.contains(p.slice(1))) return true;
                if (p.toUpperCase() === this.tagName) return true;
            }
            return false;
        }
        closest(sel) {
            let cur = this;
            while (cur) { if (cur.matches(sel)) return cur; cur = cur.parentNode; }
            return null;
        }
        querySelector(sel) { const all = this.querySelectorAll(sel); return all.length ? all[0] : null; }
        querySelectorAll(sel) {
            const res = [];
            const walk = (n) => {
                for (const c of n.childNodes) {
                    if (c.nodeType === 1) {
                        if (sel === '*' || c.matches(sel)) res.push(c);
                        walk(c);
                    }
                }
            };
            walk(this);
            return res;
        }
    }

    let mainStyleAppends = 0;
    const executedScripts = [];
    const fetchLog = [];
    const pushedHistory = [];
    const scrollLog = [];
    const docListeners = {};
    const docCaptureListeners = {};
    const winListeners = {};

    const htmlEl = new MockEl('html');
    const headEl = new MockEl('head');
    const bodyEl = new MockEl('body');
    htmlEl.appendChild(headEl);
    htmlEl.appendChild(bodyEl);

    const linkFid9 = new MockEl('a', { attrs: { href: 'thread.php?fid-9.html' }, textContent: '茶馆' });
    const linkU = new MockEl('a', { attrs: { href: 'u.php' }, textContent: '个人中心' });
    const linkPost = new MockEl('a', { attrs: { href: 'post.php?fid-9.html' }, textContent: '新帖' });
    const linkPoll = new MockEl('a', { attrs: { href: 'post.php?fid-9-special-1.html' }, textContent: '投票' });
    const linkPostSubmit = new MockEl('a', { attrs: { href: 'post.php?step=2&fid=9' }, textContent: '发帖提交' });
    const linkQuit = new MockEl('a', { attrs: { href: 'login.php?action-quit.html' }, textContent: '退出' });
    const linkBlank = new MockEl('a', { attrs: { href: 'thread.php?fid-8.html', target: '_blank' }, textContent: '新标签' });
    const linkOnclick = new MockEl('a', { attrs: { href: 'index.php', onclick: 'wa2()' }, textContent: 'JS链接' });
    const linkExt = new MockEl('a', { attrs: { href: 'https://example.com/page' }, textContent: '外链' });
    const linkJobDownload = new MockEl('a', { attrs: { href: 'job.php?action=download&pid=1' }, textContent: '下载' });
    const linkJobFavor = new MockEl('a', { attrs: { href: 'job.php?action=favor&tid=3029126' }, textContent: '收藏' });
    const linkHackApply = new MockEl('a', { attrs: { href: 'hack.php?H_name=tasks&actions=apply&id=1' }, textContent: '申请任务' });
    const linkPrevTopic = new MockEl('a', { attrs: { href: 'job.php?action-previous-fid-48-tid-3029126-fpage-0-goto-previous.html' }, textContent: '上一主题' });
    const linkNextTopic = new MockEl('a', { attrs: { href: 'job.php?action-previous-fid-48-tid-3029126-fpage-0-goto-next.html' }, textContent: '下一主题' });
    const linkTasks = new MockEl('a', { attrs: { href: 'plugin.php?H_name-tasks.html' }, textContent: '社区论坛任务' });
    const linkUReply = new MockEl('a', { attrs: { href: 'u.php?action-post.html' }, textContent: '回复' });
    const linkUReply2 = new MockEl('a', { attrs: { href: 'u.php?action-reply.html' }, textContent: '我的回复' });
    const linkUFavor = new MockEl('a', { attrs: { href: 'u.php?action-favor.html' }, textContent: '收藏' });
    const linkUFavorDel = new MockEl('a', { attrs: { href: 'u.php?action-favor-job-del.html' }, textContent: '删除收藏' });
    const linkProfile = new MockEl('a', { attrs: { href: 'profile.php' }, textContent: '设置' });
    [
        linkFid9, linkU, linkPost, linkPoll, linkPostSubmit, linkQuit, linkBlank, linkOnclick, linkExt,
        linkJobDownload, linkJobFavor, linkHackApply, linkPrevTopic, linkNextTopic,
        linkTasks, linkUReply, linkUReply2, linkUFavor, linkUFavorDel, linkProfile
    ].forEach((a) => bodyEl.appendChild(a));

    const locObj = { origin: 'https://www.spring-plus.net', href: 'https://www.spring-plus.net/index.php', pathname: '/index.php', search: '' };

    class MockDOMParser {
        parseFromString(htmlStr) {
            const isU = htmlStr.includes('U_PAGE_MARKER');
            const isProfile = htmlStr.includes('PROFILE_BODY_STYLE_MARKER');
            const isSearchResults = htmlStr.includes('SEARCH_RESULTS_RPG');
            const isUnlocked = htmlStr.includes('UNLOCKED_LINK_2535702');
            const isPollThread = htmlStr.includes('POLL_THREAD_3028931');
            const isReplied = htmlStr.includes('REPLIED_FLOOR_2535702');
            const isNewTopic = htmlStr.includes('NEW_TOPIC_998877');
            const isDirect302 = htmlStr.includes('DIRECT_302_REPLY');
            const isDupErr = htmlStr.includes('DUP_BUY_ERR');
            const isPostEditor = htmlStr.includes('POST_EDITOR_MARKER');
            const isSlow = htmlStr.includes('SLOW_WIDGET_MARKER');
            const h = new MockEl('head');
            const b = new MockEl('body');
            if (isSlow) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main', textContent: 'SLOW_PAGE' });
                const box = new MockEl('div', { id: 'slow_widget_box' });
                box.appendChild(new MockEl('script', { attrs: { src: 'data/slow_widget.php' } }));
                main.appendChild(box);
                main.appendChild(new MockEl('script', { textContent: 'window.__spSlowTail = 1;' }));
                wrap.appendChild(main);
                b.appendChild(wrap);
            } else if (isPostEditor) {
                h.appendChild(new MockEl('script', { attrs: { src: 'js/wind_c_editor.js' } }));
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main', textContent: 'POST_EDITOR_CONTENT' });
                const formEl = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
                const titleRow = new MockEl('div', { className: 'title-row' });
                const titleBox = new MockEl('div', { className: 'fl input f_one' });
                const titleInput = new MockEl('input', { attrs: { name: 'atc_title' } });
                titleInput.name = 'atc_title';
                titleInput.value = '';
                titleBox.appendChild(titleInput);
                titleRow.appendChild(titleBox);
                formEl.appendChild(titleRow);
                const editorMainEl = new MockEl('div', { id: 'editor-main' });
                const editorTabEl = new MockEl('div', { id: 'editor-tab' });
                editorTabEl.appendChild(new MockEl('span', { id: 'wy_windcode', textContent: 'WindCode' }));
                editorTabEl.appendChild(new MockEl('span', { id: 'wy_htmlmode', textContent: '所见即所得' }));
                editorMainEl.appendChild(editorTabEl);
                const editorToolEl = new MockEl('div', { id: 'editor-tool' });
                const wcSpan = new MockEl('span');
                const wcLink = new MockEl('a', { attrs: { href: 'javascript:;', onclick: 'checklength(document.FORM);' }, textContent: '字数检查' });
                wcSpan.appendChild(wcLink);
                editorToolEl.appendChild(wcSpan);
                editorMainEl.appendChild(editorToolEl);
                const editorBtnEl = new MockEl('div', { id: 'editor-button' });
                const btnSpan = new MockEl('span', { className: 'editor-button' });
                btnSpan.appendChild(new MockEl('span', { id: 'wy_sell', textContent: '出售' }));
                btnSpan.appendChild(new MockEl('span', { id: 'wy_bold', textContent: '粗体' }));
                editorBtnEl.appendChild(btnSpan);
                editorMainEl.appendChild(editorBtnEl);
                const wysiwygEl = new MockEl('div', { className: 'wysiwyg' });
                const taEl = new MockEl('textarea', { id: 'textarea', attrs: { name: 'atc_content' } });
                taEl.name = 'atc_content';
                taEl.value = '';
                wysiwygEl.appendChild(taEl);
                editorMainEl.appendChild(wysiwygEl);
                formEl.appendChild(editorMainEl);
                main.appendChild(formEl);
                const initMode = htmlStr.includes('POST_DEFAULT_WYSIWYG') ? 'wysiwyg' : 'textmode';
                main.appendChild(new MockEl('script', { textContent: `window.editor = new window.WYSIWYD("${initMode}"); window.editor.init();` }));
                wrap.appendChild(main);
                b.appendChild(wrap);
            } else if (isU) {
                h.appendChild(new MockEl('style', { textContent: '.u-panel{background:#fff}' }));
                const wrap = new MockEl('div', { id: 'wrapA' });
                wrap.appendChild(new MockEl('div', { id: 'main', textContent: 'U_MAIN_CONTENT' }));
                b.appendChild(wrap);
            } else if (isProfile) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main' });
                main.appendChild(new MockEl('style', { textContent: '#set-content{background:#ffffff}' }));
                main.appendChild(new MockEl('div', { id: 'set-wrap', textContent: 'PROFILE_CONTENT' }));
                wrap.appendChild(main);
                b.appendChild(wrap);
            } else if (isSearchResults) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                wrap.appendChild(new MockEl('div', { id: 'main', textContent: 'SEARCH_RESULTS_RPG' }));
                b.appendChild(wrap);
            } else if (isPollThread) {
                const isAfterVote = htmlStr.includes('POLL_VOTED_30');
                const makeTextNode = (txt) => ({
                    nodeType: 3,
                    nodeValue: txt,
                    parentNode: null,
                    get textContent() { return this.nodeValue; },
                    remove() {
                        if (this.parentNode) {
                            const idx = this.parentNode.childNodes.indexOf(this);
                            if (idx >= 0) this.parentNode.childNodes.splice(idx, 1);
                            this.parentNode = null;
                        }
                    }
                });
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main' });
                const form = new MockEl('form', { attrs: { action: 'job.php?action=vote', method: 'post', name: 'vote' } });
                const verifyIn = new MockEl('input', { attrs: { type: 'hidden', name: 'verify', value: '7d434c5f' } });
                verifyIn.name = 'verify'; verifyIn.type = 'hidden'; verifyIn.value = '7d434c5f';
                form.appendChild(verifyIn);
                const tt2 = new MockEl('div', { className: 'tt2' });
                const table = new MockEl('table');
                const tbody = new MockEl('tbody');
                const headTr = new MockEl('tr');
                const headTh = new MockEl('th', { className: 'h', attrs: { colspan: '2' } });
                const frSpan = new MockEl('span', { className: 'fr' });
                frSpan.appendChild(new MockEl('a', { attrs: { href: 'read.php?fid-9-tid-3028931-viewvoter-yes.html' }, textContent: '查看投票的会员' }));
                headTh.appendChild(frSpan);
                headTh.appendChild(makeTextNode('总共有'));
                headTh.appendChild(new MockEl('b', { textContent: isAfterVote ? '45' : '44' }));
                headTh.appendChild(makeTextNode('人参与本次投票'));
                headTr.appendChild(headTh);
                tbody.appendChild(headTr);

                const pollItems = [
                    { id: '0', label: '钱', votes: isAfterVote ? 30 : 29, width: '322', voter: '会员A' },
                    { id: '1', label: '工作', votes: 3, width: '33' },
                    { id: '2', label: '感情', votes: 0, width: '0' },
                    { id: '3', label: '未来', votes: 12, width: '133' }
                ];
                for (const item of pollItems) {
                    const tr = new MockEl('tr');
                    const th = new MockEl('th', { attrs: { width: '40%' } });
                    const radio = new MockEl('input', { attrs: { type: 'radio', value: item.id, name: 'voteid[]', onclick: 'checkVote(this)' } });
                    radio.name = 'voteid[]'; radio.type = 'radio'; radio.value = item.id; radio.checked = false;
                    th.appendChild(radio);
                    th.appendChild(makeTextNode(item.label));
                    const td = new MockEl('td');
                    const img = new MockEl('img', { attrs: { src: 'images/colorImagination/tab-two.gif', width: item.width, height: '15' } });
                    td.appendChild(img);
                    td.appendChild(makeTextNode(`\u00a0${item.votes}\u00a0票`));
                    if (item.voter) {
                        td.appendChild(new MockEl('a', { attrs: { href: 'u.php?action-show-uid-1.html' }, textContent: item.voter }));
                    }
                    tr.appendChild(th);
                    tr.appendChild(td);
                    tbody.appendChild(tr);
                }

                const footTr = new MockEl('tr');
                footTr.appendChild(new MockEl('th', { className: 'tr4 s3' }));
                const footTd = new MockEl('td', { className: 'tr4' });
                const footDiv = new MockEl('div');
                const tidIn = new MockEl('input', { attrs: { type: 'hidden', name: 'tid', value: '3028931' } });
                tidIn.name = 'tid'; tidIn.type = 'hidden'; tidIn.value = '3028931';
                const voteSubmit = new MockEl('input', { className: 'btn', attrs: { type: 'submit', value: '提 交' } });
                voteSubmit.type = 'submit'; voteSubmit.value = '提 交';
                footDiv.appendChild(tidIn);
                footDiv.appendChild(makeTextNode('\u00a0\u00a0'));
                footDiv.appendChild(voteSubmit);
                footTd.appendChild(footDiv);
                footTr.appendChild(footTd);
                tbody.appendChild(footTr);

                table.appendChild(tbody);
                tt2.appendChild(table);
                form.appendChild(tt2);
                main.appendChild(form);
                wrap.appendChild(main);
                b.appendChild(wrap);
            } else if (isUnlocked) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                wrap.appendChild(new MockEl('div', { id: 'main', textContent: 'UNLOCKED_LINK_2535702' }));
                b.appendChild(wrap);
            } else if (isReplied || isDirect302) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main', textContent: isDirect302 ? 'DIRECT_302_REPLY' : 'REPLIED_FLOOR_2535702' });
                const anchorA = new MockEl('a', { attrs: { name: 'a' } });
                anchorA.scrollIntoView = () => scrollLog.push(['anchor', 'a']);
                main.appendChild(anchorA);
                if (isReplied) {
                    const qrForm = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
                    const qrTa = new MockEl('textarea', { attrs: { name: 'atc_content' } });
                    qrTa.name = 'atc_content'; qrTa.value = '';
                    const qrSubmit = new MockEl('input', { attrs: { type: 'submit', name: 'Submit', value: ' 提 交 ' } });
                    qrSubmit.name = 'Submit'; qrSubmit.type = 'submit'; qrSubmit.value = ' 提 交 ';
                    qrForm.appendChild(qrTa);
                    qrForm.appendChild(qrSubmit);
                    main.appendChild(qrForm);
                }
                wrap.appendChild(main);
                b.appendChild(wrap);
            } else if (isNewTopic) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                wrap.appendChild(new MockEl('div', { id: 'main', textContent: 'NEW_TOPIC_998877' }));
                b.appendChild(wrap);
            } else if (isDupErr) {
                const wrap = new MockEl('div', { id: 'wrapA' });
                wrap.appendChild(new MockEl('div', { id: 'main', textContent: '您已经购买此帖.请不要重复!' }));
                b.appendChild(wrap);
            } else {
                const wrap = new MockEl('div', { id: 'wrapA' });
                const main = new MockEl('div', { id: 'main', textContent: 'FID9_CONTENT' });
                const menuShow = new MockEl('div', { id: 'menu_show' });
                menuShow.appendChild(new MockEl('script', { textContent: 'document.write("<img src=\\"images/post/smile/smallface/face077.gif\\">");' }));
                main.appendChild(menuShow);
                main.appendChild(new MockEl('script', { textContent: '$.noConflict();' }));
                main.appendChild(new MockEl('script', { textContent: 'window.__CF$cv$params={r:"x"};window.__spCfRan=true;' }));
                main.appendChild(new MockEl('script', { textContent: 'window.onunload = function(){ window.__spSavedDraft = 1; };' }));
                main.appendChild(new MockEl('script', { textContent: 'var fid = 9;' }));
                main.appendChild(new MockEl('script', { textContent: 'const pm = 1;' }));
                main.appendChild(new MockEl('script', { textContent: 'window.onload = function(){ window.__spLoadFired = true; };' }));
                const widgetBox = new MockEl('div', { id: 'index_widget' });
                widgetBox.appendChild(new MockEl('script', { attrs: { src: 'data/bbscache/index_widget.js' } }));
                main.appendChild(widgetBox);
                wrap.appendChild(main);
                b.appendChild(wrap);
            }
            return {
                title: isSlow ? '慢挂件页 - 南+' : isPostEditor ? '发表新帖 - 南+' : (isPollThread ? (htmlStr.includes('POLL_VOTED_30') ? '投票帖(已投) - 南+' : '投票帖 - 南+') : (isU ? '用户中心 - 南+' : (isProfile ? '设置中心 - 南+' : (isSearchResults ? '搜索结果: RPG - 南+' : (isReplied ? '已回复帖子 - 南+' : (isDirect302 ? '302直达回复 - 南+' : (isNewTopic ? '全新主题998877 - 南+' : (isUnlocked ? '已解锁帖子 - 南+' : (isDupErr ? '您已经购买此帖 - 南+' : '茶馆 - 南+'))))))))),
                head: h,
                body: b,
                createElement: (t) => new MockEl(t),
                getElementById: (id) => b.querySelector('#' + id),
                querySelector: (sel) => h.querySelector(sel) || b.querySelector(sel),
                querySelectorAll: (sel) => [...h.querySelectorAll(sel), ...b.querySelectorAll(sel)]
            };
        }
    }

    const doc = {
        readyState: 'loading',
        title: '南+ 首页',
        documentElement: htmlEl,
        head: headEl,
        body: bodyEl,
        styleSheets: [],
        createElement: (t) => new MockEl(t),
        createDocumentFragment: () => new MockEl('#FRAGMENT'),
        adoptNode: (n) => n,
        getElementById: (id) => htmlEl.querySelector('#' + id),
        querySelector: (sel) => htmlEl.querySelector(sel),
        querySelectorAll: (sel) => htmlEl.querySelectorAll(sel),
        addEventListener: (t, fn, opts) => {
            if (!docListeners[t]) docListeners[t] = [];
            docListeners[t].push(fn);
            if (opts === true || (opts && opts.capture === true)) {
                if (!docCaptureListeners[t]) docCaptureListeners[t] = [];
                docCaptureListeners[t].push(fn);
            }
        }
    };

    const win = {
        location: locObj,
        onpagehide: null,
        scrollY: 120,
        scrollTo: (x, y) => scrollLog.push([x, y]),
        history: {
            replaceState: (_s, _t, url) => {
                if (url) {
                    const u = new URL(url, locObj.origin);
                    locObj.href = u.href;
                    locObj.pathname = u.pathname;
                    locObj.search = u.search;
                }
            },
            pushState: (state, _t, url) => {
                pushedHistory.push({ state, url });
                const u = new URL(url, locObj.origin);
                locObj.href = u.href;
                locObj.pathname = u.pathname;
                locObj.search = u.search;
            }
        },
        localStorage: { getItem: () => null, setItem: () => {} },
        matchMedia: () => ({ matches: true, addEventListener: () => {} }),
        addEventListener: (t, fn) => { if (!winListeners[t]) winListeners[t] = []; winListeners[t].push(fn); }
    };

    async function mockFetch(urlStr, opts = {}) {
        fetchLog.push(opts && opts.method === 'POST' ? `POST:${urlStr}:${opts.body}` : urlStr);
        let bodyText = '<html><head></head><body>FID9_PAGE</body></html>';
        let respUrl = urlStr.split('#')[0];
        if (urlStr.includes('tid-777')) {
            bodyText = '<html><head></head><body>SLOW_WIDGET_MARKER<div id="slow_widget_box"><script src="data/slow_widget.php"></script></div></body></html>';
        } else if (urlStr.includes('slow_widget.php')) {
            await new Promise((r) => setTimeout(r, 60));
            bodyText = 'window.__spSlowWidgetRan = 1;';
        } else if (urlStr.includes('search.php') && opts && opts.method === 'POST') {
            respUrl = 'https://www.spring-plus.net/search.php?step=2&sid=99';
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">SEARCH_RESULTS_RPG</div></div></body></html>';
        } else if (urlStr.includes('post.php') && opts && opts.method === 'POST') {
            const payload = String(opts.body || '');
            if (payload.includes('err=flood')) {
                bodyText = '<html><head><title>提示信息</title></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>灌水预防机制已经打开，在 15 秒内不能发帖<br><input type="button" value="返回上一页" onclick="javascript:history.go(-1);"></center></td></tr></table></div></div></div></body></html>';
            } else if (payload.includes('err=captcha')) {
                bodyText = '<html><head><title>提示信息</title></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>验证码不正确，请重新输入<br><input type="button" value="返回上一页" onclick="javascript:history.go(-1);"></center></td></tr></table></div></div></div></body></html>';
            } else if (payload.includes('audit=1')) {
                bodyText = '<html><head><meta http-equiv="refresh" content="2;url=thread.php?fid=9"></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>发帖完毕，您的帖子需要审核后才能显示<br><a href="thread.php?fid=9">如果您的浏览器没有自动跳转,请点击这里</a></center></td></tr></table></div></div></div></body></html>';
            } else if (payload.includes('direct302=1')) {
                respUrl = 'https://www.spring-plus.net/read.php?tid=3030001&page=e#a';
                bodyText = '<html><head></head><body><div id="wrapA"><div id="main">DIRECT_302_REPLY</div></div></body></html>';
            } else if (payload.includes('action=new')) {
                bodyText = '<html><head><style>' + 'a{color:#000}'.repeat(400) + '</style><meta http-equiv="refresh" content="2;url=http://spring-plus.net/read.php?tid=998877"></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>发帖完毕<br><a href="read.php?tid=998877">如果您的浏览器没有自动跳转,请点击这里</a></center></td></tr></table></div></div></div></body></html>';
            } else {
                // Include >4KB inline <style> before <meta refresh> to verify extended head scan!
                bodyText = '<html><head><style>' + 'body{background:#fff}'.repeat(260) + '</style><meta http-equiv="refresh" content="2;url=read.php?tid=2535702&page=e#a"></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>回复完毕<br><a href="read.php?tid=2535702&page=e#a">如果您的浏览器没有自动跳转,请点击这里</a></center></td></tr></table></div></div></div></body></html>';
            }
        } else if (urlStr.includes('tid=2535702') && urlStr.includes('page=e')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">REPLIED_FLOOR_2535702</div></div></body></html>';
        } else if (urlStr.includes('tid=998877')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">NEW_TOPIC_998877</div></div></body></html>';
        } else if (urlStr.includes('wind_c_editor.js')) {
            bodyText = `window.WYSIWYD = function(m){ this._editMode = m; };
            window.WYSIWYD.prototype.initIframe = function() {
                var ta = document.getElementById('textarea');
                if (!ta || !ta.parentNode) return null;
                var area = document.createElement('div');
                area.id = 'htmlarea';
                area.className = 'htmlarea';
                var ifr = document.createElement('iframe');
                ifr.name = 'iframe';
                var iHtml = document.createElement('html');
                var iHead = document.createElement('head');
                var iBody = document.createElement('body');
                iHtml.appendChild(iHead);
                iHtml.appendChild(iBody);
                ifr.contentDocument = {
                    documentElement: iHtml, head: iHead, body: iBody,
                    createElement: function(t){ return document.createElement(t); },
                    getElementById: function(id){ return iHtml.querySelector('#' + id); }
                };
                area.appendChild(ifr);
                ta.parentNode.insertBefore(area, ta);
                this._iframe = ifr;
                return ifr;
            };
            window.WYSIWYD.prototype.init = function() {
                if (this._editMode === 'wysiwyg') this.initIframe();
            };`;
        } else if (urlStr.includes('post.php') && urlStr.includes('wysiwyg=1')) {
            bodyText = '<html><head><script>var postminchars = parseInt("0"); var postmaxchars = parseInt("50000");</script></head><body>POST_EDITOR_MARKER POST_DEFAULT_WYSIWYG</body></html>';
        } else if (urlStr.includes('post.php')) {
            bodyText = '<html><head><script>var postminchars = parseInt("10"); var postmaxchars = parseInt("100");</script></head><body>POST_EDITOR_MARKER</body></html>';
        } else if (urlStr.includes('index_widget.js')) {
            bodyText = 'document.write("<div class=\\"w-item\\">WIDGET_LOADED</div>");';
        } else if (urlStr.includes('u.php')) {
            bodyText = '<html><head><style>.u-panel{background:#fff}</style></head><body>U_PAGE_MARKER</body></html>';
        } else if (urlStr.includes('profile.php')) {
            bodyText = '<html><head></head><body>PROFILE_BODY_STYLE_MARKER</body></html>';
        } else if (urlStr.includes('goto-previous')) {
            respUrl = 'https://www.spring-plus.net/read.php?tid=3029125';
            bodyText = '<html><head></head><body>PREV_TOPIC_3029125</body></html>';
        } else if (urlStr.includes('goto-next')) {
            bodyText = '<html><head><meta http-equiv="refresh" content="0; url=\'read.php?tid=3029127\'"></head><body>Redirecting...</body></html>';
        } else if (urlStr.includes('tid=3029127')) {
            bodyText = '<html><head></head><body>NEXT_TOPIC_3029127</body></html>';
        } else if (urlStr.includes('action=vote') && opts && opts.method === 'POST') {
            const payload = String(opts.body || '');
            if (payload.includes('dupvote=1')) {
                bodyText = '<html><head><title>提示信息</title></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>您已经投过票了<br><input type="button" value="返回上一页" onclick="javascript:history.go(-1);"></center></td></tr></table></div></div></div></body></html>';
            } else {
                bodyText = '<html><head><meta http-equiv="refresh" content="2;url=read.php?tid=3028931&voted=1"></head><body><div id="wrapA"><div id="main"><div class="t"><table><tr><td class="f_one"><center>投票成功<br><a href="read.php?tid=3028931&voted=1">如果您的浏览器没有自动跳转,请点击这里</a></center></td></tr></table></div></div></div></body></html>';
            }
        } else if (urlStr.includes('3028931') && urlStr.includes('voted=1')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">POLL_THREAD_3028931 POLL_VOTED_30</div></div></body></html>';
        } else if (urlStr.includes('3028931')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">POLL_THREAD_3028931</div></div></body></html>';
        } else if (urlStr.includes('action=buytopic') && urlStr.includes('dup=1')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">DUP_BUY_ERR</div></div></body></html>';
        } else if (urlStr.includes('action=buytopic')) {
            bodyText = '<html><head><style>body{background:#ffffff;color:#555555}</style><meta http-equiv="refresh" content="2;url=read.php?tid=2535702"></head><body>操作完成 <a href="read.php?tid=2535702">如果您的浏览器没有自动跳转,请点击这里</a></body></html>';
        } else if (urlStr.includes('tid=2535702')) {
            bodyText = '<html><head></head><body><div id="wrapA"><div id="main">UNLOCKED_LINK_2535702</div></div></body></html>';
        }
        const buf = Buffer.from(bodyText, 'utf8');
        return {
            ok: true, status: 200, url: respUrl,
            headers: { get: () => 'text/html; charset=utf-8' },
            arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
        };
    }

    const sandbox = {
        console, setTimeout, clearTimeout, URL, URLSearchParams, TextDecoder, AbortController,
        DOMParser: MockDOMParser, fetch: mockFetch, document: doc, window: win,
        GM_getValue: (_k, d) => d, GM_setValue: () => {}, GM_addStyle: () => {},
        GM_registerMenuCommand: () => 1, GM_unregisterMenuCommand: () => {}
    };

    // Simulate PHPWind global singletons created on initial load by /js/global.js & /js/pw_ajax.js
    const pwReadMenu = new MockEl('div', { className: 'menu' });
    pwReadMenu.innerHTML = '<div id="buttons">stale</div><div id="showface">stale</div>';
    pwReadMenu.style.display = '';
    bodyEl.insertBefore(pwReadMenu, bodyEl.firstChild);
    win.read = { menu: pwReadMenu, obj: linkFid9, pid: 'old_menu', t: 0 };
    win.ajax = { request: { iframe: new MockEl('iframe', { id: 'ajaxiframe' }) }, recall: () => {}, last: Date.now(), t: null, time: null };
    win.openmenu = { td_old: 'menu_old' };
    doc.onkeydown = () => {};

    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: builtScriptPath });
    // Early document-start unload shim must redirect initial post.js:209 window.onunload -> window.onpagehide
    const initPostUnloadFn = function () {};
    win.onunload = initPostUnloadFn;
    assert.strictEqual(win.__spUnloadShim, true, 'early unload compat shim installed at document-start');
    assert.strictEqual(win.onpagehide, initPostUnloadFn, 'initial post.js:209 window.onunload redirected to window.onpagehide');
    win.onunload = null;
    assert.strictEqual(win.onpagehide, null, 'clearing window.onunload clears forwarded window.onpagehide');
    doc.readyState = 'interactive';
    (docListeners.DOMContentLoaded || []).forEach((fn) => fn());

    // A. Safety exclusions
    for (const badLink of [linkPostSubmit, linkQuit, linkBlank, linkOnclick, linkExt, linkJobDownload, linkJobFavor, linkHackApply, linkUFavorDel]) {
        let prevented = false;
        (docListeners.click || []).forEach((fn) => fn({ target: badLink, button: 0, defaultPrevented: false, preventDefault() { prevented = true; } }));
        assert.strictEqual(prevented, false, `Excluded link ${badLink.getAttribute('href')} must NOT be intercepted`);
    }

    // B. Ctrl+Click native new tab
    let ctrlPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkFid9, button: 0, ctrlKey: true, defaultPrevented: false, preventDefault() { ctrlPrevented = true; } }));
    assert.strictEqual(ctrlPrevented, false);

    // C. Normal click + script hydration (document.write slot rendering, body external script replay & window.onload flush!)
    let fid9Prevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkFid9, button: 0, defaultPrevented: false, preventDefault() { fid9Prevented = true; } }));
    assert.strictEqual(fid9Prevented, true);
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(fetchLog.length, 2, 'fetched fid-9 HTML + body external widget JS');
    assert.strictEqual(doc.title, '茶馆 - 南+');
    assert.strictEqual(mainStyleAppends, 1);
    assert.ok(executedScripts.some((c) => c === 'var fid = 9;'), 'var script ran globally');
    assert.ok(executedScripts.some((c) => c.includes('(function(){') && c.includes('const pm = 1;')), 'const/let wrapped in IIFE');
    const hydratedMenuShow = doc.getElementById('menu_show');
    assert.ok(hydratedMenuShow && hydratedMenuShow.textContent.includes('face077.gif'), 'document.write rendered smiles directly inside #menu_show slot!');
    const hydratedWidget = doc.getElementById('index_widget');
    assert.ok(hydratedWidget && hydratedWidget.textContent.includes('WIDGET_LOADED'), 'body external cache script rendered via document.write into #index_widget slot!');
    assert.strictEqual(sandbox.window.__spLoadFired, true, 'newly registered window.onload callback fired after Turbo hydration!');
    assert.strictEqual(sandbox.window.__spCfRan, undefined, 'Cloudflare __CF$cv$params one-time beacon skipped on Turbo swap');
    assert.strictEqual(typeof win.onpagehide, 'function', 'legacy post.js window.onunload safely upgraded to window.onpagehide');
    assert.strictEqual(win.onunload, null, 'window.onunload not triggered during Turbo hydration');
    assert.ok(!executedScripts.some((s) => s.trim() === '$.noConflict();'), 'bare $.noConflict() guarded to prevent undefined TypeError');
    assert.ok(executedScripts.some((s) => s.includes("typeof window.$==='function'")), '$.noConflict() rewritten with safe guard');
    assert.strictEqual(bodyEl.querySelectorAll('span[data-sp-script-slot]').length, 0, 'all temporary script slot spans cleaned up');
    // PHPWind global singletons MUST be re-attached & reset so 帖子浏览记录/版块浏览记录 (sendmsg) & [更多] (showDefault) stay working!
    assert.strictEqual(bodyEl.firstChild, pwReadMenu, 'read.menu re-attached as document.body.firstChild (preceding #menu_face!)');
    assert.strictEqual(pwReadMenu.isConnected, true, 'read.menu is connected in DOM after Turbo swap');
    assert.strictEqual(pwReadMenu.innerHTML, '', 'stale read.menu innerHTML cleared so post.js IsElement(buttons) stays accurate');
    assert.strictEqual(pwReadMenu.style.display, 'none', 'read.menu hidden after Turbo swap');
    assert.strictEqual(win.read.obj, null, 'read.obj reset');
    assert.strictEqual(win.ajax.request, null, 'ajax.request reset to null so AjaxObj recreates connected #ajaxiframe');
    assert.strictEqual(win.ajax.last, 0, 'ajax.last reset so immediate post-Turbo click is not throttled');
    assert.strictEqual(doc.onkeydown, null, 'stale document.onkeydown cleared across Turbo pages');

    // D. Hover prefetch -> instant cache hit
    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkU }));
    await new Promise((r) => setTimeout(r, 90));
    assert.strictEqual(fetchLog.length, 3);
    (docListeners.click || []).forEach((fn) => fn({ target: linkU, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    assert.strictEqual(fetchLog.length, 3, 'hover-prefetched click used 0 extra fetches');
    assert.strictEqual(htmlEl.getAttribute('data-sp-page'), 'fixed');

    // D2. Hovering message.php (opening marks PMs read) must NOT prefetch
    const linkMsg = new MockEl('a', { attrs: { href: 'message.php?action-read-mid-1.html' }, textContent: '短消息' });
    bodyEl.appendChild(linkMsg);
    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkMsg }));
    await new Promise((r) => setTimeout(r, 90));
    assert.strictEqual(fetchLog.length, 3, 'hover over message.php link does not prefetch (side effect: marks message read)');
    linkMsg.remove();

    // E. popstate restores cache & scrollY (and body widget JS is served from externalScriptCache -> 0 extra fetches!)
    locObj.href = 'https://www.spring-plus.net/thread.php?fid-9.html';
    locObj.pathname = '/thread.php';
    locObj.search = '?fid-9.html';
    (winListeners.popstate || []).forEach((fn) => fn({ state: { spTurbo: true, scrollY: 360 } }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(fetchLog.length, 3, 'Back nav hit BOTH page cache AND externalScriptCache (0 extra fetches)!');
    assert.ok(doc.getElementById('index_widget').textContent.includes('WIDGET_LOADED'), 'cached body widget JS re-executed cleanly on revisit!');
    assert.deepStrictEqual(scrollLog[scrollLog.length - 1], [0, 360]);

    // F. pointerdown head-start joins inflightPrefetch with 0 duplicate fetches
    const linkRead = new MockEl('a', { attrs: { href: 'read.php?tid-3028472.html' }, textContent: '测试帖' });
    bodyEl.appendChild(linkRead);
    (docListeners.pointerdown || []).forEach((fn) => fn({ target: linkRead, button: 0 }));
    (docListeners.click || []).forEach((fn) => fn({ target: linkRead, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(fetchLog.length, 4);

    // G. Same-URL click bypasses cache
    (docListeners.click || []).forEach((fn) => fn({ target: linkRead, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(fetchLog.length, 5);

    // H & I. Prev/Next topic via HTTP 302 and <meta refresh>
    (docListeners.click || []).forEach((fn) => fn({ target: linkPrevTopic, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=3029125');
    (docListeners.click || []).forEach((fn) => fn({ target: linkNextTopic, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=3029127');

    // J. plugin.php tasks & cross-page #hash preservation
    let tasksOk = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkTasks, button: 0, defaultPrevented: false, preventDefault() { tasksOk = true; } }));
    assert.strictEqual(tasksOk, true);
    await new Promise((r) => setTimeout(r, 30));
    const linkHash = new MockEl('a', { attrs: { href: 'read.php?tid=3029127#floor5' }, textContent: '楼层' });
    bodyEl.appendChild(linkHash);
    (docListeners.click || []).forEach((fn) => fn({ target: linkHash, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    assert.ok(locObj.href.endsWith('#floor5'));

    // K & L. In-place buytopic unlock + duplicate error page
    const buyBtn = new MockEl('input', { attrs: { type: 'button', value: '愿意购买,我买,我付钱', onclick: "location.href='job.php?action=buytopic&tid=2535702&pid=tpc&verify=8e7bf918'" } });
    buyBtn.value = '愿意购买,我买,我付钱';
    bodyEl.appendChild(buyBtn);
    win.scrollY = 640;
    let buyStopped = false;
    (docListeners.click || []).forEach((fn) => fn({ target: buyBtn, button: 0, defaultPrevented: false, preventDefault() {}, stopImmediatePropagation() { buyStopped = true; } }));
    assert.strictEqual(buyStopped, true);
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=2535702');
    assert.strictEqual(doc.title, '已解锁帖子 - 南+');
    assert.deepStrictEqual(scrollLog[scrollLog.length - 1], [0, 640]);

    const dupBuyBtn = new MockEl('input', { attrs: { type: 'button', value: '愿意购买,我买,我付钱', onclick: "location.href='job.php?action=buytopic&tid=2535702&dup=1'" } });
    dupBuyBtn.value = '愿意购买,我买,我付钱';
    bodyEl.appendChild(dupBuyBtn);
    (docListeners.click || []).forEach((fn) => fn({ target: dupBuyBtn, button: 0, defaultPrevented: false, preventDefault() {}, stopImmediatePropagation() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(doc.title, '您已经购买此帖 - 南+');

    // M. u.php 回复 / 收藏 tabs
    for (const uTab of [linkUReply, linkUReply2, linkUFavor]) {
        let ok = false;
        (docListeners.click || []).forEach((fn) => fn({ target: uTab, button: 0, defaultPrevented: false, preventDefault() { ok = true; } }));
        assert.strictEqual(ok, true, `u.php tab ${uTab.getAttribute('href')} intercepted`);
        await new Promise((r) => setTimeout(r, 20));
        assert.strictEqual(htmlEl.getAttribute('data-sp-page'), 'fixed');
    }

    // N. profile.php lifts body-embedded <style> into <head> before swap
    (docListeners.click || []).forEach((fn) => fn({ target: linkProfile, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    assert.strictEqual(doc.title, '设置中心 - 南+');
    assert.ok(headEl.querySelectorAll('style[data-sp-site-style="1"]').some((s) => s.textContent.includes('#set-content')));
    assert.strictEqual(bodyEl.querySelectorAll('style').length, 0);
    assert.strictEqual(mainStyleAppends, 1);

    // O. Submitting search.php POST form runs via Turbo with 0ms white flash, while non-search/non-post forms stay native!
    const searchForm = new MockEl('form', { attrs: { action: 'search.php', method: 'post' } });
    const kwInput = new MockEl('input', { attrs: { type: 'text', name: 'keyword', value: 'RPG' } });
    kwInput.name = 'keyword'; kwInput.type = 'text'; kwInput.value = 'RPG';
    const stepInput = new MockEl('input', { attrs: { type: 'hidden', name: 'step', value: '2' } });
    stepInput.name = 'step'; stepInput.type = 'hidden'; stepInput.value = '2';
    searchForm.appendChild(kwInput);
    searchForm.appendChild(stepInput);
    bodyEl.appendChild(searchForm);

    let searchSubmitPrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: searchForm, defaultPrevented: false, preventDefault() { searchSubmitPrevented = true; } }));
    assert.strictEqual(searchSubmitPrevented, true, 'search.php form submit MUST be Turbo-intercepted');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(doc.title, '搜索结果: RPG - 南+', 'search POST results swapped in-place with zero flash');
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/search.php?step=2&sid=99');
    assert.strictEqual(htmlEl.getAttribute('data-sp-path'), 'search');
    assert.ok(fetchLog.some((x) => x.includes('POST:') && x.includes('keyword=RPG')), 'POST body serialized form fields accurately');
    assert.strictEqual(mainStyleAppends, 1, 'Main dark stylesheet STILL untouched after search submit!');

    // Unrelated POST forms (e.g. profile.php) and preview/target=_blank post.php forms MUST stay native
    const profileForm = new MockEl('form', { attrs: { action: 'profile.php', method: 'post' } });
    let profilePrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: profileForm, defaultPrevented: false, preventDefault() { profilePrevented = true; } }));
    assert.strictEqual(profilePrevented, false, 'profile.php form MUST NOT be intercepted');

    const previewPostForm = new MockEl('form', { attrs: { action: 'post.php?action=preview', method: 'post' } });
    let previewPrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: previewPostForm, defaultPrevented: false, preventDefault() { previewPrevented = true; } }));
    assert.strictEqual(previewPrevented, false, 'post.php?action=preview MUST NOT be intercepted');

    const blankPostForm = new MockEl('form', { attrs: { action: 'post.php?', method: 'post', target: '_blank' } });
    let blankPostPrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: blankPostForm, defaultPrevented: false, preventDefault() { blankPostPrevented = true; } }));
    assert.strictEqual(blankPostPrevented, false, 'post.php target=_blank MUST NOT be intercepted');

    // O2. Quick Reply POST on read.php: zero-flash submit, skips 2s meta-refresh (even after >4KB <style>), scrolls to #a!
    (docListeners.click || []).forEach((fn) => fn({ target: new MockEl('a', { attrs: { href: 'read.php?tid=2535702' } }), button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    const replyForm = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post', enctype: 'multipart/form-data' } });
    const replyAct = new MockEl('input', { attrs: { type: 'hidden', name: 'action', value: 'reply' } });
    replyAct.name = 'action'; replyAct.type = 'hidden'; replyAct.value = 'reply';
    const replyStep = new MockEl('input', { attrs: { type: 'hidden', name: 'step', value: '2' } });
    replyStep.name = 'step'; replyStep.type = 'hidden'; replyStep.value = '2';
    const replyTa = new MockEl('textarea', { attrs: { name: 'atc_content', onkeydown: 'quickpost(event)' } });
    replyTa.name = 'atc_content'; replyTa.value = '感谢大佬分享！';
    const replyBtn = new MockEl('input', { attrs: { type: 'submit', name: 'Submit', value: ' 提 交 ' } });
    replyBtn.name = 'Submit'; replyBtn.type = 'submit'; replyBtn.value = ' 提 交 ';
    replyForm.appendChild(replyAct);
    replyForm.appendChild(replyStep);
    replyForm.appendChild(replyTa);
    replyForm.appendChild(replyBtn);
    bodyEl.appendChild(replyForm);

    // Client-side checkpost failure (e.defaultPrevented = true) MUST NOT submit
    const fetchesBeforeBlocked = fetchLog.length;
    (docListeners.submit || []).forEach((fn) => fn({ target: replyForm, submitter: replyBtn, defaultPrevented: true, preventDefault() {} }));
    assert.strictEqual(fetchLog.length, fetchesBeforeBlocked, 'failed checkpost (defaultPrevented=true) skips Turbo post submit');

    // Ctrl+Enter shortcut in textarea is captured and routed to requestSubmit(submitBtn) instead of raw form.submit()
    let reqSubmitBtn = null;
    replyForm.requestSubmit = (b) => { reqSubmitBtn = b; };
    let quickKeyStopped = false;
    (docCaptureListeners.keydown || []).forEach((fn) => fn({
        target: replyTa, key: 'Enter', keyCode: 13, ctrlKey: true, defaultPrevented: false, isComposing: false,
        preventDefault() {}, stopImmediatePropagation() { quickKeyStopped = true; }
    }));
    assert.strictEqual(quickKeyStopped, true, 'Ctrl+Enter in reply textarea stops native quickpost form.submit()');
    assert.strictEqual(reqSubmitBtn, replyBtn, 'Ctrl+Enter delegates to form.requestSubmit(Submit) so checkpost + Turbo run');

    // Server error (e.g. 灌水限制) MUST keep user draft intact, unlock Submit, restore multipart/form-data, reset main-world cnt=0 & show notice!
    const errFlag = new MockEl('input', { attrs: { type: 'hidden', name: 'err', value: 'flood' } });
    errFlag.name = 'err'; errFlag.type = 'hidden'; errFlag.value = 'flood';
    const fileInput = new MockEl('input', { attrs: { type: 'file', name: 'attachment_1' } });
    fileInput.name = 'attachment_1'; fileInput.type = 'file';
    replyForm.appendChild(errFlag);
    replyForm.appendChild(fileInput);
    // Simulate checkpost side effects right before bubble listener: cnt=1, Submit.disabled=true, encoding mutated
    win.cnt = 1;
    replyBtn.disabled = true;
    replyForm.encoding = 'application/x-www-form-urlencoded';
    let floodPrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: replyForm, submitter: replyBtn, defaultPrevented: false, preventDefault() { floodPrevented = true; } }));
    assert.strictEqual(floodPrevented, true, 'post.php reply form submit MUST be Turbo-intercepted');
    assert.strictEqual(replyBtn.value, '回复中...', 'reply submit button immediately shows 回复中...');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(replyForm.isConnected, true, 'server flood error keeps reply form & user draft intact!');
    assert.strictEqual(replyTa.value, '感谢大佬分享！', 'typed reply text is 100% preserved on server error');
    assert.strictEqual(replyBtn.disabled, false, 'Submit button unlocked after server error despite checkpost disabling it');
    assert.strictEqual(replyBtn.value, ' 提 交 ', 'Submit button label restored after server error');
    assert.strictEqual(replyForm.encoding, 'multipart/form-data', 'form.encoding restored to multipart/form-data for attachments');
    assert.strictEqual(win.cnt, 0, 'main-world window.cnt reset to 0 so user can retry immediately');
    const floodNotice = doc.getElementById('sp-turbo-notice');
    assert.ok(floodNotice && floodNotice.getAttribute('data-sp-level') === 'error', 'error toast shown for flood control');
    assert.ok(floodNotice.textContent.includes('15 秒内不能发帖'), 'toast shows exact PHPWind server error message');

    // Captcha error refreshes ck.php image
    const ckImg = new MockEl('img', { attrs: { src: 'ck.php?nowtime=100' } });
    replyForm.appendChild(ckImg);
    errFlag.value = 'captcha';
    (docListeners.submit || []).forEach((fn) => fn({ target: replyForm, submitter: replyBtn, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.ok(ckImg.src.includes('ck.php?nowtime=') && !ckImg.src.endsWith('=100'), 'captcha error automatically refreshes ck.php image');

    // Successful quick reply on last page: skips 2s wait, swaps in-place (replaceState, no duplicate history), scrolls to #a!
    errFlag.remove();
    const historyLenBeforeReply = pushedHistory.length;
    (docListeners.submit || []).forEach((fn) => fn({ target: replyForm, submitter: replyBtn, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 50));
    assert.strictEqual(doc.title, '已回复帖子 - 南+', 'quick reply swapped cleanly to fresh thread page');
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=2535702&page=e#a', 'quick reply URL preserves #a anchor');
    assert.strictEqual(pushedHistory.length, historyLenBeforeReply, 'same-thread last-page quick reply uses replaceState (no duplicate history)');
    assert.deepStrictEqual(scrollLog[scrollLog.length - 1], ['anchor', 'a'], 'quick reply scrolls smoothly to #a anchor');
    assert.strictEqual(mainStyleAppends, 1, 'Main dark stylesheet STILL untouched after quick reply!');
    // read.php quick reply without native checklength link gets a live .sp-wc-pill beside Submit!
    const qrPill = doc.querySelector('.sp-wc-pill[data-sp-word-check="1"]');
    const qrLiveTa = doc.querySelector('textarea[name="atc_content"]');
    assert.ok(qrPill && qrPill.textContent === '字数检查', 'read.php quick reply mounts live .sp-wc-pill when no native checklength link exists');
    qrLiveTa.value = '回帖测试';
    (qrLiveTa._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(qrPill.textContent, '字数 4 · 12/50000B', 'read.php quick reply .sp-wc-pill live-counts chars & UTF-8 bytes');

    // Direct HTTP 302 reply swaps in 1 fetch with 0 extra roundtrips
    const directForm = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
    const directFlag = new MockEl('input', { attrs: { type: 'hidden', name: 'direct302', value: '1' } });
    directFlag.name = 'direct302'; directFlag.type = 'hidden'; directFlag.value = '1';
    directForm.appendChild(directFlag);
    bodyEl.appendChild(directForm);
    const fetchesBeforeDirect = fetchLog.length;
    (docListeners.submit || []).forEach((fn) => fn({ target: directForm, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(fetchLog.length, fetchesBeforeDirect + 1, 'HTTP 302 post.php response swaps directly with 0 extra fetches');
    assert.strictEqual(doc.title, '302直达回复 - 南+');

    // P. Navigate back to index.php and verify 4-column dynamic summary widget link (target="_blank" + //spring-plus.net apex host on www.spring-plus.net) uses zero-flash Turbo!
    const linkHome = new MockEl('a', { attrs: { href: 'index.php' }, textContent: '首页' });
    bodyEl.appendChild(linkHome);
    (docListeners.click || []).forEach((fn) => fn({ target: linkHome, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(htmlEl.getAttribute('data-sp-path'), 'index', 'returning to index.php sets data-sp-path="index"');
    const summaryCard2 = new MockEl('div', { className: 't' });
    const summaryTd2 = new MockEl('td', { className: 'tal y-style e' });
    const linkIndexSummary2 = new MockEl('a', { attrs: { href: '//spring-plus.net/read.php?tid=3029716', target: '_blank' }, textContent: '最新讨论帖' });
    summaryTd2.appendChild(linkIndexSummary2);
    summaryCard2.appendChild(summaryTd2);
    doc.getElementById('main').appendChild(summaryCard2);
    let summaryPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkIndexSummary2, button: 0, defaultPrevented: false, preventDefault() { summaryPrevented = true; } }));
    assert.strictEqual(summaryPrevented, true, 'index 4-column summary widget target="_blank" read.php link MUST use zero-flash Turbo!');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=3029716', 'protocol-relative apex host normalized to current www host cleanly');

    // Q. post.php (新帖 / 投票) opens via zero-flash Turbo, hydrates wind_c_editor.js, resets WYSIWYD when leaving to read.php, and replays from cache on revisit!
    win.newAtt = { aid: 3 };
    win.color_picker_div = new MockEl('div');
    let postNavPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkPost, button: 0, defaultPrevented: false, preventDefault() { postNavPrevented = true; } }));
    assert.strictEqual(postNavPrevented, true, 'post.php?fid-9.html (新帖) MUST use zero-flash Turbo');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(doc.title, '发表新帖 - 南+');
    assert.strictEqual(typeof win.WYSIWYD, 'function', 'wind_c_editor.js defined WYSIWYD on post.php');
    assert.strictEqual(win.editor && win.editor._editMode, 'textmode', 'post.php initialized window.editor');
    assert.strictEqual(win.newAtt.aid, 0, 'newAtt.aid reset to 0 on Turbo swap');
    assert.strictEqual(win.color_picker_div, false, 'color_picker_div reset to false on Turbo swap');
    const titleWrapEl = doc.querySelector('.input');
    assert.strictEqual(titleWrapEl && titleWrapEl.getAttribute('data-sp-title-wrap'), '1', 'post.php sibling title wrapper marked to strip 540px double box');
    assert.strictEqual(titleWrapEl && titleWrapEl.parentNode.getAttribute('data-sp-title-row'), '1', 'post.php title row height unblocked');
    const edBreakEl = doc.querySelector('#editor-button .sp-ed-break');
    assert.ok(edBreakEl, 'post.php toolbar inserts .sp-ed-break before #wy_bold for clean 2-row grouping');
    assert.strictEqual(edBreakEl.parentNode.childNodes[edBreakEl.parentNode.childNodes.indexOf(edBreakEl) + 1].id, 'wy_bold', '.sp-ed-break sits directly before #wy_bold');

    // Q1b. Word-count enhancement on post.php: live UTF-8 byte & char count (parsed from page postminchars=10/postmaxchars=100),
    //      title badge, non-blocking checklength click (no native alert!), and WYSIWYG iframe live reading!
    const wcBtn = doc.getElementById('editor-tool').querySelector('a');
    const titleWcBadge = doc.querySelector('.sp-title-wc');
    const postTa = doc.getElementById('textarea');
    const postTitleInput = doc.querySelector('input[name="atc_title"]');
    assert.ok(wcBtn && wcBtn.getAttribute('data-sp-word-check') === '1', 'post.php #editor-tool 字数检查 upgraded with data-sp-word-check');
    assert.ok(titleWcBadge && titleWcBadge.textContent === '0/100 字', 'post.php title row mounts live .sp-title-wc badge');

    // Under-min check (<10 bytes)
    postTa.value = '你好'; // 2 chars, 6 UTF-8 bytes (< 10 min)
    (postTa._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(wcBtn.textContent, '字数不足 · 6/10B', 'live pill flags under-min bytes using board postminchars=10');
    assert.strictEqual(wcBtn.getAttribute('data-sp-count-state'), 'error');

    // Within-range check + title count + click replaces native alert with sleek #sp-turbo-notice!
    postTitleInput.value = '深色模式测试标题'; // 8 chars, 24 bytes
    (postTitleInput._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(titleWcBadge.textContent, '8/100 字');
    postTa.value = '你好世界\nA&B'; // 8 chars (7 non-space, 2 lines), CRLF+escape -> 你好世界(12)+\r\n(2)+A(1)+&amp;(5)+B(1) = 21 bytes
    (postTa._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(wcBtn.textContent, '字数 8 · 21/100B', 'live pill computes exact PHPWind CRLF+escaped UTF-8 byte length');
    assert.strictEqual(wcBtn.getAttribute('data-sp-count-state'), null);

    let wcAlertCalled = false;
    win.alert = () => { wcAlertCalled = true; };
    let wcStopped = false;
    (docCaptureListeners.click || []).forEach((fn) => fn({
        target: wcBtn, button: 0, defaultPrevented: false,
        preventDefault() {}, stopImmediatePropagation() { wcStopped = true; }
    }));
    assert.strictEqual(wcStopped, true, 'clicking 字数检查 stops native onclick checklength alert');
    assert.strictEqual(wcAlertCalled, false, 'window.alert is NEVER triggered by 字数检查');
    const wcNotice = doc.getElementById('sp-turbo-notice');
    assert.ok(wcNotice && wcNotice.getAttribute('data-sp-level') === 'success', '字数检查 opens non-blocking success notice');
    assert.ok(wcNotice.textContent.includes('8 字（去空白 7 字，2 行）') && wcNotice.textContent.includes('21 / 100 字节') && wcNotice.textContent.includes('剩余 79 字节'), 'notice shows full content stats & remaining bytes');
    assert.ok(wcNotice.textContent.includes('标题：8 / 100 字 · 24 / 300 字节'), 'notice includes title stats');

    // Over-max check (>100 bytes)
    postTa.value = '测'.repeat(40); // 40 chars, 120 UTF-8 bytes > 100
    (postTa._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(wcBtn.textContent, '字数超限 · 120/100B', 'over-max triggers error state on pill');
    assert.strictEqual(wcBtn.getAttribute('data-sp-count-state'), 'error');
    (docCaptureListeners.click || []).forEach((fn) => fn({ target: wcBtn, button: 0, defaultPrevented: false, preventDefault() {}, stopImmediatePropagation() {} }));
    const wcOverNotice = doc.getElementById('sp-turbo-notice');
    assert.ok(wcOverNotice && wcOverNotice.getAttribute('data-sp-level') === 'error' && wcOverNotice.textContent.includes('超出 20 字节'), 'over-max click shows error notice with excess bytes');

    // Over-limit title check (>300 UTF-8 bytes)
    postTitleInput.value = '标'.repeat(101); // 101 chars, 303 bytes
    (postTitleInput._listeners.change || []).forEach((fn) => fn());
    assert.strictEqual(titleWcBadge.getAttribute('data-sp-count-state'), 'error', 'title badge flags >100 chars / >300 bytes as error');
    assert.ok(titleWcBadge.textContent.includes('303/300B 超限'));

    // Q2. Clicking #wy_htmlmode ("所见即所得") MUST darken the dynamically created WYSIWYG iframe
    //     even though wind_c_editor.js calls stopPropagation() (blocking all bubble-phase document click listeners)!
    const htmlModeTab = doc.getElementById('wy_htmlmode');
    assert.ok(htmlModeTab, 'post.php has #wy_htmlmode tab');
    htmlModeTab.classList.add('buttonPressed');
    (docCaptureListeners.click || []).forEach((fn) => fn({ target: htmlModeTab, button: 0, defaultPrevented: false, preventDefault() {} }));
    const createdIframe = win.editor.initIframe();
    assert.ok(createdIframe && createdIframe.contentDocument, 'initIframe created WYSIWYG iframe');
    createdIframe.contentDocument.body.textContent = '所见即所得内容'; // 7 chars, 21 bytes
    postTa.value = ''; // textarea is stale/empty while editing in WYSIWYG iframe!
    await new Promise((r) => setTimeout(r, 95));
    assert.strictEqual(wcBtn.textContent, '字数 7 · 21/100B', 'word count reads live WYSIWYG iframe body even when textarea is empty');
    (docCaptureListeners.click || []).forEach((fn) => fn({ target: wcBtn, button: 0, defaultPrevented: false, preventDefault() {}, stopImmediatePropagation() {} }));
    assert.ok(doc.getElementById('sp-turbo-notice').textContent.includes('[所见即所得]'), 'WYSIWYG word-count detail tags [所见即所得]');
    const iframeStyle = createdIframe.contentDocument.getElementById('sp-dark-mode-iframe-style');
    assert.ok(iframeStyle, 'capture-phase click on #wy_htmlmode MUST inject #sp-dark-mode-iframe-style into WYSIWYG iframe');
    assert.ok(
        iframeStyle.textContent.includes('color-scheme:dark!important') &&
        iframeStyle.textContent.includes('background:#10141c!important') &&
        iframeStyle.textContent.includes('padding:12px 14px!important') &&
        iframeStyle.textContent.includes('.t,.t td,.t th') &&
        iframeStyle.textContent.includes('blockquote') &&
        iframeStyle.textContent.includes('font[color="#000000"]'),
        'WYSIWYG iframe CSS uses dark input background, WindCode-matched padding/typography, dark tables/quotes & dark-safe black font'
    );
    assert.strictEqual(createdIframe.contentDocument.documentElement.style.getPropertyValue('color-scheme'), 'dark', 'iframe root sets color-scheme:dark to prevent Chromium white canvas');
    assert.strictEqual(createdIframe.contentDocument.documentElement.style.getPropertyValue('background-color'), '#10141c', 'iframe root sets dark background-color');

    // Toggling Light -> Dark via FAB removes & re-injects WYSIWYG iframe dark style cleanly
    const fabBtn = doc.getElementById('sp-dark-fab');
    assert.ok(fabBtn, 'FAB exists on post.php');
    (fabBtn._listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    assert.strictEqual(createdIframe.contentDocument.getElementById('sp-dark-mode-iframe-style'), null, 'switching to light mode removes WYSIWYG iframe dark style');
    assert.strictEqual(createdIframe.contentDocument.documentElement.style.getPropertyValue('color-scheme'), '', 'light mode clears iframe root color-scheme');
    (fabBtn._listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    assert.ok(createdIframe.contentDocument.getElementById('sp-dark-mode-iframe-style'), 'switching back to dark mode re-injects WYSIWYG iframe dark style');

    // Q3. Turbo navigation to post.php with default WYSIWYG mode immediately darkens hydrated iframe in afterHydrate()
    const linkPostWy = new MockEl('a', { attrs: { href: 'post.php?fid-9&wysiwyg=1' }, textContent: '默认所见即所得' });
    bodyEl.appendChild(linkPostWy);
    (docListeners.click || []).forEach((fn) => fn({ target: linkPostWy, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    const hydratedIframe = win.editor && win.editor._iframe;
    assert.ok(hydratedIframe && hydratedIframe.contentDocument.getElementById('sp-dark-mode-iframe-style'), 'default-WYSIWYG post.php hydrated via Turbo immediately darkens iframe in afterHydrate()');

    // Leave post.php -> read.php: WYSIWYD & editor MUST be cleared so read.php quick-reply post.js uses plain textarea!
    (docListeners.click || []).forEach((fn) => fn({ target: linkRead, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(win.WYSIWYD, undefined, 'WYSIWYD cleared after leaving post.php to read.php');
    assert.strictEqual(win.editor, undefined, 'editor cleared after leaving post.php to read.php');

    // Revisit post.php?fid-9-special-1.html (投票): replays wind_c_editor.js from externalScriptCache (0 extra JS fetches)!
    const fetchesBeforePoll = fetchLog.length;
    let pollNavPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkPoll, button: 0, defaultPrevented: false, preventDefault() { pollNavPrevented = true; } }));
    assert.strictEqual(pollNavPrevented, true, 'post.php?fid-9-special-1.html (投票) MUST use zero-flash Turbo');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(typeof win.WYSIWYD, 'function', 'wind_c_editor.js replayed cleanly on 2nd post.php visit (投票)');
    assert.strictEqual(fetchLog.length, fetchesBeforePoll + 1, 'wind_c_editor.js served from cache (only 1 HTML fetch for poll page)');

    // Q4. Submitting new topic from post.php replaces post.php in history, clears WYSIWYD/editor, normalizes apex host redirect & lands on new thread!
    const newTopicForm = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
    const newAct = new MockEl('input', { attrs: { type: 'hidden', name: 'action', value: 'new' } });
    newAct.name = 'action'; newAct.type = 'hidden'; newAct.value = 'new';
    const newBtn = new MockEl('input', { attrs: { type: 'submit', name: 'Submit', value: '发表新帖' } });
    newBtn.name = 'Submit'; newBtn.type = 'submit'; newBtn.value = '发表新帖';
    newTopicForm.appendChild(newAct);
    newTopicForm.appendChild(newBtn);
    bodyEl.appendChild(newTopicForm);
    const historyBeforeNewTopic = pushedHistory.length;
    (docListeners.submit || []).forEach((fn) => fn({ target: newTopicForm, submitter: newBtn, defaultPrevented: false, preventDefault() {} }));
    assert.strictEqual(newBtn.value, '发帖中...', 'new topic submit button shows 发帖中...');
    await new Promise((r) => setTimeout(r, 50));
    assert.strictEqual(doc.title, '全新主题998877 - 南+', 'new topic redirects cleanly without 2s wait or white flash');
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/read.php?tid=998877', 'apex http://spring-plus.net redirect normalized to current https://www.spring-plus.net');
    assert.strictEqual(pushedHistory.length, historyBeforeNewTopic, 'post.php -> new thread uses replaceState so Back skips stale editor');
    assert.strictEqual(win.WYSIWYD, undefined, 'WYSIWYD cleared after posting new topic to read.php');

    // Q5. Moderation notice ("需要审核") navigates via Turbo to thread.php AND shows persistent info toast!
    const auditForm = new MockEl('form', { attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
    const auditAct = new MockEl('input', { attrs: { type: 'hidden', name: 'action', value: 'new' } });
    auditAct.name = 'action'; auditAct.type = 'hidden'; auditAct.value = 'new';
    const auditFlag = new MockEl('input', { attrs: { type: 'hidden', name: 'audit', value: '1' } });
    auditFlag.name = 'audit'; auditFlag.type = 'hidden'; auditFlag.value = '1';
    auditForm.appendChild(auditAct);
    auditForm.appendChild(auditFlag);
    bodyEl.appendChild(auditForm);
    (docListeners.submit || []).forEach((fn) => fn({ target: auditForm, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 50));
    assert.ok(locObj.href.includes('thread.php?fid=9'), 'moderation redirect lands on thread.php?fid=9');
    const auditNotice = doc.getElementById('sp-turbo-notice');
    assert.ok(auditNotice && auditNotice.getAttribute('data-sp-level') === 'info' && auditNotice.textContent.includes('审核'), 'moderation info toast shown after navigating to thread list');

    // R. Same-site apex/www/http mismatch & post.php #editor-main hint link (e.g. 求物/询问区 点击进入) uses zero-flash Turbo!
    const editorMain = new MockEl('div', { id: 'editor-main' });
    const linkBoardHint = new MockEl('a', { attrs: { href: 'http://spring-plus.net/thread.php?fid-48.html.html.html', target: '_blank' }, textContent: '求物/询问区 (点击进入)' });
    editorMain.appendChild(linkBoardHint);
    bodyEl.appendChild(editorMain);
    let hintPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkBoardHint, button: 0, defaultPrevented: false, preventDefault() { hintPrevented = true; } }));
    assert.strictEqual(hintPrevented, true, 'post.php #editor-main hint link with apex/http + target="_blank" MUST use zero-flash Turbo');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/thread.php?fid-48.html.html.html', 'http + apex host normalized to current https www host cleanly');

    // R2. 分页「Go」输入框回车：站点内联 location= 跳转改走 Turbo（越界页码按 N 截断）
    const goInput = new MockEl('input', { attrs: { type: 'text', size: '3', onkeydown: "javascript: if(event.keyCode==13){var value = parseInt(this.value); var page=(value>10525) ? 10525 : value; location='thread.php?fid-9-page-'+page+'.html'; return false;}" } });
    goInput.value = '99999';
    bodyEl.appendChild(goInput);
    let goPrevented = false, goStopped = false;
    assert.ok((docListeners.keydown || []).length > 0, 'pager Go keydown listener bound');
    (docListeners.keydown || []).forEach((fn) => fn({ target: goInput, key: 'Enter', keyCode: 13, defaultPrevented: false, preventDefault() { goPrevented = true; }, stopImmediatePropagation() { goStopped = true; } }));
    assert.strictEqual(goPrevented && goStopped, true, 'pager Go Enter MUST be intercepted (no full-page white flash)');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(locObj.href, 'https://www.spring-plus.net/thread.php?fid-9-page-10525.html', 'Go page clamped to max & navigated via Turbo');
    let goTypingPrevented = false;
    (docListeners.keydown || []).forEach((fn) => fn({ target: goInput, key: '5', keyCode: 53, defaultPrevented: false, preventDefault() { goTypingPrevented = true; } }));
    assert.strictEqual(goTypingPrevented, false, 'normal typing in Go input untouched');

    // S. Hover prefetch warms body scripts; leaving a page while its slow widget script is still loading
    //    must cancel that replay (no old-page code on the new page, hooks restored, new page's slots untouched)
    const linkSlow = new MockEl('a', { attrs: { href: 'read.php?tid-777.html' }, textContent: '慢挂件帖' });
    bodyEl.appendChild(linkSlow);
    const docAddBefore = doc.addEventListener;
    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkSlow }));
    await new Promise((r) => setTimeout(r, 80));
    assert.ok(fetchLog.some((u) => u.includes('slow_widget.php')), 'hover prefetch of HTML also warms its body widget script');
    (docListeners.click || []).forEach((fn) => fn({ target: linkSlow, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 5));
    assert.strictEqual(doc.title, '慢挂件页 - 南+', 'slow page painted while its widget script is still loading');
    assert.notStrictEqual(doc.addEventListener, docAddBefore, 'hydration hooks installed while waiting');
    (docListeners.click || []).forEach((fn) => fn({ target: linkU, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 120));
    assert.strictEqual(doc.title, '用户中心 - 南+');
    assert.strictEqual(fetchLog.filter((u) => u.includes('slow_widget.php')).length, 1, 'warmed widget script fetched once and reused by hydration');
    assert.strictEqual(win.__spSlowWidgetRan, undefined, 'stale widget script from the left page must NOT run on the new page');
    assert.strictEqual(win.__spSlowTail, undefined, 'stale inline tail script from the left page must NOT run on the new page');
    assert.strictEqual(doc.addEventListener, docAddBefore, 'cancelled hydration restores document.addEventListener');

    // S. Poll thread UI (.tt2 -> modern clickable labels, gradient meters, percentages, top-choice highlight, viewvoter preservation)
    //    & zero-flash Turbo vote submission (job.php?action=vote: unchecked guard, error notice, in-place scroll-preserving refresh)!
    const linkPollThread = new MockEl('a', { attrs: { href: 'read.php?tid-3028931-keyword-%E6%8A%95%E7%A5%A8.html' }, textContent: '投票帖' });
    bodyEl.appendChild(linkPollThread);
    (docListeners.click || []).forEach((fn) => fn({ target: linkPollThread, button: 0, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 40));
    const pollBox = doc.querySelector('.tt2');
    assert.ok(pollBox && pollBox.getAttribute('data-sp-poll') === '1', 'poll .tt2 marked data-sp-poll="1"');
    assert.strictEqual(pollBox.querySelectorAll('img[src*="tab-two.gif"]').length, 0, 'legacy tab-two.gif bars replaced with modern CSS meters');
    const pollRows = pollBox.querySelectorAll('tr').filter((tr) => tr.getAttribute('data-sp-poll-row') === '1');
    assert.strictEqual(pollRows.length, 4, 'all 4 poll option rows enhanced');
    assert.strictEqual(pollRows[0].getAttribute('data-sp-poll-top'), '1', 'leading option (29 votes) marked data-sp-poll-top="1"');
    assert.strictEqual(pollRows[1].getAttribute('data-sp-poll-top'), null, 'non-leading option not marked top');
    assert.ok(pollRows[0].querySelector('.sp-poll-opt') && pollRows[0].querySelector('.sp-poll-opt-text').textContent === '钱', 'option wrapped in clickable <label class="sp-poll-opt">');
    assert.strictEqual(pollRows[0].querySelector('.sp-poll-votes').textContent, '29 票');
    assert.strictEqual(pollRows[0].querySelector('.sp-poll-pct').textContent, '65.9%', 'percentage calculated accurately (29/44 = 65.9%)');
    assert.strictEqual(pollRows[0].querySelector('.sp-poll-fill').style.width, '65.9%');
    assert.strictEqual(pollRows[2].querySelector('.sp-poll-pct').textContent, '0%', 'zero-vote option renders clean 0%');
    assert.ok(pollRows[0].querySelector('a') && pollRows[0].querySelector('a').textContent === '会员A', 'viewvoter member links preserved after meter');

    // Unchecked vote submit is blocked locally with a friendly notice (0 network requests)
    const voteForm = doc.querySelector('form');
    const voteSubmitBtn = voteForm.querySelector('input[type="submit"]');
    const fetchesBeforeUnchecked = fetchLog.length;
    let votePrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: voteForm, submitter: voteSubmitBtn, defaultPrevented: false, preventDefault() { votePrevented = true; } }));
    assert.strictEqual(votePrevented, true, 'job.php?action=vote form MUST be Turbo-intercepted');
    assert.strictEqual(fetchLog.length, fetchesBeforeUnchecked, 'unchecked vote submit sends 0 network requests');
    assert.ok(doc.getElementById('sp-turbo-notice').textContent.includes('至少一个选项'));

    // Duplicate vote server error keeps page intact, unlocks button & displays exact message
    const firstRadio = pollRows[0].querySelector('input[type="radio"]');
    firstRadio.checked = true;
    const dupVoteFlag = new MockEl('input', { attrs: { type: 'hidden', name: 'dupvote', value: '1' } });
    dupVoteFlag.name = 'dupvote'; dupVoteFlag.type = 'hidden'; dupVoteFlag.value = '1';
    voteForm.appendChild(dupVoteFlag);
    (docListeners.submit || []).forEach((fn) => fn({ target: voteForm, submitter: voteSubmitBtn, defaultPrevented: false, preventDefault() {} }));
    assert.strictEqual(voteSubmitBtn.value, '投票中...', 'vote submit button shows 投票中...');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(voteSubmitBtn.disabled, false, 'vote button unlocked on duplicate vote error');
    assert.strictEqual(voteSubmitBtn.value, '提 交', 'vote button text restored on error');
    assert.ok(doc.getElementById('sp-turbo-notice').textContent.includes('您已经投过票了'));

    // Successful vote skips 2s wait, refreshes in-place preserving scrollY, updates counts to 30 & shows success toast!
    dupVoteFlag.remove();
    win.scrollY = 420;
    (docListeners.submit || []).forEach((fn) => fn({ target: voteForm, submitter: voteSubmitBtn, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 50));
    assert.strictEqual(doc.title, '投票帖(已投) - 南+', 'successful vote refreshes poll page without white flash');
    assert.deepStrictEqual(scrollLog[scrollLog.length - 1], [0, 420], 'in-place vote preserves scrollY');
    const updatedRows = doc.querySelector('.tt2').querySelectorAll('tr').filter((tr) => tr.getAttribute('data-sp-poll-row') === '1');
    assert.strictEqual(updatedRows[0].querySelector('.sp-poll-votes').textContent, '30 票', 'updated vote count rendered cleanly');
    assert.strictEqual(doc.getElementById('sp-turbo-notice').getAttribute('data-sp-level'), 'success', 'vote success toast shown');

    console.log('[PASS] Suite 5: Turbo nav, search.php/post.php/vote POST submit, poll UI enhancement, word-count, document.write slots, body JS replay, onload flush, prefetch, prev/next, buytopic & profile.php');
}

// ============================================================
// Suite 6: Broken Avatar & Post Content Image Fallback + Retry
// ============================================================
function runBrokenImageTests() {
    class MockStyle {
        constructor() { this._props = {}; }
        setProperty(k, v) { this._props[k] = v; }
        getPropertyValue(k) { return this._props[k] || ''; }
        removeProperty(k) { delete this._props[k]; }
    }
    class MockEl {
        constructor(tag, opts = {}) {
            this.nodeType = 1;
            this.tagName = tag.toUpperCase();
            this.id = opts.id || '';
            this.className = opts.className || '';
            this._attrs = Object.assign({}, opts.attrs || {});
            if (this.id) this._attrs.id = this.id;
            this.style = new MockStyle();
            this.childNodes = [];
            this.parentNode = null;
            this.textContent = opts.textContent || '';
            this.innerHTML = '';
            this.src = this._attrs.src || '';
            this.complete = Boolean(opts.complete);
            this.naturalWidth = typeof opts.naturalWidth === 'number' ? opts.naturalWidth : 100;
            this._listeners = {};
            this.classList = {
                contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
                add: (c) => { if (!this.classList.contains(c)) this.className = (this.className + ' ' + c).trim(); }
            };
        }
        get isConnected() { return true; }
        get nextSibling() {
            if (!this.parentNode) return null;
            const i = this.parentNode.childNodes.indexOf(this);
            return (i >= 0 && i + 1 < this.parentNode.childNodes.length) ? this.parentNode.childNodes[i + 1] : null;
        }
        setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); if (k === 'src') this.src = String(v); }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        removeAttribute(k) { delete this._attrs[k]; }
        appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; }
        insertBefore(c, ref) {
            c.parentNode = this;
            const i = this.childNodes.indexOf(ref);
            if (i >= 0) this.childNodes.splice(i, 0, c); else this.childNodes.push(c);
            return c;
        }
        remove() {
            if (this.parentNode) {
                const i = this.parentNode.childNodes.indexOf(this);
                if (i >= 0) this.parentNode.childNodes.splice(i, 1);
                this.parentNode = null;
            }
        }
        addEventListener(t, fn) { if (!this._listeners[t]) this._listeners[t] = []; this._listeners[t].push(fn); }
        removeEventListener(t, fn) { if (this._listeners[t]) this._listeners[t] = this._listeners[t].filter((x) => x !== fn); }
        dispatch(t, ev = {}) { (this._listeners[t] || []).slice().forEach((fn) => fn(ev)); }
        matches(sel) {
            return sel.split(',').map((s) => s.trim()).some((p) => {
                if (p === '[id^="att_"]') return this.id.startsWith('att_');
                if (p.startsWith('.')) return this.classList.contains(p.slice(1));
                if (p.startsWith('#')) return this.id === p.slice(1);
                return p.toUpperCase() === this.tagName;
            });
        }
        closest(sel) {
            let cur = this;
            while (cur) { if (cur.matches(sel)) return cur; cur = cur.parentNode; }
            return null;
        }
        querySelector(sel) { const a = this.querySelectorAll(sel); return a.length ? a[0] : null; }
        querySelectorAll(sel) {
            const out = [];
            const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 1) { if (sel === '*' || c.matches(sel)) out.push(c); walk(c); } } };
            walk(this);
            return out;
        }
    }

    const docListeners = {};
    const html = new MockEl('html');
    const head = new MockEl('head');
    const body = new MockEl('body');
    html.appendChild(head);
    html.appendChild(body);

    // 1. Already-broken avatar (like 84F Fan-BB_2019032041925.gif)
    const userPic = new MockEl('div', { className: 'user-pic' });
    const brokenAvatar = new MockEl('img', {
        className: 'pic',
        attrs: { src: 'attachment/upload/19/Fan-BB_2019032041925.gif', alt: 'Fan-BB_2019032041925.gif' },
        complete: true, naturalWidth: 0
    });
    userPic.appendChild(brokenAvatar);
    body.appendChild(userPic);

    // 2. Broken post content image (fails asynchronously via error event)
    const tpc = new MockEl('div', { className: 'tpc_content' });
    const brokenPostImg = new MockEl('img', {
        attrs: { src: 'https://dead.example.com/pic.jpg', 'data-original-src': 'https://dead.example.com/pic.jpg' },
        complete: false, naturalWidth: 0
    });
    tpc.appendChild(brokenPostImg);
    body.appendChild(tpc);

    // 3. CSS-replaced UI icon firing error -> MUST NOT be touched
    const uiIcon = new MockEl('img', { attrs: { src: 'images/colorImagination/old.gif' }, complete: true, naturalWidth: 0 });
    body.appendChild(uiIcon);

    // 4. Dead decorative banner image outside content -> cleanly hidden
    const deadBanner = new MockEl('img', { attrs: { src: 'https://ads.example.com/banner.gif' }, complete: true, naturalWidth: 0 });
    body.appendChild(deadBanner);

    const doc = {
        readyState: 'loading', documentElement: html, head, body, styleSheets: [],
        createElement: (t) => new MockEl(t),
        getElementById: (id) => html.querySelector('#' + id),
        querySelector: (sel) => html.querySelector(sel),
        querySelectorAll: (sel) => html.querySelectorAll(sel),
        addEventListener: (t, fn) => { if (!docListeners[t]) docListeners[t] = []; docListeners[t].push(fn); }
    };
    const sandbox = {
        console, setTimeout, clearTimeout, URL, document: doc,
        window: {
            location: { href: 'https://www.spring-plus.net/read.php?tid-3011818.html', pathname: '/read.php', search: '?tid-3011818.html' },
            localStorage: { getItem: () => null, setItem: () => {} },
            matchMedia: () => ({ matches: true, addEventListener: () => {} }),
            addEventListener: () => {}
        },
        GM_getValue: (_k, d) => d, GM_setValue: () => {}, GM_addStyle: () => {},
        GM_registerMenuCommand: () => 1, GM_unregisterMenuCommand: () => {}
    };

    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: builtScriptPath });
    doc.readyState = 'interactive';
    (docListeners.DOMContentLoaded || []).forEach((fn) => fn());

    // Assert 1: Already-broken avatar replaced cleanly with vector SVG & empty alt
    assert.strictEqual(brokenAvatar.getAttribute('data-sp-img-fallback'), 'avatar');
    assert.strictEqual(brokenAvatar.getAttribute('alt'), '', 'broken avatar alt text cleared (no vertical spike!)');
    assert.ok(brokenAvatar.src.startsWith('data:image/svg+xml'), 'broken avatar swapped to vector SVG fallback');

    // Assert 2: CSS-replaced forum icon protected from hiding
    assert.strictEqual(uiIcon.getAttribute('data-sp-img-fallback'), null, 'CSS-replaced UI icon must NOT be hidden on error');

    // Assert 3: Dead banner image silently hidden
    assert.strictEqual(deadBanner.getAttribute('data-sp-img-fallback'), 'hidden');

    // Assert 4: Async error on post image creates retry + open-original fallback card
    (docListeners.error || []).forEach((fn) => fn({ target: brokenPostImg }));
    assert.strictEqual(brokenPostImg.getAttribute('data-sp-img-fallback'), 'card');
    const card = tpc.querySelector('.sp-img-fallback-card');
    assert.ok(card, 'fallback card inserted right next to broken post image');
    assert.ok(card.querySelector('.sp-img-fallback-host').textContent === 'dead.example.com');
    const openLink = card.querySelector('.sp-img-open-link');
    assert.strictEqual(openLink.target, '_blank', 'open original link opens in new tab');

    // Assert 5: Clicking retry button retries with cache-buster + no-referrer and restores image upon load!
    const retryBtn = card.querySelector('.sp-img-retry-btn');
    retryBtn.dispatch('click', { preventDefault() {}, stopPropagation() {} });
    assert.ok(brokenPostImg.src.includes('_sp_retry='), 'retry updates image src with cache-buster');
    assert.strictEqual(brokenPostImg.referrerPolicy, 'no-referrer');
    brokenPostImg.naturalWidth = 640;
    brokenPostImg.dispatch('load');
    assert.strictEqual(brokenPostImg.getAttribute('data-sp-img-fallback'), null, 'successful retry restores image');
    assert.strictEqual(tpc.querySelector('.sp-img-fallback-card'), null, 'successful retry removes fallback card');

    console.log('[PASS] Suite 6: Broken avatar SVG fallback, post image retry/link card & CSS icon protection');
}

// ============================================================
// Suite 7: Decoupled Turbo Engine + Swappable UI & Route Components
// ============================================================
async function runDecoupledTurboAndUiManagerTests() {
    const builder = require('../build.js');
    const standaloneTurboCode = [
        "'use strict';",
        builder.assembleModules([...builder.CORE_MODULES, ...builder.TURBO_MODULES], 0),
        'this.__exports = { parseRoute, createTurboEngine, createPageCache };'
    ].join('\n');

    const withUiMgrCode = [
        "'use strict';",
        builder.assembleModules([...builder.CORE_MODULES, ...builder.TURBO_MODULES, ...builder.UI_FRAMEWORK_MODULES], 0),
        'this.__exports = { parseRoute, createTurboEngine, createUiManager };'
    ].join('\n');

    function makeMockDomEnv(initialUrl) {
        class MockEl {
            constructor(tag, opts = {}) {
                this.nodeType = 1;
                this.tagName = tag.toUpperCase();
                this.id = opts.id || '';
                this.className = opts.className || '';
                this._attrs = Object.assign({}, opts.attrs || {});
                if (this.id) this._attrs.id = this.id;
                this.style = {};
                this.childNodes = [];
                this.parentNode = null;
                this.textContent = opts.textContent || '';
                this.innerHTML = '';
                this.src = this._attrs.src || '';
                this.classList = {
                    contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
                    add: (c) => { if (!this.classList.contains(c)) this.className = (this.className + ' ' + c).trim(); },
                    remove: (c) => { this.className = this.className.split(/\s+/).filter((x) => x && x !== c).join(' '); }
                };
            }
            get firstChild() { return this.childNodes[0] || null; }
            get isConnected() { let c = this; while (c) { if (c === html) return true; c = c.parentNode; } return false; }
            setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
            getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
            hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
            removeAttribute(k) { delete this._attrs[k]; }
            appendChild(c) {
                if (c.tagName === '#FRAGMENT') { c.childNodes.slice().forEach((n) => this.appendChild(n)); return c; }
                if (c.parentNode) { const i = c.parentNode.childNodes.indexOf(c); if (i >= 0) c.parentNode.childNodes.splice(i, 1); }
                c.parentNode = this; this.childNodes.push(c); return c;
            }
            insertBefore(c, ref) {
                if (c.parentNode) { const i = c.parentNode.childNodes.indexOf(c); if (i >= 0) c.parentNode.childNodes.splice(i, 1); }
                c.parentNode = this;
                const i = this.childNodes.indexOf(ref);
                if (i >= 0) this.childNodes.splice(i, 0, c); else this.childNodes.push(c);
                return c;
            }
            replaceChildren(...nodes) { this.childNodes = []; nodes.forEach((n) => this.appendChild(n)); }
            remove() { if (this.parentNode) { const i = this.parentNode.childNodes.indexOf(this); if (i >= 0) this.parentNode.childNodes.splice(i, 1); this.parentNode = null; } }
            addEventListener() {}
            matches(sel) {
                return sel.split(',').map((s) => s.trim()).some((p) => {
                    if (p === 'style[data-sp-site-style="1"]') return this.tagName === 'STYLE' && this.getAttribute('data-sp-site-style') === '1';
                    if (p === 'link[data-sp-site-link="1"]') return this.tagName === 'LINK' && this.getAttribute('data-sp-site-link') === '1';
                    if (p === 'link[rel="stylesheet"]') return this.tagName === 'LINK' && this.getAttribute('rel') === 'stylesheet';
                    if (p === 'span[data-sp-script-slot]') return this.tagName === 'SPAN' && this.hasAttribute('data-sp-script-slot');
                    if (p.startsWith('#')) return this.id === p.slice(1);
                    if (p.startsWith('.')) return this.classList.contains(p.slice(1));
                    return p.toUpperCase() === this.tagName;
                });
            }
            closest(sel) { let c = this; while (c) { if (c.matches(sel)) return c; c = c.parentNode; } return null; }
            querySelector(sel) { const a = this.querySelectorAll(sel); return a.length ? a[0] : null; }
            querySelectorAll(sel) {
                const out = [];
                const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 1) { if (sel === '*' || c.matches(sel)) out.push(c); walk(c); } } };
                walk(this);
                return out;
            }
        }

        const html = new MockEl('html');
        const head = new MockEl('head');
        const body = new MockEl('body');
        html.appendChild(head);
        html.appendChild(body);
        head.appendChild(new MockEl('style', { textContent: '.site-old{background:#fff}' }));
        body.appendChild(new MockEl('div', { id: 'main', textContent: 'INDEX_INIT' }));

        const u0 = new URL(initialUrl);
        const locObj = { origin: u0.origin, href: u0.href, pathname: u0.pathname, search: u0.search, hash: u0.hash };
        const doc = {
            title: 'Init',
            documentElement: html,
            head,
            body,
            createElement: (t) => new MockEl(t),
            createDocumentFragment: () => new MockEl('#FRAGMENT'),
            adoptNode: (n) => n,
            getElementById: (id) => html.querySelector('#' + id),
            querySelector: (sel) => html.querySelector(sel),
            querySelectorAll: (sel) => html.querySelectorAll(sel),
            addEventListener: () => {}
        };

        class MockDOMParser {
            parseFromString(htmlStr) {
                const h = new MockEl('head');
                const b = new MockEl('body');
                if (htmlStr.includes('THREAD_PAGE')) {
                    h.appendChild(new MockEl('style', { textContent: '.thread-site{color:#000}' }));
                    b.appendChild(new MockEl('div', { id: 'main', textContent: 'THREAD_BODY' }));
                    if (htmlStr.includes('THREAD_TAIL')) b.appendChild(new MockEl('div', { id: 'thread-tail', textContent: 'TAIL' }));
                } else {
                    h.appendChild(new MockEl('style', { textContent: '.read-site{color:#111}' }));
                    b.appendChild(new MockEl('div', { id: 'main', textContent: 'READ_BODY' }));
                }
                return {
                    title: htmlStr.includes('THREAD_PAGE') ? 'Thread 9' : 'Read 100',
                    head: h,
                    body: b,
                    createElement: (t) => new MockEl(t),
                    getElementById: (id) => b.querySelector('#' + id),
                    querySelector: (sel) => h.querySelector(sel) || b.querySelector(sel),
                    querySelectorAll: (sel) => [...h.querySelectorAll(sel), ...b.querySelectorAll(sel)]
                };
            }
        }

        async function mockFetch(urlStr) {
            const payload = urlStr.includes('thread.php')
                ? '<html><body><div id="main">THREAD_PAGE</div></body></html>'
                : '<html><body><div id="main">READ_PAGE</div></body></html>';
            const buf = new TextEncoder().encode(payload).buffer;
            return {
                ok: true, status: 200, url: urlStr,
                headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
                arrayBuffer: async () => buf
            };
        }

        const win = {
            location: locObj,
            scrollY: 0,
            scrollTo: () => {},
            history: {
                replaceState: () => {},
                pushState: (_s, _t, url) => {
                    const u = new URL(url, locObj.origin);
                    locObj.href = u.href; locObj.pathname = u.pathname; locObj.search = u.search; locObj.hash = u.hash;
                }
            },
            addEventListener: () => {}
        };

        return {
            MockEl, html, head, body, doc, win,
            sandbox: {
                console, setTimeout, clearTimeout, URL, URLSearchParams, TextDecoder, AbortController,
                DOMParser: MockDOMParser,
                fetch: mockFetch,
                document: doc,
                window: win
            }
        };
    }

    // 1. Standalone TurboEngine (ZERO ui/ or app/ code loaded!) + third-party custom UI adapter + customSwap escape hatch
    const env1 = makeMockDomEnv('https://spring-plus.net/index.php');
    const customStyle = new env1.MockEl('style', { id: 'third-party-ui-style', attrs: { 'data-sp-ui-style': '1' }, textContent: 'body{background:#123}' });
    env1.html.appendChild(customStyle);
    const floatingDock = new env1.MockEl('div', { id: 'third-party-dock', textContent: 'DOCK' });
    env1.body.appendChild(floatingDock);

    vm.createContext(env1.sandbox);
    vm.runInContext(standaloneTurboCode, env1.sandbox);
    const { createTurboEngine } = env1.sandbox.__exports;

    const hookTrace = [];
    const turbo1 = createTurboEngine();
    turbo1.use({
        getPersistentNodes: () => [floatingDock],
        onProgress: (pct) => hookTrace.push(`progress:${pct}`),
        onBeforeSwap: (ctx) => hookTrace.push(`beforeSwap:${ctx.prevRoute.name}->${ctx.route.name}`),
        onRouteChange: (ctx) => hookTrace.push(`routeChange:${ctx.route.name}`),
        onHeadStylesSynced: () => hookTrace.push('headStylesSynced'),
        onTransformIncoming: (ctx) => {
            hookTrace.push(`transform:${ctx.route.name}`);
            const m = ctx.body.querySelector('#main');
            if (m) m.setAttribute('data-custom-ui', '1');
        },
        onAfterSwap: (ctx) => hookTrace.push(`afterSwap:${ctx.route.name}`),
        onAfterHydrate: (ctx) => hookTrace.push(`afterHydrate:${ctx.route.name}`),
        customSwap(ctx) {
            if (ctx.route.name !== 'read') return false;
            hookTrace.push('customSwap:read');
            const spaRoot = ctx.document.createElement('div');
            spaRoot.id = 'custom-spa-read-view';
            spaRoot.textContent = 'CUSTOM_COMPONENT_TREE';
            ctx.document.body.replaceChildren(spaRoot, floatingDock);
            return true;
        }
    });
    turbo1.start();

    await turbo1.navigate('https://spring-plus.net/thread.php?fid-9.html', { pushHistory: true });
    assert.deepStrictEqual(hookTrace, [
        'progress:35', 'progress:85', 'beforeSwap:index->thread', 'routeChange:thread',
        'headStylesSynced', 'transform:thread', 'afterSwap:thread', 'progress:100', 'afterHydrate:thread'
    ], 'TurboEngine invokes UI lifecycle hooks in strict zero-flash order (progress completes at first paint, before script hydration) without any dark-mode code loaded');
    assert.ok(env1.doc.getElementById('third-party-ui-style'), 'UI style marked data-sp-ui-style="1" is preserved across swaps');
    assert.ok(env1.doc.getElementById('third-party-dock'), 'persistent UI widget survives body.replaceChildren');
    assert.strictEqual(env1.doc.getElementById('main').getAttribute('data-custom-ui'), '1', 'in-memory transform applied before mount');

    // Hybrid route takeover via customSwap on read.php
    await turbo1.navigate('https://spring-plus.net/read.php?tid-100.html', { pushHistory: true });
    assert.ok(hookTrace.includes('customSwap:read'), 'customSwap escape hatch intercepts read.php route');
    assert.strictEqual(env1.doc.getElementById('custom-spa-read-view').textContent, 'CUSTOM_COMPONENT_TREE');
    assert.ok(env1.doc.getElementById('third-party-dock'), 'persistent dock preserved in customSwap view');

    // 2. UiManager route-scoped component mount/unmount/update lifecycle with a swappable minimal theme
    const env2 = makeMockDomEnv('https://spring-plus.net/index.php');
    vm.createContext(env2.sandbox);
    vm.runInContext(withUiMgrCode, env2.sandbox);
    const { createTurboEngine: createTurbo2, createUiManager } = env2.sandbox.__exports;

    const events = [];
    const mockTheme = {
        id: 'minimal-light',
        bootStart: (ctx) => events.push(`theme.boot:${ctx.route.name}`),
        applyRoot: (r) => events.push(`theme.root:${r.name}`),
        onHeadStylesSynced: () => events.push('theme.styles'),
        sync: (ctx) => events.push(`theme.sync:${ctx.route.name}`)
    };
    const threadOnlyComp = {
        id: 'thread-only',
        routes: ['thread'],
        mount: (ctx) => events.push(`threadComp.mount:${ctx.route.fid}`),
        update: () => events.push('threadComp.update'),
        unmount: () => events.push('threadComp.unmount')
    };
    const globalComp = {
        id: 'global-comp',
        routes: '*',
        mount: (ctx) => events.push(`globalComp.mount:${ctx.route.name}`),
        update: () => events.push('globalComp.update'),
        unmount: () => events.push('globalComp.unmount')
    };

    const turbo2 = createTurbo2();
    const ui2 = createUiManager({ turbo: turbo2, theme: mockTheme, components: [threadOnlyComp, globalComp] });
    ui2.bootStart();
    ui2.mountInitial();
    assert.ok(events.includes('theme.boot:index') && events.includes('globalComp.mount:index'));
    assert.ok(!events.some((e) => e.startsWith('threadComp.mount')), 'thread-only component does not mount on index.php');

    await turbo2.navigate('https://spring-plus.net/thread.php?fid-9.html', { pushHistory: true });
    assert.ok(events.includes('threadComp.mount:9'), 'thread-only component mounts on thread.php?fid-9');

    await turbo2.navigate('https://spring-plus.net/read.php?tid-100.html', { pushHistory: true });
    assert.ok(events.includes('threadComp.unmount'), 'thread-only component cleanly unmounts when leaving thread.php');

    const beforeSyncLen = events.length;
    ui2.syncAll();
    const syncEvents = events.slice(beforeSyncLen);
    assert.deepStrictEqual(syncEvents, ['theme.sync:read', 'globalComp.update'], 'syncAll updates only active theme & matching components');

    // 3. Efficiency: unchanged site <style> kept in place (stylesChanged=false), TTL-aware cache, opt-in perf trace
    const env3 = makeMockDomEnv('https://spring-plus.net/index.php');
    const perfLogs = [];
    env3.sandbox.console = { log: (...a) => perfLogs.push(a.join(' ')), warn() {}, error() {} };
    env3.win.localStorage = { getItem: (k) => (k === 'spTurboDebug' ? '1' : null), setItem() {} };
    vm.createContext(env3.sandbox);
    vm.runInContext(standaloneTurboCode, env3.sandbox);
    const { createTurboEngine: createTurbo3, createPageCache } = env3.sandbox.__exports;
    const stylesFlags = [];
    const turbo3 = createTurbo3();
    turbo3.use({ onHeadStylesSynced: (ctx) => stylesFlags.push(ctx.stylesChanged) });
    turbo3.start();
    const siteStyles = () => env3.head.querySelectorAll('style').filter((s) => s.getAttribute('data-sp-site-style') === '1');

    await turbo3.navigate('https://spring-plus.net/thread.php?fid-9.html', { pushHistory: true });
    const threadStyleEl = siteStyles()[0];
    assert.ok(threadStyleEl && threadStyleEl.textContent === '.thread-site{color:#000}', 'index -> thread swaps in thread site style');
    await turbo3.navigate('https://spring-plus.net/thread.php?fid-10.html', { pushHistory: true });
    assert.strictEqual(siteStyles().length, 1);
    assert.strictEqual(siteStyles()[0], threadStyleEl, 'identical site <style> element kept in place across same-type pages (no style churn)');
    await turbo3.navigate('https://spring-plus.net/read.php?tid-100.html', { pushHistory: true });
    assert.deepStrictEqual(siteStyles().map((s) => s.textContent), ['.read-site{color:#111}'], 'differing site style replaced');
    assert.deepStrictEqual(stylesFlags, [true, false, true], 'onHeadStylesSynced receives stylesChanged so UI can skip CSSOM recompile');

    await new Promise((r) => setTimeout(r, 5));
    const navLog = perfLogs.find((l) => l.startsWith('[SP perf] nav /thread.php?fid-10.html'));
    assert.ok(navLog && navLog.includes('cache=miss') && navLog.includes('styles(same)') && navLog.includes('hydrate') && navLog.includes('firstPaint='), `perf trace logs per-phase timings when localStorage.spTurboDebug=1 (got: ${navLog})`);

    const pc = createPageCache({ ttlMs: 20 });
    pc.set('https://spring-plus.net/a', { html: 'x', finalUrl: 'https://spring-plus.net/a', ts: Date.now() });
    assert.strictEqual(pc.has('https://spring-plus.net/a'), true);
    await new Promise((r) => setTimeout(r, 30));
    assert.strictEqual(pc.has('https://spring-plus.net/a'), false, 'expired cache entries are not reported as cached, so hover prefetch refreshes them');

    // 4. Progressive render: slow streaming download shows a preview of the arrived part first, then the final page
    const env4 = makeMockDomEnv('https://spring-plus.net/index.php');
    const perfLogs4 = [];
    env4.sandbox.console = { log: (...a) => perfLogs4.push(a.join(' ')), warn() {}, error() {} };
    env4.win.localStorage = { getItem: (k) => (k === 'spTurboDebug' ? '1' : null), setItem() {} };
    const enc = new TextEncoder();
    const streamResp = (url, parts) => {
        let i = 0;
        return {
            ok: true, status: 200, url,
            headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'text/html; charset=utf-8' : '') },
            body: { getReader: () => ({ read: async () => {
                if (i >= parts.length) return { done: true, value: undefined };
                const part = parts[i++];
                if (part.delay) await new Promise((r) => setTimeout(r, part.delay));
                return { done: false, value: enc.encode(part.text) };
            } }) }
        };
    };
    const head = '<html><head><style>.thread-site{color:#000}</style></head><body><div id="wrapA"><div id="main">THREAD_PAGE';
    const filler = '<p>' + 'x'.repeat(9000) + '</p>';
    const tail = 'THREAD_TAIL</div></div></body></html>';
    const fetched4 = [];
    env4.sandbox.fetch = async (url) => {
        fetched4.push(String(url));
        if (url.includes('w.php')) {
            return { ok: true, status: 200, url, headers: { get: () => 'text/javascript' }, arrayBuffer: async () => enc.encode('window.__spW = 1;').buffer };
        }
        if (url.includes('fid-77') || url.includes('/u.php') || url.includes('/profile.php')) {
            return streamResp(url, [{ text: head + filler }, { text: tail, delay: 200 }]);
        }
        // 成批到达：#main 之后的大段内容 150ms 才到、20ms 后即下载完成 → 宽限期内完成，不应预览
        if (url.includes('fid-79')) return streamResp(url, [{ text: head }, { text: filler, delay: 150 }, { text: tail, delay: 20 }]);
        if (url.includes('fid-80')) {
            return streamResp(url, [{ text: head.replace('<body>', '<body><script src="data/w.php?x=1"></script>') }, { text: filler + tail, delay: 200 }]);
        }
        return streamResp(url, [{ text: head + filler }, { text: tail }]);
    };
    let pushCount = 0;
    const origPush = env4.win.history.pushState;
    env4.win.history.pushState = (...a) => { pushCount++; return origPush(...a); };
    vm.createContext(env4.sandbox);
    vm.runInContext(standaloneTurboCode, env4.sandbox);
    const turbo4 = env4.sandbox.__exports.createTurboEngine();
    const log4 = [];
    turbo4.use({
        onProgress: (p) => log4.push(`p${p}`),
        onAfterSwap: (ctx) => log4.push(`afterSwap:${ctx.isPreview}`),
        onAfterHydrate: () => log4.push('afterHydrate')
    });
    turbo4.start();

    const slowNav = turbo4.navigate('https://spring-plus.net/thread.php?fid-77.html', { pushHistory: true });
    await new Promise((r) => setTimeout(r, 150));
    assert.ok(env4.doc.getElementById('main'), 'preview shows the already-arrived #main before the download finishes');
    assert.strictEqual(env4.doc.getElementById('thread-tail'), null, 'not-yet-arrived tail is absent in the preview');
    assert.strictEqual(pushCount, 1, 'preview pushes the history entry');
    assert.deepStrictEqual(log4, ['p35', 'afterSwap:true', 'p90'], 'preview mounts components and parks progress at 90 without hydrating scripts');
    await slowNav;
    assert.ok(env4.doc.getElementById('thread-tail'), 'final swap completes the page once the download finishes');
    assert.strictEqual(pushCount, 1, 'final swap after preview does not push a second history entry');
    assert.deepStrictEqual(log4.slice(3), ['afterSwap:false', 'p100', 'afterHydrate'], 'final swap mounts, completes progress (never goes back to 85) and hydrates');

    log4.length = 0;
    await turbo4.navigate('https://spring-plus.net/thread.php?fid-78.html', { pushHistory: true });
    assert.ok(!log4.includes('afterSwap:true'), 'fast download (done within the preview delay) swaps once, without a preview');
    assert.strictEqual(pushCount, 2);

    log4.length = 0;
    await turbo4.navigate('https://spring-plus.net/thread.php?fid-79.html', { pushHistory: true });
    assert.ok(!log4.includes('afterSwap:true'), 'burst arrival (download completes within the grace window) skips the wasted preview swap');
    assert.ok(env4.doc.getElementById('thread-tail'));
    assert.strictEqual(pushCount, 3);

    const widgetNav = turbo4.navigate('https://spring-plus.net/thread.php?fid-80.html', { pushHistory: true });
    await new Promise((r) => setTimeout(r, 100));
    assert.ok(fetched4.some((u) => u.includes('data/w.php?x=1')), 'body script is warmed as soon as its tag streams in, before the download finishes');
    await widgetNav;
    assert.strictEqual(fetched4.filter((u) => u.includes('data/w.php')).length, 1, 'streamed warm-up is deduped (fetched once)');

    log4.length = 0;
    const uNav = turbo4.navigate('https://spring-plus.net/u.php?action-favor.html', { pushHistory: true });
    await new Promise((r) => setTimeout(r, 150));
    assert.ok(log4.includes('afterSwap:true'), 'read-only u.php pages also preview on a tail stall');
    await uNav;
    log4.length = 0;
    await turbo4.navigate('https://spring-plus.net/profile.php?action-modify.html', { pushHistory: true });
    assert.ok(log4.includes('afterSwap:false') && !log4.includes('afterSwap:true'), 'form pages (profile.php) never preview, so input typed into a preview cannot be wiped');

    await new Promise((r) => setTimeout(r, 30));
    const navLine = (fid) => perfLogs4.find((l) => l.startsWith('[SP perf] nav /thread.php?fid-' + fid + '.html')) || '';
    assert.ok(/preview=\d+ms\/\d+KB/.test(navLine(77)), 'debug trace notes when/how much the preview showed (got: ' + navLine(77) + ')');
    assert.ok(/stream=\d{1,2}:\d+K,\d{3}:\d+K/.test(navLine(77)), 'debug trace notes the burst timeline (ms since headers : cumulative KB) (got: ' + navLine(77) + ')');
    assert.ok(/preview=skip\(ready@\d+ms\)/.test(navLine(79)), 'debug trace explains a skipped preview (got: ' + navLine(79) + ')');

    // 5. Decoupled onNotice hook: plugin handles post.php error without UI imports; falls back to window.alert if unhandled
    const env5 = makeMockDomEnv('https://spring-plus.net/read.php?tid=100');
    const docListeners5 = {};
    env5.doc.addEventListener = (t, fn) => { if (!docListeners5[t]) docListeners5[t] = []; docListeners5[t].push(fn); };
    const alertLog5 = [];
    env5.win.alert = (m) => alertLog5.push(m);
    env5.sandbox.fetch = async () => {
        const html = '<html><body><div id="main"><div class="t"><table><tr><td class="f_one"><center>内容不能为空<br><input type="button" value="返回上一页" onclick="history.go(-1)"></center></td></tr></table></div></div></body></html>';
        const buf = new TextEncoder().encode(html).buffer;
        return { ok: true, status: 200, url: 'https://spring-plus.net/post.php?', headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => buf };
    };
    vm.createContext(env5.sandbox);
    vm.runInContext(standaloneTurboCode, env5.sandbox);
    const notices5 = [];
    const turbo5 = env5.sandbox.__exports.createTurboEngine();
    turbo5.use({ onNotice: (n) => { notices5.push(n); return true; } });
    turbo5.start();
    const f5 = new env5.MockEl('form', { attrs: { action: 'post.php?', method: 'post' } });
    env5.body.appendChild(f5);
    (docListeners5.submit || []).forEach((fn) => fn({ target: f5, defaultPrevented: false, preventDefault() {} }));
    await new Promise((r) => setTimeout(r, 30));
    assert.strictEqual(notices5.length, 1, 'standalone TurboEngine emits onNotice to third-party plugin on post error');
    assert.strictEqual(notices5[0].level, 'error');
    assert.ok(notices5[0].message.includes('内容不能为空'));
    assert.strictEqual(alertLog5.length, 0, 'window.alert suppressed when plugin handles onNotice');

    console.log('[PASS] Suite 7: Standalone decoupled TurboEngine (0 UI deps), customSwap, UiManager route-scoped components, style-sync skip / perf trace, progressive preview & onNotice');
}

// ============================================================
// Suite 8: Late-Injection Self-Detection Tip & @early-start Storage Fallback
// ============================================================
function runLateBootHintTests() {
    const gmStore = new Map();
    const localStore = new Map();

    function simulateLoad(opts = {}) {
        const {
            navType = 'reload',
            lateBody = true,
            lateSheets = 0,
            customSheets = null,
            mode = null,
            gmReturnsPromise = false,
            bootNow = 5,
            firstPaint = null,
            withPaintApi = false,
            visibilityState = 'visible'
        } = opts;

        if (mode) {
            gmStore.set('sp_dark_mode_config_v2', { mode });
        }

        class MockEl {
            constructor(tag) {
                this.nodeType = 1;
                this.tagName = tag.toUpperCase();
                this.id = '';
                this.className = '';
                this.textContent = '';
                this.innerHTML = '';
                this.src = '';
                this.href = '';
                this.style = {
                    _p: {},
                    setProperty(k, v) { this._p[k] = v; },
                    getPropertyValue(k) { return this._p[k] || ''; },
                    removeProperty(k) { delete this._p[k]; }
                };
                this._attrs = {};
                this._listeners = {};
                this.childNodes = [];
                this.parentNode = null;
            }
            get isConnected() {
                let c = this;
                while (c) { if (c === html) return true; c = c.parentNode; }
                return false;
            }
            setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
            getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
            hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
            removeAttribute(k) { delete this._attrs[k]; }
            appendChild(c) { c.parentNode = this; this.childNodes.push(c); return c; }
            remove() {
                if (this.parentNode) {
                    const i = this.parentNode.childNodes.indexOf(this);
                    if (i >= 0) this.parentNode.childNodes.splice(i, 1);
                    this.parentNode = null;
                }
            }
            addEventListener(t, fn) { if (!this._listeners[t]) this._listeners[t] = []; this._listeners[t].push(fn); }
            dispatch(t, ev = {}) { (this._listeners[t] || []).forEach((fn) => fn(ev)); }
            querySelector(sel) { const all = this.querySelectorAll(sel); return all[0] || null; }
            querySelectorAll(sel) {
                const res = [];
                const walk = (n) => {
                    for (const c of n.childNodes) {
                        if (c.nodeType === 1) {
                            const m = (sel.startsWith('#') && c.id === sel.slice(1)) ||
                                (sel.startsWith('.') && c.className.split(/\s+/).includes(sel.slice(1))) ||
                                (sel === '[data-sp-late-action="guide"]' && c.getAttribute('data-sp-late-action') === 'guide') ||
                                (sel === '[data-sp-late-action="close"]' && c.getAttribute('data-sp-late-action') === 'close') ||
                                (sel === '[data-sp-late-action="dismiss"]' && c.getAttribute('data-sp-late-action') === 'dismiss') ||
                                (sel.toUpperCase() === c.tagName);
                            if (m) res.push(c);
                            walk(c);
                        }
                    }
                };
                walk(this);
                return res;
            }
        }

        const html = new MockEl('html');
        const head = new MockEl('head');
        const body = new MockEl('body');
        html.appendChild(head);
        if (lateBody) html.appendChild(body);

        const buildSheets = () => {
            if (Array.isArray(customSheets)) {
                return customSheets.map((spec) => {
                    const el = new MockEl(spec.tag || 'style');
                    if (spec.id) el.id = spec.id;
                    if (spec.className) el.className = spec.className;
                    if (spec.textContent) el.textContent = spec.textContent;
                    if (spec.parent === 'html') html.appendChild(el);
                    else if (spec.parent === 'head') head.appendChild(el);
                    return { ownerNode: el, href: spec.href || null, cssRules: [] };
                });
            }
            return Array.from({ length: lateSheets }, () => {
                const el = new MockEl('style');
                head.appendChild(el);
                return { ownerNode: el, href: null, cssRules: [] };
            });
        };

        const docListeners = {};
        const doc = {
            readyState: 'loading',
            visibilityState,
            documentElement: html,
            head,
            body: lateBody ? body : null,
            styleSheets: buildSheets(),
            createElement: (t) => new MockEl(t),
            getElementById: (id) => html.querySelector('#' + id),
            querySelector: (sel) => html.querySelector(sel),
            querySelectorAll: (sel) => html.querySelectorAll(sel),
            addEventListener: (t, fn) => { if (!docListeners[t]) docListeners[t] = []; docListeners[t].push(fn); }
        };

        const winListeners = {};
        const sandbox = {
            console, setTimeout, clearTimeout, URL, Promise,
            performance: {
                now: () => bootNow,
                getEntriesByType: (t) => {
                    if (t === 'navigation') return [{ type: navType }];
                    if (t === 'paint' && firstPaint !== null) return [{ name: 'first-paint', startTime: firstPaint }];
                    return [];
                }
            },
            document: doc,
            window: {
                location: { href: 'https://www.spring-plus.net/post.php?fid-9.html', pathname: '/post.php', search: '?fid-9.html' },
                localStorage: {
                    getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
                    setItem: (k, v) => localStore.set(k, String(v))
                },
                matchMedia: () => ({ matches: true, addEventListener: () => {} }),
                addEventListener: (t, fn) => { if (!winListeners[t]) winListeners[t] = []; winListeners[t].push(fn); },
                removeEventListener: (t, fn) => {
                    if (!winListeners[t]) return;
                    const idx = winListeners[t].indexOf(fn);
                    if (idx >= 0) winListeners[t].splice(idx, 1);
                }
            },
            GM_getValue: (k, d) => {
                if (gmReturnsPromise) return Promise.resolve(d);
                return gmStore.has(k) ? gmStore.get(k) : d;
            },
            GM_setValue: (k, v) => gmStore.set(k, v),
            GM_registerMenuCommand: () => 1,
            GM_unregisterMenuCommand: () => {}
        };
        if (withPaintApi) sandbox.PerformancePaintTiming = function PerformancePaintTiming() {};

        vm.createContext(sandbox);
        vm.runInContext(source, sandbox, { filename: builtScriptPath });

        // Simulate body becoming available by DOMContentLoaded even if bootStart had body === null
        if (!doc.body) {
            html.appendChild(body);
            doc.body = body;
        }
        doc.readyState = 'interactive';
        (docListeners.DOMContentLoaded || []).forEach((fn) => fn());
        return { doc, html, body };
    }

    // 1. back_forward navigation MUST NOT count toward late-boot streak
    simulateLoad({ navType: 'back_forward', lateBody: true, lateSheets: 4 });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1'), undefined, 'back_forward navigation is ignored');

    // 2. 1st and 2nd late navigate/reload boots increment streak without showing hint yet
    let r = simulateLoad({ navType: 'navigate', lateBody: true, lateSheets: 0 });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 1, '1st late navigate records streak=1');
    assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'no hint on 1st late boot');

    r = simulateLoad({ navType: 'reload', lateBody: false, lateSheets: 2 });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 2, '2nd late reload (sheets>0) records streak=2');
    assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'no hint on 2nd late boot');

    // 3. Fast true document-start boot (body=null, sheets=0 — e.g. UserScripts API Dynamic / Firefox) resets streak to 0!
    r = simulateLoad({ navType: 'reload', lateBody: false, lateSheets: 0 });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 0, 'clean document-start boot resets streak to 0');
    assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'clean document-start boot shows no hint');

    // 4. 3 consecutive late boots trigger the dark hint card
    simulateLoad({ navType: 'navigate', lateBody: true });
    simulateLoad({ navType: 'reload', lateBody: true });
    r = simulateLoad({ navType: 'reload', lateBody: true, lateSheets: 4 });
    const hint = r.doc.getElementById('sp-dark-late-hint');
    assert.ok(hint, '3rd consecutive late boot shows #sp-dark-late-hint');
    assert.ok(hint.querySelector('.sp-late-desc').textContent.includes('UserScripts API Dynamic'), 'hint explains UserScripts API Dynamic');

    // 5. Clicking "查看设置图示" lazy-loads dynamic_api.png with data-sp-img-fallback="ui" & expands width
    const guideBtn = hint.querySelector('[data-sp-late-action="guide"]');
    guideBtn.dispatch('click');
    assert.strictEqual(hint.getAttribute('data-sp-expanded'), '1', 'clicking guide expands hint card');
    assert.strictEqual(guideBtn.textContent, '收起图示');
    const guideImg = hint.querySelector('img');
    assert.ok(guideImg && guideImg.src.includes('dynamic_api.png'), 'lazy-loads dynamic_api.png');
    assert.strictEqual(guideImg.getAttribute('data-sp-img-fallback'), 'ui', 'hint image protected from broken_images auto-hide');

    // 6. Closing with × hides card and resets streak without permanently dismissing
    hint.querySelector('[data-sp-late-action="close"]').dispatch('click');
    assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, '× closes hint');
    assert.deepStrictEqual(Object.assign({}, gmStore.get('sp_dark_late_boot_v1')), { streak: 0, dismissed: false });

    // 7. Reaching 3 again and clicking "不再提示" permanently suppresses future hints
    simulateLoad({ navType: 'reload', lateBody: true });
    simulateLoad({ navType: 'reload', lateBody: true });
    r = simulateLoad({ navType: 'reload', lateBody: true });
    const hint2 = r.doc.getElementById('sp-dark-late-hint');
    assert.ok(hint2, 'hint reappears after 3 new consecutive late boots if not permanently dismissed');
    hint2.querySelector('[data-sp-late-action="dismiss"]').dispatch('click');
    assert.deepStrictEqual(Object.assign({}, gmStore.get('sp_dark_late_boot_v1')), { streak: 0, dismissed: true });
    for (let i = 0; i < 4; i++) {
        r = simulateLoad({ navType: 'reload', lateBody: true });
        assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'permanently dismissed hint never reappears');
    }

    // 8. @early-start defense: if GM_getValue returns a Promise/thenable, readStoreValue falls back to localStorage cleanly
    localStore.set('sp_dark_mode_config_v2', JSON.stringify({ mode: 'dark', preset: 'oled' }));
    r = simulateLoad({ navType: 'reload', lateBody: false, lateSheets: 0, gmReturnsPromise: true });
    assert.strictEqual(r.html.getAttribute('data-sp-preset'), 'oled', 'thenable GM_getValue safely falls back to localStorage');

    // 9. Peer userscript/extension styles (e.g. Rin+ customCss + darkThemeCss at document-start) MUST NOT false-trigger late-boot!
    gmStore.set('sp_dark_late_boot_v1', { streak: 2, dismissed: false });
    const peerEarlySheets = [
        { tag: 'style', parent: 'html', textContent: ':root{--rinsp-active-toggler-bg-color:#eee}.rinsp-quick-action{margin:0}' },
        { tag: 'style', parent: 'head', textContent: 'html.rinsp-dark-mode body{color:#ccc}' },
        { tag: 'style', parent: 'html', textContent: '/* generic early userscript style on <html> */' },
        { tag: 'link', parent: 'head', href: 'chrome-extension://abcdef/override.css' }
    ];
    for (let i = 0; i < 4; i++) {
        r = simulateLoad({ navType: 'navigate', lateBody: false, customSheets: peerEarlySheets });
        assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 0, 'peer document-start stylesheets reset late-boot streak to 0');
        assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'peer document-start stylesheets never trigger late-boot hint');
    }

    // 10. Paint Timing verification: even if body/siteSheets exist (e.g. prefetched MPA), bootAt < first-paint means ZERO white flash!
    gmStore.set('sp_dark_late_boot_v1', { streak: 2, dismissed: false });
    r = simulateLoad({ navType: 'navigate', lateBody: true, lateSheets: 2, withPaintApi: true, bootNow: 12, firstPaint: 45 });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 0, 'bootAt < first-paint proves zero white flash and resets streak');
    assert.strictEqual(r.doc.getElementById('sp-dark-late-hint'), null, 'bootAt < first-paint shows no hint');

    // Hidden background tab MUST NOT increment late-boot streak
    r = simulateLoad({ navType: 'navigate', lateBody: true, lateSheets: 2, withPaintApi: true, bootNow: 120, firstPaint: 45, visibilityState: 'hidden' });
    assert.strictEqual(gmStore.get('sp_dark_late_boot_v1').streak, 0, 'hidden background tab does not increment late-boot streak');

    // Confirmed white flash (bootAt >= first-paint) 3 times in a row DOES trigger the hint
    simulateLoad({ navType: 'navigate', lateBody: true, withPaintApi: true, bootNow: 120, firstPaint: 45 });
    simulateLoad({ navType: 'reload', lateBody: true, withPaintApi: true, bootNow: 130, firstPaint: 50 });
    r = simulateLoad({ navType: 'reload', lateBody: true, withPaintApi: true, bootNow: 140, firstPaint: 55 });
    assert.ok(r.doc.getElementById('sp-dark-late-hint'), 'confirmed bootAt >= first-paint white flash (3x) triggers hint');

    console.log('[PASS] Suite 8: Late-boot self-detection tip (3x streak, peer-style filter, first-paint check, nav-type filter, auto-reset, dismiss & @early-start fallback)');
}

// ============================================================
// Suite 9: Rin+ (demo.js) Coexistence, Dual-Mode Turbo MPA Prefetch & Conflict Avoidance
// ============================================================
async function runRinspCompatTests() {
    class MockStyle {
        constructor() { this._props = {}; this.display = ''; }
        setProperty(k, v) { this._props[k] = v; }
        getPropertyValue(k) { return this._props[k] || ''; }
        removeProperty(k) { delete this._props[k]; }
    }
    class MockEl {
        constructor(tag, opts = {}) {
            this.nodeType = 1;
            this.tagName = tag.toUpperCase();
            this.id = opts.id || '';
            this.className = opts.className || '';
            this._attrs = Object.assign({}, opts.attrs || {});
            if (this.id) this._attrs.id = this.id;
            this.dataset = Object.assign({}, opts.dataset || {});
            this.style = new MockStyle();
            this.childNodes = [];
            this.parentNode = null;
            this._text = opts.textContent || '';
            this._innerHTML = '';
            this.src = this._attrs.src || '';
            this.href = this._attrs.href || '';
            this.value = this._attrs.value || '';
            this.name = this._attrs.name || '';
            this.type = this._attrs.type || '';
            this.complete = Boolean(opts.complete);
            this.naturalWidth = typeof opts.naturalWidth === 'number' ? opts.naturalWidth : 100;
            this._listeners = {};
            this.classList = {
                contains: (c) => this.className.split(/\s+/).filter(Boolean).includes(c),
                add: (c) => { if (!this.classList.contains(c)) this.className = (this.className + ' ' + c).trim(); },
                remove: (c) => { this.className = this.className.split(/\s+/).filter((x) => x && x !== c).join(' '); }
            };
        }
        get isConnected() { let c = this; while (c) { if (c === htmlEl) return true; c = c.parentNode; } return false; }
        get firstChild() { return this.childNodes[0] || null; }
        get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
        get nextSibling() {
            if (!this.parentNode) return null;
            const i = this.parentNode.childNodes.indexOf(this);
            return (i >= 0 && i + 1 < this.parentNode.childNodes.length) ? this.parentNode.childNodes[i + 1] : null;
        }
        get textContent() { return this._text || this.childNodes.map((c) => c.textContent).join(''); }
        set textContent(v) { this._text = String(v); }
        get innerHTML() { return this._innerHTML; }
        set innerHTML(v) { this._innerHTML = String(v); if (v === '') this.childNodes = []; }
        setAttribute(k, v) { this._attrs[k] = String(v); if (k === 'id') this.id = String(v); }
        getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; }
        hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
        removeAttribute(k) { delete this._attrs[k]; if (k === 'style') this.style = new MockStyle(); }
        appendChild(c) {
            if (c.parentNode) { const i = c.parentNode.childNodes.indexOf(c); if (i >= 0) c.parentNode.childNodes.splice(i, 1); }
            c.parentNode = this; this.childNodes.push(c); return c;
        }
        insertBefore(c, ref) {
            if (c.parentNode) { const i = c.parentNode.childNodes.indexOf(c); if (i >= 0) c.parentNode.childNodes.splice(i, 1); }
            c.parentNode = this;
            const i = this.childNodes.indexOf(ref);
            if (i >= 0) this.childNodes.splice(i, 0, c); else this.childNodes.push(c);
            return c;
        }
        remove() { if (this.parentNode) { const i = this.parentNode.childNodes.indexOf(this); if (i >= 0) this.parentNode.childNodes.splice(i, 1); this.parentNode = null; } }
        addEventListener(t, fn) { if (!this._listeners[t]) this._listeners[t] = []; this._listeners[t].push(fn); }
        removeEventListener() {}
        matches(sel) {
            return sel.split(',').map((s) => s.trim()).some((p) => {
                if (p === 'a[href]') return this.tagName === 'A' && this.hasAttribute('href');
                if (p === 'input[type="button"][onclick*="job.php"]') return this.tagName === 'INPUT' && this.type === 'button' && (this.getAttribute('onclick') || '').includes('job.php');
                if (p === 'button[onclick*="job.php"]') return this.tagName === 'BUTTON' && (this.getAttribute('onclick') || '').includes('job.php');
                if (p === 'textarea[name="atc_content"]') return this.tagName === 'TEXTAREA' && this.name === 'atc_content';
                if (p === 'input[name="atc_title"]') return this.tagName === 'INPUT' && this.name === 'atc_title';
                if (p === 'input[type="submit"][name="Submit"]') return this.tagName === 'INPUT' && this.type === 'submit' && this.name === 'Submit';
                if (p === 'input[type="submit"]') return this.tagName === 'INPUT' && this.type === 'submit';
                if (p === 'button[type="submit"]') return this.tagName === 'BUTTON' && this.type === 'submit';
                if (p === 'input[name^="voteid"]') return this.tagName === 'INPUT' && this.name.startsWith('voteid');
                if (p === 'link[data-sp-prefetch="1"]') return this.tagName === 'LINK' && this.getAttribute('data-sp-prefetch') === '1';
                if (p === 'script[data-sp-speculation="1"]') return this.tagName === 'SCRIPT' && this.getAttribute('data-sp-speculation') === '1';
                if (p === 'tr.sp-pin-toggle-row') return this.tagName === 'TR' && this.classList.contains('sp-pin-toggle-row');
                if (p === '[data-sp-pinned="1"]') return this.getAttribute('data-sp-pinned') === '1';
                if (p === '[data-sp-normal-sep="1"]') return this.getAttribute('data-sp-normal-sep') === '1';
                if (p.startsWith('#')) return this.id === p.slice(1);
                if (p.startsWith('.')) return this.classList.contains(p.slice(1));
                return p.toUpperCase() === this.tagName;
            });
        }
        closest(sel) { let c = this; while (c) { if (c.matches(sel)) return c; c = c.parentNode; } return null; }
        querySelector(sel) { const a = this.querySelectorAll(sel); return a.length ? a[0] : null; }
        querySelectorAll(sel) {
            const out = [];
            const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 1) { if (sel === '*' || c.matches(sel)) out.push(c); walk(c); } } };
            walk(this);
            return out;
        }
    }

    const htmlEl = new MockEl('html', { className: 'rinsp-dark-mode', dataset: { rinspInstalled: '3' } });
    const headEl = new MockEl('head');
    const bodyEl = new MockEl('body');
    htmlEl.appendChild(headEl);
    htmlEl.appendChild(bodyEl);

    // Rin+ injects unmarked <style> elements for customCss & darkThemeCss
    const rinspStyle = new MockEl('style', { textContent: ':root{--rinsp-text-color-orange:#dd8800}.rinsp-quick-action{background:#fff}' });
    const siteStyle = new MockEl('style', { textContent: '.site-card{background-color:#ffffff;color:#111111}' });
    headEl.appendChild(rinspStyle);
    headEl.appendChild(siteStyle);

    // Links, Rin+ deferred image, Rin+ reply-refresh-free form, Rin+ sell relay button, Rin+ title hint & Rin+ announcement toggler
    const linkRead = new MockEl('a', { attrs: { href: 'read.php?tid-100.html' }, textContent: '帖子100' });
    const linkWall = new MockEl('a', { attrs: { href: 'thread_new.php?fid-16-page-1.html' }, textContent: '[点击进入图墙模式]' });
    const linkMsg = new MockEl('a', { attrs: { href: 'message.php?action-read-mid-1.html' }, textContent: '短消息' });
    const deferImg = new MockEl('img', { attrs: { src: 'https://img.example.com/a.jpg', 'data-rinsp-defer-src': 'https://img.example.com/a.jpg' }, complete: true, naturalWidth: 0 });
    const rinspReplyForm = new MockEl('form', { className: 'rinsp-reply-refresh-free', attrs: { name: 'FORM', action: 'post.php?', method: 'post' } });
    const rinspTitleWrap = new MockEl('div', { attrs: { 'data-sp-title-wrap': '1' } });
    const rinspTitleInput = new MockEl('input', { attrs: { name: 'atc_title', value: '测试标题' } });
    const rinspTitleHint = new MockEl('span', { className: 'rinsp-input-max-hint', textContent: '12/300' });
    rinspTitleWrap.appendChild(rinspTitleInput);
    rinspTitleWrap.appendChild(rinspTitleHint);
    const rinspTa = new MockEl('textarea', { attrs: { name: 'atc_content', onkeydown: 'quickpost(event)' } });
    const rinspSubmit = new MockEl('input', { attrs: { type: 'submit', name: 'Submit', value: '提 交' } });
    rinspReplyForm.appendChild(rinspTitleWrap);
    rinspReplyForm.appendChild(rinspTa);
    rinspReplyForm.appendChild(rinspSubmit);

    const quoteBox = new MockEl('div', { className: 'quote jumbotron rinsp-sell-5' });
    const rinspRelayBuy = new MockEl('input', { className: 'btn rinsp-sell-relay-button', attrs: { type: 'button', value: '愿意购买, 售价 5 SP' } });
    const origBuyBtn = new MockEl('input', { className: 'btn rinsp-sell-enhanced', attrs: { type: 'button', value: '愿意购买', onclick: "location.href='job.php?action=buytopic&tid=100'" } });
    quoteBox.appendChild(rinspRelayBuy);
    quoteBox.appendChild(origBuyBtn);

    const ajaxTable = new MockEl('table', { id: 'ajaxtable' });
    const headTr = new MockEl('tr', { className: 'tr2' });
    headTr.appendChild(new MockEl('td', { textContent: '文章' }));
    const annTr = new MockEl('tr', { className: 'tr3 rinsp-top-announcement-row rinsp-announcement-folded' });
    annTr.appendChild(new MockEl('a', { className: 'rinsp-announcement-toggler' }));
    const pinTr = new MockEl('tr', { className: 'tr3 rinsp-announcement-row-folded' });
    const sepTr = new MockEl('tr', { className: 'tr2' });
    sepTr.appendChild(new MockEl('td', { attrs: { colspan: '5' }, textContent: '普通主题' }));
    [headTr, annTr, pinTr, sepTr].forEach((r) => ajaxTable.appendChild(r));

    const voteForm = new MockEl('form', { attrs: { action: 'job.php?action=vote', method: 'post', name: 'vote' } });
    const voteRadio = new MockEl('input', { attrs: { type: 'radio', name: 'voteid[]', value: '0' } });
    voteRadio.checked = true;
    const voteBtn = new MockEl('input', { attrs: { type: 'submit', value: '提 交' } });
    voteForm.appendChild(voteRadio);
    voteForm.appendChild(voteBtn);

    [linkRead, linkWall, linkMsg, deferImg, rinspReplyForm, quoteBox, ajaxTable, voteForm].forEach((n) => bodyEl.appendChild(n));

    const docListeners = {};
    const docCaptureListeners = {};
    const winListeners = {};
    const fetchLog = [];
    const replacedUrls = [];
    const sessionMap = new Map();

    const locObj = {
        origin: 'https://www.spring-plus.net',
        href: 'https://www.spring-plus.net/thread.php?fid-9.html',
        pathname: '/thread.php',
        search: '?fid-9.html',
        replace: (u) => replacedUrls.push(u)
    };
    const doc = {
        readyState: 'loading',
        title: '茶馆 - 南+',
        documentElement: htmlEl,
        head: headEl,
        body: bodyEl,
        styleSheets: [
            { ownerNode: rinspStyle, cssRules: [{ type: 1, selectorText: '.rinsp-quick-action', style: { backgroundColor: '#ffffff' } }] },
            { ownerNode: siteStyle, cssRules: [{ type: 1, selectorText: '.site-card', style: { backgroundColor: '#ffffff', color: '#111111' } }] }
        ],
        createElement: (t) => new MockEl(t),
        createDocumentFragment: () => new MockEl('#FRAGMENT'),
        adoptNode: (n) => n,
        getElementById: (id) => htmlEl.querySelector('#' + id),
        querySelector: (sel) => htmlEl.querySelector(sel),
        querySelectorAll: (sel) => htmlEl.querySelectorAll(sel),
        addEventListener: (t, fn, opts) => {
            if (!docListeners[t]) docListeners[t] = [];
            docListeners[t].push(fn);
            if (opts === true || (opts && opts.capture === true)) {
                if (!docCaptureListeners[t]) docCaptureListeners[t] = [];
                docCaptureListeners[t].push(fn);
            }
        }
    };
    const win = {
        location: locObj,
        scrollY: 0,
        scrollTo: () => {},
        history: { replaceState: () => {}, pushState: () => {} },
        localStorage: { getItem: () => null, setItem: () => {} },
        matchMedia: () => ({ matches: true, addEventListener: () => {} }),
        addEventListener: (t, fn) => { if (!winListeners[t]) winListeners[t] = []; winListeners[t].push(fn); }
    };
    const MockHTMLScriptElement = function () {};
    MockHTMLScriptElement.supports = (type) => type === 'speculationrules';

    const sandbox = {
        console, setTimeout, clearTimeout, URL, URLSearchParams, TextDecoder, TextEncoder, AbortController,
        HTMLScriptElement: MockHTMLScriptElement,
        sessionStorage: { getItem: (k) => (sessionMap.has(k) ? sessionMap.get(k) : null), setItem: (k, v) => sessionMap.set(k, String(v)) },
        fetch: async (urlStr, opts) => {
            fetchLog.push(`${(opts && opts.method) || 'GET'}:${urlStr}`);
            const html = '<html><head><meta http-equiv="refresh" content="2;url=read.php?tid=100"></head><body><center>投票成功</center></body></html>';
            const buf = Buffer.from(html, 'utf8');
            return { ok: true, status: 200, url: urlStr, headers: { get: () => 'text/html; charset=utf-8' }, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
        },
        document: doc,
        window: win,
        GM_getValue: (_k, d) => d,
        GM_setValue: () => {},
        GM_registerMenuCommand: () => 1,
        GM_unregisterMenuCommand: () => {}
    };

    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: builtScriptPath });
    doc.readyState = 'interactive';
    (docListeners.DOMContentLoaded || []).forEach((fn) => fn());

    // 1. Root detection, Rin+ stylesheet protection & CSSOM skip
    assert.strictEqual(htmlEl.getAttribute('data-sp-rinsp'), '1', 'Rin+ presence sets data-sp-rinsp="1"');
    assert.strictEqual(rinspStyle.getAttribute('data-sp-site-style'), null, 'Rin+ <style> is NOT tagged as site style (protected from cleanup)');
    assert.strictEqual(siteStyle.getAttribute('data-sp-site-style'), '1', 'regular site <style> is tagged normally');
    const autoCss = doc.getElementById('sp-dark-auto-css');
    assert.ok(autoCss && autoCss.textContent.includes('.site-card') && !autoCss.textContent.includes('.rinsp-quick-action'), 'css_compiler skips Rin+ stylesheets while compiling regular site sheets');

    // 2. Simulate Rin+ clearing html[style] at complete -> window.load restores background-color & color-scheme
    htmlEl.removeAttribute('style');
    assert.strictEqual(htmlEl.style.getPropertyValue('background-color'), '');
    (winListeners.load || []).forEach((fn) => fn());
    assert.ok(htmlEl.style.getPropertyValue('background-color'), 'window.load restores html root background-color after Rin+ removeAttribute("style")');
    assert.strictEqual(htmlEl.style.getPropertyValue('color-scheme'), 'dark', 'window.load restores color-scheme:dark');

    // 3. Dual-dark-mode one-time notice
    const dualNotice = doc.getElementById('sp-turbo-notice');
    assert.ok(dualNotice && dualNotice.textContent.includes('凛+'), 'shows friendly notice when both dark modes are enabled');
    assert.strictEqual(sessionMap.get('sp_dark_rinsp_dual_warned'), '1', 'dual-dark notice recorded in sessionStorage (once per session)');

    // 4. MPA Dual-Mode Turbo: hover uses Speculation Rules prefetch (0 JS fetch), skips message.php, normal click stays native MPA!
    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkRead }));
    await new Promise((r) => setTimeout(r, 85));
    assert.strictEqual(fetchLog.length, 0, 'MPA compat hover uses Speculation Rules instead of JS fetch');
    const specScript = headEl.querySelector('script[data-sp-speculation="1"]');
    assert.ok(specScript && specScript.type === 'speculationrules' && specScript.textContent.includes('read.php?tid-100.html'), 'injects Speculation Rules prefetch for hovered thread');

    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkWall }));
    await new Promise((r) => setTimeout(r, 85));
    assert.ok(headEl.querySelector('script[data-sp-speculation="1"]').textContent.includes('thread_new.php?fid-16-page-1.html'), 'thread_new.php pic-wall link is eligible for Turbo / MPA Speculation Rules prefetch');

    (docListeners.pointerenter || []).forEach((fn) => fn({ target: linkMsg }));
    await new Promise((r) => setTimeout(r, 85));
    assert.ok(!headEl.querySelector('script[data-sp-speculation="1"]').textContent.includes('message.php'), 'MPA prefetch still skips message.php (prevents premature mark-as-read)');

    let linkClickPrevented = false;
    (docListeners.click || []).forEach((fn) => fn({ target: linkRead, button: 0, defaultPrevented: false, preventDefault() { linkClickPrevented = true; } }));
    assert.strictEqual(linkClickPrevented, false, 'MPA compat lets browser perform native navigation so Rin+ initializes cleanly on every page');

    // 5. Conflict avoidance: buy, reply-refresh-free, Ctrl+Enter, defer images, title counter, announcement folder
    let buyPrevented = false;
    (docCaptureListeners.click || []).forEach((fn) => fn({ target: origBuyBtn, button: 0, defaultPrevented: false, preventDefault() { buyPrevented = true; }, stopImmediatePropagation() {} }));
    assert.strictEqual(buyPrevented, false, 'yields buytopic button to Rin+ when rinsp-sell-enhanced / relay button present');

    let replyPrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: rinspReplyForm, submitter: rinspSubmit, defaultPrevented: false, preventDefault() { replyPrevented = true; } }));
    assert.strictEqual(replyPrevented, false, 'yields .rinsp-reply-refresh-free form submit to Rin+ (no double reply)');

    let ctrlEnterStopped = false;
    (docCaptureListeners.keydown || []).forEach((fn) => fn({ target: rinspTa, key: 'Enter', keyCode: 13, ctrlKey: true, defaultPrevented: false, isComposing: false, preventDefault() {}, stopImmediatePropagation() { ctrlEnterStopped = true; } }));
    assert.strictEqual(ctrlEnterStopped, false, 'yields Ctrl+Enter inside .rinsp-reply-refresh-free to Rin+');

    assert.strictEqual(deferImg.getAttribute('data-sp-img-fallback'), null, 'broken_images skips Rin+ data-rinsp-defer-src deferred placeholder images');
    const spTitleWc = rinspTitleWrap.querySelector('.sp-title-wc');
    assert.ok(!spTitleWc || spTitleWc.style.display === 'none', 'word_count hides duplicate .sp-title-wc when Rin+ .rinsp-input-max-hint exists');
    const pinToggleBar = ajaxTable.querySelector('tr.sp-pin-toggle-row');
    assert.ok(pinToggleBar, 'pinned_threads keeps authoritative toggle bar when Rin+ announcement folding is present');
    assert.strictEqual(annTr.getAttribute('data-sp-pinned'), '1', 'Rin+ top announcement row is managed by our pinned bar');
    assert.strictEqual(pinTr.getAttribute('data-sp-pinned'), '1', 'Rin+ folded pinned row is managed by our pinned bar');
    (pinToggleBar._listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    assert.strictEqual(htmlEl.getAttribute('data-sp-pin-collapsed'), '1', 'clicking our pinned toggle bar cleanly collapses pinned rows alongside Rin+');

    // 6. Vote form in MPA compat mode: skips 2s wait and calls location.replace (so Rin+ reloads cleanly)
    let votePrevented = false;
    (docListeners.submit || []).forEach((fn) => fn({ target: voteForm, submitter: voteBtn, defaultPrevented: false, preventDefault() { votePrevented = true; } }));
    assert.strictEqual(votePrevented, true, 'vote submit still skips 2s redirect page in MPA compat mode');
    await new Promise((r) => setTimeout(r, 40));
    assert.strictEqual(replacedUrls[replacedUrls.length - 1], 'https://www.spring-plus.net/read.php?tid=100', 'MPA vote success navigates via location.replace so Rin+ stays intact');

    // 7. Settings modal reflects Rin+ compat mode & dual-dark warning
    const fabBtn = doc.getElementById('sp-dark-fab');
    (fabBtn._listeners.contextmenu || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    const modal = doc.getElementById('sp-dark-settings-mask');
    assert.ok(modal && modal.innerHTML.includes('已检测到「凛+」：自动启用 MPA 兼容加速'), 'settings modal displays Rin+ MPA compat status');
    assert.ok(modal.innerHTML.includes('检测到凛+自带暗黑同时开启'), 'settings modal displays dual-dark warning');

    console.log('[PASS] Suite 9: Rin+ (demo.js) coexistence, dual-mode Turbo Speculation Rules prefetch, CSSOM protection & 7-point conflict avoidance');
}

(async () => {
    runStaticAudit();
    runPerfAndModColumnTests();
    runCollapsePersistenceTests();
    runStylesheetCompilerTests();
    await runTurboNavigationTests();
    runBrokenImageTests();
    await runDecoupledTurboAndUiManagerTests();
    runLateBootHintTests();
    await runRinspCompatTests();
    console.log('\nALL 9 SPRING_PLUS_DARK TEST SUITES PASSED!');
})().catch((err) => {
    console.error(err);
    process.exit(1);
});
