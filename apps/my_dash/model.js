'use strict';
/**
 * O que a Maré mostra, a partir dos sinais do carro: sem desenho nem ligações, para se poder testar sozinho.
 *   const m = new Model();  m.set({ speed, rpm, drive, regen, mode, oil, ready })  m.step(dt) -> o que desenhar
 */
const { Chase } = require('./chase');
const MAXR = 7000;
const ENGINE_RPM = 400;                     // abaixo disto o motor está parado
const ZERO = 0.30;                          // o zero elétrico na fita (à esquerda: recuperação)
const PALETTES = {
    ev: { c: [[0.12, 0.76, 0.70], [0.18, 0.71, 1.0], [0.62, 0.92, 1.0]], accent: [0.08, 0.88, 0.80], tint: [0.05, 0.17, 0.22] },
    hy: { c: [[0.13, 0.40, 1.0], [0.22, 0.65, 1.0], [0.68, 0.88, 1.0]], accent: [0.16, 0.56, 1.0], tint: [0.05, 0.14, 0.25] },
    sp: { c: [[1.0, 0.55, 0.22], [1.0, 0.33, 0.24], [1.0, 0.78, 0.68]], accent: [1.0, 0.27, 0.10], tint: [0.23, 0.07, 0.08] },
};
/* Cores fixas, para quem não as quer ligadas ao modo. */
[['azul', PALETTES.hy], ['agua', PALETTES.ev], ['laranja', PALETTES.sp],
    ['branco', { c: [[0.62, 0.68, 0.72], [0.86, 0.90, 0.93], [1, 1, 1]], accent: [0.92, 0.95, 0.97], tint: [0.08, 0.10, 0.12] }],
    ['ambar', { c: [[0.95, 0.45, 0.08], [1, 0.62, 0.16], [1, 0.86, 0.55]], accent: [1, 0.70, 0.28], tint: [0.18, 0.10, 0.03] }],
    ['vermelho', { c: [[0.75, 0.05, 0.12], [0.98, 0.16, 0.20], [1, 0.62, 0.60]], accent: [1, 0.36, 0.38], tint: [0.22, 0.03, 0.05] }],
    ['violeta', { c: [[0.42, 0.22, 0.95], [0.68, 0.36, 1], [0.92, 0.76, 1]], accent: [0.78, 0.58, 1], tint: [0.13, 0.06, 0.24] }],
].forEach((x) => { PALETTES[x[0]] = x[1]; });
const REGEN = [0.35, 0.88, 0.49];
const isNum = (v) => typeof v === 'number' && isFinite(v);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

/* O modo de condução (FES actualValueModeDrivingExperience), nomes ou números. */
const PHEV = { 15: 'sp', 16: 'sp', 17: 'hy', 18: 'hy', 19: 'hy', 20: 'ev', 21: 'ev', 22: 'bc', 23: 'sp' };
function modeOf(x) {
    if (x === undefined || x === null) return null;
    const n = Number(x);
    if (!isNaN(n) && String(x).trim() !== '') return PHEV[n] || (n >= 1 && n <= 3 ? 'sp' : n >= 4 && n <= 10 ? 'hy' : null);
    const s = String(x).toUpperCase();
    if (/SPORT/.test(s)) return 'sp';
    if (/BATTERY/.test(s)) return 'bc';
    if (/ELECTRIC/.test(s)) return 'ev';
    if (/^PHEV_|COMFORT|KOMFORT|ECO|HYBRID|ADAPTIV/.test(s)) return 'hy';
    return null;
}

/**
 * A agulha elétrica do carro (statusPowerRelativHybrid) vem em partes do máximo. Não está confirmado no 530e se 100 ou
 * 200 é o máximo: conta-se até 100, e um valor acima de 104 mostra que são meios por cento. 255 é "sem valor".
 */
class Needle {
    constructor() { this.full = 100; }
    share(raw) {
        if (!isNum(raw) || raw < 0 || raw > 254) return null;
        if (raw > 104 && raw <= 210) this.full = 200;
        return clamp(raw / this.full, 0, 1);
    }
}

class Model {
    constructor() {
        this.in = { speed: null, rpm: null, drive: 0, regen: 0, mode: null, oil: null, ready: false };
        this.p = 0; this.r = 0; this.mix = 1; this.phase = 0; this.pulse = 9; this.boot = 0; this.was = false; this.pal = PALETTES.hy;
        this.modeWas = null; this.motion = 1; this.chase = { p: new Chase(-1, 1), r: new Chase(0, 9000), s: new Chase(0, 320) }; this.s = 0;
    }
    set(o) { Object.keys(o).forEach((k) => { if (o[k] !== undefined) this.in[k] = o[k]; }); }
    /** O arranque do painel; now: já completo (em andamento, ou arranques desligados). */
    restart(now) { this.boot = now ? 9 : 0; }
    engine() { return isNum(this.in.rpm) && this.in.rpm > ENGINE_RPM; }

    /* now: para os testes */
    step(dt, now) {
        const t = now || Date.now();
        const i = this.in, on = this.engine(), mode = i.mode || 'hy', target = PALETTES[mode === 'bc' ? 'hy' : mode], k = Math.min(1, dt * 4);
        const blend = (a, b) => a.map((x, n) => (Array.isArray(x) ? blend(x, b[n]) : mix(x, b[n], k)));
        this.pal = { c: blend(this.pal.c, target.c), accent: blend(this.pal.accent, target.accent), tint: blend(this.pal.tint, target.tint) };
        this.boot += dt; this.pulse += dt;
        if ((on && !this.was) || (this.modeWas && mode !== this.modeWas)) this.pulse = 0;
        this.was = on; this.modeWas = mode;
        const net = (i.regen > 0.01 && !(i.drive > 0.01)) ? -i.regen : i.drive || 0;
        // (chase.js: o movimento entre leituras; o filtro curto apaga o degrau de o motor ligar ou parar)
        this.p += (this.chase.p.at(net, t) - this.p) * Math.min(1, dt * 30);
        this.r += (on ? this.chase.r.at(i.rpm, t) - this.r : -this.r) * Math.min(1, dt * (on && this.r > ENGINE_RPM ? 60 : 14)); if (!on) this.chase.r.reset();
        this.s = isNum(i.speed) ? this.chase.s.at(Math.max(0, i.speed), t) : (this.chase.s.reset(), 0);
        this.mix += ((on ? 0 : 1) - this.mix) * Math.min(1, dt * 4);
        this.phase = (this.phase + dt * this.motion * ((i.speed || 0) / 45 + Math.abs(this.p) * 1.3)) % 6283.1853;    // volta certa: sem salto
        return this.view();
    }

    /** a, b: a parte acesa; m: o ponteiro; regen, width, power, pulse, electric: para o shader; show: 0..1 dos textos. */
    view() {
        const i = this.in, on = this.engine(), p = this.p, f = clamp(this.r / MAXR, 0, 1);
        let a, b, m, regen = 0;
        if (this.boot < 3.4) {
            const s = this.boot < 1.9 ? ease(0.7, 1.7, this.boot) : 1 - ease(1.9, 3.1, this.boot);
            a = ZERO; b = m = mix(ZERO, 1, s);
        } else {
            const ea = p < 0 ? ZERO + p * ZERO : ZERO, eb = p < 0 ? ZERO : ZERO + p * (1 - ZERO);
            a = mix(0, ea, this.mix); b = mix(f, eb, this.mix); m = mix(f, p < 0 ? ea : eb, this.mix);
            regen = p < 0 ? ease(0.5, 1, this.mix) : 0;
        }
        const recup = !on && p < -0.02, standing = !(i.speed > 0.5);
        return {
            a, b, m, regen, electric: this.mix, power: on ? clamp(f, 0, 1) : Math.abs(p), phase: this.phase,
            width: ease(0, 1.1, this.boot), pulse: this.pulse < 0.95 ? this.pulse / 0.95 * 1.2 - 0.1 : -1,
            show: ease(1.7, 2.6, this.boot), intro: clamp(this.boot / 3, 0, 1), pal: this.pal,
            speed: isNum(i.speed) ? Math.round(Math.max(0, i.speed)) : null,
            signed: p, mode: i.mode || 'hy', gLat: i.gLat || 0, gLong: i.gLong || 0, speedRaw: isNum(i.speed) ? Math.max(0, i.speed) : 0, speedAt: this.s, rpm: this.r,
            status: on ? 'Motor a gasolina' : recup ? 'A recuperar' : i.ready && standing ? 'Pronto' : 'Elétrico',
            percent: on ? null : Math.round(Math.abs(p) * 100), recup,
            oil: on && isNum(i.oil) ? Math.round(i.oil) : null,
        };
    }
}
module.exports = { Model, Needle, modeOf, PALETTES, ZERO, MAXR, REGEN };
