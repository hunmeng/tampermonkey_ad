function createProgressBarComponent() {
    let progressEl = null;

    function ensureBar() {
        if (!document.body) return null;
        if (!progressEl || !progressEl.isConnected) {
            progressEl = document.getElementById(PROGRESS_ID) || document.createElement('div');
            progressEl.id = PROGRESS_ID;
            document.body.appendChild(progressEl);
        }
        return progressEl;
    }

    function onProgress(pct) {
        const bar = ensureBar();
        if (!bar) return;
        if (pct <= 0) {
            bar.classList.remove('active');
            bar.style.width = '0%';
        } else if (pct >= 100) {
            bar.style.width = '100%';
            setTimeout(() => {
                if (progressEl) {
                    progressEl.classList.remove('active');
                    progressEl.style.width = '0%';
                }
            }, 160);
        } else {
            bar.classList.add('active');
            bar.style.width = pct + '%';
        }
    }

    return {
        id: 'progress-bar',
        routes: '*',
        onProgress,
        getPersistentNodes() {
            return progressEl ? [progressEl] : [];
        }
    };
}
