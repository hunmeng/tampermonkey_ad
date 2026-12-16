#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(__dirname, 'src');
const outFile = path.join(rootDir, 'spring_plus_dark.js');

// 第 1 层：基础设施内核（与 UI 主题完全无关）
const CORE_MODULES = [
    'core/router.js',
    'core/storage.js',
    'core/perf.js',
    'core/compat.js'
];

// 第 2 层：独立响应式 Turbo 引擎（可脱离任何 UI 主题独立运行，通过插件钩子对接任意 UI）
const TURBO_MODULES = [
    'turbo/rules.js',
    'turbo/cache.js',
    'turbo/runtime.js',
    'turbo/engine.js'
];

// 第 3 层：可插拔 UI 框架底座 + 主题皮肤 + 独立组件（整层可按需替换）
const UI_FRAMEWORK_MODULES = [
    'ui/manager.js'
];

const DARK_THEME_MODULES = [
    'ui/themes/dark/tokens.js',
    'ui/themes/dark/color_utils.js',
    'ui/themes/dark/icons.js',
    'ui/themes/dark/styles/base.js',
    'ui/themes/dark/styles/pages.js',
    'ui/themes/dark/styles/rinsp_compat.js',
    'ui/themes/dark/styles/components.js',
    'ui/themes/dark/css_compiler.js',
    'ui/themes/dark/theme.js'
];

const UI_COMPONENT_MODULES = [
    'ui/components/progress_bar.js',
    'ui/components/turbo_notice.js',
    'ui/components/board_announcement.js',
    'ui/components/pinned_threads.js',
    'ui/components/moderator_columns.js',
    'ui/components/page_enhancers.js',
    'ui/components/word_count.js',
    'ui/components/broken_images.js',
    'ui/components/rinsp_compat.js',
    'ui/components/late_boot_hint.js',
    'ui/components/fab.js',
    'ui/components/settings_modal.js',
    'ui/components/menu_shortcuts.js'
];

// 第 4 层：应用装配入口（粘合 Turbo 内核与选定的 UI 方案）
const APP_MODULES = [
    'app/store.js',
    'app/main.js'
];

const MODULES = [
    ...CORE_MODULES,
    ...TURBO_MODULES,
    ...UI_FRAMEWORK_MODULES,
    ...DARK_THEME_MODULES,
    ...UI_COMPONENT_MODULES,
    ...APP_MODULES
];

function readSrc(relPath) {
    const full = path.join(srcDir, relPath);
    return fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n').trimEnd();
}

function indentBlock(code, spaces) {
    const pad = ' '.repeat(spaces);
    return code
        .split('\n')
        .map((line) => (line.length > 0 ? pad + line : ''))
        .join('\n');
}

function sectionBanner(label, spaces) {
    const pad = ' '.repeat(spaces);
    return `${pad}// ==========================================\n${pad}// [module] ${label}\n${pad}// ==========================================`;
}

function assembleModules(moduleList, spaces = 4) {
    return moduleList
        .map((rel) => `${sectionBanner(rel, spaces)}\n${indentBlock(readSrc(rel), spaces)}`)
        .join('\n\n');
}

function build() {
    const header = readSrc('header.js');
    const assembled = [
        header,
        '',
        '// NOTE: 此文件由 spring_plus_dark/build.js 自动构建生成，请修改 spring_plus_dark/src/ 下的模块源码后重新构建。',
        '(function () {',
        "    'use strict';",
        '',
        assembleModules(MODULES, 4),
        '',
        '})();',
        ''
    ].join('\n');

    // 与仓库其他产物保持 CRLF 换行一致
    const crlfOutput = assembled.replace(/\n/g, '\r\n');
    fs.writeFileSync(outFile, crlfOutput, 'utf8');

    // 自动语法检查生成产物
    execFileSync(process.execPath, ['--check', outFile], { stdio: 'inherit' });

    const lineCount = assembled.split('\n').length - 1;
    const sizeKb = (Buffer.byteLength(crlfOutput, 'utf8') / 1024).toFixed(1);
    console.log(`[build] Generated ${path.relative(rootDir, outFile)} (${lineCount} lines, ${sizeKb} KB)`);
}

if (require.main === module) {
    build();
}

module.exports = {
    CORE_MODULES,
    TURBO_MODULES,
    UI_FRAMEWORK_MODULES,
    DARK_THEME_MODULES,
    UI_COMPONENT_MODULES,
    APP_MODULES,
    MODULES,
    readSrc,
    assembleModules,
    build
};
