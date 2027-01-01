// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/*
 * Two badges in every theme (1.42.0): the cruise control or speed limiter with its set speed (i_cc), and a hybrid's high-voltage battery (i_hv). One layer each, icon and writing in one shader
 * (the renderer has 64 an app; M SPORT, M ROAD and PINK RACER ANYA had two left), off as long as the car gives nothing for it: then it costs nothing.
 * Our own drawings, not BMW's lamps: those stay BMW's.
 *
 * A theme (AT): f its font, h and hh the writing's size, plate: a dark ground under it, ink its colour; cc, hv: [left, middle], in the panel's pixels. one: one colour for all (a theme of one ink). how: the battery's gauge (GAUGE), ca, cb its colours; lim: a short word for the limiter.
 * w: the first one no wider than that (BMW's parking brake lamp, x 1838 to 1908, y 201 to 274, is free in every theme).
 * under: the ACC view's opening is there: both make room for BMW's own picture.
 * CAMERA (1.48.1, a customer's photo of M ROAD, 2026-12-30): the driver camera of a car with Driving Assistant Professional stands before the panel's top middle, x 735 to 1180 down to y 131
 * as seen there: no badge under it, wherever it is fitted.
 */
const CAMERA = { x0: 735, x1: 1180, y: 131 };
const AT = {
    msport: { f: 'mstext', h: 42, hh: 36, ink: [0.97, 0.98, 1], cc: [1630, 236], hv: [1578, 324], w: 200, ca: [0.05, 0.42, 0.95], cb: [0.38, 0.80, 1] },
    mroad: { f: 'mstext', h: 42, hh: 34, ink: [0.97, 0.98, 1], cc: [470, 104], hv: [1200, 104], ca: [0.05, 0.42, 0.95], cb: [0.38, 0.80, 1] },
    black_unit_01: { f: 'mstext', h: 42, hh: 34, ink: [0.95, 0.94, 0.91], cc: [526, 52], hv: [1216, 52], plate: 0.62, ca: [0.62, 0.08, 0.12], cb: [0.86, 0.16, 0.19] },
    pocket_racer: { f: 'pkfoot', h: 34, hh: 34, ink: [0.024, 0.149, 0.039], cc: [1276, 262], hv: [506, 262], one: true, lim: 'L', how: 'block', near: 4 },
    anya: { f: 'mstext', h: 42, hh: 34, ink: [1, 0.90, 0.97], cc: [776, 176], hv: [1000, 172], ca: [1, 0.16, 0.60], cb: [1, 0.58, 0.85] },
    id7_m: { f: 'idtext', h: 40, hh: 34, ink: [0.92, 0.94, 0.97], cc: [748, 214], hv: [950, 214], under: true, how: 'line', ca: [0.96, 0.97, 1], cb: [0.62, 0.64, 0.68] },
    neon_coast: { f: 'mstext', h: 42, hh: 34, ink: [1, 0.95, 1], cc: [456, 44], hv: [1256, 44], plate: 0.55, ca: [0.16, 0.86, 1], cb: [0.72, 0.38, 1] },
};
const GREEN = [0.20, 0.86, 0.36], GREY = [0.78, 0.82, 0.86], AMBER = [1, 0.66, 0.10], WARM = [1, 0.62, 0.16], LOW = 15;
const MOST = 64, BOX = 44, W = 330, H = 56;          // the icon's place (for writing of 34, as big as that), the layer
/* the heated steering wheel (1.45.0): ours, in the cruise control's layer, as M SPORT, M ROAD and ANYA have no layer left. p from its middle */
const HEAT = `    vec2 w = p - vec2(0.0, 7.0); float r = length(w), s = abs(r - 13.5) - 1.7; s = min(s, r - 4.2); s = min(s, max(abs(w.y + 0.5) - 1.6, r - 13.5)); s = min(s, max(max(abs(w.x) - 1.7, -w.y), r - 13.5));
    float t = p.y + 17.0, x = abs(p.x) < 4.5 ? p.x : abs(p.x) - 9.0; s = min(s, max(abs(x - 1.7 * sin(t * 0.62)) - 1.3, abs(t) - 5.5));
    return aa(s);`;
/* one shader for both badges. p: from the icon's middle. u_i: x 1 on, 0 waiting, 2 the battery; y what (0 cruise control, 1 the same with the distance kept, 2 the limiter), or the battery's level; z 1: it is being charged */
const RING = `    float r = length(p - vec2(0.0, 2.0)), a = atan(p.x, 2.0 - p.y), s = abs(r - 14.0) - 1.5; s = max(s, (abs(a) - 2.25) * r);
    vec2 n = vec2(0.643, -0.766); vec2 q = p - vec2(0.0, 2.0); float t = clamp(dot(q, n), 0.0, 9.5); s = min(s, length(q - n * t) - 1.5);
    vec2 m = q - n * 18.5; vec2 e = vec2(dot(m, n), dot(m, vec2(-n.y, n.x)));
    if (u_i.y < 1.5) s = min(s, max(abs(e.y) * 0.85 - e.x * 0.5 - 2.4, e.x - 3.0)); else s = min(s, max(abs(e.x) - 1.5, abs(e.y) - 6.0));
    if (u_i.y > 0.5 && u_i.y < 1.5) s = min(s, max(abs(abs(p.y - 17.0) - 0.0) - 1.3, abs(p.x) - 8.0));
    return vec4(u_ink, aa(s) * mix(0.5, 1.0, u_i.x));`;
/* The battery's gauge (1.43.0, the owner's word: a design for a car, in each theme's own style): a high-voltage flash and the writing, under them the charge along the whole width.
 * slant: ten leaning cells, as the themes' own bars; line: ID7 M's thin scale with its ticks and a pointer; block: POCKET RACER's square pixels. p: the layer's pixels; u_ca, u_cb: the charge's colours, left and right */
const X0 = 12, BAR = 230, TEXT = 38;
const FLASH = `    vec2 b = p - vec2(${X0 + 9}.0, 18.0); b.x += b.y * 0.42;
    float l = min(max(abs(b.x + 1.0 - (b.y + 6.0) * 0.12) - 3.6 - (b.y + 12.0) * -0.10, abs(b.y + 5.5) - 7.0), max(abs(b.x - 1.6 + (b.y - 6.0) * 0.1) - 3.4 + (b.y + 1.0) * 0.19, abs(b.y - 6.0) - 7.0));
    float x = (p.x - ${X0}.0) / ${BAR}.0; vec3 c = mix(u_ca, u_cb, sat(x)); float a = 0.0;`;
const GAUGE = {
    slant: `    float y = p.y - 46.0, f = (p.x + y * 0.6 - ${X0 + 3}.0) / ${((BAR - 6) / 10).toFixed(2)}, n = floor(f), d = max((abs(fract(f) - 0.5) - 0.5) * ${((BAR - 6) / 10).toFixed(2)} + 1.9, abs(y) - 5.5), in_ = step(0.0, n) * step(n, 9.5), v = u_i.y * 10.0 - n;
    float lit = step(0.05, v), next = step(-0.95, v) * (1.0 - lit) * u_i.z; vec3 k = mix(vec3(0.24, 0.27, 0.32), c * (1.06 - 0.02 * abs(y)), max(lit, next * 0.55)); a = aa(d) * in_ * mix(0.85, 1.0, lit); c = k;
    float g = lit * in_ * 0.30 * exp(-max(d, 0.0) / 3.0); a = max(a, g);`,
    line: `    float y = p.y - 47.0, q = clamp(x, 0.0, 1.0), in_ = aa(abs(p.x - ${X0 + BAR / 2}.0) - ${BAR / 2}.0), t = abs(fract(x * 4.0 + 0.5) - 0.5) * ${BAR / 4};
    float lit = aa((x - u_i.y) * ${BAR}.0); a = aa(abs(y) - 3.0) * in_; c = mix(vec3(0.30, 0.31, 0.33), mix(u_ca, u_cb, smoothstep(0.0, 1.0, abs(y) / 3.0)), lit); c = mix(c, vec3(0.86, 0.11, 0.13), aa((x - 0.15) * ${BAR}.0) * (1.0 - lit * 0.0));
    float tick = max(aa(t - 1.0) * aa(abs(y - 1.0) - 5.5), aa(min(p.x - ${X0}.0, ${X0 + BAR}.0 - p.x) - 1.5) * aa(abs(y - 1.0) - 5.5) * aa(abs(p.x - ${X0 + BAR / 2}.0) - ${BAR / 2}.0)); c = mix(c, vec3(0.80), tick); a = max(a, tick * aa(abs(p.x - ${X0 + BAR / 2}.0) - ${BAR / 2 + 1}.0));
    float m = aa(max(abs(p.x - ${X0}.0 - u_i.y * ${BAR}.0) - 2.0, abs(y) - 8.0)); c = mix(c, vec3(1.0), m); a = max(a, m);`,
    block: `    float y = p.y - 46.0, f = (p.x - ${X0}.0) / 14.0, n = floor(f), d = max((abs(fract(f) - 0.5) - 0.5) * 14.0 + 2.0, abs(y) - 6.0), in_ = step(0.0, n) * step(n, 9.5), lit = step(0.05, u_i.y * 10.0 - n);
    a = step(d, 0.0) * in_ * mix(step(-2.0, d), 1.0, lit); c = u_ca;`,
};
const CELL = (how) => FLASH + '\n' + GAUGE[how] + '\n    float s_ = ' + (how === 'block' ? 'step(l, 0.5)' : 'aa(l)') + '; vec3 h = u_i.z > 0.5 ? u_ink : ' + (how === 'block' ? 'u_ca' : 'u_cb') + '; return vec4(mix(c, h, s_), max(a, s_));';
/* the writing's shader with an icon left of it */
/* u_ik: how much bigger the icon; plate: how dark the ground under it, where a picture is (u_i.w: how wide) */
const icon = (fs, plate, how) => fs.replace(/void main\(\) *\{/, 'uniform vec4 u_i;\nuniform vec3 u_ink;\nuniform float u_ik;\nuniform vec3 u_ca;\nuniform vec3 u_cb;\nuniform vec4 u_h;\nfloat heat(vec2 p) {\n' + HEAT + '\n}\nvec4 ring(vec2 p) {\n' + RING + '\n}\nvec4 cell(vec2 p) {\n' + CELL(how) + '\n}\nvoid main1() {') + `
void main() {
    main1(); if (u_rev <= 0.0) return;
    vec4 t = gl_FragColor, q = vec4((v_uv * u_rect.zw - vec2(${(BOX / 2).toFixed(1)} * u_ik + 6.0, u_rect.w * 0.5)) / u_ik, 0.0, 0.0), i = u_i.x > 1.5 ? cell(v_uv * u_rect.zw) : ring(q.xy); out4(i.rgb, i.a * smoothstep(0.7, 0.86, u_rev)); if (u_i.x < -0.5) gl_FragColor = vec4(0.0); gl_FragColor += t * (1.0 - gl_FragColor.a); if (u_h.x > 0.0) { t = gl_FragColor; out4(u_h.yzw, heat((v_uv * u_rect.zw - vec2(u_h.x, u_rect.w * 0.5)) / u_ik) * smoothstep(0.7, 0.86, u_rev)); gl_FragColor += t * (1.0 - gl_FragColor.a); }${plate ? `
    vec2 b = abs(v_uv * u_rect.zw - vec2(u_i.w * 0.5, u_rect.w * 0.5)) - vec2(u_i.w * 0.5 - 24.0, u_rect.w * 0.5 - 26.0); t = gl_FragColor; out4(vec3(0.02, 0.02, 0.03), ${plate.toFixed(2)} * aa(length(max(b, 0.0)) - 23.0) * smoothstep(0.7, 0.86, u_rev)); gl_FragColor = t + gl_FragColor * (1.0 - t.a);` : ''}
}`;

/* all of a theme's (scene.js _build) */
function build(s, text) {
    const a = AT[s.o.theme]; if (!a) return;
    const one = (name, at, h) => { const k = h / 34; text(name, a.f, [at[0], at[1] - H / 2, Math.min(name === 'i_cc' && a.w || W, 1916 - at[0]), H], a.ink.concat(1), 'left', { n: 12, z: 9, at: 0.7, size: h, fine: name === 'i_hv' ? TEXT : Math.round(BOX * k) + 12, down: name === 'i_hv' ? Math.round(18 - h / 2) : Math.round((H - h) / 2), icon: (fs) => icon(fs, a.plate, a.how || 'slant') }); s._uni(name, 'u_ik', Math.round(k * 1000) / 1000); s.L[name].off = true; };
    // (a redline over 8250 has more figures on the scale: M SPORT, M ROAD and ANYA then have one layer left, over 8500 none. More than MOST, and the renderer refuses the whole theme)
    if (Object.keys(s.L).length < MOST) one('i_cc', a.cc, a.h); if (Object.keys(s.L).length < MOST) one('i_hv', a.hv, a.hh);
}
/* cc: { on: true, or false: ready, what: 'cc' 'acc' 'lim', set: in the shown unit or null }; hv: { soc, far: in the shown unit or null, gain } or null */
function words(theme, d) {
    const a = AT[theme] || {}, c = d.cc, h = d.hv;
    return { cc: c ? (c.what === 'lim' ? a.lim || 'LIM ' : '') + (c.set === null ? (c.what === 'lim' ? '' : c.on ? 'ON' : 'SET') : c.set) : '', hv: h ? h.text !== undefined ? h.text : (a.how === 'block' ? String(h.soc) : h.soc + '%' + (h.far === null ? '' : '  ' + h.far + ' ' + (d.farUnit || 'km'))) : '' };
}
function draw(s, d) {
    const a = AT[s.o.theme]; if (!a) return;
    const wide = (k, t) => { const l = s.L[k]; return Math.min(W, Math.ceil(l.fine + l.font.measure(t, l.size).width) + 18); };
    const w = words(s.o.theme, d), c = d.cc, h = d.hv, clear = !(a.under && s.page === 'acc');
    s._want('i_cc', (!!c || !!d.heat) && clear); s._want('i_hv', !!h && clear);
    if (s.L.i_cc) { const k = a.h / 34, at = c ? wide('i_cc', w.cc) + (a.near === undefined ? 18 * k : a.near) : BOX / 2 * k + 6; s._uni('i_cc', 'u_h', d.heat ? [Math.round(at)].concat(a.one ? a.ink : WARM) : [0, 0, 0, 0]); if (d.heat && !c) { s._say('i_cc', ''); s._uni('i_cc', 'u_i', [-1, 0, 0, a.plate ? Math.round(BOX * k) + 12 : 0]); } }
    if (c && s.L.i_cc) { s._say('i_cc', w.cc); s._uni('i_cc', 'u_i', [c.on ? 1 : 0, c.what === 'lim' ? 2 : c.what === 'acc' ? 1 : 0, 0, a.plate ? wide('i_cc', w.cc) + (d.heat ? Math.round(BOX * a.h / 34) : 0) : 0]); s._uni('i_cc', 'u_ink', a.one ? a.ink : c.on ? GREEN : GREY); s._uni('i_cc', 'u_color', (a.one || c.on ? a.ink : GREY).concat(a.one && !c.on ? 0.5 : 1)); }
    if (h && s.L.i_hv) { s._say('i_hv', w.hv); s._uni('i_hv', 'u_i', [2, Math.max(0.04, Math.min(1, h.soc / 100)), h.gain ? 1 : 0, a.plate ? X0 * 2 + BAR : 0]); const low = h.soc <= LOW && !a.one; s._uni('i_hv', 'u_ink', a.one ? a.ink : GREEN); s._uni('i_hv', 'u_ca', low ? AMBER : a.ca || a.ink); s._uni('i_hv', 'u_cb', low ? AMBER : a.cb || a.ink); }
}
module.exports = { AT, CAMERA, build, draw, words, icon, RING, CELL, GAUGE, W, H, LOW };
