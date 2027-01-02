'use strict';
/**
 * Painel (1920 x 720, ecrã todo: panels.js) e HUD (800 x 480: hud_skins.js), cada um com as suas camadas.
 * O mapa é o do Maps on cluster, posto pelo cluster-render na janela de cada painel ("host"), por baixo do desenho.
 */
const { PANELS, MODE, pad2 } = require('./panels');
const { SKINS, TEXT } = require('./hud_skins');
const { SIGN, WARN, TEXT16, LABEL, FESTA } = require('./shaders');
const { OURS, DIAL_C, COLOURS } = require('./hud-draw');
const Gauges = require('./gauges');
const { ZERO, MAXR, PALETTES, REGEN } = require('./model');
const { FEST } = require('./extras');
const { Canvas } = require('./kit/canvas');

const fontOf = (name) => require('./font_' + name);
const DASH = '--', Lang = require('./lang');
const MODE_NO = { ev: 0, hy: 1, sp: 2, bc: 3 };
const MAP_SIZE = [1088, 480];

/** As letras de um texto a partir de x: align 0 esquerda, 0.5 centro, 1 direita. */
function row(F, keys, x, y, align, gap, sc) {
    const s = sc || 1, adv = (k) => ((F.g[k] ? F.g[k][6] : 0) + (gap || 0)) * s, w = keys.reduce((n, k) => n + adv(k), 0) - (gap || 0) * s, out = [];
    let at = x - w * (align || 0);
    keys.forEach((k) => { out.push([k, at, y, s]); at += adv(k); });
    return out;
}
/** As peças [letra, x, y, escala, cor] de listas dentro de listas. */
const flat = (l, out) => { const o = out || []; l.forEach((i) => { if (Array.isArray(i)) { if (typeof i[0] === 'string') o.push(i); else flat(i, o); } }); return o; };
const chars = (kind, s) => String(s).split('').map((c) => kind + c);

class Layers {
    constructor(cr, target) { this.cr = cr; this.target = target; this.refs = {}; this.sent = {}; }
    effect(k, r, z, fs, time, klass) {
        this[k + 'Fs'] = fs;
        const ref = this.refs[k] = this.cr.effect(Object.assign({ target: this.target, klass: klass || this.klass || 'content', z, fs }, r, time ? { time: true } : {}));
        this[k + 'At'] = r;
        return ref;
    }
    sheet(F) {
        this.F = F;
        const ref = this.refs.sheet = this.cr.asset({ target: this.target, format: 'r8', w: F.W, h: F.H, sampling: 'bilinear' });
        this.cr.pixels(ref, null, F.pixels());
    }
    words(k, r, z, fs, n) {
        const ref = this.effect(k, r, z, fs);
        this.cr.bind(ref, 'u_atlas', this.refs.sheet); this.cr.uniform(ref, 'u_size', [r.w, r.h]); this.cr.uniform(ref, 'u_sheet', [this.F.W, this.F.H]);
        this[k + 'N'] = n; this.text(k, [], [1, 1, 1], 0);
    }
    u(k, name, v, opts) {
        // uma entrada que este shader não usa não se envia
        const used = k + '?' + name; if (this.sent[used] === undefined) this.sent[used] = (this[k + 'Fs'] || '').split(new RegExp('\\b' + name + '\\b')).length > 2;
        if (!this.sent[used]) return;
        const s = v.map((x) => Math.round(x * 1e4) / 1e4), j = s.join(' ');
        if (this.sent[k + name] === j) return;
        this.sent[k + name] = j; this.cr.uniform(this.refs[k], name, s, opts);
    }
    place(k, x, y, sc) {
        const j = [x, y, sc].join(' ');
        if (!this.refs[k] || this.sent[k + '@'] === j) return;
        this.sent[k + '@'] = j; this.cr.set(this.refs[k], { x: Math.round(x), y: Math.round(y), sx: sc, sy: sc });
    }
    text(k, list, col, alpha) {
        const d = [], s = [], F = this.F;
        for (let i = 0; i < this[k + 'N']; i++) {
            const it = list[i], g = it && F.g[it[0]], z = it && (it[3] || 1);
            if (g) { d.push(Math.round(it[1] + g[4] * z), Math.round(it[2] + g[5] * z), g[2] * z, g[3] * z); s.push(g[0], g[1], g[2], g[3]); } else { d.push(0, 0, 0, 0); s.push(0, 0, 0, 0); }
        }
        this.u(k, 'u_d', d, { type: 'vec4' }); this.u(k, 'u_s', s, { type: 'vec4' }); this.u(k, 'u_col', col.concat([alpha]));
    }
    /** Listas de qualquer tamanho, em camadas de 16 letras; posições do painel. Cor por peça: 0 valor, 1 etiqueta, 2 destaque. */
    put(k, r, list, alpha, accent) {
        const all = flat(list), F = this.F;
        for (let n = 0; n * 16 < all.length || this.refs[k + n]; n++) {
            const id = k + n;
            if (!this.refs[id]) {
                const ref = this.effect(id, { x: r[0], y: r[1], w: r[2], h: r[3] }, this.tz || 3, TEXT16);
                this.cr.bind(ref, 'u_atlas', this.refs.sheet); this.cr.uniform(ref, 'u_size', [r[2], r[3]]); this.cr.uniform(ref, 'u_sheet', [F.W, F.H]); this.cr.uniform(ref, 'u_lab', LABEL); delete this.sent[id + 'u_lab'];
            }
            const d = [], s = [];
            for (let i = 0; i < 16; i++) {
                const it = all[n * 16 + i], g = it && F.g[it[0]], c = it && it[4], z = it && it[3] || 1;
                if (g) { d.push(Math.round(it[1] + g[4] * z) - r[0], Math.round(it[2] + g[5] * z) - r[1], g[2] * z, g[3] * z); s.push(g[0] + 2048 * (c || 0), g[1], g[2], g[3]); } else { d.push(0, 0, 0, 0); s.push(0, 0, 0, 0); }
            }
            this.u(id, 'u_d', d, { type: 'vec4' }); this.u(id, 'u_s', s, { type: 'vec4' }); const ink = this.ink || { v: [0.96, 0.98, 1], l: LABEL };
            this.u(id, 'u_col', ink.v.concat([alpha])); this.u(id, 'u_lab', ink.l); this.u(id, 'u_acc', ink.a || accent);
        }
    }
    drop() { Object.keys(this.refs).filter((k) => k !== 'sheet').concat(this.refs.sheet ? ['sheet'] : []).forEach((k) => this.cr.drop(this.refs[k])); this.refs = {}; }
}

class PanelScene extends Layers {
    constructor(cr, name) {
        super(cr, 'panel');
        this.def = PANELS[name]; this.mapA = 0; this.live = false; this.hosted = false; this.hist = []; for (let i = 0; i < 33; i++) this.hist.push([0, 0]); this.histT = 0;
        this.sheet(fontOf(this.def.font));
        const art = this.effect('art', { x: 0, y: 0, w: 1920, h: 720 }, 0, this.def.fs, true);
        this.win = this.def.map || null; this.u('art', 'u_map', this.win || [-900, -900, 10, 10]); this.u('art', 'u_ms', [-1]);
        this.effect('sign', { x: this.def.sign[0] - 46, y: this.def.sign[1] - 46, w: 92, h: 92 }, 4, SIGN);
        const at = this.def.warn || [1208, 596];
        this.effect('warn', { x: at[0], y: at[1], w: 60, h: 48 }, 4, WARN);
        this.words('warnNo', { x: at[0] + 60, y: at[1], w: 60, h: 48 }, 5, TEXT, 8);
        this.words('signNo', { x: this.def.sign[0] - 46, y: this.def.sign[1] - 46, w: 92, h: 92 }, 5, TEXT, 8);
    }
    /** O tamanho, o lugar e o degradê do mapa escolhidos pelo condutor (fit.js): m = { r, soft } ou null. */
    window(m) { const r = m ? m.r : this.def.map || null, j = JSON.stringify(m); if (j === this.winKey) return; this.winKey = j; this.win = r; this.u('art', 'u_map', r || [-900, -900, 10, 10]); this.u('art', 'u_ms', [m ? m.soft : -1]); if (this.hosted) { this.hosted = false; this.map(true); } }
    /** Pede o mapa para a janela deste painel (ou devolve-o ao seu sítio). */
    map(on) {
        on = on && !!this.win;
        if (on === this.hosted) return;
        this.hosted = on; this.live = false;
        if (!on) { this.cr.unhost('map'); return; }
        const m = this.win, k = Math.max(m[2] / MAP_SIZE[0], m[3] / MAP_SIZE[1]), sw = Math.round(m[2] / k), sh = Math.round(m[3] / k);
        this.cr.host('panel', { target: 'map', x: m[0], y: m[1], w: m[2], h: m[3], src_x: Math.round((MAP_SIZE[0] - sw) / 2), src_y: Math.round((MAP_SIZE[1] - sh) / 2), src_w: sw, src_h: sh });
    }

    /** v: modelo; d: dados do carro; o: definições; x: o resto (mudança, turbo, pneus, cronómetro...: main.js). */
    draw(v, d, o, dt, x, ev) {
        // em modo elétrico a escala é em kW (power.js); sem isso, o painel fica nas rotações
        ev = ev || { on: v.electric > 0.5, kw: v.signed * 80, max: 80 };
        v = Object.assign({}, v, { signed: Math.max(-1, Math.min(1, ev.kw / ev.max)), electric: ev.on ? v.electric : 0 });
        const F = this.F, el = v.electric > 0.5, open = Math.min(1, v.width * 1.4), def = this.def, mph = o.mph, bright = o.bright * (o.night ? (this.def.inkN ? 0.8 : 0.66) : 1);
        this.mapA += ((this.hosted && this.live ? 1 : 0) - this.mapA) * Math.min(1, dt * 5);
        const N = (n, f) => (typeof n === 'number' && isFinite(n) ? f(n) : null), str = (n, f) => { const r = N(n, f); return r === null ? DASH : String(r); }, w = (n) => Math.max(0, Math.min(1, n || 0));
        const deg = (c) => Math.round(o.fahrenheit ? c * 9 / 5 + 32 : c), T = (c) => str(c, (n) => deg(n) + '°'), km = (n) => Math.round(mph ? n * 0.621371 : n), bar = (b) => (o.press === 'psi' ? String(Math.round(b * 14.5038)) : o.press === 'kpa' ? String(Math.round(b * 100)) : b.toFixed(1));
        const pf = { ps: 1.35962, hp: 1.34102, kw: 1 }[o.power] || 1.35962, kw = x.torque === null || el ? null : x.torque * v.rpm / 9549, soc = d.soc === null ? 0 : d.soc / 100;
        this.open = open; this.redAt = o.redline / MAXR; this.nightAt = o.night ? 1 : 0; this.gAt = x.g; this.ready = true;
        this.u('art', 'u_b', [soc * open, (d.fuel || 0) * open, bright, this.mapA * w((v.intro - 0.74) / 0.26)]);      // (o mapa abre no fim do arranque)
        this.u('art', 'u_e', [o.strip ? 1 : 0, v.intro, x.lights.flash && !el ? 1 : 0, el ? w(Math.abs(v.signed)) : x.lights.count]);
        let slide = 0;
        if (def.history) {        // uma amostra a cada 0,4 s; o gráfico desliza entre duas
            this.histT += dt;
            while (this.histT >= 0.4) { this.histT -= 0.4; this.hist.push([Math.min(1, v.speedRaw / 200), el ? v.signed : v.rpm / MAXR]); this.hist.shift(); }
            slide = this.histT / 0.4; this.slideAt = Date.now();
            this.u('art', 'u_h', [].concat.apply([], this.hist.slice(1)), { type: 'vec4' });
        }
        if (def.curve) this.u('art', 'u_h', x.curve.uniform({ kw: 200, nm: 500 }), { type: 'vec4' });
        if (def.g) { const t = []; for (let i = 0; i < 12; i++) { const q = (o.trail && x.trail[i]) || x.g; t.push(q[0], q[1]); } this.u('art', 'u_g', t, { type: 'vec4' }); this.u('art', 'u_gm', x.gMax.map((n) => Math.min(1, n))); }
        this.ink = o.night && def.inkN ? def.inkN : def.ink;
        this.slide = slide; this.u('art', 'u_ac', v.pal.accent); this.move(v);

        const ty = x.tyres || { p: {}, tgt: {}, t: {} }, K = ['FL', 'FR', 'RL', 'RR'], GR = { 'SPOT ON': 'PERFEITA', EARLY: 'CEDO', LATE: 'TARDE', LIMITER: 'LIMITE', 'COLD REV': 'MOTOR FRIO' };
        const say = {
            speed: str(v.speed, km), kmh: v.speedRaw, mph, electric: el, sport: v.mode === 'sp', mode: MODE[v.mode] || 'HYBRID', modeS: v.mode === 'bc' ? 'BATERIA' : MODE[v.mode] || 'HYBRID', status: v.status.toUpperCase(), accent: v.recup ? REGEN : v.pal.accent,
            value: el ? String(Math.round(ev.kw)) : String(Math.round(v.rpm / 10) * 10), valueName: el ? 'POTÊNCIA kW' : 'RPM', rpmK: String(Math.round(v.rpm / 10) * 10), pct: Math.round(Math.abs(v.signed) * 100) + '%',
            soc: str(d.soc, (n) => Math.round(n) + '%'), fuel: str(d.fuel, (n) => Math.round(n * 100) + '%'), range: str(d.range, km), erange: str(d.erange, km), temp: str(d.outside, (n) => (deg(n) > 0 ? '+' : '') + deg(n) + '°'),
            clock: d.clock ? (o.h12 ? String(d.clock.h % 12 || 12) : pad2(d.clock.h)) + ':' + pad2(d.clock.m) : DASH, oil: T(x.oil), coolant: T(x.coolant), gearbox: T(x.gearbox), intake: T(x.iat), gear: x.gear || DASH[0],
            boost: str(x.boost, bar), torque: el ? '0' : str(x.torque, (n) => Math.round(n / 5) * 5), power: el ? '0' : str(kw, (n) => Math.round(n * pf)), uPow: { ps: 'cv', hp: 'hp', kw: 'kW' }[o.power] || 'cv', uPowL: 'POTÊNCIA',
            g: Math.hypot(x.gRaw[0], x.gRaw[1]).toFixed(2), gBest: x.gBest.toFixed(2), avg: str(x.avg, km), peakBoost: bar(x.peakBoost), point: str(x.point, (n) => Math.round(n / 10) * 10), lastRpm: str(x.last && x.last.rpm, (n) => n), grade: x.last ? GR[x.last.verdict] || '' : '',
            tyres: K.map((k) => str(ty.p[k], bar)), tyreT: K.map((k) => T(ty.t[k])), tyreState: K.map((k) => { const p = ty.p[k], g = ty.tgt[k]; return typeof p !== 'number' ? -1 : g && p < g * 0.85 ? 1 : typeof ty.t[k] === 'number' && ty.t[k] < 15 ? 0.1 : 0.5; }),
            drag: x.drag, dragPeak: bar(x.drag.peak), music: x.music, maxP: String(Math.round(x.curve.maxP * pf)), maxT: String(Math.round(x.curve.maxT)), greet: o.festa ? { natal: 'FELIZ NATAL', anonovo: 'FELIZ ANO NOVO', santos: 'SANTOS POPULARES', halloween: 'HALLOWEEN', pascoa: 'FELIZ PÁSCOA' }[o.festa] : '',
            boostN: w((x.boost || 0) / 1.6), torqueN: el ? 0 : w((x.torque || 0) / 450), powerN: el ? 0 : w((kw || 0) / 200), coolantN: w(((x.coolant || 40) - 40) / 90), oilN: w(((x.oil || 40) - 40) / 110), soc01: soc, fuel01: d.fuel || 0,
        };
        if (def.x) this.u('art', 'u_x', def.x(say)); if (def.y) this.u('art', 'u_y', def.y(say));
        // cor de um valor: vermelho a piscar acima do limite; frio azul, a aquecer amarelo (se pedido)
        const blink = Math.floor(Date.now() / 300) % 2 === 0, hot = (n, lim, cold, warm) => (typeof n !== 'number' ? 0 : lim > 0 && n >= lim ? (blink ? 3 : 0) : o.smart && n < cold ? 4 : o.smart && n < warm ? 5 : 0);
        const tone = { 'ÓLEO': hot(x.oil, o.warnOil, 50, 80), 'ÁGUA': hot(x.coolant, o.warnCoolant, 50, 75), TURBO: hot(x.boost, o.warnBoost, -9, -9), 'COMBUSTÍVEL': d.fuel !== null && d.fuel < 0.1 ? 3 : 0, EXTERIOR: o.smart && d.outside !== null && d.outside <= 3 ? 4 : 0 };
        const SLOT = { range: ['AUTONOMIA', say.range, 1], erange: ['ELÉTRICA', say.erange, 1], soc: ['BATERIA', say.soc], fuel: ['COMBUSTÍVEL', say.fuel], temp: ['EXTERIOR', say.temp], clock: ['HORAS', say.clock], oil: ['ÓLEO', say.oil], coolant: ['ÁGUA', say.coolant], gearbox: ['CAIXA', say.gearbox], intake: ['ADMISSÃO', say.intake],
            boost: ['TURBO', say.boost], torque: ['BINÁRIO', say.torque], power: ['POTÊNCIA', say.power], g: ['FORÇA G', say.g], gbest: ['MELHOR', say.gBest], avg: ['MÉDIA', say.avg], peak: ['PICO', say.peakBoost], point: ['PONTO', say.point], last: ['PASSAGEM', say.lastRpm], rpm: ['RPM', say.rpmK], best: ['TEMPO', x.drag.best ? x.drag.best.toFixed(2) : DASH],
            fl: ['PNEU FE', say.tyres[0]], fr: ['PNEU FD', say.tyres[1]], rl: ['PNEU TE', say.tyres[2]], rr: ['PNEU TD', say.tyres[3]] };
        let slotN = 0;
        const paint = (list, c) => list.map((i) => { i[4] = c; return i; }), A = v.show * bright, unit = mph ? 'mi' : 'km';
        const wide = (list) => list.reduce((m, i) => Math.max(m, i[1] + (F.g[i[0]] ? F.g[i[0]][6] : 0) * (i[3] || 1)), 0);
        const t = {
            v: (k, s, a, y, gap) => paint(row(F, chars(k, s), a, y, 0, typeof gap === 'number' ? gap : 0), typeof gap === 'string' ? tone[gap] || 0 : 0), r: (k, s, a, y, gap) => row(F, chars(k, s), a, y, 1, gap), c: (k, s, a, y, gap) => row(F, chars(k, s), a, y, 0.5, gap),
            l: (word, a, y, align, hi) => (word ? paint(row(F, [mph && word === 'km/h' ? 'mph' : mph && word === 'km' ? 'mi' : Lang.word(word)], a, y, align || 0), hi ? 2 : 1) : []), dim: (list) => paint(list, 1),
            /** Um lugar que o condutor pode trocar (definições "Valor 1..8"): [nome, valor]. */
            slot: (name, val, dist) => { const s = SLOT[o.slots[slotN++]]; return s || [name, val, dist]; },
            put: (k, r, list) => this.put(k, r, list, o.strip && r[1] >= 590 ? 0 : A, say.accent),
            /** Etiqueta e valor, um por baixo do outro: [nome, valor, em km, x]. */
            info: (k, r, list, dy) => {
                const y = r[1] + 34 + (dy || 0), L = list.filter((i) => i[1] !== null);
                t.put(k, r, L.map((i, n) => {
                    const s = t.slot(i[0], i[1], i[2]), nm = Lang.word(s[0]), room = (L[n + 1] ? L[n + 1][3] : r[0] + r[2]) - i[3] - 10;
                    const fit = (z) => { const a = paint(row(F, [nm], i[3], y, 0, 0, Math.min(1, room / F.g[nm][6])), 1), b = paint(row(F, chars('S', s[1]), i[3], y + 40, 0, 0, z), tone[s[0]] || 0), e = wide(b); return a.concat(b, s[2] ? paint(row(F, [unit], e + 7 * z, y + 40, 0, 0, z), 1) : []); };
                    let out = fit(1); const over = (wide(out.slice(1)) - i[3]) / room; if (over > 1) out = fit(1 / over);
                    return out;
                }));
            },
            /** Os números à volta do instrumento: 0..7 (x1000) ou 0..100. */
            scale: (cx, cy, r, sweep) => {
                const n = el ? 4 : 7, out = [];
                for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * sweep; out.push(paint(row(F, chars('N', el ? Math.round(i * ev.max / 4) : i), cx + Math.sin(a) * r, cy - Math.cos(a) * r + 10, 0.5), 1)); }
                t.put('esc', [Math.round(cx - r - 40), Math.round(cy - r - 40), 2 * r + 80, 2 * r + 80], out);
            },
        };
        /** A escala por baixo da fita da Maré: rotações, ou kW com o zero a meio caminho. */
        t.ribbon = (x, w, y, zero) => t.put('fita', [x - 20, y - 24, w + 40, 34], el ? [t.l('A RECUPERAR', x + 4, y, 0)].concat([0, 0.25, 0.5, 0.75, 1].map((f) => { const at = x + (zero + f * (1 - zero)) * w; return t.dim(f === 1 ? row(F, chars('N', Math.round(f * ev.max)), at, y, 1) : t.c('N', Math.round(f * ev.max), at, y)); })) : [0, 1, 2, 3, 4, 5, 6, 7].map((n) => t.dim(t.c('N', n, Math.max(x + 8, Math.min(x + w - 8, x + n / 7 * w)), y))));
        def.text(say, t);
        if (o.badge && F.g[o.badge]) t.put('emb', [1180, 690, 150, 30], [t.l(o.badge, 1320, 714, 1)]);
        if (def.music) this.song(x.music, v.show * bright);
        this.party(o.festa, v.show * bright);
        const a = o.sign && !o.assist && d.limit !== null ? v.show : 0, over = d.limit !== null && v.speedRaw > d.limit + 0.5;
        this.u('sign', 'u_p', [a, over ? 1 : 0]);
        this.text('signNo', d.limit === null ? [] : row(F, chars('S', d.limit), 46, 46 + 0.36 * 34, 0.5, 0, 25 / Math.abs(F.g.S0[5])), [0.07, 0.07, 0.07], a);
        const wa = d.warnings && !o.assist && !(o.strip && !def.warn) ? v.show : 0;
        this.u('warn', 'u_p', [wa]); this.text('warnNo', d.warnings ? row(F, chars('S', d.warnings), 8, 36) : [], [1, 0.74, 0.16], wa);
    }
    /** Só o que se mexe: chamado 60 vezes por segundo; o resto (draw), 30. */
    move(v) {
        if (!this.ready) return; const k = this.open, g = this.gAt;
        this.u('art', 'u_m', [Math.min(1, v.speedAt / 260) * k, v.signed * k, v.rpm / MAXR * k, v.electric, g[0], g[1], v.phase, MODE_NO[v.mode] || 0, v.speedAt, this.nightAt, this.redAt, this.def.history ? Math.min(1, this.slide + (Date.now() - this.slideAt) / 400) : this.slide], { type: 'vec4' });
    }
    /** A música a tocar: uma imagem pequena, enviada só quando muda. */
    song(m, alpha) {
        const r = this.def.music, key = m ? [m.title, m.artist, m.share === null ? '' : Math.round(m.share * 100)].join('|') : '';
        if (!this.refs.song) { if (!m) return; this.refs.song = this.cr.image({ target: 'panel', klass: 'content', z: 3, x: r[0], y: r[1], w: r[2], h: r[3], sampling: 'bilinear' }); this.songCv = new Canvas(r[2], r[3]); this.songKey = null; }
        if (key !== this.songKey) {
            const cv = this.songCv, cutTo = (s, size, font) => { let z = s; while (z.length > 1 && cv.textWidth(z, size, { font }) > r[2] - 32) z = z.slice(0, -2); return z === s ? s : z.trim() + '...'; };
            this.songKey = key; cv.clear();
            if (m) { cv.text(cutTo(m.title, 26, 'bold'), 16, 62, 26, '#f4f8ff', { font: 'bold' }); cv.text(cutTo(m.artist, 20, 'label'), 16, 94, 20, '#8f9bad', { font: 'label' }); if (m.share !== null) { cv.fillRect(16, 124, r[2] - 32, 4, '#20252d'); cv.fillRect(16, 124, Math.round((r[2] - 32) * m.share), 4, '#dfe9ff'); } }
            this.cr.pixels(this.refs.song, null, Buffer.from(cv.d.buffer, cv.d.byteOffset, cv.d.length));
        }
        const q = Math.round((m ? alpha : 0) * 20) / 20; if (q !== this.songA) { this.songA = q; this.cr.set(this.refs.song, { opacity: q }); }
    }
    party(name, alpha) {
        if (!name) { if (this.refs.festa) { this.cr.drop(this.refs.festa); delete this.refs.festa; } return; }
        if (!this.refs.festa) { this.effect('festa', { x: 0, y: 0, w: 1920, h: 720 }, 6, FESTA, true); delete this.sent['festau_f']; }
        this.u('festa', 'u_f', [FEST[name], alpha]);
    }
    drop() { this.map(false); super.drop(); }
}

/**
 * O mostrador do HUD: uma imagem por baixo da do Redline (hud.js chama show e drop, na ligação dele); o ciclo principal chama tick a cada passo. Só se pinta o
 * que mudou no valor de um pixel, no máximo 45 vezes por segundo, e só se envia o rectângulo que mudou (gauges.js).
 */
const GAUGE_AT = { band: [-70, -36].concat(Gauges.BAND), dial: [DIAL_C[0] - 66, DIAL_C[1] - 66].concat(Gauges.DIAL) };
class HudGauge extends Layers {
    constructor() { super(null, 'hud'); this.live = false; this.style = ''; this.f = null; this.playing = false; }
    show(cr, f, r, playing) {
        const style = f ? f.opts.style : '', kind = OURS[style], at = GAUGE_AT[kind];
        if (style !== this.style || cr !== this.cr) {
            this.drop(); this.cr = cr; this.style = style;
            if (at) { this.refs.gauge = cr.image({ target: 'hud', klass: 'content', z: -1, x: 0, y: 0, w: at[2], h: at[3], iw: at[2], ih: at[3], fps: 60, sampling: 'bilinear' }); this.g = new Gauges.Gauge(style); this.was = Buffer.alloc(at[2] * at[3] * 4); this.key = ''; this.first = true; this.next = 0; }
        }
        this.f = f; this.playing = playing; this.live = true;
        if (!at) return;
        // escala a partir do centro da camada, como o cluster-render faz
        const k = r.w / 400, x = r.x + at[0] * k, y = r.y + at[1] * k;
        this.place('gauge', x - at[2] * (1 - k) / 2, y - at[3] * (1 - k) / 2, k);
        this.kind = kind;
    }
    tick(v, o) {
        const f = this.f; if (!this.refs.gauge || !f) return;
        const rpm = Math.min(1, (isFinite(f.d.rpm) ? f.d.rpm : 0) / MAXR), p = this.playing, cue = f.cue, flash = f.opts.lights && (cue.shift || cue.limiter) ? (f.blink ? 1 : -1) : 0, E = !p && v.electric > 0.5;
        const hex = (c) => (COLOURS[c] ? [1, 3, 5].map((i) => parseInt(COLOURS[c].slice(i, i + 2), 16) / 255) : null), own = hex(o.bar), pal = own ? { c: [own.map((n) => n * 0.45), own, own.map((n) => n * 0.4 + 0.6)] } : o.skin ? { c: o.skin } : o.color && PALETTES[o.color] ? PALETTES[o.color] : p ? PALETTES.sp : PALETTES[v.mode === 'bc' ? 'hy' : v.mode] || v.pal;      // (a cor do modo, já a de chegada: cada cor nova são duas imagens por pintar)
       
        const fine = (n) => Math.round(n * 540) / 540, r2 = (n) => Math.round(n * 50) / 50, peak = !E && (f.peak || 0) > f.d.rpm + 150 ? Math.min(1, f.peak / MAXR) : 0;
        const s = { a: p ? 0 : fine(v.a), b: fine(p ? rpm : v.b), m: fine(p ? rpm : v.m), regen: !p && v.regen > 0.5 ? 1 : 0, electric: p ? 0 : v.electric > 0.5 ? 1 : 0, zero: ZERO, red: f.redline / MAXR, flash: E ? 0 : flash, shift: f.shift / MAXR, peak: Math.round(peak * 200) / 200, top: o.max || 80, c: pal.c.map((c) => c.map(r2)), rd: hex(o.red) || [0.92, 0.22, 0.25] };
        // a abertura, e a passagem entre motores: o mostrador aparece e apaga-se, sem se enviar nada
        const al = r2(o.bright * (p ? 1 : Math.min(1, v.width * 1.3))); if (al !== this.al) { this.al = al; this.cr.set(this.refs.gauge, { opacity: al }); }
        /* no máximo 400 KB por segundo, e por isso até 60 passos por segundo com o que costuma mudar (uns 6 KB): a ligação ao quadrante é a mesma do painel */
        const key = JSON.stringify(s), now = Date.now(); if (key === this.key || (!this.first && now < this.next)) return; this.key = key;
        const G_ = this.g, was = this.was, d = Buffer.from(G_.paint(s).buffer, G_.cv.d.byteOffset, G_.cv.d.length), W = G_.w; let n = d.length;
        if (this.first) { if (this.cr.pixels(this.refs.gauge, null, Buffer.from(d)) !== false) { this.first = false; d.copy(was); } }
        else { const b = Gauges.boxOf(d, was, W, G_.h); if (!b) return; n = b.w * b.h * 4; const out = Buffer.allocUnsafe(n); for (let y = 0; y < b.h; y++) { const at = ((b.y + y) * W + b.x) * 4; d.copy(out, y * b.w * 4, at, at + b.w * 4); d.copy(was, at, at, at + b.w * 4); } this.cr.pixels(this.refs.gauge, [b], out); }
        this.next = now + Math.max(14, Math.min(120, n / 410));
    }
    drop() { this.live = false; if (this.cr && this.refs.gauge) this.cr.drop(this.refs.gauge); this.refs = {}; this.sent = {}; this.style = ''; this.f = null; this.al = null; this.g = this.was = null; }
}
module.exports = { Layers, PanelScene, HudGauge, row, flat };
