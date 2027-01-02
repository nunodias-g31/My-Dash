// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026-2027 Nuno Dias (My Dash, My Tube)
'use strict';
/**
 * O aspeto do My Dash no My Tube: as mesmas cores, a barra de separadores em cima e os botões acesos por baixo.
 *   C = palette('md_pulso')            as cores das páginas (o mesmo objeto muda com apply(C, tema))
 *   face(cv, C, x, y, w, h, { on, main, focus, r })   o fundo de um botão
 *   bar(cv, C, { tabs, sel, focus, x, w, h, right })  os separadores; cada um { key, label, run }
 */
const hex = (c) => '#' + c.map((n) => ('0' + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2)).join('');
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), W1 = [1, 1, 1], BASE = [0.016, 0.021, 0.030];
/* nome, cor viva, segunda cor, fundo: as de apps/my_dash/menu_skins.js */
const THEMES = {
    md_pulso: ['My Dash', [0.10, 0.66, 1], [0.52, 0.36, 1]], md_racing: ['Racing', [0.95, 0.13, 0.16], [1, 0.48, 0.16], [0.022, 0.018, 0.020]], md_eletrico: ['Electric', [0.08, 0.84, 0.62], [0.16, 0.70, 1], [0.012, 0.026, 0.026]],
    md_cobre: ['Copper', [0.95, 0.52, 0.22], [1, 0.76, 0.36], [0.026, 0.021, 0.018]], md_neon: ['Neon', [0.94, 0.24, 0.66], [0.24, 0.84, 1], [0.026, 0.014, 0.036]], md_titanio: ['Titanium', [0.52, 0.60, 0.72], [0.42, 0.66, 0.92], [0.022, 0.024, 0.028]],
};
function palette(id) {
    const q = THEMES[id] || THEMES.md_pulso, a = q[1], g = q[3] || BASE, up = (k, t) => hex(mix(mix(g, W1, k), a, t || 0));
    return { bg: hex(g), card: up(0.075, 0.035), ph: up(0.09, 0.04), edge: up(0.16, 0.07), text: '#f4f7fb', dim: up(0.60, 0.03), red: hex(a), cyan: '#ffffff', amber: '#ffd36b', a2: hex(q[2]), lift: up(0.14, 0.08) };
}
const apply = (C, id) => Object.assign(C, palette(id));
const LIT = { literal: true, font: 'label' }, LITB = { literal: true, font: 'bold' };

/* aceso por baixo, na cor do tema; com o comando em cima, um aro branco */
function face(cv, C, x, y, w, h, o) {
    const r = o.r === undefined ? 8 : o.r, c = C.red;
    if (o.on) { cv.roundRect(x - 3, y - 3, w + 6, h + 6, r + 3, c + '30'); cv.roundRect(x, y, w, h, r, C.bg); cv.gradientRect(x + 1, y + 1, w - 2, h - 2, [[0, c + '30'], [1, c + 'a8']]); cv.strokeRoundRect(x, y, w, h, r, 2, c); } else {
        cv.roundRect(x, y, w, h, r, o.main ? C.lift : C.card); cv.strokeRoundRect(x, y, w, h, r, 1.5, C.edge);
    }
    if (o.focus) { cv.roundRect(x, y, w, h, r, '#ffffff2e'); cv.strokeRoundRect(x - 3, y - 3, w + 6, h + 6, r + 3, 3, '#ffffff'); }
}

/* uma tecla do leitor: o botão do My Dash, a deixar ver o vídeo por baixo; solid é a principal (Play) */
function key(cv, C, x, y, w, h, o) {
    if (o.solid || o.on) return face(cv, C, x, y, w, h, { on: true, focus: o.focus, r: o.r === undefined ? 10 : o.r });
    const r = o.r === undefined ? 10 : o.r; cv.roundRect(x, y, w, h, r, C.card + 'd0'); cv.gradientRect(x + 2, y + h * 0.55, w - 4, h * 0.45 - 3, [[0, C.red + '00'], [1, C.red + '38']]); cv.strokeRoundRect(x, y, w, h, r, 1.5, '#ffffff38');
    if (o.focus) { cv.roundRect(x, y, w, h, r, '#ffffff2e'); cv.strokeRoundRect(x - 3, y - 3, w + 6, h + 6, r + 3, 3, '#ffffff'); }
    return undefined;
}

/*
 * O carregamento: o velocímetro de lâminas da skin Turbina (apps/my_dash/panels.js). As lâminas acendem-se até p (0..1),
 * a da frente brilha, e um reflexo anda à volta enquanto se espera. t em segundos.
 */
const SWEEP = 4.9, BLADES = 48, rgb = (c) => [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16) / 255);
function turbine(cv, C, cx, cy, R, p, t, o) {
    const R0 = R * 0.62, A = rgb(C.red), at = (a, r) => [cx + Math.sin(a) * r, cy - Math.cos(a) * r], deg = (a) => a * 180 / Math.PI, w = SWEEP / BLADES * 0.66, q = Math.max(0, Math.min(1, p));
    cv.circle(cx, cy, R + 14, C.bg + 'e0'); cv.arc(cx, cy, R + 9, R + 10.5, deg(-SWEEP / 2), deg(SWEEP / 2), '#ffffff24');
    for (let i = 0; i < BLADES; i++) {
        const f = (i + 0.5) / BLADES, a = (f - 0.5) * SWEEP, on = f <= q, lead = on ? Math.max(0, 1 - (q - f) * 9) : 0, spin = Math.pow(0.5 + 0.5 * Math.cos(a * 3 - t * 2.6), 10);
        const base = on ? mix(A.map((v) => v * (0.34 + 0.5 * f / Math.max(q, 0.02))), [0.85, 0.95, 1], 0.55 * lead + 0.16 * spin) : mix([0.085, 0.10, 0.125], W1, 0.16 * spin);
        // curva: a ponta fica atrás do pé, como na Turbina
        for (let k = 0; k < 2; k++) {
            const r1 = R0 + (R - R0) * k / 2, r2 = R0 + (R - R0) * (k + 1) / 2, s1 = a - 0.30 * k / 2, s2 = a - 0.30 * (k + 1) / 2, c = hex(base.map((v) => v * (k ? 1 : 0.62)));
            cv.quad([at(s1 - w / 2, r1), at(s1 + w / 2, r1), at(s2 + w / 2, r2), at(s2 - w / 2, r2)], c);
        }
    }
    if (q > 0.004) cv.arc(cx, cy, R + 8, R + 12, deg(-SWEEP / 2), deg(-SWEEP / 2 + SWEEP * q), C.red, { round: true });
    cv.circle(cx, cy, R0 - 5, C.bg); cv.arc(cx, cy, R0 - 6.5, R0 - 5, 0, 360, '#ffffff38');
    const size = Math.round(R * 0.44), n = String(Math.round(q * 100)), tw = cv.textWidth(n, size, { literal: true, font: 'num' }), uw = cv.textWidth('%', size * 0.45, LIT);
    if (o && o.text === false) return; cv.text(n, cx - (tw + uw + 4) / 2, cy + size * 0.35, size, C.text, { literal: true, font: 'num' }); cv.text('%', cx - (tw + uw + 4) / 2 + tw + 4, cy + size * 0.35, size * 0.45, C.dim, LIT);
}

function bar(cv, C, o) {
    const H = o.h, x1 = o.x + o.w; cv.fillRect(0, 0, x1 + 200, H, C.bg); cv.fillRect(0, 0, x1 + 200, H, '#ffffff0a'); cv.fillRect(0, H - 2, x1 + 200, 2, C.edge);
    // (long names, in some languages: closer together, then smaller)
    let x = o.x, size = 25, pad = 30; const wide = () => o.tabs.reduce((n, t) => n + cv.textWidth(t.label, size, LITB) + 2 * pad + 1, 0), room = o.w - 130;
    while (wide() > room && (pad > 12 || size > 18)) { if (pad > 12) pad -= 2; else size -= 1; }
    o.tabs.forEach((t, i) => {
        const on = t.key === o.sel, w = Math.round(cv.textWidth(t.label, size, LITB)) + 2 * pad, f = o.focus === t.key;
        if (on) { cv.gradientRect(x, 0, w, H - 2, [[0, C.red + '00'], [1, C.red + '70']]); cv.roundRect(x + w / 2 - 26, H - 7, 52, 4, 2, C.red); }
        if (f) { cv.roundRect(x + 4, 5, w - 8, H - 12, 8, '#ffffff2e'); cv.strokeRoundRect(x + 4, 5, w - 8, H - 12, 8, 3, '#ffffff'); }
        cv.text(t.label, x + w / 2, H / 2 + 9, size, on || f ? C.text : C.dim, { literal: true, font: on ? 'bold' : 'label', align: 'center' });
        if (i < o.tabs.length - 1) cv.fillRect(x + w, 16, 1, H - 32, '#ffffff1f');
        if (cv.own) cv.target(x, 0, w, H, t.run, t.key, 8);
        x += w + 1;
    });
    return x;
}
module.exports = { THEMES, palette, apply, face, key, turbine, bar, LIT, LITB };
