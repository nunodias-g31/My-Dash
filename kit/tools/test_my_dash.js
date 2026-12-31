'use strict';
// My Dash (apps/my_dash): os painéis, a escolha por modo, os valores mostrados e as proteções.   node kit/tools/test_my_dash.js
const assert = require('assert'), path = require('path'), fs = require('fs');
const APP = path.join(__dirname, '..', '..', 'apps', 'my_dash');
const { SKINS, NAMES } = require(path.join(APP, 'hud_skins'));
const { PANELS, NAMES: PN } = require(path.join(APP, 'panels'));
const { Data } = require(path.join(APP, 'data'));
const { Model, Needle, modeOf, ZERO } = require(path.join(APP, 'model'));
const { Guard } = require(path.join(APP, 'guard'));
const spec = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
const def = {}; spec.settings.forEach((s) => { def[s.key] = s.default; });

// dez painéis e nove skins de HUD, e cada uma pode ser escolhida em cada modo, no painel e no HUD
assert.strictEqual(PN.length, 10); assert.strictEqual(NAMES.length, 9);
['Ev', 'Hy', 'Sp', 'Bc'].forEach((m) => ['panel', 'hud'].forEach((t) => {
    const o = spec.settings.find((s) => s.key === t + m).options.map((x) => x[0]);
    (t === 'panel' ? PN : NAMES).forEach((n) => assert.ok(o.indexOf(n) >= 0, t + m + ' ' + n));
}));
// começa desligada, e só pede o cluster-render
assert.strictEqual(def.panelOn, false); assert.strictEqual(def.hudOn, false);
assert.deepStrictEqual(Object.keys(spec.requires), ['cluster-render']);
// as entradas dos shaders cabem no que o HUD aguenta (20 vetores), sem ciclos nem texturas
NAMES.forEach((n) => { const fs_ = SKINS[n].fs; assert.ok((fs_.match(/^uniform/gm) || []).length <= 20); assert.ok(!/texture2D|for \(/.test(fs_), n); });

// main.js sem o carro
const Module = require('module'), real = Module._load;
process.env.MYDASH_UNIT = '1';
Module._load = function (req) {
    if (/^\.\/kit\/mgu$/.test(req)) return { run() {} };
    if (/^\.\/kit\//.test(req)) return real.call(this, path.join(__dirname, '..', 'runtime', req.slice(6)), module, false);
    return real.apply(this, arguments);
};
const { chosen } = require(path.join(APP, 'main'));
const get = (o) => (k) => (k in o ? o[k] : def[k]);
assert.deepStrictEqual(chosen(get({}), 'hy'), { panel: null, hud: null });
// o HUD sem skin no painel
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'linha' }), 'hy'), { panel: null, hud: 'linha' });
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'none' }), 'hy'), { panel: null, hud: 'none' });
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'off' }), 'hy'), { panel: null, hud: null });
// o painel sem HUD, diferentes um do outro, e por modo
assert.deepStrictEqual(chosen(get({ panelOn: true }), 'sp'), { panel: 'apex', hud: null });
assert.deepStrictEqual(chosen(get({ panelOn: true, hudOn: true, panelEv: 'blade', hudEv: 'orbita' }), 'ev'), { panel: 'blade', hud: 'orbita' });
assert.deepStrictEqual(chosen(get({ panelOn: true, hudOn: true, panelSp: 'off', hudSp: 'same' }), 'sp').panel, null);

// os modos, por nome e por número
[['PHEV_ELECTRIC_STANDARD', 'ev'], [20, 'ev'], ['PHEV_HYBRID_ECO', 'hy'], [17, 'hy'], ['PHEV_SPORT_PLUS', 'sp'], [23, 'sp'], ['PHEV_BATTERYCONTROL', 'bc'], [22, 'bc'], [1, 'sp'], [4, 'hy'], ['?', null], [undefined, null]]
    .forEach((x) => assert.strictEqual(modeOf(x[0]), x[1], String(x[0])));
// a agulha: por cento ou meios por cento; 255 não é valor
const n = new Needle(); assert.strictEqual(n.share(50), 0.5); assert.strictEqual(n.share(255), null); assert.strictEqual(n.share(180), 0.9); assert.strictEqual(n.share(50), 0.25);

// elétrico: à direita do zero a acelerar, à esquerda a recuperar; com o motor, as rotações
const run = (o) => { const m = new Model(); m.set(o); let v; for (let i = 0; i < 300; i++) v = m.step(1 / 30); return v; };
let v = run({ speed: 50, rpm: 0, drive: 0.5, regen: 0, mode: 'ev' });
assert.ok(Math.abs(v.a - ZERO) < 0.01 && Math.abs(v.b - (ZERO + 0.5 * (1 - ZERO))) < 0.01); assert.strictEqual(v.percent, 50); assert.strictEqual(v.status, 'Elétrico');
v = run({ speed: 50, rpm: 0, drive: 0, regen: 0.5, mode: 'ev' });
assert.ok(Math.abs(v.a - ZERO / 2) < 0.01 && v.regen > 0.99); assert.strictEqual(v.status, 'A recuperar');
v = run({ speed: 100, rpm: 3500, drive: 0.2, regen: 0, mode: 'sp', oil: 90 });
assert.ok(v.a < 0.01 && Math.abs(v.b - 0.5) < 0.01); assert.strictEqual(v.percent, null); assert.strictEqual(v.oil, 90);
v = run({ speed: null, rpm: null, mode: null }); assert.strictEqual(v.speed, null, 'sem sinal não se mostra zero');

// nunca durante o arranque, com o carro a desligar ou num estado desconhecido
let up = 10; const g = new Guard(() => up);
g.feed(10, true); assert.ok(g.hold()); up = 500; assert.ok(!g.hold());
g.feed(12, true); assert.ok(g.drop()); g.feed(8, true); assert.ok(g.hold() && !g.drop()); g.feed(undefined, false); assert.ok(g.hold());
// os valores do carro, com as escalas dele; sem sinal fica vazio, nunca zero
const d = new Data({ info() {}, warn() {} });
assert.strictEqual(d.view(0, 46).fuel, null); assert.strictEqual(d.view(0, 46).limit, null);
d.fuel({ fluidLevelFuelTank: 23, range: 412 }); assert.strictEqual(d.view(0, 46).fuel, 0.5); assert.strictEqual(d.view(0, 46).range, 412);
d.fuel({ fluidLevelFuelTank: 255, range: 4095 }); assert.strictEqual(d.view(0, 46).fuel, null); assert.strictEqual(d.view(0, 46).range, null);
d.temp({ temperatureExterior: 114 }); assert.strictEqual(d.outside, 17);
d.sign({ presentClassLimitSpeed: 18, unitOfMeasurementSpeedLimit: 0 }); assert.strictEqual(d.view(Date.now(), 46).limit, 90);
d.sign({ presentClassLimitSpeed: 255 }); assert.strictEqual(d.view(Date.now(), 46).limit, null);
d.checks({ numberCheckControlMessage1: 0, numberCheckControlMessage2: 65535 }); assert.strictEqual(d.view(Date.now(), 46).ccOpen, false);
d.checks({ numberCheckControlMessage1: 77 }); assert.ok(d.view(Date.now(), 46).ccOpen); assert.strictEqual(d.view(Date.now(), 46).warnings, 1);
d.time({ displayHour: 23, displayMinute: 59, statusDisplayClockTimeDate: 0 }); assert.deepStrictEqual(d.clockNow(d.clock.at + 60000), { h: 0, m: 0 });

// cada painel, em todos os estados: todas as letras existem na folha, nenhuma sai da sua camada nem do ecrã, e o mapa só abre com ele vivo
const { PanelScene } = require(path.join(APP, 'scene'));
class Cr {
    constructor() { this.n = 0; this.u = {}; this.r = {}; this.ops = []; }
    effect(o) { this.r[++this.n] = o; this.u[this.n] = {}; return this.n; } asset() { return ++this.n; }
    pixels() {} bind() {} set() {} drop(r) { delete this.r[r]; } uniform(r, k, v) { if (this.u[r]) this.u[r][k] = v; } host(t, m) { this.ops.push(m); } unhost() {} _send(m) { this.ops.push(m); }
}
const opt = { bright: 1, redline: 6000, sign: true, assist: false };
const full = { fuel: 1, range: 888, soc: 100, erange: 88, outside: -28, clock: { h: 20, m: 48 }, limit: 130, ccOpen: true, warnings: 3 }, none = { fuel: null, range: null, soc: null, erange: null, outside: null, clock: null, limit: null, ccOpen: false, warnings: 0 };
PN.forEach((name) => {
    const cr = new Cr(), sc = new PanelScene(cr, name), F = require(path.join(APP, 'font_' + PANELS[name].font));
    [[{ speed: 238, rpm: 6800, drive: 1, regen: 0, mode: 'sp', oil: 128 }, full], [{ speed: 108, rpm: 0, drive: 1, regen: 0, mode: 'bc', oil: null }, full], [{ speed: 88, rpm: 0, drive: 0, regen: 1, mode: 'ev', oil: 88 }, full], [{ speed: null, rpm: null, drive: 0, regen: 0, mode: null, oil: null }, none]].forEach((x) => {
        const m = new Model(); m.set(x[0]); let w; for (let i = 0; i < 300; i++) w = m.step(1 / 30);
        const old = sc.put.bind(sc);
        sc.put = (k, r, list, al, ac) => {
            [].concat.apply([], list).forEach((g) => {
                const q = F.g[g[0]]; assert.ok(q, name + ': falta a letra "' + g[0] + '"');
                const X = Math.round(g[1] + q[4]), Y = Math.round(g[2] + q[5]);
                assert.ok(X >= r[0] && Y >= r[1] && X + q[2] <= r[0] + r[2] && Y + q[3] <= r[1] + r[3], name + ': "' + g[0] + '" cortada em ' + k + ' ' + [X, Y, q[2], q[3]] + ' de ' + r);
            });
            old(k, r, list, al, ac);
        };
        sc.draw(w, x[1], opt, 1 / 30); sc.put = old;
    });
    assert.strictEqual(cr.u[sc.refs.art].u_b[3], 0, name + ': sem mapa a janela fica fechada');
    sc.map(true); const h = cr.ops[cr.ops.length - 1]; assert.ok(h.src_x >= 0 && h.src_y >= 0 && h.src_x + h.src_w <= 1088 && h.src_y + h.src_h <= 480 && Math.abs(h.src_w / h.src_h - h.w / h.h) < 0.02, name + ': recorte do mapa');
    for (const r in cr.r) { const o = cr.r[r]; if (o.w) assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= 1920 && o.y + o.h <= 720, name + ': camada fora do ecrã ' + [o.x, o.y, o.w, o.h]); }
    const layers = Object.keys(sc.refs).length; assert.ok(layers <= 32, name + ': ' + layers + ' camadas');
    sc.drop(); assert.ok(cr.ops.some((o) => o.op === 'cutout' && o.x === undefined), 'as janelas fecham ao sair');
});
console.log('My Dash: testes passados (' + process.version + ').');
