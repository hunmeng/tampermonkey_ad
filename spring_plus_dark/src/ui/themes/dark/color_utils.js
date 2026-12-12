function parseColor(str) {
    if (!str || typeof str !== 'string') return null;
    const s = str.trim().toLowerCase();
    if (!s || s === 'inherit' || s === 'initial' || s === 'unset' || s === 'currentcolor') return null;
    if (NAMED_COLORS[s]) {
        const c = NAMED_COLORS[s];
        return { r: c[0], g: c[1], b: c[2], a: c[3] };
    }
    if (s[0] === '#') {
        const hex = s.slice(1);
        if (hex.length === 3 || hex.length === 4) {
            const r = parseInt(hex[0] + hex[0], 16);
            const g = parseInt(hex[1] + hex[1], 16);
            const b = parseInt(hex[2] + hex[2], 16);
            const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
            if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b, a };
        } else if (hex.length === 6 || hex.length === 8) {
            const r = parseInt(hex.slice(0, 2), 16);
            const g = parseInt(hex.slice(2, 4), 16);
            const b = parseInt(hex.slice(4, 6), 16);
            const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
            if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return { r, g, b, a };
        }
        return null;
    }
    const m = s.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
    if (m) {
        const r = Math.min(255, Math.max(0, Math.round(parseFloat(m[1]))));
        const g = Math.min(255, Math.max(0, Math.round(parseFloat(m[2]))));
        const b = Math.min(255, Math.max(0, Math.round(parseFloat(m[3]))));
        let a = 1;
        if (m[4] !== undefined) {
            a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
            a = Math.min(1, Math.max(0, Number.isNaN(a) ? 1 : a));
        }
        return { r, g, b, a };
    }
    return null;
}

function relativeLuminance(c) {
    const toLin = (v) => {
        const n = v / 255;
        return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(c.r) + 0.7152 * toLin(c.g) + 0.0722 * toLin(c.b);
}

function rgbToHsl(c) {
    const r = c.r / 255, g = c.g / 255, b = c.b / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
        else if (max === g) h = ((b - r) / d + 2) * 60;
        else h = ((r - g) / d + 4) * 60;
    }
    return { h, s, l };
}

function brightenDarkTextColor(c) {
    const { h, s } = rgbToHsl(c);
    if (s < 0.14) return null;
    const targetS = Math.round(Math.min(78, Math.max(48, s * 100)));
    const targetL = (h >= 210 && h <= 290) ? 68 : 64;
    return `hsl(${Math.round(h)}, ${targetS}%, ${targetL}%)`;
}
