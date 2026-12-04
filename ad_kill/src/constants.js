const MSG_QUERY_TOP = '__ULTIMATE_AD_KILL_QUERY_TOP__';
const MSG_REPLY_TOP = '__ULTIMATE_AD_KILL_REPLY_TOP__';
const MSG_REGISTER_FRAME = '__ULTIMATE_AD_KILL_REGISTER_FRAME__';
const MSG_REPORT_BLOCK = '__ULTIMATE_AD_KILL_REPORT_BLOCK__';
const MSG_TEMP_BYPASS = '__ULTIMATE_AD_KILL_TEMP_BYPASS__';
const MSG_ADGUARD_STATE = '__ULTIMATE_AD_KILL_ADGUARD_STATE__';

const KEY_SESSION_SECRET = '__ad_kill_session_secret__';
const KEY_ADGUARD_SCRIPTLETS_ENABLED = 'adguard_scriptlets_enabled';
const KEY_ADGUARD_SOURCES = 'adguard_filter_sources';
const KEY_ADGUARD_CACHE = 'adguard_compiled_cache_v5';
const LEGACY_CACHE_KEYS = [
    'adguard_compiled_cache_v1',
    'adguard_compiled_cache_v2',
    'adguard_compiled_cache_v3',
    'adguard_compiled_cache_v4',
    'adguard_last_fetch_attempt',
    'ad_kill_run_mode',
    'adguard_rules_enabled'
];
const KEY_ADGUARD_LAST_ATTEMPT = 'adguard_last_fetch_attempt_v5';

const TEMP_BYPASS_DURATION_MS = 15000;
const ADGUARD_UPDATE_INTERVAL_MS = 24 * 60 * 60 * 1000;
const ADGUARD_FETCH_COOLDOWN_MS = 5 * 60 * 1000;
const MAX_GLOBAL_HIDE_SELECTORS = 20000;
const MAX_BLOCKED_DOMAINS = 80000;
const MAX_HOST_PATH_RULES = 15000;
const MAX_IMAGE_DOMAINS = 10000;
const MAX_IMAGE_HOST_PATH_RULES = 5000;
const MAX_POPUP_DOMAINS = 15000;
const MAX_POPUP_HOST_PATH_RULES = 3000;
const MAX_SCRIPTLETS_PER_DOMAIN = 40;
const MAX_EXT_CSS_PER_DOMAIN = 60;
const MAX_NET_RULES_PER_DOMAIN = 100;

const BUILTIN_FILTERS = [
    {
        id: 'adguard_cn',
        name: 'AdGuard 中文规则 (224)',
        url: 'https://filters.adtidy.org/extension/chromium/filters/224.txt',
        defaultEnabled: true
    },
    {
        id: 'adguard_base',
        name: 'AdGuard 英文/基础规则·精简版 (2_optimized，含 EasyList)',
        url: 'https://filters.adtidy.org/extension/chromium/filters/2_optimized.txt',
        defaultEnabled: true
    },
    {
        id: 'adguard_popup',
        name: 'AdGuard 弹窗规则 (19)',
        url: 'https://filters.adtidy.org/extension/chromium/filters/19.txt',
        defaultEnabled: true
    },
    {
        id: 'adguard_annoyances',
        name: 'AdGuard 烦人元素规则·精简版 (14_optimized，浮条/弹窗/遮罩)',
        url: 'https://filters.adtidy.org/extension/chromium/filters/14_optimized.txt',
        defaultEnabled: true
    },
    {
        id: 'adguard_base_full',
        name: 'AdGuard 英文/基础规则·完整版 (2·体积较大)',
        url: 'https://filters.adtidy.org/extension/chromium/filters/2.txt',
        defaultEnabled: false
    }
];

const INSTANCE_TOKEN = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}_${Math.random().toString(36).slice(2)}`;
const EVT_BLOCK_NOTIFY = `__ad_kill_blk_${INSTANCE_TOKEN}`;
const EVT_TEMP_BYPASS = `__ad_kill_byp_${INSTANCE_TOKEN}`;
const EVT_UPDATE_CONFIG = `__ad_kill_cfg_${INSTANCE_TOKEN}`;
