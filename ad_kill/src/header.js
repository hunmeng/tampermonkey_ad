// ==UserScript==
// @name         终极弹窗广告拦截器 (底层冻结+透明层粉碎+AdGuard引擎)
// @namespace    http://tampermonkey.net/
// @version      0.5.0
// @description  暴力拦截流氓弹窗、粉碎全屏透明广告层、冻结 window.open，内置高阶 AdGuard 规则引擎并自动感知外部 AdGuard 插件状态（外部已开启则自动关闭内置规则防冲突，外部关闭则自动开启；支持按主域名手动关闭）。仅开启站点生效，内嵌框架(iframe)默认跟随主站。
// @author       Tampermonkey Script Expert
// @github       https://github.com/hunmeng/tampermonkey_ad
// @homepageURL  https://github.com/hunmeng/tampermonkey_ad
// @supportURL   https://github.com/hunmeng/tampermonkey_ad/issues
// @match        *://*/*
// @match        <all_urls>
// @run-at       document-start
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        unsafeWindow
// @connect      filters.adtidy.org
// @connect      raw.githubusercontent.com
// @connect      *
// @license      MIT
// @downloadURL  https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/ad_kill.js
// @updateURL    https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/ad_kill.js
// ==/UserScript==
