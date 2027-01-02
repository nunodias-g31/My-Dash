// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions; alterações: My Dash, 2027-01-01
'use strict';
/*
 * O filme de arranque, igual em todas as skins na ideia e no tempo, e diferente em tudo o resto. A sequência e as contas são as do start.js do
 * BCS CLUSTER (GPL-3.0-or-later); as marcas (marks.js), os cortes e os fundos são nossos. O emblema M não está aqui. M Sport e M Road varrem o ecrã a azul, azul-escuro e vermelho;
 * junto do símbolo as três faixas ficam de uma só cor (plain), para não formarem a marca da BMW.
 *   0,0  três faixas varrem e abrem até ser tudo da cor da skin      1,7  a marca, gigante, desliza sobre a cor; dois clarões
 *   4,8  os cortes fecham até ao preto                               5,5  uma linha fina desenha uma moldura
 *   6,0  a marca com brilho, as faixas acendem uma a uma             7,7  END: a skin abre-se por baixo
 * Ecrã inteiro, só com o carro parado. A janela da letra P/R/N/D fica livre. u_t: segundos; u_tex: a marca.
 */
const Marks = require('./marks');
const END = 7.7, K = 0.416;
/* Para onde andam as faixas e os cortes: s cresce da esquerda para a direita, 760 é o meio do varrimento. */
const WAY = {
    slant: 'p.x + 0.416 * (p.y - 360.0)', back: 'p.x - 0.416 * (p.y - 360.0)', vert: 'p.x - 20.0', low: 'p.x + 1.05 * (p.y - 360.0)',
    chev: 'p.x + 0.58 * abs(p.y - 335.0) - 150.0', dart: 'p.x - 0.58 * abs(p.y - 335.0) + 110.0', wave: 'p.x + 46.0 * sin(p.y * 0.012 + 0.6)', bend: 'p.x + 0.0009 * (p.y - 335.0) * (p.y - 335.0) - 60.0',
    step: 'floor((p.x + 40.0 * floor(p.y / 80.0)) / 80.0) * 80.0 - 120.0', ring: '760.0 + length((p - vec2(960.0, 335.0)) * vec2(1.0, 1.25))', pair: '760.0 + min(length(p - vec2(600.0, 335.0)), length(p - vec2(1320.0, 335.0)))', fan: '760.0 + 940.0 * abs(atan(p.x - 960.0, 900.0 - p.y)) ',
};
/* Fundos sobre a cor cheia; q é o ponto, deep a cor. */
const GROUND = {
    grid: 'vec2 g = abs(fract(p / 48.0) - 0.5); deep *= 1.0 + 0.55 * max(step(0.482, g.x), step(0.482, g.y));', scan: 'deep *= 0.80 + 0.34 * step(0.5, fract(p.y / 8.0));',
    weave: 'vec2 g = floor(p / 20.0), f = fract(p / 20.0); float o = mod(g.x + g.y, 2.0); deep *= 0.72 + 0.50 * sin(3.14159 * mix(f.x, f.y, o));', dusk: 'deep = mix(deep, far_ * 1.25, smoothstep(60.0, 640.0, p.y));', pix: 'vec2 g = abs(fract(p / 16.0) - 0.5); deep *= 1.0 - 0.22 * max(step(0.44, g.x), step(0.44, g.y));',
    rays: 'deep *= 0.86 + 0.26 * step(0.5, fract(atan(p.x - 960.0, 900.0 - p.y) * 7.0));', rings: 'deep *= 0.90 + 0.16 * step(0.5, fract(length(p - vec2(960.0, 335.0)) / 92.0));', rule: 'deep *= 0.90 + 0.16 * step(0.5, fract((p.x + 0.416 * p.y) / 130.0));', sheen: 'deep += 0.05 * exp(-pow((s - 760.0 - (t - 1.4) * 70.0) / 420.0, 2.0));',
};
/* a, b, c: as três faixas; deep: a cor cheia; shape: a marca gigante por cima dela; way, back: os de cima; w, h: a moldura da linha fina */
const LOOK = {
    b_msport: { a: [0.24, 0.66, 0.96], b: [0.04, 0.14, 0.46], c: [0.93, 0.10, 0.16], deep: [0.02, 0.10, 0.42], shape: [0.06, 0.26, 0.42], way: 'slant', ground: 'rule', plain: true },
    b_mroad: { a: [0.93, 0.10, 0.16], b: [0.04, 0.14, 0.46], c: [0.24, 0.66, 0.96], deep: [0.03, 0.10, 0.38], shape: [0.06, 0.24, 0.40], way: 'chev', ground: '', plain: true },
    b_id7: { a: [0.80, 0.83, 0.88], b: [0.42, 0.45, 0.50], c: [0.92, 0.13, 0.10], deep: [0.034, 0.036, 0.042], shape: [0.13, 0.135, 0.15], way: 'bend', ground: 'sheen' },
    b_neon: { a: [0.20, 0.90, 1.0], b: [0.72, 0.30, 1.0], c: [1.0, 0.28, 0.70], deep: [0.20, 0.03, 0.42], shape: [0.32, 0.10, 0.30], way: 'wave', ground: 'dusk', far: [0.80, 0.14, 0.44] },
    b_pocket: { a: [0.78, 0.96, 0.22], b: [0.40, 0.62, 0.12], c: [0.90, 1.0, 0.55], deep: [0.035, 0.184, 0.043], shape: [0.36, 0.50, 0.10], way: 'step', ground: 'pix' },
    costa: { a: [0.35, 1.0, 0.92], b: [1.0, 0.36, 0.60], c: [1.0, 0.70, 0.34], deep: [0.30, 0.10, 0.46], shape: [0.26, 0.22, 0.12], way: 'wave', ground: 'dusk', far: [0.92, 0.34, 0.42] },
    c_m: { a: [0.94, 0.94, 0.96], b: [0.55, 0.08, 0.08], c: [1.0, 0.22, 0.14], deep: [0.28, 0.018, 0.022], shape: [0.30, 0.05, 0.05], way: 'dart', ground: '' },
    c_mview: { a: [0.90, 0.92, 0.95], b: [1.0, 0.80, 0.10], c: [1.0, 0.20, 0.14], deep: [0.085, 0.09, 0.105], shape: [0.15, 0.155, 0.17], way: 'pair', ground: '' },
    c_vector: { a: [0.96, 0.97, 1.0], b: [0.30, 0.66, 0.90], c: [1.0, 0.78, 0.10], deep: [0.07, 0.10, 0.13], shape: [0.12, 0.17, 0.21], way: 'ring', ground: 'rings' },
    c_sport: { a: [0.40, 0.66, 1.0], b: [0.92, 0.95, 1.0], c: [1.0, 0.62, 0.16], deep: [0.03, 0.07, 0.26], shape: [0.09, 0.17, 0.36], way: 'chev', ground: 'rays' },
    c_retro: { a: [0.28, 1.0, 0.46], b: [1.0, 0.68, 0.10], c: [1.0, 0.30, 0.12], deep: [0.10, 0.065, 0.005], shape: [0.50, 0.30, 0.02], way: 'vert', ground: 'scan' },
    apex: { a: [1.0, 0.92, 0.86], b: [1.0, 0.48, 0.14], c: [0.85, 0.10, 0.04], deep: [0.52, 0.10, 0.015], shape: [0.36, 0.16, 0.04], way: 'ring', ground: 'rings' },
    gt: { a: [0.98, 0.92, 0.80], b: [0.80, 0.58, 0.26], c: [1.0, 0.34, 0.14], deep: [0.19, 0.085, 0.030], shape: [0.26, 0.16, 0.08], way: 'pair', ground: 'sheen' },
    telemetria: { a: [0.96, 0.98, 1.0], b: [0.20, 0.92, 0.70], c: [1.0, 0.36, 0.20], deep: [0.015, 0.16, 0.16], shape: [0.04, 0.30, 0.26], way: 'vert', ground: 'grid' },
    pista: { a: [1.0, 1.0, 1.0], b: [1.0, 0.15, 0.08], c: [1.0, 1.0, 1.0], deep: [0.46, 0.03, 0.02], shape: [0.34, 0.10, 0.08], way: 'fan', ground: 'rays' },
    carbono: { a: [0.24, 1.0, 0.56], b: [1.0, 0.88, 0.12], c: [1.0, 0.20, 0.16], deep: [0.075, 0.080, 0.088], shape: [0.12, 0.125, 0.135], way: 'step', ground: 'weave' },
    hibrido: { a: [0.16, 0.84, 1.0], b: [0.92, 0.96, 1.0], c: [1.0, 0.46, 0.14], deep: [0.0, 0.20, 0.36], shape: [0.04, 0.28, 0.34], way: 'bend', ground: 'dusk', far: [0.30, 0.13, 0.06] },
    stealth: { a: [0.70, 0.74, 0.78], b: [0.36, 0.39, 0.43], c: [0.14, 0.90, 0.80], deep: [0.020, 0.023, 0.027], shape: [0.060, 0.066, 0.074], way: 'dart', ground: 'sheen' },
    blade: { a: [0.70, 1.0, 0.94], b: [0.12, 0.86, 0.76], c: [0.04, 0.46, 0.46], deep: [0.0, 0.24, 0.23], shape: [0.06, 0.34, 0.30], way: 'low', ground: 'rule' },
    turbina: { a: [0.86, 0.94, 1.0], b: [0.22, 0.56, 0.86], c: [0.14, 0.90, 0.78], deep: [0.03, 0.12, 0.21], shape: [0.10, 0.22, 0.30], way: 'ring', ground: 'rays' },
    rota: { a: [0.96, 0.98, 1.0], b: [0.26, 0.55, 1.0], c: [0.20, 0.90, 0.56], deep: [0.02, 0.15, 0.24], shape: [0.06, 0.25, 0.32], way: 'back', ground: 'grid' },
    mare: { a: [0.72, 0.92, 1.0], b: [0.16, 0.56, 1.0], c: [0.20, 0.92, 0.52], deep: [0.012, 0.085, 0.24], shape: [0.05, 0.22, 0.42], way: 'wave', ground: 'dusk', far: [0.04, 0.20, 0.36] },
};
/* M Sport e M Road: as três cores, sempre em luz que varre o ecrã inteiro ou nas linhas finas, nunca em riscas ao lado do símbolo */
const TRI = `const vec3 SKY = vec3(0.24, 0.66, 0.96), BLU = vec3(0.06, 0.22, 0.78), ROT = vec3(0.95, 0.10, 0.16);
`;
const v3 = (a) => 'vec3(' + a.map((n) => n.toFixed(3)).join(', ') + ')';
function film(id) {
    const o = LOOK[id], back = o.way === 'back' ? -1 : 1, lean = { slant: K, low: K, back: -K, chev: K, dart: K }[o.way] || 0, L = lean.toFixed(3);
    return `precision highp float;
varying vec2 v_uv;
uniform float u_t;
uniform float u_fade;
uniform sampler2D u_tex;
${o.plain ? TRI : ''}float sat(float v) { return clamp(v, 0.0, 1.0); }
float aa(float d) { return sat(0.5 - d); }
float on(float a, float b) { return smoothstep(a, b, u_t); }
float band(float s, float a, float b) { return aa(max(a - s, s - b) * 0.92); }
/* a marca: a que distância dela, em alturas */
float mark(vec2 e) { return (0.5 - texture2D(u_tex, (e + 0.15) / vec2(1.726, 1.2945)).r) * 0.24; }
void main() {
    float t = u_t; vec2 p = v_uv * vec2(1920.0, 720.0), p0 = p; float foot = aa(p.y - 638.0);
    if (t < 5.5) p.y += 24.0;
    float s = ${WAY[o.way]};
    vec3 c = vec3(0.0), A = ${v3(o.a)}, B = ${v3(o.b)}, C = ${v3(o.c)}, far_ = ${v3(o.far || o.shape)};
    if (t < 5.5) {
        vec2 v = (p - vec2(960.0, 335.0)) / vec2(1250.0, 580.0);
        vec3 deep = ${v3(o.deep)}; ${GROUND[o.ground] || ''} deep *= 1.12 - 0.75 * dot(v, v);
        if (t < 1.4) {
            float g = on(0.05, 0.50), w = on(0.40, 1.25); w *= w;
            float e1 = 760.0 - 70.0 * g - 1700.0 * w, e2 = 760.0 + 210.0 * on(0.12, 0.55) + 2000.0 * w, e0 = e1 - 340.0 * g - 700.0 * w, e3 = e2 + 270.0 * on(0.20, 0.60) + 700.0 * w, e4 = e3 + 120.0 * on(0.28, 0.66) + 300.0 * w;
            float shade = 0.72 + 0.42 * (1.0 - p.y / 720.0);
            c = A * shade * band(s, e0, e1) + mix(deep, B * shade, band(s, e1 - 2.0, e1 + 330.0 * g * (1.0 + w))) * step(e1, s) * step(s, e2) + C * shade * band(s, e2, e3) * step(e2, s)${/ring|pair|fan/.test(o.way) ? ' + A * shade * band(s, e3, e4) * step(e3, s)' : ''};
            c *= aa(p.y - 735.0 * on(0.0, 0.38));
        } else c = deep;
        if (t > 1.5) {
            float in_ = 1.0 - on(1.55, 2.30), far = s + ${(back * 1).toFixed(1)} * (t - 2.3) * 16.0 + in_ * 1500.0, go = on(1.55, 1.9);
            c += far_ * 0.34 * go * (band(far, 60.0, 560.0) + 0.8 * band(far, 1480.0, 1960.0) + 0.6 * band(far, 250.0, 400.0));
            vec2 e = (p - vec2(800.0 - (t - 2.3) * 26.0 - in_ * 900.0, 80.0)) / 530.0;
            float k = (e.x + ${L} * (e.y - 1.0)) / 0.3485, m = aa(mark(e) * 530.0), i = floor(k), f = fract(k);
            float st = step(-3.0, k) * step(k, 0.0) * step(0.0, e.y) * step(e.y, 1.0) * sat(min(f, 1.0 - f) * 184.7 - 6.0);
            c += ${v3(o.shape)} * go * (m * (0.75 + 0.35 * e.y) + st * (i > -1.5 ? 0.35 : 0.7));
            // os clarões: pelas faixas, cada uma na sua cor, e depois a marca
            float a = t - 4.18, b = exp(-abs(t - 4.52) * (t < 4.52 ? 30.0 : 13.0));
            c += ${o.plain ? 'vec3(0.62, 0.72, 0.86)' : '(i < -2.5 ? A : i < -1.5 ? B : C)'} * 1.05 * st * step(0.0, a) * exp(-pow((k + 3.0 - a * 11.0) * 1.3, 2.0));
            c = mix(c, mix(A, vec3(1.0), 0.6), m * b * step(4.35, t));
            ${o.plain ? 'float lx = s - (t - 4.05) * 3400.0; c += step(4.0, t) * 0.85 * (SKY * exp(-pow(lx / 190.0, 2.0)) + BLU * 1.3 * exp(-pow((lx + 480.0) / 190.0, 2.0)) + ROT * exp(-pow((lx + 960.0) / 190.0, 2.0)));' : ''}
            float gx = 1010.0 + (t - 1.6) * 260.0; c += mix(A, vec3(1.0), 0.5) * band(s, gx, gx + 5.0) * on(1.55, 1.65) * (1.0 - on(1.85, 2.15));
        }
        if (t > 4.8) { float q = on(4.80, 5.45); c *= band(s, mix(-700.0, 430.0, q), mix(1040.0, 430.0, q)) + band(s, mix(1040.0, 1540.0, q), mix(2700.0, 1540.0, q)); }
    } else {
        if (t < 6.4) {
            float x0 = 1120.0 * on(5.80, 6.05), x1 = 1120.0 * on(5.50, 5.82), x2 = 1120.0 * (1.0 - on(5.92, 6.12));
            float l = max(aa(max(abs(p.y - 250.0) - 0.8, max(x0 - p.x, p.x - x1))), max(aa(max(abs(p.x - 1120.0) - 0.8, max(250.0 - p.y, p.y - mix(250.0, 380.0, on(5.80, 5.92))))), aa(max(abs(p.y - 380.0) - 0.8, max(x2 - p.x, p.x - 1120.0)))) * step(5.80, t));
            c += ${o.plain ? '(p.x > 1118.0 ? vec3(0.16, 0.40, 1.0) : p.y < 300.0 ? SKY : vec3(1.0, 0.16, 0.20)) * 1.15' : 'mix(A, vec3(1.0), 0.4)'} * 0.9 * l * (1.0 - on(6.10, 6.38));
        }
        if (t > 5.95 && abs(p.x - 960.0) < 460.0 && abs(p.y - 315.0) < 270.0) {
            vec2 e = (p - vec2(935.0, 250.0)) / 130.0;
            float k = (e.x + ${L} * (e.y - 1.0)) / 0.3485, sd = mark(e) * 130.0, i = floor(k), f = fract(k);
            float r = length((p - vec2(975.0, 315.0)) / vec2(300.0, 215.0)), glow = sat(1.0 - r); glow *= glow * (3.0 - 2.0 * glow);
            c += ${o.plain ? 'mix(BLU * 0.85, ROT * 0.62, on(6.45, 7.0))' : '(B * 0.62 + ' + v3(o.deep) + ' * 0.6)'} * glow * on(6.10, 6.30) * (1.0 - 0.60 * exp(-pow((t - 6.42) * 11.0, 2.0))) * (1.0 - on(6.95, 7.40));
            float near = abs(fract(k + 0.5) - 0.5) * 45.3 * 0.92, hair = aa(near - 0.7) * step(-3.3, k) * step(k, -0.7) * smoothstep(-1.4, -0.4, e.y) * smoothstep(1.9, 0.9, e.y);
            c = max(c, mix(A, vec3(1.0), 0.3) * 0.8 * hair * on(5.95, 6.12) * (1.0 - on(6.55, 6.95)));
            if (k > -3.0 && k < 0.0) {
                float j = i + 3.0, y = e.y - 0.26 * j, a = smoothstep(-0.55, -0.10, y) * smoothstep(1.08, 0.62, y) * on(6.25 + 0.13 * j, 6.60 + 0.13 * j);
                c = mix(c, ${o.plain ? 'vec3(0.62, 0.72, 0.86)' : '(j < 0.5 ? A : j < 1.5 ? B : C)'} * (0.80 + 0.35 * f), a * sat(min(f, 1.0 - f) * 41.0 + 0.2));
            }
            float fill = aa(sd) * on(6.02, 6.12) * (1.0 - on(6.85, 7.25)), line = aa(abs(sd + 1.9) - 1.7) * on(6.70, 7.05);
            c = mix(c, vec3(0.95, 0.97, 1.0), fill); c = mix(c, mix(vec3(0.98), mix(A, vec3(0.6), 0.5), sat(e.y)), line);
            c *= 1.0 - on(7.40, 7.65);
        }
    }
    c = min(c, vec3(1.0)) * foot; float w = aa(length(max(vec2(max(1334.0 - p0.x, p0.x - 1410.0), 648.0 - p0.y), 0.0)) - 1.0);
    gl_FragColor = vec4(c, (1.0 - w) * u_fade);
}
`;
}
/* a mudar de modo com o carro parado: três feixes, nas mesmas cores e com a mesma forma, passam por cima do painel que se abre. u_e.y: 0..1 */
const sweep = (id) => `precision highp float;
varying vec2 v_uv;
uniform vec4 u_e;
${TRI}void main() {
    vec2 p = v_uv * vec2(1920.0, 720.0); float s = ${WAY[LOOK[id].way]}, x = s + 300.0 - 4300.0 * u_e.y * u_e.y * (3.0 - 2.0 * u_e.y), a = exp(-pow(x / 170.0, 2.0)), b = exp(-pow((x + 480.0) / 170.0, 2.0)), c = exp(-pow((x + 960.0) / 170.0, 2.0)), k = min(1.0, a + b + c);
    float w = clamp(0.5 - length(max(vec2(max(1334.0 - p.x, p.x - 1410.0), 648.0 - p.y), 0.0)) + 1.0, 0.0, 1.0);
    gl_FragColor = vec4((SKY * a + BLU * b + ROT * c) / max(k, 0.001), k * 0.80 * (1.0 - w) * step(p.y, 638.0) * step(u_e.y, 0.999));
}
`;
module.exports = { sweep, END, LOOK, WAY, GROUND, film, marks: Marks };
