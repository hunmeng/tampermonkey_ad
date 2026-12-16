function svgUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function svgIcon(w, h, body, vb) {
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb || `0 0 ${w} ${h}`}">${body}</svg>`);
}

const ICON_SVGS = {
    forum_old: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#1c2230" stroke="#2d364a" stroke-width="1.2"/><path d="M11 12.5A2.5 2.5 0 0 1 13.5 10h9A2.5 2.5 0 0 1 25 12.5v7A2.5 2.5 0 0 1 22.5 22H17l-4 3.5V22h-.5A2.5 2.5 0 0 1 11 19.5v-7z" fill="none" stroke="#75849e" stroke-width="1.7" stroke-linejoin="round"/><line x1="14.5" y1="14.5" x2="21.5" y2="14.5" stroke="#75849e" stroke-width="1.6" stroke-linecap="round"/><line x1="14.5" y1="18" x2="19.5" y2="18" stroke="#75849e" stroke-width="1.6" stroke-linecap="round"/>', '0 0 36 36'),
    forum_new: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#162742" stroke="#3b82f6" stroke-width="1.2"/><path d="M11 12.5A2.5 2.5 0 0 1 13.5 10h9A2.5 2.5 0 0 1 25 12.5v7A2.5 2.5 0 0 1 22.5 22H17l-4 3.5V22h-.5A2.5 2.5 0 0 1 11 19.5v-7z" fill="rgba(96,165,250,0.14)" stroke="#6cb6ff" stroke-width="1.7" stroke-linejoin="round"/><line x1="14.5" y1="14.5" x2="21.5" y2="14.5" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/><line x1="14.5" y1="18" x2="19.5" y2="18" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/><circle cx="27.5" cy="8.5" r="3.2" fill="#38bdf8" stroke="#162742" stroke-width="1.4"/>', '0 0 36 36'),
    forum_lock: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#231f1e" stroke="#4a3c31" stroke-width="1.2"/><rect x="12" y="16.5" width="12" height="9" rx="2.2" fill="rgba(210,153,88,0.15)" stroke="#d29958" stroke-width="1.7"/><path d="M14.5 16.5v-2.8a3.5 3.5 0 0 1 7 0v2.8" fill="none" stroke="#d29958" stroke-width="1.7" stroke-linecap="round"/><circle cx="18" cy="21" r="1.2" fill="#d29958"/>', '0 0 36 36'),
    forum_link: svgIcon(34, 34, '<rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#15262c" stroke="#2c5968" stroke-width="1.2"/><path d="M15 21l6-6m-4-1h5v5" fill="none" stroke="#56d4dd" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 20v3a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" fill="none" stroke="#56d4dd" stroke-width="1.7" stroke-linecap="round"/>', '0 0 36 36'),
    group_admin: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(248,113,113,0.18)" stroke="#f87171" stroke-width="1.3" stroke-linejoin="round"/><path d="M8 4.8l.9 1.8 2 .3-1.45 1.4.35 2L8 9.35 6.2 10.3l.35-2L5.1 6.9l2-.3L8 4.8z" fill="#f87171"/>'),
    group_super: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(251,191,36,0.18)" stroke="#fbbf24" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.2 9.8l.7-3.4 2.1 1.6 2.1-1.6.7 3.4H5.2z" fill="#fbbf24"/>'),
    group_mod: svgIcon(16, 16, '<path d="M8 1.5l5.2 2.1v4.1c0 3.2-2.2 5.7-5.2 6.8-3-1.1-5.2-3.6-5.2-6.8V3.6L8 1.5z" fill="rgba(96,165,250,0.18)" stroke="#60a5fa" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 8.2l1.6 1.6 3.3-3.4" fill="none" stroke="#60a5fa" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    group_member: svgIcon(16, 16, '<circle cx="8" cy="5.5" r="2.6" fill="rgba(148,163,184,0.2)" stroke="#94a3b8" stroke-width="1.3"/><path d="M3.2 13.5c.6-2.5 2.4-3.9 4.8-3.9s4.2 1.4 4.8 3.9" fill="none" stroke="#94a3b8" stroke-width="1.3" stroke-linecap="round"/>'),
    cate_fold: svgIcon(16, 16, '<path d="M4.2 9.8L8 6l3.8 3.8" fill="none" stroke="#8c97ac" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    cate_open: svgIcon(16, 16, '<path d="M4.2 6.2L8 10l3.8-3.8" fill="none" stroke="#8c97ac" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
    home: svgIcon(15, 15, '<path d="M2.5 7L8 2.3l5.5 4.7V13a.8.8 0 0 1-.8.8H9.8V9.6H6.2v4.2H3.3a.8.8 0 0 1-.8-.8V7z" fill="rgba(138,180,248,0.16)" stroke="#8ab4f8" stroke-width="1.3" stroke-linejoin="round"/>', '0 0 16 16'),
    notice: svgIcon(16, 16, '<path d="M2.5 6.8v2.4c0 .6.4 1 1 1h1.7l3.8 2.6c.4.3 1 0 1-.5V3.7c0-.5-.6-.8-1-.5L5.2 5.8H3.5c-.6 0-1 .4-1 1z" fill="rgba(245,158,11,0.2)" stroke="#f59e0b" stroke-width="1.3" stroke-linejoin="round"/><path d="M12.2 5.8a3.2 3.2 0 0 1 0 4.4" fill="none" stroke="#f59e0b" stroke-width="1.4" stroke-linecap="round"/>'),
    edit: svgIcon(14, 14, '<path d="M11.4 2.6l2 2L5.5 12.5 2.5 13.5l1-3 7.9-7.9z" fill="none" stroke="#8ab4f8" stroke-width="1.4" stroke-linejoin="round"/>', '0 0 16 16'),
    pm: svgIcon(15, 15, '<rect x="2" y="3.5" width="12" height="9" rx="1.6" fill="none" stroke="#79c0ff" stroke-width="1.3"/><path d="M2.6 4.5L8 8.6l5.4-4.1" fill="none" stroke="#79c0ff" stroke-width="1.3" stroke-linecap="round"/>', '0 0 16 16'),
    add_friend: svgIcon(15, 15, '<circle cx="6.2" cy="5.2" r="2.4" fill="rgba(111,221,139,0.16)" stroke="#6fdd8b" stroke-width="1.3"/><path d="M2 13c.5-2.3 2-3.6 4.2-3.6 1.5 0 2.7.6 3.5 1.7" fill="none" stroke="#6fdd8b" stroke-width="1.3" stroke-linecap="round"/><path d="M12.2 6.5v4.2M10.1 8.6h4.2" fill="none" stroke="#6fdd8b" stroke-width="1.4" stroke-linecap="round"/>', '0 0 16 16'),
    menu_down: svgIcon(12, 12, '<path d="M3 4.5L6 7.5L9 4.5" fill="none" stroke="#8c97ac" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'),
    pin_global: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(248,113,113,0.16)" stroke="#f87171" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#f87171"/>'),
    pin_cate: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#fbbf24"/>'),
    pin_board: svgIcon(18, 18, '<rect x="1" y="1" width="16" height="16" rx="4.5" fill="rgba(96,165,250,0.16)" stroke="#60a5fa" stroke-width="1.1"/><path d="M9 4.2L12.8 8H10.3v5.2H7.7V8H5.2L9 4.2z" fill="#60a5fa"/>'),
    topic_hot: svgIcon(18, 18, '<path d="M9.6 2.5c.3 2.1-1.3 3.4-1.3 5 0 .8.6 1.4 1.3 1.4.9 0 1.5-.8 1.7-1.9 1.6 1.2 2.5 2.8 2.5 4.7a4.8 4.8 0 1 1-9.6 0c0-2.6 1.8-5.1 4.2-7.6.4-.4 1-.6 1.2-1.6z" fill="rgba(251,146,60,0.22)" stroke="#fb923c" stroke-width="1.3" stroke-linejoin="round"/>'),
    topic_new: svgIcon(18, 18, '<path d="M4.5 3h6.2L14 6.3V15a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="rgba(96,165,250,0.15)" stroke="#60a5fa" stroke-width="1.3" stroke-linejoin="round"/><line x1="6.3" y1="9" x2="11.5" y2="9" stroke="#93c5fd" stroke-width="1.3" stroke-linecap="round"/><line x1="6.3" y1="12" x2="10" y2="12" stroke="#93c5fd" stroke-width="1.3" stroke-linecap="round"/>'),
    topic_old: svgIcon(18, 18, '<path d="M4.5 3h6.2L14 6.3V15a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" fill="none" stroke="#6b7a94" stroke-width="1.3" stroke-linejoin="round"/><line x1="6.3" y1="9" x2="11.5" y2="9" stroke="#6b7a94" stroke-width="1.3" stroke-linecap="round"/><line x1="6.3" y1="12" x2="10" y2="12" stroke="#6b7a94" stroke-width="1.3" stroke-linecap="round"/>'),
    topic_lock: svgIcon(18, 18, '<rect x="4" y="8.2" width="10" height="7" rx="1.8" fill="rgba(210,153,88,0.18)" stroke="#d29958" stroke-width="1.3"/><path d="M6.2 8.2V6a2.8 2.8 0 0 1 5.6 0v2.2" fill="none" stroke="#d29958" stroke-width="1.3"/>'),
    vote: svgIcon(18, 18, '<rect x="3" y="9" width="3" height="6" rx="1" fill="#a78bfa"/><rect x="7.5" y="4" width="3" height="11" rx="1" fill="#c4b5fd"/><rect x="12" y="7" width="3" height="8" rx="1" fill="#8b5cf6"/>'),
    reward: svgIcon(18, 18, '<circle cx="9" cy="9" r="7.2" fill="rgba(251,191,36,0.16)" stroke="#fbbf24" stroke-width="1.3"/><rect x="6.6" y="6.6" width="4.8" height="4.8" rx="0.9" fill="none" stroke="#fde68a" stroke-width="1.3"/>'),
    reward_done: svgIcon(18, 18, '<circle cx="9" cy="9" r="7.2" fill="rgba(52,211,153,0.16)" stroke="#34d399" stroke-width="1.3"/><path d="M5.8 9.2l2.1 2.2 4.3-4.5" fill="none" stroke="#6ee7b7" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
    digest: svgIcon(16, 16, '<path d="M8 1.8l1.8 3.7 4.1.6-3 2.9.7 4.1L8 11.2l-3.6 1.9.7-4.1-3-2.9 4.1-.6L8 1.8z" fill="rgba(251,191,36,0.25)" stroke="#fbbf24" stroke-width="1.2" stroke-linejoin="round"/>'),
    img_att: svgIcon(15, 15, '<rect x="2" y="3" width="12" height="10" rx="1.8" fill="none" stroke="#38bdf8" stroke-width="1.3"/><circle cx="5.5" cy="6.2" r="1.2" fill="#38bdf8"/><path d="M3.2 11.5l3-3.2 2.2 2.1 2-2.2 2.4 3.3" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-linejoin="round"/>', '0 0 16 16'),
    zip_att: svgIcon(15, 15, '<path d="M4 2h5.5L13 5.5V13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z" fill="rgba(242,166,90,0.14)" stroke="#f2a65a" stroke-width="1.3" stroke-linejoin="round"/><path d="M7.5 4.5h1.2M7.5 6.8h1.2M7.5 9.1h1.2" stroke="#f2a65a" stroke-width="1.5" stroke-linecap="round"/>', '0 0 16 16'),
    badge_new: svgIcon(26, 13, '<rect x="0.5" y="0.5" width="25" height="12" rx="3.5" fill="rgba(56,189,248,0.18)" stroke="#38bdf8" stroke-width="0.9"/><text x="13" y="9.2" text-anchor="middle" font-family="system-ui,sans-serif" font-size="7.5" font-weight="700" fill="#7dd3fc">NEW</text>'),
    multipage: svgIcon(14, 14, '<rect x="2.5" y="4.5" width="8.5" height="9" rx="1.3" fill="none" stroke="#7d8da8" stroke-width="1.2"/><path d="M5.5 4.5V3.2A1.2 1.2 0 0 1 6.7 2h6.1A1.2 1.2 0 0 1 14 3.2v7.6a1.2 1.2 0 0 1-1.2 1.2H11" fill="none" stroke="#7d8da8" stroke-width="1.2"/>', '0 0 16 16'),
    btn_post: svgIcon(76, 28, '<rect x="0.75" y="0.75" width="74.5" height="26.5" rx="6" fill="#2459c9" stroke="#356ad8" stroke-width="1"/><path d="M16 14h8M20 10v8" stroke="#e2e8f4" stroke-width="1.8" stroke-linecap="round"/><text x="47" y="18" text-anchor="middle" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif" font-size="12" font-weight="600" fill="#e2e8f4">发新帖</text>'),
    btn_reply: svgIcon(68, 28, '<rect x="0.75" y="0.75" width="66.5" height="26.5" rx="6" fill="#1e293b" stroke="#356ad8" stroke-width="1"/><path d="M17 11.5L13 15l4 3.5M13.5 15h6.5a3 3 0 0 1 3 3v1" fill="none" stroke="#8fbcf5" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><text x="44" y="18" text-anchor="middle" font-family="-apple-system,PingFang SC,Microsoft YaHei,sans-serif" font-size="12" font-weight="600" fill="#cfd8e6">回复</text>'),
    avatar_fallback: svgIcon(120, 120, '<rect width="120" height="120" rx="10" fill="#181f2c"/><circle cx="60" cy="46" r="20" fill="#2c374b"/><path d="M26 102c4-21 18-32 34-32s30 11 34 32" fill="#2c374b"/>'),
    wall_no_cover: svgIcon(180, 180, '<rect x="52" y="48" width="76" height="58" rx="9" fill="none" stroke="#364156" stroke-width="4"/><circle cx="74" cy="68" r="7" fill="#364156"/><path d="M58 100l20-20 15 15 11-11 18 16" fill="none" stroke="#364156" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><text x="90" y="132" text-anchor="middle" fill="#52607a" font-family="sans-serif" font-size="13">暂无预览</text>'),
    img_broken: svgIcon(16, 16, '<rect x="1.5" y="2.5" width="13" height="11" rx="2" fill="none" stroke="#8c97ac" stroke-width="1.3"/><circle cx="5.5" cy="6" r="1.1" fill="#8c97ac"/><path d="M2.5 11.5l3-3.2 2 2 2.2-2.4 3.8 3.6" fill="none" stroke="#8c97ac" stroke-width="1.2" stroke-linejoin="round"/><line x1="2.2" y1="13.5" x2="13.8" y2="2.5" stroke="#ff7b72" stroke-width="1.3" stroke-linecap="round"/>'),
    resize_up: svgIcon(14, 14, '<path d="M3.5 9L7 5.5L10.5 9" fill="none" stroke="#b6c0cf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><line x1="4" y1="3.5" x2="10" y2="3.5" stroke="#838fa3" stroke-width="1.3" stroke-linecap="round"/>'),
    resize_down: svgIcon(14, 14, '<path d="M3.5 5L7 8.5L10.5 5" fill="none" stroke="#b6c0cf" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><line x1="4" y1="10.5" x2="10" y2="10.5" stroke="#838fa3" stroke-width="1.3" stroke-linecap="round"/>')
};

function buildCssIconRules() {
    const P = 'html[data-sp-dark="1"][data-sp-icons="1"]';
    const r = (sel, key, w, h) =>
        `${P} ${sel}{content:url("${ICON_SVGS[key]}")!important;width:${w}px!important;height:${h}px!important;vertical-align:middle!important;background:transparent!important;border:0!important;box-shadow:none!important;filter:none!important}`;
    return [
        r('img[src$="colorImagination/old.gif"]', 'forum_old', 34, 34),
        r('img[src$="colorImagination/new.gif"]', 'forum_new', 34, 34),
        r('img[src$="colorImagination/lock.gif"]', 'forum_lock', 34, 34),
        r('img[src$="colorImagination/link.gif"]', 'forum_link', 34, 34),
        r('img[src$="/group/3.gif"]', 'group_admin', 16, 16),
        r('img[src$="/group/4.gif"]', 'group_super', 16, 16),
        r('img[src$="/group/5.gif"]', 'group_mod', 16, 16),
        r('img[src$="/group/6.gif"]', 'group_member', 16, 16),
        r('img[src$="cate_fold.gif"]', 'cate_fold', 16, 16),
        r('img[src$="cate_open.gif"]', 'cate_open', 16, 16),
        r('img[src$="no-shortmail.gif"],img[src$="shortmail.gif"],img[src$="mail-icon.gif"]', 'pm', 15, 15),
        r('img[src$="u-adf.gif"]', 'add_friend', 15, 15),
        r('img[src$="infobox-edit.gif"]', 'edit', 14, 14),
        r('img[src$="menu-down.gif"]', 'menu_down', 12, 12),
        r('img[src$="home.gif"],img[src$="home-old.gif"],img[src$="home.png"]', 'home', 15, 15),
        r('img[src$="/thread/anc.gif"]', 'notice', 16, 16),
        r('img[src$="/thread/topiclock.gif"],img[src$="/thread/topicclose.gif"],img[src$="/thread/votelock.gif"],img[src$="/thread/rewardlock.gif"]', 'topic_lock', 18, 18),
        r('img[src$="/thread/topichot.gif"]', 'topic_hot', 18, 18),
        r('img[src$="/thread/topicnew.gif"]', 'topic_new', 18, 18),
        r('img[src$="/thread/topicold.gif"],img[src$="/thread/topic.gif"]', 'topic_old', 18, 18),
        r('img[src$="/thread/vote.gif"]', 'vote', 18, 18),
        r('img[src$="/thread/reward.gif"],img[src$="/thread/reward0.gif"],img[src$="/thread/reward1.gif"],img[src$="/thread/reward_1.gif"]', 'reward', 18, 18),
        r('img[src$="/thread/reward2.gif"],img[src$="/thread/reward_2.gif"],img[src$="/thread/rewarded.gif"],img[src$="/thread/rewardover.gif"]', 'reward_done', 18, 18),
        r('img[src$="/file/headtopic_3.gif"]', 'pin_global', 18, 18),
        r('img[src$="/file/headtopic_2.gif"]', 'pin_cate', 18, 18),
        r('img[src$="/file/headtopic_1.gif"],img[src$="/file/headtopic.gif"]', 'pin_board', 18, 18),
        r('img[src$="/file/digest_1.gif"],img[src$="/file/digest_2.gif"],img[src$="/file/digest_3.gif"]', 'digest', 16, 16),
        r('img[src$="/file/img.gif"]', 'img_att', 15, 15),
        r('img[src$="/file/zip.gif"]', 'zip_att', 15, 15),
        r('img[src$="/file/new.gif"]', 'badge_new', 26, 13),
        r('img[src$="/file/multipage.gif"]', 'multipage', 14, 14),
        r('img[src$="colorImagination/post.png"],img[id^="td_post"]', 'btn_post', 76, 28),
        r('img[src$="colorImagination/reply.png"]', 'btn_reply', 68, 28),
        r('img[src$="c_editor/resize_0.gif"]', 'resize_up', 14, 14),
        r('img[src$="c_editor/resize_1.gif"]', 'resize_down', 14, 14)
    ].join('\n');
}
