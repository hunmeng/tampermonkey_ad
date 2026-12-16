function buildComponentsCss() {
    const D = 'html[data-sp-dark="1"]';
    const L = 'html[data-sp-dark="0"]';
    const M = `#${SETTINGS_MODAL_ID}`;
    const W = ['background', 'background-color']
        .flatMap((p) => [':#ffffff', ': #ffffff', ':#fff;', ': #fff;', ':white', ': white'].map((v) => `[style*="${p}${v}" i]`))
        .join(',');
    return `
/* 现代胶囊分页栏 */
${D} .pages{background:transparent!important;border:0!important;padding:0!important;margin:2px 0!important;height:auto!important;line-height:normal!important}
${D} .pages ul{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:5px!important;margin:0!important;padding:0!important;list-style:none!important}
${D} .pages ul li{float:none!important;display:inline-flex!important;align-items:center!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;height:auto!important}
${D} .pages ul li a,${D} .pages a,${D} .pages a:link,${D} .pages a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important}
${D} .pages ul li a:hover,${D} .pages a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
${D} .pages ul li b,${D} .pages b,${D} .pages strong,${D} .pages .current{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;font-size:12px!important;font-weight:600!important;line-height:1!important}
${D} .pages ul li.pagesone{display:inline-flex!important;align-items:center!important;gap:6px!important;height:28px!important;padding:0 9px!important;margin-left:4px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;font-size:12px!important;white-space:nowrap!important}
${D} .t3 a[href*="goto-next"],${D} .t3 a[href*="goto=next"],${D} .pages a[href*="goto-next"],${D} .pages a[href*="goto=next"]{margin-right:10px!important}
${D} .pages ul li.pagesone input,${D} .pages input{width:44px!important;height:20px!important;padding:0 5px!important;margin:0 2px!important;text-align:center!important;font-size:12px!important;border-radius:4px!important;box-sizing:border-box!important}

/* 表单与按钮 */
${D} input[type="checkbox"],${D} input[type="radio"]{accent-color:var(--sp-accent)}
${D} input:where(:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]):not([type="file"])),${D} textarea,${D} select,${D} .input:not([data-sp-title-wrap="1"]),${D} .textarea{background:var(--sp-bg-input)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
${D} select{height:26px;padding:0 6px!important;vertical-align:middle!important}
${D} input[type="file"]{color:var(--sp-text-secondary)!important;background:transparent!important;border:0!important}
${D} input[type="file"]::file-selector-button{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important;padding:3px 10px!important;margin-right:8px!important;cursor:pointer!important}
${D} input:focus,${D} textarea:focus,${D} select:focus{border-color:var(--sp-accent)!important;outline:none!important}
${D} option{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important}
${D} button:not(#${FAB_ID}),${D} input[type="button"],${D} input[type="reset"],${D} .abtn,${D} .bt,${D} .btn2{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;cursor:pointer}
${D} input[type="submit"],${D} .btn,${D} .submit{background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;height:26px!important;padding:0 14px!important;line-height:24px!important;box-sizing:border-box!important;font-weight:600!important;vertical-align:middle!important;cursor:pointer}
${D} input[type="submit"]:hover,${D} .btn:hover{background:#1d4ed8!important}
${D} hr{border:0!important;border-top:1px solid var(--sp-border)!important;background:transparent!important}
${D} img.threadrss,${D} img.threadok,${D} img.threadno{filter:invert(.85) hue-rotate(180deg)!important}

/* 属性与内联修正 */
${D} [bgcolor],${D} :where(${W}){background-color:var(--sp-bg-surface)!important}
${D} font[color="#000000"],${D} font[color="#000"],${D} font[color="black"]{color:var(--sp-text-primary)!important}
${D} font[color="#FF0000"],${D} font[color="#ff0000"],${D} font[color="red"]{color:var(--sp-s1)!important}
${D} [data-sp-bg="surface"]{background-color:var(--sp-bg-surface)!important;background-image:none!important}
${D} [data-sp-bg="elevated"]{background-color:var(--sp-bg-elevated)!important;background-image:none!important}
${D} [data-sp-bg="tip"]{background-color:var(--sp-bg-tip)!important;background-image:none!important}
${D} [data-sp-fg="primary"]{color:var(--sp-text-primary)!important}
${D} [data-sp-fg="secondary"]{color:var(--sp-text-secondary)!important}
${D} [data-sp-fg="custom"]{color:var(--sp-fixed-fg)!important}

/* 0ms 矢量图标替换 */
${buildCssIconRules()}

/* 可选夜间图片柔光（仅当开启时生效，避免默认给所有图建 GPU 滤镜层） */
${D}[data-sp-dim-img="1"] .tpc_content img{filter:brightness(.88)}
${D}[data-sp-dim-img="1"] .tpc_content img:hover{filter:none}

/* 板块公告与置顶帖折叠（零 :has()，零跳动） */
html[data-sp-ann-collapsed="1"] #cate_thread,html[data-sp-ann-collapsed="1"] .gonggao #tab_1{display:none!important}
html[data-sp-ann-collapsed="1"] ul.gongul{border-bottom:0!important}
html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-pinned="1"],html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-normal-sep="1"]{display:none!important}
${D} ul.gongul li.sp-ann-toggle-wrap,.sp-ann-toggle-wrap{position:static!important;top:auto!important;bottom:auto!important;margin-left:auto!important;float:none!important;list-style:none!important;border:0!important;background:transparent!important;padding:0!important;margin-top:0!important;margin-bottom:0!important;height:auto!important;display:inline-flex!important;align-items:center!important}
.sp-ann-toggle-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;font-size:11.5px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;flex-shrink:0!important;cursor:pointer!important;user-select:none!important;box-sizing:border-box!important}
${D} .sp-ann-toggle-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
${D} .sp-ann-toggle-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
${L} .sp-ann-toggle-btn{background:#f3f4f6!important;color:#374151!important;border:1px solid #d1d5db!important}
.sp-ann-toggle-hidden{display:none!important}
tr.sp-pin-toggle-row>td{padding:6px 12px!important;cursor:pointer!important;user-select:none!important}
${D} tr.sp-pin-toggle-row>td{background:var(--sp-bg-subheader)!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important}
${D} tr.sp-pin-toggle-row:hover>td{background:var(--sp-bg-hover)!important}
${L} tr.sp-pin-toggle-row>td{background:#f8fafc!important;border-bottom:1px solid #e2e8f0!important;color:#475569!important}
.sp-pin-bar-inner{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;font-size:12px!important}
.sp-pin-bar-title{display:inline-flex!important;align-items:center!important;gap:6px!important;font-weight:600!important}
.sp-pin-bar-badge{display:inline-flex!important;align-items:center!important;padding:1px 7px!important;border-radius:999px!important;font-size:11px!important;font-weight:500!important}
${D} .sp-pin-bar-badge{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important}
${L} .sp-pin-bar-badge{background:#dbeafe!important;color:#1d4ed8!important}
.sp-pin-bar-action{display:inline-flex!important;align-items:center!important;padding:2px 9px!important;border-radius:5px!important;font-size:11px!important;font-weight:500!important}
${D} .sp-pin-bar-action{background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
${L} .sp-pin-bar-action{background:#fff!important;border:1px solid #cbd5e1!important;color:#334155!important}

/* 失效图片与破损头像防变形兜底（彻底消除 alt 竖排长条，支持一键重试与打开原图） */
${D} img{word-break:normal!important}
${D} img[data-sp-img-fallback="avatar"]{width:120px!important;height:120px!important;object-fit:cover!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:0!important;box-sizing:border-box!important}
${D} #infobox img[data-sp-img-fallback="avatar"]{width:40px!important;height:40px!important;border-radius:6px!important}
img[data-sp-img-fallback="card"],img[data-sp-img-fallback="hidden"]{display:none!important}
.sp-img-fallback-card{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 10px!important;max-width:100%!important;margin:6px 4px 6px 0!important;padding:7px 12px!important;border-radius:8px!important;font-size:12px!important;line-height:1.4!important;box-sizing:border-box!important;vertical-align:middle!important}
${D} .sp-img-fallback-card{background:var(--sp-bg-alt)!important;border:1px dashed var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important}
${L} .sp-img-fallback-card{background:#f8fafc!important;border:1px dashed #cbd5e1!important;color:#475569!important}
.sp-img-fallback-icon{width:16px!important;height:16px!important;flex:0 0 16px!important;border:0!important;background:transparent!important;padding:0!important}
.sp-img-fallback-host{max-width:200px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;opacity:.75!important;font-size:11px!important}
.sp-img-retry-btn{display:inline-flex!important;align-items:center!important;height:22px!important;padding:0 9px!important;border-radius:5px!important;font-size:11.5px!important;font-weight:500!important;cursor:pointer!important}
${D} .sp-img-retry-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
${D} .sp-img-retry-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
.sp-img-open-link{font-size:11.5px!important;text-decoration:none!important;white-space:nowrap!important}

/* 悬浮按钮（无 backdrop-filter，零全屏合成开销） */
#${FAB_ID}{all:initial;position:fixed!important;right:18px!important;bottom:24px!important;z-index:2147483640!important;width:36px!important;height:36px!important;border-radius:50%!important;display:flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;user-select:none!important;background:#1c2230!important;color:#c8d2e2!important;border:1px solid rgba(255,255,255,.14)!important;box-shadow:0 4px 12px rgba(0,0,0,.38)!important;opacity:.76!important}
#${FAB_ID}:hover{opacity:1!important}
${L} #${FAB_ID}{background:#fff!important;color:#1f2937!important;border:1px solid rgba(0,0,0,.16)!important}
#${FAB_ID} svg{width:17px!important;height:17px!important;display:block!important;pointer-events:none!important}

/* 插件设置面板（零 backdrop-filter，深浅色均清晰） */
${M}{position:fixed!important;inset:0!important;z-index:2147483646!important;background:rgba(4,7,12,.72)!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important}
${M} #sp-dark-settings-modal{width:100%!important;max-width:540px!important;max-height:88vh!important;display:flex!important;flex-direction:column!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#2d374b)!important;border-radius:12px!important;box-shadow:0 18px 48px rgba(0,0,0,.6)!important;overflow:hidden!important;text-align:left!important}
${L} ${M} #sp-dark-settings-modal{background:#fff!important;color:#1f2937!important;border-color:#d1d5db!important}
${M} .sp-set-header{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:13px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-bottom:1px solid var(--sp-border,#242c3c)!important}
${L} ${M} .sp-set-header{background:#f8fafc!important;border-bottom-color:#e5e7eb!important}
${M} .sp-set-title-wrap{display:inline-flex!important;align-items:center!important;gap:8px!important}
${M} .sp-set-title{font-size:15px!important;font-weight:700!important;color:var(--sp-text-heading,#d2dbe8)!important}
${L} ${M} .sp-set-title{color:#111827!important}
${M} .sp-set-ver{font-size:11px!important;font-weight:600!important;padding:1px 7px!important;border-radius:999px!important;background:rgba(88,166,255,.16)!important;color:#58a6ff!important}
${M} .sp-set-close{width:28px!important;height:28px!important;padding:0!important;border-radius:6px!important;border:0!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:20px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
${M} .sp-set-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
${M} .sp-set-body{padding:14px 18px!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;gap:14px!important}
${M} .sp-set-section{background:var(--sp-bg-input,#10141c)!important;border:1px solid var(--sp-border,#242c3c)!important;border-radius:9px!important;padding:10px 14px!important;display:flex!important;flex-direction:column!important;gap:10px!important}
${L} ${M} .sp-set-section{background:#f9fafb!important;border-color:#e5e7eb!important}
${M} .sp-set-sec-title{font-size:11.5px!important;font-weight:700!important;letter-spacing:.04em!important;color:#79c0ff!important;padding-bottom:6px!important;border-bottom:1px solid rgba(255,255,255,.06)!important}
${L} ${M} .sp-set-sec-title{color:#2563eb!important;border-bottom-color:#e5e7eb!important}
${M} .sp-set-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}
${M} .sp-set-row-compact{padding-top:4px!important;border-top:1px dashed rgba(255,255,255,.07)!important}
${M} .sp-set-info{flex:1!important;min-width:0!important}
${M} .sp-set-name{font-size:13px!important;font-weight:500!important;color:var(--sp-text-title,#cdd6e4)!important;line-height:1.35!important}
${L} ${M} .sp-set-name{color:#111827!important}
${M} .sp-set-desc{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important;line-height:1.4!important;margin-top:2px!important}
${M} .sp-set-seg{display:inline-flex!important;align-items:center!important;gap:4px!important;background:var(--sp-bg-alt,#191e2a)!important;padding:3px!important;border-radius:7px!important;border:1px solid var(--sp-border,#242c3c)!important;flex-shrink:0!important}
${L} ${M} .sp-set-seg{background:#e5e7eb!important;border-color:#d1d5db!important}
${M} .sp-set-seg-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;height:25px!important;padding:0 9px!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:12px!important;font-weight:500!important;cursor:pointer!important;white-space:nowrap!important}
${M} .sp-set-seg-btn:hover{color:var(--sp-text-title,#cdd6e4)!important}
${M} .sp-set-seg-btn.active{background:#2459c9!important;color:#e2e8f4!important;font-weight:600!important}
${M} .sp-set-dot{width:8px!important;height:8px!important;border-radius:50%!important;border:1px solid rgba(255,255,255,.35)!important;display:inline-block!important}
${M} .sp-set-switch{position:relative!important;width:38px!important;height:22px!important;flex:0 0 38px!important;padding:0!important;border-radius:999px!important;border:1px solid var(--sp-border-strong,#344056)!important;background:var(--sp-bg-elevated,#1e2536)!important;cursor:pointer!important;box-sizing:border-box!important}
${M} .sp-set-switch.on{background:#2459c9!important;border-color:#356ad8!important}
${M} .sp-set-thumb{position:absolute!important;top:2px!important;left:2px!important;width:16px!important;height:16px!important;border-radius:50%!important;background:#c4cddb!important;transition:transform .14s ease!important}
${M} .sp-set-switch.on .sp-set-thumb{transform:translateX(16px)!important;background:#e2e8f4!important}
${M} .sp-set-footer{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:11px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-top:1px solid var(--sp-border,#242c3c)!important}
${L} ${M} .sp-set-footer{background:#f8fafc!important;border-top-color:#e5e7eb!important}
${M} .sp-set-kbd{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important}
${M} .sp-set-footer-actions{display:inline-flex!important;align-items:center!important;gap:8px!important}
${M} .sp-set-ghost-btn{height:28px!important;padding:0 11px!important;border-radius:6px!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;font-size:12px!important;cursor:pointer!important;white-space:nowrap!important}
${M} .sp-set-ghost-btn:hover{border-color:#58a6ff!important;color:#58a6ff!important}
${M} .sp-set-primary-btn{height:28px!important;padding:0 15px!important;border-radius:6px!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;font-size:12px!important;font-weight:600!important;cursor:pointer!important}
${M} .sp-set-primary-btn:hover{background:#1d4ed8!important}

/* 注入偏晚（冷启动/刷新白闪）轻提示卡 */
#${LATE_HINT_ID}{position:fixed!important;right:18px!important;bottom:70px!important;z-index:2147483641!important;width:348px!important;max-width:calc(100vw - 36px)!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;border-radius:10px!important;box-shadow:0 12px 32px rgba(0,0,0,.55)!important;padding:12px 14px!important;box-sizing:border-box!important;text-align:left!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:12.5px!important;line-height:1.55!important}
#${LATE_HINT_ID}[data-sp-expanded="1"]{width:min(560px,calc(100vw - 36px))!important}
#${LATE_HINT_ID} .sp-late-head{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;margin-bottom:6px!important}
#${LATE_HINT_ID} .sp-late-title{font-size:13px!important;font-weight:600!important;color:var(--sp-text-heading,#d2dbe8)!important}
${D} #${LATE_HINT_ID} .sp-late-close{width:24px!important;height:24px!important;padding:0!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:18px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
${D} #${LATE_HINT_ID} .sp-late-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
#${LATE_HINT_ID} .sp-late-desc{color:var(--sp-text-secondary,#838fa3)!important;font-size:12px!important;margin-bottom:10px!important}
#${LATE_HINT_ID} .sp-late-preview{margin:0 0 10px!important;padding:8px!important;border-radius:7px!important;background:var(--sp-bg-input,#10141c)!important;border:1px solid var(--sp-border,#242c3c)!important}
#${LATE_HINT_ID} .sp-late-img-link{display:block!important;text-decoration:none!important}
#${LATE_HINT_ID} .sp-late-img{display:block!important;width:100%!important;height:auto!important;border-radius:5px!important;border:1px solid var(--sp-border,#242c3c)!important}
#${LATE_HINT_ID} .sp-late-img-err{display:block!important;padding:6px 4px!important;color:var(--sp-accent,#58a6ff)!important;font-size:12px!important}
#${LATE_HINT_ID} .sp-late-note{margin-top:6px!important;color:var(--sp-text-muted,#616d82)!important;font-size:11.5px!important}
#${LATE_HINT_ID} .sp-late-actions{display:flex!important;align-items:center!important;gap:8px!important}
${D} #${LATE_HINT_ID} .sp-late-btn{height:26px!important;padding:0 11px!important;border-radius:6px!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;cursor:pointer!important}
${D} #${LATE_HINT_ID} .sp-late-btn:hover{border-color:var(--sp-accent,#58a6ff)!important;color:var(--sp-accent,#58a6ff)!important}
${D} #${LATE_HINT_ID} .sp-late-btn-primary{background:#2459c9!important;color:#e2e8f4!important;border-color:#356ad8!important;font-weight:600!important}
${D} #${LATE_HINT_ID} .sp-late-btn-primary:hover{background:#1d4ed8!important;color:#e2e8f4!important}

/* 发帖/回复/操作轻提示条（支持深浅色，零 backdrop-filter） */
#${NOTICE_ID}{position:fixed!important;top:18px!important;left:50%!important;transform:translateX(-50%)!important;z-index:2147483645!important;width:min(460px,calc(100vw - 32px))!important;display:flex!important;align-items:flex-start!important;gap:10px!important;padding:11px 14px!important;border-radius:10px!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;border-left:4px solid var(--sp-accent,#58a6ff)!important;box-shadow:0 12px 32px rgba(0,0,0,.5)!important;box-sizing:border-box!important;text-align:left!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:12.5px!important;line-height:1.5!important}
#${NOTICE_ID}[data-sp-level="error"]{border-left-color:var(--sp-s1,#ff7b72)!important}
#${NOTICE_ID}[data-sp-level="success"]{border-left-color:var(--sp-s3,#6fdd8b)!important}
${L} #${NOTICE_ID}{background:#ffffff!important;color:#1f2937!important;border-color:#cbd5e1!important;border-left-color:#2563eb!important;box-shadow:0 10px 28px rgba(15,23,42,.16)!important}
${L} #${NOTICE_ID}[data-sp-level="error"]{border-left-color:#dc2626!important}
${L} #${NOTICE_ID}[data-sp-level="success"]{border-left-color:#16a34a!important}
#${NOTICE_ID} .sp-notice-body{flex:1 1 auto!important;min-width:0!important}
#${NOTICE_ID} .sp-notice-title{font-size:13px!important;font-weight:600!important;color:var(--sp-text-heading,#d2dbe8)!important;margin-bottom:2px!important}
${L} #${NOTICE_ID} .sp-notice-title{color:#111827!important}
#${NOTICE_ID} .sp-notice-msg{color:var(--sp-text-primary,#b6c0cf)!important;word-break:break-word!important;white-space:pre-line!important}
${L} #${NOTICE_ID} .sp-notice-msg{color:#374151!important}
${D} #${NOTICE_ID} .sp-notice-close,#${NOTICE_ID} .sp-notice-close{flex:0 0 auto!important;width:24px!important;height:24px!important;padding:0!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:18px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
${D} #${NOTICE_ID} .sp-notice-close:hover,#${NOTICE_ID} .sp-notice-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
${L} #${NOTICE_ID} .sp-notice-close:hover{background:rgba(15,23,42,.08)!important;color:#111827!important}

/* 实时字数检查胶囊与标题字数计数 */
[data-sp-word-check="1"],.sp-title-wc{font-variant-numeric:tabular-nums!important;white-space:nowrap!important}
${D} a.sp-wc-pill,.sp-wc-pill{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:26px!important;padding:0 10px!important;margin:0 0 0 8px!important;border-radius:6px!important;font-size:12px!important;font-weight:500!important;line-height:1!important;vertical-align:middle!important;text-decoration:none!important;cursor:pointer!important;box-sizing:border-box!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-secondary,#838fa3)!important;border:1px solid var(--sp-border-strong,#344056)!important}
${D} a.sp-wc-pill:hover{background:var(--sp-bg-hover,#1f2636)!important;border-color:var(--sp-accent,#58a6ff)!important;color:var(--sp-accent,#58a6ff)!important;text-decoration:none!important}
${L} a.sp-wc-pill{background:#f3f4f6!important;color:#4b5563!important;border:1px solid #d1d5db!important;text-decoration:none!important}
${L} a.sp-wc-pill:hover{background:#e5e7eb!important;border-color:#2563eb!important;color:#2563eb!important;text-decoration:none!important}
.sp-title-wc{display:inline-flex!important;align-items:center!important;justify-content:center!important;flex-shrink:0!important;height:24px!important;padding:0 8px!important;margin-left:6px!important;border-radius:6px!important;font-size:11.5px!important;font-weight:500!important;line-height:1!important;box-sizing:border-box!important}
${D} .sp-title-wc{background:var(--sp-bg-alt,#191e2a)!important;color:var(--sp-text-muted,#616d82)!important;border:1px solid var(--sp-border,#242c3c)!important}
${L} .sp-title-wc{background:#f3f4f6!important;color:#6b7280!important;border:1px solid #d1d5db!important}
${D} #editor-tool span a[data-sp-count-state="warn"],${D} a.sp-wc-pill[data-sp-count-state="warn"],${D} [data-sp-word-check="1"][data-sp-count-state="warn"],${D} .sp-title-wc[data-sp-count-state="warn"]{background:rgba(242,166,90,.14)!important;border-color:rgba(242,166,90,.48)!important;color:var(--sp-s2,#f2a65a)!important}
${D} #editor-tool span a[data-sp-count-state="error"],${D} a.sp-wc-pill[data-sp-count-state="error"],${D} [data-sp-word-check="1"][data-sp-count-state="error"],${D} .sp-title-wc[data-sp-count-state="error"]{background:rgba(255,123,114,.14)!important;border-color:rgba(255,123,114,.52)!important;color:var(--sp-s1,#ff7b72)!important}
${L} a.sp-wc-pill[data-sp-count-state="warn"],${L} [data-sp-word-check="1"][data-sp-count-state="warn"],${L} .sp-title-wc[data-sp-count-state="warn"]{background:#fffbeb!important;border-color:#f59e0b!important;color:#b45309!important}
${L} a.sp-wc-pill[data-sp-count-state="error"],${L} [data-sp-word-check="1"][data-sp-count-state="error"],${L} .sp-title-wc[data-sp-count-state="error"]{background:#fef2f2!important;border-color:#ef4444!important;color:#b91c1c!important}
`;
}

function buildMainCss() {
    return [buildBaseCss(), buildPagesCss(), buildComponentsCss(), buildRinspCompatCss()].join('\n');
}

function buildIframeCss(presetKey, isEditor) {
    const v = (PRESETS[presetKey] || PRESETS.slate).vars;
    const bg = v['--sp-bg-input'], fg = v['--sp-text-primary'], bd = v['--sp-border-strong'];
    let css = `html,body{color-scheme:dark!important;background:${bg}!important;color:${fg}!important}html{scrollbar-color:${bd} ${bg}}body{caret-color:${v['--sp-accent']}!important}a{color:${v['--sp-link']}!important}a:visited{color:${v['--sp-link-visited']}!important}::selection{background:rgba(88,166,255,.32)!important;color:#dce4f0!important}::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track{background:${bg}}::-webkit-scrollbar-thumb{background:${bd};border-radius:6px;border:2px solid ${bg}}`;
    if (isEditor) {
        css += `html{margin:0!important;padding:0!important;height:100%!important}body{margin:0!important;padding:12px 14px!important;min-height:100%!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important;font-size:13.5px!important;line-height:1.7!important;overflow-wrap:break-word}.t,.t td,.t th{border:1px solid ${bd}!important;border-collapse:collapse!important}.t td,.t th{padding:4px 8px!important;min-width:24px}blockquote{background:${v['--sp-bg-elevated']}!important;border:1px solid ${v['--sp-border']}!important;border-left:3px solid ${v['--sp-accent']}!important;border-radius:6px!important;padding:8px 12px!important;margin:8px 0!important}pre,code{background:${v['--sp-bg-code']}!important;border:1px solid ${v['--sp-border']}!important;border-radius:4px!important;padding:2px 6px!important}hr{border:0!important;border-top:1px solid ${bd}!important;margin:10px 0!important}img{max-width:100%;height:auto;border:0}font[color="#000000"],font[color="#000"],font[color="black"]{color:${fg}!important}font[color="#FF0000"],font[color="#ff0000"],font[color="red"]{color:${v['--sp-s1']}!important}`;
    }
    return css;
}
