const STORAGE_KEY = 'sp_dark_mode_config_v2';
const LEGACY_STORAGE_KEY = 'sp_dark_mode_config_v1';
const COLLAPSE_STORAGE_KEY = 'sp_dark_collapse_state_v1';
const LATE_HINT_STORAGE_KEY = 'sp_dark_late_boot_v1';
const STYLE_ID = 'sp-dark-mode-style';
const AUTO_STYLE_ID = 'sp-dark-auto-css';
const IFRAME_STYLE_ID = 'sp-dark-mode-iframe-style';
const FAB_ID = 'sp-dark-fab';
const PROGRESS_ID = 'sp-turbo-progress';
const SETTINGS_MODAL_ID = 'sp-dark-settings-mask';
const LATE_HINT_ID = 'sp-dark-late-hint';
const NOTICE_ID = 'sp-turbo-notice';
const LATE_HINT_THRESHOLD = 3;
const LATE_HINT_IMG_URL = 'https://raw.githubusercontent.com/hunmeng/tampermonkey_ad/main/spring_plus_dark/docs/dynamic_api.png';
const INLINE_SELECTOR = '[style*="color"],[style*="COLOR"],[style*="background"],[style*="BACKGROUND"],font[color]';

const DEFAULT_CONFIG = {
    mode: 'dark',            // 'dark' | 'auto' | 'light'
    preset: 'slate',         // 'slate' | 'midnight' | 'oled'
    widthMode: 'wide',       // 'wide' (1240px) | 'ultra' (1440px) | 'classic' (920px)
    turboNav: true,          // 悬停预加载 + 无刷新极速切页（根治跨页白闪并提速）
    replaceIcons: true,      // 首帧 CSS 矢量 SVG 替换白底图标
    dimImages: false,        // 夜间图片柔光（默认关闭以避免大量图片触发 GPU 滤镜掉帧）
    showButton: true,        // 右下角悬浮切换按钮
    collapseScope: 'board',  // 'board' (按版块独立记忆) | 'global' (全站统一记忆)
    autoCollapseAnn: false,  // 默认自动收起板块公告（未单独覆盖的版块生效）
    autoCollapsePin: false   // 默认自动收起置顶帖（未单独覆盖的版块生效）
};

const PRESETS = {
    slate: {
        label: '现代深灰',
        vars: {
            '--sp-bg-base': '#0d1016',
            '--sp-bg-surface': '#151922',
            '--sp-bg-alt': '#191e2a',
            '--sp-bg-header': '#1c2230',
            '--sp-bg-header-end': '#171c28',
            '--sp-bg-subheader': '#12161f',
            '--sp-bg-elevated': '#212838',
            '--sp-bg-hover': '#1f2636',
            '--sp-bg-input': '#10141c',
            '--sp-bg-code': '#0b0e14',
            '--sp-bg-tip': '#211e16',
            '--sp-bg-notice': '#161c28',
            '--sp-border': '#242c3c',
            '--sp-border-row': 'rgba(255, 255, 255, 0.055)',
            '--sp-border-strong': '#344056',
            '--sp-border-tip': '#5e4c24',
            '--sp-text-primary': '#b6c0cf',
            '--sp-text-title': '#cdd6e4',
            '--sp-text-secondary': '#838fa3',
            '--sp-text-muted': '#616d82',
            '--sp-text-heading': '#d2dbe8',
            '--sp-link': '#82acec',
            '--sp-link-soft': '#93a9c6',
            '--sp-link-hover': '#9ec2f5',
            '--sp-link-visited': '#9a8fc2',
            '--sp-accent': '#58a6ff',
            '--sp-accent-soft': 'rgba(88, 166, 255, 0.16)',
            '--sp-spoiler-bg': '#2b3344',
            '--sp-s1': '#ff7b72',
            '--sp-s2': '#f2a65a',
            '--sp-s3': '#6fdd8b',
            '--sp-s4': '#79c0ff',
            '--sp-s5': '#d2a8ff',
            '--sp-s6': '#8c97ac',
            '--sp-s7': '#56d4dd',
            '--sp-s8': '#93a8c8'
        }
    },
    midnight: {
        label: '深蓝暗夜',
        vars: {
            '--sp-bg-base': '#090d14',
            '--sp-bg-surface': '#101724',
            '--sp-bg-alt': '#141d2e',
            '--sp-bg-header': '#182338',
            '--sp-bg-header-end': '#131c2d',
            '--sp-bg-subheader': '#0e1420',
            '--sp-bg-elevated': '#1d2940',
            '--sp-bg-hover': '#1b273d',
            '--sp-bg-input': '#0c121c',
            '--sp-bg-code': '#070b11',
            '--sp-bg-tip': '#1f1d16',
            '--sp-bg-notice': '#131d2f',
            '--sp-border': '#202e47',
            '--sp-border-row': 'rgba(148, 185, 255, 0.065)',
            '--sp-border-strong': '#304468',
            '--sp-border-tip': '#625027',
            '--sp-text-primary': '#bac5d6',
            '--sp-text-title': '#cfd9e8',
            '--sp-text-secondary': '#8092ae',
            '--sp-text-muted': '#5c6e8b',
            '--sp-text-heading': '#d4deec',
            '--sp-link': '#74aff4',
            '--sp-link-soft': '#8fa8ca',
            '--sp-link-hover': '#98c1f8',
            '--sp-link-visited': '#a594d4',
            '--sp-accent': '#4ea1ff',
            '--sp-accent-soft': 'rgba(78, 161, 255, 0.17)',
            '--sp-spoiler-bg': '#24344f',
            '--sp-s1': '#ff7b72',
            '--sp-s2': '#f5ad62',
            '--sp-s3': '#6fdd8b',
            '--sp-s4': '#79c0ff',
            '--sp-s5': '#d2a8ff',
            '--sp-s6': '#899bb8',
            '--sp-s7': '#56d4dd',
            '--sp-s8': '#93a8c8'
        }
    },
    oled: {
        label: '纯黑 OLED',
        vars: {
            '--sp-bg-base': '#000000',
            '--sp-bg-surface': '#0a0c10',
            '--sp-bg-alt': '#101319',
            '--sp-bg-header': '#141821',
            '--sp-bg-header-end': '#0f1219',
            '--sp-bg-subheader': '#080a0e',
            '--sp-bg-elevated': '#181d28',
            '--sp-bg-hover': '#161b26',
            '--sp-bg-input': '#06080b',
            '--sp-bg-code': '#040507',
            '--sp-bg-tip': '#1a170f',
            '--sp-bg-notice': '#0f131b',
            '--sp-border': '#1f2532',
            '--sp-border-row': 'rgba(255, 255, 255, 0.055)',
            '--sp-border-strong': '#30384b',
            '--sp-border-tip': '#5c4a1f',
            '--sp-text-primary': '#adb6c4',
            '--sp-text-title': '#c4cddb',
            '--sp-text-secondary': '#7d889b',
            '--sp-text-muted': '#5c6678',
            '--sp-text-heading': '#c8d1df',
            '--sp-link': '#76aaea',
            '--sp-link-soft': '#8ea2bc',
            '--sp-link-hover': '#96bef5',
            '--sp-link-visited': '#9d8ec8',
            '--sp-accent': '#58a6ff',
            '--sp-accent-soft': 'rgba(88, 166, 255, 0.16)',
            '--sp-spoiler-bg': '#222836',
            '--sp-s1': '#ff7b72',
            '--sp-s2': '#f2a65a',
            '--sp-s3': '#6fdd8b',
            '--sp-s4': '#79c0ff',
            '--sp-s5': '#d2a8ff',
            '--sp-s6': '#8893a6',
            '--sp-s7': '#56d4dd',
            '--sp-s8': '#8e9eb8'
        }
    }
};

const PRESET_ORDER = ['slate', 'midnight', 'oled'];
const MODE_ORDER = ['dark', 'auto', 'light'];
const WIDTH_ORDER = ['wide', 'ultra', 'classic'];
const WIDTH_LABELS = { wide: '宽屏 1240px', ultra: '超宽 1440px', classic: '原版 920px' };
const MODE_LABELS = { dark: '始终深色', auto: '跟随系统', light: '已关闭(浅色)' };

const NAMED_COLORS = {
    black: [0, 0, 0, 1], white: [255, 255, 255, 1], red: [255, 0, 0, 1],
    darkred: [139, 0, 0, 1], maroon: [128, 0, 0, 1], green: [0, 128, 0, 1],
    darkgreen: [0, 100, 0, 1], blue: [0, 0, 255, 1], darkblue: [0, 0, 139, 1],
    navy: [0, 0, 128, 1], midnightblue: [25, 25, 112, 1], purple: [128, 0, 128, 1],
    indigo: [75, 0, 130, 1], brown: [165, 42, 42, 1], gray: [128, 128, 128, 1],
    grey: [128, 128, 128, 1], darkgray: [169, 169, 169, 1], dimgray: [105, 105, 105, 1],
    silver: [192, 192, 192, 1], lightgray: [211, 211, 211, 1], lightgrey: [211, 211, 211, 1],
    whitesmoke: [245, 245, 245, 1], snow: [255, 250, 250, 1], ivory: [255, 255, 240, 1],
    beige: [245, 245, 220, 1], aliceblue: [240, 248, 255, 1], azure: [240, 255, 255, 1],
    lightyellow: [255, 255, 224, 1], yellow: [255, 255, 0, 1], cornsilk: [255, 248, 220, 1],
    lemonchiffon: [255, 250, 205, 1], transparent: [0, 0, 0, 0]
};
