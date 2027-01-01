'use strict';
// My Dash (apps/my_dash): os painéis, a escolha por modo, os valores mostrados e as proteções.   node kit/tools/test_my_dash.js
const assert = require('assert'), path = require('path'), fs = require('fs');
const APP = path.join(__dirname, '..', '..', 'apps', 'my_dash');
const { SKINS, NAMES } = require(path.join(APP, 'hud_skins'));
const { PANELS, NAMES: PN, curtain } = require(path.join(APP, 'panels')); let LIST;
const { Data } = require(path.join(APP, 'data'));
const { Model, Needle, modeOf, ZERO } = require(path.join(APP, 'model'));
const { Guard } = require(path.join(APP, 'guard'));
const spec = JSON.parse(fs.readFileSync(path.join(APP, 'app.json'), 'utf8'));
const def = {}; spec.settings.forEach((s) => { def[s.key] = s.default; });

// começa desligada, e não pede nada da BCS
assert.strictEqual(def.panelOn, false); assert.strictEqual(def.hudOn, false);
assert.deepStrictEqual(Object.keys(spec.requires), ['cluster-render', 'idrive7-renderd']);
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
const { chosen, LAYOUTS } = require(path.join(APP, 'main'));
const MO = require(path.join(APP, 'motores')); LIST = MO.LIST;
// 21 painéis, e as nove skins de HUD nossas mais as dez do Redline, todas para escolher em cada modo
const ALL = Object.keys(LIST).concat(PN), HUDS = NAMES.concat(LAYOUTS); assert.strictEqual(ALL.length, 21); assert.strictEqual(NAMES.length, 9); assert.strictEqual(LAYOUTS.length, 10);
['Ev', 'Hy', 'Sp', 'Bc'].forEach((m) => ['panel', 'hud'].forEach((t) => {
    const o = spec.settings.find((q) => q.key === t + m).options.map((x) => x[0]); (t === 'panel' ? ALL : HUDS).forEach((n) => assert.ok(o.indexOf(n) >= 0, t + m + ' ' + n));
}));
ALL.forEach((n) => assert.ok(HUDS.indexOf((LIST[n] || PANELS[n]).hud) >= 0, n + ': o HUD a condizer'));
// todos têm o filme de arranque, cada um com a sua marca, cores e desenho, e a sua maneira de abrir (os do BCS CLUSTER trazem-na)
const Film = require(path.join(APP, 'film')), { BOOT } = require(path.join(APP, 'boots')), uniq = (l) => new Set(l).size;
assert.deepStrictEqual(Object.keys(Film.LOOK).sort(), ALL.slice().sort()); assert.deepStrictEqual(Film.marks.NAMES.slice().sort(), ALL.slice().sort());
assert.strictEqual(uniq(ALL.map(Film.film)), 21); assert.strictEqual(uniq(ALL.map((n) => Film.marks.pixels(n).toString('base64'))), 21); assert.strictEqual(uniq(ALL.map((n) => JSON.stringify(Film.LOOK[n].deep))), 21);
ALL.forEach((n) => { assert.strictEqual(Film.marks.pixels(n).length, Film.marks.W * Film.marks.H); const o = Film.LOOK[n]; assert.ok(Film.WAY[o.way] && (!o.ground || Film.GROUND[o.ground]), n); });
const boots = ALL.filter((n) => n.slice(0, 2) !== 'b_').map((n) => (LIST[n] ? LIST[n].boot : n)); assert.strictEqual(boots.length, 16); assert.strictEqual(uniq(boots.map((n) => BOOT[n])), 16); boots.forEach((n) => assert.ok(BOOT[n] && curtain(n).indexOf(BOOT[n]) > 0, n));
// nada das marcas nem das licenças que ficaram de fora
['mark_msport', 'mark_start', 'license', 'store_lock', 'bcs_lock', 'anya', 'black_unit_01'].forEach((n) => assert.ok(!fs.existsSync(path.join(APP, 'bcs_' + n + '.js')), n));
// os sinais que os temas ouvem estão no manifesto
{ const { CarData } = require(path.join(APP, 'bcs_data')), asked = [], h = {}; const c = new CarData({}); c.start({ signals: { watch: (i, n, f) => { Object.keys(f).forEach((k) => { asked.push([i, k]); h[k] = f[k]; }); return Promise.resolve({}); } } }, { info() {}, warn() {} });
    asked.filter((q) => !/Lifecycle$/.test(q[0])).forEach((q) => assert.ok(spec.signals[q[0]] && spec.signals[q[0]][q[1]], q.join('.')));
    h.statusCarSpeed2({ speedVehicleCentreOfGravity: 6400 }); h.statusEngineSpeed2({ actualValueRPMEngineCrankshaft: 12000 }); h.statusGearboxDrive({ statusActualStageDrive: 'D', statusActualGearDrive: 'G4' }); h.statusRangeTankStatus({ fluidLevelFuelTank: 23, range: 412, mileageKilometre: 48210 });
    const d = c.now({ speed: 'kmh', temp: 'c', clock: '24', power: 'ps', tank: 46, lhd: true }); assert.deepStrictEqual([d.rpm, d.gear, d.fuel, d.range, d.odo, d.fresh], [3000, 'D4', 0.5, 412, 48210, true]); assert.ok(Math.abs(d.speed - 100) <= 2); }
// os temas do Cluster Themes existem todos, sem as riscas M, e os valores trocam-se
{ const ld = (n) => { const Z = require(path.join(APP, '..', '..', 'kit', 'runtime', 'pack')).open(path.join(APP, 'ct_hud')); return Z.json('layouts/' + n + '.json'); };
    Object.keys(LIST).filter((n) => n[0] === 'c').forEach((n) => { const L = ld(LIST[n].of); assert.ok(L && L.widgets.length > 3, n); assert.ok(!L.widgets.some((w) => w.type === 'stripe' || w.mark), n); });
    const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'md-')), sl = new MO.Slots(dir, () => null), a = sl.list('c_m'); assert.ok(a.length >= 4); sl.set('c_m', a[0].id, 'hvSoc'); assert.strictEqual(sl.list('c_m')[0].name, 'Bateria'); }
// as cores por parte: uma paleta por combinação, e a original sem nada mudado
{ const D = require(path.join(APP, 'hud-draw')); assert.strictEqual(D.custom('colour', {}), 'colour'); const k = D.custom('colour', { text: '#22e0ff' }); assert.notStrictEqual(k, 'colour'); assert.strictEqual(D.PALETTES[k].text, '#22e0ff'); assert.strictEqual(D.PALETTES[k].low, D.PALETTES.colour.low); assert.strictEqual(D.PALETTES.colour.text, '#ffffff'); }
const get = (o) => (k) => (k in o ? o[k] : def[k]);
assert.deepStrictEqual(chosen(get({}), 'hy'), { panel: null, hud: null });
// o HUD sem skin no painel
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'linha' }), 'hy'), { panel: null, hud: 'linha' });
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'none' }), 'hy'), { panel: null, hud: 'none' });
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'wings' }), 'hy'), { panel: null, hud: 'wings' });
assert.deepStrictEqual(chosen(get({ hudOn: true, hudHy: 'off' }), 'hy'), { panel: null, hud: null });
// o painel sem HUD, diferentes um do outro, e por modo
assert.deepStrictEqual(chosen(get({ panelOn: true }), 'sp'), { panel: 'b_msport', hud: null });
assert.deepStrictEqual(chosen(get({ panelOn: true, hudOn: true, panelEv: 'c_retro', hudEv: 'orbita' }), 'ev'), { panel: 'c_retro', hud: 'orbita' });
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
const { PanelScene, flat } = require(path.join(APP, 'scene'));
class Cr {
    constructor() { this.n = 0; this.u = {}; this.r = {}; this.ops = []; }
    effect(o) { this.r[++this.n] = o; this.u[this.n] = {}; return this.n; } asset() { return ++this.n; }
    pixels() {} bind() {} set() {} drop(r) { delete this.r[r]; } uniform(r, k, v) { if (this.u[r]) this.u[r][k] = v; } host(t, m) { this.ops.push(m); } unhost() {} _send(m) { this.ops.push(m); }
}
const E = require(path.join(APP, 'extras'));
const opt = { bright: 1, redline: 6000, sign: true, assist: false, slots: [], warnOil: 130, warnCoolant: 115, warnBoost: 0, trail: 2, press: 'bar', power: 'ps', badge: 'G31 530e', smart: true };
const full = { fuel: 1, range: 888, soc: 100, erange: 88, outside: -28, clock: { h: 20, m: 48 }, limit: 130, ccOpen: true, warnings: 3 }, none = { fuel: null, range: null, soc: null, erange: null, outside: null, clock: null, limit: null, ccOpen: false, warnings: 0 };
const more = (o) => Object.assign({ gear: '8', boost: 1.8, oil: 128, coolant: 108, gearbox: 108, iat: 48, torque: 420, tyres: { p: { FL: 2.8, FR: 2.8, RL: 2.8, RR: 2.1 }, tgt: { FL: 2.8, FR: 2.8, RL: 2.8, RR: 2.8 }, t: { FL: 88, FR: 88, RL: 88, RR: 88 } }, g: [0.5, 0.5], gRaw: [0.88, 0.88], gMax: [1, 1, 1, 1], gBest: 1.28, trail: [], avg: 128, peakBoost: 1.8, point: 5880,
    last: { rpm: 5880, verdict: 'COLD REV' }, lights: { count: 1, flash: true }, drag: { state: 3, time: 18.88, share: 1, best: 18.88, peak: 1.8 }, curve: new E.Curve(), music: null }, o);
const empty = more({ gear: '', boost: null, oil: null, coolant: null, gearbox: null, iat: null, torque: null, tyres: null, avg: null, point: null, last: null, lights: { count: 0, flash: false }, drag: { state: 0, time: 0, share: 0, best: null, peak: 0 } });
const SLOTS = spec.settings.find((q) => q.key === 'slot1').options.map((q) => q[0]);
PN.forEach((name) => {
    const cr = new Cr(), sc = new PanelScene(cr, name), F = require(path.join(APP, 'font_' + PANELS[name].font)), raw = sc.put.bind(sc);
    sc.put = (k, r, list, al, ac) => {
        flat(list).forEach((g) => {
            const q = F.g[g[0]], z = g[3] || 1; assert.ok(q, name + ': falta a letra "' + g[0] + '"');
            const X = Math.round(g[1] + q[4] * z), Y = Math.round(g[2] + q[5] * z);
            assert.ok(X >= r[0] && Y >= r[1] && X + q[2] * z <= r[0] + r[2] && Y + q[3] * z <= r[1] + r[3], name + ': "' + g[0] + '" cortada em ' + k + ' ' + [X, Y, q[2] * z, q[3] * z] + ' de ' + r);
        });
        raw(k, r, list, al, ac);
    };
    const go = (input, d, o, x) => { const m = new Model(); m.set(input); let w; for (let i = 0; i < 300; i++) w = m.step(1 / 30); sc.draw(w, d, o, 1 / 30, x); };
    const SP = { speed: 238, rpm: 6800, drive: 1, regen: 0, mode: 'sp' }, EV = { speed: 88, rpm: 0, drive: 0, regen: 1, mode: 'ev' };
    go(SP, full, opt, more()); go({ speed: 108, rpm: 0, drive: 1, regen: 0, mode: 'bc' }, full, opt, more()); go(EV, full, Object.assign({}, opt, { festa: 'santos' }), more({ gear: 'D', music: null })); go({ speed: null, rpm: null, drive: 0, regen: 0, mode: null }, none, opt, empty);
    go(SP, full, Object.assign({}, opt, { mph: true, fahrenheit: true, press: 'kpa', power: 'hp', h12: true }), more());
    // qualquer valor em qualquer lugar
    SLOTS.forEach((q) => go(SP, full, Object.assign({}, opt, { slots: [q, q, q, q, q, q, q, q] }), more()));
    assert.strictEqual(cr.u[sc.refs.art].u_b[3], 0, name + ': sem mapa a janela fica fechada');
    sc.map(true); const h = cr.ops[cr.ops.length - 1]; if (PANELS[name].map) assert.ok(h.src_x >= 0 && h.src_y >= 0 && h.src_x + h.src_w <= 1088 && h.src_y + h.src_h <= 480 && Math.abs(h.src_w / h.src_h - h.w / h.h) < 0.02, name + ': recorte do mapa');
    for (const r in cr.r) { const o = cr.r[r]; if (o.w) assert.ok(o.x >= 0 && o.y >= 0 && o.x + o.w <= 1920 && o.y + o.h <= 720, name + ': camada fora do ecrã ' + [o.x, o.y, o.w, o.h]); }
    const layers = Object.keys(sc.refs).length; assert.ok(layers <= 44, name + ': ' + layers + ' camadas');
    sc.drop(); assert.ok(cr.ops.some((o) => o.op === 'cutout' && o.x === undefined), 'as janelas fecham ao sair');
});
// datas festivas, música, cronómetro e curva
const day = (m, d) => E.festa('auto', new Date(2026, m - 1, d)); assert.deepStrictEqual([day(12, 25), day(1, 1), day(6, 13), day(10, 31), day(4, 5), day(8, 1)], ['natal', 'anonovo', 'santos', 'halloween', 'pascoa', null]); assert.strictEqual(E.festa('off', new Date(2026, 11, 25)), null);
const me = new E.Media({ info() {} }); me.meta({ sink: 0, firstLineText: 'Artista', firstLineType: 'ARTIST', secondLineText: 'Canção', secondLineType: 'TITLE' }); assert.strictEqual(me.view().title, 'Canção'); me.meta({ sink: 1, firstLineText: 'x' }); assert.strictEqual(me.view().artist, 'Artista');
const dr = new E.Drag('/nao/existe', { warn() {} }); for (let i = 0; i <= 20; i++) dr.feed(i * 100, 0, false, 0, false); for (let i = 1; i <= 60; i++) dr.feed(2000 + i * 100, i * 2, false, 1.1, false); assert.ok(Math.abs(dr.view().time - 5) < 0.15, 'cronómetro ' + dr.view().time); assert.strictEqual(dr.view().best, null, 'a demonstração não guarda recordes');
const cu = new E.Curve(); cu.feed(4000, 350); assert.ok(Math.abs(cu.maxP - 146.6) < 0.2);
// híbrido: a carga e a autonomia elétrica, do painel da BMW ou, sem isso, da energia da bateria
{ const q = new Data({ info() {}, warn() {} }); assert.deepStrictEqual([q.battery, q.electric], [null, null]); q.energy({ energyDischargeHighVoltageStoragePresentDynamic: 680, energyDischargeHighVoltageStorageMaximalDynamic: 1000, electricRange: 34 }); assert.deepStrictEqual([q.battery, q.electric], [68, 34]);
    q.charge({ displayChargingConditionHighVoltageStorage: 71 }); q.eRange({ displayRangeElectricVehicle: 36 }); assert.deepStrictEqual([q.battery, q.electric], [71, 36]); }
['hudShowHvSoc', 'hudShowHvRange', 'hudHybridSeen', 'hvPowerShow'].forEach((k) => assert.strictEqual(def[k], true, k)); assert.strictEqual(def.hvShow, 'both');
// a potência elétrica: kW pelo máximo das definições, medidos se os houver; a escala passa a kW com o motor parado e volta logo às rotações
{ const { Electric, TRACK, stepFor } = require(path.join(APP, 'power')), { LIST } = require(path.join(APP, 'motores')), e = new Electric(), i = { signed: 0.5, measured: null, electric: true, mode: 'hy', max: 80, regenMax: 60, when: 'engine' }; let r;
    assert.strictEqual(e.feed(i, 0.1).on, false); for (let n = 0; n < 12; n++) r = e.feed(i, 0.1); assert.deepStrictEqual([r.on, r.kw], [true, 40]); assert.strictEqual(e.feed(Object.assign({}, i, { signed: -0.5 }), 0.1).kw, -30);
    assert.strictEqual(e.feed(Object.assign({}, i, { electric: false }), 0.1).on, false); ['mode', 'off'].forEach((when) => { const q = new Electric(); for (let n = 0; n < 20; n++) r = q.feed(Object.assign({}, i, { when }), 0.1); assert.strictEqual(r.on, false); });
    for (let n = 0; n < 60; n++) r = e.feed(Object.assign({}, i, { measured: 25 }), 0.1); assert.ok(Math.abs(r.kw - 25) < 0.5); assert.deepStrictEqual([stepFor(7, 80), stepFor(8, 80), stepFor(7, 200)], [15, 10, 30]);
    Object.keys(LIST).concat(PN).forEach((k) => { const t = TRACK[k]; assert.ok(t && (t.n || t.seg), 'sem faixa de potência: ' + k); t.t.forEach((q) => assert.ok(q.a || (q.p.length >= 2 && q.p.length <= 17), k)); }); }
// as definições do Redline que o HUD lê existem todas
const hudJs = fs.readFileSync(path.join(APP, 'hud.js'), 'utf8'), keys = spec.settings.map((q) => q.key), known = ['hud', 'hudStyle', 'hudComfortMode', 'hudComfortSetup', 'hudHybridMode', 'hudHybridSetup', 'hudMEnabled', 'hudGearFont', 'hudComfort'];
(hudJs.match(/get\('(\w+)'\)/g) || []).map((q) => q.slice(5, -2)).forEach((k) => assert.ok(keys.indexOf(k) >= 0 || known.indexOf(k) >= 0, 'definição em falta: ' + k));
console.log('My Dash: testes passados (' + process.version + ').');
