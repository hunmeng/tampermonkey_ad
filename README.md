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
为 `https://www.spring-plus.net/` / `https://www.south-plus.net/`（南+ Pu!mdHd `colorImagination` 主题）打造的极速零白闪现代深色模式油猴脚本（`spring_plus_dark.js`）：
- **🚀 无刷新极速切页 + 悬停预加载（彻底根治跨页白屏）**：内置 Turbo 无刷新切页引擎，自动接管站内浏览链接（首页 / 板块 / 帖子 / 上下主题 / 分页 / 用户中心全标签 / 设置 / 短消息 / 搜索 / 社区论坛任务等），悬停 65ms 或按下瞬间提前预加载；完整支持原位 `document.write` 槽位落点、`<body>` 动态脚本缓存重跑与 `DOMContentLoaded`/`window.onload` 回调重放（解决跨页表情/首页动态模块空白问题），支持 `job.php` 重定向后台跟随与点击「愿意购买」原地无闪解锁；自动放行发帖、登录/退出、下载、新标签与外链，可在油猴菜单随时开关。
- **🖼️ 失效图片与破损头像兜底**：破损用户头像自动替换为暗色矢量默认头像（彻底消除残缺 `alt` 文件名竖排拉长楼层的问题）；帖子内加载失败的配图自动转为紧凑暗色提示卡，支持一键「重试加载（无 Referer 防盗链 + 去缓存）」与「打开原图 ↗」；失效装饰/横幅图静默隐藏且不影响已替换的矢量 UI 图标。
- **⚡ 零卡顿精简 CSS 引擎与全子页自动暗化**：彻底移除流式 `MutationObserver`、CSS `:has()`、GPU `clip-path`、`backdrop-filter`、全页 `getComputedStyle` 与默认全图滤镜层；内置 `<head>` + `<body>` 全量 `<style>` / `<link>` 规则级自动暗化引擎（基于 `:where()` 零权重兜底，`< 1ms`），首帧即覆盖 `u.php`、`profile.php`、`message.php` 等全部子页；全部白底图标由原生 CSS `content: url(...)` 0ms 首帧替换为透明矢量 SVG。
- **✨ 矢量透明 SVG 图标与全站适配**：覆盖首页、板块列表页（`thread.php`）、帖子详情页（`read.php`）、用户中心（`u.php`）、设置中心（`profile.php`）、短消息（`message.php`）、登录态四栏、屏蔽配置弹窗（Peacemaker）、一体化售价/引用卡片与快速回复框；顶部季节 Logo（`#season-logo`）反色无痕融合。
- **🎨 现代宽屏布局与排版优化**：首页/板块/帖子页默认宽屏自适应（`u.php` / `profile.php` / `message.php` 等固定分栏页自动保持原版 920px，支持切换「宽屏 1240px / 超宽 1440px / 原版 920px」），胶囊分页栏与分类标签、空「版主」列自动折叠、板块公告与置顶帖一键收起/展开并本地记忆；内置「现代深灰 / 深蓝暗夜 / 纯黑 OLED」三套预设与「始终深色 / 跟随系统 / 关闭」三种模式。
- **🧠 反白防剧透与可视化设置中心**：自动暗化内联浅色背景、提亮深色字体并保留色相、保护帖子纯白反白防剧透文字（悬停可见）；精简整理油猴菜单为 6 项高频直达入口（支持直接配置**默认自动收起公告 / 置顶**），并内置完整可视化**设置面板**（支持油猴菜单或右键点击右下角悬浮按钮打开，实时生效，支持一键清除版块折叠记忆与恢复默认），快捷键 `Alt + Shift + D` 即时切换深/浅色。

- **发布产物（油猴直接安装/更新）**：`spring_plus_dark.js`
- **模块化源码与构建**：`spring_plus_dark/src/`
  ```bash
  # 修改 spring_plus_dark/src/ 源码后重新构建根目录 spring_plus_dark.js
  node spring_plus_dark/build.js

  # 构建并运行全量自动化测试
  node spring_plus_dark/build.js && node spring_plus_dark/test/run.js
  ```
