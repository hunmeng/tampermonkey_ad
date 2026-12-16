# AGENTS.md — `spring_plus_dark` AI 开发指南

本文件面向维护 `spring_plus_dark` 油猴脚本的 AI Agent 与开发者，记录**四层解耦架构**、Turbo 插件与组件契约、构建测试流程、目标站点（南+ / 春+ `Pu!mdHd` / PHPWind v8.7sp）实测 DOM 细节与不可违背的性能/兼容红线。

---

## 1. 核心工作流（必读）

- **禁止直接修改根目录发布产物 `../spring_plus_dark.js`**：它是自动构建产物，手改会被下次构建覆盖。
- **所有源码修改均在 `spring_plus_dark/src/` 下完成**，修改完成后必须重新构建并跑完全部自动化测试：
  ```bash
  # 在仓库根目录执行
  node spring_plus_dark/build.js && node spring_plus_dark/test/run.js
  ```
  或在 `spring_plus_dark/` 目录执行 `npm test`（零外部依赖，仅需 Node.js）。
- 发版改动请同步更新三处版本号：`src/header.js`（`@version`）、`package.json`（`version`）与 `src/ui/components/settings_modal.js`；若新增外部用户可见功能或支持域名，同步更新根目录 `README.md` 与 `spring_plus_dark/GREASYFORK.md`。
- `build.js` 按四层依赖顺序将模块拼接进单个 `'use strict'` IIFE，以 CRLF 输出到 `../spring_plus_dark.js` 并自动执行 `node --check`，同时导出各层模块列表供测试套件独立加载验证。

---

## 2. 四层解耦架构与模块清单（`src/`）

架构核心原则：**响应式 Turbo 内核（`core/` + `turbo/`）与 UI 主题/组件层（`ui/`）完全解耦**。`core/` 与 `turbo/` 不得引用任何暗黑主题、配色、折叠开关或具体 UI 元素变量（由 **Suite 7** 强制隔离加载校验）。

### 第 1 层：`src/core/` — 基础设施内核（UI 无关）

| 文件 | 职责 |
|---|---|
| `src/core/router.js` | 纯 URL 路由解析：`parseRoute(url)` -> `{ url, pathname, search, hash, name, fid, layout, pathAttr }`（含 `thread_new.php` 图墙页归入 `thread` 路由、提取 `fid` 并标 `pathAttr: 'thread_new'`） |
| `src/core/storage.js` | 通用持久化封装 `readStoreValue()` / `writeStoreValue()`（`GM_getValue` + `localStorage` 兜底） |
| `src/core/perf.js` | 可选性能埋点 `createPerfTrace()`：站点控制台执行 `localStorage.spTurboDebug = '1'` 后，每次切页 / 首屏输出一行 `[SP perf]` 分段耗时；关闭时为空操作 |
| `src/core/compat.js` | 同站共存插件（如「凛+」）轻量探测：`isRinspPresent()` / `isRinspDarkActive()` / `isRinspStyleNode()`（UI 无关） |

### 第 2 层：`src/turbo/` — 独立响应式 Turbo 引擎（零 UI 依赖）

| 文件 | 职责 |
|---|---|
| `src/turbo/rules.js` | PHPWind URL 白/黑名单、同站 host/协议归一化、字符集解码、`meta refresh`/JS 重定向提取、表单参数序列化 |
| `src/turbo/cache.js` | `createPageCache()`：LRU 预取缓存（30s TTL，过期条目即删）、in-flight 去重、`fetchPageHtml()`（含 302/meta-refresh 自动链式跟随；流式读取响应体，在返回的 Promise 上挂 `progress` 供渐进上屏与流式预热，条目带 `timing` 供埋点） |
| `src/turbo/runtime.js` | `createPhpwindRuntime()`：`<head>`+`<body>` 站点样式同步、PHPWind 单例复位（`read.menu` 置顶 + `ajax.request` 置空 + `WYSIWYD`/`editor` 清理）、`document.write` 槽位与脚本并发预拉取重放 |
| `src/turbo/engine.js` | `createTurboEngine(options)`：独立可复用的 SPA 导航引擎，通过 `turbo.use(plugin)` 与任意 UI 方案对接 |

### 第 3 层：`src/ui/` — 可插拔 UI 框架、主题与组件（可整体替换）

| 文件 | 职责 |
|---|---|
| `src/ui/manager.js` | `createUiManager({ turbo, store, theme, components })`：统一调度主题生命周期与按路由挂载/卸载的组件注册表 |
| `src/ui/themes/dark/tokens.js` | 存储键、DOM ID、默认配置 `DEFAULT_CONFIG`、三套护眼暗黑预设 `PRESETS`、命名色表 |
| `src/ui/themes/dark/color_utils.js` | `parseColor()`、WCAG 相对亮度、HSL 转换与深色彩色字柔和提亮 `brightenDarkTextColor()` |
| `src/ui/themes/dark/icons.js` | `svgUri()`、透明矢量 SVG 图标集（含图墙暗色「暂无预览」占位图 `wall_no_cover`）与首帧 CSS 替换规则 `buildCssIconRules()` |
| `src/ui/themes/dark/styles/{base,pages,rinsp_compat,components}.js` | 基础布局（含 `@view-transition`）、各子页专用样式、「凛+」共存暗黑变量与宽屏侧栏适配样式、通用组件/设置面板样式与 `buildMainCss()` / `buildIframeCss()` |
| `src/ui/themes/dark/css_compiler.js` | 站点 `<style>`/`<link>` 规则级自动暗化编译器（输出 `:where(...)` 到 `#sp-dark-auto-css`）；按样式表缓存编译结果（`compiledSheetCache`，上限 40），输出未变时不重写 `textContent` |
| `src/ui/themes/dark/theme.js` | `createDarkTheme({ store })`：实现 Theme 契约（0ms 根属性、主样式单次挂载、CSSOM 重编、内联色扫描、同源 `iframe` 暗化）；切页时 `ctx.stylesChanged === false` 且样式表数量不变则跳过重编，内联色扫描用 `WeakSet` 跳过已适配节点 |
| `src/ui/components/progress_bar.js` | 顶部加载进度条组件（消费 Turbo `onProgress`，切页保活） |
| `src/ui/components/turbo_notice.js` | 右下角轻提示条组件（固定在悬浮球上方与白闪提示位置统一，消费 Turbo `onNotice`，展示发帖/回复/投票/购买反馈、字数检查详情与凛+双暗黑提示） |
| `src/ui/components/board_announcement.js` | 版块公告折叠组件（`routes: ['thread']`） |
| `src/ui/components/pinned_threads.js` | 版块置顶帖折叠组件（`routes: ['thread']`） |
| `src/ui/components/moderator_columns.js` | 空版主列自适应折叠与浅色还原组件 |
| `src/ui/components/page_enhancers.js` | 搜索页、发帖页（标题行与工具栏分行线）、投票卡片（`.tt2` 整行可点与现代进度条/百分比）、友链胶囊等页面结构增强组件 |
| `src/ui/components/word_count.js` | 发帖/回复/短消息实时字数统计与「字数检查」增强组件（拦截原生 `alert()` 改用轻提示卡，精准统计 PHPWind CRLF+转义后 UTF-8 字节数，兼容 WindCode 与所见即所得 iframe，并在标题栏旁实时预警） |
| `src/ui/components/broken_images.js` | 失效图片重试卡片、破损头像 SVG 兜底与图墙失效封面暗色占位组件（自动跳过凛+ `data-rinsp-defer-src` 延迟占位图） |
| `src/ui/components/rinsp_compat.js` | 「凛+」共存运行期协调组件（同步 `data-sp-rinsp="1"`、恢复 `html[style]`、协调标题字数避让，并在双暗黑同时开启时给出一次性轻提示） |
| `src/ui/components/late_boot_hint.js` | 冷启动 / 刷新注入偏晚自检提示组件（过滤凛+ 等其他 `document-start` 脚本/扩展样式表并结合 `first-paint` 实测校验、跳过后台标签页，仅真实白闪连续 3 次时在右下角弹出 `UserScripts API Dynamic` 图示指引） |
| `src/ui/components/fab.js` | 右下角悬浮按钮组件（声明 `getPersistentNodes` 切页保活） |
| `src/ui/components/settings_modal.js` | 可视化设置面板组件（切页前 `unmount` 自动关闭） |
| `src/ui/components/menu_shortcuts.js` | 精简 6 项油猴菜单、`Alt+Shift+D`/`Esc` 快捷键与系统主题监听控制器 |

### 第 4 层：`src/app/` — 应用装配入口

| 文件 | 职责 |
|---|---|
| `src/app/store.js` | `createAppStore()`：应用配置、折叠记忆与当前路由状态管理 |
| `src/app/main.js` | 装配 `appStore` + `turbo` + `darkTheme` + `components` + `uiManager`，负责 0ms `document-start` 启动与 `DOMContentLoaded` 挂载 |

---

## 3. 第三方 UI 接入契约与全面 UI 重构边界

### 3.1 Turbo 插件契约（`turbo.use(plugin)`）

任意新 UI 方案无需改动 `core/` 和 `turbo/`，只需注册一个插件对象（或通过 `createUiManager` 组合 `theme + components`）：

- `isOwnedStyle(styleEl)`：声明 UI 自有 `<style>`（或直接给 `<style>` 加 `data-sp-ui-style="1"`），Turbo 切页时绝不清理。
- `getPersistentNodes()`：返回需在 `document.body.replaceChildren` 中保活的常驻 DOM 节点数组（悬浮球、进度条、自定义侧栏/顶栏等）。
- `onProgress(pct)`：接收加载进度（`0 / 35 / 70 / 85 / 90 / 100`）；`100` 在新内容上屏时即发出，脚本重放（如首页 widget）在其后继续。
- `onNotice(payload)`：接收 Turbo 操作提示（`{ level, title, message, form, action }`）；插件返回 `true` 接管展示，未处理时回落到 `window.alert`。
- `onBeforeSwap(ctx)`：替换 DOM 前卸载旧页组件、关闭浮层。
- `onRouteChange(ctx)`：路由已更新、`<body>` 尚未替换前同步更新 `<html>` 属性/主题 token（0ms 无闪）。
- `onHeadStylesSynced(ctx)`：`<head>` 与 `<body>` 内嵌站点样式同步完毕后触发（用于重编或接管样式）。`ctx.stylesChanged === false` 表示站点样式与上一页完全相同（`<style>` 节点原样保留），UI 可跳过重编。
- `onTransformIncoming(ctx)`：对仍在内存中的 `ctx.nextDoc.body` 做预处理（零回流、上屏即最终态）。
- `customSwap(ctx)`：**按路由接管逃生舱**——返回 `true` 可完全接管该路由的页面渲染（如自绘组件树），返回 `false` 则自动回落到 `defaultSwap()`（原生 PHPWind DOM 原子替换 + 脚本重放）。
- `onAfterSwap(ctx)`：新 `<body>` 上屏且 PHPWind 运行时复位后挂载交互组件。**渐进上屏**时同一次导航会先以 `ctx.isPreview === true` 调用一次（只含已下载的部分 HTML、不重放脚本），下载完成后再以 `isPreview === false` 走完整流程，组件需支持重复挂载。
- `onAfterHydrate(ctx)`：站点内联/缓存脚本与 `window.onload` 重放完毕后执行后处理（预览阶段不触发）。

### 3.2 UI 组件契约（`createUiManager`）

每个 UI 组件为独立工厂对象：
```js
{
  id: 'my-component',
  routes: ['thread'],          // '*' | string[] | (route) => boolean
  bindGlobal(ctx) {},          // document-start 绑定一次全局事件
  bootStart(ctx) {},           // document-start 首帧初始化
  getPersistentNodes(ctx) {},  // 切页保活节点
  onProgress(pct, ctx) {},     // 响应 Turbo 进度
  onNotice(payload, ctx) {},   // 响应 Turbo 操作提示（返回 true 接管展示）
  transform(ctx) {},           // 上屏前内存 DOM 预处理
  mount(ctx) {},               // 路由匹配时挂载交互
  afterHydrate(ctx) {},        // PHPWind 脚本重放后处理
  update(ctx) {},              // 设置/主题状态变更时刷新
  unmount(ctx) {}              // 离开页面或切页前清理引用与浮层
}
```

### 3.3 全面 UI 重构时的客观边界（“硬伤”说明）

1. **皮肤重做 / 布局重排 / 组件增强型重构**：**无硬伤**。直接替换 `src/ui/themes/*` 与 `src/ui/components/*` 即可 100% 复用 Turbo 引擎与站点全部原生交互。
2. **推倒原生 HTML 的全量 SPA 组件树重构**（彻底丢弃 PHPWind `<table>` DOM）：
   - **客观限制**：PHPWind 原生脚本（`post.php` 编辑器 `wind_c_editor.js`、`read.php` 表情弹窗 `post.js`、`sendmsg` 历史弹窗、`peacemaker.js` 屏蔽配置）强依赖原有 DOM ID（`#wrapA`、`#main`、`#textarea`、`document.FORM`、`window.read.menu`）。一旦彻底删除原 DOM，这些功能需按接口重写。
   - **推荐渐进路径**：利用 `customSwap(ctx)` 做**按路由混合架构**——先在浏览型页面（`index` / `thread` / `read`）从 `ctx.nextDoc` 解析帖子数据并渲染全新自绘组件树，同时对重表单/强脚本页面（`post` / `profile` / `message`）返回 `false` 无缝回落到默认增强视图；表单提交所需的 PHPWind `verify` token 随每次 `ctx.nextDoc` 实时下发，可直接提取。
   - **油猴/Greasy Fork 约束**：单文件、不可混淆压缩，建议保持零重型运行时依赖的轻量 Vanilla 组件设计（或外链白名单 CDN 的 Preact 等极简库）。

---

## 4. 目标站点实测架构与踩坑记录（勿重踩！）

目标站点为南+ / 春+（`spring-plus.net`、`south-plus.net`，基于 PHPWind v8.7sp / `Pu!mdHd` `colorImagination` 主题），所有核心逻辑基于 `window.location.origin` 动态适配，切勿硬编码单一域名：

1. **样式表特征与 `<body>` 内嵌 `<style>`**：
   - 全站主页面均无外链 `<link rel="stylesheet">`，使用 3–5 个内联 `<style>`。
   - **关键坑**：`profile.php`（设置）与 `message.php`（短消息）将 `#set-wrap` 的 1.4KB 白底样式写在 `<body>` 内而非 `<head>` 中。Turbo 切页时 `syncHeadStylesheets()` 必须收集 `nextDoc.querySelectorAll('style')`（含 `<body>` 内部），在替换 `<body>` **之前**提升至 `<head>` 并通知主题重编 `#sp-dark-auto-css`，同时从 `nextDoc.body` 移除重复 `<style>`。
2. **宽屏与固定分栏页区分（`data-sp-page`）**：
   - `u.php`、`profile.php`、`message.php`、`login.php`、`register.php` 采用 920px 固定浮动分栏（如 `u.php` 为 `200px + 720px = 920px`），**必须保持 `data-sp-page="fixed"`**，否则右栏会掉行或撕裂。
   - `index.php`、`thread.php`、`thread_new.php`、`read.php`、`search.php` 为 `data-sp-page="fluid"`；其中 `search.php` 加 `data-sp-path="search"`，`thread_new.php` 加 `data-sp-path="thread_new"`（图墙页采用宽屏自适应 CSS Grid 卡片并与 `thread.php` 共享同一版块 `fid` 的公告/置顶折叠记忆），`/` 与 `index.php` 加 `data-sp-path="index"`（首帧为四栏动态模块预留 `126px` 暗色 / `86px` 浅色高度）。
3. **顶栏 `#mainNav` 隐藏项保护**：
   - 站点 `style[1]` 用 `#guide > #h_push, #guide > #h_hack { display: none; }` 隐藏了废旧菜单项。**绝不要对 `.guide li` 设置 `display: ... !important`**。
   - `社区论坛任务` 实际链接为 `plugin.php?H_name-tasks.html`；`屏蔽配置`（`#peacemakerconfig`）被内联设了 `width:70px`，必须用 `width: auto !important; white-space: nowrap !important` 防折行。
4. **板块置顶折叠与第 2 页回归（`thread.php`）**：
   - `thread.php` 第 2 页起没有置顶帖也没有 `普通主题` 分隔行，但**普通帖子行依然带有 `class="tr3 t_one"`**。**绝不能用 `.t_one` 判定置顶行**。
5. **图标路径冲突与破损图保护**：
   - `images/colorImagination/new.gif` 是 34×34 首页有新帖版块图标；`images/colorImagination/file/new.gif` 是 26×13 帖子内联 `NEW` 徽章。必须使用带目录后缀的 `$=` 选择器区分。
   - `broken_images.js` 必须跳过 `CSS_ICON_PROTECT_RE`（非 `/face/`、`/smile/` 的 `colorImagination|wind|post/c_editor` 图标）。
6. **Turbo URL 过滤与 PHPWind 运行时恢复**：
   - `u.php` 只读标签页使用 `action-post` / `action-reply` / `action-favor`，切勿在全局黑名单屏蔽 `post|reply|favor`；`job.php` 走白名单 `TURBO_JOB_ALLOWED_RE`。
   - `read.php` 上下主题走 `job.php?action-previous-...`，支持 302 与 `<meta refresh>` 链式跟随（上限 2 跳）；购买按钮 `buytopic` 在捕获阶段拦截并原地保留 `scrollY` 解锁。
   - **PHPWind 全局单例重挂**：`resetRuntimeState()` 必须在替换 `<body>` 后将 `window.read.menu` 清空隐藏并**插回 `document.body.firstChild`**（否则 `post.js` `getObj('showface')` 会命中隐藏 `#menu_face`），同时置空 `ajax.request = null`、`ajax.last = 0`、清理 `WYSIWYD`/`editor` 并重置 `newAtt.aid = 0`、`color_picker_div = false`、`cnt = 0`。
   - `post.php` GET 页与 POST 发帖/回复/编辑表单均已纳入 Turbo（排除 `action=preview`/`del` 与 `target="_blank"`）：在气泡阶段承接原生 `onsubmit="return checkpost(document.FORM);"`（保障 WYSIWYG 同步与前端校验），捕获阶段将 `Ctrl+Enter`/`Alt+S` 转由 `requestSubmit` 防止 `quickpost` 直调 `form.submit()` 绕过；提交后类似 `buytopic` 跳过 2 秒中转页并无白闪刷新目标页（`post.php` 发帖与 `read.php` 尾页回复走 `replaceState`，`read.php` 跨页回复走 `pushState`）；若服务端返回校验/灌水/验证码错误则**原地保留用户输入草稿**、恢复按钮与 `multipart/form-data`、通过 `resetPostSubmitGuard()` 归零主世界 `cnt` 并弹出轻提示（验证码错误自动刷新 `ck.php`）；需审核时切页并弹待审核提示；网络异常不自动重放 `form.submit()` 以免重复发帖或丢稿。`PAGE_REPLAY_SCRIPT_RE` 确保 `wind_c_editor.js` 每次进入 `post.php` 从缓存重跑，离开到 `read.php` 时不污染快速发帖。
   - **渐进上屏（`createPreviewer`）**：`cache.fetchPageHtml` 流式读取响应体并在 Promise 上挂 `progress`；`index/thread/read/search` 与只读的 `u.php` 页（表单页 profile/message/post 不预览，防止预览期间的输入被冲掉）在响应头到达 `PREVIEW_DELAY_MS`（100ms）后仍未下载完、且 `#main` 之后已到达 ≥ `PREVIEW_MIN_MAIN_CHARS` 字符时，再等 `PREVIEW_GRACE_MS`（40ms，数据常成批到达，期间下载完成就跳过预览）后，先用截至最后一个 `>` 的部分 HTML 预览上屏一次（推入历史、进度停在 90），下载完成后最终替换（不再推历史；预览期间用户滚动过则保留位置）。meta refresh 跳转页不预览。控制台 `localStorage.spTurboStream = '0'` 可关闭以对比。下载过程中 `warmScriptsWhileStreaming()` 按已到达的 HTML 增量预热 body 内同源脚本（首页 widget 不必等整页下完才开始请求）。
   - **脚本重放可被作废**：`swapDocumentFromHtml` 在替换 DOM 前调用 `runtime.cancelHydration()`，仍在等网络的旧页重放不会在新页执行、也不会清理新页的 `data-sp-script-slot`。body 内动态脚本（首页 widget 的 `.php`）按 30s 缓存，悬停预取到 HTML 后由 `warmPageScripts()` 提前拉取。
   - **悬停预取**：`pointerenter` 65ms 后预取，同时最多 `HOVER_PREFETCH_MAX_INFLIGHT`（2）个在途；`pointerdown` 点击在即不受限。**`message.php` 不做悬停预取**（`HOVER_PREFETCH_UNSAFE_RE`）：打开即把短消息标记为已读，悬停误触会产生副作用；新增有副作用的 GET 页时同样加进该正则。
   - **「凛+」（`demo.js`）双模式共存机制**：检测到 `dataset.rinspInstalled` 等凛+标记时，Turbo 自动切换为 **MPA 兼容加速模式**——悬停/按下通过浏览器原生 Speculation Rules `prefetch`（不提前执行 JS，避免误标已浏览/已读短消息；非 Chromium 回落 `<link rel="prefetch">`）提前预取 HTML，跨页点击与分页 Go / `search.php` 交由原生导航配合 `@view-transition` + `@early-start` 平滑过渡，完整保留凛+按页初始化与全部功能；自动避让 `.rinsp-sell-relay-button` / `.rinsp-reply-refresh-free` / `.rinsp-input-max-hint` / `data-rinsp-defer-src`，**置顶与版块公告折叠统一由本脚本折叠条接管**（纯 CSS 隐藏 `tr[data-sp-pinned="1"]` 内凛+重复箭头并覆盖其隐藏类，零竞态零冲突）；`runtime.js` 与 `css_compiler.js` 均跳过凛+样式表；`rinsp_compat.js` 映射全部 `--rinsp-*` 变量，宽屏 1240/1440px 侧栏坐标严格限定深色流式模式（切浅色自动恢复原位），右下角悬浮球与提示卡仅在窄屏碰撞区间上移避让，并完整适配 `thread_new.php` 图墙页与凛+无限滚动/筛选高亮共存。
   - `search.php` 搜索表单、`post.php` 发帖/回复/编辑表单与 `job.php?action=vote` 投票表单在 `submit` 阶段分别由 `submitSearchForm()` / `submitPostForm()` / `submitVoteForm()` 接管；其他表单一律原生放行并清空预加载缓存。
7. **样式权重顺序注意点**：
   - `buildMainCss()` 拼接顺序为 `base -> pages -> components`，因此 `components.js` 中基础 `input` 必须使用 `:where(:not(...))` 降低权重，且 `.input` 必须排除 `[data-sp-title-wrap="1"]`，避免覆盖 `pages.js` 中 `post.php` 标题输入框与 `:focus` 样式。
8. **性能实测与调试（`[SP perf]`）**：
   - 站点控制台执行 `localStorage.spTurboDebug = '1'` 后每次切页输出一行：`total` 与分段 `fetch/parse/prepare/styles(same)/transform/swap/hydrate/afterHydrate/scroll`，以及注记：
     - `cache=hit|inflight|miss|bypass`（`inflight` 表示点击时接上了悬停/按下预取）；`server`=请求发出到响应头；`download`=正文传输耗时/HTML 大小；`headStart`=预取比点击提前多少。
     - `stream=ms:KB,...`：数据分批到达时间线（距响应头 ms : 累计 KB，间隔 ≥50ms 记为新一批）。
     - `preview=Xms/YKB`：渐进预览在点击后 X ms 上屏、当时已到达 Y KB；`preview=skip(原因)`：`ready@Xms`（内容到 X ms 才够、随即下完）、`short`、`nomain`、`refresh`、`rejected`。
     - `scripts`/`scriptWait`/`slowest`：脚本重放数量、等待网络耗时与最慢脚本；`firstPaint`：点击到新内容真正绘制（rAF 后的下一个任务）。
   - `localStorage.spTurboStream = '0'` 关闭渐进上屏做对照。
   - **实测基线（2026-12，spring-plus.net）**：客户端每次切页自身耗时 10–60ms；命中缓存 20–145ms 上屏（约 200KB 的长帖主要是浏览器排版）；未命中时服务器到响应头约 400ms，`job.php` 上/下主题约 775ms（302 两跳）。下载阶段两种形态：**头部停顿**（先到 4–33KB 页头，250–560ms 后其余一次到齐，服务器在生成帖子，预览无从提前，多数 read/job 页属此类）与偶发**尾部停顿**（主体已到、最后 1–11KB 卡 650–1000ms，预览可提前 0.5–1s）。首页 widget `new.php` 320–1300ms，不阻塞首屏。结论：剩余耗时基本在服务器端。
   - **产品决策**：不做“自动预取下一页/下一主题”（用户 2026-12 明确拒绝），如需再提先征得同意。
   - **产品决策（整页冷启动白闪）**：不通过劫持 `F5` / `Ctrl+R` 掩盖冷启动白闪（地址栏直接输入 / 书签 / 新标签页同样会触发，详见 `docs/mv3-cold-start-white-flash.md`）。

---

## 5. 不可违背的性能与 UI 红线

`test/run.js` 的 **Suite 1 静态审计** 与 **Suite 7 隔离审计** 会自动强制校验：

- **禁止引入 `MutationObserver`**（HTML 流式解析阶段零监听回调）。
- **禁止调用 `getComputedStyle()`**（样式暗化仅走静态 CSS + CSSOM `document.styleSheets` 规则编译 + 内联 `style` 解析）。
- **禁止在主样式表中使用 `:has()`、`clip-path`、`backdrop-filter`**。
- **禁止在 `DOMContentLoaded` / `load` / Turbo 切页时移动或卸载 `#sp-dark-mode-style`**（永久挂载在 `document.documentElement` 且位于 `#sp-dark-auto-css` 之后，全程仅 `appendChild` 1 次）。
- **禁止 `src/core/` 与 `src/turbo/` 直接引用任何 `src/ui/` 或 `src/app/` 符号**（Suite 7 独立加载验证）。
- **视觉护眼规范**：暗色模式下避免使用刺眼纯白 `#fff`/`#ffffff` 作为正文、标题、按钮或弹窗文字色，统一使用 `tokens.js` 中的护眼文字变量。
- **弹窗渲染顺序**：`settings_modal.js` 的 `open()` 必须先 `document.body.appendChild(settingsMaskEl)` 再调用 `render()`。

---

## 6. 自动化测试套件（`test/run.js`）

运行 `node spring_plus_dark/build.js && node spring_plus_dark/test/run.js`，覆盖 **9 组独立套件**：

1. **Suite 1 — 静态性能与四层构建审计**：校验双域名 `@match`、`@early-start`、`@sandbox DOM`、四层模块标识、权重护栏、零违禁 API 与产物体积上限（430KB）。
2. **Suite 2 — 3,000+ 节点性能基准、CSS 回归与空版主列折叠**（含图墙网格/占位图、右下角轻提示、凛+ 暗黑适配与置顶接管 CSS 断言）。
3. **Suite 3 — 公告/置顶自动收起、设置面板、6 项精简菜单、第 2 页回归与 `thread_new.php` 共享折叠记忆**。
4. **Suite 4 — CSSOM 自动暗化编译器与布局识别**。
5. **Suite 5 — Turbo 无白闪切页引擎全链路**（含 `post.php`、`search.php` POST、`buytopic`、`document.write` 槽位、PHPWind 单例复位、旧页慢脚本重放作废、悬停预取跳过 `message.php` 等）。
6. **Suite 6 — 失效图片与破损头像兜底**。
7. **Suite 7 — Turbo 内核零 UI 依赖隔离验证、`customSwap` 按路由接管与 `UiManager` 组件生命周期**：脱离 `src/ui/` 与 `src/app/` 独立运行 `CORE_MODULES + TURBO_MODULES`，接入第三方自定义 UI 适配器并验证钩子顺序、样式/常驻节点保活、`customSwap` 混合接管及路由级组件挂载/卸载；另含站点样式不变时的同步跳过、`[SP perf]` 埋点输出，以及流式渐进上屏（预览后补全不重复推历史、成批到达跳过预览、流式预热 body 脚本、`u.php` 预览而 `profile.php` 不预览）。
8. **Suite 8 — 注入偏晚自检提示与 `@early-start` 存储兜底**：校验 `back_forward` 不误计、连续 3 次 `navigate`/`reload` 偏晚后弹窗、真 `document-start`（`body=null` 且站点样式为 0，自动过滤凛+ 与扩展注入样式）自动清零、`first-paint` 实测比对与后台标签页跳过、图示懒加载与「不再提示」持久化，以及 `GM_getValue` 返回 thenable 时自动回退 `localStorage`。
9. **Suite 9 — 「凛+」共存与双模式 Turbo 兼容验证**：校验 `data-sp-rinsp="1"` 探测、MPA 模式下 Speculation Rules `prefetch` 预取（含 `thread_new.php` 图墙页并跳过 `message.php`）、跨页链接原生放行、凛+ `<style>` 保护与 CSSOM 跳过、`window.load` 恢复 `html[style]`、双暗黑一次性提示、设置面板兼容状态，以及购买/免刷新回复/`Ctrl+Enter`/延迟加载图/标题字数避让、置顶折叠条统一接管与 MPA 投票跳中转页。

**新增功能或修复 Bug 时，请务必在 `test/run.js` 中补充对应回归用例。**
