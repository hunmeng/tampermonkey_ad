# bkBilibili
哔哩哔哩首页快捷拉黑，去广告，直播推广

# ad_kill
通用弹窗与广告拦截油猴脚本：底层冻结 `window.open`、粉碎全屏透明遮罩层、禁止跨站重定向，内嵌跨域 `iframe` 默认跟随主站开启，并内置高阶 AdGuard 规则引擎（通配域名、16 种高频 Scriptlets、`#?#` 扩展 CSS、按资源分桶的 `$image`/`$popup`/`$redirect` 与路径定向拦截、全页静态/懒加载广告清扫）。所有功能均按主站独立开启，未开启站点零开销：
- **🤖 自动协同外部 AdGuard（默认）**：自动探测外部 AdGuard 广告拦截器是否对当前网站开启——外部已开启则自动关闭本脚本内置 AdGuard 效果防冲突，外部关闭或未安装则自动开启。
- **⛔ 按主域名手动关闭**：可在油猴菜单中手动关闭当前主域名的内置 AdGuard 效果，仅对该主域名生效，不影响其他网站。

- **发布产物（油猴直接安装/更新）**：`ad_kill.js`
- **模块化源码与构建**：`ad_kill/src/`
  ```bash
  # 修改 ad_kill/src/ 源码后重新构建根目录 ad_kill.js
  node ad_kill/build.js

  # 构建并运行全量自动化测试
  node ad_kill/test/run.js
  ```

# spring_plus_dark
为 `https://www.spring-plus.net/` / `https://www.south-plus.net/`（南+ Pu!mdHd `colorImagination` 主题）打造的极速零白闪现代深色模式油猴脚本（`spring_plus_dark.js`，支持双域名自动共享配置）：
- **🚀 无刷新极速切页 + 无闪发帖/回复/投票/购买（彻底根治跨页白屏）**：内置 Turbo 无刷新引擎，自动接管站内浏览链接（首页 / 板块列表与 `thread_new.php` 图墙页 / 帖子 / 上下主题 / 分页与 Go 回车 / 用户中心全标签 / 设置 / 短消息 / 搜索 / 发帖页 / 社区论坛任务等）、**`search.php` 搜索表单**、**`post.php` 发帖/快速回复/引用/编辑（含 `Ctrl+Enter` / `Alt+S` 快捷键，跳过 2 秒中转页；遇灌水/验证码等报错原地保留草稿并弹右下角轻提示）**以及 **`job.php?action=vote` 投票**与「愿意购买」原地无闪解锁（保留滚动位置）；悬停 65ms 或按下瞬间提前预加载，完整支持流式渐进上屏、原位 `document.write` 槽位、`<body>` 动态脚本缓存重跑与 `DOMContentLoaded`/`window.onload` 回调重放；自动放行登录/退出、下载、预览、新标签与外链，可在油猴菜单随时开关。
- **📝 实时字数检查与投票卡片精修**：升级发帖页 / 快速回复 / 短消息的「字数检查」，屏蔽原生阻塞式白底 `alert()`，实时显示字符数与 PHPWind 同口径 UTF-8 字节数（兼容 WindCode 与所见即所得 `iframe`）、标题字数/字节超限预警，点击可查看详尽剩余额度；将投票帖 `.tt2` 投票列表重构为现代暗黑圆角卡片（整行可点、渐变圆角进度条、百分比与领先项高亮、保留查看投票会员列表）。
- **🖼️ 失效图片、破损头像与图墙封面兜底**：破损用户头像自动替换为暗色矢量默认头像（彻底消除残缺 `alt` 文件名竖排拉长楼层的问题）；图墙页原站白底 `noimageavailble_icon.png` 与加载失败封面图统一替换为暗色「暂无预览」矢量占位图；帖子内加载失败的配图自动转为紧凑暗色提示卡，支持一键「重试加载（无 Referer 防盗链 + 去缓存）」与「打开原图 ↗」；失效装饰/横幅图静默隐藏且不影响已替换的矢量 UI 图标。
- **⚡ 零卡顿精简 CSS 引擎与全子页自动暗化**：彻底移除流式 `MutationObserver`、CSS `:has()`、GPU `clip-path`、`backdrop-filter`、全页 `getComputedStyle` 与默认全图滤镜层；内置 `<head>` + `<body>` 全量 `<style>` / `<link>` 规则级自动暗化引擎（基于 `:where()` 零权重兜底，`< 1ms`，同步柔化残留纯白字），首帧即覆盖 `u.php`、`profile.php`、`message.php`、`search.php` 等全部子页；全部白底图标由原生 CSS `content: url(...)` 0ms 首帧替换为透明矢量 SVG。
- **✨ 护眼柔白配色、矢量图标与全站精修**：三套护眼低眩光暗黑预设（「现代深灰 / 深蓝暗夜 / 纯黑 OLED」），支持「始终深色 / 跟随系统 / 关闭」三种模式；全面精修顶栏胶囊对齐、一体化售价/引用卡片（消除购买按钮压字）、居中紧凑搜索表单、可整行点击的现代板块公告栏、首页底部友情链接胶囊标签与反色无痕融合的季节 Logo / `South+` 横幅。
- **🎨 现代宽屏布局、图墙海报网格与折叠记忆**：首页/板块/图墙页（`thread_new.php`）/帖子/搜索结果页默认宽屏自适应（`u.php` / `profile.php` / `message.php` 等固定分栏页自动保持原版 920px，支持切换「宽屏 1240px / 超宽 1440px / 原版 920px」）；`thread_new.php` 图墙页升级为宽屏自适应暗黑海报卡片网格（1240px 5 列 / 1440px 6 列 / 920px 4 列），面包屑右侧「进入图墙模式」与「默认图墙模式」成组对齐；胶囊分页栏与分类标签、空「版主」列自动折叠；板块公告与置顶帖支持一键收起/展开并本地记忆（列表页与图墙页共享同一版块记忆，第 2 页起不误折普通帖），并可在油猴菜单直接开启**默认自动收起公告 / 置顶**。
- **🤝 自动兼容「南加北加论坛强化脚本（凛+）」**：零配置自动探测同站安装的凛+ 脚本并切换为 **MPA 兼容加速模式**（悬停改用 Chromium 原生 Speculation Rules `prefetch` 预取文档 + `@view-transition` 平滑过渡，既提速又不污染凛+访问记录、100% 保留凛+全部功能）；完整映射 `--rinsp-*` 变量到本脚本三套护眼暗黑预设，自适应宽屏侧栏坐标并在浅色模式自动归位，完整兼容凛+ 图墙无限滚动与筛选/喜欢/屏蔽高亮，自动避让无刷新回复、购买增强、图片延迟加载与字数提示，置顶与公告折叠统一由本脚本折叠条接管零冲突，所有轻提示统一固定在右下角悬浮球上方，并结合 `first-paint` 精准过滤同行脚本样式杜绝防白闪误报。
- **🧠 反白防剧透与可视化设置中心**：自动暗化内联浅色背景、柔和提亮深色彩色字体并保留色相、保护帖子纯白反白防剧透文字（悬停可见）；精简整理油猴菜单为 6 项高频直达入口，并内置完整可视化**设置面板**（油猴菜单或右键点击右下角悬浮按钮打开，实时生效，支持一键清除版块折叠记忆与恢复默认），快捷键 `Alt + Shift + D` 即时切换深/浅色。

### 效果图

**首页（`index.php`）**：顶栏胶囊导航、四栏动态模块（最新讨论 / 最新回复 / 汉化区 / 求物）、可折叠分区与右下角悬浮按钮

![首页](spring_plus_dark/docs/index.png)

**版块列表（`thread.php`）**：热门版块胶囊、面包屑、公告与置顶帖自动收起、现代胶囊分页与「发新帖」按钮

![版块列表](spring_plus_dark/docs/thread.png)

**帖子阅读（`read.php`）**：上一主题 / 下一主题、胶囊分页、「回复」/「发新帖」按钮与暗色楼层卡片

![帖子阅读](spring_plus_dark/docs/read.png)

**发表帖子（`post.php`）**：暗色标题输入框、WindCode / 所见即所得编辑器工具栏与表情面板

![发表帖子](spring_plus_dark/docs/post.png)

- **发布产物（油猴直接安装/更新）**：`spring_plus_dark.js`
- **Chrome（Tampermonkey v5+）冷启动 / 刷新防白闪提示**：
  - 站内点击链接已通过内置 Turbo 引擎实现 0ms 无白闪切页；但在 Chrome Manifest V3 下，Tampermonkey 默认的 `Content Script API` 采用后台消息异步拉取脚本，直接输入地址栏、新标签页打开或按 `F5` 整页刷新时可能先闪出原站浅色样式再覆盖深色。
  - **解决方法**：在 `chrome://extensions` 中开启 Tampermonkey 的「允许用户脚本」（旧版 Chrome 开启右上角「开发者模式」），再到 Tampermonkey **设置 → 配置模式改为「高级」→ 左侧「安全」→ `Content Script API`** 切换为 **`UserScripts API Dynamic`** 后重开标签页即可。

  ![Tampermonkey 设置 Content Script API 为 UserScripts API Dynamic](spring_plus_dark/docs/dynamic_api.png)
- **AI 开发指引**：`spring_plus_dark/AGENTS.md`
- **模块化源码与构建**：`spring_plus_dark/src/`
  ```bash
  # 修改 spring_plus_dark/src/ 源码后重新构建根目录 spring_plus_dark.js
  node spring_plus_dark/build.js

  # 构建并运行全部 9 组自动化测试
  node spring_plus_dark/build.js && node spring_plus_dark/test/run.js
  ```
