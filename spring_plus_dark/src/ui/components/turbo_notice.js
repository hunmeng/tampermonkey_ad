/**
 * Turbo 操作轻提示条（发帖/回复报错保留草稿提示、待审核提示等）
 * - 声明 getPersistentNodes 以支持跨切页保留（如发帖后跳至版块列表的待审核提示）
 */
function createTurboNoticeComponent() {
    let noticeEl = null;
    let hideTimer = null;
    let boundForm = null;
    let formInputHandler = null;
    let keyBound = false;

    function unbindForm() {
        if (boundForm && formInputHandler && typeof boundForm.removeEventListener === 'function') {
            boundForm.removeEventListener('input', formInputHandler);
        }
        boundForm = null;
        formInputHandler = null;
    }

    function hide() {
        clearTimeout(hideTimer);
        hideTimer = null;
        unbindForm();
        if (noticeEl && noticeEl.parentNode) noticeEl.remove();
        noticeEl = null;
    }

    function bindGlobal() {
        if (keyBound) return;
        keyBound = true;
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && noticeEl) hide();
        }, true);
    }

    function onNotice(payload) {
        if (!payload || !payload.message || !document.body) return false;
        hide();

        const level = payload.level === 'error' ? 'error' : (payload.level === 'success' ? 'success' : 'info');
        const el = document.createElement('div');
        el.id = NOTICE_ID;
        el.setAttribute('data-sp-level', level);
        el.setAttribute('role', level === 'error' ? 'alert' : 'status');
        el.setAttribute('aria-live', level === 'error' ? 'assertive' : 'polite');

        const body = document.createElement('div');
        body.className = 'sp-notice-body';
        if (payload.title) {
            const title = document.createElement('div');
            title.className = 'sp-notice-title';
            title.textContent = String(payload.title);
            body.appendChild(title);
        }
        const msg = document.createElement('div');
        msg.className = 'sp-notice-msg';
        msg.textContent = String(payload.message);
        body.appendChild(msg);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'sp-notice-close';
        closeBtn.setAttribute('aria-label', '关闭提示');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', hide);

        el.appendChild(body);
        el.appendChild(closeBtn);
        document.body.appendChild(el);
        noticeEl = el;

        if (payload.form && typeof payload.form.addEventListener === 'function') {
            boundForm = payload.form;
            formInputHandler = () => hide();
            boundForm.addEventListener('input', formInputHandler, { once: true });
        }

        hideTimer = setTimeout(hide, level === 'error' ? 8000 : 5000);
        return true;
    }

    return {
        id: 'turbo-notice',
        routes: '*',
        bindGlobal,
        onNotice,
        unmount: hide,
        getPersistentNodes() {
            return noticeEl ? [noticeEl] : [];
        }
    };
}
