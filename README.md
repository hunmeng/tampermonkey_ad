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
