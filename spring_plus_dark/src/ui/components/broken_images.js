const CSS_ICON_PROTECT_RE = /images\/(colorimagination|wind|post\/c_editor)\//i;
const AVATAR_SRC_RE = /attachment\/upload\/|\/images\/face\//i;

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

function createBrokenImagesComponent(options) {
    const store = options.store;
    let errorBound = false;

    function handleBrokenImage(img) {
        if (!img || img.nodeType !== 1 || img.tagName !== 'IMG') return;
        if (img.getAttribute('data-sp-img-fallback')) return;
        // 兼容凛+延迟加载与安全模式占位图，避免把 defer 占位 GIF 误判为破损图
        if (img.hasAttribute('data-rinsp-defer-src') || (img.classList && img.classList.contains('rinsp-img-loading'))) return;
        if (document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('rinsp-safe-mode')) return;
        const rawSrc = img.getAttribute('src') || img.src || '';
        if (!rawSrc || /^data:|^blob:/i.test(rawSrc)) return;

        // 保留已由首帧 CSS SVG 替换的论坛 UI 图标，避免底层 gif 404 时误隐藏
        if (store.getConfig().replaceIcons && CSS_ICON_PROTECT_RE.test(rawSrc) && !/\/(face|smile)\//i.test(rawSrc)) {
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

        if (img.closest && img.closest('#wall .section-text')) {
            img.setAttribute('data-sp-broken-src', rawSrc);
            img.setAttribute('data-sp-img-fallback', 'wall-cover');
            img.setAttribute('alt', '');
            img.setAttribute('title', '封面加载失败');
            img.src = ICON_SVGS.wall_no_cover;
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

    function repairIn(root) {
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

    return {
        id: 'broken-images',
        routes: '*',
        bindGlobal() {
            if (errorBound) return;
            errorBound = true;
            document.addEventListener('error', (e) => {
                if (e && e.target && e.target.tagName === 'IMG') {
                    handleBrokenImage(e.target);
                }
            }, true);
        },
        afterHydrate(ctx) {
            repairIn(ctx && ctx.body);
        }
    };
}
