// 性能埋点：控制台执行 localStorage.spTurboDebug = '1' 开启；关闭时为空操作
const PERF_DEBUG_KEY = 'spTurboDebug';

const NOOP_PERF_TRACE = {
    enabled: false,
    lap() {},
    note() {},
    markPaint() {},
    end() {}
};

function isPerfDebugOn() {
    try {
        return Boolean(window.localStorage && window.localStorage.getItem(PERF_DEBUG_KEY) === '1');
    } catch (_) {
        return false;
    }
}

function perfNow() {
    if (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') {
        return performance.now();
    }
    return Date.now();
}

// lap 分段计时，markPaint 记录首次上屏（rAF 后的下一个任务），end 输出一行日志
function createPerfTrace(label) {
    if (!isPerfDebugOn()) return NOOP_PERF_TRACE;
    const t0 = perfNow();
    let last = t0;
    let ended = false;
    let paintPromise = null;
    const laps = [];
    const notes = [];

    return {
        enabled: true,
        lap(name) {
            const now = perfNow();
            laps.push(`${name} ${Math.round(now - last)}`);
            last = now;
        },
        note(key, value) {
            notes.push(`${key}=${value}`);
        },
        markPaint() {
            if (paintPromise) return;
            paintPromise = new Promise((resolve) => {
                const done = () => {
                    notes.push(`firstPaint=${Math.round(perfNow() - t0)}ms`);
                    resolve();
                };
                const hidden = typeof document !== 'undefined' && document.hidden;
                if (typeof requestAnimationFrame !== 'function' || hidden) {
                    done();
                    return;
                }
                requestAnimationFrame(() => setTimeout(done, 0));
            });
        },
        end() {
            if (ended) return;
            ended = true;
            const total = Math.round(perfNow() - t0);
            const print = () => {
                const tail = notes.length ? ` | ${notes.join(' ')}` : '';
                console.log(`[SP perf] ${label} total ${total}ms | ${laps.join(' | ')}${tail}`);
            };
            if (paintPromise) paintPromise.then(print);
            else print();
        }
    };
}
