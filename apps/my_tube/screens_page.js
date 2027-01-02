// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2027 Nuno Dias (My Tube)
'use strict';
/**
 * The picture on the instrument cluster and the head-up display: where it goes, and the page that sets it. It is drawn
 * over any skin or HUD while a video is in use, and ONLY WHILE PARKED (the service holds to that by itself too).
 *   PLACES          size in % of the screen, x / y from its middle, soft: the edges' fade (px), black: hide the rest
 *   want(get, t)    the place the service draws in ({x, y, w, h, soft, black}), or null: off
 *   page({...})     draw(cv) for mode 'screens'
 */
const Look = require('./look'), { LIT, LITB } = Look;
const S = { panel: [1920, 720], hud: [800, 480] }, DEF = { panel: { size: 80, x: 0, y: 62, soft: 0, black: true }, hud: { size: 70, x: 0, y: 0, soft: 0, black: true } };
const KEY = { panel: 'show_cluster', hud: 'show_hud' }, LIM = { size: [20, 100], soft: [0, 120] }, clampTo = (v, a, b) => Math.max(a, Math.min(b, v));
const read = (get, t) => Object.assign({}, DEF[t], (get('screens') || {})[t]);
function rect(t, q) { const W = S[t][0], H = S[t][1], w = Math.round(W * q.size / 100), h = Math.round(H * q.size / 100); return { x: Math.round(clampTo((W - w) / 2 + q.x, 0, W - w)), y: Math.round(clampTo((H - h) / 2 + q.y, 0, H - h)), w, h, soft: q.soft, black: !!q.black }; }
const want = (get, t) => (get(KEY[t]) === true ? rect(t, read(get, t)) : null);

/* the arrows and the middle, drawn: the car's letters have none */
const head = (dx, dy) => (cv, x, y, c) => cv.quad([[x + 10 * dx, y + 10 * dy], [x - 7 * dx + 11 * dy, y - 7 * dy + 11 * dx], [x - 7 * dx - 11 * dy, y - 7 * dy - 11 * dx], [x + 10 * dx, y + 10 * dy]], c);
const GLYPH = { '▲': head(0, -1), '▼': head(0, 1), '◀': head(-1, 0), '▶': head(1, 0), '•': (cv, x, y, c) => { cv.circle(x, y, 4, c); cv.arc(x, y, 9, 11.5, 0, 360, c); } };

function page(o) {
    const { C, t, W, H, settings } = o, get = (k) => settings.get(k);
    const save = (k, p) => { const all = Object.assign({}, get('screens')), q = Object.assign(read(get, k), p); q.size = clampTo(q.size, LIM.size[0], LIM.size[1]); q.soft = clampTo(q.soft, LIM.soft[0], LIM.soft[1]); const r = rect(k, q); q.x = r.x - Math.round((S[k][0] - r.w) / 2); q.y = r.y - Math.round((S[k][1] - r.h) / 2); all[k] = q; settings.set('screens', all); };
    return function draw(cv) {
        const X0 = o.X0, gap = 44, colW = Math.floor((W - X0 - 36 - gap) / 2), f = (k) => o.focus() === k, TOP = o.TOP;
        const btn = (x, y, w, h, label, key, run, on) => { Look.face(cv, C, x, y, w, h, { on, focus: f(key) }); if (GLYPH[label]) GLYPH[label](cv, x + w / 2, y + h / 2, C.text); else cv.text(o.fit(cv, label, 23, w - 14, LITB), x + w / 2, y + h / 2 + 8, 23, C.text, { literal: true, font: 'bold', align: 'center' }); cv.target(x, y, w, h, run, key, 8); };
        btn(X0, TOP + 10, 60, 46, '<', 'scr:back', o.back); cv.text(t('Cluster and HUD'), X0 + 80, TOP + 42, 30, C.text, LITB);
        cv.text(t('Only while parked, over any skin or HUD'), X0 + 80 + cv.textWidth(t('Cluster and HUD'), 30, LITB) + 22, TOP + 42, 22, C.dim, LIT);
        ['panel', 'hud'].forEach((k, n) => {
            const x = X0 + n * (colW + gap), q = read(get, k), r = rect(k, q), on = get(KEY[k]) === true; let y = TOP + 74;
            // the screen in small: where the picture lies
            const ph = 190, pk = ph / S[k][1], pw = S[k][0] * pk, sc = Math.min(r.w / 16, r.h / 9), vw = 16 * sc, vh = 9 * sc, vx = x + (r.x + (r.w - vw) / 2) * pk, vy = y + (r.y + (r.h - vh) / 2) * pk;
            cv.roundRect(x, y, pw, ph, 10, '#000000'); cv.strokeRoundRect(x, y, pw, ph, 10, 1.5, C.edge);
            if (!q.black) { if (k === 'panel') [0.2, 0.8].forEach((c) => cv.arc(x + pw * c, y + ph / 2, 52, 56, 0, 360, C.edge)); else cv.text('120', x + 30, y + ph / 2 + 12, 34, C.edge, LITB); }
            cv.roundRect(vx, vy, vw * pk, vh * pk, 4, on ? C.red + '55' : C.card); cv.strokeRoundRect(vx, vy, vw * pk, vh * pk, 4, 2, on ? C.red : C.edge); o.play(cv, vx + vw * pk / 2, vy + vh * pk / 2, Math.min(46, vh * pk * 0.5), on ? C.text : C.dim);
            // beside it: on / off, and where
            const bx = x + pw + 18, bw = x + colW - bx;
            btn(bx, y, bw, 52, t(k === 'panel' ? 'Cluster' : 'HUD') + ': ' + t(on ? 'on' : 'off'), 'scr:' + k + ':on', () => settings.set(KEY[k], !on), on);
            const st = k === 'panel' ? 20 : 10, aw = Math.floor((bw - 20) / 3), ay = y + 66, ah = 38, mv = (dx, dy) => () => save(k, { x: q.x + dx * st, y: q.y + dy * st });
            btn(bx + aw + 10, ay, aw, ah, '▲', 'scr:' + k + ':up', mv(0, -1)); btn(bx, ay + ah + 6, aw, ah, '◀', 'scr:' + k + ':left', mv(-1, 0)); btn(bx + aw + 10, ay + ah + 6, aw, ah, '•', 'scr:' + k + ':mid', () => save(k, { x: 0, y: 0 })); btn(bx + 2 * (aw + 10), ay + ah + 6, aw, ah, '▶', 'scr:' + k + ':right', mv(1, 0)); btn(bx + aw + 10, ay + 2 * (ah + 6), aw, ah, '▼', 'scr:' + k + ':down', mv(0, 1));
            y += ph + 22;
            const step = (label, val, key, dn, up) => { cv.text(o.fit(cv, label, 25, colW - 270, LIT), x, y + 33, 25, C.text, LIT); const sx = x + colW - 250; btn(sx, y, 62, 48, '-', 'scr:' + k + ':' + key + '-', dn); cv.text(val, sx + 125, y + 33, 25, C.text, { literal: true, font: 'bold', align: 'center' }); btn(sx + 188, y, 62, 48, '+', 'scr:' + k + ':' + key + '+', up); y += 58; };
            step(t('Size'), q.size + ' %', 'size', () => save(k, { size: q.size - 5 }), () => save(k, { size: q.size + 5 }));
            step(t('Edge fade'), q.soft + ' px', 'soft', () => save(k, { soft: q.soft - 10 }), () => save(k, { soft: q.soft + 10 }));
            btn(x, y + 2, Math.floor(colW * 0.62), 48, t('Hide everything else'), 'scr:' + k + ':black', () => save(k, { black: !q.black }), q.black);
            btn(x + Math.floor(colW * 0.62) + 14, y + 2, colW - Math.floor(colW * 0.62) - 14, 48, t('Reset'), 'scr:' + k + ':reset', () => { const a = Object.assign({}, get('screens')); delete a[k]; settings.set('screens', a); });
        });
        return undefined;
    };
}
module.exports = { DEF, KEY, read, rect, want, page };
