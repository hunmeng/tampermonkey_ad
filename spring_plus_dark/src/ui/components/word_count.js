let spWordCountEncoder = null;

function getUtf8ByteLength(str) {
    if (!str) return 0;
    if (typeof TextEncoder === 'function') {
        if (!spWordCountEncoder) spWordCountEncoder = new TextEncoder();
        return spWordCountEncoder.encode(str).length;
    }
    let bytes = 0;
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        if (c <= 0x7f) bytes += 1;
        else if (c <= 0x7ff) bytes += 2;
        else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i++; }
        else bytes += 3;
    }
    return bytes;
}

function getPhpwindByteLength(text, isMultiline) {
    if (!text) return 0;
    // 与 PHPWind 服务端保持一致：textarea 按 CRLF 换行并经 HTML 实体转义后计算 UTF-8 字节数
    const posted = (isMultiline ? String(text).replace(/\r\n|\r|\n/g, '\r\n') : String(text))
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    return getUtf8ByteLength(posted);
}

function countUnicodeChars(str) {
    return str ? Array.from(String(str)).length : 0;
}

function parseSitePostLimits(ctx) {
    const route = ctx && ctx.route;
    if (route && route.name === 'message') {
        return { minBytes: 0, maxBytes: 1500, titleMaxChars: 0, titleMaxBytes: 75 };
    }
    let minBytes = 0;
    let maxBytes = 50000;
    const scanCode = (code) => {
        if (!code) return;
        const minM = code.match(/\bpostminchars\s*=\s*(?:parseInt\s*\(\s*['"]?)?(\d+)/);
        if (minM) minBytes = parseInt(minM[1], 10) || 0;
        const maxM = code.match(/\bpostmaxchars\s*=\s*(?:parseInt\s*\(\s*['"]?)?(\d+)/);
        if (maxM) {
            const v = parseInt(maxM[1], 10);
            if (v > 0) maxBytes = v;
        } else {
            const rangeM = code.match(/系统限制[^\d]{0,8}(\d+)\s*到\s*(\d+)/);
            if (rangeM) {
                minBytes = parseInt(rangeM[1], 10) || 0;
                const v = parseInt(rangeM[2], 10);
                if (v > 0) maxBytes = v;
            }
        }
    };
    if (ctx && typeof ctx.html === 'string' && ctx.html) {
        scanCode(ctx.html);
    } else {
        const scripts = document.querySelectorAll ? document.querySelectorAll('script') : [];
        for (let i = 0; i < scripts.length; i++) {
            const s = scripts[i];
            if (s.src || (s.getAttribute && s.getAttribute('src'))) continue;
            scanCode(s.textContent || '');
        }
    }
    return { minBytes, maxBytes, titleMaxChars: 100, titleMaxBytes: 300 };
}

/**
 * 发帖 / 回复 / 短消息「字数检查」增强组件
 * - 捕获阶段拦截原生 checklength()，消除阻塞式白底 window.alert()，改用深/浅色轻提示展示完整统计
 * - 实时统计正文字符数、去空白字数、行数与 PHPWind UTF-8 字节数（兼容 WindCode 与所见即所得 iframe）
 * - 发帖页 / 短消息标题框旁显示实时字数与超限预警
 */
function createWordCountComponent(options) {
    const opts = options || {};
    const notify = typeof opts.onNotice === 'function' ? opts.onNotice : null;

    let globalBound = false;
    let activeForm = null;
    let activeTextarea = null;
    let activeTitleInput = null;
    let activeTitleBadge = null;
    let activeTriggers = [];
    let activeLimits = { minBytes: 0, maxBytes: 50000, titleMaxChars: 100, titleMaxBytes: 300 };
    let debounceTimer = null;
    let iframeDelayTimer = null;
    const boundInputs = new WeakSet();
    const boundIframeDocs = new WeakSet();

    function isCheckLengthTrigger(node) {
        if (!node) return null;
        const el = node.nodeType === 3 ? node.parentNode : node;
        if (!el || el.nodeType !== 1) return null;
        const btn = el.closest ? el.closest('a, button, input[type="button"]') : el;
        if (!btn) return null;
        if (btn.getAttribute && btn.getAttribute('data-sp-word-check') === '1') return btn;
        const onclick = (btn.getAttribute && btn.getAttribute('onclick')) || '';
        const href = (btn.getAttribute && btn.getAttribute('href')) || '';
        if (/checklength\s*\(/i.test(onclick) || /checklength\s*\(/i.test(href)) return btn;
        const txt = (btn.tagName === 'INPUT' ? btn.value : btn.textContent) || '';
        if (btn.tagName === 'A' && btn.closest && btn.closest('#editor-tool') && txt.trim().startsWith('字数')) {
            return btn;
        }
        return null;
    }

    function findContentTextarea(scope) {
        const root = scope || document;
        if (!root || !root.querySelector) return null;
        return root.querySelector('textarea[name="atc_content"]') || root.querySelector('textarea#textarea');
    }

    function findFormForTrigger(trigger) {
        if (trigger && trigger.closest) {
            const f = trigger.closest('form');
            if (f && findContentTextarea(f)) return f;
        }
        if (activeForm && activeForm.isConnected) return activeForm;
        const ta = findContentTextarea(document);
        return ta && ta.closest ? ta.closest('form') : null;
    }

    function findEditorIframe(form) {
        const scope = form || document;
        if (!scope || !scope.querySelector) return null;
        return scope.querySelector('#htmlarea iframe') ||
            scope.querySelector('.wysiwyg iframe') ||
            (document.querySelector ? document.querySelector('#htmlarea iframe') : null);
    }

    function isWysiwygActive(form) {
        const tab = document.getElementById ? document.getElementById('wy_htmlmode') : null;
        if (tab && tab.classList && tab.classList.contains('buttonPressed')) return true;
        const ta = findContentTextarea(form);
        const ifr = findEditorIframe(form);
        return Boolean(ifr && ta && ta.style && ta.style.display === 'none');
    }

    function readContentText(form) {
        if (isWysiwygActive(form)) {
            const ifr = findEditorIframe(form);
            try {
                const iDoc = ifr && (ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document));
                if (iDoc && iDoc.body) {
                    const raw = typeof iDoc.body.innerText === 'string' ? iDoc.body.innerText : (iDoc.body.textContent || '');
                    const cleaned = raw === '\n' ? '' : raw.replace(/\r?\n$/, '');
                    return { text: cleaned, isWysiwyg: true };
                }
            } catch (_) { /* fallback to textarea */ }
        }
        const ta = findContentTextarea(form);
        return { text: ta ? (ta.value || '') : '', isWysiwyg: false };
    }

    function computeStats(form, limits) {
        const lim = limits || activeLimits;
        const { text, isWysiwyg } = readContentText(form);
        const chars = countUnicodeChars(text);
        const nonSpaceChars = countUnicodeChars(text.replace(/\s+/g, ''));
        const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
        const bytes = getPhpwindByteLength(text, true);
        const overMax = lim.maxBytes > 0 && bytes > lim.maxBytes;
        const underMin = lim.minBytes > 0 && bytes < lim.minBytes;
        const nearMax = !overMax && lim.maxBytes > 0 && bytes >= Math.floor(lim.maxBytes * 0.85);

        const titleInput = (form && form.querySelector)
            ? (form.querySelector('input[name="atc_title"]') || form.querySelector('input[name="msg_title"]'))
            : null;
        let title = null;
        if (titleInput) {
            const rawTitle = (titleInput.value || '').trim();
            const titleChars = countUnicodeChars(rawTitle);
            const titleBytes = getPhpwindByteLength(rawTitle, false);
            const titleOver = (lim.titleMaxChars > 0 && titleChars > lim.titleMaxChars) ||
                (lim.titleMaxBytes > 0 && titleBytes > lim.titleMaxBytes);
            const titleNear = !titleOver && (
                (lim.titleMaxChars > 0 && titleChars >= Math.floor(lim.titleMaxChars * 0.85)) ||
                (lim.titleMaxBytes > 0 && titleBytes >= Math.floor(lim.titleMaxBytes * 0.85))
            );
            title = {
                chars: titleChars,
                bytes: titleBytes,
                maxChars: lim.titleMaxChars,
                maxBytes: lim.titleMaxBytes,
                over: titleOver,
                near: titleNear
            };
        }

        return {
            chars,
            nonSpaceChars,
            lines,
            bytes,
            minBytes: lim.minBytes,
            maxBytes: lim.maxBytes,
            overMax,
            underMin,
            nearMax,
            isWysiwyg,
            title
        };
    }

    function formatCompactNumber(n) {
        return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function updateUI() {
        if (!activeForm || !activeForm.isConnected) return;
        const st = computeStats(activeForm, activeLimits);
        const state = st.overMax || (st.underMin && st.bytes > 0) ? 'error' : (st.nearMax ? 'warn' : '');
        let label = '字数检查';
        if (st.chars > 0 || st.bytes > 0) {
            if (st.overMax) label = `字数超限 · ${st.bytes}/${st.maxBytes}B`;
            else if (st.underMin) label = `字数不足 · ${st.bytes}/${st.minBytes}B`;
            else label = st.maxBytes > 0 ? `字数 ${st.chars} · ${st.bytes}/${st.maxBytes}B` : `字数 ${st.chars} · ${st.bytes}B`;
        }
        const tip = `正文 ${st.chars} 字（去空白 ${st.nonSpaceChars} 字）/ ${st.bytes} 字节（限制 ${st.minBytes}~${st.maxBytes} 字节），点击查看详情`;

        for (let i = 0; i < activeTriggers.length; i++) {
            const tr = activeTriggers[i];
            if (!tr || !tr.isConnected) continue;
            if (tr.tagName === 'INPUT') tr.value = label;
            else tr.textContent = label;
            tr.setAttribute('title', tip);
            if (state) tr.setAttribute('data-sp-count-state', state);
            else tr.removeAttribute('data-sp-count-state');
        }

        if (activeTitleBadge && activeTitleBadge.isConnected && st.title) {
            const rinspHint = activeTitleBadge.parentNode && activeTitleBadge.parentNode.querySelector &&
                activeTitleBadge.parentNode.querySelector('.rinsp-input-max-hint');
            if (rinspHint) {
                activeTitleBadge.style.display = 'none';
            } else {
                if (activeTitleBadge.style && activeTitleBadge.style.display === 'none') activeTitleBadge.style.display = '';
                const t = st.title;
                let badgeText = '';
                if (t.maxChars > 0) {
                    badgeText = (t.maxBytes > 0 && t.bytes > t.maxBytes)
                        ? `${t.bytes}/${t.maxBytes}B 超限`
                        : `${t.chars}/${t.maxChars} 字`;
                } else if (t.maxBytes > 0) {
                    badgeText = `${t.bytes}/${t.maxBytes}B`;
                }
                activeTitleBadge.textContent = badgeText;
                activeTitleBadge.setAttribute('title', `标题：${t.chars} 字 / ${t.bytes} 字节${t.maxBytes ? `（上限 ${t.maxChars ? `${t.maxChars} 字 / ` : ''}${t.maxBytes} 字节）` : ''}`);
                const tState = t.over ? 'error' : (t.near ? 'warn' : '');
                if (tState) activeTitleBadge.setAttribute('data-sp-count-state', tState);
                else activeTitleBadge.removeAttribute('data-sp-count-state');
            }
        }
    }

    function scheduleUpdate(delayMs) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            debounceTimer = null;
            updateUI();
        }, typeof delayMs === 'number' ? delayMs : 60);
    }

    function bindWysiwygIframeListeners() {
        if (!activeForm || !activeForm.isConnected) return;
        const ifr = findEditorIframe(activeForm);
        if (!ifr) return;
        try {
            const iDoc = ifr.contentDocument || (ifr.contentWindow && ifr.contentWindow.document);
            if (!iDoc || boundIframeDocs.has(iDoc) || typeof iDoc.addEventListener !== 'function') return;
            boundIframeDocs.add(iDoc);
            const onEdit = () => scheduleUpdate(60);
            iDoc.addEventListener('input', onEdit);
            iDoc.addEventListener('keyup', onEdit);
        } catch (_) { /* cross-origin */ }
    }

    function showDetailedCheck(trigger) {
        const form = findFormForTrigger(trigger);
        if (!form) return;
        if (form === activeForm) updateUI();
        const st = computeStats(form, activeLimits);
        const lines = [];
        const maxPart = st.maxBytes > 0 ? ` / ${formatCompactNumber(st.maxBytes)} 字节` : ' 字节';
        let statusNote = '';
        if (st.overMax) {
            statusNote = `（超出 ${formatCompactNumber(st.bytes - st.maxBytes)} 字节）`;
        } else if (st.underMin) {
            statusNote = `（最少需 ${formatCompactNumber(st.minBytes)} 字节，还差 ${formatCompactNumber(st.minBytes - st.bytes)} 字节）`;
        } else if (st.maxBytes > 0) {
            statusNote = `（剩余 ${formatCompactNumber(st.maxBytes - st.bytes)} 字节）`;
        }
        lines.push(`正文：${formatCompactNumber(st.chars)} 字（去空白 ${formatCompactNumber(st.nonSpaceChars)} 字${st.lines > 1 ? `，${st.lines} 行` : ''}）· ${formatCompactNumber(st.bytes)}${maxPart}${statusNote}${st.isWysiwyg ? ' [所见即所得]' : ''}`);

        if (st.title && (st.title.chars > 0 || st.title.over)) {
            const t = st.title;
            const charPart = t.maxChars > 0 ? `${t.chars} / ${t.maxChars} 字 · ` : `${t.chars} 字 · `;
            const bytePart = t.maxBytes > 0 ? `${t.bytes} / ${t.maxBytes} 字节` : `${t.bytes} 字节`;
            lines.push(`标题：${charPart}${bytePart}${t.over ? '（已超出上限）' : ''}`);
        }

        let level = 'info';
        let title = '字数检查';
        if (st.overMax) {
            level = 'error';
            title = '正文字数超出限制';
        } else if (st.underMin) {
            level = 'error';
            title = '正文字数不足';
        } else if (st.title && st.title.over) {
            level = 'error';
            title = '标题字数超出限制';
        } else if (st.bytes > 0) {
            level = 'success';
            title = '字数检查正常';
        }

        const payload = { level, title, message: lines.join('\n') };
        if (notify && notify(payload) === true) return;
        if (typeof window.alert === 'function') {
            try { window.alert(`${title}\n${payload.message}`); } catch (_) { /* ignore */ }
        }
    }

    function mountForm(ctx) {
        const ta = findContentTextarea(document);
        if (!ta) return;
        const form = ta.closest ? ta.closest('form') : null;
        if (!form) return;

        activeForm = form;
        activeTextarea = ta;
        activeLimits = parseSitePostLimits(ctx);
        activeTriggers = [];

        // 1. 收集页面原生「字数检查」入口（#editor-tool 或表单内 onclick/href="checklength(...)"）
        const candidates = form.querySelectorAll ? Array.from(form.querySelectorAll('a, button, input[type="button"]')) : [];
        const editorTool = document.getElementById ? document.getElementById('editor-tool') : null;
        if (editorTool && editorTool.querySelectorAll) {
            const toolLinks = editorTool.querySelectorAll('a, button');
            for (let i = 0; i < toolLinks.length; i++) {
                if (candidates.indexOf(toolLinks[i]) === -1) candidates.push(toolLinks[i]);
            }
        }
        for (let i = 0; i < candidates.length; i++) {
            const tr = isCheckLengthTrigger(candidates[i]);
            if (tr && activeTriggers.indexOf(tr) === -1) {
                tr.setAttribute('data-sp-word-check', '1');
                activeTriggers.push(tr);
            }
        }

        // 2. 若快速回复/短消息表单未自带「字数检查」按钮，则在提交按钮旁补充一枚紧凑实时字数胶囊
        if (!activeTriggers.length) {
            const existing = form.querySelector ? form.querySelector('.sp-wc-pill[data-sp-word-check="1"]') : null;
            if (existing) {
                activeTriggers.push(existing);
            } else {
                const submitBtn = form.querySelector &&
                    (form.querySelector('input[type="submit"][name="Submit"], button[type="submit"][name="Submit"]') ||
                     form.querySelector('input[type="submit"], button[type="submit"]'));
                const hostParent = (submitBtn && submitBtn.parentNode) || ta.parentNode;
                if (hostParent && typeof hostParent.insertBefore === 'function') {
                    const pill = document.createElement('a');
                    pill.href = 'javascript:;';
                    pill.setAttribute('role', 'button');
                    pill.className = 'sp-wc-pill';
                    pill.setAttribute('data-sp-word-check', '1');
                    pill.textContent = '字数检查';
                    if (submitBtn && submitBtn.parentNode === hostParent) {
                        hostParent.insertBefore(pill, submitBtn.nextSibling);
                    } else {
                        hostParent.appendChild(pill);
                    }
                    activeTriggers.push(pill);
                }
            }
        }

        // 3. 在发帖页标题行（[data-sp-title-wrap="1"]）或短消息标题框旁挂载实时标题字数计数
        activeTitleInput = form.querySelector
            ? (form.querySelector('input[name="atc_title"]') || form.querySelector('input[name="msg_title"]'))
            : null;
        activeTitleBadge = null;
        if (activeTitleInput && activeTitleInput.parentNode) {
            const titleParent = activeTitleInput.parentNode;
            const isPostTitleWrap = titleParent.getAttribute && titleParent.getAttribute('data-sp-title-wrap') === '1';
            const isMsgTitle = (activeTitleInput.name || activeTitleInput.getAttribute('name')) === 'msg_title';
            if (isPostTitleWrap || isMsgTitle) {
                let badge = titleParent.querySelector ? titleParent.querySelector('.sp-title-wc') : null;
                if (!badge) {
                    badge = document.createElement('span');
                    badge.className = 'sp-title-wc';
                    if (typeof titleParent.insertBefore === 'function') {
                        titleParent.insertBefore(badge, activeTitleInput.nextSibling);
                    } else {
                        titleParent.appendChild(badge);
                    }
                }
                activeTitleBadge = badge;
            }
        }

        // 4. 绑定实时输入事件（防抖 60ms，零卡顿）
        const bindField = (el) => {
            if (!el || boundInputs.has(el) || typeof el.addEventListener !== 'function') return;
            boundInputs.add(el);
            el.addEventListener('input', () => scheduleUpdate(60));
            el.addEventListener('change', () => updateUI());
        };
        bindField(activeTextarea);
        bindField(activeTitleInput);

        bindWysiwygIframeListeners();
        updateUI();
    }

    function unmount() {
        clearTimeout(debounceTimer);
        debounceTimer = null;
        clearTimeout(iframeDelayTimer);
        iframeDelayTimer = null;
        activeForm = null;
        activeTextarea = null;
        activeTitleInput = null;
        activeTitleBadge = null;
        activeTriggers = [];
    }

    function bindGlobal() {
        if (globalBound) return;
        globalBound = true;
        // 捕获阶段拦截「字数检查」点击，阻止原生阻塞式 alert()，并同步编辑器按钮/表情插入后的计数
        document.addEventListener('click', (e) => {
            if (!e) return;
            const trigger = isCheckLengthTrigger(e.target);
            if (trigger) {
                e.preventDefault();
                if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                else if (typeof e.stopPropagation === 'function') e.stopPropagation();
                showDetailedCheck(trigger);
                return;
            }
            if (!activeForm || !activeForm.isConnected) return;
            const raw = e.target;
            const el = raw && raw.nodeType === 3 ? raw.parentNode : raw;
            if (!el || !el.closest) return;
            if (el.id === 'wy_htmlmode' || el.closest('#wy_htmlmode')) {
                clearTimeout(iframeDelayTimer);
                iframeDelayTimer = setTimeout(() => {
                    bindWysiwygIframeListeners();
                    updateUI();
                }, 80);
                return;
            }
            if (el.closest('#editor-tab, #editor-button, #editor-tool, #editor-side, #smiliebox, #menu_show, #showface')) {
                scheduleUpdate(80);
            }
        }, true);
    }

    return {
        id: 'word-count',
        routes: '*',
        bindGlobal,
        mount: mountForm,
        afterHydrate(ctx) {
            if (!activeForm || !activeForm.isConnected) mountForm(ctx);
            else {
                activeLimits = parseSitePostLimits(ctx);
                bindWysiwygIframeListeners();
                updateUI();
            }
        },
        recheck: updateUI,
        unmount
    };
}
