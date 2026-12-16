function buildPresetVarsCss() {
    return PRESET_ORDER.map((key) => {
        const vars = PRESETS[key].vars;
        const decls = Object.keys(vars).map((k) => `${k}:${vars[k]};`).join('');
        return `html[data-sp-dark="1"][data-sp-preset="${key}"]{${decls}}`;
    }).join('\n');
}

function buildBaseCss() {
    const D = 'html[data-sp-dark="1"]';
    const F = `${D}[data-sp-page="fluid"]`;
    return `
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:90ms}
${buildPresetVarsCss()}
html[data-sp-width="wide"]{--sp-page-width:min(94vw,1240px)}
html[data-sp-width="ultra"]{--sp-page-width:min(95vw,1440px)}
html[data-sp-width="classic"]{--sp-page-width:920px}

${D}{color-scheme:dark;background-color:var(--sp-bg-base)!important;color:var(--sp-text-primary)!important;scrollbar-color:var(--sp-border-strong) var(--sp-bg-base);-webkit-font-smoothing:antialiased}
${D} body{background-color:var(--sp-bg-base)!important;background-image:none!important;color:var(--sp-text-primary)!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.55}
${D} ::selection{background-color:rgba(88,166,255,.32)!important;color:#dce4f0!important}
${D} ::-webkit-scrollbar{width:10px;height:10px}
${D} ::-webkit-scrollbar-track{background:var(--sp-bg-base)}
${D} ::-webkit-scrollbar-thumb{background:var(--sp-border-strong);border-radius:6px;border:2px solid var(--sp-bg-base)}

/* 顶部极速切页进度条 */
#${PROGRESS_ID}{position:fixed;top:0;left:0;height:2px;width:0;z-index:2147483645;background:linear-gradient(90deg,#3b82f6,#38bdf8);pointer-events:none;opacity:0;transition:width .18s ease-out,opacity .15s ease}
#${PROGRESS_ID}.active{opacity:1}

/* 宽屏自适应（首页/板块/帖子宽屏；u.php 等固定分栏页保持 920px 避免撕裂） */
${F} #header,${F} #main,${F} #footer{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box!important}
${F} #header>table,${F} #infobox>table,${F} #main>.t,${F} #main>.t3,${F} #main>.t5:not(.t_one),${F} #content>.contentwrap,${F} #content table,${F} .gonggao,${F} .t>table,${F} .t5:not(.t_one)>table{width:100%!important}
${F} #main>div[style*="920px"]{width:var(--sp-page-width,min(94vw,1240px))!important;max-width:96vw!important;display:flex!important;justify-content:center!important;gap:10px!important;margin:6px auto!important}

/* 基础链接 */
${D} a,${D} a:link,${D} .bl{color:var(--sp-link)!important;text-decoration:none}
${D} a:visited{color:var(--sp-link-visited)!important}
${D} a:hover,${D} a:active{color:var(--sp-link-hover)!important;text-decoration:underline}

/* 顶层框架与页脚 */
${D} #wrapA,${D} #header,${D} #main,${D} #content,${D} .contentwrap,${D} .banner,${D} .bdbA,${D} #toptool{background:transparent!important;color:var(--sp-text-primary)!important}
${D} #footer,${D} .footer{background:transparent!important;color:var(--sp-text-muted)!important;border-top:1px solid var(--sp-border-row)!important;padding:16px 0 24px!important;margin-top:18px!important}
${D} img#season-logo{filter:invert(1) hue-rotate(180deg) brightness(.96) contrast(1.08)!important;mix-blend-mode:lighten!important;border:0!important;margin:4px 0 6px 2px!important}
${D} td.banner img:not(#season-logo),${D} .f_one img[width="88"]{border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important}

/* 顶部导航栏 #mainNav（修复左上角折叠按钮与用户名栏 8px 垂直错位，统一现代胶囊风格） */
${D} #mainNav{position:relative!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;height:36px!important;line-height:34px!important;box-sizing:border-box!important}
${D} #mainNav>div:first-child{position:absolute!important;top:0!important;bottom:0!important;left:6px!important;width:auto!important;height:100%!important;margin:0!important;padding:0!important;display:flex!important;align-items:center!important;gap:6px!important}
${D} #mainNav #one-key{position:static!important;width:24px!important;height:24px!important;flex:0 0 24px!important;margin:0!important;padding:0!important;border-radius:6px!important;border:1px solid rgba(255,255,255,.08)!important;background:rgba(255,255,255,.045) url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 7.5L6 4l3.5 3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center no-repeat!important;box-sizing:border-box!important;cursor:pointer!important}
${D} #mainNav #one-key.one-show{background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' fill='none' stroke='%239db0cc' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")!important}
${D} #mainNav #one-key:hover{background-color:var(--sp-bg-hover)!important;border-color:var(--sp-border-strong)!important}
${D} #user-login{position:static!important;display:inline-flex!important;align-items:center!important;gap:4px!important;height:100%!important;padding:0!important;margin:0!important;line-height:1!important;font-size:0!important;white-space:nowrap!important;background:transparent!important;border:0!important}
${D} #user-login a,${D} #user-login a:link,${D} #user-login a:visited{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 8px!important;margin:0!important;border-radius:6px!important;font-size:12px!important;line-height:1!important;color:var(--sp-link-soft)!important;text-decoration:none!important;box-sizing:border-box!important}
${D} #user-login a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
${D} #user-login a:first-child,${D} #user-login a:first-child:visited{display:inline-block!important;line-height:22px!important;background:rgba(255,255,255,.06)!important;border:1px solid rgba(255,255,255,.09)!important;color:var(--sp-text-title)!important;font-weight:600!important;max-width:132px!important;overflow:hidden!important;text-overflow:ellipsis!important}
${D} #user-login a:first-child:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important}
${D} #user-login a#td_msg{width:26px!important;padding:0!important}
${D} #user-login a#td_msg img{display:block!important;margin:0!important}
${D} #user-login a[href*="quit"]:hover{background:rgba(255,123,114,.14)!important;color:var(--sp-s1)!important}
${D} .guide{background:transparent!important;border:0!important;padding-right:6px!important;white-space:nowrap!important}
${D} .guide li,${D} #peacemakerconfig{background:transparent!important;border:0!important;width:auto!important;height:34px!important;line-height:34px!important;padding:0 2px!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} .guide li a,${D} .guide li a:link,${D} .guide li a:visited{float:none!important;display:inline-flex!important;align-items:center!important;vertical-align:middle!important;color:var(--sp-text-primary)!important;background:transparent!important;height:26px!important;line-height:1!important;padding:0 11px!important;border-radius:6px!important;font-size:12.5px!important;white-space:nowrap!important;word-break:keep-all!important;text-decoration:none!important;box-sizing:border-box!important}
${D} .guide li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
${D} .guide li.current a,${D} .guide li.current a:link,${D} .guide li.current a:visited,${D} #guide>#h_hack.current~li>a[href*="tasks"]{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border:1px solid rgba(88,166,255,.32)!important;border-radius:6px!important;box-sizing:border-box!important;font-weight:600!important}

/* 用户信息栏 #infobox */
${D} #infobox,${D} #profile-menubar{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin-top:6px!important;padding:8px 12px!important;box-sizing:border-box!important}
${D} #infobox td:not(#user_info){vertical-align:middle!important}
${D} #infobox a.link5,${D} #infobox a.link5:link,${D} #infobox a.link5:visited{color:var(--sp-link)!important}
${D} #infobox img:not([src*="infobox-edit"]){border-radius:6px!important;box-sizing:border-box!important}
${D} .user-pic img,${D} .avatar img,${D} img.pic{background:var(--sp-bg-elevated)!important;border-radius:8px!important;border:1px solid var(--sp-border)!important;padding:2px!important;box-sizing:border-box!important}
${D} #fav-fid{display:flex!important;align-items:center!important;justify-content:flex-end!important;flex-wrap:wrap!important;gap:6px 8px!important;padding:0!important;margin:0!important;line-height:1.4!important;background:transparent!important;color:var(--sp-text-secondary)!important}
${D} #shortcutname{float:none!important;margin:0!important;padding:0!important;font-size:12px!important;color:var(--sp-text-muted)!important;white-space:nowrap!important;flex-shrink:0!important}
${D} #shortcutforum{display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px!important;margin:0!important;padding:0!important;list-style:none!important;background:transparent!important}
${D} #shortcutforum li{float:none!important;display:inline-flex!important;align-items:center!important;padding:0!important;margin:0!important;background:transparent!important;background-image:none!important;font-size:0!important}
${D} #shortcutforum li a,${D} #shortcutforum li a:link,${D} #shortcutforum li a:visited{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 9px!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-link-soft)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} #shortcutforum li a:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important;text-decoration:none!important}

/* 公告栏与面包屑 #breadcrumbs（36px Flex 垂直居中，清除 home 图标内联 margin-top:6px 与 1.3em 不对称留白） */
${D} .bdbA{width:100%!important;margin:0!important;padding:0!important;box-sizing:border-box!important}
${D} #breadcrumbs{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;width:100%!important;height:36px!important;min-height:36px!important;margin:8px 0!important;padding:0 12px 0 14px!important;line-height:1!important;background:var(--sp-bg-notice)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;box-shadow:inset 3px 0 0 0 var(--sp-accent)!important;border-radius:8px!important;overflow:hidden!important;box-sizing:border-box!important}
${D} #breadcrumbs>.fl,${D} #breadcrumbs>img,${D} #breadcrumbs>a:first-child:not(.crumbs-item){float:none!important;display:inline-flex!important;align-items:center!important;margin:0 8px 0 0!important;padding:0!important;flex-shrink:0!important}
${D} #breadcrumbs>span.crumbs-item:first-child{margin-right:8px!important}
${D} #breadcrumbs img[src*="home"]{display:block!important;margin:0!important;padding:0!important;flex-shrink:0!important}
${D} #breadcrumbs .crumbs-item{float:none!important;display:inline-flex!important;align-items:center!important;height:auto!important;line-height:1.25!important;background:transparent!important;background-image:none!important;color:var(--sp-text-secondary)!important;padding:0!important;margin:0!important;white-space:nowrap!important;flex-shrink:0!important}
${D} #breadcrumbs .crumbs-item.current{flex:0 1 auto!important;min-width:0!important;overflow:hidden!important}
${D} #breadcrumbs .crumbs-item i{display:none!important}
${D} #breadcrumbs a.crumbs-item+.crumbs-item::before,${D} #breadcrumbs .crumbs-item+.crumbs-item.current::before{content:"›";color:var(--sp-text-muted);margin:0 8px!important;font-weight:400!important;flex-shrink:0!important}
${D} #breadcrumbs .crumbs-item strong,${D} #breadcrumbs .crumbs-item.current a,${D} #breadcrumbs a.crumbs-item:first-child{color:var(--sp-text-heading)!important}
${D} #breadcrumbs .crumbs-item strong{display:block!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important;min-width:0!important}
${D} #breadcrumbs .crumbs-item.current>a{display:inline-flex!important;align-items:center!important;flex-shrink:0!important}
${D} #breadcrumbs img:not([src*="home"]):not([src*="menu-down"]){display:block!important;margin:0 0 0 6px!important;flex-shrink:0!important}
${D} #breadcrumbs>.fr,${D} #breadcrumbs>form{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0 0 0 auto!important;padding:0!important;height:auto!important;flex-shrink:0!important}
${D} #breadcrumbs>.fr~.fr,${D} #breadcrumbs>.fr~form,${D} #breadcrumbs>form~.fr{margin-left:10px!important}
${D} #breadcrumbs>.fr>a[href^="thread"],${D} #breadcrumbs>.fr>a[href^="./thread"]{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 9px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-s3)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} #breadcrumbs>.fr>a[href^="thread"]:hover,${D} #breadcrumbs>.fr>a[href^="./thread"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
${D} #breadcrumbs>.fr label{display:inline-flex!important;align-items:center!important;gap:5px!important;height:24px!important;margin:0!important;padding:0 2px!important;color:var(--sp-text-secondary)!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important}
${D} #breadcrumbs>.fr label input[type="checkbox"]{margin:0!important;vertical-align:middle!important}
${D} #breadcrumbs>.fr label span{margin-right:0!important;vertical-align:middle!important}
${D} #breadcrumbs .fr form{display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0!important;padding:0!important}
${D} #breadcrumbs .abtn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;height:24px!important;line-height:1!important;padding:0 10px!important;margin:0!important;font-size:12px!important;font-weight:500!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} #breadcrumbs .abtn img{display:block!important;margin:0!important;flex-shrink:0!important}
${D} #breadcrumbs #notice,${D} #breadcrumbs #notice0,${D} #breadcrumbs #notice ul,${D} #breadcrumbs #notice li,${D} #breadcrumbs #notice a{background:transparent!important;border:0!important}
${D} #breadcrumbs #notice{flex:1 1 auto!important;min-width:0!important;height:18px!important;padding:0!important;margin:0 0 0 12px!important;display:flex!important;align-items:center!important;overflow:hidden!important}
${D} #breadcrumbs #notice0{width:100%!important;height:18px!important;line-height:18px!important}
${D} #breadcrumbs #notice li{line-height:18px!important;height:18px!important;margin-right:14px!important}
${D} #breadcrumbs #notice a{padding-left:2px!important;margin-left:0!important}
${D} #breadcrumbs #notice li a::before{content:"▸";color:var(--sp-accent);margin-right:4px;font-size:11px}
`;
}
