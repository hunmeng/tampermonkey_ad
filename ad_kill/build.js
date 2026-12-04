#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(__dirname, 'src');
const outFile = path.join(rootDir, 'ad_kill.js');

const TOP_MODULES = [
    'constants.js',
    'crypto_bridge.js',
    'domain_config.js',
    'adguard_parser.js',
    'adguard_runtime.js',
    'frame_comm.js'
];

const CORE_MODULES = [
    'core/helpers.js',
    'core/scriptlets.js',
    'core/ext_css.js',
    'core/api_freeze.js',
    'core/dom_defense.js'
];

const TAIL_MODULES = [
    'ui_dialogs.js',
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

    const topParts = TOP_MODULES.map(rel =>
        `${sectionBanner(rel, 4)}\n${indentBlock(readSrc(rel), 4)}`
    );

    const coreParts = CORE_MODULES.map(rel =>
        `${sectionBanner(rel, 8)}\n${indentBlock(readSrc(rel), 8)}`
    );

    const coreBlock = [
        sectionBanner('injectCoreLogic (page context / unsafeWindow fallback)', 4),
        '    function injectCoreLogic(config, targetWin) {',
        coreParts.join('\n\n'),
        '    }'
    ].join('\n');

    const tailParts = TAIL_MODULES.map(rel =>
        `${sectionBanner(rel, 4)}\n${indentBlock(readSrc(rel), 4)}`
    );

    const assembled = [
        header,
        '',
        '// NOTE: 此文件由 ad_kill/build.js 自动构建生成，请修改 ad_kill/src/ 下的模块源码后重新构建。',
        '(function() {',
        "    'use strict';",
        '',
        topParts.join('\n\n'),
        '',
        coreBlock,
        '',
        tailParts.join('\n\n'),
        '',
        '})();',
        ''
    ].join('\n');

    // 与原仓库保持 CRLF 换行一致
    const crlfOutput = assembled.replace(/\n/g, '\r\n');
    fs.writeFileSync(outFile, crlfOutput, 'utf8');

    // 自动语法检查生成产物
    execFileSync(process.execPath, ['--check', outFile], { stdio: 'inherit' });

    const lineCount = assembled.split('\n').length - 1;
    const sizeKb = (Buffer.byteLength(crlfOutput, 'utf8') / 1024).toFixed(1);
    console.log(`[build] Generated ${path.relative(rootDir, outFile)} (${lineCount} lines, ${sizeKb} KB)`);
}

build();
