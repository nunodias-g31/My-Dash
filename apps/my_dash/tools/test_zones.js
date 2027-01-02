#!/usr/bin/env node
'use strict';
/** Nas doze skins nossas, nada escrito, nenhum ícone e nenhum número de kW fica debaixo do que o quadrante tapa (panels.js ZONES e HOOD). node apps/my_dash/tools/test_zones.js */
const Module = require('module'), path = require('path'), A = require('assert'), load = Module._resolveFilename, KIT = path.join(__dirname, '../../../kit');
Module._resolveFilename = function (r, p, m, o) { const k = /^(?:\.\.?\/)+kit\/(.+)$/.exec(r); if (k) for (const d of ['runtime', 'platform']) { try { return load.call(this, path.join(KIT, d, k[1]), p, m, o); } catch (e) { /* o seguinte */ } } return load.call(this, r, p, m, o); };
const { PANELS, NAMES, ZONES, HOOD } = require('../panels'), { PanelScene } = require('../scene'), { Model } = require('../model'), As = require('../assist_draw'), { TRACK } = require('../power');
const hood = (x) => { for (let i = 1; i < HOOD.length; i++) if (x <= HOOD[i][0]) { const a = HOOD[i - 1], b = HOOD[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 262; };
const bad = (b) => { const z = Object.keys(ZONES).filter((k) => { const q = ZONES[k]; return b[2] > q[0] && b[0] < q[2] && b[3] > q[1] && b[1] < q[3]; }); for (let x = Math.max(0, b[0]); x <= b[2]; x += 10) if (b[1] < hood(Math.min(1920, x))) { z.push('pala'); break; } if (b[0] < 20 || b[2] > 1905 || b[3] > 716) z.push('margem'); return z; };
let n = 0, fail = 0; const cr = new Proxy({}, { get: (t, k) => (k === 'ready' ? true : () => ++n) });
const check = (skin, what, b) => { const z = bad(b); if (z.length) { fail++; console.log('TAPADO ' + skin + ': ' + what + ' [' + b.map(Math.round).join(', ') + '] ' + z.join(', ')); } };
NAMES.forEach((skin) => ['hy', 'ev', 'sp', 'bc'].forEach((mode) => [0, 1].forEach((big) => {
    const s = new PanelScene(cr, skin), m = new Model(); m.boot = 9; m.set({ mode, speed: big ? 208 : 0, rpm: big && mode !== 'ev' ? 5480 : 0, drive: 0.5, ready: true }); let v; for (let t = 0; t < 1500; t += 16) v = m.step(0.016, 1e6 + t);
    const put = s.put; s.put = function (k, r, list) { const F = this.F, flat = require('../scene').flat(list); flat.forEach((i) => { const g = F.g[i[0]], z = i[3] || 1; if (g) check(skin, k + ' "' + i[0] + '"', [i[1] + g[4] * z, i[2] + g[5] * z, i[1] + (g[4] + g[2]) * z, i[2] + (g[5] + g[3]) * z]); }); return put.apply(this, arguments); };
    const x = { gear: big ? '8' : 'P', boost: 1.2, oil: 112, coolant: 104, gearbox: 90, iat: 40, torque: 420, tyres: null, g: [0, 0], gRaw: [0, 0], gMax: [0, 0, 0, 0], gBest: 1, trail: [], avg: 62, peakBoost: 1.3, point: 5500, last: null, lights: { count: 0 }, drag: { state: 0, time: 0, share: 0, best: 5.9, peak: 1.2 }, curve: { uniform: () => [], maxP: 0, maxT: 0 }, music: null };
    s.draw(v, { fuel: 1, range: 1120, soc: 100, erange: 58, outside: -12, clock: { h: 23, m: 58 }, limit: 120, warnings: 0 }, { bright: 1, slots: [], badge: '', power: 'ps', redline: 6000, assist: true }, 0.03, x, { on: mode === 'ev', kw: 83, max: 83 });
})));
const full = { limit: 120, over: false, pass: true, drive: { kind: 'acc', state: 'on', set: 120 }, dist: { bars: 2, car: true, state: 'on' }, steer: 'on', lane: 'on', crash: null, hands: null, check: { n: 1 }, blind: {} };
NAMES.forEach((skin) => { As.itemsOf(full, skin, {}, false, {}).forEach((i) => check(skin, 'ícone ' + i.id, [i.x - i.z / 2, i.y - i.z / 2, i.x + i.z / 2, i.y + i.z / 2])); const k = TRACK[skin] && TRACK[skin].n; if (k) check(skin, 'kW', [k[0] - 110 * k[2], k[1] - 24, k[0] + 110 * (1 - k[2]), k[1]]); });
console.log(fail ? fail + ' coisas tapadas' : NAMES.length + ' skins: nada tapado'); process.exit(fail ? 1 : 0);
