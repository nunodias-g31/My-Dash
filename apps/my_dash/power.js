'use strict';
/**
 * A potência elétrica e a regeneração junto do conta-rotações de cada skin: uma faixa que segue a curva dele, na escala em kW que ele mostra em modo
 * elétrico, e o valor ao lado. Azul: a bateria a empurrar; verde: a carregar. Nas skins com dois ramos iguais, o esquerdo é a regeneração e o direito a potência.
 *   ev = new Electric() .feed({ signed, measured, electric, mode, max, regenMax, when }, dt) -> { on, kw, max }      kW: medidos, ou a parte do máximo
 *   stepFor(n, max): os kW por cada marca, num mostrador de n marcas
 *   new PowerTrack(cr, skin).draw(ev, topo da escala, brilho, { mark, number })
 */
const { Layers, row } = require('./scene');
const { stepFor } = require('./kw');
const isNum = (v) => typeof v === 'number' && isFinite(v), HOLD_S = 0.8;

class Electric {
    constructor() { this.off = 0; this.on = false; this.kw = 0; }
    feed(i, dt) {
        const still = i.electric && (i.when === 'engine' || (i.when === 'mode' && i.mode === 'ev'));
        this.off = still ? this.off + dt : 0;        // (o motor pode parar só um instante; a ligar, volta logo às rotações)
        this.on = still && (this.on || this.off >= HOLD_S || !!i.now);
        const to = isNum(i.measured) ? i.measured : i.signed * (i.signed < 0 ? i.regenMax : i.max); this.kw += (to - this.kw) * (isNum(i.measured) ? Math.min(1, dt * 8) : 1);
        return { on: this.on, kw: this.kw, max: i.max, regenMax: i.regenMax };
    }
}

/* pontos medidos em cada skin, um por marca da escala (0 à esquerda ou em baixo), em posições do painel; a: [centro x, y, raio, abertura]; n: o valor [x, base, alinhamento] */
/* mais pontos por entre os medidos, numa curva */
const curve = (l) => { const o = []; l.forEach((p, i) => { o.push(p); const q = l[i + 1]; if (!q) return; const a = l[i - 1] || p, b = l[i + 2] || q; o.push([0, 1].map((n) => (9 * (p[n] + q[n]) - a[n] - b[n]) / 16)); }); return o; };
const mirror = (l) => l.map((q) => [1920 - q[0], q[1]]), line = (a, b) => [a, b];
const ID7 = curve([[1322, 600], [1348, 525], [1379, 458], [1406, 384], [1413, 312], [1377, 244], [1325, 181], [1282, 127]]);
const CM = curve([[1314, 566], [1345, 495], [1376, 424], [1394, 352], [1400, 281], [1370, 210], [1318, 138], [1253, 66]]);
const TRACK = {
    b_msport: { t: [{ p: line([1120, 603], [1400, 136]) }], n: [1346, 172, 1] },
    b_mroad: { t: [{ p: [[1567, 598], [1601, 537], [1636, 477], [1670, 417], [1702, 357], [1673, 299], [1643, 239], [1613, 179]] }], n: [1728, 606, 0], cover: [1521, 111, 170, 31, [0.004, 0.004, 0.010]], unit: [1606, 138] },
    b_id7: { w: 2.4, t: [{ p: mirror(ID7), k: 2 }, { p: ID7, k: 1 }], n: [1368, 556, 0] },
    b_neon: { t: [{ a: [1575, 352, 151, 4.538] }], seg: [1510, 434, 130, 24] },
    b_pocket: { w: 4, lcd: true, t: [{ p: line([264, 86], [1672, 86]) }], n: [1700, 96, 0], cover: [852, 198, 216, 28, [0.757, 0.926, 0.215]], unit: [960, 222] },
    c_m: { w: 2.4, t: [{ p: mirror(CM), k: 2 }, { p: CM, k: 1 }], n: [1350, 575, 0], wide: 150 },
    c_mview: { t: [{ p: curve([[1489, 546], [1614, 541], [1686, 480], [1720, 380], [1690, 280], [1606, 206], [1495, 161], [1344, 134], [1209, 120]]) }], n: [1330, 556, 0.5] },
    c_vector: { t: [{ a: [330, 330, 190, 4.712] }], n: [330, 522, 0.5] },
    c_sport: { t: [{ p: Array.from({ length: 15 }, (x, i) => { const y = 594 - 440 * i / 14; return [1674 - (y > 310.7 ? 0.7748 : 0.5992) * Math.abs(y - 310.7), y]; }) }], n: [1540, 182, 1] },
    c_retro: { w: 4, t: [{ p: line([152, 176], [1778, 176]) }], n: [1778, 162, 1] },
    apex: { t: [{ a: [960, 400, 254.5, 4.7124] }], n: [1160, 622, 0] },
    gt: { t: [{ a: [1530, 385, 252, 4.5] }], n: [1712, 612, 0] },
    telemetria: { t: [{ p: line([581, 570], [581, 190]) }], n: [564, 174, 0.5] },
    pista: { t: [{ p: line([587, 712], [937, 222]), k: 2 }, { p: line([1333, 712], [983, 222]), k: 1 }], n: [1266, 604, 0] },
    carbono: { t: [{ p: line([118, 246], [1722, 246]) }], n: [1752, 206, 0] },
    hibrido: { t: [], n: [686, 372, 1] },
    stealth: { w: 2, t: [{ p: line([110, 604], [1810, 604]) }], n: [610, 568, 0] },
    blade: { w: 2.6, t: [{ p: Array.from({ length: 17 }, (x, i) => { const k = i / 16, h = 51 + 340 * Math.pow(k, 2.6); return [90 + 1480 * k + h * 0.42, 580 - h]; }) }], n: [1192, 352, 0] },
    turbina: { t: [{ a: [520, 395, 273, 4.9] }], n: [742, 622, 0] },
    rota: { t: [{ a: [960, 1380, 815, 0.95] }], n: [960, 552, 0.5] },
    costa: { t: [{ p: line([1212, 479], [1828, 479]) }], n: [1830, 464, 1], ink: [1, 1, 1] },
};
const FS = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec2 u_q[17];
uniform vec4 u_arc;
uniform vec4 u_v;
uniform vec3 u_s;
float aa(float d) { return clamp(0.5 - d, 0.0, 1.0); }
void main() {
    vec2 p = v_uv * u_size; float d = 1e4, t = 0.0, n = u_s.x;
    if (n < 0.5) { vec2 q = p - u_arc.xy; float a = atan(q.x, -q.y) / u_arc.w + 0.5; t = clamp(a, 0.0, 1.0); d = abs(length(q) - u_arc.z); if (a < 0.0 || a > 1.0) { float e = (t - 0.5) * u_arc.w; d = length(q - u_arc.z * vec2(sin(e), -cos(e))); } }
    else for (int i = 0; i < 16; i++) { float f = float(i); if (f < n) { vec2 a = u_q[i], b = u_q[i + 1] - a; float h = clamp(dot(p - a, b) / dot(b, b), 0.0, 1.0), e = length(p - a - h * b); if (e < d) { d = e; t = (f + h) / n; } } }
    float w = u_s.y, v = max(u_v.x, u_v.y), g = step(u_v.x, u_v.y), on = step(t, v) * step(0.004, v), body = aa(d - w), lcd = u_s.z;
    vec3 k = mix(vec3(0.10, 0.72, 1.0), vec3(0.14, 0.94, 0.42), g), c = mix(vec3(0.15, 0.17, 0.20), k * mix(0.45, 1.0, t / max(v, 0.02)), on);
    float tip = exp(-pow((t - v) * 30.0, 2.0)) * step(0.004, v); c += on * tip * 0.35; float a = body * mix(0.80, 1.0, on), glow = on * exp(-max(d - w, 0.0) / 5.0) * (0.30 + 0.35 * tip) * (1.0 - body);
    c = mix(c, k, step(0.001, glow)); a = max(a, glow);
    // no Pocket Racer, como um ecrã de cristal líquido: cheio a puxar, às riscas a carregar
    if (lcd > 0.5) { c = vec3(0.035, 0.184, 0.043); float s = mix(1.0, step(0.5, fract((p.x + p.y) / 10.0)), g); a = body * max(on * s, aa(abs(d - w + 1.0) - 1.0)); }
    gl_FragColor = vec4(c, a * u_v.w);
}
`;
const PLAIN = `precision mediump float;
uniform vec4 u_c;
void main() { gl_FragColor = u_c; }
`;
/* o valor sem folha de letras, para o Neon Coast, que já gasta toda a memória de imagens: algarismos de sete segmentos, inclinados, e kW */
const SEG = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec4 u_n;
uniform vec3 u_k;
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return clamp(1.55 - length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)), 0.0, 1.0); }
float has(float n, float a, float b, float c, float d) { return step(0.5, 1.0 - step(0.5, abs(n - a)) + 1.0 - step(0.5, abs(n - b)) + 1.0 - step(0.5, abs(n - c)) + 1.0 - step(0.5, abs(n - d))); }
float dig(vec2 p, float n) {
    if (n < -0.5) return 0.0; if (n > 9.5) return seg(p, vec2(1.0, 8.5), vec2(8.0, 8.5));
    float k = 0.0; k = max(k, seg(p, vec2(1.0, 1.0), vec2(8.0, 1.0)) * (1.0 - has(n, 1.0, 4.0, 1.0, 4.0))); k = max(k, seg(p, vec2(8.0, 1.0), vec2(8.0, 8.5)) * (1.0 - has(n, 5.0, 6.0, 5.0, 6.0))); k = max(k, seg(p, vec2(8.0, 8.5), vec2(8.0, 16.0)) * (1.0 - has(n, 2.0, 2.0, 2.0, 2.0)));
    k = max(k, seg(p, vec2(1.0, 16.0), vec2(8.0, 16.0)) * (1.0 - has(n, 1.0, 4.0, 7.0, 1.0))); k = max(k, seg(p, vec2(1.0, 8.5), vec2(1.0, 16.0)) * has(n, 0.0, 2.0, 6.0, 8.0)); k = max(k, seg(p, vec2(1.0, 1.0), vec2(1.0, 8.5)) * (1.0 - has(n, 1.0, 2.0, 3.0, 7.0))); return max(k, seg(p, vec2(1.0, 8.5), vec2(8.0, 8.5)) * (1.0 - has(n, 0.0, 1.0, 7.0, 0.0)));
}
void main() {
    vec2 p = v_uv * u_size - vec2(22.0, 3.0); p.x += (p.y - 8.5) * 0.18; float k = max(dig(p, u_n.x), max(dig(p - vec2(14.0, 0.0), u_n.y), dig(p - vec2(28.0, 0.0), u_n.z))); p -= vec2(46.0, 0.0);
    k = max(k, max(seg(p, vec2(0.0, 2.0), vec2(0.0, 16.0)), max(seg(p, vec2(0.0, 11.5), vec2(6.0, 6.5)), seg(p, vec2(2.0, 10.0), vec2(6.5, 16.0))))); p.x -= 11.0;
    k = max(k, max(max(seg(p, vec2(0.0, 2.0), vec2(4.0, 16.0)), seg(p, vec2(4.0, 16.0), vec2(8.0, 4.0))), max(seg(p, vec2(8.0, 4.0), vec2(12.0, 16.0)), seg(p, vec2(12.0, 16.0), vec2(16.0, 2.0)))));
    gl_FragColor = vec4(u_k, k * u_n.w);
}
`;
class PowerTrack extends Layers {
    constructor(cr, skin, z) {
        super(cr, 'panel'); this.klass = 'overlay'; this.z = z || 70; this.def = TRACK[skin]; this.dx = 0; this.tz = this.z + 1; if (!this.def.seg) this.sheet(require('./font_kw')); this.make();
    }
    make() {
        const D = this.def, w = D.w || 3.2;
        D.t.forEach((t, i) => {
            const dx = D.wide ? (i ? 1 : -1) * this.dx : 0, q = t.a ? null : t.p.map((p) => [p[0] + dx, p[1]]), m = w + 16, xs = q ? q.map((p) => p[0]) : [t.a[0] - t.a[2], t.a[0] + t.a[2]], ys = q ? q.map((p) => p[1]) : [t.a[1] - t.a[2], t.a[1] + t.a[2]];
            if (t.a && t.a[3] < 2) { const e = t.a[3] / 2; xs[0] = t.a[0] - Math.sin(e) * t.a[2]; xs[1] = t.a[0] + Math.sin(e) * t.a[2]; ys[1] = t.a[1] - Math.cos(e) * t.a[2]; }
            const x = Math.max(0, Math.floor(Math.min.apply(null, xs) - m)), y = Math.max(0, Math.floor(Math.min.apply(null, ys) - m)), r = { x, y, w: Math.min(1920, Math.ceil(Math.max.apply(null, xs) + m)) - x, h: Math.min(720, Math.ceil(Math.max.apply(null, ys) + m)) - y }, k = 't' + i;
            this.effect(k, r, this.z, FS); this.u(k, 'u_size', [r.w, r.h]); this.u(k, 'u_s', [q ? q.length - 1 : 0, w, D.lcd ? 1 : 0]); this.u(k, 'u_v', [0, 0, 0, 0]);
            const pts = []; for (let n = 0; n < 17; n++) { const p = q ? q[Math.min(n, q.length - 1)] : [0, 0]; pts.push(p[0] - x, p[1] - y); } this.u(k, 'u_q', pts, { type: 'vec2' });
            this.u(k, 'u_arc', t.a ? [t.a[0] - x, t.a[1] - y, t.a[2], t.a[3]] : [0, 0, 0, 1]);
        });
    }
    /** As skins M do Cluster Themes afastam os ramos quando o mapa abre no meio. */
    spread(on) { const dx = on && this.def.wide ? this.def.wide : 0; if (dx === this.dx) return; this.dx = dx; this.def.t.forEach((t, i) => { const k = 't' + i; this.cr.drop(this.refs[k]); delete this.refs[k]; Object.keys(this.sent).filter((n) => n.indexOf(k) === 0).forEach((n) => { delete this.sent[n]; }); }); this.make(); }
    /** o: mark (a faixa), number (o valor; sem ele quando o próprio mostrador já o escreve) */
    draw(ev, top, al, o) {
        const D = this.def, v = Math.max(-1, Math.min(1, ev.kw / top)), q = (n) => Math.round(Math.max(0, n) * 500) / 500;
        D.t.forEach((t, i) => this.u('t' + i, 'u_v', [t.k === 2 ? 0 : q(v), t.k === 1 ? 0 : q(-v), 0, o.mark ? al : 0]));
        if (D.cover) {        // a unidade das rotações faz parte da imagem da BCS: tapa-se em modo elétrico
            const c = D.cover, on = ev.on ? 1 : 0; if (on && !this.refs.cover) this.effect('cover', { x: c[0], y: c[1], w: c[2], h: c[3] }, this.z, PLAIN);
            if (this.refs.cover) { this.u('cover', 'u_c', c[4].concat([on])); this.put('cu', [c[0], c[1], c[2], c[3]], on ? [row(this.F, ['kW'], D.unit[0], D.unit[1], 0.5, 0, 1.2)] : [], al, [0, 0, 0]); this.tint('cu', D.lcd ? [0.035, 0.184, 0.043] : [1.0, 0.55, 0.60], al); }
        }
        const n = Math.round(ev.kw);
        if (D.seg) {
            const r = D.seg, a = Math.min(999, Math.abs(n)), t = String(a).split('').map(Number); if (n < 0 && t.length < 3) t.unshift(10); while (t.length < 3) t.unshift(-1);
            if (!this.refs.seg) { this.effect('seg', { x: r[0], y: r[1], w: r[2], h: r[3] }, this.tz, SEG); this.u('seg', 'u_size', [r[2], r[3]]); }
            this.u('seg', 'u_n', t.concat([o.number ? al : 0])); this.u('seg', 'u_k', n < 0 ? [0.34, 0.95, 0.55] : [0.60, 0.88, 1.0]); return;
        }
        const N = D.n, x = N[0] + (D.wide ? this.dx : 0), s = this.F.g.S0, z = 19 / Math.abs(s[5]), dig = String(n).split('').map((c) => 'S' + c), adv = (k, m) => (this.F.g[k] ? this.F.g[k][6] * m : 0), uz = 15 / Math.abs(this.F.g.kW[5]), wd = dig.reduce((a, k) => a + adv(k, z), 0) + 6 + adv('kW', uz), x0 = x - wd * N[2];
        const box = [Math.round(x - (N[2] ? 120 * N[2] * (N[2] === 1 ? 1 : 1) : 4)), N[1] - 30, 124, 40], L = o.number ? [row(this.F, dig, x0, N[1], 0, 0, z), row(this.F, ['kW'], x0 + wd - adv('kW', uz), N[1], 0, 0, uz)] : [];
        this.put('kw', box, L, al, [0, 0, 0]); this.tint('kw', D.lcd ? [0.035, 0.184, 0.043] : D.ink && n >= 0 ? D.ink : n < 0 ? [0.34, 0.95, 0.55] : [0.60, 0.88, 1.0], al);
    }
    tint(k, c, al) { const id = k + '0'; if (this.refs[id]) { this.u(id, 'u_col', c.concat([al])); this.u(id, 'u_lab', c); } }
}
module.exports = { SEG, Electric, PowerTrack, TRACK, stepFor };
