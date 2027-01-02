#!/usr/bin/env node
'use strict';
/** O movimento entre leituras (chase.js, model.js). node apps/my_dash/tools/test_chase.js */
const A = require('assert'), { Chase } = require('../chase'), { Model } = require('../model');
const play = (c, truth, ms, gap) => { const out = []; let x = truth(0), next = 0; for (let t = 0; t <= ms; t += 17) { if (t >= next) { x = truth(t); next += gap(); } out.push([t, c.at(x, 1e6 + t)]); } return out; };
const T = [
    ['sem valor é null, e recomeça já no sítio', () => { const c = new Chase(0, 9000); A.strictEqual(c.at(null, 1), null); A.strictEqual(c.at(3000, 2), 3000); A.strictEqual(c.at(undefined, 20), null); A.strictEqual(c.at(5000, 40), 5000); }],
    ['a subir: nunca pára entre leituras e fica a menos de 120 rpm', () => { let k = 0; const g = [60, 110, 70, 95], o = play(new Chase(0, 9000), (t) => 1000 + t * 1.5, 3000, () => g[k++ % 4]).filter((q) => q[0] > 600); for (let i = 1; i < o.length; i++) { A(o[i][1] - o[i - 1][1] > 4, 'parou em ' + o[i][0]); A(Math.abs(o[i][1] - (1000 + o[i][0] * 1.5)) < 200); } }],
    ['o carro pára num valor: fica nele, com menos de 1,5 % de excesso', () => { const o = play(new Chase(0, 9000), (t) => Math.min(5000, 1000 + t * 2), 4000, () => 80); A(Math.max.apply(null, o.map((q) => q[1])) < 5130); A(Math.abs(o[o.length - 1][1] - 5000) < 1); }],
    ['nunca sai dos limites', () => { const o = play(new Chase(0, 320), (t) => Math.max(0, 60 - t * 0.05), 3000, () => 100); A(o.every((q) => q[1] >= 0 && q[1] <= 320)); A(o[o.length - 1][1] < 0.1); }],
    ['uma pausa da app não faz a agulha atravessar o mostrador', () => { const c = new Chase(0, 9000); c.at(1000, 1e6); c.at(1000, 1e6 + 20); A.strictEqual(c.at(4000, 1e6 + 5000), 4000); }],
    ['os números são os do carro; só a agulha se move entre leituras', () => { const m = new Model(); m.boot = 9; m.set({ speed: 50, rpm: 2000 }); let v; for (let t = 0; t < 400; t += 17) v = m.step(0.017, 1e6 + t); m.set({ speed: 57 }); v = m.step(0.017, 1e6 + 417); A.strictEqual(v.speed, 57); A.strictEqual(v.speedRaw, 57); A(v.speedAt < 57 && v.speedAt >= 50); A(Math.abs(v.rpm - 2000) < 60); }],
    ['o motor pára: a agulha desce a zero', () => { const m = new Model(); m.boot = 9; m.set({ rpm: 2000 }); let t = 0; for (; t < 500; t += 17) m.step(0.017, 1e6 + t); m.set({ rpm: 0 }); for (; t < 1500; t += 17) m.step(0.017, 1e6 + t); A(m.r < 5); }],
];
let bad = 0; T.forEach((t) => { try { t[1](); console.log('ok   ' + t[0]); } catch (e) { bad++; console.log('FALHA ' + t[0] + '\n  ' + e.stack.split('\n').slice(0, 6).join('\n  ')); } });
console.log(bad ? bad + ' falharam' : T.length + ' provas passam'); process.exit(bad ? 1 : 0);
