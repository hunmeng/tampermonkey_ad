const ICON_SPRITE_SELECTOR_RE = /(threadrss|threadno|one-key|\.dig\b|\.listread|sp-dark-fab)/i;

function splitSelectorList(selText) {
    const out = [];
    let buf = '', depth = 0;
    for (let i = 0; i < selText.length; i++) {
        const ch = selText[i];
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
        if (ch === ',' && depth === 0) {
            if (buf.trim()) out.push(buf.trim());
            buf = '';
        } else {
            buf += ch;
        }
    }
    if (buf.trim()) out.push(buf.trim());
    return out;
}

function buildSafeWhereSelector(rawSelText) {
    if (!rawSelText) return '';
    const parts = splitSelectorList(rawSelText);
    const valid = [];
    for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        const lower = p.toLowerCase();
        if (lower === 'html' || lower === 'body' || lower === ':root' || lower === '*') continue;
        if (p.includes('::') || /:before\b|:after\b/i.test(p)) continue;
        if (p.includes(FAB_ID) || p.includes('data-sp-')) continue;
        valid.push(p);
    }
    return valid.length ? `html[data-sp-dark="1"] :where(${valid.join(',')})` : '';
}

function compileCssRules(ruleList, out) {
    if (!ruleList) return;
    for (let i = 0; i < ruleList.length; i++) {
        const rule = ruleList[i];
        if (!rule) continue;
        if (rule.type === 4 && rule.cssRules) {
            const inner = [];
            compileCssRules(rule.cssRules, inner);
            if (inner.length && rule.conditionText) out.push(`@media ${rule.conditionText}{${inner.join('\n')}}`);
            continue;
        }
        if (rule.type !== 1 || !rule.style || !rule.selectorText) continue;

        const st = rule.style;
        const decls = [];
        let darkenedBg = false;

        if (st.backgroundColor) {
            const bg = parseColor(st.backgroundColor);
            if (bg && bg.a >= 0.15) {
                const lum = relativeLuminance(bg);
                if (lum > 0.35) {
                    const { h, s } = rgbToHsl(bg);
                    if (h >= 32 && h <= 68 && s >= 0.25) decls.push('background-color:var(--sp-bg-tip)!important;');
                    else if (lum > 0.94) decls.push('background-color:var(--sp-bg-surface)!important;');
                    else decls.push('background-color:var(--sp-bg-elevated)!important;');
                    darkenedBg = true;
                }
            }
        }

        if (st.backgroundImage && st.backgroundImage !== 'none' && !ICON_SPRITE_SELECTOR_RE.test(rule.selectorText)) {
            const bgImg = st.backgroundImage;
            const rep = (st.backgroundRepeat || '').toLowerCase();
            const isTiled = rep === 'repeat' || rep === 'repeat-x' || rep === 'repeat-y';
            if (bgImg.includes('gradient(') || (bgImg.includes('url(') && (darkenedBg || isTiled || /images\/(colorimagination|wind|u|user|space|default|style)\//i.test(bgImg)))) {
                decls.push('background-image:none!important;');
            }
        }

        if (st.color) {
            const fg = parseColor(st.color);
            if (fg && fg.a >= 0.3) {
                const lum = relativeLuminance(fg);
                if (lum < 0.22) {
                    const boosted = brightenDarkTextColor(fg);
                    decls.push(`color:${boosted || (lum < 0.10 ? 'var(--sp-text-primary)' : 'var(--sp-text-secondary)')}!important;`);
                } else if (lum > 0.90 && rgbToHsl(fg).s < 0.15) {
                    decls.push('color:var(--sp-text-heading)!important;');
                }
            }
        }

        const bcs = [st.borderColor, st.borderTopColor, st.borderBottomColor, st.borderLeftColor, st.borderRightColor];
        for (let b = 0; b < bcs.length; b++) {
            if (!bcs[b]) continue;
            const bc = parseColor(bcs[b]);
            if (bc && bc.a >= 0.3) {
                const lum = relativeLuminance(bc);
                if (lum > 0.45 || lum < 0.02) {
                    decls.push('border-color:var(--sp-border)!important;');
                    break;
                }
            }
        }

        if (decls.length) {
            const scoped = buildSafeWhereSelector(rule.selectorText);
            if (scoped) out.push(`${scoped}{${decls.join('')}}`);
        }
    }
}

function recompileSiteStylesheets(autoStyleEl) {
    if (!document.styleSheets || !autoStyleEl) return;
    const out = [];
    for (let i = 0; i < document.styleSheets.length; i++) {
        const sheet = document.styleSheets[i];
        const owner = sheet.ownerNode;
        if (owner && (owner.id === STYLE_ID || owner.id === AUTO_STYLE_ID || (owner.getAttribute && owner.getAttribute('data-sp-ui-style') === '1'))) continue;
        try {
            if (sheet.cssRules && sheet.cssRules.length) {
                compileCssRules(sheet.cssRules, out);
            }
        } catch (_) { /* cross-origin */ }
    }
    autoStyleEl.textContent = out.join('\n');
}
