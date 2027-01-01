'use strict';
/**
 * O painel desenhado por nós (Costa Sul) e a grelha de calibração; os outros vêm do BCS CLUSTER e do Cluster Themes (motores.js). Ecrã todo (1920 x 720), fundo preto, luz só onde há informação. Cada um tem a sua disposição.
 *   map: a janela do mapa [x, y, largura, altura]; fs: o desenho num só shader; text(v, t): o que se escreve (posições do painel).
 * As luzes de aviso da BMW ficam sempre por cima. A letra P/R/N/D é a da BMW: tapá-la faz o carro desenhar uma caixa preta com
 * ela a meio do painel, por isso fica uma janela em GEAR.
 * Entradas: u_a = velocidade/260, potência -1..1, rotações/7000, elétrico 0..1; u_b = bateria, combustível, brilho, mapa;
 *   u_c = g lateral, g longitudinal, fase, modo; u_d = velocidade km/h, -, vermelho, -; u_h = últimos segundos (só Telemetria).
 */
const GEAR = [1334, 648, 76, 54];

const HEAD = `precision highp float;
varying vec2 v_uv;
uniform vec4 u_a;
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_d;
uniform vec4 u_map;
uniform vec3 u_ac;
uniform vec4 u_e;
uniform vec4 u_x;
uniform vec4 u_y;
uniform float u_time;
const float PI = 3.14159265;
const vec3 RG = vec3(0.16, 0.92, 0.50);
const vec3 RED = vec3(1.0, 0.10, 0.12);
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float box(vec2 p, vec4 r, float k) { vec2 h = r.zw * 0.5, q = abs(p - r.xy - h) - h + k; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - k; }
float aa(float d) { return 1.0 - smoothstep(-0.75, 0.75, d); }
float ln(float d, float w) { return 1.0 - smoothstep(w, w + 1.3, abs(d)); }
float gl(float d, float w) { return exp(-max(d, 0.0) / w); }
float level() { return mix(u_a.z, max(0.0, u_a.y), u_a.w); }
float regen() { return max(0.0, -u_a.y) * u_a.w; }
float hot(float k) { return max(u_e.z, (1.0 - u_a.w) * step(u_d.z, k)); }
// placa de vidro escuro: enchimento ténue, aresta iluminada em cima
vec3 glass(vec3 c, float d, float y) { c = mix(c, vec3(0.017, 0.020, 0.026) + 0.018 * (1.0 - y), aa(d)); return c + vec3(0.62, 0.70, 0.80) * ln(d + 0.8, 0.3) * mix(0.34, 0.05, y); }
// sem mapa: curvas de nível muito ténues
vec3 still(vec3 c, vec2 p, float d) { vec2 q = p * 0.0065; float h = sin(q.x + sin(q.y * 1.3)) + sin(q.y * 1.7 - q.x * 0.6 + 1.0) + 0.5 * sin(q.x * 2.3 + q.y), f = abs(fract(h * 3.0) - 0.5); return c + u_ac * 0.13 * smoothstep(0.455, 0.49, f) * aa(d) * (1.0 - u_b.w); }
// barra fina com ponta acesa
vec3 bar(vec3 c, vec2 p, vec3 r, float v, vec3 col) { float k = (p.x - r.x) / r.z, y = abs(p.y - r.y), i = step(0.0, k) * step(k, 1.0); c = mix(c, vec3(0.085, 0.095, 0.11), i * aa(y - 2.5)); c = mix(c, mix(col * 0.55, col, k / max(v, 0.01)), i * step(k, v) * aa(y - 2.5)); return c + col * 0.55 * gl(length(vec2((k - v) * r.z, p.y - r.y)) - 2.0, 7.0) * step(0.01, v); }
/*GEE*/
// o arranque deste painel (boots.js), e a saída: brilho, e a faixa de baixo da BMW livre se pedida
vec3 boot(vec3 c, vec2 p) { float b = u_e.y; if (b >= 1.0) return c; float e = smoothstep(0.0, 0.76, b); /*BOOT*/ }
vec4 last(vec2 p, vec3 c, float a) { c = boot(c, p); return vec4(max(c, 0.0) * u_b.z, a * (1.0 - u_e.x * step(648.0, p.y))); }
void done(vec2 p, vec3 c, float soft, float rad) {
    c += (hash(floor(p)) - 0.5) / 190.0;
    float m = u_b.w * (1.0 - smoothstep(-soft - 0.75, 0.75, box(p, u_map, rad))), g = aa(box(p, vec4(${GEAR.map((n) => n + '.0').join(', ')}), 8.0));
    gl_FragColor = last(p, c, 1.0 - max(m, g));
}
void main() {
    vec2 p = v_uv * vec2(1920.0, 720.0);
    float lv = level(), rg = regen();
    vec3 c = vec3(0.006, 0.007, 0.010), W = vec3(0.90, 0.94, 1.0);
`;
// medidor de força g: a bola, o rasto (u_g) e o máximo de cada lado (u_gm: direita, esquerda, acelerar, travar)
const GEE = `uniform vec4 u_g[6];
uniform vec4 u_gm;
vec3 gee(vec3 c, vec2 q, float R) { float d = length(q); c = mix(c, vec3(0.014, 0.017, 0.022), aa(d - R)); c += vec3(0.30, 0.34, 0.40) * (ln(d - R, 0.5) + 0.45 * ln(d - R * 0.5, 0.2) + 0.30 * (ln(q.x, 0.1) + ln(q.y, 0.1)) * aa(d - R));
    vec2 mx = clamp(vec2(q.x > 0.0 ? u_gm.x : u_gm.y, q.y < 0.0 ? u_gm.z : u_gm.w), 0.02, 1.0) * R; float el = length(q / mx); c += u_ac * 0.55 * (1.0 - smoothstep(0.0, 2.2 / min(mx.x, mx.y), abs(el - 1.0))) * step(d, R);
    for (int i = 0; i < 6; i++) { float f = 1.0 - float(i) / 6.0; c += u_ac * 0.42 * f * f * (exp(-length(q - clamp(u_g[i].xy, -1.0, 1.0) * vec2(R, -R)) / 5.0) + 0.85 * exp(-length(q - clamp(u_g[i].zw, -1.0, 1.0) * vec2(R, -R)) / 5.0)) * step(d, R); }
    vec2 g = clamp(vec2(u_c.x, -u_c.y), -1.0, 1.0) * R; float e = length(q - g); c = mix(c, vec3(1.0), aa(e - 6.0)); return c + u_ac * 0.7 * gl(e - 6.0, 9.0); }
`;
const fs = (body) => (body.indexOf('gee(') >= 0 ? HEAD.replace('/*GEE*/', () => GEE) : HEAD) + body + '}\n';
const pad2 = (n) => (n < 10 ? '0' : '') + n;
const MODE = { ev: 'ELECTRIC', hy: 'HYBRID', sp: 'SPORT', bc: 'BATTERY CONTROL' };

const PANELS = {
    /* Fim de tarde numa cidade de praia inventada por nós: céu cor-de-rosa, palmeiras, néon no mar, e os valores como num jogo de mundo aberto. */
    costa: { name: 'Costa Sul', font: 'gt3', map: [112, 214, 470, 300], hud: 'linha', sign: [640, 262], warn: [690, 640],
        ink: { v: [1, 1, 1], l: [1.0, 0.86, 0.90], a: [0.45, 1.0, 0.94] },
        fs: fs(`
    float E = u_a.w, N = u_d.y, hz = 430.0, y = p.y, t = u_time * 0.02, a = max(lv, rg); vec3 top = mix(vec3(0.20, 0.10, 0.42), vec3(0.02, 0.16, 0.34), E), mid = mix(vec3(0.95, 0.26, 0.52), vec3(0.16, 0.52, 0.66), E), low = mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.58, 0.62), E); top *= 1.0 - 0.6 * N; mid *= 1.0 - 0.62 * N; low *= 1.0 - 0.55 * N;
    vec3 s = mix(top, mid, smoothstep(30.0, 290.0, y)); s = mix(s, low, smoothstep(250.0, 440.0, y));
    // nuvens: três oitavas, iluminadas por baixo
    vec2 q = vec2(p.x * 0.0032 + t, y * 0.011); float n = 0.0, k = 0.5; for (int i = 0; i < 4; i++) { vec2 g = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); n += k * mix(mix(hash(g), hash(g + vec2(1.0, 0.0)), f.x), mix(hash(g + vec2(0.0, 1.0)), hash(g + 1.0), f.x), f.y); q = q * 2.03 + 7.1; k *= 0.5; }
    float cl = smoothstep(0.47, 0.72, n) * smoothstep(20.0, 120.0, y) * smoothstep(420.0, 300.0, y); s = mix(s, mix(vec3(1.0, 0.52, 0.56), vec3(0.62, 0.72, 0.92), E) * (1.0 - 0.6 * N), cl * 0.55); s += vec3(1.0, 0.72, 0.40) * 0.30 * smoothstep(0.43, 0.50, n) * (1.0 - smoothstep(0.50, 0.58, n)) * smoothstep(120.0, 300.0, y) * (1.0 - N);
    vec2 su = p - vec2(1010.0, 392.0); float sd = length(su); s = mix(s, vec3(1.0, 0.93, 0.74), aa(sd - 58.0) * (1.0 - 0.8 * N)); s += vec3(1.0, 0.60, 0.34) * (0.55 * exp(-sd / 120.0) + 0.20 * exp(-sd / 380.0)) * (1.0 - 0.7 * N);
    // a cidade ao longe, e o seu reflexo na água
    float m = y > hz ? 1.0 : 0.0, yy = m > 0.5 ? hz - (y - hz) * 0.72 : y, wob = m * 9.0 * sin(y * 0.55 + u_time * 1.6) * smoothstep(hz, 620.0, y), px = p.x + wob, id = floor(px / 34.0), hh = hash(vec2(id, 5.0)), env = exp(-pow((px - 1390.0) / 300.0, 2.0)) + 0.55 * exp(-pow((px - 760.0) / 170.0, 2.0)), h = (18.0 + 150.0 * hh * hh + 34.0 * hash(vec2(id, 2.0))) * env, tw = step(hz - h, yy) * step(0.06, fract(px / 34.0)) * step(4.0, h);
    vec3 sea = mix(low * 0.80, mix(vec3(0.16, 0.05, 0.26), vec3(0.00, 0.17, 0.26), E), smoothstep(hz, 640.0, y)); sea += vec3(1.0, 0.66, 0.46) * 0.75 * exp(-abs(p.x - 1010.0 + wob * 2.0) / (30.0 + (y - hz) * 0.5)) * (0.5 + 0.5 * sin(y * 0.9 + sin(p.x * 0.05 + u_time) * 2.0)) * (1.0 - 0.7 * N); sea += mid * 0.16 * smoothstep(0.80, 1.0, sin(y * y * 0.0021 + p.x * 0.012 + u_time * 0.8));
    c = mix(s, sea, m); vec2 wi = vec2(floor(fract(px / 34.0) * 5.0), floor(yy / 9.0)); float lt = step(0.62, hash(wi + id * 3.1)) * step(0.3, fract(yy / 9.0)); vec3 bc = mix(mix(vec3(0.34, 0.12, 0.36), vec3(0.08, 0.20, 0.34), E), low * 0.7, 0.25 * (1.0 - hh)) * (1.0 - 0.5 * N); bc += lt * mix(vec3(1.0, 0.80, 0.50), vec3(0.50, 1.0, 0.92), step(0.7, hash(vec2(id, 8.0)))) * (0.40 + 0.5 * N); c = mix(c, bc, tw * mix(1.0, 0.42, m));
    c += mix(vec3(1.0, 0.30, 0.62), vec3(0.20, 1.0, 0.92), hash(vec2(id, 4.0))) * step(0.72, hh) * ln(yy - hz + h, 1.0) * step(0.06, fract(px / 34.0)) * mix(0.9, 0.35, m) * step(8.0, h);
    // palmeiras, em silhueta
    for (int i = 0; i < 4; i++) { float f = float(i), X = i == 0 ? 690.0 : i == 1 ? 1120.0 : i == 2 ? 1862.0 : 30.0, Y = i == 0 ? 214.0 : i == 1 ? 268.0 : i == 2 ? 150.0 : 120.0, z = i == 1 ? 0.62 : i == 0 ? 0.82 : 1.25, sw = 5.0 * sin(u_time * 0.5 + f * 1.9); vec2 r = (p - vec2(X + sw, Y)) / z; float tk = step(0.0, r.y) * step(p.y, 606.0) * aa((abs(r.x + r.y * r.y * 0.00042 * (i == 1 ? -1.0 : 1.0) + sw * smoothstep(0.0, 400.0, r.y)) - 4.0 - r.y * 0.012) * z), fr = 0.0;
        if (dot(r, r) < 32000.0) for (int j = 0; j < 7; j++) { float an = -2.95 + float(j) * 0.47 + 0.04 * sin(u_time * 0.8 + f + float(j)), l = 128.0 - 16.0 * abs(float(j) - 3.0) * 0.5; vec2 d = vec2(cos(an), sin(an)); float u = dot(r, d), dr = u * u * 0.0052, v = dot(r - vec2(0.0, dr), vec2(-d.y, d.x)), u2 = dot(r - vec2(0.0, dr), d); float w = 11.0 * sqrt(max(0.0, sin(clamp(u2 / l, 0.0, 1.0) * 3.1))) * (0.55 + 0.45 * step(0.35, fract(u2 / 7.5 - abs(v) * 0.09))); fr = max(fr, aa((abs(v) - w) * z) * step(0.0, u2) * step(u2, l)); }
        c = mix(c, mix(vec3(0.085, 0.020, 0.115), vec3(0.010, 0.050, 0.095), E), max(tk, fr)); }
    // passeio, com a luz do mar
    c = mix(c, mix(vec3(0.060, 0.014, 0.085), vec3(0.008, 0.034, 0.066), E), smoothstep(598.0, 606.0, y)); c += mix(vec3(1.0, 0.34, 0.60), vec3(0.20, 0.95, 0.90), E) * (0.85 * ln(y - 603.0, 0.7) + 0.16 * gl(abs(y - 603.0), 10.0));
    // sombra atrás dos números
    c *= 1.0 - 0.52 * exp(-pow(length((p - vec2(1540.0, 330.0)) / vec2(330.0, 170.0)), 3.0));
    // o tubo de néon das rotações, ou da potência
    vec3 P = rg > 0.01 ? vec3(0.30, 1.0, 0.60) : mix(mix(vec3(1.0, 0.24, 0.62), vec3(0.16, 1.0, 0.92), E), RED, hot((p.x - 1210.0) / 620.0)); float kx = (p.x - 1210.0) / 620.0, sl = p.y - 500.0 + 0.0, on = 1.0 - smoothstep(a - 0.002, a + 0.002, kx), tb = box(p, vec4(1204.0, 490.0, 632.0, 22.0), 11.0); c = mix(c, vec3(0.05, 0.02, 0.07), aa(tb) * 0.82); c += 0.5 * ln(tb, 0.4);
    float ins = step(0.0, kx) * step(kx, 1.0), gp = aa(1.6 - abs(fract(kx * (E > 0.5 ? 10.0 : 14.0) + 0.5) - 0.5) * 620.0 / 14.0); c = mix(c, P * 0.75 + 0.55 * exp(-sl * 0.0 - pow((p.y - 501.0) / 3.5, 2.0)), ins * on * gp * aa(abs(p.y - 501.0) - 7.0)); c += P * 0.30 * ins * on * gl(abs(p.y - 501.0) - 7.0, 14.0);
    // o mapa e as duas barras por baixo dele
    float mp = box(p, u_map, 16.0); c *= 1.0 - 0.4 * exp(-max(mp, 0.0) / 14.0) * step(0.0, mp); c = mix(c, c * 0.25 + vec3(0.02, 0.01, 0.04), aa(mp)); c = mix(c, vec3(1.0), ln(mp + 1.0, 1.0) * 0.85); c = still(c, p, mp + 3.0);
    float b1 = box(p, vec4(112.0, 528.0, 229.0, 14.0), 4.0), b2 = box(p, vec4(353.0, 528.0, 229.0, 14.0), 4.0); c = mix(c, vec3(0.03, 0.02, 0.05), aa(min(b1, b2))); c = mix(c, vec3(0.24, 0.95, 0.82), aa(b1 + 2.5) * step(p.x, 112.0 + 229.0 * u_b.x)); c = mix(c, vec3(1.0, 0.62, 0.26), aa(b2 + 2.5) * step(p.x, 353.0 + 229.0 * u_b.y));
    c = mix(c, vec3(0.0), aa(box(p, vec4(1748.0, 186.0, 168.0, 104.0), 50.0)) * 0.5); done(p, min(c, 1.2), 0.0, 13.0);`),
        text(v, t) {
            t.put('vel', [1190, 190, 560, 280], [t.r('B', v.speed, 1560, 436, -4), t.l('km/h', 1578, 436), t.v('M', v.gear, 1578, 330), t.l(v.mode, 1578, 240, 0, 1)]); t.put('val', [1190, 520, 660, 66], [t.v('S', v.value, 1212, 566), t.l(v.valueName, 1330, 564), t.r('S', v.clock, 1700, 566), t.r('S', v.temp, 1828, 566)]);
            t.put('bar', [100, 544, 500, 48], [t.l('BATERIA', 114, 572), t.r('S', v.soc, 340, 580), t.l('COMB', 355, 572), t.r('S', v.fuel, 582, 580)]);
            t.info('a', [100, 606, 440, 106], [['ELÉTRICA', v.erange, 1, 116], ['AUTONOMIA', v.range, 1, 300]], 2); t.info('b', [830, 606, 480, 106], [['ÓLEO', v.oil, 0, 860], ['ÁGUA', v.coolant, 0, 1000], ['TURBO', v.boost, 0, 1140]], 2); t.info('c', [1440, 606, 420, 106], [['BINÁRIO', v.torque, 0, 1470], ['FORÇA G', v.g, 0, 1640]], 2);
        } },
    grelha: { name: 'Grelha de calibração', font: 'hud', map: [100, 150, 1088, 480], hud: 'none', sign: [960, 400], hidden: true,
        fs: fs(`
    vec2 g = abs(fract(p / 50.0 + 0.5) - 0.5) * 50.0, b = abs(fract(p / 200.0 + 0.5) - 0.5) * 200.0; c = vec3(0.0) + vec3(0.25) * max(ln(g.x, 0.1), ln(g.y, 0.1)) + vec3(0.2, 0.9, 1.0) * max(ln(b.x, 0.5), ln(b.y, 0.5)); c += vec3(1.0, 0.7, 0.1) * ln(box(p, u_map, 0.0), 1.0); done(p, c, 0.0, 0.0);`),
        text(v, t) { for (let y = 0; y < 4; y++) t.put('n' + y, [0, y * 200, 1920, y === 3 ? 120 : 200], [0, 200, 400, 600, 800, 1000, 1200, 1400, 1600, 1800].map((x) => t.v('N', x + '', x + 4, y * 200 + 24)).concat([t.v('N', y * 200 + '', 104, y * 200 + 54)])); } },
};
const { BOOT } = require('./boots');
Object.keys(PANELS).forEach((k) => { PANELS[k].fs = PANELS[k].fs.replace('/*BOOT*/', () => BOOT[k]); });
/** Uma cortina sobre um tema de outro motor: preta, abre-se com o arranque "k" e deixa de contar quando acaba. u_e.y = tempo 0..1. */
const curtain = (k) => HEAD.replace('/*BOOT*/', () => BOOT[k]) + `    vec3 g = boot(vec3(0.0), p), w = boot(vec3(1.0), p) - g; float a = 1.0 - clamp(max(w.r, max(w.g, w.b)), 0.0, 1.0); gl_FragColor = vec4(clamp(g, 0.0, 1.0), max(a, 0.0)) * step(u_e.y, 0.999) * (1.0 - aa(box(p, vec4(${GEAR.map((n) => n + '.0').join(', ')}), 8.0)));
}
`;
module.exports = { PANELS, NAMES: Object.keys(PANELS).filter((k) => !PANELS[k].hidden), BOOT, GEAR, MODE, pad2, curtain };
