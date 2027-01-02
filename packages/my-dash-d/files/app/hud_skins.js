// SPDX-FileCopyrightText: 2027 Nuno Dias
// SPDX-License-Identifier: MIT OR GPL-3.0-or-later
'use strict';
/**
 * As nove skins do HUD, cada uma um shader próprio (GLSL ES 1.00) com as mesmas entradas, para servir no painel e no HUD.
 *   faixa (form 'band'): um só desenho a toda a largura.  mostradores (form 'dial'): dois, velocidade e potência.
 * Entradas: u_sh = passagem (1 a piscar aceso, -1 apagado), ponto de passagem, pico; u_v = início, fim, ponteiro, regeneração; u_w = abertura 0..1, potência, impulso (-1: nenhum), elétrico;
 *   u_k = zero elétrico, zona vermelha (> 1: sem), escala, fase; u_c0..2 cores; u_time do relógio do motor gráfico.
 */
const HEAD = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec4 u_v;
uniform vec4 u_w;
uniform vec4 u_k;
uniform vec3 u_c0;
uniform vec3 u_c1;
uniform vec3 u_c2;
uniform float u_al;
uniform vec4 u_sh;
uniform float u_time;
const vec3 REGEN = vec3(0.35, 0.88, 0.49);
uniform vec3 u_rd;
#define RED u_rd
const vec3 OFF = vec3(0.34, 0.45, 0.52);
float bell(float x, float w) { x /= w; return exp(-x * x); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lit(float k) { float n = step(u_v.x, k) * step(k, u_v.y) * step(0.004, u_v.y - u_v.x); return u_sh.x > 0.5 ? step(0.0, k) * step(k, 1.0) : u_sh.x < -0.5 ? 0.0 : n; }
float along(float k) { return clamp((k - u_v.x) / max(0.001, u_v.y - u_v.x), 0.0, 1.0); }
vec3 warm(float q) { vec3 c = q < 0.55 ? mix(u_c0, u_c1, q / 0.55) : mix(u_c1, u_c2, (q - 0.55) / 0.45); return mix(c, REGEN, u_v.w); }
float redAt(float k) { return (1.0 - u_w.w) * step(u_k.y, k); }
const vec3 YEL = vec3(1.0, 0.74, 0.10);
vec3 tone(float k) { float past = (1.0 - u_w.w) * step(u_sh.y, k); vec3 on = mix(warm(along(k)), mix(YEL, RED, redAt(k)), past * (1.0 - u_v.w)); return mix(mix(mix(OFF, YEL * 0.6, past), RED, redAt(k)), u_sh.x > 0.5 ? RED : on, lit(k)); }
float pulse(float k) { return u_w.z < 0.0 ? 0.0 : bell(k - u_w.z, 0.06); }
float ends(float k) { return smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.97, 1.0, k)); }
float line(float d, float w) { return 1.0 - smoothstep(w, w + 1.3, abs(d)); }
void put(vec3 c, float a) { gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * u_al); }
`;
/* Mostrador: p em pixels do centro, r raio 0..1, k 0..1 ao longo de 270 graus a partir de baixo à esquerda (fora: < 0 ou > 1). */
const DIAL = `
vec2 P() { return (v_uv - 0.5) * u_size; }
float R() { return u_size.x * 0.47; }
float K(vec2 p) { float t = atan(p.x, -p.y) / 4.712389 + 0.5; return t; }
vec2 dir(float k) { float t = (k - 0.5) * 4.712389; return vec2(sin(t), -cos(t)); }
`;
const band = (body) => HEAD + 'void main() {\n    float k = v_uv.x, y = (v_uv.y - 0.5) * u_size.y / u_k.z, px = u_size.x / u_k.z, t = u_time, ph = u_time * 0.8 + u_k.w;\n    float fade = ends(k) * smoothstep(0.0, 0.10, v_uv.y) * (1.0 - smoothstep(0.90, 1.0, v_uv.y));\n' + body + '    float pk = line((k - u_sh.z) * px, 0.7) * step(abs(y), 15.0) * step(0.02, u_sh.z); gl_FragColor = mix(gl_FragColor, vec4(1.0, 1.0, 1.0, 0.85 * u_al), pk);\n}\n';
const dial = (body) => HEAD + DIAL + 'void main() {\n    vec2 p = P(); float d = length(p), rr = R(), r = d / rr, k = K(p), t = u_time, ph = u_time * 0.8 + u_k.w;\n    float on = step(0.0, k) * step(k, 1.0);\n' + body + '    float pk = line((k - u_sh.z) * 4.712 * d, 0.7) * step(0.66, r) * step(r, 0.98) * on * step(0.02, u_sh.z); gl_FragColor = mix(gl_FragColor, vec4(1.0, 1.0, 1.0, 0.85 * u_al), pk);\n}\n';

const { DIGITS } = require('./seg');
const SKINS = {
    led: { name: 'LED', form: 'band', fs: band(`
    float n = 27.0, i = floor(k * n), kc = (i + 0.5) / n, x = (fract(k * n) - 0.5) * px / n + y * 0.28, l = lit(kc);
    float e = max(abs(x) - px / n * 0.36, abs(y) - 13.0 * u_w.x), in_ = 1.0 - smoothstep(-0.7, 0.7, e);
    vec3 c = mix(OFF * 0.5, mix(tone(kc), vec3(1.0), 0.18 * exp(-(x * x + y * y) / 60.0)), l);
    put(c, (in_ * mix(0.42, 1.0, l) + 0.28 * l * exp(-max(e, 0.0) / 6.0)) * smoothstep(0.0, 0.01, k) * (1.0 - smoothstep(0.99, 1.0, k)));
`) },
    laminas: { name: 'Lâminas', form: 'band', fs: band(`
    float h = 34.0 - y, sx = k * px - h * 0.42, n = 36.0, W = px - 34.0, q = sx / W, i = floor(q * n), kc = (i + 0.5) / n, H = (8.0 + 58.0 * pow(clamp(kc, 0.0, 1.0), 2.2)) * u_w.x, l = lit(kc);
    float e = max(abs(fract(q * n) - 0.5) * W / n - W / n * 0.34, max(-h, h - H)), in_ = (1.0 - smoothstep(-0.7, 0.7, e)) * step(0.0, q) * step(q, 1.0), lead = bell(kc - u_v.z, 0.06);
    put(mix(tone(kc), vec3(1.0), 0.45 * lead * l), in_ * mix(0.34, 0.60 + 0.40 * h / H, l) + 0.20 * l * exp(-max(e, 0.0) / 5.0) * step(0.0, q) * step(q, 1.0));
`) },
    barra: { name: 'Barra', form: 'band', fs: band(`
    float l = lit(k), e = abs(y) - 8.0, in_ = 1.0 - smoothstep(-0.7, 0.7, e), b = 0.55 + 0.45 * cos((y + 2.5) * 0.30), hand = line((k - u_v.z) * px, 1.5) * step(abs(y), 15.0);
    float tick = line((fract(k * 7.0 + 0.5) - 0.5) * px / 7.0, 0.4) * step(18.0, y) * step(y, 25.0);
    vec3 c = tone(k) * b * mix(0.8, 0.45 + 0.55 * along(k), l); c = mix(c, vec3(0.8), tick); c = mix(c, vec3(1.0), hand);
    put(c, max(max(in_ * mix(0.40, 1.0, l), 0.34 * l * exp(-max(e, 0.0) / 8.0) * along(k)), max(tick * 0.6, hand)) * fade);
`) },
    escala: { name: 'Escala', form: 'band', fs: band(`
    float w = (k - 0.5) * 0.62 + u_v.z, j = floor(w * 70.0 + 0.5), big = step(mod(j, 10.0), 0.5), mid = step(mod(j, 5.0), 0.5), H = 9.0 + 7.0 * mid + 8.0 * big, on = step(-0.003, w) * step(w, 1.003);
    float tk = line((w - j / 70.0) / 0.62 * px, 0.35 + 0.5 * big) * step(-H * 0.5 - 4.0, y) * step(y, H * 0.5 - 4.0) * on, l = lit(w), ed = smoothstep(0.0, 0.30, k) * (1.0 - smoothstep(0.70, 1.0, k));
    float base = line(y - 16.0, 0.9) * on, x = (k - 0.5) * px, hand = line(x, 1.4) * step(-26.0, y) * step(y, 18.0);
    put(mix(tone(w), vec3(1.0), hand), max(max(tk * mix(0.55, 1.0, l), base * mix(0.35, 1.0, l)) * ed, max(hand, 0.30 * exp(-abs(x) / 9.0) * exp(-abs(y) / 22.0))));
`) },
    linha: { name: 'Linha', form: 'band', fs: band(`
    float l = lit(k), bow = -10.0 * exp(-pow((k - u_v.z) / 0.07, 2.0)) * u_w.y * u_w.x, yy = y - bow;
    float th = mix(0.4, 1.3, l), s = line(yy, th), g = exp(-abs(yy) / 9.0) * 0.35 * l;
    float n = 40.0, tk = line((fract(k * n + 0.5) - 0.5) * px / n, 0.4) * step(10.0, y) * step(y, 16.0) * 0.4;
    float dd = length(vec2((k - u_v.z) * px, y + 10.0 * u_w.y * u_w.x)), bead = 1.0 - smoothstep(5.0, 6.4, dd), halo = exp(-dd / 11.0) * 0.6;
    put(mix(tone(k), vec3(1.0), max(bead, 0.7 * pulse(k))), max(bead, max(s * mix(0.5, 1.0, l) + g + tk + pulse(k) * exp(-abs(y) / 5.0), halo)) * fade * u_w.x);
`) },
    /* a fita da Maré, com a escala por baixo: 0 a 7 mil rotações, ou kW com o zero a 30 % */
    mare: { name: 'Maré', form: 'band', fs: HEAD + 'uniform float u_n;\n' + DIGITS + `
float num(vec2 p, float n) { float a = floor(n / 100.0), b = floor(mod(n, 100.0) / 10.0), c = mod(n, 10.0), w = n > 99.5 ? 3.0 : n > 9.5 ? 2.0 : 1.0; vec2 q = p / 0.72 + vec2(w * 6.0 - 1.5, 8.5); float k = w > 2.5 ? dig(q, a) : 0.0; if (w > 2.5) q.x -= 12.0; if (w > 1.5) { k = max(k, dig(q, b)); q.x -= 12.0; } return max(k, dig(q, c)); }
void main() {
    float px = u_size.x / u_k.z * 0.94, k = (v_uv.x - 0.03) / 0.94, y = (v_uv.y - 0.5) * u_size.y / u_k.z + 15.0, E = u_w.w, ph = u_time * 0.8 + u_k.w, near = bell(k - u_v.z, 0.085), pu = pulse(k);
    float mid = u_w.x * (4.4 * sin(k * 9.2 + 0.6 - ph * 0.35) - 2.5 * sin(k * 19.0 - ph * 0.6)), th = max(1.0, u_w.x * (6.5 + 2.4 * sin(k * 7.0 + 1.0 - ph * 0.5) + (7.0 + 8.0 * u_w.y) * near + 7.0 * pu)), s = (y - mid) / th, a = k * 11.0 - ph * 0.45, u = s;
    u = clamp(u - (0.28 * sin(a + 2.4 * u) + 0.78 * u - s) / (0.672 * cos(a + 2.4 * u) + 0.78), -1.0, 1.0); u = clamp(u - (0.28 * sin(a + 2.4 * u) + 0.78 * u - s) / (0.672 * cos(a + 2.4 * u) + 0.78), -1.0, 1.0); u = clamp(u - (0.28 * sin(a + 2.4 * u) + 0.78 * u - s) / (0.672 * cos(a + 2.4 * u) + 0.78), -1.0, 1.0);
    float slope = 0.672 * cos(a + 2.4 * u) + 0.78, ins = (1.0 - smoothstep(-0.8, 0.8, (s - 0.78 - 0.28 * sin(a + 2.4)) * th)) * (1.0 - smoothstep(-0.8, 0.8, (0.28 * sin(a - 2.4) - 0.78 - s) * th)), body = ins * mix(0.8, 0.45 + 0.6 * pow(0.5 + 0.5 * cos(u * 34.0), 2.0), smoothstep(9.0, 18.0, th)) * clamp(0.62 / slope, 0.35, 2.2), ou = max(0.0, abs(s) - 0.95) * th, l = lit(k), red = redAt(k);
    float al = (body + (0.36 * exp(-ou / 4.5) + 0.12 * exp(-ou / 13.0)) * mix(0.35, 1.0, l)) * mix(0.34 + 0.25 * near + 0.2 * red, 0.95, l) + 0.5 * pu * ins; vec3 c = mix(tone(k), vec3(1.0), l * ins * clamp(0.62 / slope - 0.9, 0.0, 0.5)); al *= ends(k);
    float hand = line((k - u_v.z) * px, 1.0) * step(abs(y - mid), th + 7.0); c = mix(c, vec3(1.0), hand); al = max(al, hand);
    // a escala
    float Z = u_k.x, e = step(0.5, E), v = e > 0.5 ? (k - Z) / (1.0 - Z) * 4.0 : k * 7.0, j = clamp(floor(v + 0.5), 0.0, e > 0.5 ? 4.0 : 7.0), at = e > 0.5 ? Z + j / 4.0 * (1.0 - Z) : j / 7.0, m = e > 0.5 ? 2.0 : 2.0, jt = floor(v * m + 0.5) / m, ta = e > 0.5 ? Z + jt / 4.0 * (1.0 - Z) : jt / 7.0, big_ = 1.0 - step(0.01, abs(fract(jt + 0.5) - 0.5)), sy = y - 21.0;
    float tk = line((k - ta) * px, 0.25 + 0.35 * big_) * step(0.0, sy) * step(sy, 4.0 + 3.0 * big_) * step(-0.002, k) * step(k, 1.002) * step(-0.01, v), nb = num(vec2((k - at) * px, sy - 17.0), e > 0.5 ? j * u_n * 0.5 : j) * step(abs((k - at) * px), 17.0);
    vec3 sc = mix(vec3(0.86, 0.92, 0.97), RED, redAt(at) * step(at - 0.001, at)); float sa = max(tk * 0.75, nb); c = mix(c, sc, step(al, sa)); al = max(al, sa);
    float pk = line((k - u_sh.z) * px, 0.7) * step(abs(y - mid), 13.0) * step(0.02, u_sh.z); c = mix(c, vec3(1.0), pk); put(c, max(al, 0.85 * pk));
}
` },
    ponteiro: { name: 'Ponteiro', form: 'dial', fs: dial(`
    float n = 60.0, kk = clamp(k, 0.0, 1.0), i = floor(kk * n + 0.5), big = step(mod(i, 5.0), 0.5), off = (kk - i / n) * 4.712389 * d;
    float tick = line(off, mix(0.5, 1.3, big)) * step(mix(0.88, 0.82, big), r) * step(r, 0.95) * on;
    vec2 q = dir(clamp(u_v.z, 0.0, 1.0) * u_w.x); float a = dot(p, q), b = abs(dot(p, vec2(-q.y, q.x)));
    float w = mix(3.4, 1.0, clamp(a / rr, 0.0, 1.0)), nd = (1.0 - smoothstep(w, w + 1.3, b)) * step(rr * 0.56, a) * step(a, rr * 0.93);
    float ng = exp(-b / 9.0) * 0.4 * step(rr * 0.56, a) * step(a, rr * 0.93);
    float ring = line(d - rr * 0.98, 0.9) * on, arc = line(d - rr * 0.98, 2.2) * lit(kk) * on;
    vec3 c = mix(mix(vec3(0.86, 0.88, 0.86), RED, redAt(kk)), warm(0.5), max(arc, max(nd, ng)));
    put(mix(c, vec3(1.0), 0.6 * nd), max(max(tick * 0.85, ring * 0.4), max(arc, max(nd, ng))) * u_w.x);
`) },
    orbita: { name: 'Órbita', form: 'dial', fs: dial(`
    float kk = clamp(k, 0.0, 1.0), l = lit(kk) * on;
    float r1 = line(d - rr * 0.95, 0.6) * 0.45, r2 = line(d - rr * 0.80, 0.4) * 0.22, r3 = line(d - rr * 0.70, 0.4) * 0.14;
    float arc = line(d - rr * 0.95, 1.8) * l, tail = l * exp(-abs(d - rr * 0.95) / 8.0) * 0.55 * along(kk);
    float da = length(p - dir(clamp(u_v.z, 0.0, 1.0)) * rr * 0.95), bead = 1.0 - smoothstep(6.0, 7.4, da), halo = exp(-da / 12.0) * 0.7;
    float s = t * (0.3 + 0.5 * u_w.y), db = length(p - vec2(cos(s), sin(s)) * rr * 0.80), dc = length(p - vec2(cos(-s * 1.6), sin(-s * 1.6)) * rr * 0.70);
    float moons = (1.0 - smoothstep(2.6, 3.8, db)) + (1.0 - smoothstep(1.8, 3.0, dc)) * 0.7;
    float red = redAt(kk) * on * line(d - rr * 0.95, 1.6);
    vec3 c = mix(mix(OFF, RED, red), warm(max(along(kk), 0.3)), clamp(l + halo + moons, 0.0, 1.0));
    put(mix(c, vec3(1.0), clamp(bead + 0.4 * moons, 0.0, 1.0)), max(max(bead, halo), r1 + r2 + r3 + arc + tail + moons * 0.9 + red * 0.7) * u_w.x * (1.0 - smoothstep(0.98, 1.055, r)));
`) },
    arco: { name: 'Arco', form: 'dial', fs: dial(`
    float l = lit(k), e = abs(d - rr * 0.80) - rr * 0.10, in_ = (1.0 - smoothstep(-0.7, 0.7, e)) * on, x = (d - rr * 0.80) / (rr * 0.10), b = 0.55 + 0.45 * cos((x + 0.3) * 1.9);
    float hand = line((k - u_v.z) * 4.712 * d, 1.2) * step(e, 2.5) * on; vec3 c = tone(k) * b * mix(0.75, 0.40 + 0.60 * along(k), l);
    put(mix(c, vec3(1.0), hand), max(max(in_ * mix(0.42, 1.0, l), 0.35 * l * on * along(k) * exp(-max(e, 0.0) / 4.0)) * (1.0 - smoothstep(0.98, 1.05, r)), hand));
`) },
    turbina: { name: 'Turbina', form: 'dial', fs: dial(`
    float q = (atan(p.x, -p.y) + (r - 0.55) * 0.7) / 4.712389 + 0.5, n = 40.0, kc = (floor(q * n) + 0.5) / n, l = lit(kc), w = 4.712 / n * d, o = step(0.0, kc) * step(kc, 1.0);
    float e = max(abs(fract(q * n) - 0.5) * w - w * 0.31, abs(r - 0.76) * rr - rr * 0.18), in_ = (1.0 - smoothstep(-0.6, 0.6, e)) * o, lead = bell(kc - u_v.z, 0.05);
    put(mix(tone(kc), vec3(1.0), 0.45 * lead * l), max(in_ * mix(0.38, 1.0, l) * (0.5 + 0.5 * smoothstep(0.55, 0.95, r)), 0.5 * line(d - rr * 0.52, 0.3)));
`) },
};

/** Até 8 letras ou palavras de uma folha: u_d destino, u_s origem (x, y, largura, altura em pixels). */
const TEXT = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec2 u_sheet;
uniform sampler2D u_atlas;
uniform vec4 u_d[8];
uniform vec4 u_s[8];
uniform vec4 u_col;
void main() {
    vec2 p = v_uv * u_size, at = vec2(0.0);
    float hit = 0.0;
    for (int i = 0; i < 8; i++) {
        vec2 q = p - u_d[i].xy;
        if (q.x >= 0.0 && q.y >= 0.0 && q.x < u_d[i].z && q.y < u_d[i].w) { at = u_s[i].xy + q / u_d[i].zw * u_s[i].zw; hit = 1.0; }
    }
    gl_FragColor = vec4(u_col.rgb, texture2D(u_atlas, at / u_sheet).r * hit * u_col.a);
}
`;
module.exports = { SKINS, NAMES: Object.keys(SKINS), TEXT };
