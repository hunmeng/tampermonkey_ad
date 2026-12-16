/**
 * 同站共存插件（如「南加北加论坛强化脚本(凛+)」）轻量探测与样式识别工具（UI 无关）
 */
function isRinspPresent() {
    try {
        const root = document.documentElement;
        if (root) {
            if (root.dataset && root.dataset.rinspInstalled) return true;
            if (root.getAttribute && root.getAttribute('data-rinsp-installed')) return true;
            if (root.classList && (root.classList.contains('rinsp-dark-mode') || root.classList.contains('rinsp-safe-mode'))) {
                return true;
            }
        }
        if (document.querySelector && document.querySelector('.rinsp-quick-action-overlay, .rinsp-notification-container, .rinsp-bmcontrol-container')) {
            return true;
        }
    } catch (_) { /* ignore */ }
    return false;
}

function isRinspDarkActive() {
    try {
        const root = document.documentElement;
        return Boolean(root && root.classList && root.classList.contains('rinsp-dark-mode'));
    } catch (_) {
        return false;
    }
}

function isRinspStyleNode(styleEl) {
    if (!styleEl || !styleEl.tagName || String(styleEl.tagName).toUpperCase() !== 'STYLE') return false;
    const text = styleEl.textContent || styleEl.innerHTML || '';
    return text.includes('--rinsp-') || text.includes('html.rinsp-dark-mode') || text.includes('.rinsp-quick-action');
}
