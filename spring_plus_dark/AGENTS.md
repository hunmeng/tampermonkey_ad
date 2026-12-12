# AGENTS.md — `spring_plus_dark` AI 开发指南

本文件面向维护 `spring_plus_dark` 油猴脚本的 AI Agent 与开发者，记录架构边界、构建测试流程、目标站点（南+ / 春+ `Pu!mdHd` / PHPWind v8.7sp）实测 DOM 细节与不可违背的性能/兼容红线。

---

## 1. 核心工作流（必读）

- **禁止直接修改根目录发布产物 `../spring_plus_dark.js`**：它是自动构建产物，手改会被下次构建覆盖。
- **所有源码修改均在 `spring_plus_dark/src/` 下完成**，修改完成后必须重新构建并跑完全部自动化测试：
  ```bash
  # 在仓库根目录执行
  node spring_plus_dark/build.js && node spring_plus_dark/test/run.js
  ```
  或在 `spring_plus_dark/` 目录执行 `npm test`（零外部依赖，仅需 Node.js）。
- 发版改动请同步更新两处版本号：`src/header.js`（`@version`）与 `package.json`（`version`）；若新增外部用户可见功能或支持域名，同步更新根目录 `README.md`。
- `build.js` 会按 `MODULES` 顺序将源码拼接进单个 `'use strict'` IIFE，以 CRLF 输出到 `../spring_plus_dark.js`，并自动执行 `node --check`。

---

## 2. 模块清单与加载顺序（`src/`）

所有模块共享同一个 IIFE 词法作用域，**必须保持 `build.js` 中的声明依赖顺序**：

| 顺序 | 文件 | 职责 |
|---|---|---|
| 0 | `src/header.js` | `==UserScript==` 元数据头（`@match`、`@grant`、`@run-at document-start`） |
| 1 | `src/constants.js` | 存储键、DOM ID、默认配置 `DEFAULT_CONFIG`、三套护眼暗黑预设 `PRESETS`、命名色表 |
| 2 | `src/icons.js` | `svgUri()`、35 个透明矢量 SVG（含破损头像/失效图图标）与 `buildCssIconRules()` |
| 3 | `src/config.js` | 配置与折叠记忆持久化（`GM_getValue` + `localStorage` 兜底）、URL 版块 `fid`/布局/路径解析 |
| 4 | `src/color_utils.js` | `parseColor()`、WCAG 相对亮度、HSL 转换与深色彩色字柔和提亮 `brightenDarkTextColor()` |
| 5 | `src/styles/base.js` | 预设变量、滚动条、Turbo 进度条、宽屏规则、基础链接、顶栏 `#mainNav`、`#infobox`、`#breadcrumbs` |
| 6 | `src/styles/pages.js` | `.gonggao`、`u.php`（`#u-wrap`）、`profile.php`/`message.php`（`#set-wrap`）、`search.php`、列表卡片、空版主列、`#cate_info` 友链胶囊、`.quote`+`.blockquote` 一体化售价/引用卡、弹窗 |
| 7 | `src/styles/components.js` | 现代胶囊分页、表单按钮、属性修正钩子、`${buildCssIconRules()}`、图片柔光、折叠条、失效图卡片、悬浮按钮、设置面板 CSS、`buildMainCss()`、`buildIframeCss()` |
| 8 | `src/state.js` | 运行时状态、根属性 `applyRootState()`、折叠记忆读取/覆盖/清空、`ensureStyleInjectedOnce()` |
| 9 | `src/css_compiler.js` | 站点 `<style>`/`<link>` 规则级自动暗化编译器（输出 `:where(...)` 到 `#sp-dark-auto-css`，同时柔化残留 `#fff` 文字） |
| 10 | `src/dom_enhancer.js` | 板块公告/置顶折叠、空版主列优化、友链去方括号、搜索卡片标记、内联色/反白防剧透修复、同源 `iframe` 暗化、失效图片与破损头像兜底 |
| 11 | `src/turbo/fetch.js` | Turbo URL 白/黑名单规则、字符集解码、`<meta refresh>` / JS 重定向解析、LRU 预加载缓存与 `fetchPageHtml()` |
| 12 | `src/turbo/nav.js` | 进度条、`<head>`+`<body>` 全量样式同步、主世界 `document.write`/生命周期钩子与 `hydratePageScripts()`、`swapDocumentFromHtml()`、`turboNavigate()`、`turboBuyTopic()`、`turboSubmitSearchForm()`、`bindTurboNavigation()` |
| 13 | `src/settings_modal.js` | 页面可视化设置面板（`#sp-dark-settings-mask`）渲染与交互 |
| 14 | `src/ui_controls.js` | 右下角悬浮按钮（左键切深浅色、右键开设置）、精简 6 项油猴菜单、`Alt+Shift+D`/`Esc` 快捷键与系统主题监听 |
| 15 | `src/main.js` | 0ms `document-start` 启动与 `DOMContentLoaded` 初始化入口 |

---

## 3. 目标站点实测架构与踩坑记录（勿重踩！）

目标站点为南+ / 春+（`spring-plus.net`、`south-plus.net`，基于 PHPWind v8.7sp / `Pu!mdHd` `colorImagination` 主题），所有核心逻辑基于 `window.location.origin` 动态适配，切勿硬编码单一域名：

1. **样式表特征与 `<body>` 内嵌 `<style>`**：
   - 全站主页面均无外链 `<link rel="stylesheet">`，使用 3–5 个内联 `<style>`。
   - **关键坑**：`profile.php`（设置）与 `message.php`（短消息）将 `#set-wrap` 的 1.4KB 白底样式写在 `<body>` 内而非 `<head>` 中。Turbo 切页时 `syncHeadStylesheets()` 必须收集 `nextDoc.querySelectorAll('style')`（含 `<body>` 内部），在替换 `<body>` **之前**提升至 `<head>` 并重编 `#sp-dark-auto-css`，同时从 `nextDoc.body` 移除重复 `<style>`。
2. **宽屏与固定分栏页区分（`data-sp-page`）**：
   - `u.php`、`profile.php`、`message.php`、`login.php`、`register.php` 采用 920px 固定浮动分栏（如 `u.php` 为 `200px + 720px = 920px`），**必须保持 `data-sp-page="fixed"`**，否则右栏会掉行或撕裂。
   - `index.php`、`thread.php`、`read.php`、`search.php` 为 `data-sp-page="fluid"`；其中 `search.php` 额外加 `data-sp-path="search"`（表单卡片居中限制在 `920px`），`/` 与 `index.php` 额外加 `data-sp-path="index"`（用于首帧为 `#main > .bdbA ~ .t tr.tr3 > td.tal.y-style.e` 四栏动态模块预留默认高度 `126px` 暗色 / `86px` 浅色，防止异步写入撑开下方版块列表抖动）。
3. **顶栏 `#mainNav` 隐藏项保护**：
   - 站点 `style[1]` 用 `#guide > #h_push, #guide > #h_hack { display: none; }` 隐藏了废旧菜单项。**绝不要对 `.guide li` 设置 `display: ... !important`**（否则会把隐藏菜单复活）。
   - `社区论坛任务` 实际链接为 `plugin.php?H_name-tasks.html`；`屏蔽配置`（`#peacemakerconfig`）被内联设了 `width:70px`，必须用 `width: auto !important; white-space: nowrap !important` 防折行。
4. **板块置顶折叠与第 2 页回归（`thread.php`）**：
   - `thread.php` 第 2 页起没有置顶帖也没有 `普通主题` 分隔行，但**普通帖子行依然带有 `class="tr3 t_one"`**！
   - **绝不能用 `.t_one` 判定置顶行**；只能取 `普通主题` 分隔行之前的 `tr.tr3`，或在无分隔行时严格匹配包含 `img[src*="headtopic"], img[src*="/anc.gif"]` 的前置连续行。
5. **图标路径冲突**：
   - `images/colorImagination/new.gif` 是 34×34 首页有新帖版块图标；`images/colorImagination/file/new.gif` 是 26×13 帖子内联 `NEW` 徽章。必须使用带目录后缀的 `$=` 选择器区分。
   - 破损图拦截器（`handleBrokenImage`）必须跳过 `CSS_ICON_PROTECT_RE`（非 `/face/`、`/smile/` 的 `colorImagination|wind` 图标），防止底层 gif 404 时误隐藏已由 CSS SVG 替换的图标。
6. **Turbo URL 过滤与页面交互特殊点**：
   - `u.php` 只读标签页使用 `u.php?action-post.html` / `action-reply.html`（回复）与 `action-favor.html`（收藏），**切勿在全局黑名单中屏蔽 `post|reply|favor`**；`job.php` 使用独立白名单 `TURBO_JOB_ALLOWED_RE`（仅放行 `previous/tofloor/topost/goto-*`）。
   - `read.php` 上下主题走 `job.php?action-previous-...-goto-previous|next.html`，服务端可能返回 HTTP 302 或 `<meta http-equiv="refresh" content="0;url=...">`，需在 `fetchPageHtml()` 内自动链式跟随（上限 2 跳）并更新地址栏为最终 `read.php?tid=...`。
   - `read.php` 购买按钮为 `<input type="button" class="btn btn-danger" onclick="location.href='job.php?action=buytopic&...'">`（无外层 `<form>`），购买成功后 `job.php` 返回极简白底 `提示信息` 页（无 `#wrapA`/`#main`），由捕获阶段拦截转 `turboBuyTopic()` 后台完成购买并原地保留 `scrollY` 刷新解锁。
   - `read.php` 快速回复表情框 `#smiliebox` / `#menu_show` 与首页动态模块依赖原位 `document.write(...)`、`<body>` 同源脚本或 `window.onload`/`DOMContentLoaded`。主世界脚本激活钩子（`__spWriteBegin`/`__spWriteEnd`/`__spReadyQ`）必须注入到页面主世界 `<script>` 执行，不能仅修改 Tampermonkey 沙箱 `window` Proxy。
   - **PHPWind 全局单例容器重挂（`read.menu` & `ajax.request`）**：`/js/global.js` 创建的 `window.read = new PwMenu()`（`<div class="menu">`）与 `/js/pw_ajax.js` 懒创建的 `window.ajax.request`（`<iframe id="ajaxiframe" name="ajaxiframe">`）均只挂载在初始 `document.body` 上；Turbo `replaceChildren` 后它们会脱离 DOM，导致「帖子浏览记录 / 版块浏览记录」（`sendmsg`）与快速回复表情「`[更多]`」（`showDefault`）点击全部失效。`resetPhpwindRuntimeState()` 必须在每次替换 `<body>` 后将 `read.menu` 清空隐藏并**插回 `document.body.firstChild`**（顺序不可改为末尾追加，否则 `post.js` `showFace` 调用 `getObj('showface')` 会命中隐藏的 `#menu_face` 而非可见弹窗！），同时将 `ajax.request = null`、`ajax.last = 0` 以重建隐藏 `ajaxiframe`。
   - **`.gonggao` 公告栏与 `#cate_info` 友链 banner**：`ul.gongul li a.lin` 在原站样式中有窄固定宽度，必须强制 `width:auto!important; white-space:nowrap!important; flex-shrink:0!important` 防止收起时“版块公告 / 已收起”竖排挤成一列；`#cate_info` 的 South+ banner 不可将 `border` 与 `filter: invert(...)` 同设在 `<img>` 上（否则深色边框会被反色成白边），且必须隐藏 `.fl+div br` 以免 flex 列布局撑开空行。
   - **首页四栏动态模块防抖与零白闪跳转**：`index.php` 顶部 `#main > .bdbA ~ .t` 内四栏链接均带 `target="_blank"` 且使用协议相对无 `www` 域名（如 `//spring-plus.net/read.php?tid=...`）。`getAnchorTurboUrl()` 仅对首页该模块内的 `target="_blank"` 站内链接放行 Turbo 接管，并自动对齐同主域 `www.` 前缀以消除点击新开白屏闪烁（Ctrl/中键仍原生开新标签）；`hydratePageScripts()` 同时并发预拉取 `<body>` 内容脚本并按原序执行。
   - `post.php` GET 发帖/投票/回复/引用/编辑页（排除 `step=2` 与 `action=del`）已纳入 Turbo 零白闪跳转，提交表单 `<form action="post.php" method="post">` 仍严格原生放行；切页时 `resetPhpwindRuntimeState()` 会清理 `WYSIWYD`/`editor` 并重置 `newAtt.aid = 0` / `color_picker_div = false`，同时 `PAGE_REPLAY_SCRIPT_RE` 确保 `wind_c_editor.js` 在每次进入 `post.php` 时从缓存重跑、离开到 `read.php` 时不污染快速发帖。
   - `search.php` 搜索表单在 `submit` 阶段由 `turboSubmitSearchForm()` 接管（支持 `GET`/`POST`）；其他表单（`post.php`、`login.php` 等）一律原生放行并清空预加载缓存。
7. **折叠状态与自动收起优先级**：
   - `collapseStore` 中未手动操作过的版块字段必须保持 `undefined`（不要初始化为 `false`），这样 `getBoardCollapseState()` 才能正确回退到 `config.autoCollapseAnn` / `config.autoCollapsePin`。
   - 切换全局「自动收起公告/置顶」开关时调用 `clearCollapseFieldOverrides('ann' | 'pin')`，保证当前页与全站立即生效；单版块手动展开/收起只写入单项字段，互不干扰。

---

## 4. 不可违背的性能与 UI 红线

`test/run.js` 的 **Suite 1 静态审计** 会自动强制校验以下红线，违背将导致测试失败：

- **禁止引入 `MutationObserver`**（HTML 流式解析阶段零监听回调）。
- **禁止调用 `getComputedStyle()`**（样式暗化仅走静态 CSS + CSSOM `document.styleSheets` 规则编译 + 内联 `style` 解析）。
- **禁止在主样式表中使用 `:has()`、`clip-path`、`backdrop-filter`**（分别会造成大表格流式重算、全行 GPU 合成层与全屏毛玻璃掉帧）。
- **禁止在 `DOMContentLoaded` / `load` / Turbo 切页时移动或卸载 `#sp-dark-mode-style`**（它永久挂载在 `document.documentElement` 且位于 `#sp-dark-auto-css` 之后，全程仅 `appendChild` 1 次）。
- **视觉护眼规范**：暗色模式下避免使用刺眼纯白 `#fff`/`#ffffff` 作为正文、标题、按钮或弹窗文字色，统一使用 `constants.js` 中调柔后的文字变量（正文 `#b6c0cf` 档、标题 `#cdd6e4` 档、主按钮文字 `#e2e8f4`）。
- **弹窗渲染顺序**：`openSettingsModal()` 必须先 `document.body.appendChild(settingsMaskEl)` 再调用 `renderSettingsModal()`（后者会检查 `isConnected`）。

---

## 5. 自动化测试套件（`test/run.js`）

运行 `node spring_plus_dark/build.js && node spring_plus_dark/test/run.js`，覆盖 6 组独立套件：

1. **Suite 1 — 静态性能与构建审计**：校验双域名 `@match`、模块标识、零 `MutationObserver`/`getComputedStyle`/`clip-path`/`backdrop-filter`/`:has(` 与产物体积上限。
2. **Suite 2 — 3,000+ 节点性能基准与空版主列折叠**：校验初始化速度、空/非空版主列 `colspan` 折叠与浅色模式还原、主样式单次挂载。
3. **Suite 3 — 公告/置顶自动收起、设置面板、6 项精简菜单与第 2 页回归**：校验默认自动收起 0ms 生效、单项例外互不覆盖、设置面板挂载交互、全局记忆模式及第 2 页 `tr.tr3.t_one` 不被误折。
4. **Suite 4 — CSSOM 自动暗化编译器与布局识别**：校验 `#sp-dark-auto-css` 排序、`:where()` 编译、`.threadrss` 图标保护、`spring-plus.net` / `south-plus.net` 固定/宽屏布局与 `search.php` `data-sp-path` 标记。
5. **Suite 5 — Turbo 无白闪切页引擎全链路**：校验安全链接放行、悬停/按下预加载零重复请求、`popstate` 缓存与滚动恢复、`job.php` 302 & meta-refresh 上下主题跳转、`buytopic` 原地解锁与错误页、`u.php` 回复/收藏标签、`profile.php` `<body>` `<style>` 提升编译、`search.php` POST 表单提交、以及 `document.write` 槽位 / `<body>` 外链缓存重跑 / `window.onload` 重放。
6. **Suite 6 — 失效图片与破损头像兜底**：校验破损头像切换矢量 SVG 并清空 `alt`、失效配图生成重试/原图卡片与重试成功自动恢复、CSS 替换图标保护及死链横幅隐藏。

**新增功能或修复 Bug 时，请务必在 `test/run.js` 中补充对应回归用例。**
