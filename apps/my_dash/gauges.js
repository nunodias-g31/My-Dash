// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * As dez skins nossas do mostrador do HUD, desenhadas em pixels e enviadas como imagem. Até à 0.12.5 eram shaders (hud_skins.js, que continuam a servir as imagens
 * do menu); o quadrante de um G31 530e real não os desenhava, e todas pareciam iguais: só a mudança e os valores. O Redline já avisava: no HUD, imagens, nunca shaders.
 *   paint(cv, skin, { a, b, m, regen, open, power, electric, zero, red, flash, shift, peak, top, c: [3 cores], rd })      BAND, DIAL: [largura, altura]
 *   boxOf(depois, antes, largura, altura) -> o rectângulo que mudou, ou null
 */
const BAND = [540, 96], DIAL = [132, 132], OFF = [0.34, 0.45, 0.52], REGEN = [0.35, 0.88, 0.49], YEL = [1, 0.74, 0.1], WHITE = [1, 1, 1];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a.map((n, i) => n + (b[i] - n) * k), bell = (x, w) => Math.exp(-(x / w) * (x / w));
const col = (c, a) => [Math.round(clamp(c[0], 0, 1) * 255), Math.round(clamp(c[1], 0, 1) * 255), Math.round(clamp(c[2], 0, 1) * 255), Math.round(clamp(a === undefined ? 1 : a, 0, 1) * 255)];
const ends = (k) => clamp(k / 0.03, 0, 1) * clamp((1 - k) / 0.03, 0, 1);
function paint(cv, skin, s) {
    const span = Math.max(0.001, s.b - s.a), lit = (k) => (s.flash > 0 ? true : s.flash < 0 ? false : k >= s.a && k <= s.b && s.b - s.a > 0.004), along = (k) => clamp((k - s.a) / span, 0, 1);
    const warm = (q) => { const c = q < 0.55 ? mix(s.c[0], s.c[1], q / 0.55) : mix(s.c[1], s.c[2], (q - 0.55) / 0.45); return s.regen ? mix(c, REGEN, s.regen) : c; }, E = s.electric > 0.5, red = (k) => !E && k >= s.red, past = (k) => !E && k >= s.shift;
    const tone = (k) => (lit(k) ? (s.flash > 0 || red(k) ? s.rd : past(k) && !s.regen ? YEL : warm(along(k))) : red(k) ? s.rd : past(k) ? YEL.map((n) => n * 0.6) : OFF);
    const W = cv.w, H = cv.h, m = clamp(s.m, 0, 1), o = s.open; cv.clear();
    if (W === BAND[0]) {
        const cy = 48, X = (k) => k * W;
        if (skin === 'led') { const n = 27, p = W / n, h = 13 * o; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, l = lit(k), x = X(k), w = p * 0.36, d = h * 0.28; cv.convex([[x - w + d, cy - h], [x + w + d, cy - h], [x + w - d, cy + h], [x - w - d, cy + h]], col(l ? mix(tone(k), WHITE, 0.10) : tone(k).map((q) => q * 0.6), l ? 1 : 0.42)); } }
        else if (skin === 'laminas') { const n = 36, V = W - 34, p = V / n, y = cy + 34; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, l = lit(k), h = (8 + 58 * Math.pow(k, 2.2)) * o, x = i * p + p * 0.16, w = p * 0.68, d = h * 0.42; cv.convex([[x, y], [x + w, y], [x + w + d, y - h], [x + d, y - h]], col(l ? mix(tone(k), WHITE, 0.45 * bell(k - m, 0.06)) : tone(k), l ? 0.95 : 0.34)); } }
        else if (skin === 'barra') {
            for (let x = 0; x < W; x += 3) { const k = (x + 1.5) / W, l = lit(k), f = ends(k) * o; cv.gradientRect(x, cy - 8, 3, 16, [[0, col(tone(k).map((q) => q * (l ? 0.75 : 0.5)), f * (l ? 1 : 0.4))], [0.35, col(tone(k), f * (l ? 1 : 0.4))], [1, col(tone(k).map((q) => q * 0.35), f * (l ? 1 : 0.4))]]); if (l) cv.fillRect(x, cy + 9, 3, 4, col(tone(k), 0.22 * f * along(k))); }
            for (let i = 1; i < 7; i++) cv.fillRect(X(i / 7) - 0.75, cy + 18, 1.5, 7, col([0.8, 0.8, 0.8], 0.6)); cv.fillRect(X(m) - 1.5, cy - 15, 3, 30, '#ffffff');
        } else if (skin === 'escala') {
            for (let j = 0; j <= 70; j++) { const w = j / 70, k = (w - m) / 0.62 + 0.5; if (k < 0 || k > 1) continue; const big = j % 10 === 0, h = 9 + (j % 5 ? 0 : 7) + (big ? 8 : 0), l = lit(w), f = clamp(k / 0.3, 0, 1) * clamp((1 - k) / 0.3, 0, 1), t = big ? 2 : 1.2; cv.fillRect(X(k) - t / 2, cy - h / 2 - 4, t, h, col(tone(w), f * (l ? 1 : 0.6))); }
            for (let x = 0; x < W; x += 4) { const k = (x + 2) / W, w = (k - 0.5) * 0.62 + m; if (w < 0 || w > 1) continue; cv.fillRect(x, cy + 15, 4, 2, col(tone(w), (lit(w) ? 1 : 0.35) * clamp(k / 0.3, 0, 1) * clamp((1 - k) / 0.3, 0, 1))); } cv.fillRect(W / 2 - 1.5, cy - 26, 3, 44, '#ffffff');
        } else if (skin === 'linha') {
            const Y = (k) => cy - 10 * bell(k - m, 0.07) * s.power * o; for (let x = 0; x < W - 4; x += 4) { const k = (x + 2) / W, l = lit(k), f = ends(k) * o; if (l) cv.line(x, Y(x / W), x + 4, Y((x + 4) / W), 8, col(tone(k), 0.16 * f)); cv.line(x, Y(x / W), x + 4, Y((x + 4) / W), l ? 2.8 : 1.2, col(tone(k), f * (l ? 1 : 0.5))); }
            for (let i = 1; i < 40; i++) cv.fillRect(X(i / 40) - 0.5, cy + 10, 1, 6, col(OFF, 0.5)); const y = Y(m), x = clamp(X(m), 8, W - 8); cv.arc(x, y, 0, 11, 0, 360, col(warm(1), 0.35)); cv.arc(x, y, 0, 5.5, 0, 360, '#ffffff');
        } else {        // a fita da Maré
            const px = W * 0.94, x0 = W * 0.03, Q = (k) => x0 + k * px, c0 = cy - 15, mid = (k) => o * (4.4 * Math.sin(k * 9.2 + 0.6) - 2.5 * Math.sin(k * 19)), th = (k) => Math.max(1, o * (6.5 + 2.4 * Math.sin(k * 7 + 1) + (7 + 8 * s.power) * bell(k - m, 0.085)));
            for (let i = 0; i < 126; i++) {
                const a = i / 126, b = (i + 1) / 126, k = (a + b) / 2, l = lit(k), f = ends(k), c = tone(k), ya = c0 + mid(a), yb = c0 + mid(b), ta = th(a), tb = th(b), q = (u, v, w, al) => cv.convex([[Q(a), ya + u * ta], [Q(b) + 0.3, yb + u * tb], [Q(b) + 0.3, yb + v * tb], [Q(a), ya + v * ta]], col(w, al * f));
                q(-1.35, 1.35, c, l ? 0.16 : 0.05); q(-1, 1, c, l ? 0.55 : 0.22); q(-1, -0.55, mix(c, WHITE, l ? 0.45 : 0.15), l ? 0.9 : 0.3); q(0.25, 0.7, mix(c, WHITE, l ? 0.2 : 0), l ? 0.7 : 0.2);
            }
            cv.fillRect(Q(m) - 1, c0 + mid(m) - th(m) - 7, 2, 2 * th(m) + 14, '#ffffff'); const Z = s.zero, n = E ? 4 : 7;
            for (let j = 0; j <= n * 2; j++) { const v = j / 2, k = E ? Z + v / 4 * (1 - Z) : v / 7, b = j % 2 === 0; cv.fillRect(Q(k) - 0.6, c0 + 21, b ? 1.4 : 0.9, b ? 7 : 4, col(red(k) ? s.rd : [0.86, 0.92, 0.97], 0.75)); if (b) cv.text(String(E ? Math.round(v * s.top / 4) : v), Q(k), c0 + 45, 16, col(red(k) ? s.rd : [0.86, 0.92, 0.97]), { align: 'center', font: 'bold' }); }
        }
        if (!E && s.peak > 0.02) { const k = skin === 'escala' ? (s.peak - m) / 0.62 + 0.5 : s.peak; if (k > 0 && k < 1) cv.fillRect((skin === 'mare' ? W * 0.03 + k * W * 0.94 : X(k)) - 0.9, cy - 20, 1.8, 24, col(WHITE, 0.85)); }
        return;
    }
    const C = W / 2, R = W * 0.47, D = 270, A = (k) => (k - 0.5) * D, at = (k, r) => { const t = A(k) * Math.PI / 180; return [C + Math.sin(t) * r, C - Math.cos(t) * r]; }, ring = (r0, r1, a, b, c, n) => { for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n; cv.arc(C, C, r0, r1, A(u), A(v) + (i < n - 1 ? 0.6 : 0), c((u + v) / 2)); } };
    if (skin === 'ponteiro') {
        for (let i = 0; i <= 60; i++) { const k = i / 60, b = i % 5 === 0, p = at(k, R * (b ? 0.82 : 0.88)), q = at(k, R * 0.95); cv.line(p[0], p[1], q[0], q[1], b ? 2.4 : 1.1, col(red(k) ? s.rd : [0.86, 0.88, 0.86], 0.85 * o)); }
        cv.arc(C, C, R * 0.97, R * 0.985, A(0), A(1), col([0.86, 0.88, 0.86], 0.4 * o)); if (s.b - s.a > 0.004) ring(R * 0.955, R * 1.01, s.a, s.b, (k) => col(red(k) ? s.rd : warm(0.5), o), 1); const p = at(m * o, R * 0.56), q = at(m * o, R * 0.93); cv.line(p[0], p[1], q[0], q[1], 8, col(warm(0.5), 0.25)); cv.line(p[0], p[1], q[0], q[1], 3.2, col(mix(warm(0.5), WHITE, 0.6), o));
    } else if (skin === 'orbita') {
        cv.arc(C, C, R * 0.94, R * 0.96, A(0), A(1), col(OFF, 0.6 * o)); cv.arc(C, C, R * 0.795, R * 0.805, 0, 360, col(OFF, 0.3)); cv.arc(C, C, R * 0.695, R * 0.705, 0, 360, col(OFF, 0.2)); if (!E && s.red < 1) cv.arc(C, C, R * 0.925, R * 0.975, A(s.red), A(1), col(s.rd, 0.7));
        if (s.b - s.a > 0.004) { ring(R * 0.84, R * 0.93, s.a, s.b, (k) => col(warm(along(k)), 0.16 * along(k)), 18); ring(R * 0.92, R * 0.98, s.a, s.b, (k) => col(red(k) ? s.rd : warm(Math.max(0.3, along(k))), o), 18); }
        const p = at(m, R * 0.95), u = at(0.5 + m * 1.7, R * 0.80), v = at(0.2 - m * 2.3, R * 0.70); cv.arc(u[0], u[1], 0, 3.1, 0, 360, col(warm(0.5), 0.9)); cv.arc(v[0], v[1], 0, 2.3, 0, 360, col(warm(0.3), 0.7)); cv.arc(p[0], p[1], 0, 10, 0, 360, col(warm(1), 0.3)); cv.arc(p[0], p[1], 0, 6, 0, 360, '#ffffff');
    } else if (skin === 'arco') {
        ring(R * 0.70, R * 0.90, 0, 1, (k) => col(tone(k).map((q) => q * 0.75), lit(k) ? 0 : 0.42), 40); if (s.b - s.a > 0.004 && !(s.flash < 0)) { ring(R * 0.70, R * 0.90, s.a, s.b, (k) => col(tone(k).map((q) => q * (0.45 + 0.55 * along(k))), 1), 40); ring(R * 0.74, R * 0.79, s.a, s.b, (k) => col(mix(tone(k), WHITE, 0.25), 0.6), 24); }
        const p = at(m, R * 0.66), q = at(m, R * 0.94); cv.line(p[0], p[1], q[0], q[1], 2.6, '#ffffff');
    } else {        // turbina
        const n = 40; cv.arc(C, C, R * 0.51, R * 0.53, 0, 360, col(OFF, 0.5)); for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, l = lit(k), h = 0.31 / n, tw = (r) => -(r - 0.55) * 0.7 / 4.712389, p = (r, e) => at(k + tw(r) + e, R * r), lead = bell(k - m, 0.05), c = l ? mix(tone(k), WHITE, 0.45 * lead) : tone(k); cv.convex([p(0.58, -h), p(0.76, -h), p(0.76, h), p(0.58, h)], col(c, l ? 0.7 : 0.25)); cv.convex([p(0.76, -h), p(0.94, -h), p(0.94, h), p(0.76, h)], col(c, l ? 1 : 0.38)); }
    }
    if (!E && s.peak > 0.02) { const p = at(s.peak, R * 0.80), q = at(s.peak, R); cv.line(p[0], p[1], q[0], q[1], 1.8, col(WHITE, 0.85)); }
}
function boxOf(a, b, w, h) {
    const A = new Uint32Array(a.buffer, a.byteOffset, w * h), B = new Uint32Array(b.buffer, b.byteOffset, w * h); let x0 = w, x1 = -1, y0 = -1, y1 = -1;
    for (let y = 0; y < h; y++) { const o = y * w; let l = 0; while (l < w && A[o + l] === B[o + l]) l++; if (l === w) continue; let r = w - 1; while (A[o + r] === B[o + r]) r--; if (y0 < 0) y0 = y; y1 = y; if (l < x0) x0 = l; if (r > x1) x1 = r; }
    return y0 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
module.exports = { paint, boxOf, BAND, DIAL };
