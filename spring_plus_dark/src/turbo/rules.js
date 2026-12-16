const TURBO_ALLOWED_RE = /^\/($|(index|thread|thread_new|read|post|u|notice|search|profile|message|plugin|hack|faq|sort|cate|member)\.php)/i;
const TURBO_JOB_ALLOWED_RE = /(action[-=](previous|tofloor|topost)|goto[-=](previous|next|lastpost))/i;
const TURBO_GLOBAL_BLOCKED_RE = /((action|actions|job|do|step)[-=](quit|logout|login|sign|clear|del|delete|erase|delfriend|addfriend)|\/simple\/|download\.php|attachment\/|rss\.php)/i;
const TURBO_PLUGIN_BLOCKED_RE = /((action|actions|job|do|step)[-=](apply|gain|get|buy|pay|sell|post|reply|job))/i;

function isTurboEligibleUrl(urlObj) {
    if (!urlObj || urlObj.origin !== window.location.origin) return false;
    const pathAndQuery = urlObj.pathname + urlObj.search;
    if (TURBO_GLOBAL_BLOCKED_RE.test(pathAndQuery)) return false;
    if (/^\/job\.php$/i.test(urlObj.pathname)) {
        return TURBO_JOB_ALLOWED_RE.test(urlObj.search);
    }
    if (/^\/(plugin|hack)\.php$/i.test(urlObj.pathname) && TURBO_PLUGIN_BLOCKED_RE.test(urlObj.search)) {
        return false;
    }
    if (/^\/post\.php$/i.test(urlObj.pathname) && /step[-=]2/i.test(urlObj.search)) {
        return false;
    }
    return TURBO_ALLOWED_RE.test(urlObj.pathname);
}

// 悬停预取不请求有副作用的页面（message.php 打开即标记已读）
const HOVER_PREFETCH_UNSAFE_RE = /^\/message\.php$/i;
const HOVER_PREFETCH_MAX_INFLIGHT = 2;

// 渐进上屏：仅大页面；已到达内容含 #main 且其后够多，响应头到达后再等一小段仍未下完时先显示
// u.php 为只读个人页（实测偶发尾部停顿：主体已到、最后几 KB 卡 0.7s）；
// profile/message/post 等表单页不预览，避免预览期间的输入被最终替换冲掉
const PREVIEW_ROUTES = ['index', 'thread', 'read', 'search', 'u'];
const PREVIEW_MIN_MAIN_CHARS = 8000;
const PREVIEW_DELAY_MS = 100;
// 数据常成批到达：条件满足后再等这么久，期间下载完成就跳过预览，免得白做一次替换
const PREVIEW_GRACE_MS = 40;
const PREVIEW_MAIN_RE = /\bid\s*=\s*["']?main["'\s>]/i;

// localStorage.spTurboStream = '0' 关闭渐进上屏（对比用）
function isProgressiveEnabled() {
    try {
        return !(window.localStorage && window.localStorage.getItem('spTurboStream') === '0');
    } catch (_) {
        return true;
    }
}

function isHoverPrefetchSafeUrl(urlObj) {
    return Boolean(urlObj) && !HOVER_PREFETCH_UNSAFE_RE.test(urlObj.pathname);
}

function isIndexSummaryWidgetAnchor(anchor, route) {
    if (!route || route.name !== 'index' || !anchor || !anchor.closest) return false;
    const cell = anchor.closest('td');
    if (
        !cell ||
        !cell.classList ||
        !cell.classList.contains('tal') ||
        !cell.classList.contains('y-style') ||
        !cell.classList.contains('e')
    ) {
        return false;
    }
    const card = cell.closest('.t');
    return Boolean(card && card.parentNode && card.parentNode.id === 'main');
}

function isTurboBlankAllowedAnchor(anchor, route) {
    if (!anchor || !anchor.closest) return false;
    if (isIndexSummaryWidgetAnchor(anchor, route)) return true;
    return Boolean(anchor.closest('#editor-main') || (/^\/post\.php$/i.test(window.location.pathname) && anchor.closest('form')));
}

function normalizeSameSiteHost(urlObj) {
    if (!urlObj) return urlObj;
    try {
        const cur = new URL(window.location.href);
        if (urlObj.origin === cur.origin) return urlObj;
        const curHost = cur.hostname.toLowerCase();
        const targetHost = urlObj.hostname.toLowerCase();
        const protoCompatible =
            urlObj.protocol === cur.protocol ||
            (cur.protocol === 'https:' && urlObj.protocol === 'http:');
        if (
            curHost &&
            targetHost &&
            protoCompatible &&
            targetHost.replace(/^www\./, '') === curHost.replace(/^www\./, '')
        ) {
            urlObj.protocol = cur.protocol;
            urlObj.hostname = curHost;
        }
    } catch (_) { /* ignore */ }
    return urlObj;
}

function getAnchorTurboUrl(anchor, route) {
    if (!anchor || anchor.tagName !== 'A') return null;
    if (anchor.hasAttribute('download') || anchor.getAttribute('onclick')) return null;
    const allowBlank = isTurboBlankAllowedAnchor(anchor, route);
    const target = (anchor.getAttribute('target') || '').toLowerCase();
    if (target && target !== '_self' && !(allowBlank && target === '_blank')) return null;
    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || /^javascript:/i.test(rawHref) || /^mailto:/i.test(rawHref)) return null;
    let urlObj = null;
    try { urlObj = new URL(rawHref, window.location.href); } catch (_) { return null; }
    normalizeSameSiteHost(urlObj);
    if (!isTurboEligibleUrl(urlObj)) return null;
    // 仅同页 hash 跳转交给浏览器原生平滑滚动
    if (urlObj.pathname === window.location.pathname && urlObj.search === window.location.search && urlObj.hash) return null;
    return urlObj;
}

// PHPWind 分页「Go」输入框：onkeydown="if(event.keyCode==13){var value=parseInt(this.value);
// var page=(value>N) ? N : value; location='thread.php?fid-9-page-'+page+'.html'; return false;}"
// 解析内联跳转表达式，算出目标 URL（只认 '字面量' + page/value 拼接，其他写法返回 null 交还站点）
function getPageJumpTurboUrl(input) {
    if (!input || input.tagName !== 'INPUT' || !input.getAttribute) return null;
    const code = input.getAttribute('onkeydown') || input.getAttribute('onkeypress') || input.getAttribute('onkeyup') || '';
    const m = code.match(/location(?:\.href)?\s*=\s*((?:'[^']*'|"[^"]*"|\w+)(?:\s*\+\s*(?:'[^']*'|"[^"]*"|\w+))*)\s*;?/);
    if (!m) return null;
    let page = parseInt(String(input.value || '').trim(), 10);
    if (!(page >= 1)) page = 1;
    const maxM = code.match(/value\s*>\s*(\d+)\s*\)?\s*\?/);
    if (maxM) page = Math.min(page, parseInt(maxM[1], 10) || page);
    const parts = m[1].split(/\s*\+\s*/);
    let raw = '';
    for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (/^['"]/.test(p)) raw += p.slice(1, -1);
        else if (p === 'page' || p === 'value') raw += String(page);
        else return null;
    }
    if (!raw) return null;
    let urlObj = null;
    try { urlObj = new URL(raw.replace(/&amp;/gi, '&'), window.location.href); } catch (_) { return null; }
    normalizeSameSiteHost(urlObj);
    return isTurboEligibleUrl(urlObj) ? urlObj : null;
}

function decodeHtmlBuffer(buffer, contentType) {
    let charset = 'utf-8';
    const ctMatch = (contentType || '').match(/charset\s*=\s*([^\s;]+)/i);
    if (ctMatch) {
        charset = ctMatch[1].replace(/['"]/g, '').toLowerCase();
    }
    let text = '';
    try {
        text = new TextDecoder(charset).decode(buffer);
    } catch (_) {
        text = new TextDecoder('utf-8').decode(buffer);
    }
    if (!ctMatch) {
        const headSnippet = text.slice(0, 1500);
        const metaMatch = headSnippet.match(/charset\s*=\s*["']?\s*(gbk|gb2312|gb18030)/i);
        if (metaMatch) {
            try { text = new TextDecoder('gb18030').decode(buffer); } catch (_) { /* keep utf-8 */ }
        }
    }
    return text;
}

function extractHtmlRedirect(html, baseUrl) {
    if (!html) return null;
    const headEnd = html.search(/<\/head>/i);
    const headSlice = html.slice(0, headEnd > 0 ? Math.min(headEnd + 7, 32768) : 8192);
    const metaTag = headSlice.match(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/i);
    if (metaTag) {
        const contentMatch = metaTag[0].match(/content\s*=\s*["']?\s*(\d+)\s*;\s*url\s*=\s*['"]?([^"'>\s]+)/i);
        if (contentMatch) {
            const delaySec = parseInt(contentMatch[1], 10) || 0;
            const rawTarget = contentMatch[2].replace(/&amp;/gi, '&');
            try {
                return { delaySec, urlObj: normalizeSameSiteHost(new URL(rawTarget, baseUrl)) };
            } catch (_) { /* ignore */ }
        }
    }
    if (!/id\s*=\s*["']?(?:wrapA|main)["']?/i.test(html)) {
        const jsMatch = headSlice.match(/(?:window\.|document\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.replace\(\s*['"]([^'"]+)['"]\s*\)/i);
        const rawJsTarget = jsMatch && (jsMatch[1] || jsMatch[2]);
        if (rawJsTarget) {
            try {
                return { delaySec: 0, urlObj: normalizeSameSiteHost(new URL(rawJsTarget.replace(/&amp;/gi, '&'), baseUrl)) };
            } catch (_) { /* ignore */ }
        }
    }
    return null;
}

function isVoteFormEligible(form, actionUrlObj) {
    if (!form || !actionUrlObj || !/^\/job\.php$/i.test(actionUrlObj.pathname)) return false;
    const method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'POST') return false;
    return /(?:^|[?&-])action[-=]vote\b/i.test(actionUrlObj.search);
}

function isPostFormEligible(form, actionUrlObj, submitter) {
    if (!form || !actionUrlObj || !/^\/post\.php$/i.test(actionUrlObj.pathname)) return false;
    const method = (form.getAttribute('method') || 'GET').toUpperCase();
    if (method !== 'POST') return false;
    if (/(?:^|[?&-])action[-=](?:preview|del|delete)\b/i.test(actionUrlObj.search)) return false;
    const actionField = form.querySelector ? form.querySelector('input[name="action"], select[name="action"]') : null;
    const actionVal = actionField ? String(actionField.value || (actionField.getAttribute && actionField.getAttribute('value')) || '') : '';
    if (/^preview$/i.test(actionVal.trim())) return false;
    if (submitter) {
        const sName = String(submitter.name || (submitter.getAttribute && submitter.getAttribute('name')) || '');
        const sVal = String(submitter.value || submitter.textContent || '');
        if (/preview/i.test(sName) || /预览/.test(sVal)) return false;
    }
    return true;
}

function getQuickPostForm(target) {
    if (!target || !target.closest) return null;
    const tag = target.tagName;
    if (tag !== 'TEXTAREA' && tag !== 'INPUT') return null;
    const form = target.closest('form');
    if (!form) return null;
    const targetAttr = (form.getAttribute('target') || '').toLowerCase();
    if (targetAttr && targetAttr !== '_self') return null;
    const rawAction = form.getAttribute('action') || '';
    if (!rawAction) return null;
    let actionUrlObj = null;
    try { actionUrlObj = normalizeSameSiteHost(new URL(rawAction, window.location.href)); } catch (_) { return null; }
    if (actionUrlObj.origin !== window.location.origin) return null;
    if (!isPostFormEligible(form, actionUrlObj, null)) return null;
    const keyAttr = (target.getAttribute && (target.getAttribute('onkeydown') || target.getAttribute('onkeypress'))) || '';
    const isNamedPostForm = (form.getAttribute('name') || '').toUpperCase() === 'FORM';
    const hasContentArea = Boolean(form.querySelector && form.querySelector('textarea[name="atc_content"]'));
    return (/quickpost/i.test(keyAttr) || isNamedPostForm || hasContentArea) ? form : null;
}

function cleanPostMessageText(raw) {
    if (!raw) return '';
    return String(raw)
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/\s+/g, ' ')
        .replace(/如果您的浏览器没有自动跳转.*$/i, '')
        .replace(/点击(?:这里)?(?:返回|进入).*$/i, '')
        .replace(/返回上一页\s*$/i, '')
        .trim();
}

function extractPostMessageText(html) {
    if (!html) return '';
    try {
        if (typeof DOMParser === 'function') {
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const node = doc && doc.querySelector &&
                (doc.querySelector('#main .t .f_one center') || doc.querySelector('#main .f_one center') || doc.querySelector('.f_one center'));
            if (node && node.textContent) {
                const txt = cleanPostMessageText(node.textContent);
                if (txt) return txt;
            }
        }
    } catch (_) { /* fallback to regex */ }

    const stripTags = (s) => s
        .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<(input|button)\b[^>]*>/gi, ' ')
        .replace(/<[^>]+>/g, ' ');
    const centerMatch = html.match(/<center\b[^>]*>([\s\S]*?)<\/center>/i);
    if (centerMatch) {
        const txt = cleanPostMessageText(stripTags(centerMatch[1]));
        if (txt) return txt;
    }
    const fOneMatch = html.match(/class\s*=\s*["'][^"']*\bf_one\b[^"']*["'][^>]*>([\s\S]*?)<\/t[dh]>/i);
    if (fOneMatch) {
        const txt = cleanPostMessageText(stripTags(fOneMatch[1]));
        if (txt) return txt;
    }
    return '';
}

function extractPostResponseInfo(html, baseUrl) {
    const message = extractPostMessageText(html);
    const isEligibleTarget = (u) => Boolean(u && isTurboEligibleUrl(u) && !/^\/post\.php$/i.test(u.pathname));

    let redirUrlObj = null;
    const headRedir = extractHtmlRedirect(html, baseUrl);
    if (headRedir && isEligibleTarget(headRedir.urlObj)) {
        redirUrlObj = headRedir.urlObj;
    }
    if (!redirUrlObj && html) {
        const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
        let sm;
        while ((sm = scriptRe.exec(html))) {
            const body = sm[1] || '';
            if (body.length > 1000) continue;
            const jm = body.match(/(?:window\.|document\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]|location\.replace\(\s*['"]([^'"]+)['"]\s*\)/i);
            const raw = jm && (jm[1] || jm[2]);
            if (!raw || /^(?:javascript:|#)/i.test(raw)) continue;
            try {
                const u = normalizeSameSiteHost(new URL(raw.replace(/&amp;/gi, '&'), baseUrl));
                if (isEligibleTarget(u)) {
                    redirUrlObj = u;
                    break;
                }
            } catch (_) { /* ignore */ }
        }
    }

    let fallbackLinkUrlObj = null;
    if (!redirUrlObj && html) {
        const linkRe = /<a\b[^>]*href\s*=\s*["']([^"']*(?:read|thread|thread_new)\.php[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
        let lm;
        while ((lm = linkRe.exec(html))) {
            const rawHref = lm[1].replace(/&amp;/gi, '&');
            const label = (lm[2] || '').replace(/<[^>]+>/g, '');
            try {
                const u = normalizeSameSiteHost(new URL(rawHref, baseUrl));
                if (!isEligibleTarget(u)) continue;
                if (/没有自动跳转|点击这里|进入.*主题|返回主题|查看/.test(label)) {
                    fallbackLinkUrlObj = u;
                    break;
                }
                if (!fallbackLinkUrlObj && /^\/read\.php$/i.test(u.pathname)) {
                    fallbackLinkUrlObj = u;
                }
            } catch (_) { /* ignore */ }
        }
    }

    const isSuccessText = /发帖完毕|回复完毕|编辑完毕|操作完成|发表成功|回复成功|发布成功|修改成功|投票成功|感谢您参与投票|点击进入主题|进入刚才发表的主题/.test(html || '');
    const needsModeration = /需要.{0,8}审核|等待.{0,8}审核|进入审核|审核后.{0,6}显示/.test(message || html || '');
    const hasHistoryBack = /history\.(?:go\(\s*-1\s*\)|back\(\s*\))|返回上一页/i.test(html || '');
    const hasErrorText = /失败|错误|不能|不足|无权|没有权限|锁定|禁止|限制|灌水|验证码|违禁|敏感词|为空|超过|少于|请勿重复|未登录|还没有登录|不存在/.test(message);

    const targetUrlObj = redirUrlObj || ((isSuccessText && !hasHistoryBack) ? fallbackLinkUrlObj : null);
    if (targetUrlObj && (isSuccessText || needsModeration || (!hasHistoryBack && !hasErrorText))) {
        return {
            ok: true,
            targetUrl: targetUrlObj.href,
            needsModeration,
            message
        };
    }

    return {
        ok: false,
        targetUrl: '',
        needsModeration: false,
        message: message || '提交未成功，请检查填写内容后重试。'
    };
}

function serializeFormParams(form, submitter) {
    const params = new URLSearchParams();
    try {
        if (typeof FormData === 'function') {
            const fd = new FormData(form);
            fd.forEach((val, key) => {
                if (typeof val === 'string') params.append(key, val);
            });
            if (submitter && submitter.name && !fd.has(submitter.name)) {
                params.append(submitter.name, submitter.value || '');
            }
            return params;
        }
    } catch (_) { /* fallback for non-native mock forms */ }

    const fields = form.querySelectorAll ? form.querySelectorAll('input,select,textarea') : [];
    for (let i = 0; i < fields.length; i++) {
        const el = fields[i];
        const name = el.name || (el.getAttribute && el.getAttribute('name'));
        if (!name || el.disabled) continue;
        const type = (el.type || (el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
        if ((type === 'radio' || type === 'checkbox') && !el.checked) continue;
        if (type === 'submit' || type === 'button' || type === 'reset' || type === 'file') continue;
        params.append(name, el.value != null ? String(el.value) : (el.getAttribute && el.getAttribute('value')) || '');
    }
    if (submitter && submitter.name) {
        params.append(submitter.name, submitter.value || '');
    }
    return params;
}
