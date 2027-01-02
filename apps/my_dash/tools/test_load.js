#!/usr/bin/env node
'use strict';
/* O que viaja para o quadrante em andamento, e a janela da letra da caixa. Corre sozinho: node tools/test_load.js */
const M = require('module'), path = require('path'), K = path.join(__dirname, '../../../kit/runtime'), old = M._resolveFilename;
M._resolveFilename = function (r, p) { return old.call(this, r.indexOf('./kit/') === 0 ? path.join(K, r.slice(6)) : r, p); };
const assert = require('assert'), G = require('../gauges'), P = require('../panels'), Fit = require('../fit'), Pace = require('../pace');
const s = (m, o) => Object.assign({ a: 0, b: m, m, regen: 0, electric: 0, zero: 0.3, red: 0.86, flash: 0, shift: 0.8, peak: 0, top: 80, c: [[0.1, 0.4, 1], [0.2, 0.6, 1], [0.7, 0.9, 1]], rd: [0.9, 0.2, 0.2] }, o);
['led', 'laminas', 'barra', 'escala', 'linha', 'mare', 'ponteiro', 'orbita', 'arco', 'turbina'].forEach((k) => {
    const g = new G.Gauge(k); let was = Buffer.from(g.paint(s(0.2))), sum = 0, n = 0, most = 0; const t = Date.now();
    for (let i = 1; i <= 120; i++) { const d = g.paint(s(0.2 + i / 200)), b = G.boxOf(d, was, g.w, g.h); if (b) { sum += b.w * b.h * 4; most = Math.max(most, b.w * b.h * 4); } n++; was = Buffer.from(d); }
    assert(sum / n < 12 * 1024, k + ': ' + Math.round(sum / n) + ' bytes por passo'); console.log('ok   HUD ' + k + ': ' + (sum / n / 1024).toFixed(1) + ' KB por passo (máximo ' + (most / 1024).toFixed(0) + '), ' + ((Date.now() - t) / n).toFixed(2) + ' ms');
    [s(0.3, { electric: 1, a: 0.3, b: 0.6, m: 0.6 }), s(0.1, { electric: 1, regen: 1, a: 0.1, b: 0.3, m: 0.1 }), s(0.9, { flash: 1 }), s(0.9, { flash: -1, peak: 0.95 }), s(0), s(1)].forEach((q) => g.paint(q)); assert(g.sets.size <= 6);
});
assert.deepStrictEqual(P.GEAR, [1372, 653, 138, 67]); assert.deepStrictEqual(Fit.HOLES.gear, P.GEAR); P.NAMES.forEach((k) => assert(/gear\(p\)/.test(P.PANELS[k].fs), k)); console.log('ok   a letra da caixa: a mesma janela em todas as skins, a do BCS CLUSTER');
P.NAMES.forEach((k) => { const u = (P.PANELS[k].fs.match(/^uniform [^;]+;/gm) || []).reduce((a, l) => a + Number((/\[(\d+)\]/.exec(l) || [0, 1])[1]), 0); assert(u <= 32, k + ': ' + u + ' entradas'); }); console.log('ok   nenhum desenho pede mais de 32 vetores ao quadrante');
let n = 0; for (let i = 0; i < 60; i++) if (!Pace.skip('a')) n++; assert.strictEqual(n, 60); Pace.level = 2; n = 0; for (let i = 0; i < 60; i++) if (!Pace.skip('a')) n++; assert.strictEqual(n, 20); console.log('ok   com a unidade central ocupada, tudo abranda ao mesmo tempo');
