function buildPagesCss() {
    return `
/* 板块公告 .gonggao（统一现代卡片标题栏，去旧式突兀标签边框，整行可点击收起/展开） */
html[data-sp-dark="1"] .gonggao{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin:8px 0!important;padding:0!important;overflow:hidden!important}
html[data-sp-dark="1"] ul.gongul{display:flex!important;align-items:center!important;gap:6px!important;min-height:34px!important;height:auto!important;margin:0!important;padding:0 12px!important;list-style:none!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;background-image:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;border:0!important;border-bottom:1px solid var(--sp-border)!important;box-sizing:border-box!important;cursor:pointer!important}
html[data-sp-dark="1"] ul.gongul:hover{background:var(--sp-bg-hover)!important;background-image:none!important}
html[data-sp-dark="1"] ul.gongul li:empty{display:none!important}
html[data-sp-dark="1"] ul.gongul li,html[data-sp-dark="1"] ul.gongul li.normal,html[data-sp-dark="1"] ul.gongul li.active{float:none!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;background-image:none!important;line-height:1!important;display:inline-flex!important;align-items:center!important}
html[data-sp-dark="1"] ul.gongul li a.lin,html[data-sp-dark="1"] ul.gongul li a.lin:link,html[data-sp-dark="1"] ul.gongul li a.lin:visited{display:inline-flex!important;align-items:center!important;gap:7px!important;height:24px!important;padding:0 8px!important;margin:0!important;border-radius:5px!important;background:transparent!important;color:var(--sp-text-secondary)!important;font-size:12.5px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important}
html[data-sp-dark="1"] ul.gongul li.active a.lin,html[data-sp-dark="1"] ul.gongul li.active a.lin:link,html[data-sp-dark="1"] ul.gongul li.active a.lin:visited{padding-left:2px!important;color:var(--sp-text-heading)!important;font-weight:600!important}
html[data-sp-dark="1"] ul.gongul li.active a.lin::before{content:""!important;width:6px!important;height:6px!important;border-radius:50%!important;background:var(--sp-accent)!important;flex-shrink:0!important}
html[data-sp-dark="1"][data-sp-ann-collapsed="1"] ul.gongul li.active a.lin::after{content:"已收起"!important;display:inline-flex!important;align-items:center!important;padding:2px 7px!important;border-radius:999px!important;background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-size:11px!important;font-weight:500!important;line-height:1.1!important}
html[data-sp-dark="1"] .gonggao #tab_1,html[data-sp-dark="1"] .gonggao #tab_2{padding:12px 16px!important}

/* 用户中心 u.php 首帧直出暗色卡片与分栏适配（0ms 防白闪） */
html[data-sp-dark="1"] #u-wrap{background:var(--sp-bg-surface)!important;background-image:none!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:12px 0!important;color:var(--sp-text-primary)!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-wrap2{background:transparent!important;background-image:none!important;padding:0 12px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-sidebar{width:196px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-content{width:calc(100% - 212px)!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-contentmain{width:calc(100% - 200px)!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-contentside{width:180px!important;border-left:1px solid var(--sp-border)!important;padding-left:14px!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #u-portrait{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important}
html[data-sp-dark="1"] #u-top-nav li a,html[data-sp-dark="1"] #u-top-nav li a:link,html[data-sp-dark="1"] #u-top-nav li a:visited{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border)!important;border-radius:6px 6px 0 0!important}
html[data-sp-dark="1"] #u-top-nav li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
html[data-sp-dark="1"] #u-top-nav li.current a,html[data-sp-dark="1"] #u-top-nav li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border-color:var(--sp-accent)!important;font-weight:600!important}
html[data-sp-dark="1"] .u-h5{background:transparent!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-heading)!important;padding-bottom:4px!important}
html[data-sp-dark="1"] .u-h5 span,html[data-sp-dark="1"] .u-h5 .r{background:transparent!important;color:var(--sp-text-heading)!important}
html[data-sp-dark="1"] .feed-list,html[data-sp-dark="1"] .article-list{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] .link1,html[data-sp-dark="1"] a.link1{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .u-table td,html[data-sp-dark="1"] .u-table th{border-bottom:1px solid var(--sp-border-row)!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] .u-table2{border:1px solid var(--sp-border)!important;border-radius:6px!important}
html[data-sp-dark="1"] .u-table2 td:hover,html[data-sp-dark="1"] .u-table2 td.current{background:var(--sp-bg-hover)!important}

/* 设置中心 profile.php 与短消息 message.php 首帧直出暗色卡片（0ms 防白屏） */
html[data-sp-dark="1"] #set-wrap{background:transparent!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] #set-side-wrap,html[data-sp-dark="1"] #set-content,html[data-sp-dark="1"] #set-content-wrap{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important;border-radius:10px!important}
html[data-sp-dark="1"] #set-content{border:1px solid var(--sp-border)!important;overflow:hidden!important}
html[data-sp-dark="1"] #set-content-wrap{border:0!important;padding:14px 16px!important}
html[data-sp-dark="1"] #set-side-wrap{border:1px solid var(--sp-border)!important;overflow:hidden!important}
html[data-sp-dark="1"] .set-h2{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;height:32px!important;line-height:32px!important;padding:0 12px!important;font-weight:600!important}
html[data-sp-dark="1"] .color8{color:var(--sp-text-heading)!important}
html[data-sp-dark="1"] #set-menu{padding:8px!important;margin:0!important}
html[data-sp-dark="1"] #set-menu li{padding:0!important;margin:2px 0!important}
html[data-sp-dark="1"] #set-menu li a,html[data-sp-dark="1"] #set-menu li a:link,html[data-sp-dark="1"] #set-menu li a:visited{display:block!important;padding:6px 10px!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;text-decoration:none!important}
html[data-sp-dark="1"] #set-menu li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important}
html[data-sp-dark="1"] #set-menu li.current a,html[data-sp-dark="1"] #set-menu li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-weight:600!important}
html[data-sp-dark="1"] .set-tab-table{background:var(--sp-bg-header-end)!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;border-radius:8px 8px 0 0!important}
html[data-sp-dark="1"] .set-tab-table td{background:transparent!important;border-color:var(--sp-border)!important;color:var(--sp-text-secondary)!important;padding:6px 14px!important}
html[data-sp-dark="1"] .set-tab-table td.current{background:var(--sp-accent-soft)!important;border-color:var(--sp-border)!important}
html[data-sp-dark="1"] .set-tab-table td.current a{color:var(--sp-accent)!important;font-weight:600!important}
html[data-sp-dark="1"] .set-tab-box{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-top:0!important;border-radius:0 0 8px 8px!important;padding:10px 14px!important}
html[data-sp-dark="1"] .set-table2 td{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .face{background:var(--sp-bg-alt)!important;border-radius:6px!important;padding:4px!important}
html[data-sp-dark="1"] .face img{border-color:var(--sp-border)!important;border-radius:4px!important}
html[data-sp-dark="1"] .li{border-bottom-color:var(--sp-border)!important}

/* 搜索页 search.php 表单卡片居中精修与搜索结果排版优化 */
html[data-sp-dark="1"][data-sp-path="search"] .t[data-sp-search-card="1"],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"]>.t{width:100%!important;max-width:920px!important;margin:12px auto!important;box-sizing:border-box!important}
html[data-sp-dark="1"][data-sp-path="search"] .t[data-sp-search-card="1"]>table,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] table{width:100%!important;table-layout:auto!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr3>td,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr3>th,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr1>td,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr1>th{padding:11px 16px!important;line-height:1.75!important;vertical-align:middle!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr3>td:first-child:not([colspan]),html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr3>th:first-child:not([colspan]),html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr1>td:first-child:not([colspan]),html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] tr.tr1>th:first-child:not([colspan]){width:148px!important;min-width:128px!important;text-align:right!important;padding-right:18px!important;color:var(--sp-text-heading)!important;font-weight:500!important;white-space:nowrap!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="text"],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input.input{min-width:260px!important;max-width:440px!important;width:min(100%,380px)!important;height:34px!important;padding:0 12px!important;font-size:13px!important;box-sizing:border-box!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="text"]:focus,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input.input:focus{box-shadow:0 0 0 2px var(--sp-accent-soft)!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] select:not([multiple]):not([size]){height:32px!important;min-width:140px!important;padding:0 10px!important;font-size:12.5px!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] select[multiple],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] select[size]:not([size="1"]){height:auto!important;min-height:210px!important;max-height:300px!important;width:min(100%,440px)!important;padding:6px!important;font-size:12.5px!important;line-height:1.7!important;border-radius:8px!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] select[multiple] option,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] select[size] option{padding:4px 8px!important;border-radius:4px!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="radio"],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="checkbox"]{margin:0 5px 0 12px!important;vertical-align:-2px!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="radio"]:first-child,html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="checkbox"]:first-child{margin-left:0!important}
html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] input[type="submit"],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] button[type="submit"],html[data-sp-dark="1"][data-sp-path="search"] form[data-sp-search-form="1"] .btn{height:34px!important;min-width:128px!important;padding:0 24px!important;font-size:13px!important;line-height:32px!important;border-radius:7px!important}
html[data-sp-dark="1"][data-sp-path="search"] tr.tr3>td.y-style,html[data-sp-dark="1"][data-sp-path="search"] tr.tr3>td.f10{white-space:nowrap!important;font-variant-numeric:tabular-nums}

/* 卡片化模块容器与 u.php/子页首帧暗色兜底 */
html[data-sp-dark="1"] :where(#u-body,.u-main,.u-side,.u-box,.bgA,.bgB,.boxA,.boxB,.contentA,.contentB,.sideB,.tabA){background-color:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
html[data-sp-dark="1"] .t,html[data-sp-dark="1"] .t2,html[data-sp-dark="1"] .t4,html[data-sp-dark="1"] .t5,html[data-sp-dark="1"] .t_b{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;color:var(--sp-text-primary)!important;overflow:visible!important}
html[data-sp-dark="1"] .t3{background:transparent!important;border:0!important;margin:8px auto!important;overflow:visible!important}
html[data-sp-dark="1"] .t3 table{border-collapse:collapse!important;background:transparent!important}
html[data-sp-dark="1"] .t3 td{vertical-align:middle!important;border:0!important}
html[data-sp-dark="1"] .t>table,html[data-sp-dark="1"] .t2>table,html[data-sp-dark="1"] .t4>table,html[data-sp-dark="1"] .t5>table{border-collapse:collapse!important;border-spacing:0!important;background:transparent!important;border:0!important}
html[data-sp-dark="1"] .t>table>tbody>tr:first-child>th.h,html[data-sp-dark="1"] .t>table>tbody>tr:first-child>td.h,html[data-sp-dark="1"] .t>h2.h{border-top-left-radius:9px!important;border-top-right-radius:9px!important}
html[data-sp-dark="1"] .t>table>tbody:last-child>tr:last-child>td:first-child,html[data-sp-dark="1"] .t>table>tbody:last-child>tr:last-child>th:first-child,html[data-sp-dark="1"] .t5>table>tbody:last-child>tr:last-child>td:first-child,html[data-sp-dark="1"] .t5>table>tbody:last-child>tr:last-child>th:first-child{border-bottom-left-radius:9px!important}
html[data-sp-dark="1"] .t>table>tbody:last-child>tr:last-child>td:last-child,html[data-sp-dark="1"] .t>table>tbody:last-child>tr:last-child>th:last-child,html[data-sp-dark="1"] .t5>table>tbody:last-child>tr:last-child>td:last-child,html[data-sp-dark="1"] .t5>table>tbody:last-child>tr:last-child>th:last-child{border-bottom-right-radius:9px!important}

/* 分区标题栏 .h / .h2 */
html[data-sp-dark="1"] .h,html[data-sp-dark="1"] .h2,html[data-sp-dark="1"] .h3,html[data-sp-dark="1"] .head{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;font-weight:600!important;padding:8px 14px!important}
html[data-sp-dark="1"] .h a,html[data-sp-dark="1"] .h a:link,html[data-sp-dark="1"] .h a:visited,html[data-sp-dark="1"] .h2 a,html[data-sp-dark="1"] .h span,html[data-sp-dark="1"] .h span a,html[data-sp-dark="1"] .cfont,html[data-sp-dark="1"] a.cfont,html[data-sp-dark="1"] td.h2,html[data-sp-dark="1"] td.h2 b,html[data-sp-dark="1"] td.h2 a{color:var(--sp-text-heading)!important}
html[data-sp-dark="1"] .h a:hover,html[data-sp-dark="1"] a.cfont:hover{color:var(--sp-accent)!important}

/* 分类筛选栏（thread.php） */
html[data-sp-dark="1"] .threadlist li a,html[data-sp-dark="1"] .threadlist li a:link,html[data-sp-dark="1"] .threadlist li a:visited{color:var(--sp-text-secondary)!important;background:transparent!important;border-color:transparent!important;border-radius:5px 5px 0 0!important}
html[data-sp-dark="1"] .threadlist li a:hover{color:var(--sp-text-title)!important;background:var(--sp-bg-hover)!important}
html[data-sp-dark="1"] .threadlist li.current a,html[data-sp-dark="1"] .threadlist li.current a:link{background:var(--sp-bg-surface)!important;color:var(--sp-accent)!important;border:1px solid var(--sp-border)!important;border-bottom:0!important;font-weight:600!important}
html[data-sp-dark="1"] .threadlist2 a{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important}

/* 表格子标题 .tr2 */
html[data-sp-dark="1"] .tr2,html[data-sp-dark="1"] .tr2 td,html[data-sp-dark="1"] .tr2 th,html[data-sp-dark="1"] .tr4,html[data-sp-dark="1"] .tr4 td{background:var(--sp-bg-subheader)!important;color:var(--sp-text-muted)!important;border-bottom:1px solid var(--sp-border)!important;border-left:0!important;border-right:0!important;font-size:12px!important;padding:6px 12px!important}
html[data-sp-dark="1"] .tr2 .b{color:var(--sp-text-heading)!important;font-weight:600!important}

/* 论坛行、单元格与悬停 */
html[data-sp-dark="1"] .f_one,html[data-sp-dark="1"] .t_one,html[data-sp-dark="1"] .r_one,html[data-sp-dark="1"] .tr1,html[data-sp-dark="1"] .tr1 td,html[data-sp-dark="1"] .tr1 th,html[data-sp-dark="1"] .tr3,html[data-sp-dark="1"] .tr3 td,html[data-sp-dark="1"] .tr3 th{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .tr3>td,html[data-sp-dark="1"] .tr3>th,html[data-sp-dark="1"] .tr5>td{border:0!important;border-bottom:1px solid var(--sp-border-row)!important;padding:7px 11px!important;vertical-align:middle!important}
html[data-sp-dark="1"] tbody>tr.tr3:last-child>td,html[data-sp-dark="1"] tbody>tr.tr3:last-child>th{border-bottom:0!important}
html[data-sp-dark="1"] .f_two,html[data-sp-dark="1"] .t_two,html[data-sp-dark="1"] .r_two,html[data-sp-dark="1"] .user-info,html[data-sp-dark="1"] .user-infoWrap,html[data-sp-dark="1"] .user-infoWraptwo{background:var(--sp-bg-alt)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
html[data-sp-dark="1"] .user-info .co{background-image:none!important}
html[data-sp-dark="1"] .t5 .r_two{border-right:1px solid var(--sp-border)!important}
html[data-sp-dark="1"] .z .tr3:hover,html[data-sp-dark="1"] tr.tr3:hover,html[data-sp-dark="1"] .z .tr3:hover>td,html[data-sp-dark="1"] .z .tr3:hover>th,html[data-sp-dark="1"] tr.tr3:hover>td,html[data-sp-dark="1"] tr.tr3:hover>th{background:var(--sp-bg-hover)!important}

/* 板块帖子列表行高、列宽与超长特殊字符轻量裁剪（零 GPU clip-path） */
html[data-sp-dark="1"] table#ajaxtable tr.tr3>td,html[data-sp-dark="1"] table#ajaxtable tr.tr3>th{padding:6px 10px!important;vertical-align:middle!important}
html[data-sp-dark="1"] table#ajaxtable tr.tr3>td:first-child{width:34px!important;padding:6px 4px 6px 10px!important;text-align:center!important}
html[data-sp-dark="1"] table#ajaxtable td[id^="td_"]{line-height:1.5!important;overflow:clip!important}
html[data-sp-dark="1"] table#ajaxtable td[id^="td_"] h3{display:inline!important;margin:0!important;padding:0!important;font-size:13.5px!important;line-height:1.5!important}
html[data-sp-dark="1"] table#ajaxtable td[id^="td_"] img{margin-left:5px!important;vertical-align:-2px!important}
html[data-sp-dark="1"] table#ajaxtable td.tal.y-style{width:118px!important;line-height:1.38!important;white-space:nowrap!important}
html[data-sp-dark="1"] table#ajaxtable td.y-style.f10{width:84px!important;text-align:center!important;white-space:nowrap!important;font-variant-numeric:tabular-nums}
html[data-sp-dark="1"] table#ajaxtable td.y-style:last-child{width:142px!important;line-height:1.38!important;white-space:nowrap!important}
html[data-sp-dark="1"] table#ajaxtable tr.tr3 a.s8,html[data-sp-dark="1"] table#ajaxtable tr.tr3 a.s8:link,html[data-sp-dark="1"] table#ajaxtable tr.tr3 a.s8:visited{display:inline-block!important;padding:0 6px!important;margin-right:4px!important;border-radius:4px!important;background:rgba(147,168,200,.12)!important;color:var(--sp-link-soft)!important;font-size:11px!important;line-height:1.65!important;vertical-align:middle!important}
html[data-sp-dark="1"] table#ajaxtable tr.tr3 a.s8:hover{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;text-decoration:none!important}
html[data-sp-dark="1"] table#ajaxtable tr.tr2>td.tac{font-weight:600!important;letter-spacing:.08em!important;color:var(--sp-text-secondary)!important;padding:7px 12px!important}

/* 首页空版主列折叠与统计数字防折行 */
html[data-sp-dark="1"] #content td[style*="140px"]{width:1%!important;min-width:0!important;max-width:110px!important;padding-left:8px!important;padding-right:8px!important;white-space:nowrap!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] table[data-sp-empty-mod="1"] tr.tr2>td:last-child,html[data-sp-dark="1"] table[data-sp-empty-mod="1"] tr.tr2>th:last-child,html[data-sp-dark="1"] table[data-sp-empty-mod="1"] tr.tr3>td:last-child{display:none!important}
html[data-sp-dark="1"] .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>th:nth-last-child(2),html[data-sp-dark="1"] .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>td:nth-last-child(2){border-bottom-right-radius:9px!important}
html[data-sp-dark="1"] #content tr.tr3>td.f10.e{width:1%!important;white-space:nowrap!important;text-align:center!important;padding:7px 14px!important;font-variant-numeric:tabular-nums}
html[data-sp-dark="1"] #content tr.tr3>td.icon{width:48px!important;padding:7px 8px 7px 12px!important;text-align:center!important}
html[data-sp-dark="1"] #content tr.tr3>th:nth-last-child(2){min-width:220px}
html[data-sp-dark="1"] .t5.t_one{padding:10px 16px!important;margin:12px auto!important}

/* 首页底部「论坛相关 / 友情链接 / 在线用户」现代化卡片与胶囊标签 */
html[data-sp-dark="1"] #cate_info tr.tr2>td{padding:7px 14px!important;font-weight:600!important;color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] #cate_info tr.tr3:hover,html[data-sp-dark="1"] #cate_info tr.tr3:hover>th,html[data-sp-dark="1"] #cate_info tr.tr3:hover>td{background:var(--sp-bg-surface)!important}
html[data-sp-dark="1"] #cate_info tr.tr3>th.f_one{padding:10px 14px!important;font-weight:400!important;text-align:left!important}
html[data-sp-dark="1"] #cate_info .fl{margin-right:12px!important;line-height:0!important}
html[data-sp-dark="1"] #cate_info .fl img,html[data-sp-dark="1"] #cate_info img[width="88"]{filter:invert(.92) hue-rotate(180deg) brightness(.95) contrast(1.06)!important;border-radius:6px!important;border:1px solid var(--sp-border)!important;display:block!important}
html[data-sp-dark="1"] #cate_info .fl+div{display:flex!important;flex-direction:column!important;justify-content:center!important;min-height:31px!important;gap:2px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.35!important}
html[data-sp-dark="1"] #cate_info .fl+div a{color:var(--sp-text-title)!important;font-weight:600!important;font-size:13px!important;align-self:flex-start!important}
html[data-sp-dark="1"] #cate_info tr.tr3>th[height],html[data-sp-dark="1"] #cate_info th[data-sp-friend-links="1"]{padding:10px 14px!important;line-height:1.6!important;font-size:0!important}
html[data-sp-dark="1"] #cate_info tr.tr3>th[height] a,html[data-sp-dark="1"] #cate_info th[data-sp-friend-links="1"] a,html[data-sp-dark="1"] #cate_info th[data-sp-friend-links="1"] a:visited{display:inline-flex!important;align-items:center!important;height:26px!important;padding:0 10px!important;margin:3px 6px 3px 0!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-link-soft)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
html[data-sp-dark="1"] #cate_info tr.tr3>th[height] a:hover,html[data-sp-dark="1"] #cate_info th[data-sp-friend-links="1"] a:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important;text-decoration:none!important}
html[data-sp-dark="1"] #cate_info tr.tr3>td.f_one.tal{padding:10px 14px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.8!important}
html[data-sp-dark="1"] #cate_info tr.tr3>td.f_one.tal img{margin:0 4px 0 14px!important;vertical-align:-3px!important}
html[data-sp-dark="1"] #cate_info tr.tr3>td.f_one.tal img:first-child{margin-left:0!important}

/* 标题、链接与语义色分层 */
html[data-sp-dark="1"] tr.tr3 h2 a,html[data-sp-dark="1"] tr.tr3 h2 a:link,html[data-sp-dark="1"] tr.tr3 h3 a,html[data-sp-dark="1"] tr.tr3 h3 a:link,html[data-sp-dark="1"] a[id^="fn_"],html[data-sp-dark="1"] a[id^="fn_"]:link,html[data-sp-dark="1"] a[id^="fn_"]:visited,html[data-sp-dark="1"] a[id^="a_ajax_"],html[data-sp-dark="1"] a[id^="a_ajax_"]:link,html[data-sp-dark="1"] a.subject,html[data-sp-dark="1"] a.subject:link{color:var(--sp-text-title)!important;font-weight:500}
html[data-sp-dark="1"] tr.tr3 div h3 a,html[data-sp-dark="1"] tr.tr3 div h3 a:link,html[data-sp-dark="1"] tr.tr3 div h3 a:visited{color:var(--sp-link-soft)!important;font-weight:400!important}
html[data-sp-dark="1"] tr.tr3 h2 a:hover,html[data-sp-dark="1"] tr.tr3 h3 a:hover,html[data-sp-dark="1"] a[id^="fn_"]:hover,html[data-sp-dark="1"] a[id^="a_ajax_"]:hover,html[data-sp-dark="1"] a.subject:hover{color:var(--sp-accent)!important}
html[data-sp-dark="1"] a[id^="a_ajax_"]:visited,html[data-sp-dark="1"] a.subject:visited{color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] tr.tr3 li a,html[data-sp-dark="1"] tr.tr3 li a:link,html[data-sp-dark="1"] tr.tr3>td.tal.y-style.e>a,html[data-sp-dark="1"] tr.tr3>td.tal.y-style.e>a:link{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] tr.tr3>td.tal.y-style.e{line-height:1.85!important;color:var(--sp-text-muted)!important}
html[data-sp-dark="1"] tr.tr3 li a:hover,html[data-sp-dark="1"] tr.tr3>td.tal.y-style.e>a:hover{color:var(--sp-accent)!important}
html[data-sp-dark="1"] .h1,html[data-sp-dark="1"] h1#subject_tpc{color:var(--sp-text-title)!important;font-weight:600!important}
html[data-sp-dark="1"] .tpc_content,html[data-sp-dark="1"] .f14{color:var(--sp-text-primary)!important;line-height:1.75!important}
html[data-sp-dark="1"] img[src*="/post/smile/"],html[data-sp-dark="1"] #smiliebox img{border-radius:6px!important;vertical-align:middle!important}
html[data-sp-dark="1"] .tiptop{color:var(--sp-text-secondary)!important;border-bottom:1px solid var(--sp-border-row)!important;padding-bottom:6px!important;margin-bottom:10px!important}
html[data-sp-dark="1"] .tipad{color:var(--sp-text-secondary)!important;border-top:1px solid var(--sp-border-row)!important;padding-top:6px!important;margin-top:12px!important}
html[data-sp-dark="1"] .smalltxt,html[data-sp-dark="1"] .f10,html[data-sp-dark="1"] .f9,html[data-sp-dark="1"] .gray,html[data-sp-dark="1"] .gray2,html[data-sp-dark="1"] .gray3,html[data-sp-dark="1"] .signature{color:var(--sp-text-secondary)!important}
html[data-sp-dark="1"] .sigline{background-image:none!important;border-top:1px dashed var(--sp-border)!important}
html[data-sp-dark="1"] .readbot li{border-right-color:var(--sp-border)!important}
html[data-sp-dark="1"] .dig,html[data-sp-dark="1"] .down{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
html[data-sp-dark="1"] .smalltxt a,html[data-sp-dark="1"] .f10 a,html[data-sp-dark="1"] .gray a,html[data-sp-dark="1"] .gray2 a,html[data-sp-dark="1"] .gray3 a,html[data-sp-dark="1"] .a2,html[data-sp-dark="1"] .a2:link,html[data-sp-dark="1"] #footer a{color:var(--sp-link-soft)!important}
html[data-sp-dark="1"] .black{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .s1,html[data-sp-dark="1"] a.s1,html[data-sp-dark="1"] .s1 a{color:var(--sp-s1)!important}
html[data-sp-dark="1"] .s2,html[data-sp-dark="1"] a.s2,html[data-sp-dark="1"] .s2 a{color:var(--sp-s2)!important}
html[data-sp-dark="1"] .s3,html[data-sp-dark="1"] a.s3,html[data-sp-dark="1"] .s3 a{color:var(--sp-s3)!important}
html[data-sp-dark="1"] .s4,html[data-sp-dark="1"] a.s4,html[data-sp-dark="1"] .s4 a{color:var(--sp-s4)!important}
html[data-sp-dark="1"] .s5,html[data-sp-dark="1"] a.s5,html[data-sp-dark="1"] .s5 a{color:var(--sp-s5)!important}
html[data-sp-dark="1"] .s6,html[data-sp-dark="1"] a.s6,html[data-sp-dark="1"] .s6 a{color:var(--sp-s6)!important}
html[data-sp-dark="1"] .s7,html[data-sp-dark="1"] a.s7,html[data-sp-dark="1"] .s7 a{color:var(--sp-s7)!important}
html[data-sp-dark="1"] .s8,html[data-sp-dark="1"] a.s8,html[data-sp-dark="1"] .s8 a,html[data-sp-dark="1"] .link5{color:var(--sp-s8)!important}

/* 引用、售价/隐藏内容、代码、提示、剧透与弹窗（.quote 头部与 .blockquote 正文无缝融合为一体化卡片，彻底消除按钮压字） */
html[data-sp-dark="1"] .quote{width:100%!important;max-width:780px!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 12px!important;background:var(--sp-bg-header)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px 8px 0 0!important;padding:9px 14px!important;margin:12px 0 0 0!important;font-size:13px!important;font-weight:500!important;line-height:1.5!important}
html[data-sp-dark="1"] .quote>span,html[data-sp-dark="1"] .quote .s3,html[data-sp-dark="1"] .quote .f12{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px 10px!important;font-size:13px!important;line-height:1.5!important;margin:0!important;padding:0!important;position:static!important;float:none!important}
html[data-sp-dark="1"] .quote>span:only-child{width:100%!important}
html[data-sp-dark="1"] .quote button,html[data-sp-dark="1"] .quote input[type="button"],html[data-sp-dark="1"] .quote input[type="submit"],html[data-sp-dark="1"] .quote .btn,html[data-sp-dark="1"] .quote .btn2,html[data-sp-dark="1"] .quote .abtn{position:static!important;float:none!important;margin:0 0 0 auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;height:28px!important;line-height:1!important;padding:0 14px!important;border-radius:6px!important;font-size:12.5px!important;font-weight:600!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;white-space:nowrap!important;box-sizing:border-box!important;cursor:pointer!important}
html[data-sp-dark="1"] .quote button:hover,html[data-sp-dark="1"] .quote input[type="button"]:hover,html[data-sp-dark="1"] .quote input[type="submit"]:hover,html[data-sp-dark="1"] .quote .btn:hover,html[data-sp-dark="1"] .quote .btn2:hover,html[data-sp-dark="1"] .quote .abtn:hover{background:#1d4ed8!important;border-color:#60a5fa!important}
html[data-sp-dark="1"] blockquote,html[data-sp-dark="1"] .blockquote,html[data-sp-dark="1"] .blockquote2,html[data-sp-dark="1"] .blockquote3{width:100%!important;max-width:780px!important;box-sizing:border-box!important;background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px!important;padding:11px 14px!important;margin:10px 0 12px 0!important;font-size:13px!important;line-height:1.65!important}
html[data-sp-dark="1"] .quote+blockquote,html[data-sp-dark="1"] .quote+.blockquote,html[data-sp-dark="1"] .quote+.blockquote2,html[data-sp-dark="1"] .quote+.blockquote3{border-top:0!important;border-top-left-radius:0!important;border-top-right-radius:0!important;margin-top:0!important}
html[data-sp-dark="1"] .quote2{background:transparent!important;background-image:none!important;border:0!important;padding:4px 6px!important;color:var(--sp-text-secondary)!important;font-size:13px!important;line-height:1.6!important}
html[data-sp-dark="1"] .blockquote2 ol li{background:var(--sp-bg-code)!important;border-left-color:var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] pre,html[data-sp-dark="1"] code,html[data-sp-dark="1"] .code{background:var(--sp-bg-code)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
html[data-sp-dark="1"] .tips,html[data-sp-dark="1"] .tip,html[data-sp-dark="1"] .sell,html[data-sp-dark="1"] .f_sell,html[data-sp-dark="1"] .hide,html[data-sp-dark="1"] fieldset{background:var(--sp-bg-tip)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-tip)!important;border-radius:8px!important}
html[data-sp-dark="1"] fieldset#smiliebox{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important}
html[data-sp-dark="1"] #smiliebox #menu_show{background:transparent!important;border:0!important;box-shadow:none!important}
html[data-sp-dark="1"] legend{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border)!important;padding:2px 10px!important;border-radius:4px!important}
html[data-sp-dark="1"] .spoiler,html[data-sp-dark="1"] [data-sp-spoiler="1"]{background:var(--sp-spoiler-bg)!important;color:var(--sp-spoiler-bg)!important;border-radius:4px!important;padding:1px 4px!important}
html[data-sp-dark="1"] .spoiler:hover,html[data-sp-dark="1"] [data-sp-spoiler="1"]:hover{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .blockBTN>div,html[data-sp-dark="1"] #peacemakerconfig>div,html[data-sp-dark="1"] .blackListPlan,html[data-sp-dark="1"] .dropdown-content,html[data-sp-dark="1"] .menu,html[data-sp-dark="1"] .pw_menu,html[data-sp-dark="1"] .popout,html[data-sp-dark="1"] #pw_menu,html[data-sp-dark="1"] #menu_show{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important}
html[data-sp-dark="1"] #peacemakerconfig>div>div,html[data-sp-dark="1"] .blackListItem{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
html[data-sp-dark="1"] .dropdown-content a{color:var(--sp-text-primary)!important}
html[data-sp-dark="1"] .dropdown-content a:hover,html[data-sp-dark="1"] .menu li:hover,html[data-sp-dark="1"] .menu a:hover{background:var(--sp-bg-hover)!important}
`;
}
