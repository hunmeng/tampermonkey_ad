/**
 * 「凛+」强化脚本（demo.js）深色主题与宽屏共存适配样式
 * - 仅在检测到凛+（html[data-sp-rinsp="1"]）时生效，未安装时零匹配开销
 * - 映射全部 --rinsp-* CSS 变量到本脚本护眼三套预设，修复 1240/1440px 宽屏侧栏悬浮重叠
 * - 保留凛+出售框色标、喜欢/屏蔽高亮与已购/已回等语义状态色
 */
function buildRinspCompatCss() {
    const R = 'html[data-sp-rinsp="1"]';
    const DR = 'html[data-sp-dark="1"][data-sp-rinsp="1"]';
    const RW = `${DR}[data-sp-page="fluid"][data-sp-width="wide"]`;
    const RU = `${DR}[data-sp-page="fluid"][data-sp-width="ultra"]`;
    return `
/* 凛+ 宽屏侧栏坐标自适应（仅在深色流式宽屏生效，浅色模式还原 940px 时自动恢复凛+原位） */
${RW} .rinsp-notification-container{left:max(8px,calc(50vw - 675px))!important}
${RW} .rinsp-spots-main{left:max(120px,calc(50vw - 638px))!important}
${RW} .rinsp-tpcontrol-container,${RW} .rinsp-bmcontrol-container,${RW} .rinsp-excontrol-container{left:min(calc(100vw - 44px),calc(50vw + 634px))!important;right:auto!important}
${RW} .rinsp-pinuser-main{left:min(calc(100vw - 56px),calc(50vw + 668px))!important}
${RU} .rinsp-notification-container{left:max(8px,calc(50vw - 775px))!important}
${RU} .rinsp-spots-main{left:max(120px,calc(50vw - 738px))!important}
${RU} .rinsp-tpcontrol-container,${RU} .rinsp-bmcontrol-container,${RU} .rinsp-excontrol-container{left:min(calc(100vw - 44px),calc(50vw + 734px))!important;right:auto!important}
${RU} .rinsp-pinuser-main{left:min(calc(100vw - 56px),calc(50vw + 768px))!important}
@media only screen and (max-width:1360px){
${RW} .rinsp-notification-container{left:8px!important}
${RW} .rinsp-tpcontrol-container,${RW} .rinsp-bmcontrol-container,${RW} .rinsp-excontrol-container{left:auto!important;right:8px!important}
}
@media only screen and (max-width:1560px){
${RU} .rinsp-notification-container{left:8px!important}
${RU} .rinsp-tpcontrol-container,${RU} .rinsp-bmcontrol-container,${RU} .rinsp-excontrol-container{left:auto!important;right:8px!important}
}

/* 仅当视口收窄导致凛+返回顶部贴近右下角时，上移本脚本悬浮球与右下角提示卡避让；大屏保持原位 */
@media only screen and (max-width:1140px){
${R} #${FAB_ID}{bottom:98px!important}
${R} #${LATE_HINT_ID},${R} #${NOTICE_ID}{bottom:144px!important}
}
@media only screen and (max-width:1460px){
${RW} #${FAB_ID}{bottom:98px!important}
${RW} #${LATE_HINT_ID},${RW} #${NOTICE_ID}{bottom:144px!important}
}
@media only screen and (max-width:1660px){
${RU} #${FAB_ID}{bottom:98px!important}
${RU} #${LATE_HINT_ID},${RU} #${NOTICE_ID}{bottom:144px!important}
}

/* 置顶与版块公告帖统一由本脚本折叠条接管：隐藏凛+重复箭头并覆盖其隐藏类，深浅色均零冲突 */
${R} table#ajaxtable tr[data-sp-pinned="1"] .rinsp-announcement-toggler{display:none!important}
${R}:not([data-sp-pin-collapsed="1"]) table#ajaxtable tr[data-sp-pinned="1"].rinsp-announcement-row-folded{display:table-row!important}
${R}:not([data-sp-pin-collapsed="1"]) table#ajaxtable tr[data-sp-pinned="1"].rinsp-top-announcement-row.rinsp-announcement-folded h3{display:inline!important}
${R} table#ajaxtable tr[data-sp-pinned="1"].rinsp-top-announcement-row.rinsp-announcement-folded{background-image:none!important}

/* 映射凛+ CSS 变量到本脚本当前护眼暗黑预设 */
${DR}{
--rinsp-active-toggler-bg-color:var(--sp-bg-elevated);
--rinsp-active-toggler-fg-color:var(--sp-text-heading);
--rinsp-visited-link-color:var(--sp-text-muted);
--rinsp-visited-link-hover-color:var(--sp-text-title);
--rinsp-visited-update-color:var(--sp-s5);
--rinsp-visited-update-border-color:rgba(210,168,255,.45);
--rinsp-blocked-row-bg:var(--sp-bg-subheader);
--rinsp-blocked-row-label-color:var(--sp-text-muted);
--rinsp-avatar-replace-default-text-color:var(--sp-text-secondary);
--rinsp-avatar-replace-default-border-color:var(--sp-border);
--rinsp-avatar-replace-default-bg:var(--sp-bg-alt);
--rinsp-cell-background-grey-out:rgba(131,143,163,.14);
--rinsp-cell-background-auto-watch:rgba(242,166,90,.14);
--rinsp-cell-background-hgt-new:rgba(242,166,90,.18);
--rinsp-cell-background-hgt-err:rgba(255,123,114,.18);
--rinsp-cell-background-active:var(--sp-accent-soft);
--rinsp-lightest-bg-color:var(--sp-bg-surface);
--rinsp-darkest-text-color:var(--sp-text-primary);
--rinsp-text-color-orange:var(--sp-s2);
--rinsp-text-color-green:var(--sp-s3);
--rinsp-text-color-red:var(--sp-s1);
--rinsp-text-color-blue:var(--sp-s4);
--rinsp-text-color-violet:var(--sp-s5);
--rinsp-text-color-grey:var(--sp-text-secondary);
--rinsp-infscroll-divider-text-color:var(--sp-text-secondary);
--rinsp-infscroll-divider-border-color:var(--sp-border-strong);
--rinsp-infscroll-divider-background:var(--sp-bg-header);
--rinsp-infscroll-loader-border-color:var(--sp-border-strong);
--rinsp-infscroll-loader-background:var(--sp-bg-surface);
--rinsp-infscroll-loader-progress:var(--sp-bg-elevated);
--rinsp-image-masking-filter:contrast(0%) brightness(32%) drop-shadow(0px 0px 1px #c8d2e2);
}

/* 凛+ 高频专属组件深色精修（浮窗、快捷菜单、筛选栏、出售框色标、短消息与评分面板） */
${DR} .rinsp-quick-action-overlay{background:transparent!important;border:0!important;box-shadow:none!important;color:var(--sp-text-primary)!important}
${DR} .rinsp-quick-action-overlay:hover>label{opacity:.75}
${DR} .rinsp-quick-action-overlay:focus{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:8px!important;padding:8px 10px!important;box-shadow:0 12px 32px rgba(0,0,0,.55)!important;outline:none!important}
${DR} .rinsp-quick-action-overlay:focus>label{filter:none!important;opacity:1!important;border-bottom:1px solid var(--sp-border)!important;padding-bottom:4px!important;margin-bottom:6px!important;color:var(--sp-text-heading)!important}
${DR} .rinsp-quick-action-overlay:focus>label::after{color:var(--sp-text-secondary)!important;margin-left:4px}
${DR} .rinsp-quick-action{padding:3px 6px!important;border-radius:4px!important}
${DR} .rinsp-quick-action,${DR} .rinsp-quick-action::before{color:var(--sp-text-primary)!important}
${DR} .rinsp-quick-action:hover{background:var(--sp-bg-hover)!important;color:var(--sp-accent)!important}
${DR} .rinsp-quick-action:hover::before{color:var(--sp-accent)!important;opacity:1!important}
${DR} .rinsp-quick-action-divider{border-top-color:var(--sp-border)!important;background:transparent!important}
${DR} .rinsp-notification-item,${DR} .rinsp-excontrol-item{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;box-shadow:0 2px 8px rgba(0,0,0,.35)!important}
${DR} .rinsp-excontrol-item.rinsp-active{background:var(--rinsp-active-toggler-bg-color)!important;color:var(--rinsp-active-toggler-fg-color)!important}
${DR} .rinsp-notification-item.rinsp-notification-item-type-pm{background:rgba(88,166,255,.16)!important;color:var(--sp-s4)!important}
${DR} .rinsp-notification-item.rinsp-status-error{background:rgba(255,123,114,.16)!important;color:var(--sp-s1)!important}
${DR} .rinsp-common-popup-menu,${DR} .rinsp-common-popup-menu>.bor{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border-strong)!important;border-radius:8px!important}
${DR} .rinsp-dialog-modal-mask{background:rgba(4,7,12,.72)!important}
${DR} .rinsp-config-item-tip{color:var(--sp-text-secondary)!important}
${DR} .rinsp-auto-watch-toggle,${DR} .rinsp-check-now{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important}
${DR} .rinsp-auto-watch-toggle:hover,${DR} .rinsp-check-now:hover{background:var(--sp-bg-hover)!important;color:var(--sp-accent)!important}
${DR} .rinsp-quick-filter-box{background:var(--sp-bg-alt)!important;border-color:var(--sp-border)!important;color:var(--sp-text-primary)!important}
${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-bought-checkbox{background:rgba(242,166,90,.16)!important;color:var(--sp-s2)!important}
${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-replied-checkbox{background:rgba(121,192,255,.16)!important;color:var(--sp-s4)!important}
${DR} .rinsp-quick-filter-box>.rinsp-quick-filter-notmine-checkbox{background:rgba(210,168,255,.16)!important;color:var(--sp-s5)!important}
${DR} .rinsp-sharetype-filter{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
${DR} .rinsp-sharetype-filter>.rinsp-sharetype-item{color:var(--sp-text-secondary)!important;background:var(--sp-bg-elevated)!important;border-color:var(--sp-border-strong)!important}
${DR} .rinsp-sharetype-filter>.rinsp-sharetype-item:hover{color:var(--sp-accent)!important;border-color:var(--sp-accent)!important}
${DR} .rinsp-pinuser-item-face>div{background-color:var(--sp-bg-surface)!important;border-color:var(--sp-border)!important}
${DR} .rinsp-pinuser-item:hover .rinsp-pinuser-item-face>div{background-color:var(--sp-bg-hover)!important}
${DR} .rinsp-userframe-userinfo{background:linear-gradient(to bottom,transparent 0%,var(--sp-bg-alt) 85%)!important;color:var(--sp-text-primary)!important}
${DR} .rinsp-userframe-udata-online>dd,${DR} .rinsp-userframe-udata-login{color:var(--sp-text-secondary)!important}
${DR} th.r_two>.user-pic.rinsp-userpic-sticky{background-color:var(--sp-bg-alt)!important}
${DR} .rinsp-top-announcement-row.rinsp-announcement-folded:not([data-sp-pinned="1"]){background:var(--sp-bg-subheader)!important}
${DR} .rinsp-batchsel-form-item-unchecked{background:var(--sp-bg-subheader)!important}
${DR} .rinsp-batchsel-form-item-checked{background:linear-gradient(to right,rgba(111,221,139,.14) 0%,transparent 50%)!important}
${DR} .rinsp-batchping-form-item-unscore{background:linear-gradient(to right,rgba(255,123,114,.14) 0%,transparent 50%)!important}
${DR} .rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike){background:linear-gradient(to right,var(--sp-s3) 2px,rgba(111,221,139,.07) 3px,transparent 45%)!important}
${DR} .rinsp-thread-filter-menu-button:after{filter:brightness(2)}
${DR} #wall ul.stream>li .section-title>.rinsp-thread-filter-menu-button{float:none!important;flex:0 0 auto!important;margin:2px 0 0!important}
${DR} #wall ul.stream>li.rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike){background:var(--sp-bg-surface)!important;border-color:var(--sp-s3)!important;box-shadow:0 0 0 1px rgba(111,221,139,.35)!important}
${DR} #wall ul.stream>li.rinsp-thread-filter-like:not(.rinsp-thread-filter-dislike) .section-intro{background:rgba(111,221,139,.14)!important;border-top-color:rgba(111,221,139,.35)!important}
${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-masked-bysharetype,${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-dislike:not(.rinsp-thread-filter-bypass){display:flex!important;align-items:center!important;justify-content:center!important;min-height:110px!important;background:var(--sp-bg-subheader)!important;border-style:dashed!important;box-shadow:none!important}
${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-masked-bysharetype:before,${DR} body:not(.rinsp-dislike-thread-peek-mode):not(.rinsp-highlight-unscored-thread-mode) #wall ul.stream>li.rinsp-thread-filter-dislike:not(.rinsp-thread-filter-bypass):before{width:auto!important;padding:10px 14px!important;font-size:12px!important}
${DR} #wall .section-intro .rinsp-thread-filter-hideop-button{background:var(--sp-bg-elevated)!important;padding:0 8px!important;display:inline-flex!important;align-items:center!important;border-right:1px solid var(--sp-border-strong)!important}
${DR} #wall ul.stream>li.rinsp-thread-visited-update .section-text>span+span{color:var(--rinsp-visited-update-color)!important;font-weight:600!important}
${DR} .rinsp-visited-thread-view-mode #wall ul.stream>li.rinsp-thread-visited .section-title>a:not(:hover){color:var(--rinsp-visited-link-color)!important}
${DR} .rinsp-thread-filter-pinned .tr1 .r_two,${DR} .rinsp-thread-filter-pinned th.r_two>.rinsp-userpic-sticky{background-color:var(--sp-bg-header)!important}
${DR} .rinsp-filter-ignored .r_one{background:transparent!important}
${DR} .rinsp-visited-thread-view-mode .rinsp-thread-visited:not(:hover){opacity:.72}
${DR} .rinsp-reply-refresh-free.rinsp-refresh-free-submitting::after{background:rgba(10,14,22,.65)!important}
${DR} .rinsp-message-selection-panel{background:var(--sp-bg-surface)!important;border-color:var(--sp-border)!important;color:var(--sp-text-primary)!important}
${DR} .rinsp-pm-origin-body{border-color:var(--sp-border)!important}
${DR} .rinsp-input-max-hint{color:var(--sp-text-secondary)!important;font-size:12px!important}
${DR} .rinsp-input-max-hint.rinsp-input-max-exceeded{color:var(--sp-s1)!important}
${DR} .quote.jumbotron.rinsp-sell-free .btn-danger{background:rgba(88,166,255,.18)!important;color:var(--sp-s4)!important;border-color:rgba(88,166,255,.45)!important}
${DR} .quote.jumbotron.rinsp-sell-5 .btn-danger{background:rgba(242,166,90,.2)!important;color:var(--sp-s2)!important;border-color:rgba(242,166,90,.48)!important}
${DR} .quote.jumbotron.rinsp-sell-99999 .btn-danger{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border-color:var(--sp-border-strong)!important;font-weight:500!important}
${DR} .rinsp-quickping-subject{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important}
${DR} .rinsp-quickping-preview-section,${DR} .rinsp-quickping-form dd{color:var(--sp-text-primary)!important}
${DR} .h2 a.rinsp-instantping-button{color:var(--sp-s3)!important}
${DR}[data-sp-path="search"] form[data-sp-search-form="1"] [class*="rinsp-"]{max-width:100%!important;box-sizing:border-box!important}
`;
}
