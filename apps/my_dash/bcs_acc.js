// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/*
 * The ACC view (1.40.0, the owner's order: "show back original ACC images and info", by itself and by the BC button): BMW's own assisted driving picture (lanes, the car ahead, the
 * distance, its warnings), seen through an opening in the theme. Nothing of it is drawn here and nothing is sent to the car.
 *
 * Where: the head unit's scene 0x01000360 (Kombi_SichtAbsichtScene) in slot 0x111, drawn by the cluster 704x480 over the middle of the map's area (bcs-nav-render.conf, map_yield_slots): AREA.
 * That the picture stands exactly there under our panel is worked out, not yet seen on a car. Every opening stays inside it, so nothing else of BMW's cluster shows.
 * When: bcs-nav-render's status names the slots the cluster reports; seen() reads this one. The renderer that is on the cars says it already, a new one is not needed.
 *
 * A layer whose shader is a cut one's has the hole too, though it is not in its way (M SPORT's foot): one shader for both stays one.
 * A theme: o its opening (convex, clockwise from the top left); frame its edge (kind 0 a dark soft one, in the hole itself: no layer more; 1 a line that glows, 2 pixels); hide what makes room; cut the layers with a hole in them;
 * wipe: what a picture has baked in where a figure goes (a layer's x, y to x, y);
 * move the figures that stood in its place: [their layers, their middle, where it goes, how big]; off: the font, height and colour of "ACC OFF", written in the middle while BMW is known to show nothing; or the layer of the theme's own that says it (M SPORT and M ROAD are full: 64 layers an app)
 */
const AREA = { x: 608, y: 120, w: 704, h: 480 }, SLOT = '0x111', SCENE = '0x1000360';
const THEMES = {
    msport: { off: 'head', o: [[735, 150], [1131, 150], [1246, 349], [1122, 570], [608, 570], [608, 372]], frame: [0, [0, 0, 0], 8], hide: ['plate', 'pips'], cut: ['ground', 'art', 'foot', 'tach', 'marks'], move: [[['gear'], [930, 326], [330, 310], 0.95], [['speed', 'unit'], [973, 456], [345, 425], 0.95]] },
    mroad: { off: 'n_text', o: [[735, 188], [1312, 188], [1312, 560], [1290, 584], [645, 584], [608, 545], [608, 405]], frame: [0, [0, 0, 0], 8], hide: ['pips'], cut: ['ground', 'art', 'foot1', 'foot2', 'foot3', 'mask'] },
    black_unit_01: { off: ['mstext', 40, [0.80, 0.80, 0.80]], o: [[650, 120], [1270, 120], [1312, 162], [1312, 558], [1270, 600], [650, 600], [608, 558], [608, 162]], frame: [1, [0.545, 0.525, 0.494], 4, [0.70, 0.15, 0.17]], hide: ['art', 'spark', 'pips'], cut: ['ground', 'smoke'] },
    // (under "RPM x1000": no writing of the theme is covered)
    pocket_racer: { off: ['pkfoot', 32, [0.024, 0.149, 0.039]], o: [[640, 238], [1280, 238], [1280, 592], [640, 592]], frame: [2, [0.024, 0.149, 0.039], 10], hide: ['car', 'smoke', 'shift'], cut: ['ground', 'art', 'view', 'road'], move: [[['speed', 'unit'], [961, 310], [297, 292], 0.55]] },
    anya: { off: ['mstext', 40, [1, 0.80, 0.93]], o: [[690, 186], [1230, 186], [1290, 340], [1235, 584], [685, 584], [630, 340]], frame: [1, [1, 0.247, 0.682], 4, [1, 0.247, 0.682]], hide: ['character', 'outline', 'aura', 'ghost', 'sweep', 'pips'], cut: ['ground', 'art', 'mask'] },
    id7_m: { off: ['idtext', 40, [0.80, 0.82, 0.85]], o: [[738, 150], [1182, 150], [1252, 300], [1252, 370], [1200, 586], [714, 586], [664, 370], [664, 300]], frame: [0, [0, 0, 0], 8], hide: ['bars', 'levels', 'l_nums', 'l_units', 'rpm_unit'], wipe: { art: [214, 226, 460, 440] }, cut: ['ground', 'art'], move: [[['speed_', 'unit_'], [1012, 474], [345, 350], 1], [['gear_'], [968, 344], [1590, 350], 0.8]] },
    neon_coast: { off: ['mstext', 40, [1, 0.85, 0.97]], o: [[650, 122], [1270, 122], [1250, 592], [670, 592]], frame: [1, [1, 0.31, 0.816], 4, [1, 0.31, 0.816]], hide: ['things', 'sign', 'pips'], cut: ['ground', 'scene'] },
};
const f3 = (v) => { const t = String(Math.round(v * 1000) / 1000); return /\./.test(t) ? t : t + '.0'; };
/* how far outside the opening a point of the panel is, in its pixels (under 0: inside) */
function dist(o) {
    const c = [0, 1].map((i) => o.reduce((a, q) => a + q[i], 0) / o.length);
    const l = o.map((a, i) => { const b = o[(i + 1) % o.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]); let x = (b[1] - a[1]) / n, y = (a[0] - b[0]) / n; if ((c[0] - a[0]) * x + (c[1] - a[1]) * y > 0) { x = -x; y = -y; } return 'dot(p, vec2(' + f3(x) + ', ' + f3(y) + ')) - ' + ('(' + f3(a[0] * x + a[1] * y) + ')'); });
    return 'float accD(vec2 p) { return ' + l.reduce((a, q) => (a ? 'max(' + a + ', ' + q + ')' : q), '') + '; }\n';
}
/* a layer's shader with the hole in it. pos: where a point of it is on the panel */
const HOLE = (o, pos, own, w, soft) => (own || '') + 'uniform float u_acc;\n' + (w ? 'uniform float u_way;\n' : '') + dist(o) + `void main() {
    main0(); if (${w ? 'u_way' : 'u_acc'} > 0.0) { vec2 q_ = ${pos}; float d_ = accD(q_), h_ = u_acc * ${soft ? `max(clamp(0.5 - d_, 0.0, 1.0), 0.8 * exp(-max(d_, 0.0) / ${f3(soft)}))` : 'clamp(0.5 - d_, 0.0, 1.0)'};${w ? ` vec2 e_ = max(vec2(${f3(w[0])}, ${f3(w[1])}) - q_, q_ - vec2(${f3(w[2])}, ${f3(w[3])})); h_ = max(h_, u_way * clamp(-max(e_.x, e_.y) / 8.0, 0.0, 1.0));` : ''} gl_FragColor *= 1.0 - h_; }
}`;
const cut = (fs, o, pos, w, soft) => fs.replace(/void main\(\) *\{/, 'void main0() {') + '\n' + (pos ? HOLE(o, pos) : HOLE(o, 'u_ar.xy + v_uv * u_ar.zw', 'uniform vec4 u_ar;\n', w, soft));
/* its edge */
const EDGE = 24, rectOf = (o) => { const x = o.map((q) => q[0]), y = o.map((q) => q[1]), a = Math.min.apply(null, x) - EDGE, b = Math.min.apply(null, y) - EDGE; return { x: a, y: b, w: Math.max.apply(null, x) + EDGE - a, h: Math.max.apply(null, y) + EDGE - b }; };
const FRAME = (HEAD, o, f) => HEAD + 'uniform float u_acc;\n' + dist(o) + `void main() {
    float d = accD(u_rect.xy + v_uv * u_rect.zw), w = ${f3(f[2])}; vec3 k = vec3(${f[1].map(f3).join(', ')});
    ${f[0] === 2 ? 'out4(k, u_acc * step(-w * 0.5, d) * step(d, w * 0.5));' : `float a = aa(abs(d) - w * 0.5), g = 0.55 * exp(-abs(d) / 6.0) * step(abs(d), 22.0); out4(mix(vec3(${f[3].map(f3).join(', ')}), k, a), u_acc * max(a, g));`}
}`;
/* bcs-nav-render's status, as text: is BMW's picture on the cluster? null: it does not say */
function seen(text) {
    const l = String(text || '').split('\n').find((q) => q.indexOf('slot ' + SLOT + ' status ') === 0); if (!l) return null;
    return (l.slice(l.indexOf(':') + 1).match(/0x[0-9a-f]+ class \d+ map \d+/g) || []).some((q) => { const w = q.split(' '); return w[0] === SCENE && (w[4] === '1' || w[4] === '2'); });
}
/* asked for so often, while our theme stands; its picture gone for so long: the page before is back (the time bcs-nav-render gives the map) */
const ASK_MS = 500, GONE_MS = 1500, OPEN_MS = 260;
module.exports = { AREA, THEMES, dist, cut, FRAME, rectOf, seen, ASK_MS, GONE_MS, OPEN_MS };
