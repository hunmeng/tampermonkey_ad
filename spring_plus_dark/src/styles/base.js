function buildPresetVarsCss() {
    return PRESET_ORDER.map((key) => {
        const vars = PRESETS[key].vars;
        const decls = Object.keys(vars).map((k) => `${k}:${vars[k]};`).join('');
        return `html[data-sp-dark="1"][data-sp-preset="${key}"]{${decls}}`;
    }).join('\n');
}

function buildBaseCss() {
    return `
${buildPresetVarsCss()}
html[data-sp-width="wide"]{--sp-page-width:min(94vw,1240px)}
html[data-sp-width="ultra"]{--sp-page-width:min(95vw,1440px)}
html[data-sp-width="classic"]{--sp-page-width:920px}

html[data-sp-dark="1"]{color-scheme:dark;background-color:var(--sp-bg-base)!important;color:var(--sp-text-primary)!important;scrollbar-color:var(--sp-border-strong) var(--sp-bg-base);-webkit-font-smoothing:antialiased}
html[data-sp-dark="1"] body{background-color:var(--sp-bg-base)!important;background-image:none!important;color:var(--sp-text-primary)!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.55}
html[data-sp-dark="1"] ::selection{background-color:rgba(88,166,255,.32)!important;color:#dce4f0!important}
html[data-sp-dark="1"] ::-webkit-scrollbar{width:10px;height:10px}
html[data-sp-dark="1"] ::-webkit-scrollbar-track{background:var(--sp-bg-base)}
html[data-sp-dark="1"] ::-webkit-scrollbar-thumb{background:var(--sp-border-strong);border-radius:6px;border:2px solid var(--sp-bg-base)}

/* 顶部极速切页进度条 */
#${PROGRESS_ID}{position:fixed;top:0;left:0;height:2px;width:0;z-index:2147483645;background:linear-gradient(90deg,#3b82f6,#38bdf8);pointer-events:none;opacity:0;transition:width .18s ease-out,opacity .15s ease}
#${PROGRESS_ID}.active{opacity:1}

/* 宽屏自适应（首页/板块/帖子宽屏；u.php 等固定分栏页保持 920px 避免撕裂） */
html[data-sp-dark="1"][data-sp-page="fluid"] #header,
html[data-sp-dark="1"][data-sp-page="fluid"] #main,
html[data-sp-dark="1"][data-sp-page="fluid"] #footer{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}
html[data-sp-dark="1"][data-sp-page="fluid"] #header>table,
html[data-sp-dark="1"][data-sp-page="fluid"] #infobox>table,
html[data-sp-dark="1"][data-sp-page="fluid"] #main>.t,
html[data-sp-dark="1"][data-sp-page="fluid"] #main>.t3,
html[data-sp-dark="1"][data-sp-page="fluid"] #main>.t5:not(.t_one),
html[data-sp-dark="1"][data-sp-page="fluid"] #content>.contentwrap,
html[data-sp-dark="1"][data-sp-page="fluid"] #content table,
html[data-sp-dark="1"][data-sp-page="fluid"] .gonggao,
html[data-sp-dark="1"][data-sp-page="fluid"] .t>table,
html[data-sp-dark="1"][data-sp-page="fluid"] .t5:not(.t_one)>table{width:100%!important}
html[data-sp-dark="1"][data-sp-page="fluid"] #main>div[style*="920px"]{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;display:flex!important;justify-content:center!important;gap:10px!important;margin:6px auto!important}

/* 基础链接 */
html[data-sp-dark="1"] a,html[data-sp-dark="1"] a:link,html[data-sp-dark="1"] .bl{color:var(--sp-link)!important;text-decoration:none}
html[data-sp-dark="1"] a:visited{color:var(--sp-link-visited)!important}
html[data-sp-dark="1"] a:hover,html[data-sp-dark="1"] a:active{color:var(--sp-link-hover)!important;text-decoration:underline}

/* 顶层框架与页脚 */
html[data-sp-dark="1"] #wrapA,html[data-sp-dark="1"] #header,html[data-sp-dark="1"] #main,html[data-sp-dark="1"] #content,html[data-sp-dark="1"] .contentwrap,html[data-sp-dark="1"] .banner,html[data-sp-dark="1"] .bdbA,html[data-sp-dark="1"] #toptool{background:transparent!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] #footer,html[data-sp-dark="1"] .footer{background:transparent!important;color:var(--sp-text-muted)!important;border-top:1px solid var(--sp-border-row)!important;padding:16px 0 24px!important;margin-top:18px!important}
html[data-sp-dark="1"] img#season-logo{filter:invert(1) hue-rotate(180deg) brightness(.96) contrast(1.08)!important;mix-blend-mode:lighten!important;border:0!important;margin:4px 0 6px 2px!important}
html[data-sp-dark="1"] td.banner img:not(#season-logo),html[data-sp-dark="1"] .f_one img[width="88"]{border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important}

/* 顶部导航栏 #mainNav（修复左上角折叠按钮与用户名栏 8px 垂直错位，统一现代胶囊风格） */
html[data-sp-dark="1"] #mainNav{position:relative!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;height:36px!important;line-height:34px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #mainNav>div:first-child{position:absolute!important;top:0!important;bottom:0!important;left:6px!important;width:auto!important;height:100%!important;margin:0!important;padding:0!important;display:flex!important;align-items:center!important;gap:6px!important}
html[data-sp-dark="1"] #mainNav #one-key{position:static!important;width:24px!important;height:24px!important;flex:0 0 24px!important;margin:0!important;padding:0!important;border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important;background:rgba(255,255,255,.045) url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 7.5L6 4l3.5 3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center no-repeat!important;box-sizing:border-box!important;cursor:pointer!important}
html[data-sp-dark="1"] #mainNav #one-key.one-show{background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")!important}
html[data-sp-dark="1"] #mainNav #one-key:hover{background-color:var(--sp-bg-hover)!important;border-color:var(--sp-border-strong)!important}
html[data-sp-dark="1"] #user-login{position:static!important;display:inline-flex!important;align-items:center!important;gap:4px!important;height:100%!important;padding:0!important;margin:0!important;line-height:1!important;font-size:0!important;white-space:nowrap!important;background:transparent!important;border:0!important}
html[data-sp-dark="1"] #user-login a,html[data-sp-dark="1"] #user-login a:link,html[data-sp-dark="1"] #user-login a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 8px!important;margin:0!important;border-radius:6px!important;font-size:12px!important;line-height:1!important;color:var(--sp-link-soft)!important;text-decoration:none!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #user-login a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
html[data-sp-dark="1"] #user-login a:first-child,html[data-sp-dark="1"] #user-login a:first-child:visited{display:inline-block!important;line-height:22px!important;background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.09)!important;color:var(--sp-text-title)!important;font-weight:600!important;max-width:132px!important;overflow:hidden!important;text-overflow:ellipsis!important}
html[data-sp-dark="1"] #user-login a:first-child:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important}
html[data-sp-dark="1"] #user-login a#td_msg{width:26px!important;padding:0!important}
html[data-sp-dark="1"] #user-login a#td_msg img{display:block!important;margin:0!important}
html[data-sp-dark="1"] #user-login a[href*="quit"]:hover{background:rgba(255,123,114,.14)!important;color:var(--sp-s1)!important}
html[data-sp-dark="1"] .guide{background:transparent!important;border:0!important;padding-right:6px!important;white-space:nowrap!important}
html[data-sp-dark="1"] .guide li,html[data-sp-dark="1"] #peacemakerconfig{background:transparent!important;border:0!important;width:auto!important;height:34px!important;line-height:34px!important;padding:0 2px!important;white-space:nowrap!important;box-sizing:border-box!important}
html[data-sp-dark="1"] .guide li a,html[data-sp-dark="1"] .guide li a:link,html[data-sp-dark="1"] .guide li a:visited{float:none!important;display:inline-flex!important;align-items:center!important;vertical-align:middle!important;color:var(--sp-text-primary)!important;background:transparent!important;height:26px!important;line-height:1!important;padding:0 11px!important;border-radius:6px!important;font-size:12.5px!important;white-space:nowrap!important;word-break:keep-all!important;text-decoration:none!important;box-sizing:border-box!important}
html[data-sp-dark="1"] .guide li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
html[data-sp-dark="1"] .guide li.current a,html[data-sp-dark="1"] .guide li.current a:link,html[data-sp-dark="1"] .guide li.current a:visited,html[data-sp-dark="1"] #guide>#h_hack.current~li>a[href*="tasks"]{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border:1px solid rgba(88,166,255,.32)!important;border-radius:6px!important;box-sizing:border-box!important;font-weight:600!important}

/* 用户信息栏 #infobox */
html[data-sp-dark="1"] #infobox,html[data-sp-dark="1"] #profile-menubar{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin-top:6px!important;padding:8px 12px!important}
html[data-sp-dark="1"] #infobox a.link5,html[data-sp-dark="1"] #infobox a.link5:link,html[data-sp-dark="1"] #infobox a.link5:visited{color:var(--sp-link)!important}
html[data-sp-dark="1"] #infobox img:not([src*="infobox-edit"]){border-radius:6px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] .user-pic img,html[data-sp-dark="1"] .avatar img,html[data-sp-dark="1"] img.pic{background:var(--sp-bg-elevated)!important;border-radius:8px!important;border:1px solid var(--sp-border)!important;padding:2px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #fav-fid,html[data-sp-dark="1"] #shortcutforum,html[data-sp-dark="1"] #shortcutforum li{background:transparent!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] #shortcutforum li a{color:var(--sp-link-soft)!important}

/* 公告栏与面包屑 #breadcrumbs */
html[data-sp-dark="1"] #breadcrumbs{background:var(--sp-bg-notice)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px!important;margin:8px 0!important;padding:2px 10px!important;min-height:28px!important;line-height:26px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #breadcrumbs .crumbs-item{background:transparent!important;color:var(--sp-text-secondary)!important;padding-right:4px!important;margin-right:2px!important}
html[data-sp-dark="1"] #breadcrumbs a.crumbs-item+.crumbs-item::before,html[data-sp-dark="1"] #breadcrumbs .crumbs-item+.crumbs-item.current::before{content:"›";color:var(--sp-text-muted);margin:0 7px 0 3px}
html[data-sp-dark="1"] #breadcrumbs .crumbs-item strong,html[data-sp-dark="1"] #breadcrumbs .crumbs-item.current a,html[data-sp-dark="1"] #breadcrumbs a.crumbs-item:first-child{color:var(--sp-text-heading)!important}
html[data-sp-dark="1"] #breadcrumbs #notice,html[data-sp-dark="1"] #breadcrumbs #notice0,html[data-sp-dark="1"] #breadcrumbs #notice ul,html[data-sp-dark="1"] #breadcrumbs #notice li,html[data-sp-dark="1"] #breadcrumbs #notice a{background:transparent!important;border:0!important}
html[data-sp-dark="1"] #breadcrumbs #notice a{padding-left:2px!important}
html[data-sp-dark="1"] #breadcrumbs #notice li a::before{content:"▸";color:var(--sp-accent);margin-right:4px;font-size:11px}
`;
}
