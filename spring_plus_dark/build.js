#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(__dirname, 'src');
const outFile = path.join(rootDir, 'spring_plus_dark.js');

const MODULES = [
    'constants.js',
    'icons.js',
    'config.js',
    'color_utils.js',
    'styles/base.js',
    'styles/pages.js',
    'styles/components.js',
    'state.js',
    'css_compiler.js',
    'dom_enhancer.js',
    'turbo/fetch.js',
    'turbo/nav.js',
    'settings_modal.js',
    'ui_controls.js',
    'main.js'
];

function readSrc(relPath) {
    const full = path.join(srcDir, relPath);
    return fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n').trimEnd();
}

function indentBlock(code, spaces) {
    const pad = ' '.repeat(spaces);
    return code
        .split('\n')
        .map(line => (line.length > 0 ? pad + line : ''))
        .join('\n');
}

function sectionBanner(label, spaces) {
    const pad = ' '.repeat(spaces);
    return `${pad}// ==========================================\n${pad}// [module] ${label}\n${pad}// ==========================================`;
}

function build() {
    const header = readSrc('header.js');

    const parts = MODULES.map(rel =>
        `${sectionBanner(rel, 4)}\n${indentBlock(readSrc(rel), 4)}`
    );

    const assembled = [
        header,
        '',
        '// NOTE: 此文件由 spring_plus_dark/build.js 自动构建生成，请修改 spring_plus_dark/src/ 下的模块源码后重新构建。',
        '(function () {',
        "    'use strict';",
        '',
        parts.join('\n\n'),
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

build();
