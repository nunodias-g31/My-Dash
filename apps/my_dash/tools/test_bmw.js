#!/usr/bin/env node
'use strict';
/** A prioridade da BMW (assist.js): o que se abre com cada coisa no quadrante. node apps/my_dash/tools/test_bmw.js */
const A = require('assert'), { Guard, openFor, reason } = require('../assist');
const OURS = 'slot 0x203 status 2: 0x10004f8 class 0 map 1\n', row = (slot, id, map) => OURS + 'slot ' + slot + ' status 2: ' + id + ' class 0 map ' + (map === undefined ? 1 : map) + '\n';
const calm = { alarm: false, unsure: false, check: { fresh: false } };
const see = (text, v, ok, win) => { const g = new Guard(null, () => ok || {}); g.asked(900); g.feed(text, 1000); return [openFor(Object.assign({}, calm, v), g, 1000, win || 'auto'), reason(Object.assign({}, calm, v), g, 1000)]; };
const T = [
    ['nada de estranho: nada se abre', () => A.deepStrictEqual(see(OURS), ['', ''])],
    ['mapa e direções da BMW são vistas normais', () => ['0x1000300', '0x1000301', '0x1000310', '0x1000311', '0x1000312', '0x1000313'].forEach((id) => A.deepStrictEqual(see(row('0x105', id)), ['', '']))],
    ['o painel do cinto: só o centro, a skin e o HUD ficam; guardado por trás não conta', () => { A.deepStrictEqual(see(row('0x103', '0x1000314')), ['mid', 'mid']); A.deepStrictEqual(see(row('0x103', '0x1000314', 3)), ['', '']); }],
    ['o aviso do cinto não se pode aceitar como vista normal, nem fechar com "Só em avisos"', () => { A.strictEqual(see(row('0x103', '0x1000314'), null, { [0x1000314]: 1 })[0], 'mid'); A.strictEqual(see(row('0x103', '0x1000314'), null, null, 'alert')[0], 'mid'); }],
    ['por conhecer ao centro: a janela; noutro lugar: diagnóstico, nunca apaga o painel', () => { A.strictEqual(see(row('0x102', '0x1000777'))[0], 'mid'); A.deepStrictEqual(see(row('0x202', '0x1000778')), ['', '']); }],
    ['um aviso conhecido fora do centro mantém prioridade', () => { A.deepStrictEqual(see(row('0x202', '0x1000314')), ['panel', 'alert']); A.deepStrictEqual(see(row('0x202', '0x1000314'), null, { [0x1000314]: 1 }), ['panel', 'alert']); }],
    ['ID exterior não bloqueia uma janela central ou Check Control', () => { A.deepStrictEqual(see(row('0x202', '0x1000778') + row('0x111', '0x1000360')), ['view', '']); A.deepStrictEqual(see(row('0x202', '0x1000778'), { check: { fresh: true } }), ['cc', '']); A.deepStrictEqual(see(row('0x202', '0x1000778') + row('0x102', '0x1000777')), ['mid', 'mid']); }],
    ['ID exterior persistente é diagnosticado sem corte; os alarmes ganham e a perda de status protege', () => { const g = new Guard(null); for (let t = 1000; t <= 601000; t += 400) { g.asked(t); g.feed(row('0x202', '0x1000778'), t); A.ok(g.wide(t)); A.strictEqual(openFor(calm, g, t, 'auto'), ''); } const t = 601000; A.strictEqual(openFor(Object.assign({}, calm, { alarm: true }), g, t, 'auto'), 'all'); A.strictEqual(openFor(Object.assign({}, calm, { unsure: true }), g, t, 'auto'), 'all'); for(let n=400;n<=6000;n+=400)g.asked(t+n); A.strictEqual(openFor(calm,g,t+6000,'auto'),'panel'); }],
    ['o que o condutor aceitou deixa de contar', () => A.strictEqual(see(row('0x202', '0x1000778'), null, { [0x1000778]: 1 })[0], '')],
    ['um alarme ao condutor ou um estado por conhecer: sai tudo, haja o que houver', () => { A.strictEqual(see(OURS, { alarm: true })[0], 'all'); A.strictEqual(see(row('0x103', '0x1000314'), { alarm: true })[0], 'all'); A.strictEqual(see(OURS, { unsure: true })[0], 'all'); }],
    ['a condução assistida abre a janela, e pode desligar-se', () => { A.strictEqual(see(row('0x111', '0x1000360'))[0], 'view'); A.strictEqual(see(row('0x111', '0x1000360'), null, null, 'alert')[0], ''); }],
    ['sem notícias do quadrante há 5 s: o painel; e a janela fecha 1,5 s depois', () => { const g = new Guard(null); g.asked(900); g.feed(row('0x103', '0x1000314'), 1000); g.feed(OURS, 1400); A.ok(g.mid(2400)); A.ok(!g.mid(2600)); g.asked(1500); g.asked(3000); g.asked(4500); g.asked(6000); g.asked(7000); A.strictEqual(openFor(calm, g, 7000, 'auto'), 'panel'); }],
];
let bad = 0; T.forEach((t) => { try { t[1](); console.log('ok   ' + t[0]); } catch (e) { bad++; console.log('FALHA ' + t[0] + '\n  ' + e.stack.split('\n').slice(0, 9).join('\n  ')); } });
console.log(bad ? bad + ' falharam' : T.length + ' provas passam'); process.exit(bad ? 1 : 0);
