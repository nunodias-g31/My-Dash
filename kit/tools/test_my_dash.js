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
assert.deepStrictEqual(Object.keys(spec.requires), ['cluster-render', 'idrive7-renderd', 'my-dash-d']);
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
// 22 painéis, e as nove skins de HUD nossas mais as dez do Redline, todas para escolher em cada modo
const ALL = Object.keys(LIST).concat(PN), HUDS = NAMES.concat(LAYOUTS, Object.keys(require(path.join(APP, 'hud_bcs')).LIST)); assert.strictEqual(HUDS.length, 27); assert.strictEqual(ALL.length, 22); assert.strictEqual(NAMES.length, 10); assert.strictEqual(LAYOUTS.length, 10);
['Ev', 'Hy', 'Sp', 'Bc'].forEach((m) => ['panel', 'hud'].forEach((t) => {
    const o = spec.settings.find((q) => q.key === t + m).options.map((x) => x[0]); (t === 'panel' ? ALL : HUDS).forEach((n) => assert.ok(o.indexOf(n) >= 0, t + m + ' ' + n));
}));
ALL.forEach((n) => assert.ok(HUDS.indexOf((LIST[n] || PANELS[n]).hud) >= 0, n + ': o HUD a condizer'));
// todos têm o filme de arranque, cada um com a sua marca, cores e desenho, e a sua maneira de abrir (os do BCS CLUSTER trazem-na)
const Film = require(path.join(APP, 'film')), { BOOT } = require(path.join(APP, 'boots')), uniq = (l) => new Set(l).size;
assert.deepStrictEqual(Object.keys(Film.LOOK).sort(), ALL.slice().sort()); assert.deepStrictEqual(Film.marks.NAMES.slice().sort(), ALL.slice().sort());
assert.strictEqual(uniq(ALL.map(Film.film)), 22); assert.strictEqual(uniq(ALL.map((n) => Film.marks.pixels(n).toString("base64"))), 22); assert.strictEqual(uniq(ALL.map((n) => JSON.stringify(Film.LOOK[n].deep))), 22);
ALL.forEach((n) => { assert.strictEqual(Film.marks.pixels(n).length, Film.marks.W * Film.marks.H); const o = Film.LOOK[n]; assert.ok(Film.WAY[o.way] && (!o.ground || Film.GROUND[o.ground]), n); });
const boots = ALL.filter((n) => n.slice(0, 2) !== 'b_').map((n) => (LIST[n] ? LIST[n].boot : n)); assert.strictEqual(boots.length, 17); assert.strictEqual(uniq(boots.map((n) => BOOT[n])), 17); boots.forEach((n) => assert.ok(BOOT[n] && curtain(n).indexOf(BOOT[n]) > 0, n));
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
    sc.drop();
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
// os assistentes: um só módulo; só conta o que o carro diz sem dúvida
{ const { Assist, Guard: Bmw, openFor, level } = require(path.join(APP, 'assist')), As = require(path.join(APP, 'assist_draw')), word = () => '', D2 = 'de.bmw.infotainment.displaydata.DisplayDataServer2.functionalLibraryData', T = 1e6;
    const a = new Assist({}), off = a.view(T, {}); assert.deepStrictEqual([off.limit, off.drive, off.dist, off.steer, off.lane, off.crash, off.hands, off.alarm, off.check.n], [null, null, null, null, null, null, null, false, 0]); assert.strictEqual(As.itemsOf(off, 'apex', null, false, {}).length, 0);
    const say = (icon, state, set, bars) => a.display(D2, { speed: { unitFirstSpeed: 1 }, ldmIconId: icon, ldmIconState: state, ldmAccBars: bars, ldmSetSpeed: { ldmSetSpeedValue: set, ldmSetSpeedColour: 1 } }, word, T);
    say(6, 2, 120, 3); let v = a.view(T, { kmh: 110 }); assert.deepStrictEqual([v.drive.kind, v.drive.state, v.drive.set, v.dist.bars, v.dist.car], ['acc', 'on', 120, 3, true]);
    say(6, 1, 120, 3); assert.strictEqual(a.view(T).drive.state, 'wait'); say(3, 2, 90, 0); v = a.view(T); assert.deepStrictEqual([v.drive.kind, v.dist], ['cc', null]); say(1, 7, 50, 0); v = a.view(T); assert.deepStrictEqual([v.drive.kind, v.drive.state], ['lim', 'warn']);
    say(6, 6, 120, 3); v = a.view(T); assert.deepStrictEqual([v.hands, v.alarm], ['alarm', true]); say(0, 0, 0, 0); assert.strictEqual(a.view(T).drive, null);
    a.limit({ presentClassLimitSpeed: 10, recognitionNoPassing: 1 }, T); v = a.view(T, { kmh: 60 }); assert.deepStrictEqual([v.limit, v.over, v.pass], [50, true, true]); [0, 254, 255, 40].forEach((n) => { a.limit({ presentClassLimitSpeed: n }, T); assert.strictEqual(a.view(T).limit, null); });
    // nomes sem sinal conhecido: só por uma palavra clara, nunca por um número
    a.display(D2, { driver: { handsOffWarning: 3, laneDepartureStatus: 'ACTIVE', frontalCollisionState: 'NO_WARNING' } }, word, T); v = a.view(T); assert.deepStrictEqual([v.hands, v.lane, v.crash], [null, 'on', null]); a.display(D2, { frontalCollisionState: 'ACUTE_WARNING' }, word, T); assert.ok(a.view(T).alarm);
    assert.deepStrictEqual(['ACTIVE', 'STANDBY', 'OFF', 'NO_WARNING', 'ACUTE_WARNING', 'INVALID', 7].map(level), ['on', 'wait', null, null, 'alarm', undefined, undefined]);
    a.menu({ numberCheckControlMessage1: 275, numberCheckControlMessage2: 65534 }, T); v = a.view(T); assert.deepStrictEqual([v.check.n, v.check.fresh, a.view(T + 13000).check.fresh], [1, true, false]);
    // os avisos têm prioridade; IDs desconhecidos não apagam o painel inteiro
    { const ours = 'slot 0x203 status 2: 0x10004f8 class 0 map 1', row = (id, slot, m) => '\nslot ' + (slot || '0x110') + ' status 2: ' + id + ' class 0 map ' + (m === undefined ? 1 : m), q = { alarm: false, unsure: false, check: { fresh: false } }; let ok = {};
        const g = new Bmw(null, () => ok), say2 = (t, n) => { g.asked(n); g.feed(t, n); }; say2('bench', T); assert.strictEqual(openFor(q, g, T + 99000, 'auto'), '', 'sem lugares (simulador) nada se abre');
        say2(ours + row('0x1000500', '0x200') + row('0x1000314', '0x105', 3), T); assert.strictEqual(openFor(q, g, T, 'auto'), '', 'o widget do BC e o aviso do cinto só à espera são normais');
        say2(ours + row('0x1000360', '0x111'), T + 400); assert.deepStrictEqual([openFor(q, g, T + 400, 'auto'), openFor(q, g, T + 400, 'alert')], ['view', '']); say2(ours, T + 800); assert.strictEqual(g.view(T + 2500), false);
        // conteúdo central desconhecido: só uma janela, mesmo horas, em qualquer definição
        [1000, 12000, 60000, 7200000].forEach((n) => { say2(ours + row('0x1000777'), T + n); ['auto', 'alert'].forEach((w) => assert.strictEqual(openFor(q, g, T + n, w), 'mid', 'passados ' + n + ' ms')); });
        { const first = new Bmw(); first.feed(ours + row('0x1000777'), T); assert.ok(first.mid(T)); } const E = T + 7200000; say2(ours, E + 400); assert.ok(g.mid(E + 1000), 'não pisca ao sair'); assert.strictEqual(openFor(q, g, E + 2400, 'auto'), '');
        ok = { [0x1000777]: 1, [0x1000314]: 1 }; say2(ours + row('0x1000777'), E + 4000); assert.strictEqual(openFor(q, g, E + 4000, 'auto'), '', 'aceite pelo condutor'); say2(ours + row('0x1000777') + row('0x1000314', '0x105'), E + 4400); assert.strictEqual(openFor(q, g, E + 4400, 'auto'), 'mid', 'o do cinto nunca se aceita');
        // sem notícias do quadrante: a BMW
        say2(ours, E + 10000); for (let n = 400; n <= 6000; n += 400) g.asked(E + 10000 + n); assert.strictEqual(openFor(q, g, E + 16000, 'alert'), 'panel'); g.feed(ours, E + 16100); assert.strictEqual(openFor(q, g, E + 16100, 'auto'), '');
        say2(ours + row('0x1000778', '0x202'), E + 17000); assert.ok(g.wide(E + 17000)); assert.strictEqual(openFor(q, g, E + 17000, 'auto'), '', 'ID exterior desconhecido não apaga a skin');
        say2(ours + row('0x1000314', '0x202'), E + 20000); assert.strictEqual(openFor(q, g, E + 20000, 'auto'), 'panel', 'aviso conhecido exterior mantém prioridade');
        say2(ours, E + 23000);
        g.asked(E + 90000); assert.strictEqual(g.blind(E + 90000), false, 'depois de um intervalo recomeça a contar'); ['alarm', 'unsure'].forEach((k) => assert.strictEqual(openFor(Object.assign({}, q, { [k]: true }), g, E + 90000, 'alert'), 'all')); }
    // o que o carro deixa de dizer deixa de valer; um alarme não
    { const D1 = 'de.bmw.infotainment.displaydataserver.DisplayDataServer', FA = 'de.bmw.infotainment.fasus.FASuS', FK = FA + '.displayDriverAssistenceSystemLongitudinalGuidance', TS = 'de.bmw.dass.TrafficSignRecognition', old = (x, sym, col, t) => x.display(D1 + '.functionalLibraryData', { ldmSym: sym, ldmSymColor: col }, word, t), fas = (x, on, t) => x.display(FK, { activeFunctionDriverAssistenceSystemLDM: on, valueRequestSpeed: 100 }, word, t);
        // o quadrante antigo: o estado crítico é um alarme, com número ou por palavra, e nunca um ACC ligado normal
        let x = new Assist({}); old(x, 3, 1, T); assert.deepStrictEqual([x.view(T).drive.state, x.view(T).alarm], ['on', false]); old(x, 3, 3, T); assert.strictEqual(x.view(T).drive.state, 'wait');
        [4, 'CRITICAL', 'LDM_SYM_KRITISCH'].forEach((c) => { old(x, 3, 1, T); old(x, 3, c, T); const r = x.view(T); assert.deepStrictEqual([r.drive ? r.drive.state : 'alarm', r.hands, r.alarm], ['alarm', 'alarm', true], String(c)); assert.ok(x.view(T + 3600000).alarm, 'não caduca com o silêncio'); }); old(x, 3, 1, T + 5); assert.strictEqual(x.view(T + 5).alarm, false);
        old(x, 3, 9, T); assert.deepStrictEqual([x.view(T).unsure, x.view(T).alarm], [true, false]); [15, 255, 0, 'INVALID'].forEach((c) => { old(x, 3, c, T); assert.strictEqual(x.view(T).unsure, false); }); old(x, 3, 4, T); x.reset(); assert.strictEqual(x.view(T).alarm, false);
        // um alarme numa fonte ganha a outra que diz que está tudo bem; e, na mesma mensagem, ao valor que vem depois
        x = new Assist({}); x.display(D2, { ldmIconId: 6, ldmIconState: 2 }, word, T); old(x, 3, 4, T); assert.ok(x.view(T).alarm); x = new Assist({}); x.display(D2, { handsOffState: 'ACUTE_WARNING', takeOverState: 'OFF' }, word, T); assert.ok(x.view(T).alarm);
        // FASuS: sozinha vale; cai com o serviço; e cala-se quando o quadrante dá o símbolo por apagado, ou deixa de o dizer
        x = new Assist({}); fas(x, 1, T); assert.ok(x.view(T + 60000).drive); x.link(FA, false); assert.strictEqual(x.view(T + 60000).drive, null); x.link(FA, true); old(x, 0, 0, T); assert.ok(x.view(T).drive, 'um quadrante que nunca mostrou o símbolo não a cala');
        old(x, 1, 1, T); old(x, 0, 0, T + 100); assert.strictEqual(x.view(T + 200).drive, null); old(x, 1, 1, T + 300); assert.ok(x.view(T + 5000).drive); assert.strictEqual(x.view(T + 11000).drive, null);
        // limite e proibição: relidos, caducam em 15 s; se só avisam quando mudam, caem com o serviço
        x = new Assist({}); x.reread(TS, 'presentClassLimitSpeed', { presentClassLimitSpeed: 16 }, T); x.reread(TS, 'recognitionNoPassing', 1, T); let r = x.view(T + 9000); assert.deepStrictEqual([r.limit, r.pass], [80, true]); r = x.view(T + 16000); assert.deepStrictEqual([r.limit, r.pass], [null, false]);
        x.reread(TS, 'recognitionNoPassing', 1, T + 20000); assert.strictEqual(x.view(T + 20000).pass, true, 'também sem limite'); x.reread(TS, 'recognitionNoPassing', 0, T + 21000); assert.strictEqual(x.view(T + 21000).pass, false);
        x = new Assist({}); x.limit({ presentClassLimitSpeed: 16, recognitionNoPassing: 1 }, T); assert.ok(x.view(T + 120000).pass); x.reread(TS, 'presentClassLimitSpeed', undefined, T); assert.ok(x.view(T + 120000).limit, 'uma resposta vazia não conta'); x.link(TS, true); assert.ok(x.view(T).pass); x.link(TS, false); r = x.view(T + 1000); assert.deepStrictEqual([r.limit, r.pass], [null, false]); }
    // cada skin com os seus ícones, todos dentro do ecrã e fora dos lugares da BMW
    const HS = HUDS.map((h) => (h === "turbina" || h === "mare" ? h + "_h" : h)), styles = ALL.concat(HS); assert.strictEqual(uniq(styles.map((s) => JSON.stringify(As.STYLE[s]))), 42); const any = Object.assign({}, As.sample, { crash: 'warn' });
    const KINDS = ['acc', 'cc', 'lim']; styles.forEach((s) => As.IDS.forEach((id) => KINDS.forEach((kind) => { const n = As.glyph(id, As.STYLE[s], { kind, bars: 3, car: true }).length; assert.ok(n > 0 && n <= 18, s + ' ' + id + ' ' + n); })));
    [[ALL, false], [HUDS, true]].forEach(([l, hud]) => l.forEach((s) => { const it = As.itemsOf(any, s, null, hud, {}); assert.strictEqual(it.length, 11, s); it.forEach((i) => assert.ok(As.safe(hud, i.x, i.y, i.z), s + ': ' + i.id + ' ' + [i.x, i.y, i.z])); }));
    // uma escolha que taparia um lugar da BMW não se aplica; as outras sim
    const pick = (o) => As.itemsOf(any, 'apex', { drive: o }, false, {}).find((i) => i.id === 'drive'), base = pick({}); assert.deepStrictEqual([pick({ x: 20, y: 30, z: 150, c: 'azul' })].map((i) => [i.x - base.x, i.y - base.y, i.z > base.z, i.c === As.COLOURS.azul])[0], [20, 30, true, true]); assert.strictEqual(pick({ x: 1372 - base.x, y: 675 - base.y }).x, base.x); assert.strictEqual(pick({ off: 1 }), undefined);
    assert.strictEqual(As.itemsOf(any, 'apex', { crash: { c: 'azul' } }, false, {}).find((i) => i.id === 'crash').c, As.COLOURS.ambar, 'os avisos ficam nas suas cores'); assert.deepStrictEqual([def.asPanel, def.asHud, def.asWin], [true, true, 'auto']); }
// as definições do Redline que o HUD lê existem todas
const hudJs = fs.readFileSync(path.join(APP, 'hud.js'), 'utf8'), keys = spec.settings.map((q) => q.key), known = ['hud', 'hudStyle', 'hudComfortMode', 'hudComfortSetup', 'hudHybridMode', 'hudHybridSetup', 'hudMEnabled', 'hudGearFont', 'hudComfort'];
(hudJs.match(/get\('(\w+)'\)/g) || []).map((q) => q.slice(5, -2)).forEach((k) => assert.ok(keys.indexOf(k) >= 0 || known.indexOf(k) >= 0, 'definição em falta: ' + k));

// o painel original da BMW com o HUD que se quiser
assert.deepStrictEqual(chosen(get({ panelOn: true, panelHy: 'off', hudOn: true, hudHy: 'arc' }), 'hy'), { panel: null, hud: 'arc' }); assert.deepStrictEqual(chosen(get({ panelOn: true, panelHy: 'off', hudOn: true, hudHy: 'turbina' }), 'hy'), { panel: null, hud: 'turbina' });
// o botão BC: cinco toques seguidos, cinco segundos carregado; nem toques soltos, nem a dobrar com os dois sinais, nem já carregado ao ligar
{ const { Bc, next } = require(path.join(APP, 'bc')); let sk = 0, hu = 0; const mk = () => new Bc({ skin: () => sk++, hud: () => hu++ }); let b = mk(), t = 1000;
    b.select({ statusActivationInstrumentPackBC: 1 }, t); for (let i = 2; i <= 5; i++) b.select({ statusActivationInstrumentPackBC: i }, t += 400); assert.strictEqual(sk, 0); b.select({ statusActivationInstrumentPackBC: 6 }, t += 400); assert.strictEqual(sk, 1); for (let i = 7; i < 11; i++) b.select({ statusActivationInstrumentPackBC: i }, t += 5000); assert.strictEqual(sk, 1);
    b = mk(); sk = 0; t = 1000; b.stalk(0, t); b.select({ statusActivationInstrumentPackBC: 0 }, t); for (let i = 1; i <= 5; i++) { b.stalk(64, t += 300); b.select({ statusActivationInstrumentPackBC: i }, t + 5); b.stalk(0, t += 100); } assert.strictEqual(sk, 1, 'uma vez só com os dois sinais'); b.tick(t + 9000); assert.strictEqual(hu, 0);
    t += 9000; b.stalk(64, t); b.tick(t + 4900); assert.strictEqual(hu, 0); b.tick(t + 5000); b.tick(t + 9000); assert.strictEqual(hu, 1, 'uma vez por cada vez que se carrega'); b.stalk(0, t + 9100); assert.strictEqual(sk, 1);
    b = mk(); hu = 0; b.stalk(64, 0); b.tick(90000); assert.strictEqual(hu, 0);
    assert.strictEqual(next(['off', 'a', 'b', 'c'], 'c', {}), 'off'); assert.strictEqual(next(['off', 'a', 'b', 'c'], 'a', { b: 1 }), 'c'); assert.strictEqual(next(['off', 'a', 'b'], 'x', {}), 'off'); assert.strictEqual(next(['off', 'a', 'b'], 'a', { off: 1, a: 1, b: 1 }), 'b'); }
// as cores do HUD acompanham a skin do painel, e uma parte escolhida à mão fica
{ const C = require(path.join(APP, 'hud_colours')), D = require(path.join(APP, 'hud-draw')), R = require(path.join(APP, 'redline')); let p = 'costa'; const v = Object.assign({}, def), f = R.facade({ get: (k) => v[k], set() {}, onChange() {} }, { style: () => 'standard', panel: () => p, mode: () => 'sp' }), pal = () => D.PALETTES[f.get('hudPalette')];
    assert.strictEqual(pal().bar, C.SKIN.costa[0]); p = 'b_neon'; assert.strictEqual(pal().bar, C.SKIN.b_neon[0]); p = null; assert.strictEqual(pal().bar, C.MODE.sp[0]); v.hcBar = 'lima'; assert.strictEqual(pal().bar, D.COLOURS.lima); v.hcBar = 'auto'; v.hudPalette = 'colour'; assert.strictEqual(f.get('hudPalette'), 'colour');
    Object.keys(C.SKIN).forEach((k) => { assert.ok(ALL.indexOf(k) >= 0, k); C.SKIN[k].forEach((c) => assert.ok(/^#[0-9a-f]{6}$/.test(c))); }); assert.strictEqual(def.hudRpmFormat, '10'); }
// o ajuste do ecrã: as camadas saem à volta do centro; o que é da BMW, os ícones e o filme ficam onde estão
{ const F = require(path.join(APP, 'fit')), { ClusterRender } = require(path.join(APP, 'cluster_render_client')), out = [], c = new ClusterRender('t', '/tmp/nada'); c._write = (m) => out.push(m); c.connected = c.ready = c.hostLayers = true; const last = () => { const t = out[out.length - 1].toString(); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); };
    c.sock = {}; const a = c.effect({ target: 'panel', x: 100, y: 100, w: 200, h: 100, fs: 'x' }), b = F.free(() => c.effect({ target: 'panel', x: 10, y: 10, w: 20, h: 20, fs: 'x' })), h = c.effect({ target: 'hud', x: 1, y: 1, w: 20, h: 20, fs: 'x' });
    F.set({ zx: 1.1, zy: 1.2, x: 10, y: 0 }, false); let m = out.map((q) => { const t = q.toString(); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); }).filter((q) => q.op === 'set'); assert.deepStrictEqual(m.map((q) => q.ref), [a]); assert.deepStrictEqual([m[0].x, m[0].y, m[0].sx, m[0].sy], [Math.round((200 - 960) * 1.1 + 960 + 10 - 100), Math.round((150 - 360) * 1.2 + 360 - 50), 1.1, 1.2]);
    c.set(b, { x: 30 }); assert.strictEqual(last().x, 30); c.set(h, { x: 5 }); assert.strictEqual(last().x, 5); c.set(a, { x: 110 }); assert.strictEqual(last().sx, 1.1); c.host('panel', { target: 'map', x: 400, y: 100, w: 600, h: 400 }); m = last(); assert.ok(m.op === 'host' && m.w === 660 && m.h === 480 && m.x >= 0 && m.y >= 0);
    F.set(null, false); assert.strictEqual(last().w, 600); ALL.forEach((k) => { const q = F.read({ [k]: F.fill(k) }, k, null), B = F.BOX[k]; assert.ok(B, k); const e = F.rect([B[0], B[1], B[2] - B[0], B[3] - B[1]], q.f); assert.ok(e[0] >= -24 && e[1] >= -24 && e[0] + e[2] <= 1944 && e[1] + e[3] <= 744, k + e); assert.ok(LIST[k] ? F.MAPS[k] : true, k); const w = F.read({ [k]: { map: 1, mw: 999, mh: 999, mx: 900, ms: 500 } }, k, [500, 200, 400, 300]).map; assert.ok(w.r[0] >= 0 && w.r[0] + w.r[2] <= 1920 && w.r[1] + w.r[3] <= 720 && w.soft === 220); }); c.sock = null; }
// as duas línguas: as folhas de letras dos nossos painéis têm as palavras nas duas, e as definições também
{ const Lang = require(path.join(APP, 'lang')); ['hud', 'mare', 'gt3'].concat(PN.filter((n) => ['costa', 'grelha', 'mare'].indexOf(n) < 0)).forEach((n) => { const g = require(path.join(APP, 'font_' + n)).g; Object.keys(g).filter((k) => Lang.EN[k]).forEach((k) => assert.ok(g[Lang.EN[k]], n + ': falta ' + Lang.EN[k])); });
    Lang.set('en'); assert.strictEqual(Lang.tr('Painel da BMW'), 'BMW cluster'); assert.strictEqual(Lang.word('BATERIA'), 'BATTERY'); assert.strictEqual(Lang.ct('BOOST'), 'BOOST'); assert.strictEqual(Lang.tr('Pico 5200  ·  Limitador 2x'), 'Peak 5200  ·  Limiter 2x'); Lang.set('pt'); assert.strictEqual(Lang.tr('Painel da BMW'), 'Painel da BMW'); assert.strictEqual(Lang.tr('Settings'), 'Definições'); assert.strictEqual(Lang.ct('BOOST BAR'), 'TURBO BAR'); }
// o menu: os separadores do Redline, com todos os subseparadores e motores desenhados, e cada toque a guardar o que diz
async function menu() {
    const { Recorder } = require(path.join(APP, '..', '..', 'kit', 'runtime', 'record')), Th = require(path.join(APP, '..', '..', 'kit', 'runtime', 'themes')), Menu = require(path.join(APP, 'menu')), Skins = require(path.join(APP, 'menu_skins')), v = Object.assign({}, def), it = {}, sl = new MO.Slots('/tmp/nada', () => null);
    spec.settings.forEach((q) => { it[q.key] = q; }); assert.strictEqual(Menu.TABS.length, 10); ['Rotações', 'Passagens', 'Aprendido', 'HUD', 'Tempos', 'Força', 'Kickdown', 'Frio e quente'].forEach((n) => assert.ok(Menu.TABS.indexOf(n) >= 0, 'separador do Redline: ' + n));
    const used = []; [Menu.HUD_TABS, Menu.PANEL_TABS].forEach((T) => Object.keys(T).forEach((k) => (T[k][2] || []).forEach((g) => g.slice(1).forEach((r) => r.forEach((f) => (f[0] === 's' ? f[2].map((q) => q[0]) : [f[1]]).forEach((q) => { assert.ok(it[q], 'definição do menu: ' + q); used.push(q); if (f[0] === 'c' && f[3]) Object.keys(f[3]).forEach((o) => assert.ok(it[q].options.some((w) => w[0] === o), q + ': ' + o)); }))))));
    spec.settings.filter((q) => /^HUD: (?!desempenho)|^Painel: /.test(q.group || '') && !q.hidden).forEach((q) => assert.ok(used.indexOf(q.key) >= 0 || ['hudTest', 'hudWithMap', 'intakeOn'].indexOf(q.key) >= 0, 'fora do menu: ' + q.key));
    assert.deepStrictEqual(it.theme.options.map((o) => o[0]), Skins.LIST.map((o) => o[0])); Skins.LIST.forEach((o) => assert.ok(Object.keys(Th.THEMES.m_red).every((k) => Th.THEMES[o[0]][k] !== undefined), 'tema incompleto: ' + o[0]));
    const seen = new Set(); let last = null, onTab = null; const warns = [], ctx = { ui: { image: async (n, cv) => { last = cv; }, onClick() {} }, settings: { get: (k) => v[k], set(k, x) { v[k] = x; }, onChange() {}, item: (k) => it[k] }, log: { warn: (m) => warns.push(m), info() {} }, theme: () => Th.theme(v.theme), onTab: (f) => { onTab = f; },
        canvas(w, h) { const c = new Recorder(w, h); c.own = true; { const say = c.text; c.text = function (q) { seen.add(String(q)); return say.apply(this, arguments); }; } c.chrome = { tabs: null }; c.hit = []; c.target = (x, y, W_, H_, run, key) => { assert.ok(x >= 0 && y >= 0 && x + W_ <= 1601 && y + H_ <= 521, 'botão fora da página: ' + key + ' ' + [x, y, W_, H_]); c.hit.push([key, run]); }; return c; } };
    const D = { data: () => ({ rpm: 3200, speed: 82, gear: 4, oil: 92, coolant: 89, stage: 'D' }), demo: () => true, electric: () => ({ on: false, kw: -12, max: 80, regenMax: 60 }), shiftPoint: () => ({ rpm: 6200, cold: false }), maxRpm: () => 7000, redline: () => 6500, cue: () => null, peak: () => 5200, downshift: () => 0, intake: () => 30, top: () => ({ rpm: 1, speed: 1, hits: 0 }), shifts: () => [{ at: 1, from: 2, to: 3, rpm: 6100, target: 6200, verdict: 'SPOT ON' }], graded: () => true, tyres: () => null, tyresSeen: () => true, hud: { lead: () => 200, playing: () => false }, lead: () => null, learning: () => true, redlineFrom: () => '', normalShift: () => 6000, shiftMap: { curve: () => [], table: () => ({}), ratio: () => null, ratioProgress: () => ({ n: 0 }) }, lab: { view: () => ({ shifts: [], ratios: {}, curves: {}, perGear: [], kicks: [], gb: 80, minTorque: 150, clear: null }) } };
    let go_ = false, seenBy = { list: [], check: 0 };
    await Menu.start(ctx, { drive: () => D, mode: () => 'hy', status: () => '', moving: () => go_, bmw: () => seenBy, preview() {}, slots: (i) => sl.list(i), setSlot() {}, sensors: () => sl.sensors() });
    const tap = async (k) => { const t = last.hit.find((q) => q[0] === k); assert.ok(t, 'sem botão: ' + k); await t[1](); }, tidy = () => { const k = last.hit.map((q) => q[0]); assert.strictEqual(new Set(k).size, k.length, 'chaves repetidas'); };
    for (let i = 0; i < Menu.TABS.length; i++) { await onTab(i); tidy(); }
    for (const p of ['b_neon', 'c_m', 'c_mview', 'apex', 'off']) { v.panelHy = p; await onTab(3); for (const k of Object.keys(Menu.PANEL_TABS)) { await tap('tab_' + k); tidy(); } await onTab(5); for (const k of Object.keys(Menu.AS_TABS)) { await tap('tab_' + k); tidy(); } }
    for (const h of ['same', 'arc', 'turbina', 'bcs_neon', 'none', 'off']) { v.hudHy = h; await onTab(4); for (const k of Object.keys(Menu.HUD_TABS)) { await tap('tab_' + k); tidy(); const g = Menu.HUD_TABS[k][2]; for (let n = 0; g && g.length > 1 && n < g.length; n++) await tap('grp_' + n); } }
    v.panelHy = 'b_id7'; await onTab(3); await tap('tab_look'); await tap('pBright-'); assert.strictEqual(v.pBright, 90); await tap('pskin_Hycosta'); assert.strictEqual(v.panelHy, 'costa'); await tap('mode_Sp'); await tap('pskin_Spb_mroad'); assert.deepStrictEqual([v.panelSp, v.panelHy], ['b_mroad', 'costa']); await tap('mode_Hy');
    await tap('tab_screen'); await tap('fill'); { const F = require(path.join(APP, 'fit')), q = F.read(v.fitP, 'costa', null); assert.ok(q.f.zx >= 1 && q.f.zy >= 1); } await tap('fitrst'); assert.strictEqual(v.fitP.costa, undefined); await tap('both'); await tap('p10'); await tap('zx+'); await tap('x+'); assert.deepStrictEqual(v.fitP.costa, { zx: 104, x: 10 }); await tap('grp_1'); await tap('mapon'); await tap('mw+'); await tap('ms+'); assert.deepStrictEqual(v.fitP.costa, { zx: 104, x: 10, map: 1, mw: 104, ms: 60 }); await tap('mapon'); assert.ok(!v.fitP.costa.map); await tap('grp_0'); await tap('tab_bc'); await tap('bcin'); assert.deepStrictEqual(v.bcP, { costa: 1 }); await tap('bcnone'); assert.strictEqual(Object.keys(v.bcP).length, 22); assert.ok(!v.bcP.costa); await tap('bcall'); assert.deepStrictEqual(v.bcP, {}); await onTab(5); await tap('tab_icon'); await tap('as_steer'); await tap('z+'); await tap('swazul'); await tap('tab_place'); await tap('p40'); await tap('y+'); assert.deepStrictEqual(v.asP.costa.steer, { z: 115, c: 'azul', x: 0, y: 40 });
    for (let n = 0; n < 30; n++) await tap('y+'); { const q = v.asP.costa.steer, As = require(path.join(APP, 'assist_draw')); As.itemsOf(Object.assign({}, As.sample), 'costa', v.asP.costa, false, {}).forEach((i) => assert.ok(As.safe(false, i.x, i.y, i.z), i.id)); assert.ok(q.y < 700); }
    // uma vista por conhecer só se aceita parado e sem avisos; a do cinto nunca
    { const has = async (k) => { let ok = true; try { await tap(k); } catch (e) { if (!/sem botão/.test(e.message)) throw e; ok = false; } return ok; }, odd = { id: 0x1000777, slot: 0x110, alert: false };
        for (const q of [[true, [odd], 0], [false, [odd], 1], [false, [odd, { id: 0x1000314, slot: 0x105, alert: true }], 0], [false, [], 0]]) { go_ = q[0]; seenBy = { list: q[1], check: q[2] }; await tap('tab_icon'); await tap('tab_bmw'); assert.strictEqual(await has('bmwok'), false); }
        seenBy = { list: [odd], check: 0 }; await tap('tab_icon'); await tap('tab_bmw'); await tap('bmwok'); assert.deepStrictEqual(v.bmwOk, { [0x1000777]: 1 }); seenBy = { list: [], check: 0 }; await tap('bmwno'); assert.deepStrictEqual(v.bmwOk, {}); }
    await tap('tab_icon'); await tap('all'); assert.strictEqual(Object.keys(v.asP).length, 22); await tap('rsk'); assert.ok(!v.asP.costa); await onTab(4); await tap('tab_colours'); await tap('hcBar'); await tap('swciano'); assert.strictEqual(v.hcBar, 'ciano'); await tap('hcreset'); assert.strictEqual(v.hcBar, 'auto');
    assert.deepStrictEqual(warns, []);
    // tudo o que se leu tem inglês; e o menu desenha-se também nessa língua
    { const Lang = require(path.join(APP, 'lang')); spec.settings.filter((q) => q.type !== 'object').forEach((q) => [q.label, q.group].concat((q.options || []).map((o) => o[1]), Object.keys(q.labels || {}).map((k) => q.labels[k])).forEach((t) => { if (t && !/found by the app|gearFromEngine|^Engine$|Rev scale|from the car|Língua/.test(t)) seen.add(t); })); Lang.set('en');
        const miss = Array.from(seen).filter((t) => (/[ãõáéíóúâêôçàÁÂÃÉÍÓÚÇ]/.test(t) || / (de|da|do|no|na|com|para) /.test(t)) && Lang.tr(t) === t && t !== 'Português'); assert.deepStrictEqual(miss, [], 'sem inglês'); for (let i = 0; i < Menu.TABS.length; i++) { await onTab(i); tidy(); } Lang.set('pt'); }
}
// um método repetido numa classe tapa o primeiro sem aviso (foi assim que os temas ct_ ficaram uma vez sem valores)
fs.readdirSync(APP).filter((f) => /\.js$/.test(f)).forEach((f) => {
    let has = null;
    fs.readFileSync(path.join(APP, f), 'utf8').split('\n').forEach((l) => {
        if (/^(const \w+ = )?class /.test(l)) has = Object.create(null);
        const m = has && /^    (static |get |set )?(\w+)\([^)]*\) \{/.exec(l);
        if (m) { const k = (m[1] || '') + m[2]; assert(!has[k], f + ': método repetido ' + k); has[k] = true; }
        if (/^}/.test(l)) has = null;
    });
});
menu().then(() => { console.log('My Dash: testes passados (' + process.version + ').'); process.exit(0); }).catch((e) => { console.error(e); process.exit(1); });
