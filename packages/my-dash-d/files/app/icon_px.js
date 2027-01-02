// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os ícones dos assistentes em pixels, feitos aqui e enviados como imagem. Até à 0.12.5 eram um shader (assist_draw.js FS, a mesma conta): num G31 530e real o
 * quadrante não o desenhava, e via-se o número do limite sem o anel à volta (fotografia de 2 de janeiro de 2027).
 *   raster(Canvas, { z, h, traços, moldura, largura do traço, acabamento, inclinação, escala, cor, segunda cor, fundo [r, g, b, a] }) -> Canvas z x h
 */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (e, x) => (x < e ? 0 : 1), fract = (x) => x - Math.floor(x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, hyp = (x, y) => Math.sqrt(x * x + y * y), PI = Math.PI;
const bx = (x, y, hw, hh, r) => { const qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r; return hyp(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
function frame(x, y, k, sl) {
    switch (k) {
    case 2: return Math.max(Math.abs(x) * 0.866 + Math.abs(y) * 0.5, Math.abs(y)) - 21; case 3: return bx(x, y, 23, 23, 7); case 4: return Math.max(Math.abs(y) - 22, Math.abs(x + y * sl) - 26.5 + 22 * sl); case 5: return bx(x, y, 23, 23, 0);
    case 6: return bx(x, y, 24, 24, 3); case 7: return bx(x, y - 23, 17, 0.1, 0); case 8: return (Math.abs(x) + Math.abs(y)) * 0.707 - 18.8; case 9: return Math.max(Math.abs(y) - 22, Math.abs(x + Math.abs(y) * 0.45 - 5) - 23); default: return hyp(x, y) - 23;
    }
}
function raster(Canvas, o) {
    const z = o.z, cv = new Canvas(z, o.h || z), D = cv.d, G = o.glyph, N = G.length, f = o.f, w = o.w, tr = o.t, sl = o.s, K = o.k, c0 = o.c, c1 = o.c2, bg = o.bg, px0 = 56 / z;
    for (let Y = 0; Y < z; Y++) for (let X = 0; X < z; X++) {
        let px = px0, x = ((X + 0.5) / z - 0.5) * 56, y = ((Y + 0.5) / z - 0.5) * 56, d = 99, e = 99, g = 99; if (tr === 3) { x = (Math.floor(x / 2) + 0.5) * 2; y = (Math.floor(y / 2) + 0.5) * 2; px = 0.02; }
        const fr = f > 0 ? frame(x, y, f, sl) : 99, qy = y / K, qx = (x - (f === 9 ? 1 : 0)) / K + qy * sl * 0.5;
        for (let i = 0; i < N; i++) {
            const q = G[i]; let s;
            if (q[0] === 1) { const vx = q[3] - q[1], vy = q[4] - q[2], wx = qx - q[1], wy = qy - q[2], t = clamp((wx * vx + wy * vy) / Math.max(vx * vx + vy * vy, 0.001), 0, 1); s = hyp(wx - vx * t, wy - vy * t); }
            else if (q[0] === 2) { const wx = qx - q[1], wy = qy - q[2], r = q[3], m = q[4], h = q[7], an = Math.atan2(wx, -wy) - m, t = Math.abs(((an + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI); if (t < h || h > 3.14) s = Math.abs(hyp(wx, wy) - r); else { const a = m + (Math.sin(an) < 0 ? -1 : 1) * h; s = hyp(wx - r * Math.sin(a), wy + r * Math.cos(a)); } }
            else s = Math.abs(bx(qx - q[1], qy - q[2], q[3], q[4], q[7]));
            s -= w * q[5] * 0.5; if (q[6] === 0) d = Math.min(d, s); else if (q[6] === 1) e = Math.min(e, s); else g = Math.min(g, s);
        }
        d *= K; e *= K; g *= K; if (tr === 1) d = Math.abs(d + 0.75) - 0.55; const aw = 0.5 * px, on = (v) => 1 - smooth(-aw, aw, v); let A = on(d); const E = on(e), H = on(g);
        if (tr === 2) A *= step(0.20, fract(y / 5)); if (tr === 5) A *= 0.55 + 0.45 * step(0.45, fract(y / 2.6));
        let r = c0[0], gg = c0[1], b = c0[2], a = A; if (tr === 4) { const m = 0.65 * A; r += (1 - r) * m; gg += (1 - gg) * m; b += (1 - b) * m; a = Math.max(A, 0.75 * Math.exp(-Math.max(d, 0) / 2.6)); }
        a = Math.max(a, E * 0.28); if (H > 0) { r += (c1[0] - r) * H; gg += (c1[1] - gg) * H; b += (c1[2] - b) * H; a = Math.max(a, H); }
        let B = 0, L = 0;
        if (f > 0) {
            B = f === 6 || f === 7 ? 0 : on(fr);
            L = f === 6 ? on(Math.abs(fr + 0.9) - 0.8) * step(14, Math.min(Math.abs(x), Math.abs(y))) : f === 7 ? on(Math.abs(fr) - 0.9) : f === 10 || f > 11 ? 0 : on(Math.abs(fr + 0.9) - 0.7); if (f === 11) L = Math.max(L, 0.6 * on(Math.abs(fr + 4) - 0.4));
        }
        B *= bg[3]; const op = a + (1 - a) * L * 0.62, al = op + (1 - op) * B; if (al < 0.004) continue; const n = (Y * z + X) * 4, m = (c, k) => Math.round(clamp((c * op + k * (1 - op) * B) / al, 0, 1) * 255);
        D[n] = m(r, bg[0]); D[n + 1] = m(gg, bg[1]); D[n + 2] = m(b, bg[2]); D[n + 3] = Math.round(al * 255);
    }
    return cv;
}
module.exports = { raster };
