function buildComponentsCss() {
    return `
/* 现代胶囊分页栏 */
html[data-sp-dark="1"] .pages{background:transparent!important;border:0!important;padding:0!important;margin:2px 0!important;height:auto!important;line-height:normal!important}
html[data-sp-dark="1"] .pages ul{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:5px!important;margin:0!important;padding:0!important;list-style:none!important}
html[data-sp-dark="1"] .pages ul li{float:none!important;display:inline-flex!important;align-items:center!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;height:auto!important}
html[data-sp-dark="1"] .pages ul li a,html[data-sp-dark="1"] .pages a,html[data-sp-dark="1"] .pages a:link,html[data-sp-dark="1"] .pages a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important}
html[data-sp-dark="1"] .pages ul li a:hover,html[data-sp-dark="1"] .pages a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
html[data-sp-dark="1"] .pages ul li b,html[data-sp-dark="1"] .pages b,html[data-sp-dark="1"] .pages strong,html[data-sp-dark="1"] .pages .current{display:inline-flex!important;align-items:center!important;justify-content:center!important;min-width:28px!important;height:28px!important;padding:0 9px!important;box-sizing:border-box!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;font-size:12px!important;font-weight:600!important;line-height:1!important}
html[data-sp-dark="1"] .pages ul li.pagesone{display:inline-flex!important;align-items:center!important;gap:6px!important;height:28px!important;padding:0 9px!important;margin-left:4px!important;box-sizing:border-box!important;background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;font-size:12px!important;white-space:nowrap!important}
html[data-sp-dark="1"] .t3 a[href*="goto-next"],html[data-sp-dark="1"] .t3 a[href*="goto=next"],html[data-sp-dark="1"] .pages a[href*="goto-next"],html[data-sp-dark="1"] .pages a[href*="goto=next"]{margin-right:10px!important}
html[data-sp-dark="1"] .pages ul li.pagesone input,html[data-sp-dark="1"] .pages input{width:44px!important;height:20px!important;padding:0 5px!important;margin:0 2px!important;text-align:center!important;font-size:12px!important;border-radius:4px!important;box-sizing:border-box!important}

/* 表单与按钮 */
html[data-sp-dark="1"] input[type="checkbox"],html[data-sp-dark="1"] input[type="radio"]{accent-color:var(--sp-accent)}
html[data-sp-dark="1"] input:where(:not([type="checkbox"]):not([type="radio"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]):not([type="file"])),html[data-sp-dark="1"] textarea,html[data-sp-dark="1"] select,html[data-sp-dark="1"] .input:not([data-sp-title-wrap="1"]),html[data-sp-dark="1"] .textarea{background:var(--sp-bg-input)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
html[data-sp-dark="1"] select{height:26px;padding:0 6px!important;vertical-align:middle!important}
html[data-sp-dark="1"] input[type="file"]{color:var(--sp-text-secondary)!important;background:transparent!important;border:0!important}
html[data-sp-dark="1"] input[type="file"]::file-selector-button{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important;padding:3px 10px!important;margin-right:8px!important;cursor:pointer!important}
html[data-sp-dark="1"] input:focus,html[data-sp-dark="1"] textarea:focus,html[data-sp-dark="1"] select:focus{border-color:var(--sp-accent)!important;outline:none!important}
html[data-sp-dark="1"] option{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] button:not(#${FAB_ID}),html[data-sp-dark="1"] input[type="button"],html[data-sp-dark="1"] input[type="reset"],html[data-sp-dark="1"] .abtn,html[data-sp-dark="1"] .bt,html[data-sp-dark="1"] .btn2{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;cursor:pointer}
html[data-sp-dark="1"] input[type="submit"],html[data-sp-dark="1"] .btn,html[data-sp-dark="1"] .submit{background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;border-radius:6px!important;height:26px!important;padding:0 14px!important;line-height:24px!important;box-sizing:border-box!important;font-weight:600!important;vertical-align:middle!important;cursor:pointer}
html[data-sp-dark="1"] input[type="submit"]:hover,html[data-sp-dark="1"] .btn:hover{background:#1d4ed8!important}
html[data-sp-dark="1"] hr{border:0!important;border-top:1px solid var(--sp-border)!important;background:transparent!important}
html[data-sp-dark="1"] img.threadrss,html[data-sp-dark="1"] img.threadok,html[data-sp-dark="1"] img.threadno{filter:invert(.85) hue-rotate(180deg)!important}

/* 属性与内联修正 */
html[data-sp-dark="1"] [bgcolor]{background-color:var(--sp-bg-surface)!important}
html[data-sp-dark="1"] font[color="#000000"],html[data-sp-dark="1"] font[color="#000"],html[data-sp-dark="1"] font[color="black"]{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] font[color="#FF0000"],html[data-sp-dark="1"] font[color="#ff0000"],html[data-sp-dark="1"] font[color="red"]{color:var(--sp-s1)!important}
html[data-sp-dark="1"] [data-sp-bg="surface"]{background-color:var(--sp-bg-surface)!important;background-image:none!important}
html[data-sp-dark="1"] [data-sp-bg="elevated"]{background-color:var(--sp-bg-elevated)!important;background-image:none!important}
html[data-sp-dark="1"] [data-sp-bg="tip"]{background-color:var(--sp-bg-tip)!important;background-image:none!important}
html[data-sp-dark="1"] [data-sp-fg="primary"]{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] [data-sp-fg="secondary"]{color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] [data-sp-fg="custom"]{color:var(--sp-fixed-fg)!important}

/* 0ms 矢量图标替换 */
${buildCssIconRules()}

/* 可选夜间图片柔光（仅当开启时生效，避免默认给所有图建 GPU 滤镜层） */
html[data-sp-dark="1"][data-sp-dim-img="1"] .tpc_content img{filter:brightness(.88)}
html[data-sp-dark="1"][data-sp-dim-img="1"] .tpc_content img:hover{filter:none}

/* 板块公告与置顶帖折叠（零 :has()，零跳动） */
html[data-sp-ann-collapsed="1"] #cate_thread,html[data-sp-ann-collapsed="1"] .gonggao #tab_1{display:none!important}
html[data-sp-ann-collapsed="1"] ul.gongul{border-bottom:0!important}
html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-pinned="1"],html[data-sp-pin-collapsed="1"] table#ajaxtable tr[data-sp-normal-sep="1"]{display:none!important}
html[data-sp-dark="1"] ul.gongul li.sp-ann-toggle-wrap,.sp-ann-toggle-wrap{position:static!important;top:auto!important;bottom:auto!important;margin-left:auto!important;float:none!important;list-style:none!important;border:0!important;background:transparent!important;padding:0!important;margin-top:0!important;margin-bottom:0!important;height:auto!important;display:inline-flex!important;align-items:center!important}
.sp-ann-toggle-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;font-size:11.5px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;flex-shrink:0!important;cursor:pointer!important;user-select:none!important;box-sizing:border-box!important}
html[data-sp-dark="1"] .sp-ann-toggle-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
html[data-sp-dark="1"] .sp-ann-toggle-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
html[data-sp-dark="0"] .sp-ann-toggle-btn{background:#f3f4f6!important;color:#374151!important;border:1px solid #d1d5db!important}
.sp-ann-toggle-hidden{display:none!important}
tr.sp-pin-toggle-row>td{padding:6px 12px!important;cursor:pointer!important;user-select:none!important}
html[data-sp-dark="1"] tr.sp-pin-toggle-row>td{background:var(--sp-bg-subheader)!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] tr.sp-pin-toggle-row:hover>td{background:var(--sp-bg-hover)!important}
html[data-sp-dark="0"] tr.sp-pin-toggle-row>td{background:#f8fafc!important;border-bottom:1px solid #e2e8f0!important;color:#475569!important}
.sp-pin-bar-inner{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;font-size:12px!important}
.sp-pin-bar-title{display:inline-flex!important;align-items:center!important;gap:6px!important;font-weight:600!important}
.sp-pin-bar-badge{display:inline-flex!important;align-items:center!important;padding:1px 7px!important;border-radius:999px!important;font-size:11px!important;font-weight:500!important}
html[data-sp-dark="1"] .sp-pin-bar-badge{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important}
html[data-sp-dark="0"] .sp-pin-bar-badge{background:#dbeafe!important;color:#1d4ed8!important}
.sp-pin-bar-action{display:inline-flex!important;align-items:center!important;padding:2px 9px!important;border-radius:5px!important;font-size:11px!important;font-weight:500!important}
html[data-sp-dark="1"] .sp-pin-bar-action{background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="0"] .sp-pin-bar-action{background:#fff!important;border:1px solid #cbd5e1!important;color:#334155!important}

/* 失效图片与破损头像防变形兜底（彻底消除 alt 竖排长条，支持一键重试与打开原图） */
html[data-sp-dark="1"] img{word-break:normal!important}
html[data-sp-dark="1"] img[data-sp-img-fallback="avatar"]{width:120px!important;height:120px!important;object-fit:cover!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:0!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #infobox img[data-sp-img-fallback="avatar"]{width:40px!important;height:40px!important;border-radius:6px!important}
img[data-sp-img-fallback="card"],img[data-sp-img-fallback="hidden"]{display:none!important}
.sp-img-fallback-card{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 10px!important;max-width:100%!important;margin:6px 4px 6px 0!important;padding:7px 12px!important;border-radius:8px!important;font-size:12px!important;line-height:1.4!important;box-sizing:border-box!important;vertical-align:middle!important}
html[data-sp-dark="1"] .sp-img-fallback-card{background:var(--sp-bg-alt)!important;border:1px dashed var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="0"] .sp-img-fallback-card{background:#f8fafc!important;border:1px dashed #cbd5e1!important;color:#475569!important}
.sp-img-fallback-icon{width:16px!important;height:16px!important;flex:0 0 16px!important;border:0!important;background:transparent!important;padding:0!important}
.sp-img-fallback-host{max-width:200px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;opacity:.75!important;font-size:11px!important}
.sp-img-retry-btn{display:inline-flex!important;align-items:center!important;height:22px!important;padding:0 9px!important;border-radius:5px!important;font-size:11.5px!important;font-weight:500!important;cursor:pointer!important}
html[data-sp-dark="1"] .sp-img-retry-btn{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
html[data-sp-dark="1"] .sp-img-retry-btn:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
.sp-img-open-link{font-size:11.5px!important;text-decoration:none!important;white-space:nowrap!important}

/* 悬浮按钮（无 backdrop-filter，零全屏合成开销） */
#${FAB_ID}{all:initial;position:fixed!important;right:18px!important;bottom:24px!important;z-index:2147483640!important;width:36px!important;height:36px!important;border-radius:50%!important;display:flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;user-select:none!important;background:#1c2230!important;color:#c8d2e2!important;border:1px solid rgba(255,255,255,.14)!important;box-shadow:0 4px 12px rgba(0,0,0,.38)!important;opacity:.76!important}
#${FAB_ID}:hover{opacity:1!important}
html[data-sp-dark="0"] #${FAB_ID}{background:#fff!important;color:#1f2937!important;border:1px solid rgba(0,0,0,.16)!important}
#${FAB_ID} svg{width:17px!important;height:17px!important;display:block!important;pointer-events:none!important}

/* 插件设置面板（零 backdrop-filter，深浅色均清晰） */
#${SETTINGS_MODAL_ID}{position:fixed!important;inset:0!important;z-index:2147483646!important;background:rgba(4,7,12,.72)!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;box-sizing:border-box!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif!important}
#${SETTINGS_MODAL_ID} #sp-dark-settings-modal{width:100%!important;max-width:540px!important;max-height:88vh!important;display:flex!important;flex-direction:column!important;background:var(--sp-bg-surface,#151922)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#2d374b)!important;border-radius:12px!important;box-shadow:0 18px 48px rgba(0,0,0,.6)!important;overflow:hidden!important;text-align:left!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} #sp-dark-settings-modal{background:#fff!important;color:#1f2937!important;border-color:#d1d5db!important}
#${SETTINGS_MODAL_ID} .sp-set-header{display:flex!important;align-items:center!important;justify-content:space-between!important;padding:13px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-bottom:1px solid var(--sp-border,#242c3c)!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-header{background:#f8fafc!important;border-bottom-color:#e5e7eb!important}
#${SETTINGS_MODAL_ID} .sp-set-title-wrap{display:inline-flex!important;align-items:center!important;gap:8px!important}
#${SETTINGS_MODAL_ID} .sp-set-title{font-size:15px!important;font-weight:700!important;color:var(--sp-text-heading,#d2dbe8)!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-title{color:#111827!important}
#${SETTINGS_MODAL_ID} .sp-set-ver{font-size:11px!important;font-weight:600!important;padding:1px 7px!important;border-radius:999px!important;background:rgba(88,166,255,.16)!important;color:#58a6ff!important}
#${SETTINGS_MODAL_ID} .sp-set-close{width:28px!important;height:28px!important;padding:0!important;border-radius:6px!important;border:0!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:20px!important;line-height:1!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important}
#${SETTINGS_MODAL_ID} .sp-set-close:hover{background:rgba(255,255,255,.08)!important;color:var(--sp-text-title,#cdd6e4)!important}
#${SETTINGS_MODAL_ID} .sp-set-body{padding:14px 18px!important;overflow-y:auto!important;display:flex!important;flex-direction:column!important;gap:14px!important}
#${SETTINGS_MODAL_ID} .sp-set-section{background:var(--sp-bg-input,#10141c)!important;border:1px solid var(--sp-border,#242c3c)!important;border-radius:9px!important;padding:10px 14px!important;display:flex!important;flex-direction:column!important;gap:10px!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-section{background:#f9fafb!important;border-color:#e5e7eb!important}
#${SETTINGS_MODAL_ID} .sp-set-sec-title{font-size:11.5px!important;font-weight:700!important;letter-spacing:.04em!important;color:#79c0ff!important;padding-bottom:6px!important;border-bottom:1px solid rgba(255,255,255,.06)!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-sec-title{color:#2563eb!important;border-bottom-color:#e5e7eb!important}
#${SETTINGS_MODAL_ID} .sp-set-row{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:12px!important}
#${SETTINGS_MODAL_ID} .sp-set-row-compact{padding-top:4px!important;border-top:1px dashed rgba(255,255,255,.07)!important}
#${SETTINGS_MODAL_ID} .sp-set-info{flex:1!important;min-width:0!important}
#${SETTINGS_MODAL_ID} .sp-set-name{font-size:13px!important;font-weight:500!important;color:var(--sp-text-title,#cdd6e4)!important;line-height:1.35!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-name{color:#111827!important}
#${SETTINGS_MODAL_ID} .sp-set-desc{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important;line-height:1.4!important;margin-top:2px!important}
#${SETTINGS_MODAL_ID} .sp-set-seg{display:inline-flex!important;align-items:center!important;gap:4px!important;background:var(--sp-bg-alt,#191e2a)!important;padding:3px!important;border-radius:7px!important;border:1px solid var(--sp-border,#242c3c)!important;flex-shrink:0!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-seg{background:#e5e7eb!important;border-color:#d1d5db!important}
#${SETTINGS_MODAL_ID} .sp-set-seg-btn{display:inline-flex!important;align-items:center!important;gap:5px!important;height:25px!important;padding:0 9px!important;border:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary,#838fa3)!important;font-size:12px!important;font-weight:500!important;cursor:pointer!important;white-space:nowrap!important}
#${SETTINGS_MODAL_ID} .sp-set-seg-btn:hover{color:var(--sp-text-title,#cdd6e4)!important}
#${SETTINGS_MODAL_ID} .sp-set-seg-btn.active{background:#2459c9!important;color:#e2e8f4!important;font-weight:600!important}
#${SETTINGS_MODAL_ID} .sp-set-dot{width:8px!important;height:8px!important;border-radius:50%!important;border:1px solid rgba(255,255,255,.35)!important;display:inline-block!important}
#${SETTINGS_MODAL_ID} .sp-set-switch{position:relative!important;width:38px!important;height:22px!important;flex:0 0 38px!important;padding:0!important;border-radius:999px!important;border:1px solid var(--sp-border-strong,#344056)!important;background:var(--sp-bg-elevated,#1e2536)!important;cursor:pointer!important;box-sizing:border-box!important}
#${SETTINGS_MODAL_ID} .sp-set-switch.on{background:#2459c9!important;border-color:#356ad8!important}
#${SETTINGS_MODAL_ID} .sp-set-thumb{position:absolute!important;top:2px!important;left:2px!important;width:16px!important;height:16px!important;border-radius:50%!important;background:#c4cddb!important;transition:transform .14s ease!important}
#${SETTINGS_MODAL_ID} .sp-set-switch.on .sp-set-thumb{transform:translateX(16px)!important;background:#e2e8f4!important}
#${SETTINGS_MODAL_ID} .sp-set-footer{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:10px!important;padding:11px 18px!important;background:var(--sp-bg-header,#1c2230)!important;border-top:1px solid var(--sp-border,#242c3c)!important}
html[data-sp-dark="0"] #${SETTINGS_MODAL_ID} .sp-set-footer{background:#f8fafc!important;border-top-color:#e5e7eb!important}
#${SETTINGS_MODAL_ID} .sp-set-kbd{font-size:11.5px!important;color:var(--sp-text-secondary,#838fa3)!important}
#${SETTINGS_MODAL_ID} .sp-set-footer-actions{display:inline-flex!important;align-items:center!important;gap:8px!important}
#${SETTINGS_MODAL_ID} .sp-set-ghost-btn{height:28px!important;padding:0 11px!important;border-radius:6px!important;background:var(--sp-bg-elevated,#212838)!important;color:var(--sp-text-primary,#b6c0cf)!important;border:1px solid var(--sp-border-strong,#344056)!important;font-size:12px!important;cursor:pointer!important;white-space:nowrap!important}
#${SETTINGS_MODAL_ID} .sp-set-ghost-btn:hover{border-color:#58a6ff!important;color:#58a6ff!important}
#${SETTINGS_MODAL_ID} .sp-set-primary-btn{height:28px!important;padding:0 15px!important;border-radius:6px!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;font-size:12px!important;font-weight:600!important;cursor:pointer!important}
#${SETTINGS_MODAL_ID} .sp-set-primary-btn:hover{background:#1d4ed8!important}
`;
}

function buildMainCss() {
    return [buildBaseCss(), buildPagesCss(), buildComponentsCss()].join('\n');
}

function buildIframeCss(presetKey) {
    const v = (PRESETS[presetKey] || PRESETS.slate).vars;
    return `html,body{color-scheme:dark;background:${v['--sp-bg-input']}!important;color:${v['--sp-text-primary']}!important}a{color:${v['--sp-link']}!important}`;
}
