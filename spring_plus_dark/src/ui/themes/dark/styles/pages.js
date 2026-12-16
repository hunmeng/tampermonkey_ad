function buildPagesCss() {
    const D = 'html[data-sp-dark="1"]';
    const SF = D + '[data-sp-path="search"] form[data-sp-search-form="1"]';
    const EB = D + ' #editor-button';
    const wyMono = '#wy_bold,#wy_italic,#wy_underline,#wy_strikethrough,#wy_inserthorizontalrule,#wy_br,#wy_justifyleft,#wy_justifycenter,#wy_justifyright,#wy_justifyfull,#wy_forecolor,#wy_hilitecolor,#wy_insertorderedlist,#wy_insertunorderedlist,#wy_outdent,#wy_indent,#wy_subscript,#wy_superscript,#wy_undo,#wy_redo,#wy_copy,#wy_cut,#wy_paste,#wy_removeformat,#wy_inserttable';
    return `
/* 板块公告 .gonggao（统一现代卡片标题栏，去旧式突兀标签边框，整行可点击收起/展开） */
${D} .gonggao{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important;margin:8px 0!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important}
${D} ul.gongul{display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:nowrap!important;gap:8px!important;min-height:36px!important;height:auto!important;margin:0!important;padding:6px 14px!important;list-style:none!important;background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;background-image:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;border:0!important;border-bottom:1px solid var(--sp-border)!important;box-sizing:border-box!important;cursor:pointer!important}
${D} ul.gongul:hover{background:var(--sp-bg-hover)!important;background-image:none!important}
${D} ul.gongul li:empty{display:none!important}
${D} ul.gongul li,${D} ul.gongul li.normal,${D} ul.gongul li.active{position:static!important;top:auto!important;bottom:auto!important;float:none!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;margin:0!important;padding:0!important;border:0!important;box-shadow:none!important;background:transparent!important;background-image:none!important;line-height:1!important;display:inline-flex!important;align-items:center!important;flex-shrink:0!important;white-space:nowrap!important;word-break:keep-all!important}
${D} ul.gongul li a.lin,${D} ul.gongul li a.lin:link,${D} ul.gongul li a.lin:visited{position:static!important;top:auto!important;bottom:auto!important;display:inline-flex!important;align-items:center!important;gap:8px!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;padding:0!important;margin:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;outline:none!important;background:transparent!important;background-image:none!important;color:var(--sp-text-secondary)!important;font-size:12.5px!important;font-weight:500!important;line-height:1.2!important;white-space:nowrap!important;word-break:keep-all!important;flex-shrink:0!important;text-decoration:none!important}
${D} ul.gongul li a.lin:hover{text-decoration:none!important;color:var(--sp-text-title)!important}
${D} ul.gongul li.active a.lin,${D} ul.gongul li.active a.lin:link,${D} ul.gongul li.active a.lin:visited{padding:0!important;color:var(--sp-text-heading)!important;font-weight:600!important}
${D} ul.gongul li.active a.lin::before{content:""!important;width:6px!important;height:6px!important;border-radius:50%!important;background:var(--sp-accent)!important;flex-shrink:0!important}
${D}[data-sp-ann-collapsed="1"] ul.gongul li.active a.lin::after{content:"已收起"!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;height:18px!important;padding:0 8px!important;border:0!important;border-radius:999px!important;background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-size:11px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;word-break:keep-all!important;flex-shrink:0!important;box-sizing:border-box!important}
${D} .gonggao #tab_1,${D} .gonggao #tab_2{padding:12px 16px!important}

/* 用户中心 u.php 首帧直出暗色卡片与分栏适配（0ms 防白闪） */
${D} #u-wrap{background:var(--sp-bg-surface)!important;background-image:none!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;padding:12px 0!important;color:var(--sp-text-primary)!important;box-sizing:border-box!important}
${D} #u-wrap2{background:transparent!important;background-image:none!important;padding:0 12px!important;box-sizing:border-box!important}
${D} #u-sidebar{width:196px!important;box-sizing:border-box!important}
${D} #u-content{width:calc(100% - 212px)!important;box-sizing:border-box!important}
${D} #u-contentmain{width:calc(100% - 200px)!important;box-sizing:border-box!important}
${D} #u-contentside{width:180px!important;border-left:1px solid var(--sp-border)!important;padding-left:14px!important;box-sizing:border-box!important}
${D} #u-portrait{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-radius:8px!important}
${D} #u-top-nav li a,${D} #u-top-nav li a:link,${D} #u-top-nav li a:visited{background:var(--sp-bg-elevated)!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border)!important;border-radius:6px 6px 0 0!important}
${D} #u-top-nav li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important;text-decoration:none!important}
${D} #u-top-nav li.current a,${D} #u-top-nav li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;border-color:var(--sp-accent)!important;font-weight:600!important}
${D} .u-h5{background:transparent!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;color:var(--sp-text-heading)!important;padding-bottom:4px!important}
${D} .u-h5 span,${D} .u-h5 .r{background:transparent!important;color:var(--sp-text-heading)!important}
${D} .feed-list,${D} .article-list{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-secondary)!important}
${D} .link1,${D} a.link1{color:var(--sp-text-primary)!important}
${D} .u-table td,${D} .u-table th{border-bottom:1px solid var(--sp-border-row)!important;color:var(--sp-text-secondary)!important}
${D} .u-table2{border:1px solid var(--sp-border)!important;border-radius:6px!important}
${D} .u-table2 td:hover,${D} .u-table2 td.current{background:var(--sp-bg-hover)!important}

/* 设置中心 profile.php 与短消息 message.php 首帧直出暗色卡片（0ms 防白屏） */
${D} #set-wrap{background:transparent!important;color:var(--sp-text-primary)!important}
${D} #set-side-wrap,${D} #set-content,${D} #set-content-wrap{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important;border-radius:10px!important}
${D} #set-content{border:1px solid var(--sp-border)!important;overflow:hidden!important}
${D} #set-content-wrap{border:0!important;padding:14px 16px!important}
${D} #set-side-wrap{border:1px solid var(--sp-border)!important;overflow:hidden!important}
${D} .set-h2{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;height:32px!important;line-height:32px!important;padding:0 12px!important;font-weight:600!important}
${D} .color8{color:var(--sp-text-heading)!important}
${D} #set-menu{padding:8px!important;margin:0!important}
${D} #set-menu li{padding:0!important;margin:2px 0!important}
${D} #set-menu li a,${D} #set-menu li a:link,${D} #set-menu li a:visited{display:block!important;padding:6px 10px!important;border-radius:6px!important;color:var(--sp-text-secondary)!important;text-decoration:none!important}
${D} #set-menu li a:hover{background:var(--sp-bg-hover)!important;color:var(--sp-text-title)!important}
${D} #set-menu li.current a,${D} #set-menu li.current a:link{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;font-weight:600!important}
${D} .set-tab-table{background:var(--sp-bg-header-end)!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;border-radius:8px 8px 0 0!important}
${D} .set-tab-table td{background:transparent!important;border-color:var(--sp-border)!important;color:var(--sp-text-secondary)!important;padding:6px 14px!important}
${D} .set-tab-table td.current{background:var(--sp-accent-soft)!important;border-color:var(--sp-border)!important}
${D} .set-tab-table td.current a{color:var(--sp-accent)!important;font-weight:600!important}
${D} .set-tab-box{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;border-top:0!important;border-radius:0 0 8px 8px!important;padding:10px 14px!important}
${D} .set-table2 td{border-bottom:1px dashed var(--sp-border)!important;color:var(--sp-text-primary)!important}
${D} .face{background:var(--sp-bg-alt)!important;border-radius:6px!important;padding:4px!important}
${D} .face img{border-color:var(--sp-border)!important;border-radius:4px!important}
${D} .li{border-bottom-color:var(--sp-border)!important}

/* 搜索页 search.php 表单卡片居中精修、双栏左对齐排版与搜索结果优化 */
${D}[data-sp-path="search"] .t[data-sp-search-card="1"],${SF}>.t{width:100%!important;max-width:920px!important;margin:12px auto!important;box-sizing:border-box!important}
${SF}>.t>table{width:100%!important;table-layout:fixed!important}
${SF} tr.tr2{display:none!important}
${SF} tr.tr3:hover,${SF} tr.tr3:hover>td,${SF} tr.tr3:hover>th{background:var(--sp-bg-surface)!important}
${SF} tr.tr3.s5>td{padding:12px 20px 4px!important;border-bottom:0!important;color:var(--sp-accent)!important;font-size:12.5px!important;font-weight:600!important;line-height:1.4!important;text-align:left!important}
${SF} tr.tr3:not(.s5)>td,${SF} tr.tr3:not(.s5)>th,${SF} tr.tr1>td,${SF} tr.tr1>th{padding:14px 20px!important;line-height:1.75!important;vertical-align:top!important;text-align:left!important;font-weight:400!important;color:var(--sp-text-primary)!important;box-sizing:border-box!important}
${SF} tr.tr3.s5+tr.tr3>td,${SF} tr.tr3.s5+tr.tr3>th{padding-top:6px!important}
${SF} tr.tr3:not(.s5)>th:not([colspan]),${SF} tr.tr3:not(.s5)>td:not([colspan]){width:50%!important}
${SF} tr.tr3>th:not([colspan]) input[type="text"],${SF} tr.tr3>th:not([colspan]) input.input{display:block!important;width:100%!important;max-width:410px!important;height:34px!important;margin:6px 0 8px!important;padding:0 12px!important;font-size:13px!important;box-sizing:border-box!important}
${SF} tr.tr3>th:not([colspan]) select:not([multiple]):not([size]){display:block!important;width:100%!important;max-width:340px!important;height:34px!important;margin:6px 0 2px!important;padding:0 10px!important;font-size:12.5px!important;box-sizing:border-box!important}
${SF} input[type="text"],${SF} input.input{min-width:220px!important;height:34px!important;padding:0 12px!important;font-size:13px!important;box-sizing:border-box!important}
${SF} input[type="text"]:focus,${SF} input.input:focus{box-shadow:0 0 0 2px var(--sp-accent-soft)!important}
${SF} select:not([multiple]):not([size]){height:32px!important;min-width:150px!important;padding:0 10px!important;margin-right:10px!important;font-size:12.5px!important;vertical-align:middle!important}
${SF} select[multiple],${SF} select[size]:not([size="1"]){height:auto!important;min-height:210px!important;max-height:300px!important;width:min(100%,440px)!important;padding:6px!important;font-size:12.5px!important;line-height:1.7!important;border-radius:8px!important}
${SF} select[multiple] option,${SF} select[size] option{padding:4px 8px!important;border-radius:4px!important}
${SF} input[type="radio"],${SF} input[type="checkbox"]{margin:0 5px 0 16px!important;vertical-align:-2px!important}
${SF} input[type="radio"]:first-child,${SF} input[type="checkbox"]:first-child,${SF} input[type="text"]+input[type="radio"],${SF} br+input[type="radio"],${SF} br+input[type="checkbox"]{margin-left:0!important}
${SF} input:disabled{opacity:.45!important;cursor:not-allowed!important}
${SF}>div[style*="text-align"]{display:flex!important;align-items:center!important;justify-content:center!important;gap:14px!important;max-width:920px!important;margin:16px auto 28px!important}
${SF} input[type="submit"],${SF} input[type="reset"],${SF} button[type="submit"],${SF} .btn{height:36px!important;min-width:132px!important;padding:0 26px!important;margin:0!important;font-size:13px!important;font-weight:600!important;line-height:34px!important;border-radius:7px!important;box-sizing:border-box!important}
${SF} input[type="reset"]{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important}
${SF} input[type="reset"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
${D}[data-sp-path="search"] tr.tr3>td.y-style,${D}[data-sp-path="search"] tr.tr3>td.f10{white-space:nowrap!important;font-variant-numeric:tabular-nums}

/* 卡片化模块容器与 u.php/子页首帧暗色兜底 */
${D} :where(#u-body,.u-main,.u-side,.u-box,.bgA,.bgB,.boxA,.boxB,.contentA,.contentB,.sideB,.tabA){background-color:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
${D} .t,${D} .t2,${D} .t4,${D} .t5,${D} .t_b{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;color:var(--sp-text-primary)!important;overflow:visible!important;box-sizing:border-box!important}
${D} .t3{background:transparent!important;border:0!important;margin:8px auto!important;overflow:visible!important}
${D} .t3 table{border-collapse:collapse!important;background:transparent!important}
${D} .t3 td{vertical-align:middle!important;border:0!important}
${D} .t>table,${D} .t2>table,${D} .t4>table,${D} .t5>table{border-collapse:collapse!important;border-spacing:0!important;background:transparent!important;border:0!important}
${D} .t>table>tbody>tr:first-child>th.h,${D} .t>table>tbody>tr:first-child>td.h,${D} .t>h2.h{border-top-left-radius:9px!important;border-top-right-radius:9px!important}
${D} .t>table>tbody:last-child>tr:last-child>td:first-child,${D} .t>table>tbody:last-child>tr:last-child>th:first-child,${D} .t5>table>tbody:last-child>tr:last-child>td:first-child,${D} .t5>table>tbody:last-child>tr:last-child>th:first-child{border-bottom-left-radius:9px!important}
${D} .t>table>tbody:last-child>tr:last-child>td:last-child,${D} .t>table>tbody:last-child>tr:last-child>th:last-child,${D} .t5>table>tbody:last-child>tr:last-child>td:last-child,${D} .t5>table>tbody:last-child>tr:last-child>th:last-child{border-bottom-right-radius:9px!important}

/* 分区标题栏 .h / .h2 */
${D} .h,${D} .h2,${D} .h3,${D} .head{background:linear-gradient(180deg,var(--sp-bg-header) 0%,var(--sp-bg-header-end) 100%)!important;color:var(--sp-text-heading)!important;border-bottom:1px solid var(--sp-border)!important;font-weight:600!important;padding:8px 14px!important}
${D} .h a,${D} .h a:link,${D} .h a:visited,${D} .h2 a,${D} .h span,${D} .h span a,${D} .cfont,${D} a.cfont,${D} td.h2,${D} td.h2 b,${D} td.h2 a{color:var(--sp-text-heading)!important}
${D} div.h2{display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;height:36px!important;min-height:36px!important;padding:0 14px!important;margin:0!important;line-height:1!important;border:1px solid var(--sp-border)!important;border-radius:10px 10px 0 0!important;box-sizing:border-box!important}
${D} div.h2+.t5{border-top:0!important;border-top-left-radius:0!important;border-top-right-radius:0!important}
${D} div.h2>.fl{float:none!important;display:inline-flex!important;align-items:center!important;gap:8px!important;font-size:12.5px!important;font-weight:600!important;line-height:1!important}
${D} div.h2>.fr{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin-left:auto!important;font-size:0!important;line-height:1!important}
${D} div.h2>.fr a{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} div.h2>.fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} .h a:hover,${D} a.cfont:hover{color:var(--sp-accent)!important}

/* 分类筛选栏（thread.php） */
${D} .threadlist li a,${D} .threadlist li a:link,${D} .threadlist li a:visited{color:var(--sp-text-secondary)!important;background:transparent!important;border-color:transparent!important;border-radius:5px 5px 0 0!important}
${D} .threadlist li a:hover{color:var(--sp-text-title)!important;background:var(--sp-bg-hover)!important}
${D} .threadlist li.current a,${D} .threadlist li.current a:link{background:var(--sp-bg-surface)!important;color:var(--sp-accent)!important;border:1px solid var(--sp-border)!important;border-bottom:0!important;font-weight:600!important}
${D} .threadlist2 a{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:5px!important}

/* 表格子标题 .tr2 */
${D} .tr2,${D} .tr2 td,${D} .tr2 th,${D} .tr4,${D} .tr4 td{background:var(--sp-bg-subheader)!important;color:var(--sp-text-muted)!important;border-bottom:1px solid var(--sp-border)!important;border-left:0!important;border-right:0!important;font-size:12px!important;padding:6px 12px!important}
${D} .tr2 .b{color:var(--sp-text-heading)!important;font-weight:600!important}

/* 论坛行、单元格与悬停 */
${D} .f_one,${D} .t_one,${D} .r_one,${D} .tr1,${D} .tr1 td,${D} .tr1 th,${D} .tr3,${D} .tr3 td,${D} .tr3 th{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important}
${D} .tr3>td,${D} .tr3>th,${D} .tr5>td{border:0!important;border-bottom:1px solid var(--sp-border-row)!important;padding:7px 11px!important;vertical-align:middle!important}
${D} tbody>tr.tr3:last-child>td,${D} tbody>tr.tr3:last-child>th{border-bottom:0!important}
${D} .f_two,${D} .t_two,${D} .r_two,${D} .user-info,${D} .user-infoWrap,${D} .user-infoWraptwo{background:var(--sp-bg-alt)!important;color:var(--sp-text-primary)!important;border-color:var(--sp-border)!important}
${D} .user-info .co{background-image:none!important}
${D} .t5 .r_two{border-right:1px solid var(--sp-border)!important}
${D} .z .tr3:hover,${D} tr.tr3:hover,${D} .z .tr3:hover>td,${D} .z .tr3:hover>th,${D} tr.tr3:hover>td,${D} tr.tr3:hover>th{background:var(--sp-bg-hover)!important}

/* 板块帖子列表行高、列宽与超长特殊字符轻量裁剪（零 GPU clip-path） */
${D} table#ajaxtable tr.tr3>td,${D} table#ajaxtable tr.tr3>th{padding:6px 10px!important;vertical-align:middle!important}
${D} table#ajaxtable tr.tr3>td:first-child{width:34px!important;padding:6px 4px 6px 10px!important;text-align:center!important}
${D} table#ajaxtable td[id^="td_"]{line-height:1.5!important;overflow:clip!important}
${D} table#ajaxtable td[id^="td_"] h3{display:inline!important;margin:0!important;padding:0!important;font-size:13.5px!important;line-height:1.5!important}
${D} table#ajaxtable td[id^="td_"] img{margin-left:5px!important;vertical-align:-2px!important}
${D} table#ajaxtable td.tal.y-style{width:118px!important;line-height:1.38!important;white-space:nowrap!important}
${D} table#ajaxtable td.y-style.f10{width:84px!important;text-align:center!important;white-space:nowrap!important;font-variant-numeric:tabular-nums}
${D} table#ajaxtable td.y-style:last-child{width:142px!important;line-height:1.38!important;white-space:nowrap!important}
${D} table#ajaxtable tr.tr3 a.s8,${D} table#ajaxtable tr.tr3 a.s8:link,${D} table#ajaxtable tr.tr3 a.s8:visited{display:inline-block!important;padding:0 6px!important;margin-right:4px!important;border-radius:4px!important;background:rgba(147,168,200,.12)!important;color:var(--sp-link-soft)!important;font-size:11px!important;line-height:1.65!important;vertical-align:middle!important}
${D} table#ajaxtable tr.tr3 a.s8:hover{background:var(--sp-accent-soft)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} table#ajaxtable tr.tr2>td.tac{font-weight:600!important;letter-spacing:.08em!important;color:var(--sp-text-secondary)!important;padding:7px 12px!important}

/* 图墙模式（thread_new.php：#wall / #thread_img / ul.stream 宽屏自适应暗黑卡片网格） */
${D} #wall,${D} #thread_img,${D} #thread_img .dcsns-content{width:100%!important;max-width:none!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
${D} #wall{margin:10px 0 14px!important}
${D} #wall ul.stream{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(215px,1fr))!important;gap:12px!important;width:100%!important;height:auto!important;margin:0 0 12px!important;padding:0!important;list-style:none!important;box-sizing:border-box!important}
${D} #wall ul.stream>li{float:none!important;position:relative!important;width:auto!important;height:auto!important;margin:0!important;padding:0!important;background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;overflow:hidden!important;box-shadow:0 2px 8px rgba(0,0,0,.22)!important;transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease!important;box-sizing:border-box!important}
${D} #wall ul.stream>li:hover{border-color:var(--sp-accent)!important;box-shadow:0 8px 22px rgba(0,0,0,.38)!important;transform:translateY(-2px)!important}
${D} #wall ul.stream>li>.inner{display:flex!important;flex-direction:column!important;height:100%!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
${D} #wall ul.stream>li .clear{display:none!important}
${D} #wall ul.stream>li .section-text{order:1!important;display:flex!important;flex-wrap:wrap!important;align-items:center!important;justify-content:space-between!important;gap:4px 8px!important;margin:0!important;padding:0!important;background:transparent!important}
${D} #wall ul.stream>li .section-text>div{order:-1!important;flex:0 0 100%!important;width:100%!important;height:230px!important;margin:0!important;padding:0!important;background:var(--sp-bg-input)!important;border-bottom:1px solid var(--sp-border-row)!important;overflow:hidden!important;display:flex!important;align-items:center!important;justify-content:center!important}
${D} #wall ul.stream>li .section-text>div>a{display:flex!important;align-items:center!important;justify-content:center!important;width:100%!important;height:100%!important;margin:0!important;padding:0!important;overflow:hidden!important}
${D} #wall ul.stream>li .section-text>div img{display:block!important;width:100%!important;height:100%!important;max-width:100%!important;max-height:100%!important;margin:0!important;padding:0!important;border:0!important;object-fit:contain!important;background:transparent!important}
${D} #wall ul.stream>li .section-text>div img[src*="noimageavailble_icon"],${D} img[src*="noimageavailble_icon"]{content:url("${ICON_SVGS.wall_no_cover}")!important;width:140px!important;height:140px!important;object-fit:contain!important;opacity:.92!important;filter:none!important;background:transparent!important}
${D} #wall ul.stream>li .section-text>div img[data-sp-img-fallback="wall-cover"]{width:140px!important;height:140px!important;object-fit:contain!important;opacity:.92!important;filter:none!important}
${D} #wall ul.stream>li .section-text>span{float:none!important;display:inline-flex!important;align-items:center!important;margin:6px 0 0!important;padding:0 10px!important;font-size:11.5px!important;line-height:1.4!important;color:var(--sp-text-muted)!important;font-variant-numeric:tabular-nums;filter:none!important}
${D} #wall ul.stream>li .section-text>span:first-child{padding-right:0!important}
${D} #wall ul.stream>li .section-text>span:first-child a{display:inline-flex!important;align-items:center!important;height:20px!important;padding:0 7px 0 4px!important;border-radius:4px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:11px!important;line-height:1!important;text-decoration:none!important;cursor:pointer!important}
${D} #wall ul.stream>li .section-text>span:first-child a:hover{border-color:var(--sp-accent)!important;color:var(--sp-accent)!important}
${D} #wall ul.stream>li .section-title{order:2!important;flex:1 1 auto!important;position:relative!important;display:flex!important;align-items:flex-start!important;gap:6px!important;margin:0!important;padding:8px 10px 10px!important;font-size:13px!important;line-height:1.48!important;background:transparent!important;border:0!important;word-break:break-word!important}
${D} #wall ul.stream>li .section-title>a,${D} #wall ul.stream>li .section-title>a:link{flex:1 1 auto!important;min-width:0!important;display:-webkit-box!important;-webkit-line-clamp:3!important;-webkit-box-orient:vertical!important;overflow:hidden!important;color:var(--sp-text-title)!important;font-weight:500!important;text-decoration:none!important}
${D} #wall ul.stream>li .section-title>a:visited{color:var(--sp-text-secondary)!important}
${D} #wall ul.stream>li .section-title>a:hover{color:var(--sp-accent)!important;text-decoration:underline!important}
${D} #wall ul.stream>li .section-intro{order:3!important;position:relative!important;margin-top:auto!important;display:block!important;width:100%!important;padding:6px 10px!important;background:var(--sp-bg-alt)!important;background-color:var(--sp-bg-alt)!important;border-top:1px solid var(--sp-border-row)!important;filter:none!important;box-sizing:border-box!important}
${D} #wall ul.stream>li .section-intro table{width:100%!important;border-collapse:collapse!important;background:transparent!important;border:0!important;margin:0!important}
${D} #wall ul.stream>li .section-intro td{padding:0!important;border:0!important;background:transparent!important;color:var(--sp-text-muted)!important;font-size:11.5px!important;line-height:1.4!important;vertical-align:middle!important;white-space:nowrap!important}
${D} #wall ul.stream>li .section-intro td:first-child{overflow:hidden!important;text-overflow:ellipsis!important;max-width:130px!important}
${D} #wall ul.stream>li .section-intro td:last-child{text-align:right!important;font-variant-numeric:tabular-nums}
${D} #wall ul.stream>li .section-intro a.bl{color:var(--sp-link-soft)!important;text-decoration:none!important}
${D} #wall ul.stream>li .section-intro a.bl:hover{color:var(--sp-accent)!important;text-decoration:underline!important}

/* 首页空版主列折叠与统计数字防折行 */
${D} #content td[style*="140px"]{width:1%!important;min-width:0!important;max-width:110px!important;padding-left:8px!important;padding-right:8px!important;white-space:nowrap!important;color:var(--sp-text-secondary)!important}
${D} table[data-sp-empty-mod="1"] tr.tr2>td:last-child,${D} table[data-sp-empty-mod="1"] tr.tr2>th:last-child,${D} table[data-sp-empty-mod="1"] tr.tr3>td:last-child{display:none!important}
${D} .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>th:nth-last-child(2),${D} .t>table[data-sp-empty-mod="1"]>tbody:last-child>tr:last-child>td:nth-last-child(2){border-bottom-right-radius:9px!important}
${D} #content tr.tr3>td.f10.e{width:1%!important;white-space:nowrap!important;text-align:center!important;padding:7px 14px!important;font-variant-numeric:tabular-nums}
${D} #content tr.tr3>td.icon{width:48px!important;padding:7px 8px 7px 12px!important;text-align:center!important}
${D} #content tr.tr3>th:nth-last-child(2){min-width:220px}
${D} .t5.t_one{padding:10px 16px!important;margin:12px auto!important}

/* 首页底部「论坛相关 / 友情链接 / 在线用户」现代化卡片与胶囊标签 */
${D} #cate_info tr.tr2>td{padding:7px 14px!important;font-weight:600!important;color:var(--sp-text-secondary)!important}
${D} #cate_info tr.tr3:hover,${D} #cate_info tr.tr3:hover>th,${D} #cate_info tr.tr3:hover>td{background:var(--sp-bg-surface)!important}
${D} #cate_info tr.tr3>th.f_one{padding:10px 14px!important;font-weight:400!important;text-align:left!important}
${D} #cate_info .fl{float:left!important;margin-right:12px!important;padding:2px 4px!important;line-height:0!important;border-radius:6px!important;border:1px solid var(--sp-border)!important;background:var(--sp-bg-alt)!important;overflow:hidden!important}
${D} #cate_info .fl a{display:block!important;line-height:0!important}
${D} #cate_info .fl img,${D} #cate_info img[width="88"]{filter:invert(1) hue-rotate(180deg) brightness(.94) contrast(1.06)!important;mix-blend-mode:lighten!important;border:0!important;border-radius:0!important;display:block!important}
${D} #cate_info .fl+div{display:flex!important;flex-direction:column!important;justify-content:center!important;min-height:37px!important;gap:3px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.3!important}
${D} #cate_info .fl+div br{display:none!important}
${D} #cate_info .fl+div a{color:var(--sp-text-title)!important;font-weight:600!important;font-size:13px!important;line-height:1.25!important;align-self:flex-start!important}
${D} #cate_info tr.tr3>th[height],${D} #cate_info th[data-sp-friend-links="1"]{padding:10px 14px!important;line-height:1.6!important;font-size:0!important}
${D} #cate_info tr.tr3>th[height] a,${D} #cate_info th[data-sp-friend-links="1"] a,${D} #cate_info th[data-sp-friend-links="1"] a:visited{display:inline-flex!important;align-items:center!important;height:26px!important;padding:0 10px!important;margin:3px 6px 3px 0!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-link-soft)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
${D} #cate_info tr.tr3>th[height] a:hover,${D} #cate_info th[data-sp-friend-links="1"] a:hover{background:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.35)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} #cate_info tr.tr3>td.f_one.tal{padding:10px 14px!important;font-size:12px!important;color:var(--sp-text-secondary)!important;line-height:1.8!important}
${D} #cate_info tr.tr3>td.f_one.tal img{margin:0 4px 0 14px!important;vertical-align:-3px!important}
${D} #cate_info tr.tr3>td.f_one.tal img:first-child{margin-left:0!important}

/* 标题、链接与语义色分层 */
${D} tr.tr3 h2 a,${D} tr.tr3 h2 a:link,${D} tr.tr3 h3 a,${D} tr.tr3 h3 a:link,${D} a[id^="fn_"],${D} a[id^="fn_"]:link,${D} a[id^="fn_"]:visited,${D} a[id^="a_ajax_"],${D} a[id^="a_ajax_"]:link,${D} a.subject,${D} a.subject:link{color:var(--sp-text-title)!important;font-weight:500}
${D} tr.tr3 div h3 a,${D} tr.tr3 div h3 a:link,${D} tr.tr3 div h3 a:visited{color:var(--sp-link-soft)!important;font-weight:400!important}
${D} tr.tr3 h2 a:hover,${D} tr.tr3 h3 a:hover,${D} a[id^="fn_"]:hover,${D} a[id^="a_ajax_"]:hover,${D} a.subject:hover{color:var(--sp-accent)!important}
${D} a[id^="a_ajax_"]:visited,${D} a.subject:visited{color:var(--sp-text-secondary)!important}
${D} tr.tr3 li a,${D} tr.tr3 li a:link,${D} tr.tr3>td.tal.y-style.e>a,${D} tr.tr3>td.tal.y-style.e>a:link{color:var(--sp-text-primary)!important}
${D} tr.tr3>td.tal.y-style.e{line-height:1.85!important;color:var(--sp-text-muted)!important}
${D}[data-sp-path="index"] #main>.bdbA~.t tr.tr3>td.tal.y-style.e{height:126px!important;vertical-align:top!important;box-sizing:border-box!important}
html[data-sp-dark="0"][data-sp-path="index"] #main>.bdbA~.t tr.tr3>td.tal.y-style.e{height:86px!important;vertical-align:top!important;box-sizing:border-box!important}
${D} tr.tr3 li a:hover,${D} tr.tr3>td.tal.y-style.e>a:hover{color:var(--sp-accent)!important}
${D} .h1,${D} h1#subject_tpc{color:var(--sp-text-title)!important;font-weight:600!important}
${D} .tpc_content,${D} .f14{color:var(--sp-text-primary)!important;line-height:1.75!important}
${D} img[src*="/post/smile/"],${D} #smiliebox img{border-radius:6px!important;vertical-align:middle!important}
${D} .tiptop{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;gap:8px!important;height:36px!important;min-height:36px!important;line-height:1!important;padding:0 2px!important;margin:0 16px 12px!important;color:var(--sp-text-secondary)!important;border-bottom:1px solid var(--sp-border-row)!important;overflow:visible!important;box-sizing:border-box!important}
${D} .tiptop>.fl,${D} .tiptop>span{float:none!important;display:inline-flex!important;align-items:center!important;gap:4px!important;margin:0!important;padding:0!important;line-height:1!important;white-space:nowrap!important}
${D} .tiptop .fr{order:99!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;margin:0 0 0 auto!important;padding:0!important;line-height:1!important;overflow:visible!important;flex-shrink:0!important}
${D} .tiptop a{margin:0!important;line-height:1!important}
${D} .tiptop .dropdown{display:inline-flex!important;align-items:center!important;position:relative!important}
${D} .tipad{display:flex!important;align-items:center!important;justify-content:space-between!important;min-height:38px!important;margin:16px 16px 0!important;padding:8px 2px 10px!important;color:var(--sp-text-secondary)!important;border-top:1px solid var(--sp-border-row)!important;box-sizing:border-box!important}
${D} .tipad .content-dropB{display:none!important}
${D} .tipad .readbot{order:1!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:8px!important;margin:0!important;padding:0!important;list-style:none!important}
${D} .tipad .fr{order:2!important;float:none!important;display:inline-flex!important;align-items:center!important;margin:0 0 0 auto!important;padding:0!important}
${D} .smalltxt,${D} .f10,${D} .f9,${D} .gray,${D} .gray2,${D} .gray3,${D} .signature{color:var(--sp-text-secondary)!important}
${D} .sigline{background-image:none!important;border-top:1px dashed var(--sp-border)!important}
${D} .readbot li{float:none!important;display:inline-flex!important;align-items:center!important;width:auto!important;height:auto!important;padding:0!important;margin:0!important;border:0!important}
${D} .readbot li a,${D} .tipad .fr a{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:24px!important;padding:0 10px!important;margin:0!important;border-radius:6px!important;background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;white-space:nowrap!important;box-sizing:border-box!important}
${D} .readbot li a:hover,${D} .tipad .fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} .dig,${D} .down{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important}
${D} .smalltxt a,${D} .f10 a,${D} .gray a,${D} .gray2 a,${D} .gray3 a,${D} .a2,${D} .a2:link,${D} #footer a{color:var(--sp-link-soft)!important}
${D} .black{color:var(--sp-text-primary)!important}
${[1, 2, 3, 4, 5, 6, 7].map((n) => `${D} .s${n},${D} a.s${n},${D} .s${n} a{color:var(--sp-s${n})!important}`).join('\n')}
${D} .s8,${D} a.s8,${D} .s8 a,${D} .link5{color:var(--sp-s8)!important}

/* 引用、售价/隐藏内容、代码、提示、剧透与弹窗（.quote 头部与 .blockquote 正文无缝融合为一体化卡片，彻底消除按钮压字） */
${D} .quote{width:100%!important;max-width:780px!important;box-sizing:border-box!important;display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 12px!important;background:var(--sp-bg-header)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px 8px 0 0!important;padding:9px 14px!important;margin:12px 0 0 0!important;font-size:13px!important;font-weight:500!important;line-height:1.5!important}
${D} .quote>span,${D} .quote .s3,${D} .quote .f12{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px 10px!important;font-size:13px!important;line-height:1.5!important;margin:0!important;padding:0!important;position:static!important;float:none!important}
${D} .quote>span:only-child{width:100%!important}
${D} .quote button,${D} .quote input[type="button"],${D} .quote input[type="submit"],${D} .quote .btn,${D} .quote .btn2,${D} .quote .abtn{position:static!important;float:none!important;margin:0 0 0 auto!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;height:28px!important;line-height:1!important;padding:0 14px!important;border-radius:6px!important;font-size:12.5px!important;font-weight:600!important;background:#2459c9!important;color:#e2e8f4!important;border:1px solid #356ad8!important;white-space:nowrap!important;box-sizing:border-box!important;cursor:pointer!important}
${D} .quote button:hover,${D} .quote input[type="button"]:hover,${D} .quote input[type="submit"]:hover,${D} .quote .btn:hover,${D} .quote .btn2:hover,${D} .quote .abtn:hover{background:#1d4ed8!important;border-color:#60a5fa!important}
${D} blockquote,${D} .blockquote,${D} .blockquote2,${D} .blockquote3{width:100%!important;max-width:780px!important;box-sizing:border-box!important;background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-left:3px solid var(--sp-accent)!important;border-radius:8px!important;padding:11px 14px!important;margin:10px 0 12px 0!important;font-size:13px!important;line-height:1.65!important}
${D} .quote+blockquote,${D} .quote+.blockquote,${D} .quote+.blockquote2,${D} .quote+.blockquote3{border-top:0!important;border-top-left-radius:0!important;border-top-right-radius:0!important;margin-top:0!important}
${D} .quote2{background:transparent!important;background-image:none!important;border:0!important;padding:4px 6px!important;color:var(--sp-text-secondary)!important;font-size:13px!important;line-height:1.6!important}
${D} .blockquote2 ol li{background:var(--sp-bg-code)!important;border-left-color:var(--sp-border-strong)!important;color:var(--sp-text-primary)!important}
${D} pre,${D} code,${D} .code{background:var(--sp-bg-code)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
${D} .tips,${D} .tip,${D} .sell,${D} .f_sell,${D} .hide,${D} fieldset{background:var(--sp-bg-tip)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-tip)!important;border-radius:8px!important}
${D} fieldset#smiliebox{background:var(--sp-bg-alt)!important;border:1px solid var(--sp-border)!important}
${D} #smiliebox #menu_show{background:transparent!important;border:0!important;box-shadow:none!important}
${D} legend{background:var(--sp-bg-elevated)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border)!important;padding:2px 10px!important;border-radius:4px!important}

/* 发帖页 post.php 编辑器暗黑 UI、标题框修整、顶栏单行合并与放大重排工具栏 */
${D} [data-sp-title-row="1"]{height:auto!important;margin:10px 0 8px 205px!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important}
${D} div.input[data-sp-title-wrap="1"],${D} [data-sp-title-wrap="1"]{float:none!important;background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;padding:0!important;margin:0!important;width:100%!important;max-width:100%!important;height:auto!important;flex:1 1 auto!important;display:flex!important;align-items:center!important;gap:8px!important;box-sizing:border-box!important}
${D} [data-sp-title-wrap="1"]>span:not(.sp-title-wc){float:none!important;padding:0!important;margin:0!important;display:inline-flex!important;align-items:center!important;flex-shrink:0!important}
${D} [data-sp-title-wrap="1"] select{width:auto!important;min-width:108px!important;height:36px!important;padding:0 10px!important;margin:0!important;font-size:13px!important;border-radius:7px!important;box-sizing:border-box!important}
${D} [data-sp-title-wrap="1"] input[name="atc_title"],${D} form[name="FORM"] input[name="atc_title"]{flex:1 1 auto!important;width:100%!important;max-width:100%!important;height:36px!important;padding:0 12px!important;margin:0!important;font-size:14px!important;background:var(--sp-bg-input)!important;color:var(--sp-text-title)!important;border:1px solid var(--sp-border-strong)!important;border-radius:7px!important;box-sizing:border-box!important}
${D} [data-sp-title-wrap="1"] input[name="atc_title"]:focus,${D} form[name="FORM"] input[name="atc_title"]:focus{border-color:var(--sp-accent)!important;box-shadow:0 0 0 2px var(--sp-accent-soft)!important}
${D} #editor-main,${D} .editor-mwidth,${D} #editor-side,${D} #post-option,${D} #attach{background:transparent!important;color:var(--sp-text-primary)!important}
${D} #menu_editor{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important}
${D} #editor-side{margin-top:10px!important}
${D} #editor-content{position:relative!important;display:block!important;width:100%!important;padding:34px 0 0!important;margin:10px 0 0!important;background:transparent!important;border:0!important;box-sizing:border-box!important}
${D} #editor-tab{position:absolute!important;top:4px!important;left:0!important;right:auto!important;bottom:auto!important;float:none!important;display:inline-flex!important;align-items:flex-end!important;gap:6px!important;width:auto!important;height:30px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;z-index:3!important}
${D} #editor-tab span{position:static!important;float:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;width:auto!important;height:30px!important;padding:0 16px!important;margin:0!important;background:var(--sp-bg-alt)!important;background-image:none!important;color:var(--sp-text-secondary)!important;border:1px solid var(--sp-border)!important;border-bottom:0!important;border-radius:7px 7px 0 0!important;font-size:12.5px!important;font-weight:500!important;line-height:1!important;white-space:nowrap!important;box-sizing:border-box!important;cursor:pointer!important}
${D} #editor-tab span:hover{color:var(--sp-text-title)!important;background:var(--sp-bg-hover)!important}
${D} #editor-tab span.buttonPressed{height:31px!important;background:var(--sp-bg-header)!important;color:var(--sp-accent)!important;border-color:var(--sp-border-strong)!important;border-right-width:1px!important;font-weight:600!important;margin-bottom:-1px!important;position:relative!important;z-index:4!important}
${D} #editor-tool{position:absolute!important;top:4px!important;right:0!important;left:auto!important;bottom:auto!important;float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;width:auto!important;height:30px!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;z-index:3!important}
${D} #editor-tool span{float:none!important;display:inline-flex!important;height:auto!important;background:transparent!important;border:0!important;padding:0!important;margin:0!important;overflow:visible!important}
${D} #editor-tool span a{display:inline-flex!important;align-items:center!important;height:26px!important;padding:0 10px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;line-height:1!important;white-space:nowrap!important;text-decoration:none!important;cursor:pointer!important;box-sizing:border-box!important}
${D} #editor-tool span a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${EB}{display:block!important;width:100%!important;float:none!important;clear:both!important;position:relative!important;z-index:1!important;height:auto!important;min-height:44px!important;background:var(--sp-bg-header)!important;background-image:none!important;border:1px solid var(--sp-border-strong)!important;border-bottom:1px solid var(--sp-border)!important;border-radius:0 8px 0 0!important;padding:10px 88px 10px 12px!important;box-sizing:border-box!important}
${EB}>div:first-child{position:absolute!important;right:12px!important;bottom:11px!important;height:28px!important;display:inline-flex!important;align-items:center!important;gap:6px!important;z-index:2!important}
${EB}>div:last-child{display:flex!important;flex-wrap:wrap!important;align-items:center!important;row-gap:0!important;column-gap:3px!important;padding:0!important;margin:0!important;width:100%!important;box-sizing:border-box!important}
${EB} .fl{float:none!important;display:inline-flex!important;align-items:center!important;gap:6px!important;width:auto!important;height:30px!important;padding:0 10px 0 0!important;margin:0 4px 0 0!important;border-right:1px solid var(--sp-border)!important;overflow:visible!important}
${EB} span.select{float:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;width:auto!important;height:28px!important;padding:0 10px!important;margin:0!important;background:var(--sp-bg-elevated)!important;background-image:none!important;border:1px solid var(--sp-border)!important;border-radius:6px!important;color:var(--sp-text-primary)!important;font-size:12.5px!important;line-height:1!important;white-space:nowrap!important;cursor:pointer!important;box-sizing:border-box!important}
${EB} span.select img{display:block!important;margin:0!important;flex-shrink:0!important}
${EB} span.select:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-text-title)!important}
${EB} #wy_fontname>span{float:none!important;display:inline-flex!important;align-items:center!important;background-image:url("${ICON_SVGS.menu_down}")!important;background-position:right center!important;background-repeat:no-repeat!important;padding-right:16px!important;margin-right:0!important;line-height:1!important;color:var(--sp-text-primary)!important}
${EB} span.editor-button,${EB} span.editor-button>div{display:contents!important}
${EB} i.sp-ed-break{flex-basis:100%!important;height:1px!important;background:var(--sp-border-row)!important;margin:7px 0!important;display:block!important}
html[data-sp-dark="0"] #editor-button i.sp-ed-break{display:none!important}
${EB} :where(.editor-button span[id^="wy_"]){float:none!important;display:inline-block!important;width:18px!important;height:18px!important;margin:5px 6px!important;transform:scale(1.32)!important;transform-origin:center center!important;border-radius:4px!important;border:1px solid transparent!important;background-color:transparent!important;box-sizing:content-box!important;cursor:pointer!important}
${EB} :where(.editor-button span[id^="wy_"]:hover,.editor-button span[id^="wy_"].buttonHover){background-color:rgba(255,255,255,.12)!important;border-color:var(--sp-border-strong)!important}
${EB} :where(.editor-button span[id^="wy_"].buttonPressed){background-color:var(--sp-accent-soft)!important;border-color:rgba(88,166,255,.45)!important}
${EB} :where(.editor-button span[id^="wy_"].buttonDisabled){opacity:.36!important;cursor:default!important}
${EB} .editor-button span.separator{float:none!important;display:inline-block!important;align-self:center!important;background:var(--sp-border-strong)!important;background-image:none!important;width:1px!important;height:18px!important;margin:0 6px!important;padding:0!important;border:0!important;opacity:.75!important}
${EB} :is(${wyMono}){filter:invert(.88) hue-rotate(180deg) brightness(1.14)!important}
${EB} :is(${wyMono}):is(:hover,.buttonHover){background-color:rgba(0,0,0,.14)!important;border-color:rgba(0,0,0,.28)!important}
${EB} :is(${wyMono}).buttonPressed{background-color:rgba(0,40,100,.24)!important;border-color:rgba(0,55,130,.45)!important}
${EB} :is(#wy_insertimage,#wy_media,#wy_sale,#wy_quote,#wy_code,#wy_post,#wy_sell,#wy_createlink,#wy_unlink,#wy_setform){filter:brightness(1.14) contrast(1.06)!important}
${EB} img[src*="c_editor/resize_"]{width:16px!important;height:16px!important;padding:5px 6px!important;margin:0!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;border-radius:6px!important;box-sizing:content-box!important}
${EB} img[src*="c_editor/resize_"]:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important}
${D} #editor-content .wysiwyg,${D} .wysiwyg{display:block!important;width:100%!important;padding:0!important;background:var(--sp-bg-input)!important;border:1px solid var(--sp-border-strong)!important;border-top:0!important;border-radius:0 0 8px 8px!important;overflow:hidden!important;box-sizing:border-box!important}
${D} .wysiwyg textarea,${D} textarea#textarea.textareaie6{width:100%!important;background:var(--sp-bg-input)!important;color:var(--sp-text-primary)!important;border:0!important;border-radius:0!important;padding:12px 14px!important;font-size:13.5px!important;line-height:1.7!important;box-sizing:border-box!important}
${D} #htmlarea,${D} .wysiwyg .htmlarea,${D} #htmlarea iframe,${D} .wysiwyg iframe{width:100%!important;margin:0!important;padding:0!important;border:0!important;background:var(--sp-bg-input)!important;box-sizing:border-box!important}
${D} #htmlarea iframe,${D} .wysiwyg iframe{color-scheme:dark!important;vertical-align:top!important}
${D} #post-option span{display:inline-flex!important;align-items:center!important;gap:5px!important;min-height:26px!important;line-height:1.2!important;vertical-align:middle!important}
${D} tr.tr3 .editor-mwidth>div>div:not(#attsize){display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:6px!important;margin:5px 0!important}
${D} .editor-mwidth select,${D} #attach select{width:auto!important;min-width:108px!important;height:30px!important;padding:0 10px!important;font-size:12.5px!important;border-radius:6px!important;box-sizing:border-box!important}
${D} .editor-mwidth input[name="atc_rvrc"],${D} .editor-mwidth input[name="atc_money"]{width:78px!important;height:30px!important;padding:0 8px!important;box-sizing:border-box!important}
${D} #attach td{padding:8px 10px 8px 0!important;vertical-align:middle!important}
${D} #attach input[type="text"]{height:30px!important;padding:0 8px!important;box-sizing:border-box!important}
${D} #attach input[type="file"]{height:30px!important;padding:2px 8px 2px 3px!important;box-sizing:border-box!important}
${D} .editor-mwidth a.abtn3,${D} a[onclick*="flashAtt"]{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 10px!important;margin-left:8px!important;border-radius:5px!important;background:var(--sp-bg-elevated)!important;background-image:none!important;color:var(--sp-accent)!important;border:1px solid var(--sp-border-strong)!important;font-size:12px!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
${D} .editor-mwidth a.abtn3:hover,${D} a[onclick*="flashAtt"]:hover{background:var(--sp-accent-soft)!important;border-color:var(--sp-accent)!important;text-decoration:none!important}
${D} form[name="FORM"] input[type="submit"][name="Submit"],${D} form[name="FORM"] a.btn3{display:inline-flex!important;align-items:center!important;justify-content:center!important;height:36px!important;min-width:108px!important;padding:0 24px!important;margin:0 6px!important;font-size:13px!important;font-weight:600!important;line-height:1!important;border-radius:7px!important;vertical-align:middle!important;text-decoration:none!important;box-sizing:border-box!important;cursor:pointer!important}
${D} form[name="FORM"] a.btn3{background:var(--sp-bg-elevated)!important;background-image:none!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-strong)!important}
${D} form[name="FORM"] a.btn3:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} .spoiler,${D} [data-sp-spoiler="1"]{background:var(--sp-spoiler-bg)!important;color:var(--sp-spoiler-bg)!important;border-radius:4px!important;padding:1px 4px!important}
${D} .spoiler:hover,${D} [data-sp-spoiler="1"]:hover{color:var(--sp-text-primary)!important}
${D} .blockBTN>div,${D} #peacemakerconfig>div,${D} .blackListPlan,${D} .dropdown-content,${D} .menu,${D} .pw_menu,${D} .popout,${D} #pw_menu,${D} #menu_show{background:var(--sp-bg-elevated)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border-strong)!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important}
${D} .menu .bor{border:0!important;padding:0!important;background:transparent!important}
${D} .menu .bor table,${D} .menu .bor td,${D} #pw_menu table,${D} #pw_menu td{background:transparent!important;color:var(--sp-text-primary)!important}
${D} .menu .face{background:var(--sp-bg-header)!important;background-image:none!important;border-bottom:1px solid var(--sp-border)!important;border-radius:7px 7px 0 0!important;padding:6px 8px 0!important;height:28px!important;box-sizing:border-box!important;color:var(--sp-text-secondary)!important}
${D} .menu .face div{color:var(--sp-text-secondary)!important;background:transparent!important;background-image:none!important;border-radius:5px 5px 0 0!important;height:21px!important;line-height:21px!important;padding:0!important;box-sizing:border-box!important;font-size:12px!important}
${D} .menu .face div.lian{background:var(--sp-bg-surface)!important;background-image:none!important;color:var(--sp-accent)!important;font-weight:600!important}
${D} #showface,${D} #showgeneralface{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border-radius:0 0 7px 7px!important;padding:6px!important;box-sizing:border-box!important}
${D} #ajax_guide{background-color:var(--sp-bg-tip)!important;color:var(--sp-text-heading)!important;border:1px solid var(--sp-border-tip)!important;border-radius:8px!important;box-shadow:0 8px 24px rgba(0,0,0,.45)!important}
${D} #peacemakerconfig>div>div,${D} .blackListItem{background:var(--sp-bg-surface)!important;color:var(--sp-text-primary)!important;border:1px solid var(--sp-border)!important;border-radius:6px!important}
${D} .dropdown-content a{color:var(--sp-text-primary)!important}
${D} .dropdown-content a:hover,${D} .menu li:hover,${D} .menu a:hover{background:var(--sp-bg-hover)!important}

/* 投票帖投票卡片 .tt2（现代进度条、整行可点、领先项高亮、深浅色适配） */
${D} form[data-sp-poll-form="1"]{margin:0!important;padding:0!important}
${D} .tt2[data-sp-poll="1"]{background:var(--sp-bg-surface)!important;border:1px solid var(--sp-border)!important;border-radius:10px!important;margin:10px auto 14px!important;padding:0!important;overflow:hidden!important;box-sizing:border-box!important}
${D} .tt2[data-sp-poll="1"]>table{width:100%!important;border-collapse:collapse!important;border-spacing:0!important;background:transparent!important;border:0!important;table-layout:fixed!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h{padding:10px 16px!important;font-size:12.5px!important;font-weight:500!important;line-height:24px!important;color:var(--sp-text-secondary)!important;text-align:left!important;border:0!important;border-bottom:1px solid var(--sp-border)!important;border-radius:0!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h b{color:var(--sp-accent)!important;font-weight:700!important;padding:0 3px!important;font-variant-numeric:tabular-nums!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr{float:right!important;margin:0 0 0 12px!important;line-height:1!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:link,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:visited{display:inline-flex!important;align-items:center!important;height:24px!important;padding:0 10px!important;border-radius:6px!important;background:var(--sp-bg-elevated)!important;border:1px solid var(--sp-border-strong)!important;color:var(--sp-text-secondary)!important;font-size:12px!important;font-weight:500!important;line-height:1!important;text-decoration:none!important;box-sizing:border-box!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-head="1"]>th.h .fr a:hover{background:var(--sp-bg-hover)!important;border-color:var(--sp-accent)!important;color:var(--sp-accent)!important;text-decoration:none!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>td{background:var(--sp-bg-surface)!important;border:0!important;border-bottom:1px solid var(--sp-border-row)!important;padding:9px 16px!important;vertical-align:middle!important;box-sizing:border-box!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>th{width:34%!important;text-align:left!important;font-weight:400!important;padding-right:12px!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]>td{width:66%!important;text-align:left!important;padding-left:12px!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]:hover>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"]:hover>td{background:var(--sp-bg-hover)!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-row="1"] td a{color:var(--sp-link-soft)!important;font-size:12px!important}
.tt2[data-sp-poll="1"] .sp-poll-opt{display:flex!important;align-items:center!important;gap:10px!important;width:100%!important;min-height:22px!important;margin:0!important;padding:2px 0!important;cursor:pointer!important;user-select:none!important;box-sizing:border-box!important}
.tt2[data-sp-poll="1"] .sp-poll-opt-readonly{cursor:default!important}
.tt2[data-sp-poll="1"] .sp-poll-opt input{margin:0!important;flex:0 0 auto!important;width:15px!important;height:15px!important;cursor:pointer!important}
.tt2[data-sp-poll="1"] .sp-poll-opt-text{font-size:13.5px!important;line-height:1.45!important;word-break:break-word!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-opt-text{color:var(--sp-text-primary)!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-opt-text{color:var(--sp-text-title)!important;font-weight:500!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-opt input:checked+.sp-poll-opt-text{color:var(--sp-accent)!important;font-weight:600!important}
.tt2[data-sp-poll="1"] .sp-poll-meter{display:flex!important;align-items:center!important;gap:14px!important;width:100%!important}
.tt2[data-sp-poll="1"] .sp-poll-track{flex:1 1 auto!important;min-width:80px!important;height:10px!important;border-radius:999px!important;overflow:hidden!important;box-sizing:border-box!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-track{background:var(--sp-bg-input)!important;border:1px solid var(--sp-border)!important}
html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-track{background:#e5e7eb!important;border:1px solid #d1d5db!important}
.tt2[data-sp-poll="1"] .sp-poll-fill{height:100%!important;border-radius:999px!important;transition:width .24s ease!important}
.tt2[data-sp-poll="1"] .sp-poll-fill[data-sp-nonzero="1"]{min-width:6px!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-fill{background:linear-gradient(90deg,#2b4c7e 0%,#4f83cc 100%)!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-fill{background:linear-gradient(90deg,#2459c9 0%,#58a6ff 100%)!important}
html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-fill{background:linear-gradient(90deg,#60a5fa 0%,#3b82f6 100%)!important}
html[data-sp-dark="0"] .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-fill{background:linear-gradient(90deg,#2563eb 0%,#1d4ed8 100%)!important}
.tt2[data-sp-poll="1"] .sp-poll-stat{flex:0 0 auto!important;min-width:108px!important;display:inline-flex!important;align-items:baseline!important;justify-content:flex-end!important;gap:8px!important;white-space:nowrap!important;font-variant-numeric:tabular-nums!important}
.tt2[data-sp-poll="1"] .sp-poll-votes{font-size:12.5px!important;font-weight:600!important}
.tt2[data-sp-poll="1"] .sp-poll-pct{font-size:12px!important;min-width:44px!important;text-align:right!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-votes{color:var(--sp-text-primary)!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-votes{color:var(--sp-accent)!important}
${D} .tt2[data-sp-poll="1"] .sp-poll-pct{color:var(--sp-text-muted)!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-top="1"] .sp-poll-pct{color:var(--sp-text-secondary)!important}
html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-votes{color:#1f2937!important}
html[data-sp-dark="0"] .tt2[data-sp-poll="1"] .sp-poll-pct{color:#6b7280!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>th,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>td{background:var(--sp-bg-subheader)!important;border:0!important;border-top:1px solid var(--sp-border)!important;padding:10px 16px!important;vertical-align:middle!important;font-size:12px!important;text-align:left!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"]>td>div{display:flex!important;align-items:center!important;justify-content:flex-end!important;gap:10px!important}
${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"] input.btn,${D} .tt2[data-sp-poll="1"] tr[data-sp-poll-foot="1"] input[type="submit"]{height:32px!important;min-width:96px!important;padding:0 20px!important;margin:0!important;font-size:13px!important;font-weight:600!important;line-height:30px!important;border-radius:7px!important;box-sizing:border-box!important}
${D} .tt2[data-sp-poll="1"] tbody>tr:last-child>th,${D} .tt2[data-sp-poll="1"] tbody>tr:last-child>td{border-bottom:0!important}
`;
}
