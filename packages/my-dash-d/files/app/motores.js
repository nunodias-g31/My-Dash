'use strict';
/*
 * Os temas que não desenhamos nós, cada um no motor de onde vem, e a cortina do arranque por cima deles.
 *   b_*  BCS CLUSTER (bcs_*.js, GPL-3.0-or-later)      c_*  Cluster Themes de bimmer-lab (ct_*.js, MIT)
 *   new Motores(ctx, o) -> tick({ id, demo, moving, now }), stop(now)      o: { redline(), shift(), map() (o mapa está a chegar?), media(), slow() }
 * Só um está no ecrã de cada vez; os sinais do carro lêem-se a partir do primeiro uso.
 */
const fs = require('fs'), path = require('path');
const { stepFor } = require('./kw');

const LIST = {
    b_msport: { name: 'M Sport', of: 'msport', hud: 'bcs_apex' }, b_mroad: { name: 'M Road', of: 'mroad', hud: 'bcs_mroad' }, b_id7: { name: 'ID7 M', of: 'id7_m', hud: 'bcs_id7' },
    b_neon: { name: 'Neon Coast', of: 'neon_coast', hud: 'bcs_neon' }, b_pocket: { name: 'Pocket Racer', of: 'pocket_racer', hud: 'bcs_pocket' },
    c_m: { name: 'M', of: 'm', hud: 'dial', boot: 'motor' }, c_mview: { name: 'M view', of: 'mview', hud: 'ramp', boot: 'moldura' }, c_vector: { name: 'Vector', of: 'vector', hud: 'vector', boot: 'vector' },
    c_sport: { name: 'Sport', of: 'sport', hud: 'ponteiro', boot: 'sport' }, c_retro: { name: 'Retro 80s', of: 'retro80s', hud: 'vfd', boot: 'digital' },
};
const PAGES = ['nav', 'media', 'g', 'trip', 'power', 'temps', 'tyres', 'empty'];

/* ---------- BCS CLUSTER ---------- */
class Bcs {
    constructor(ctx, o) { this.ctx = ctx; this.o = o; this.log = ctx.log; this.scene = null; this.key = ''; this.car = null; this.gAt = 0; this.rpmAt = 0; }
    get(k) { return this.ctx.settings.get(k); }
    /* os sinais, com o tradutor do catálogo para o cruise control (bcs_cruise.js EXACT) */
    listen() {
        if (this.car) return;
        const { CarData } = require('./bcs_data'), CR = require('./bcs_cruise'), sig = this.ctx.signals, s = this.ctx.settings, live = () => this.scene && !this.demo;
        const known = (q) => { try { return !!sig.loadConfig(q[0]).fields[q[1]]; } catch (e) { return false; } };
        const signals = sig && Object.assign({}, sig, { find: (what) => (what === 'cruise' && sig.loadConfig ? CR.EXACT.filter(known).map((q) => ({ iface: q[0], field: q[1] })) : []) });
        this.car = new CarData({
            steps: () => s.get('ccSteps'), keepSteps: (v) => s.set('ccSteps', v),
            onSpeed: () => { if (live()) { const n = this.car.now(this.units()); this.scene.speed(n.speed, n.speedNow, n.brake); } },
            onRpm: () => { const t = Date.now(); if (live() && !(this.ev && this.ev.on) && t - this.rpmAt >= 16) { this.rpmAt = t; this.scene.rpm(this.car.rpm); } },
            onG: () => { const t = Date.now(); if (!live() || t - this.gAt < 40) return; this.gAt = t; const f = [this.get('gFlipLat') ? -1 : 1, this.get('gFlipLong') ? -1 : 1]; this.scene.g(this.car.gLat * f[0], this.car.gLong * f[1]); },
            onBc: () => { if (live()) this.scene.next(); },
        });
        this.car.start(Object.assign({}, this.ctx, { signals }), this.log);
    }
    units() { const g = (k) => this.get(k); return { speed: g('speedUnit') === 'mph' ? 'mph' : 'kmh', temp: g('hudTempUnit') === 'f' ? 'f' : 'c', clock: String(g('hudClockUnit')) === '12' ? '12' : '24', power: g('hudPowerUnit') || 'ps', tank: Number(g('tank')) || 46, lhd: true, cruise: true, battery: true }; }
    /* a volta de demonstração, na forma que os temas lêem */
    demoNow(q) {
        const u = this.units(), d = q.demo, e = d.extras, k = u.speed === 'mph' ? 0.621371 : 1, f = (c) => Math.round(u.temp === 'f' ? c * 1.8 + 32 : c), h = new Date(q.now), two = (n) => (n < 10 ? '0' : '') + n, kw = e.torque * d.rpm / 9549, pf = { ps: 1.36, hp: 1.341, kw: 1 }[u.power] || 1, T = e.tyres;
        this.top = Math.max(this.top || 0, kw); this.nm = Math.max(this.nm || 0, e.torque); this.gTop = Math.max(this.gTop || 0, Math.hypot(e.gLat, e.gLong));
        return { still: d.speed < 0.8, slow: d.speed < 0.8, fresh: true, moving: d.speed > 3, speed: Math.round(d.speed * k), speedNow: d.speed * k, speedUnit: u.speed === 'mph' ? 'mph' : 'km/h', turn: null, gear: d.stage === 'P' ? 'P' : 'D' + d.gear, known: true, mode: q.mode === 'sp' ? 'sport' : 'comfort', modeName: { ev: 'ELECTRIC', hy: 'HYBRID', sp: 'SPORT', bc: 'BATTERY' }[q.mode] || 'HYBRID',
            rpm: d.rpm, doors: [0, 0, 0, 0, 0, 0], belts: null, tyres: ['FL', 'FR', 'RL', 'RR'].map((c) => [T.p[c].toFixed(1), f(T.t[c]) + '\u00b0', T.p[c] < T.tgt[c] * 0.9, T.p[c] < T.tgt[c] * 0.9 ? 2 : 1]), tyreUnit: 'bar', tyreC: 32, oilC: d.oil, coolantC: d.coolant, gearboxC: 78, kw, nm: e.torque, oil: f(d.oil), coolant: f(d.coolant), gearbox: f(78), tempUnit: u.temp === 'f' ? '\u00b0F' : '\u00b0C',
            nmPeak: this.nm, powerPeak: Math.round(this.top * pf), power: Math.round(kw * pf), powerUnit: { ps: 'cv', hp: 'hp', kw: 'kW' }[u.power], fuelL: 28, fuel: 0.62, cc: d.speed > 60 ? { on: true, what: 'acc', set: Math.round(90 * k) } : null, hv: { soc: 68, far: Math.round(34 * k), gain: e.hvKw < 0 }, clock: u.clock === '12' ? (h.getHours() % 12 || 12) + ':' + two(h.getMinutes()) : two(h.getHours()) + ':' + two(h.getMinutes()), half: '', outside: '+17.0',
            factory: false, use: ['5.4', 'L/100 km', 0.27], trip: '86', way: '86', brake: e.gLong < -0.12 || d.speed < 0.8, range: Math.round(412 * k), odo: 48210, farUnit: u.speed === 'mph' ? 'mi' : 'km', gLat: e.gLat, gLong: e.gLong, gOk: true, peak: this.gTop };
    }
    /* os kW do fim da escala do conta-rotações (as marcas são as dos milhares) */
    kwTop(max) { const n = Math.ceil((Math.round(this.o.redline() / 50) * 50 + 500) / 1000); return n * stepFor(n, max); }
    /* só elétrico: os números, a unidade e a agulha em kW, sem zona vermelha nem luzes de passagem; a gasolina: tudo como era */
    kwScale(d) {
        const s = this.scene, ev = this.ev, on = !!ev.on; if (!s) return;
        const n = Math.round(s.max / 1000), step = stepFor(n, ev.max), th = s.o.theme; if (on) d.rpm = Math.max(0, ev.kw) / step * 1000;
        if (!s.built || !s.L || !s.L.tach) return;
        const say = (i) => String(on ? i * step : i), part = (r) => Math.round(r / s.max * 1000) / 1000;
        for (let i = 0; i <= n; i++) ['n', 'nL', 'nR'].forEach((k) => s._say(k + i, say(i)));
        s._say('tach_unit', on ? 'kW' : 'rpm x 1000'); s._say('ru', on ? 'kW' : '1/min x1000'); s._say('x1000', on ? 'kW' : '1/min x1000');
        ['shift', 'shift2', 'hex', 'hex2'].forEach((k) => { if (s.L[k] && th !== 'id7_m' && th !== 'pocket_racer') { s._uni(k, 'u_from', on ? 2 : part(s.o.shift * 0.745)); s._uni(k, 'u_to', on ? 3 : part(s.o.shift)); } });
        if (th === 'id7_m') { if (this.zone === undefined || this.zoneOf !== s) { this.zoneOf = s; this.zone = s.skin.zoneOf(s); } ['railL', 'railR'].forEach((k) => { s._uni(k, 'u_red', on ? -2000 : this.zone[0]); s._uni(k, 'u_yel', on ? -2000 : this.zone[1]); }); } else ['marks', 'tach'].forEach((k) => { if (s.L[k] && !(k === 'tach' && th === 'mroad')) s._uni(k, 'u_red', on ? 2 : part(s.o.redline)); });
        if (s.L.figH) s._uni('figH', 'u_color', on ? [1, 1, 1, 1] : s.L.figH.geo.color);
    }
    tick(q) {
        this.listen(); this.demo = q.demo;
        const g = (k) => this.get(k), M = require('./bcs_themes'), red = Math.round(this.o.redline() / 50) * 50, th = LIST[q.id].of, pages = PAGES.filter((p) => g('tp_' + p) !== false), page = g('tPage');
        const key = [th, red, g('sign'), g('tTop'), g('tSky'), g('tMotion'), pages].join('|');
        if (this.scene && key !== this.key) { if (this.scene.state !== 'ready' && this.scene.state !== 'off') { this.scene.show(false, q.moving || this.cut); if (this.scene.state === 'closing') return; } this.close(); }
        if (!this.scene) {
            const { ClusterScene } = require('./bcs_scene'); this.key = key; this.page = undefined;
            this.scene = new ClusterScene({ theme: th, dataDir: this.ctx.dataDir, end: true, bottom: M.BOTTOM.def, sign: !!g('sign'), line: true, redline: red, shift: this.o.shift(), pages: pages.length ? pages : ['empty'], acc: false, speed_top: String(g('tTop') || 260), sky: g('tSky') || 'auto', lang: 'en', motion: g('tMotion') !== false, page, socket: process.env.HUD_CLUSTER_SOCKET || '/dev/shm/cluster-render/render.sock', log: this.log });
            this.scene.on('state', (s) => this.log.info('tema ' + th + ': ' + s)); this.scene.on('page', (p) => { if (g('tPage') !== p) this.ctx.settings.set('tPage', p); });
        }
        const d = q.demo ? this.demoNow(q) : this.car.now(this.units());
        if (!q.demo) { const m = { ev: 'ELECTRIC', hy: 'HYBRID', bc: 'BATTERY' }[q.mode]; if (m) d.modeName = m; d.nm = q.electric ? 0 : d.nm; }
        if (q.assist) d.cc = null; else if (!q.demo) d.cc = q.cc;      // (os ícones são os do My Dash; sem eles, o do tema com a nossa leitura, que não guarda dados antigos: assist.js)
        this.ev = q.ev; this.kwScale(d);
        const turbo = q.demo ? q.demo.boost : this.o.boost(); if (typeof turbo === 'number') d.boost = turbo;      // (o ID7 M deles não conhecia o sinal)
        // a bateria: a que o My Dash leu, se o tema não a reconheceu sozinho; o texto é o escolhido em "Híbrido"
        { const h = q.hv, kb = q.hv.mph ? 0.621371 : 1, soc = d.hv ? d.hv.soc : h.soc, far = d.hv && d.hv.far !== null ? d.hv.far : h.far === null ? null : Math.round(h.far * kb), px = th === 'pocket_racer', unit = h.mph ? 'mi' : 'km';
            d.hv = h.show === 'off' || (soc === null && far === null) ? null : { soc: soc === null ? 0 : Math.round(soc), far, gain: (d.hv && d.hv.gain) || h.gain, text: [h.show !== 'range' && soc !== null ? Math.round(soc) + (px ? '' : '%') : '', h.show !== 'soc' && far !== null ? far + (px ? '' : ' ') + unit : ''].filter(Boolean).join('  ') }; }
        const bad = this.scene.broken(); if (bad.length) return bad.join(', ');
        const up = this.scene.state === 'shown'; if (up && page !== this.page) { this.page = page; if (this.scene.pages.indexOf(page) >= 0) this.scene.page_(page); }
        if (q.demo) { this.scene.speed(d.speed, d.speedNow, d.brake); this.scene.rpm(d.rpm); this.scene.g(d.gLat, d.gLong); }
        if (q.now - (this.upAt || 0) >= 200 || q.now < this.upAt) { this.upAt = q.now; const m = this.o.media(); this.scene.update(d, m ? { title: m.title, artist: m.artist, pos: m.pos, dur: m.dur, art: null, picture: null, plain: true } : null, { live: this.o.map(), msg: 'SEM MAPA', sub: 'Ligue o CarPlay ou o Android Auto' }); }
        // (enquanto o filme passa por cima, só se prepara: q.wait)
        if (q.wait) { if (this.scene.state !== 'ready' && this.scene.want) this.scene.show(false, true); } else this.scene.show(q.demo || d.fresh, !q.demo && !d.fresh);
        return '';
    }
    ready() { return !!this.scene && ['shown', 'intro'].indexOf(this.scene.state) >= 0; }
    /* false: ainda a fechar com a sua animação */
    stop(now) {
        if (!this.scene) return true;
        if (now || ['shown', 'intro', 'start', 'arming', 'closing'].indexOf(this.scene.state) < 0) { this.close(); return true; }
        this.scene.show(false, false, true); return false;
    }
    close() { if (this.scene) { try { this.scene.show(false, true); } catch (e) { /* já fechada */ } this.scene.close(); } this.scene = null; }
}

/* ---------- Cluster Themes ---------- */
class Ct {
    constructor(ctx, o) { this.ctx = ctx; this.o = o; this.app = null; this.now = null; this.subs = []; this.demo = false; ctx.settings.onChange((k) => { const t = this.map(k); if (t) t.forEach((x) => this.emit(x)); }); }
    map(k) { return { speedUnit: ['units'], hudTempUnit: ['tempUnits'], hudBoostUnit: ['pressureUnits'], hudPowerUnit: ['powerUnits'], hudClockUnit: ['clock'], tank: ['tankLitres'], redline: ['redline'], shiftBefore: ['shiftBefore'], coldGuard: ['coldGuard'], smartTemps: ['smartTemps'], mapOn: ['mapInTheme'], keepStrip: ['keepStrip'], holiday: ['holiday'], warnOil: ['warnOil'], warnCoolant: ['warnCoolant'], warnBoost: ['warnBoost'], gFlipLat: ['gFlipLat'], gFlipLong: ['gFlipLong'], gRange: ['gRange'], gTrail: ['gTrail'], night: ['nightDim'], badge: ['badge'] }[k]; }
    emit(k) { const v = this.read(k); this.subs.forEach((f) => f(k, v)); }
    read(k) {
        const g = (n) => this.ctx.settings.get(n), near = (v, l) => l.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
        switch (k) {
        case 'hudLayout': return this.now || 'off';
        case 'byMode': return false;
        case 'units': return g('speedUnit') === 'mph' ? 'us' : 'metric';
        case 'tempUnits': return g('hudTempUnit') === 'f' ? 'f' : 'c';
        case 'pressureUnits': return g('hudBoostUnit') === 'psi' ? 'psi' : 'bar';
        case 'powerUnits': return g('hudPowerUnit') === 'hp' ? 'hp' : 'kw';
        case 'clock': return String(g('hudClockUnit')) === '12' ? '12h' : '24h';
        case 'tankLitres': return Number(g('tank')) || 46;
        case 'redline': return near(this.o.redline(), [5500, 6000, 6500, 7000, 7500]);
        case 'shiftBefore': return near(Number(g('shiftBefore')) || 300, [0, 100, 200, 300, 500, 800, 1000]);
        case 'coldGuard': case 'smartTemps': case 'keepStrip': case 'gFlipLat': case 'gFlipLong': return !!g(k);
        case 'mapInTheme': return !!g('mapOn');
        case 'holiday': return { off: 'off', natal: 'xmas', anonovo: 'newyear' }[g('holiday')] || 'auto';
        case 'warnOil': case 'warnCoolant': case 'warnBoost': case 'gRange': case 'gTrail': return Number(g(k));
        case 'nightDim': return g('night') === 'off' ? 'off' : 'auto';
        case 'badge': return g('badge') === 'none' ? 'none' : '530e';
        case 'badgeBMW': return false;
        case 'demo': return this.demo ? 'on' : 'off';
        default: { const s = this.spec.settings.find((x) => x.key === k); return s && s.default; }
        }
    }
    tick(q) {
        this.spec = this.spec || require('./ct_spec');
        const id = LIST[q.id].of, demo = !!q.demo;
        if (!this.app) {
            const dir = path.join(this.ctx.dataDir || '.', 'cluster_themes'); try { fs.mkdirSync(dir); } catch (e) { /* já existe */ }
            const settings = { get: (k) => this.read(k), set() {}, item: (k) => this.spec.settings.find((x) => x.key === k) || null, onChange: (f) => { this.subs.push(f); }, values: {} };
            const App = require('./ct_hud'); this.demo = demo; this.now = id;
            this.app = new App(Object.assign({}, this.ctx, { settings, dataDir: dir, spec: Object.assign({}, this.ctx.spec, { config: this.spec.config }) })); this.app.start(); return '';
        }
        const turbo = demo ? q.demo.boost : this.o.boost(); if (typeof turbo === 'number') { this.app.boostFes = turbo; this.app.boostFesAt = q.now; }
        { const a = this.app, h = q.hv; a.hvGiven = h.soc !== null; if (h.soc !== null) { a.hvSoc = h.soc; a.hvSocAt = q.now; } a.hvFar = h.far; a.hvPct = h.pct; a.kwOn = q.ev.on; a.kw = q.ev.kw; a.kwStep = stepFor(this.marks(id), q.ev.max); }
        if (demo !== this.demo) { this.demo = demo; this.emit('demo'); }
        if (id !== this.now) { this.now = id; this.emit('hudLayout'); }
        return '';
    }
    marks(id) { return { m: 7, mview: 8, vector: 8, sport: 7 }[id] || Math.ceil(this.read('redline') / 1000); }
    kwTop(max, id) { const n = this.marks(LIST[id].of); return n * stepFor(n, max); }
    /* o mapa aberto no meio: as skins M afastam os ramos */
    wide() { try { return !!this.app && this.app.setting('mapUp') === true; } catch (e) { return false; } }
    ready() { return !!this.app && !!this.app.targetState && this.app.targetState.state === 'shown'; }
    /* as rotações sobem e descem uma vez, como nos outros */
    sweep() { if (this.app) { try { this.app.testShift(); } catch (e) { /* sem carro */ } } }
    stop() { if (this.app) { try { this.app.stop(); } catch (e) { this.ctx.log.warn('Cluster Themes: ' + e.message); } this.app = null; this.subs = []; this.now = null; } return true; }
}

/* Os valores trocáveis de cada tema do Cluster Themes, para a página: guardados no mesmo ficheiro que o motor lê. */
const SENSOR = { rpm: 'Rotações', boost: 'Turbo', torque: 'Binário', power: 'Potência', torquePct: 'Binário %', powerPct: 'Potência %', oil: 'Óleo', coolant: 'Água', intake: 'Ar de admissão', ambient: 'Exterior', speed: 'Velocidade', gLat: 'G lateral', gLong: 'G a travar', fuel: 'Combustível', range: 'Autonomia', hvSoc: 'Bateria', eRange: 'Autonomia elétrica', ePower: 'Potência elétrica', tyrePFL: 'Pneu FE', tyrePFR: 'Pneu FD', tyrePRL: 'Pneu TE', tyrePRR: 'Pneu TD', tyreTFL: 'Pneu FE temp.', tyreTFR: 'Pneu FD temp.', tyreTRL: 'Pneu TE temp.', tyreTRR: 'Pneu TD temp.', shiftAt: 'Ponto passagem', lastShift: 'Última passagem', time: 'Horas' };
class Slots {
    constructor(dir, app) { this.file = path.join(dir || '.', 'cluster_themes', 'slots.json'); this.app = app; this.known = {}; }
    picks() { try { return JSON.parse(fs.readFileSync(this.file, 'utf8')) || {}; } catch (e) { return {}; } }
    list(id) {
        const of = LIST[id].of; if (!this.known[of]) this.known[of] = (require('./ct_hud_data').json('layouts/' + of + '.json') || {}).slots || [];
        const p = this.picks()[of] || {}; return this.known[of].map((s) => { const v = SENSOR[p[s.id]] ? p[s.id] : s.default; return { id: s.id, sensor: v, name: SENSOR[v] || v }; });
    }
    set(id, slot, sensor) {
        const of = LIST[id].of, a = this.app(); if (a) { a.setSlot(of, slot, sensor); return; }
        const p = this.picks(); (p[of] = p[of] || {})[slot] = sensor; try { try { fs.mkdirSync(path.dirname(this.file)); } catch (e) { /* já existe */ } fs.writeFileSync(this.file, JSON.stringify(p)); } catch (e) { /* fica para a próxima */ }
    }
    sensors() { return Object.keys(SENSOR).map((k) => [k, SENSOR[k]]); }
}

class Motores {
    constructor(ctx, o) { this.log = ctx.log; this.b = new Bcs(ctx, o); this.c = new Ct(ctx, o); this.on = null; }
    tick(q) {
        const e = q.id[0] === 'b' ? this.b : this.c, other = e === this.b ? this.c : this.b;
        if (!other.stop(true)) return '';
        this.on = e; return e.tick(q);
    }
    ready() { return !!this.on && this.on.ready(); }
    top(id, max) { return (id[0] === 'b' ? this.b : this.c).kwTop(max, id); }
    wide() { return this.on === this.c && this.c.wide(); }
    sweep() { if (this.on === this.c) this.c.sweep(); }
    stop(now) { if (!this.on) return true; if (!this.on.stop(now)) return false; this.on = null; return true; }
}
module.exports = { LIST, PAGES, Motores, Slots };
