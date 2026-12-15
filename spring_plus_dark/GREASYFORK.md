# 南+ 深色模式

为南+（`spring-plus.net` / `south-plus.net`）打造的全站深色模式：**切页不白闪、打开即深色、白底图标全部换成透明矢量图标**，顺带把页面加宽、分页和按钮也一起美化了。两个域名自动共用同一份设置。

## 效果图

**首页**：顶栏胶囊导航、四栏动态模块、可折叠分区与右下角悬浮按钮

![首页](https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/index.png)

**版块列表**：热门版块胶囊、版块公告与置顶帖一键收起、现代胶囊分页

![版块列表](https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/thread.png)

**帖子阅读**：上一主题 / 下一主题、胶囊分页、暗色楼层卡片

![帖子阅读](https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/read.png)

**发表帖子**：暗色标题输入框、编辑器工具栏与表情面板

![发表帖子](https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/post.png)

## 主要功能

- **🚀 无刷新切页，彻底告别白屏闪烁**：站内链接（首页、版块、帖子、上下主题、分页、用户中心、设置、短消息、搜索、论坛任务等）改为无刷新切换；鼠标悬停或按下时提前预加载，点开更快。点击「愿意购买」原地解锁，不跳页、不丢滚动位置。发帖、登录/退出、下载、新标签页与站外链接保持原样。
- **🌙 全站子页一起变暗**：首页、版块、帖子、搜索、用户中心、设置、短消息等页面打开第一帧即为深色，不会先白一下再变黑。
- **✨ 护眼配色与矢量图标**：三套低眩光配色「现代深灰 / 深蓝暗夜 / 纯黑 OLED」；旧版白底小图标全部替换为透明矢量图标；深色彩色字自动提亮但保留原有颜色；帖子里的白色反白防剧透文字依然需要悬停才能看到。
- **🎨 宽屏布局**：首页、版块、帖子、搜索页默认加宽到 1240px（可选 1440px 或原版 920px）；用户中心、设置、短消息等固定分栏页自动保持原版宽度，不会错位。空的「版主」列自动折叠。
- **📌 公告与置顶帖一键收起**：版块公告与置顶帖可一键收起 / 展开并记住你的选择（可按版块单独记忆或全站统一）；也可设置进入任何版块都默认收起。第 2 页起不会误收普通帖子。
- **🖼️ 失效图片兜底**：破损头像换成暗色默认头像，不再把楼层撑长；帖子里加载失败的图片变成小提示卡，可一键「重试加载」或「打开原图」。

## 使用方法

- **右下角悬浮按钮**：左键切换深 / 浅色，右键打开设置面板。
- **快捷键**：`Alt + Shift + D` 快速切换深 / 浅色；设置面板打开时按 `Esc` 关闭。
- **油猴菜单**（点击浏览器扩展栏里的脚本管理器图标）：
  - ⚙️ 打开完整设置面板
  - 🌙 深色模式：始终深色 / 跟随系统 / 关闭
  - 🎨 暗黑配色：现代深灰 / 深蓝暗夜 / 纯黑 OLED
  - 📢 自动收起公告：开 / 关
  - 📌 自动收起置顶：开 / 关
  - 🚀 无闪极速切页：开 / 关

## 设置面板

所有选项实时生效：

- **外观与布局**：深色模式、暗黑配色、页面宽度（1240px / 1440px / 920px）
- **版块公告与置顶折叠**：默认自动收起公告、默认自动收起置顶帖、折叠记忆方式（按版块独立 / 全站统一）、清除折叠记忆
- **极速浏览与界面细节**：无闪极速切页与预加载、矢量图标替换、帖子配图夜间柔光（默认关闭）、右下角悬浮按钮
- 底部可一键「恢复默认」

## 常见问题

- **直接输入网址、新标签页打开或按 F5 刷新时，会先闪一下原站白屏？** 这是 Chrome（Manifest V3）下 Tampermonkey v5+ 默认的 `Content Script API` 采用异步拉取脚本导致的（站内点击链接走无刷新切页不受影响）。如需彻底消除整页打开/刷新白闪：
  1. 打开 `chrome://extensions` → 找到 **Tampermonkey** → **详情**，开启 **允许用户脚本**（旧版 Chrome 在扩展页右上角开启 **开发者模式**）。
  2. 打开 Tampermonkey 管理面板 → **设置** → 顶部「配置模式」选 **高级** → 滚到左侧 **安全** 栏 → 将 **`Content Script API`** 切换为 **`UserScripts API Dynamic`**，重开标签页即可。

  ![Tampermonkey 设置 Content Script API 为 UserScripts API Dynamic](https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/dynamic_api.png)
- **某个页面切换后显示不正常？** 在油猴菜单关闭「🚀 无闪极速切页」，即可回到浏览器原生的整页跳转；其余深色效果不受影响。
- **想临时看原版浅色页面？** 左键点一下右下角悬浮按钮，或按 `Alt + Shift + D`。
- **只想在系统深色时启用？** 在设置面板把「深色模式」改为「跟随系统」。

## 反馈与源码

- 源码：<https://github.com/hunmeng/tampermonkey_ad>
- 问题反馈：<https://github.com/hunmeng/tampermonkey_ad/issues>（也可以在本页反馈区留言）
- 许可证：MIT
