// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * As dez skins nossas do mostrador do HUD, em pixels e enviadas como imagem. Até à 0.12.5 eram shaders (hud_skins.js, que continuam a servir as imagens do menu);
 * o quadrante de um G31 530e real não os desenhava. O Redline já avisava: no HUD, imagens, nunca shaders.
 *
 * Até à 0.13.0 cada passo pintava a faixa toda e enviava até 87 KB, mais de 2 MB por segundo em andamento: metade do que a ligação ao quadrante aguenta, e
 * o painel esperava na mesma fila. Agora cada skin são duas imagens pintadas uma vez, acesa e apagada; em cada passo escolhe-se, píxel a píxel, uma ou outra,
 * pousa-se o ponteiro, e só viaja o pedaço que mudou (por isso as cores dependem do sítio da escala, e não do valor: nada muda longe do ponteiro).
 *   new Gauge(skin) .paint(s) -> os pixels (RGBA)      s: { a, b, m, regen, electric, red, flash, shift, peak, top, c: [3 cores], rd }
 *   boxOf(depois, antes, largura, altura) -> o rectângulo que mudou, ou null
 */
const { Canvas } = require('./kit/canvas');
const BAND = [540, 96], DIAL = [132, 132], OFF = [0.30, 0.42, 0.52], REGEN = [0.30, 0.95, 0.52], YEL = [1, 0.74, 0.1], WHITE = [1, 1, 1], DIALS = { ponteiro: 1, orbita: 1, arco: 1, turbina: 1 }, NONE = 0xffff, KMAX = 20000;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], aa = (d) => clamp(0.5 - d, 0, 1), glow = (d, w) => Math.exp(-Math.max(d, 0) / w), bell = (x, w) => Math.exp(-(x / w) * (x / w)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const seg = (x, y, ax, ay, bx, by) => { const ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); return Math.hypot(x - ax - ex * t, y - ay - ey * t); };
const SPAN = 270 * Math.PI / 180, CY = 46;
/*
 * Cada skin: k(x, y) -> o sítio na escala (0..1; null: nunca acende), e px(x, y, k, aceso) -> [luz na cor da escala, luz branca]. No HUD o preto não se vê: só há luz.
 */
const waves = (k) => [5.5 * Math.sin(k * 9.2 + 0.6) - 3 * Math.sin(k * 19), 9 + 2.5 * Math.sin(k * 7 + 1)];
const B = {
    led: { k: (x, y) => (Math.floor((x + (y - CY) * 0.34) / 20) + 0.5) / 27, px: (x, y, k, on) => { const u = x + (y - CY) * 0.34 - Math.floor((x + (y - CY) * 0.34) / 20) * 20 - 10, d = seg(u, y, 0, CY - 11, 0, CY + 11) - 5.4; return on ? [0.95 * aa(d) + 0.34 * glow(d, 5), 0.55 * bell(Math.hypot(u, (y - CY) * 0.45), 4.2)] : [0.34 * aa(d) * (0.55 + 0.45 * smooth(CY + 14, CY - 14, y)), 0]; } },
    laminas: { k: (x, y) => (Math.floor((x - (CY + 34 - y) * 0.40 - 4) / 13) + 0.5) / 37, px: (x, y, k, on) => { if (k < 0 || k > 1) return [0, 0]; const b = CY + 34, h = 12 + 56 * Math.pow(clamp(k, 0, 1), 2), s = (x - (b - y) * 0.40 - 4) / 13, u = (s - Math.floor(s) - 0.5) * 13, d = seg(u, y, 0, b - 4, 0, b - h) - 3.6, up = clamp((b - y) / h, 0, 1); return on ? [(0.35 + 0.65 * up) * aa(d) + 0.28 * up * glow(d, 4), 0.5 * up * up * bell(u, 2.2) * aa(d)] : [0.30 * (0.35 + 0.65 * up) * aa(d), 0]; } },
    barra: { k: (x) => x / 540, px: (x, y, k, on) => { const d = seg(x, y, 14, CY, 526, CY) - 8, v = (y - CY) / 8; if (!on) return [0.26 * aa(Math.abs(d + 1) - 0.8) + 0.10 * aa(d), 0]; return [aa(d + 2.5) * (0.55 + 0.45 * bell(v + 0.2, 0.7)) + 0.30 * glow(d, 6), 0.62 * bell(v + 0.30, 0.24) * aa(d + 2.5)]; }, still: (x, y) => { const t = x / 540 * 14, e = Math.abs(t - Math.round(t)) * 540 / 14, b = Math.round(t) % 2 === 0; return 0.5 * aa(e - (b ? 0.8 : 0.4)) * aa(Math.abs(y - CY - 21) - (b ? 4 : 2)); } },
    escala: { k: (x) => x / 540, px: (x, y, k, on) => { const j = Math.round(k * 70), e = Math.abs(x - j / 70 * 540), big = j % 10 === 0, h = big ? 15 : j % 5 === 0 ? 11 : 6.5, d = Math.max(e - (big ? 1.5 : 0.9), 0), v = Math.max(Math.abs(y - CY) - h, 0), f = Math.hypot(d, v) - 0.3, l = Math.abs(y - CY - 22); return on ? [0.95 * aa(f) + 0.26 * glow(f, 4) + 0.8 * aa(l - 0.9) + 0.25 * glow(l, 5), big ? 0.5 * aa(f) : 0.12 * aa(f)] : [0.5 * aa(f) + 0.35 * aa(l - 0.3), 0]; } },
    linha: { k: (x) => x / 540, px: (x, y, k, on) => { const e = Math.abs(y - CY - 5 * Math.sin(k * 6.2831 + 0.3)), t = Math.abs(k * 40 - Math.round(k * 40)) * 13.5, s = 0.4 * aa(t - 0.3) * aa(Math.abs(y - CY - 20) - 3); return on ? [0.9 * aa(e - 1.6) + 0.42 * glow(e - 1.6, 5) + 0.16 * glow(e, 13) + s, 0.55 * aa(e - 0.4)] : [0.5 * aa(e - 0.5) + s, 0]; } },
    mare: { k: (x) => (x - 16) / 508, px: (x, y, k, on) => { if (k < 0 || k > 1) return [0, 0]; const w = waves(k), s = (y - (CY - 15) - w[0]) / w[1], f = clamp(k / 0.03, 0, 1) * clamp((1 - k) / 0.03, 0, 1), o = Math.max(0, Math.abs(s) - 1) * w[1], n = aa((Math.abs(s) - 1) * w[1]), th = Math.pow(0.5 + 0.5 * Math.cos(s * 8 + k * 26 + 2.2 * Math.sin(k * 11)), 3), rim = bell((Math.abs(s) - 0.95) * w[1], 1.2); return on ? [f * (n * (0.38 + 0.62 * th) + 0.5 * rim + 0.40 * glow(o, 5)), f * 0.6 * (n * th * th + 0.3 * rim)] : [f * (n * (0.13 + 0.26 * th) + 0.34 * rim), 0]; } },
};
const C = 66, R = 62, kAt = (x, y) => Math.atan2(x - C, C - y) / SPAN + 0.5, rAt = (x, y) => Math.hypot(x - C, y - C), edge = (k) => Math.max(-k, k - 1, 0) * SPAN;
const D = {
    arco: { k: kAt, px: (x, y, k, on) => { const r = rAt(x, y), d = Math.hypot(Math.max(Math.abs(r - 50) - 2, 0), edge(k) * r) - 4.5, v = (r - 50) / 6; return on ? [aa(d) * (0.55 + 0.45 * bell(v - 0.2, 0.7)) + 0.32 * glow(d, 4.5), 0.6 * bell(v - 0.25, 0.22) * aa(d)] : [0.30 * aa(d) * (0.5 + 0.5 * bell(v, 0.7)) + 0.2 * aa(Math.abs(d) - 0.5), 0]; } },
    ponteiro: { k: kAt, px: (x, y, k, on) => { const r = rAt(x, y), e = edge(k) * r, j = clamp(Math.round(k * 42), 0, 42), b = j % 6 === 0, t = Math.abs(k - j / 42) * SPAN * r, h = b ? 6 : 3.2, f = Math.hypot(Math.max(t - (b ? 1.0 : 0.4), 0), Math.max(Math.abs(r - 53 + h) - h, 0)) - 0.3, l = Math.hypot(r - 59, e); return on ? [aa(l - 1.7) + 0.36 * glow(l - 1.7, 4) + 0.8 * aa(f), 0.45 * aa(l - 0.5) + (b ? 0.4 * aa(f) : 0)] : [0.45 * aa(l - 0.5) + 0.62 * aa(f), b ? 0.25 * aa(f) : 0]; } },
    orbita: { k: kAt, px: (x, y, k, on) => { const r = rAt(x, y), e = edge(k) * r, l = Math.hypot(r - 58, e), g = Math.abs(r - 47), q = Math.abs(r - 41), dot = Math.abs(k * 54 - Math.round(k * 54)) / 54 * SPAN * 47; const st = 0.30 * aa(Math.hypot(dot, g) - 0.9) + 0.14 * aa(q - 0.3); return on ? [aa(l - 2) + 0.42 * glow(l - 2, 4.5) + 0.10 * glow(Math.abs(r - 52), 5) + 2.2 * st, 0.5 * aa(l - 0.7)] : [0.42 * aa(l - 0.6) + st, 0]; } },
    turbina: { k: (x, y) => { const k = kAt(x, y) + (rAt(x, y) / R - 0.55) * 0.12; return (Math.floor(k * 40) + 0.5) / 40; }, px: (x, y, k, on) => { const r = rAt(x, y), q = kAt(x, y) + (r / R - 0.55) * 0.12, u = (q * 40 - Math.floor(q * 40) - 0.5) / 40 * SPAN * r, d = k < 0 || k > 1 ? 9 : Math.max(Math.abs(u) - SPAN * r / 40 * 0.34, Math.abs(r - 46.5) - 13.5), rim = smooth(32, 60, r), sh = 0.55 + 0.45 * smooth(-1.6, 1.6, u), i = Math.abs(r - 30.5); return on ? [aa(d) * sh * (0.45 + 0.55 * rim) + 0.16 * glow(d, 4) * rim + 0.3 * aa(i - 0.5), 0.35 * aa(d) * rim * rim * sh] : [0.30 * aa(d) * sh * (0.4 + 0.6 * rim) + 0.3 * aa(i - 0.5), 0]; } },
};
const tonesOf = (s, k) => (s.c ? mix(k < 0.55 ? mix(s.c[0], s.c[1], k / 0.55) : mix(s.c[1], s.c[2], (k - 0.55) / 0.45), s.c[1], 0.25) : WHITE);
class Gauge {
    constructor(skin) {
        this.skin = skin; this.dial = !!DIALS[skin]; this.def = (this.dial ? D : B)[skin] || B.mare; const q = this.dial ? DIAL : BAND; this.w = q[0]; this.h = q[1]; this.cv = new Canvas(this.w, this.h); this.sets = new Map(); const n = this.w * this.h; this.k = new Uint16Array(n); this.K = new Float32Array(n);
        for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) { const k = this.def.k(x + 0.5, y + 0.5); this.K[i] = k; this.k[i] = this.dial && (k < -0.1 || k > 1.1) ? NONE : Math.round(clamp(k, 0, 1) * KMAX); }
    }
    /* as duas imagens desta skin com estas cores; as últimas seis ficam guardadas (os modos, a recuperação, a luz de passagem) */
    pictures(s) {
        const e = s.electric > 0.5, key = [s.c.join(), e, s.regen > 0.5, e ? 0 : s.red, e ? 0 : s.shift, s.flash > 0, s.top, s.rd.join()].join('|'); let p = this.sets.get(key); if (p) return p;
        const make = (on) => {
            const cv = new Canvas(this.w, this.h), d = cv.d, F = this.def;
            for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) {
                const k = this.K[i], q = clamp(k, 0, 1), l = F.px(x + 0.5, y + 0.5, k, on), side = this.dial || this.skin === 'escala' || this.skin === 'laminas' ? 1 : clamp(Math.min(x, this.w - 1 - x) / 7, 0, 1), st = F.still ? F.still(x + 0.5, y + 0.5) : 0; l[0] *= side; l[1] *= side; if (l[0] < 0.004 && l[1] < 0.004 && st < 0.004) continue;
                const red = !e && q >= s.red, past = !e && q >= s.shift, t = on ? (s.flash > 0 || red ? s.rd : s.regen > 0.5 ? REGEN : past ? YEL : tonesOf(s, q)) : red ? s.rd : past ? [0.75, 0.56, 0.08] : OFF;
                const r = Math.min(1, t[0] * l[0] + l[1] + st * 0.8), g = Math.min(1, t[1] * l[0] + l[1] + st * 0.86), b = Math.min(1, t[2] * l[0] + l[1] + st * 0.92), j = i * 4, m = Math.max(r, g, b); d[j] = r / m * 255; d[j + 1] = g / m * 255; d[j + 2] = b / m * 255; d[j + 3] = m * 255;
            }
            if (this.skin === 'mare') { const Z = s.zero || 0, n = e ? 4 : 7; for (let v = 0; v <= n; v++) { const k = e ? Z + v / n * (1 - Z) : v / n, x = clamp(16 + k * 508, 16, 524), c = !e && k >= s.red ? s.rd : [0.86, 0.92, 0.97], ink = c.map((z) => Math.round(z * 255)).concat([235]); cv.fillRect(x - 0.7, CY + 10, 1.4, 6, ink); cv.text(String(e ? Math.round(v * s.top / 4) : v), x, CY + 32, 15, ink, { align: 'center', font: 'bold' }); } }
            return new Uint32Array(d.buffer, d.byteOffset, this.w * this.h);
        };
        p = { on: make(true), off: make(false) }; if (this.sets.size >= 6) this.sets.delete(this.sets.keys().next().value); this.sets.set(key, p); return p;
    }
    /* uma luz pousada em cima do que lá está */
    light(cx, cy, r, f) {
        const d = this.cv.d, W = this.w, x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r)), y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(this.h - 1, Math.ceil(cy + r));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = f(x + 0.5 - cx, y + 0.5 - cy); if (!q) continue; const j = (y * W + x) * 4, u = d[j + 3] / 255, a = Math.min(255, d[j] * u + q[0] * 255), b = Math.min(255, d[j + 1] * u + q[1] * 255), c = Math.min(255, d[j + 2] * u + q[2] * 255), m = Math.max(a, b, c, 1); d[j] = a / m * 255; d[j + 1] = b / m * 255; d[j + 2] = c / m * 255; d[j + 3] = m; }
    }
    paint(s) {
        const p = this.pictures(s), out = new Uint32Array(this.cv.d.buffer, this.cv.d.byteOffset, this.w * this.h), on = p.on, off = p.off, K = this.k, dark = s.flash < 0 || (s.flash === 0 && s.b - s.a <= 0.004), a = s.flash > 0 ? 0 : Math.round(s.a * KMAX), b = s.flash > 0 ? KMAX : Math.round(s.b * KMAX);
        if (dark) out.set(off); else if (!this.dial) { /* (numa faixa quase tudo está numa só das imagens) */ out.set(off); for (let i = 0, n = out.length; i < n; i++) { const k = K[i]; if (k >= a && k <= b) out[i] = on[i]; } } else for (let i = 0, n = out.length; i < n; i++) { const k = K[i]; out[i] = k >= a && k <= b ? on[i] : off[i]; }
        const m = clamp(s.m, 0, 1), c = s.regen > 0.5 ? REGEN : tonesOf(s, Math.max(0.5, m)), orb = (r, w) => (x, y) => { const d = Math.hypot(x, y), q = Math.max(0, 1 - d / (w * 3.2)), g = 0.75 * q * q, i = aa(d - r); return g + i < 0.01 ? null : [c[0] * g + i, c[1] * g + i, c[2] * g + i]; }, hand = (h, w) => (x, y) => { const e = Math.hypot(Math.max(Math.abs(x) - w, 0), Math.max(Math.abs(y) - h, 0)), q = Math.max(0, 1 - e / 9), g = 0.6 * q * q, i = aa(e - 0.4); return g + i < 0.01 ? null : [c[0] * g + i, c[1] * g + i, c[2] * g + i]; };
        if (!this.dial) {
            const x = this.skin === 'mare' ? 16 + m * 508 : clamp(m * 540, 4, 536);
            if (this.skin === 'linha') this.light(x, CY + 5 * Math.sin(m * 6.2831 + 0.3), 18, orb(4.2, 5)); else if (this.skin === 'mare') { const w = waves(m); this.light(x, CY - 15 + w[0], 32, hand(w[1] + 7, 0.5)); } else if (this.skin === 'laminas') { const h = 12 + 56 * m * m; this.light(4 + m * 481 + h * 0.40, CY + 34 - h, 14, orb(1.6, 3.6)); } else if (this.skin === 'led') this.light(x, CY + 24, 12, orb(1.8, 3)); else this.light(x, CY, 27, hand(this.skin === 'escala' ? 17 : 12, 0.7));
            if (!(s.electric > 0.5) && s.peak > 0.02) this.light(this.skin === 'mare' ? 16 + s.peak * 508 : s.peak * 540, CY - 24, 4, (X, Y) => { const i = 0.9 * aa(Math.hypot(X, Y) - 1.8); return i ? [i, i, i] : null; });
        } else {
            const t = (m - 0.5) * SPAN, sx = Math.sin(t), sy = -Math.cos(t), r0 = this.skin === 'ponteiro' ? 26 : this.skin === 'arco' ? 42 : 0, r1 = this.skin === 'ponteiro' ? 54 : this.skin === 'arco' ? 58 : 0;
            if (r1) { const q = (r0 + r1) / 2, L = (r1 - r0) / 2; this.light(C + sx * q, C + sy * q, L + 8, (x, y) => { const al = Math.abs(x * sx + y * sy), ac = Math.abs(x * sy - y * sx), e = Math.hypot(Math.max(al - L, 0), ac), g0 = Math.max(0, 1 - e / 8), g = 0.55 * g0 * g0, i = aa(e - 1.1); return g + i < 0.01 ? null : [c[0] * g + i, c[1] * g + i, c[2] * g + i]; }); } else this.light(C + sx * (this.skin === 'orbita' ? 58 : 61), C + sy * (this.skin === 'orbita' ? 58 : 61), 15, orb(this.skin === 'orbita' ? 3.8 : 1.8, this.skin === 'orbita' ? 4.6 : 3));
            if (!(s.electric > 0.5) && s.peak > 0.02) { const u = (s.peak - 0.5) * SPAN; this.light(C + Math.sin(u) * 62, C - Math.cos(u) * 62, 4, (x, y) => { const i = 0.9 * aa(Math.hypot(x, y) - 1.7); return i ? [i, i, i] : null; }); }
        }
        return this.cv.d;
    }
}
function boxOf(a, b, w, h) {
    const A = new Uint32Array(a.buffer, a.byteOffset, w * h), B_ = new Uint32Array(b.buffer, b.byteOffset, w * h); let x0 = w, x1 = -1, y0 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const o = y * w; let l = 0; while (l < w && A[o + l] === B_[o + l]) l++; if (l === w) continue; let r = w - 1; while (A[o + r] === B_[o + r]) r--; if (y0 < 0) y0 = y; y1 = y; if (l < x0) x0 = l; if (r > x1) x1 = r; }
    return y0 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
module.exports = { Gauge, boxOf, BAND, DIAL };
