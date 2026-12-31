'use strict';
/**
 * Painel (1920 x 720, ecrã todo: panels.js) e HUD (800 x 480: hud_skins.js), cada um com as suas camadas.
 * O mapa é o do Maps on cluster, posto pelo cluster-render na janela de cada painel ("host"), por baixo do desenho.
 */
const { PANELS, MODE, pad2 } = require('./panels');
const { SKINS, TEXT } = require('./hud_skins');
const { SIGN, WARN, TEXT16, LABEL } = require('./shaders');
const HudNav = require('./hud-nav');
const { Canvas } = require('./kit/canvas');
const { ZERO, MAXR, PALETTES, REGEN } = require('./model');

const fontOf = (name) => require('./font_' + name);
const DASH = '--';
const MODE_NO = { ev: 0, hy: 1, sp: 2, bc: 3 };
const HUD_WIN = [120, 100, 560, 280], HUD_BMW = [120, 235, 230, 145];
const MAP_SIZE = [1088, 480];

/** As letras de um texto a partir de x: align 0 esquerda, 0.5 centro, 1 direita. */
function row(F, keys, x, y, align, gap, sc) {
    const s = sc || 1, adv = (k) => ((F.g[k] ? F.g[k][6] : 0) + (gap || 0)) * s, w = keys.reduce((n, k) => n + adv(k), 0) - (gap || 0) * s, out = [];
    let at = x - w * (align || 0);
    keys.forEach((k) => { out.push([k, at, y, s]); at += adv(k); });
    return out;
}
const chars = (kind, s) => String(s).split('').map((c) => kind + c);

class Layers {
    constructor(cr, target) { this.cr = cr; this.target = target; this.refs = {}; this.sent = {}; }
    effect(k, r, z, fs, time) {
        const ref = this.refs[k] = this.cr.effect(Object.assign({ target: this.target, klass: 'content', z, fs }, r, time ? { time: true } : {}));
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
        const all = [].concat.apply([], list), F = this.F;
        for (let n = 0; n * 16 < all.length || this.refs[k + n]; n++) {
            const id = k + n;
            if (!this.refs[id]) {
                const ref = this.effect(id, { x: r[0], y: r[1], w: r[2], h: r[3] }, 3, TEXT16);
                this.cr.bind(ref, 'u_atlas', this.refs.sheet); this.cr.uniform(ref, 'u_size', [r[2], r[3]]); this.cr.uniform(ref, 'u_sheet', [F.W, F.H]); this.cr.uniform(ref, 'u_lab', LABEL);
            }
            const d = [], s = [];
            for (let i = 0; i < 16; i++) {
                const it = all[n * 16 + i], g = it && F.g[it[0]], c = it && it[4];
                if (g) { d.push(Math.round(it[1] + g[4]) - r[0], Math.round(it[2] + g[5]) - r[1], g[2], g[3]); s.push(g[0], g[1], c === 2 ? -g[2] : g[2], c === 1 ? -g[3] : g[3]); } else { d.push(0, 0, 0, 0); s.push(0, 0, 0, 0); }
            }
            this.u(id, 'u_d', d, { type: 'vec4' }); this.u(id, 'u_s', s, { type: 'vec4' }); this.u(id, 'u_col', [0.96, 0.98, 1, alpha]); this.u(id, 'u_acc', accent);
        }
    }
    drop() { Object.keys(this.refs).filter((k) => k !== 'sheet').concat(this.refs.sheet ? ['sheet'] : []).forEach((k) => this.cr.drop(this.refs[k])); this.refs = {}; }
}

class PanelScene extends Layers {
    constructor(cr, name) {
        super(cr, 'panel');
        this.def = PANELS[name]; this.mapA = 0; this.live = false; this.hosted = false; this.cuts = {}; this.hist = []; for (let i = 0; i < 33; i++) this.hist.push([0, 0]); this.histT = 0;
        this.sheet(fontOf(this.def.font));
        const art = this.effect('art', { x: 0, y: 0, w: 1920, h: 720 }, 0, this.def.fs, true);
        cr.uniform(art, 'u_map', this.def.map);
        this.effect('sign', { x: this.def.sign[0] - 46, y: this.def.sign[1] - 46, w: 92, h: 92 }, 4, SIGN);
        const at = this.def.warn || [800, 652];
        this.effect('warn', { x: at[0], y: at[1], w: 60, h: 48 }, 4, WARN);
        this.words('warnNo', { x: at[0] + 60, y: at[1], w: 60, h: 48 }, 5, TEXT, 8);
        this.words('signNo', { x: this.def.sign[0] - 46, y: this.def.sign[1] - 46, w: 92, h: 92 }, 5, TEXT, 8);
    }
    /** Pede o mapa para a janela deste painel (ou devolve-o ao seu sítio). */
    map(on) {
        if (on === this.hosted) return;
        this.hosted = on; this.live = false;
        if (!on) { this.cr.unhost('map'); return; }
        const m = this.def.map, k = Math.max(m[2] / MAP_SIZE[0], m[3] / MAP_SIZE[1]), sw = Math.round(m[2] / k), sh = Math.round(m[3] / k);
        this.cr.host('panel', { target: 'map', x: m[0], y: m[1], w: m[2], h: m[3], src_x: Math.round((MAP_SIZE[0] - sw) / 2), src_y: Math.round((MAP_SIZE[1] - sh) / 2), src_w: sw, src_h: sh });
    }
    /** Uma janela por todas as camadas, para o que a BMW mostra por baixo: r = [x, y, largura, altura] ou null. */
    cut(id, r) {
        const j = r ? r.join(',') : '';
        if ((this.cuts[id] || '') === j) return;
        this.cuts[id] = j;
        this.cr._send(r ? { op: 'cutout', target: 'panel', id, x: r[0], y: r[1], w: r[2], h: r[3] } : { op: 'cutout', target: 'panel', id });
    }
    reconnected() { this.cuts = {}; }

    draw(v, d, o, dt) {
        const F = this.F, el = v.electric > 0.5, open = Math.min(1, v.width * 1.4);
        this.mapA += ((this.hosted && this.live ? 1 : 0) - this.mapA) * Math.min(1, dt * 5);
        const soc = d.soc === null ? 0 : d.soc / 100, power = v.signed;
        this.u('art', 'u_a', [Math.min(1, v.speedRaw / 260) * open, power * open, v.rpm / MAXR * open, v.electric]);
        this.u('art', 'u_b', [soc * open, (d.fuel || 0) * open, open * o.bright, this.mapA]);
        this.u('art', 'u_c', [v.gLat, v.gLong, v.phase, MODE_NO[v.mode] || 0]);
        let slide = 0;
        if (this.def.history) {        // uma amostra a cada 0,4 s; o gráfico desliza entre duas
            this.histT += dt;
            while (this.histT >= 0.4) { this.histT -= 0.4; this.hist.push([Math.min(1, v.speedRaw / 200), el ? v.signed : v.rpm / MAXR]); this.hist.shift(); }
            slide = this.histT / 0.4;
            this.u('art', 'u_h', [].concat.apply([], this.hist.slice(1)), { type: 'vec4' });
        }
        this.u('art', 'u_d', [v.speedRaw, 0, o.redline / MAXR, slide]); this.u('art', 'u_ac', v.pal.accent);
        const say = {
            speed: v.speed === null ? DASH : String(v.speed), kmh: v.speedRaw, electric: el, sport: v.mode === 'sp', socN: d.soc === null ? 0 : d.soc, fuelN: d.fuel === null ? 0 : d.fuel * 100, oil: v.oil === null ? DASH : v.oil + '°',
            value: el ? (v.recup ? '-' : '') + Math.round(Math.abs(v.signed) * 100) + '%' : (Math.floor(v.rpm / 100) / 10).toFixed(1), valueName: el ? 'POTÊNCIA' : 'RPM x1000',
            mode: MODE[v.mode] || 'HYBRID', status: v.status.toUpperCase(), accent: v.recup ? REGEN : v.pal.accent,
            soc: d.soc === null ? DASH : Math.round(d.soc) + '%', fuel: d.fuel === null ? DASH : Math.round(d.fuel * 100) + '%', range: d.range === null ? DASH : String(Math.round(d.range)),
            erange: d.erange === null ? DASH : String(Math.round(d.erange)), temp: d.outside === null ? DASH : (d.outside > 0 ? '+' : '') + Math.round(d.outside) + '°', clock: d.clock ? pad2(d.clock.h) + ':' + pad2(d.clock.m) : DASH,
        };
        const paint = (list, c) => list.map((i) => { i[4] = c; return i; }), A = v.show * o.bright;
        const t = {
            v: (k, s, x, y, gap) => row(F, chars(k, s), x, y, 0, gap), r: (k, s, x, y, gap) => row(F, chars(k, s), x, y, 1, gap), c: (k, s, x, y, gap) => row(F, chars(k, s), x, y, 0.5, gap),
            l: (word, x, y, align, hi) => paint(row(F, [word], x, y, align || 0), hi ? 2 : 1), dim: (list) => paint(list, 1),
            put: (k, r, list) => this.put(k, r, list, A, say.accent),
            /** Etiqueta e valor, um por baixo do outro: [nome, valor, em km, x]. */
            info: (k, r, list, dy) => {
                const y = r[1] + 34 + (dy || 0);
                this.put(k, r, list.filter((i) => i[1] !== null).map((i) => { const a = row(F, chars('S', i[1]), i[3], y + 40), z = a[a.length - 1]; return paint(row(F, [i[0]], i[3], y), 1).concat(a, i[2] ? paint(row(F, ['km'], z[1] + F.g[z[0]][6] + 7, y + 40), 1) : []); }), A, say.accent);
            },
            /** Os números à volta do instrumento: 0..7 (x1000) ou 0..100. */
            scale: (cx, cy, r, sweep) => {
                const n = el ? 5 : 7, out = [];
                for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * sweep; out.push(paint(row(F, chars('N', el ? i * 20 : i), cx + Math.sin(a) * r, cy - Math.cos(a) * r + 10, 0.5), 1)); }
                this.put('esc', [Math.round(cx - r - 40), Math.round(cy - r - 40), 2 * r + 80, 2 * r + 80], out, A, say.accent);
            },
        };
        this.def.text(say, t);
        const a = o.sign && d.limit !== null ? v.show : 0, over = d.limit !== null && v.speedRaw > d.limit + 0.5;
        this.u('sign', 'u_p', [a, over ? 1 : 0]);
        this.text('signNo', d.limit === null ? [] : row(F, chars('S', d.limit), 46, 46 + 0.36 * 34, 0.5, 0, 25 / Math.abs(F.g.S0[5])), [0.07, 0.07, 0.07], a);
        this.u('warn', 'u_p', [d.warnings ? v.show : 0]); this.text('warnNo', d.warnings ? row(F, chars('S', d.warnings), 8, 36) : [], [1, 0.74, 0.16], d.warnings ? v.show : 0);
        this.cut(1, d.ccOpen ? [740, 570, 580, 78] : null);
        this.cut(2, o.assist ? [380, 438, 206, 72] : null); this.cut(3, o.assist ? [436, 572, 62, 92] : null);
    }
    drop() { this.cut(1, null); this.cut(2, null); this.cut(3, null); this.map(false); super.drop(); }
}

class HudScene extends Layers {
    constructor(cr, skin) {
        super(cr, 'hud');
        this.skin = SKINS[skin] || null; this.navKey = null; this.sheet(fontOf('hud'));
        const dial = this.skin && this.skin.form === 'dial';
        if (this.skin) {
            const r = dial ? { x: 540, y: 102, w: 132, h: 132 } : { x: 130, y: 104, w: 540, h: 96 };
            cr.uniform(this.effect('gauge', r, 2, this.skin.fs, true), 'u_size', [r.w, r.h]);
        }
        this.words('value', { x: 380, y: 196, w: 150, h: 44 }, 3, TEXT, 8);
    }
    draw(v, d, o, nav) {
        const pal = o.color && PALETTES[o.color] ? PALETTES[o.color] : v.pal;
        if (this.skin) {
            this.u('gauge', 'u_v', [v.a, v.b, v.m, v.regen]); this.u('gauge', 'u_w', [v.width, v.power, v.pulse, v.electric]);
            this.u('gauge', 'u_k', [ZERO, o.redline / MAXR, this.skin.form === 'dial' ? 1 : 0.62, v.phase]); this.u('gauge', 'u_al', [o.bright]);
            pal.c.forEach((c, i) => this.u('gauge', 'u_c' + i, c));
            this.place('gauge', this.gaugeAt.x + o.x, this.gaugeAt.y + o.y, o.size);
        }
        this.place('value', this.valueAt.x + o.x, this.valueAt.y + o.y, o.size);
        const el = v.electric > 0.5, s = { power: el ? (v.recup ? '-' : '') + Math.round(Math.abs(v.signed) * 100) + '%' : (Math.floor(v.rpm / 100) / 10).toFixed(1), soc: d.soc === null ? '' : Math.round(d.soc) + '%', oil: v.oil === null ? '' : v.oil + '°',
            speed: v.speed === null ? '' : String(v.speed), off: '' }[o.value] || '';
        this.text('value', row(this.F, chars('M', s), 148, 34, 1, 0, 0.85), v.recup && o.value === 'power' ? REGEN : [1, 1, 1], s ? v.show * o.bright : 0);
        this.nav(nav, o);
    }
    /** As direções: a imagem do Redline (hud-nav.js), em baixo à direita, enviada só quando muda. */
    nav(m, o) {
        const key = m ? HudNav.navKey(m, { palette: o.navColor }) : '';
        if (!m) { if (this.refs.nav && this.navKey !== '') { this.cr.set(this.refs.nav, { visible: false }); this.navKey = ''; } return; }
        if (!this.refs.nav) {
            this.canvas = new Canvas(HudNav.NW, HudNav.NH); this.navAt = { x: 452, y: 262, w: HudNav.NW, h: HudNav.NH };
            this.refs.nav = this.cr.image(Object.assign({ target: 'hud', klass: 'overlay', z: 1, sampling: 'bilinear', visible: false }, this.navAt));
        }
        const s = o.navSize;
        this.place('nav', Math.min(680 - (HudNav.NW * (1 + s)) / 2, this.navAt.x + o.navX), this.navAt.y + o.navY, s);
        if (key === this.navKey) return;
        HudNav.drawNav(this.canvas, m, { palette: o.navColor });
        this.cr.pixels(this.refs.nav, null, Buffer.from(this.canvas.d.buffer, this.canvas.d.byteOffset, this.canvas.d.length));
        if (!this.navKey) this.cr.set(this.refs.nav, { visible: true });
        this.navKey = key;
    }
}
module.exports = { PanelScene, HudScene, HUD_WIN, HUD_BMW, row };
