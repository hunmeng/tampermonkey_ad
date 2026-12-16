/**
 * 「凛+」共存检测与运行期协调组件
 * - 覆盖凛+异步初始化（interactive/complete 之后）的时间差，同步 data-sp-rinsp、恢复 html 锁色
 * - 协调标题字数徽章与置顶公告折叠避让，并在双暗黑同时开启时给出一次性轻提示
 */
function createRinspCompatComponent(options) {
    const opts = options || {};
    const store = opts.store;
    const theme = opts.theme;
    const notify = typeof opts.onNotice === 'function' ? opts.onNotice : null;
    const onDetected = typeof opts.onDetected === 'function' ? opts.onDetected : null;
    let delayTimer = null;
    let loadBound = false;
    let dualWarned = false;

    function maybeWarnDualDark() {
        if (dualWarned || !notify || !store || !store.isDarkEffective() || !isRinspDarkActive()) return;
        try {
            if (typeof sessionStorage !== 'undefined' && sessionStorage && sessionStorage.getItem('sp_dark_rinsp_dual_warned') === '1') {
                dualWarned = true;
                return;
            }
            if (typeof sessionStorage !== 'undefined' && sessionStorage) {
                sessionStorage.setItem('sp_dark_rinsp_dual_warned', '1');
            }
        } catch (_) { /* ignore */ }
        dualWarned = true;
        notify({
            level: 'info',
            title: '检测到「凛+」暗黑模式同时开启',
            message: '两套暗黑同时开启可能导致双重反色。建议在凛+悬浮菜单（⚙️ → 关闭暗黑模式）关闭凛+自带暗黑，由本脚本统一提供深色主题与凛+适配。'
        });
    }

    function syncCompat() {
        const present = isRinspPresent();
        const root = document.documentElement;
        if (!present) {
            if (root && root.getAttribute && root.getAttribute('data-sp-rinsp') === '1') {
                root.removeAttribute('data-sp-rinsp');
            }
            return;
        }
        if (root && root.getAttribute && root.getAttribute('data-sp-rinsp') !== '1') {
            root.setAttribute('data-sp-rinsp', '1');
        }
        if (theme && typeof theme.applyRoot === 'function') theme.applyRoot();
        if (onDetected) onDetected();
        maybeWarnDualDark();
    }

    return {
        id: 'rinsp-compat',
        routes: '*',
        bindGlobal() {
            if (loadBound) return;
            loadBound = true;
            if (typeof window !== 'undefined' && window.addEventListener) {
                window.addEventListener('load', () => {
                    syncCompat();
                    clearTimeout(delayTimer);
                    delayTimer = setTimeout(syncCompat, 180);
                }, { once: true });
            }
        },
        mount() {
            syncCompat();
            clearTimeout(delayTimer);
            delayTimer = setTimeout(syncCompat, 180);
        },
        afterHydrate: syncCompat,
        update: maybeWarnDualDark,
        unmount() {
            clearTimeout(delayTimer);
            delayTimer = null;
        }
    };
}
