// SPDX-FileCopyrightText: 2027 Nuno Dias
// SPDX-License-Identifier: MIT OR GPL-3.0-or-later
'use strict';
/**
 * Os doze painéis desenhados por nós e a grelha de calibração; os outros vêm do BCS CLUSTER e do Cluster Themes (motores.js). Ecrã todo (1920 x 720), fundo preto, luz só onde há informação. Cada um tem a sua disposição.
 *   map: a janela do mapa [x, y, largura, altura]; fs: o desenho num só shader; text(v, t): o que se escreve (posições do painel).
 * As luzes de aviso da BMW ficam sempre por cima. A letra P/R/N/D é a da BMW: tapá-la faz o carro desenhar uma caixa preta com
 * ela a meio do painel (viu-se no carro: a janela estava 60 px à esquerda da letra), por isso fica uma janela em GEAR.
 * Entradas: u_a = velocidade/260, potência -1..1, rotações/7000, elétrico 0..1; u_b = bateria, combustível, brilho, mapa;
 *   u_c = g lateral, g longitudinal, fase, modo; u_d = velocidade km/h, -, vermelho, -; u_h = últimos segundos (só Telemetria).
 */
/*
 * Os lugares do quadrante do G31 530e onde nada nosso se escreve, [x0, y0, x1, y1], medidos nas fotografias do dono (2 de janeiro de 2027) e iguais aos de
 * visible.js do Cluster Themes: a câmara do condutor, as luzes do cinto e do airbag, a faixa das mensagens, a letra da caixa, o travão de mão. HOOD: a pala, [x, y até onde tapa].
 * tools/test_zones.js verifica todas as skins.
 */
const ZONES = { camera: [725, 0, 1215, 145], lamps: [498, 645, 775, 720], messages: [740, 600, 1200, 720], gear: [1326, 630, 1516, 720], brake: [1830, 165, 1920, 285] };
const HOOD = [[0, 273], [100, 138], [200, 100], [300, 70], [400, 50], [500, 35], [600, 26], [700, 18], [800, 10], [1100, 10], [1300, 20], [1400, 30], [1500, 48], [1600, 80], [1700, 105], [1800, 150], [1900, 232], [1920, 262]];
const GEAR = [1326, 630, 190, 90];

const HEAD = `precision highp float;
varying vec2 v_uv;
uniform vec4 u_a;
uniform vec4 u_b;
uniform vec4 u_c;
uniform vec4 u_d;
uniform vec4 u_map;
uniform float u_ms;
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
// a abertura do mapa; u_ms: o degradê escolhido pelo condutor, em píxeis (menos de zero: o do painel)
float hole(vec2 p, float soft, float rad) { float s = u_ms < 0.0 ? soft : u_ms, r = max(rad, s); return u_b.w * (1.0 - smoothstep(-s - 0.75, 0.75, box(p, u_map, min(r, min(u_map.z, u_map.w) * 0.5)))); }
void done(vec2 p, vec3 c, float soft, float rad) {
    c += (hash(floor(p)) - 0.5) / 190.0;
    float m = hole(p, soft, rad), g = aa(box(p, vec4(${GEAR.map((n) => n + '.0').join(', ')}), 8.0));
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

const L = [96, 590, 500, 120], C = [600, 590, 730, 120], R = [1530, 590, 380, 120];

const PANELS = {
    /* 1. Um só instrumento ao centro, em relevo; mapa à esquerda, força g à direita. */
    apex: { g: true, name: 'Apex', font: 'apex', map: [150, 200, 470, 360], hud: 'arco', sign: [1240, 214],
        fs: fs(`
    vec2 o = vec2(960.0, 385.0), q = p - o; float d = length(q), f = atan(q.x, -q.y) / 4.7124 + 0.5, R = 212.0, on = step(0.0, f) * step(f, 1.0);
    c += u_ac * 0.075 * exp(-d / 330.0) + u_ac * 0.05 * exp(-abs(p.y - 385.0) / 40.0) * exp(-max(0.0, d - R) / 420.0);
    c = mix(c, vec3(0.010, 0.012, 0.016) + 0.030 * smoothstep(R, 0.0, length(q + vec2(0.0, 120.0))), aa(d - R - 30.0)); c += W * 0.30 * ln(d - R - 30.0, 0.4) * (0.35 + 0.65 * smoothstep(0.3, -1.0, q.y / R));
    float x = (d - R) / 15.0, bev = 0.55 + 0.45 * cos((x + 0.35) * 1.9), in_ = aa(abs(d - R) - 15.0) * on, lit = step(f, lv); vec3 col = mix(u_ac, RED, hot(f));
    c = mix(c, vec3(0.105, 0.118, 0.138) * bev, in_); c = mix(c, col * (0.22 + 0.78 * pow(clamp(f / max(lv, 0.02), 0.0, 1.0), 2.2)) * bev + 0.45 * vec3(1.0) * exp(-pow((f - lv) * 34.0, 2.0)), in_ * lit);
    c += col * 0.42 * lit * on * gl(abs(d - R) - 15.0, 13.0) * smoothstep(0.0, 1.0, f / max(lv, 0.02)); c = mix(c, vec3(1.0), ln((f - lv) * 4.7124 * d, 1.3) * step(abs(d - R), 20.0) * on);
    float n = mix(35.0, 40.0, step(0.5, u_a.w)), j = floor(f * n + 0.5), big = step(mod(j, mix(5.0, 10.0, step(0.5, u_a.w))), 0.5), t = ln((f - j / n) * 4.7124 * d, 0.35 + 0.5 * big) * step(R - 30.0 - 9.0 * big, d) * step(d, R - 22.0) * step(-0.005, f) * step(f, 1.005);
    c = mix(c, mix(W * 0.75, RED, hot(j / n + 0.001)), t);
    float fb = atan(q.x, q.y) / 1.40 + 0.5; c = mix(c, mix(vec3(0.05), RG, step(1.0 - fb, rg)), aa(abs(d - R) - 3.0) * step(0.0, fb) * step(fb, 1.0));
    float m = box(p, u_map, 22.0); c = glass(c, m, (p.y - u_map.y) / u_map.w); c = still(c, p, m);
    vec4 r = vec4(1300.0, 200.0, 470.0, 360.0); c = glass(c, box(p, r, 22.0), (p.y - r.y) / r.w); c = gee(c, p - vec2(1450.0, 380.0), 106.0);
    c = bar(c, p, vec3(1600.0, 330.0, 130.0), u_b.x, u_ac); c = bar(c, p, vec3(1600.0, 470.0, 130.0), u_b.y, W * 0.8);
    done(p, c, 0.0, 22.0);`),
        text(v, t) {
            t.scale(960, 385, 157, 4.7124);
            t.put('meio', [790, 250, 340, 330], [t.l(v.mode, 960, 292, 0.5, 1), t.c('B', v.speed, 960, 422, -7), t.l('km/h', 960, 458, 0.5), t.c('S', v.value, 960, 522), t.l(v.valueName, 960, 554, 0.5)]);
            t.put('dir', [1590, 230, 170, 300], [t.l('BATERIA', 1600, 262), t.v('S', v.soc, 1600, 308), t.l('COMBUSTÍVEL', 1600, 402), t.v('S', v.fuel, 1600, 448)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 150], ['ELÉTRICA', v.erange, 1, 320]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 2. Dois instrumentos finos e o mapa largo por trás. */
    gt: { name: 'GT', font: 'gt', map: [500, 160, 920, 320], hud: 'ponteiro', sign: [706, 196], warn: [1240, 170],
        fs: fs(`
    c = still(c, p, box(p, u_map, 0.0) + 40.0); float md = 1.0;
    for (int i = 0; i < 2; i++) {
        bool A = i == 0; vec2 o = A ? vec2(350.0, 385.0) : vec2(1590.0, 385.0), q = p - o; float d = length(q), R = 236.0, f = atan(q.x, -q.y) / 4.5 + 0.5, v = A ? min(u_a.x * 260.0 / 240.0, 1.0) : lv, on = step(0.0, f) * step(f, 1.0);
        c = mix(c, vec3(0.009, 0.011, 0.015), aa(d - R - 6.0)); c += u_ac * 0.05 * exp(-d / 120.0) * step(d, R);
        float sw = clamp(1.0 - (v - f) / 0.30, 0.0, 1.0) * step(f, v) * on; vec3 col = A ? u_ac : mix(u_ac, RED, hot(v));
        c += col * sw * sw * 0.55 * smoothstep(R - 95.0, R - 6.0, d) * step(d, R - 4.0); c = mix(c, mix(vec3(0.17, 0.19, 0.22), W, 0.10), ln(d - R, 0.8)); c = mix(c, col, ln(d - R, 1.8) * step(f, v) * on); c += col * 0.35 * step(f, v) * on * gl(abs(d - R) - 2.0, 9.0);
        float n = A ? 48.0 : 35.0, sub = A ? 4.0 : 5.0; if (!A && u_a.w > 0.5) { n = 40.0; sub = 10.0; } float j = floor(f * n + 0.5), big = step(mod(j, sub), 0.5), near = exp(-abs(j / n - v) * 7.0);
        c = mix(c, A ? W : mix(W, RED, hot(j / n + 0.001)), ln((f - j / n) * 4.5 * d, 0.2 + 0.8 * big) * step(R - 17.0 - 9.0 * big, d) * step(d, R - 9.0) * step(-0.005, f) * step(f, 1.005) * (0.30 + 0.70 * max(near, 0.55 * big)));
        float an = (v - 0.5) * 4.5; vec2 nd = vec2(sin(an), -cos(an)); float al = dot(q, nd), ac = abs(dot(q, vec2(-nd.y, nd.x))); c = mix(c, vec3(1.0), aa(ac - mix(1.0, 3.6, (al - 130.0) / 100.0)) * step(134.0, al) * step(al, R - 3.0)); c += col * 0.8 * exp(-ac / 6.0) * step(134.0, al) * step(al, R) * smoothstep(134.0, R, al);
        md = min(md, smoothstep(0.0, 1.0, (d - R - 6.0) / 2.0));
        float fb = atan(A ? q.x : -q.x, q.y) / 1.30 + 0.5, sv = A ? u_b.y : u_b.x; c = mix(c, mix(vec3(0.10), A ? W * 0.75 : u_ac, step(fb, sv)), aa(abs(d - R) - 2.0) * step(0.0, fb) * step(fb, 1.0));
    }
    c = mix(c, vec3(0.006, 0.007, 0.010), 0.0);
    c += (hash(floor(p)) - 0.5) / 190.0; float m = u_ms < 0.0 ? u_b.w * md * (1.0 - smoothstep(-90.0, 0.0, box(p, u_map, 60.0))) : hole(p, 0.0, 20.0) * md, g = aa(box(p, vec4(${GEAR.map((n) => n + '.0').join(', ')}), 8.0));
    gl_FragColor = last(p, c, 1.0 - max(m, g));`),
        text(v, t) {
            t.put('num', [110, 145, 480, 480], [0, 40, 80, 120, 160, 200, 240].map((n) => { const a = (n / 240 - 0.5) * 4.5; return t.dim(t.c('N', n, 350 + Math.sin(a) * 186, 385 - Math.cos(a) * 186 + 9)); }));
            t.scale(1590, 385, 186, 4.5);
            t.put('a', [200, 290, 300, 220], [t.c('B', v.speed, 350, 430), t.l('km/h', 350, 474, 0.5)]);
            t.put('b', [1440, 290, 300, 220], [t.c('M', v.value, 1590, 400), t.l(v.valueName, 1590, 436, 0.5), t.l(v.status, 1590, 330, 0.5, 1)]);
            t.put('sub', [250, 560, 1440, 60], [t.c('S', v.fuel, 350, 604), t.c('S', v.soc, 1590, 604)]); t.put('sub2', [250, 622, 1440, 40], [t.l('COMBUSTÍVEL', 350, 648, 0.5), t.l('BATERIA', 1590, 648, 0.5)]);
            t.info('pe', [560, 490, 820, 110], [['AUTONOMIA', v.range, 1, 590], ['ELÉTRICA', v.erange, 1, 770], ['EXTERIOR', v.temp, 0, 930], ['ÓLEO', v.oil, 0, 1085], ['HORAS', v.clock, 0, 1210]]);
            t.put('modo', [1530, 662, 240, 40], [t.l(v.mode, 1650, 690, 0.5, 1)]);
        } },
    /* 3. Telemetria: os últimos segundos de velocidade e potência em gráfico. */
    telemetria: { name: 'Telemetria', font: 'telemetria', map: [1240, 190, 470, 380], hud: 'barra', sign: [510, 246], history: true,
        fs: fs(`
    c += u_ac * 0.030 * exp(-length((p - vec2(860.0, 420.0)) / vec2(2.0, 1.0)) / 220.0);
    vec4 r = vec4(590.0, 190.0, 620.0, 380.0); float d = box(p, r, 10.0), in_ = aa(d); c = glass(c, d, (p.y - r.y) / r.w); vec2 g = (p - r.xy) / r.zw; float px = clamp(g.x, 0.0, 1.0) * 29.0, sv = 0.0, pw = 0.0, s1 = 0.0, s2 = 0.0;
    for (int i = 0; i < 15; i++) { float f = px + u_d.w - float(i) * 2.0; if (f >= 0.0 && f < 2.0) { vec4 h = u_h[i], n = u_h[i + 1]; if (f < 1.0) { sv = mix(h.x, h.z, f); pw = mix(h.y, h.w, f); s1 = h.z - h.x; s2 = h.w - h.y; } else { sv = mix(h.z, n.x, f - 1.0); pw = mix(h.w, n.y, f - 1.0); s1 = n.x - h.z; s2 = n.y - h.w; } } }
    vec2 gr = abs(fract(vec2(g.x * 6.0 + u_d.w * 0.2 + 0.0, g.y * 4.0)) - 0.5); c += vec3(0.28, 0.32, 0.38) * 0.22 * in_ * max(step(0.4935, gr.x), step(0.4935, gr.y));
    float ys = r.y + 200.0 - sv * 170.0, yp = r.y + r.w - 78.0 - pw * 84.0, zy = r.y + r.w - 78.0, ks = sqrt(1.0 + pow(s1 * 170.0 / 20.7, 2.0)), kp = sqrt(1.0 + pow(s2 * 84.0 / 20.7, 2.0)); vec3 pc = pw < 0.0 ? RG : u_ac;
    c += W * 0.10 * in_ * step(ys, p.y) * step(p.y, r.y + 204.0) * (1.0 - (p.y - ys) / 210.0); c = mix(c, W, in_ * ln((p.y - ys) / ks, 1.0)); c += W * 0.22 * in_ * gl(abs(p.y - ys) / ks, 6.0);
    float bt = step(min(yp, zy), p.y) * step(p.y, max(yp, zy)); c += pc * in_ * bt * 0.34 * abs(p.y - zy) / 84.0 + pc * in_ * bt * 0.06; c = mix(c, pc, in_ * ln((p.y - yp) / kp, 1.0)); c += pc * 0.35 * in_ * gl(abs(p.y - yp) / kp, 7.0); c += W * 0.18 * in_ * ln(p.y - zy, 0.2);
    // potência agora: coluna de segmentos entre a velocidade e o gráfico
    float ky = (570.0 - p.y) / 380.0, s = floor(ky * 38.0), cell = step(0.0, ky) * step(ky, 1.0) * step(abs(p.x - 564.0), 9.0) * step(0.30, fract(ky * 38.0)), kk = (s + 0.5) / 38.0, l = step(kk, max(lv, rg)); vec3 cc = rg > 0.01 ? RG : mix(u_ac, RED, hot(kk)); c = mix(c, mix(vec3(0.095, 0.106, 0.124), cc * (0.45 + 0.55 * kk / max(max(lv, rg), 0.02)), l), cell); c += cc * 0.18 * l * step(0.0, ky) * step(ky, 1.0) * gl(abs(p.x - 564.0) - 9.0, 9.0);
    float m = box(p, u_map, 10.0); c = glass(c, m, (p.y - u_map.y) / u_map.w); c = still(c, p, m);
    c = bar(c, p, vec3(120.0, 500.0, 190.0), u_b.x, u_ac); c = bar(c, p, vec3(330.0, 500.0, 190.0), u_b.y, W * 0.8);
    done(p, c, 0.0, 10.0);`).replace('uniform float u_time;', 'uniform float u_time;\nuniform vec4 u_h[16];'),
        text(v, t) {
            t.put('a', [100, 180, 440, 260], [t.l(v.mode, 120, 214, 0, 1), t.v('B', v.speed, 108, 364), t.l('km/h', 122, 404), t.l(v.status, 200, 404, 0, 1)]); t.put('b', [100, 430, 440, 120], [t.l('BATERIA', 120, 450), t.v('S', v.soc, 118, 488), t.l('COMBUSTÍVEL', 330, 450), t.v('S', v.fuel, 328, 488)]);
            t.put('g', [600, 196, 600, 50], [t.l('VELOCIDADE', 610, 222)]); t.put('g2', [600, 404, 600, 160], [t.l(v.valueName, 610, 424, 0, 1), t.r('S', v.value, 1194, 430)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 120], ['ELÉTRICA', v.erange, 1, 330]]);
            t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 4. Pista: a estrada em perspetiva é o conta-rotações. */
    pista: { name: 'Pista', font: 'pista', map: [130, 200, 430, 350], hud: 'escala', sign: [1210, 236],
        fs: fs(`
    float hz = 176.0, y = p.y - hz, k = clamp(y / 414.0, 0.0, 1.0), wd = 26.0 + y * 0.60, x = p.x - 960.0, s = sign(x), ax = abs(x), z = 34.0 / max(y, 1.0), kv = pow(clamp((414.0 - y) / 408.0, 0.0, 1.0), 1.0);
    c += u_ac * 0.20 * exp(-abs(y) / 26.0) * exp(-ax / 210.0) + u_ac * 0.06 * exp(-length(vec2(x * 0.45, y)) / 130.0);
    if (y > 0.0 && y < 414.0) { float e = ax - wd, road = step(e, 0.0); c += vec3(0.020, 0.023, 0.029) * road * smoothstep(0.0, 160.0, y); float dash = step(0.55, fract(z * 5.0 + u_c.z * 2.2)); c += W * 0.32 * dash * aa(ax - 1.0 - y * 0.010) * smoothstep(20.0, 260.0, y) * smoothstep(60.0, 90.0, abs(p.y - 545.0));
        c += u_ac * 0.09 * road * exp(e / (12.0 + y * 0.20));
        // calhas: acendem de perto para longe
        float seg = kv * 30.0, id = (floor(seg) + 0.5) / 30.0, gap = step(0.16, fract(seg)), on = step(id, max(lv, rg)); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(id)); float rw = 4.0 + y * 0.066, ed = ax - wd - rw * 1.25, in_ = aa(abs(ed) - rw) * step(4.0, y);
        float face = 0.62 + 0.38 * (ed / rw); c = mix(c, vec3(0.095, 0.106, 0.124) * face, in_ * gap); c = mix(c, col * face * (0.55 + 0.45 * id / max(max(lv, rg), 0.02)) + 0.25 * exp(-pow((id - lv) * 22.0, 2.0)), in_ * gap * on); c += col * on * 0.24 * gl(abs(ed) - rw, 5.0 + y * 0.05) * step(4.0, y); }
    float ov = exp(-pow(length((p - vec2(960.0, 356.0)) / vec2(250.0, 120.0)), 4.0)); c *= 1.0 - 0.80 * ov;
    float m = box(p, u_map, 26.0); c = glass(c, m, (p.y - u_map.y) / u_map.w); c = still(c, p, m); vec4 r = vec4(1360.0, 200.0, 430.0, 350.0); c = glass(c, box(p, r, 26.0), (p.y - r.y) / r.w);
    c = bar(c, p, vec3(1400.0, 340.0, 350.0), u_b.x, u_ac); c = bar(c, p, vec3(1400.0, 500.0, 350.0), u_b.y, W * 0.8);
    done(p, c, 0.0, 26.0);`),
        text(v, t) {
            t.put('vel', [700, 236, 520, 250], [t.c('B', v.speed, 960, 412, -4), t.l('km/h', 960, 450, 0.5)]); t.put('pot', [800, 470, 320, 120], [t.c('M', v.value, 960, 540), t.l(v.valueName, 960, 572, 0.5)]);
            t.put('b', [1390, 230, 380, 110], [t.l('BATERIA', 1400, 262), t.v('S', v.soc, 1400, 314), t.r('S', v.erange, 1718, 314), t.l('km', 1750, 314, 1)]); t.put('f', [1390, 390, 380, 100], [t.l('COMBUSTÍVEL', 1400, 422), t.v('S', v.fuel, 1400, 474), t.r('S', v.range, 1718, 474), t.l('km', 1750, 474, 1)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 150], ['EXTERIOR', v.temp, 0, 280], ['ÓLEO', v.oil, 0, 420]]); t.put('m', R, [t.l(v.mode, 1540, 640, 0, 1), t.l(v.status, 1540, 674)]);
        } },
    /* 5. Carbono: painel de corrida, luzes de passagem de caixa. */
    carbono: { name: 'Carbono', font: 'carbono', map: [120, 262, 420, 300], hud: 'led', sign: [620, 312],
        fs: fs(`
    vec2 w2 = p / 11.0, id = floor(w2), f2 = fract(w2); float tw = mod(id.x + id.y, 4.0) < 2.0 ? f2.x : f2.y; float cw = 0.35 + 0.65 * sin(tw * PI); float sh = exp(-length((p - vec2(960.0, 40.0)) / vec2(900.0, 330.0))); c = vec3(0.022, 0.024, 0.028) * cw * (0.55 + 1.9 * sh) * (mod(id.x + id.y, 4.0) < 2.0 ? 1.0 : 0.62);
    vec4 S = vec4(100.0, 160.0, 1640.0, 74.0); float d = box(p, S, 14.0); c *= 1.0 - 0.7 * gl(d, 16.0); c = mix(c, vec3(0.007, 0.008, 0.010), aa(d)); c += W * 0.28 * ln(d, 0.4) * smoothstep(240.0, 150.0, p.y);
    float n = 32.0, k = (p.x - 118.0) / 1604.0, i = floor(k * n), kc = (i + 0.5) / n, a = max(lv, rg), on = step(kc, a), in_ = step(0.0, k) * step(k, 1.0); vec2 q = vec2((fract(k * n) - 0.5) * 50.1, p.y - 197.0); q.x += q.y * 0.28;
    vec3 col = u_a.w > 0.5 ? mix(vec3(0.05, 0.45, 1.0), vec3(0.45, 0.95, 1.0), kc) : kc < 0.42 ? vec3(0.10, 0.92, 0.40) : kc < 0.70 ? vec3(1.0, 0.74, 0.06) : RED; col = rg > 0.01 ? RG : col; float fl = lv > u_d.z && u_a.w < 0.5 ? step(0.45, fract(u_time * 8.0)) : 1.0;
    float e = max(abs(q.x) - 20.0, abs(q.y) - 23.0), led = aa(e) * in_; c = mix(c, vec3(0.072, 0.080, 0.094), led); c = mix(c, col * fl * (0.72 + 0.5 * exp(-dot(q, q) / 260.0)) + 0.16 * exp(-dot(q, q) / 120.0), led * on); c += col * fl * on * in_ * 0.26 * gl(e, 11.0);
    vec4 m4 = vec4(690.0, 258.0, 560.0, 330.0); float md = box(p, m4, 16.0); c *= 1.0 - 0.6 * gl(md, 14.0); c = mix(c, vec3(0.007, 0.008, 0.011), aa(md)); c += W * 0.22 * ln(md, 0.4) * smoothstep(600.0, 260.0, p.y); c += u_ac * 0.9 * ln(p.y - 588.0, 1.6) * smoothstep(240.0, 0.0, abs(p.x - 970.0)); c += u_ac * 0.10 * aa(md) * exp(-(588.0 - p.y) / 40.0) * smoothstep(280.0, 0.0, abs(p.x - 970.0));
    for (int j = 0; j < 4; j++) { float fj = float(j); vec4 r = vec4(1290.0 + mod(fj, 2.0) * 226.0, 258.0 + floor(fj / 2.0) * 169.0, 214.0, 161.0); float e2 = box(p, r, 14.0); c *= 1.0 - 0.5 * gl(e2, 12.0); c = mix(c, vec3(0.007, 0.008, 0.011), aa(e2)); c += W * 0.20 * ln(e2, 0.4) * smoothstep(r.y + 170.0, r.y, p.y); }
    c = bar(c, p, vec3(1312.0, 398.0, 170.0), u_b.x, u_ac); c = bar(c, p, vec3(1538.0, 398.0, 170.0), u_b.y, vec3(1.0, 0.74, 0.10));
    float m = box(p, u_map, 16.0); c *= 1.0 - 0.6 * gl(m, 14.0); c = mix(c, vec3(0.007, 0.008, 0.011), aa(m)); c += W * 0.24 * ln(m, 0.4); c = still(c, p, m); float bs = min(box(p, vec4(90.0, 606.0, 400.0, 104.0), 16.0), box(p, vec4(1528.0, 606.0, 302.0, 104.0), 16.0)); c = mix(c, vec3(0.007, 0.008, 0.011), aa(bs)); c += W * 0.16 * ln(bs, 0.4) * smoothstep(720.0, 600.0, p.y);
    done(p, c, 0.0, 16.0);`),
        text(v, t) {
            t.put('vel', [690, 258, 560, 330], [t.c('B', v.speed, 962, 486, -4), t.l('km/h', 970, 530, 0.5), t.l(v.mode, 970, 292, 0.5, 1), t.l(v.status, 970, 566, 0.5)]);
            t.put('c1', [1290, 258, 214, 161], [t.l('BATERIA', 1312, 292), t.v('M', v.soc, 1308, 368)]); t.put('c2', [1516, 258, 214, 161], [t.l('COMBUSTÍVEL', 1538, 292), t.v('M', v.fuel, 1534, 368)]);
            t.put('c3', [1290, 427, 214, 161], [t.l(v.valueName, 1312, 462), t.v(v.value.length > 4 ? 'S' : 'M', v.value, 1308, 544)]); t.put('c4', [1516, 427, 214, 161], [t.l('ÓLEO', 1538, 462), t.v('M', v.oil, 1534, 544)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 130], ['ELÉTRICA', v.erange, 1, 310]], 14); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1550], ['HORAS', v.clock, 0, 1700]], 14);
        } },
    /* 6. Híbrido: os dois motores à volta do mapa; elétrico à esquerda, gasolina à direita. */
    hibrido: { name: 'Híbrido', font: 'hibrido', map: [796, 224, 328, 328], hud: 'orbita', sign: [560, 232],
        fs: fs(`
    vec2 q = p - vec2(960.0, 388.0); float d = length(q), R = 200.0, a = atan(abs(q.x), -q.y), f = 1.0 - (a - 0.20) / 2.74, L_ = step(q.x, 0.0), in_ = step(0.0, f) * step(f, 1.0); vec3 E = vec3(0.10, 0.80, 1.0), G = vec3(1.0, 0.36, 0.10);
    rg = max(0.0, -u_a.y); float v = L_ > 0.5 ? abs(u_a.y) : u_a.z * (1.0 - u_a.w); vec3 col = L_ > 0.5 ? (rg > 0.01 ? RG : E) : mix(G, RED, step(u_d.z, f)); float on = step(f, v) * step(0.004, v);
    c += (E * u_a.w * exp(-length((p - vec2(560.0, 395.0)) / vec2(1.6, 1.0)) / 190.0) + G * (1.0 - u_a.w) * exp(-length((p - vec2(1360.0, 395.0)) / vec2(1.6, 1.0)) / 190.0)) * 0.10;
    float x = (d - R) / 17.0, bev = 0.45 + 0.55 * sqrt(max(0.0, 1.0 - x * x * 0.92)), ring = aa(abs(d - R) - 17.0) * in_; c = mix(c, vec3(0.105, 0.118, 0.138) * bev, ring);
    float flow = 0.80 + 0.20 * sin(f * 60.0 - u_time * (rg > 0.01 ? -7.0 : 7.0)); c = mix(c, col * bev * flow * (0.35 + 0.65 * f / max(v, 0.02)) + 0.40 * exp(-pow((f - v) * 26.0, 2.0)), ring * on); c += col * on * in_ * 0.38 * gl(abs(d - R) - 17.0, 15.0);
    float j = floor(f * 20.0 + 0.5); c = mix(c, W * 0.55, ln((f - j / 20.0) * 2.74 * d, 0.3) * step(R + 25.0, d) * step(d, R + 33.0 + 6.0 * step(mod(j, 5.0), 0.5)) * step(-0.01, f) * step(f, 1.01));
    c = mix(c, vec3(0.008, 0.010, 0.013), aa(d - 173.0)); c += W * 0.22 * ln(d - 173.0, 0.4); c = still(c, p, d - 164.0);
    // linhas de energia para cada lado
    float side = abs(p.x - 960.0) - 236.0, e = abs(p.y - 388.0), act = L_ > 0.5 ? u_a.w : 1.0 - u_a.w; vec3 sc = L_ > 0.5 ? (rg > 0.01 ? RG : E) : G; float fade = step(0.0, side) * smoothstep(560.0, 380.0, side); c += sc * fade * (0.10 + 0.90 * act) * ln(e, 0.4) * 0.8; c += sc * fade * act * 0.8 * exp(-e / 5.0) * pow(0.5 + 0.5 * sin(side * 0.030 + u_time * (rg > 0.01 ? -5.0 : 5.0) * (L_ > 0.5 ? 1.0 : 1.0)), 8.0);
    c = bar(c, p, vec3(150.0, 530.0, 330.0), u_b.x, E); c = bar(c, p, vec3(1440.0, 530.0, 290.0), u_b.y, G);
    done(p, c, 0.0, 164.0);`),
        text(v, t) {
            t.put('vel', [130, 200, 480, 190], [t.v('B', v.speed, 140, 358), t.l('km/h', 470, 358)]); t.put('dir', [1360, 200, 380, 190], [t.r('M', v.value, 1730, 356), t.l(v.valueName, 1730, 290, 1), t.l(v.mode, 1730, 244, 1, 1)]);
            t.put('bat', [140, 420, 360, 100], [t.l('BATERIA', 150, 452), t.v('S', v.soc, 150, 504), t.r('S', v.erange, 448, 504), t.l('km', 480, 504, 1)]); t.put('comb', [1430, 420, 320, 100], [t.l('COMBUSTÍVEL', 1440, 452), t.v('S', v.fuel, 1440, 504), t.r('S', v.range, 1698, 504), t.l('km', 1730, 504, 1)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 150], ['EXTERIOR', v.temp, 0, 280], ['ÓLEO', v.oil, 0, 420]]); t.put('st', [1530, 640, 380, 60], [t.l(v.status, 1730, 676, 1, 1)]);
        } },
    /* 7. Stealth: o mínimo, em grande. */
    stealth: { name: 'Stealth', font: 'stealth', map: [900, 150, 860, 420], hud: 'linha', sign: [800, 232],
        fs: fs(`
    float k = (p.x - 110.0) / 1700.0, a = max(lv, rg), e = abs(p.y - 592.0), in_ = step(0.0, k) * step(k, 1.0), on = step(k, a); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(k));
    c = vec3(0.003, 0.004, 0.006); c = still(c, p, box(p, u_map, 0.0) + 50.0); c += col * 0.13 * (1.0 - smoothstep(a - 0.05, a + 0.05, k)) * in_ * exp(-max(0.0, 592.0 - p.y) / 60.0) * step(p.y, 592.0) * pow(min(k / max(a, 0.02), 1.0), 2.0) * smoothstep(0.0, 0.04, a);
    c += vec3(0.20, 0.22, 0.26) * in_ * ln(e, 0.1); c = mix(c, mix(col * 0.35, mix(col, vec3(1.0), 0.25), pow(k / max(a, 0.02), 1.6)), in_ * on * ln(e, 1.3)); c += col * in_ * on * 0.5 * gl(e - 1.3, 6.0) * k / max(a, 0.02); c += vec3(1.0) * gl(length(vec2((k - a) * 1700.0, e * 1.6)) - 3.0, 5.0) * step(0.004, a);
    float r = (1.0 - u_a.w); c = mix(c, RED * 0.8, r * ln(p.y - 598.0, 0.3) * step(u_d.z, k) * step(k, 1.0));
    done(p, c, 130.0, 150.0);`),
        text(v, t) {
            t.put('vel', [96, 200, 760, 326], [t.v('B', v.speed, 104, 452, -8), t.l('km/h', 122, 510)]); t.put('modo', [110, 530, 800, 50], [t.l(v.mode, 122, 566, 0, 1), t.l(v.status, 330, 566)]); t.put('val', [1500, 530, 320, 50], [t.r('S', v.value, 1690, 572), t.l(v.electric ? 'kW' : v.valueName, 1700, 566)]);
            t.info('esq', L, [['COMBUSTÍVEL', v.fuel, 0, 122], ['AUTONOMIA', v.range, 1, 310]]); t.info('bt', [620, 292, 260, 100], [['BATERIA', v.soc, 0, 660]]); t.info('el', [620, 392, 260, 100], [['ELÉTRICA', v.erange, 1, 660]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 8. Blade: lâminas que crescem com a potência. */
    blade: { name: 'Blade', font: 'blade', map: [640, 160, 500, 252], hud: 'laminas', sign: [570, 232],
        fs: fs(`
    float base = 580.0, h = base - p.y, sx = p.x - h * 0.42, k = (sx - 90.0) / 1480.0, n = 46.0, i = floor(k * n), kc = (i + 0.5) / n, H = 26.0 + 340.0 * pow(kc, 2.6), a = max(lv, rg), on = step(kc, a), in_ = step(0.0, k) * step(k, 1.0); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(kc));
    c += col * 0.10 * exp(-length((p - vec2(90.0 + 1480.0 * a, 560.0)) / vec2(1.8, 1.0)) / 170.0);
    float e = max(abs(fract(k * n) - 0.5) * 32.2 - 11.0, max(-h, h - H)), fc = 0.5 + 0.5 * h / H, lead = exp(-pow((kc - a) * 13.0, 2.0)); c = mix(c, vec3(0.105, 0.118, 0.138) * fc, aa(e) * in_); c = mix(c, col * mix(0.30, 1.0, pow(kc / max(a, 0.02), 1.5)) * fc + 0.35 * lead * fc, aa(e) * in_ * on); c += col * on * in_ * 0.17 * gl(e, 8.0) * (0.3 + lead);
    float top = 26.0 + 340.0 * pow(clamp(k, 0.0, 1.0), 2.6) + 12.0; c += mix(W * 0.30, RED, hot(k)) * in_ * ln((h - top) * 0.8, 0.5);
    float rf = -h; if (rf > 0.0 && rf < 18.0) { float k2 = (p.x - 90.0) / 1480.0, kc2 = (floor(k2 * n) + 0.5) / n; c += (rg > 0.01 ? RG : mix(u_ac, RED, hot(kc2))) * 0.16 * step(kc2, a) * step(0.0, k2) * step(k2, 1.0) * step(abs(fract(k2 * n) - 0.5), 0.34) * (1.0 - rf / 18.0); }
    float m = box(p, u_map, 8.0); c = glass(c, m, (p.y - u_map.y) / u_map.w); c = still(c, p, m); c += u_ac * 0.8 * ln(p.y - u_map.y, 1.2) * smoothstep(60.0, 0.0, p.x - u_map.x) * step(u_map.x, p.x);
    done(p, c, 0.0, 8.0);`),
        text(v, t) {
            t.put('vel', [110, 190, 460, 230], [t.l(v.mode, 126, 224, 0, 1), t.v('B', v.speed, 112, 372), t.l('km/h', 126, 412)]);
            t.put('val', [1180, 180, 330, 150], [t.v('M', v.value, 1190, 276), t.l(v.valueName, 1192, 312), t.l(v.status, 1192, 220 - 6, 0, 1)]);
            t.info('esq', L, [['COMBUSTÍVEL', v.fuel, 0, 96], ['AUTONOMIA', v.range, 1, 252], ['ÓLEO', v.oil, 0, 404]], 20); t.info('pe', [110, 418, 460, 100], [['BATERIA', v.soc, 0, 126], ['ELÉTRICA', v.erange, 1, 286]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['HORAS', v.clock, 0, 1700]], 20);
        } },
    /* 9. Turbina: palhetas a rodar com a velocidade. */
    turbina: { name: 'Turbina', font: 'turbina', map: [910, 176, 800, 394], hud: 'turbina', sign: [806, 222],
        fs: fs(`
    vec2 q = p - vec2(440.0, 374.0); float d = length(q), th = atan(q.x, -q.y), f = th / 4.9 + 0.5, a = max(lv, rg), R0 = 134.0, R1 = 214.0, rr = (d - R0) / (R1 - R0);
    c += u_ac * 0.09 * exp(-d / 260.0); float sw = th + rr * 0.34, n = 64.0, kf = sw / 4.9 + 0.5, id = (floor(kf * n) + 0.5) / n, in_ = step(0.0, id) * step(id, 1.0), on = step(id, a), ph = fract(kf * n) - 0.5; vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(id));
    float wv = 4.9 / n * d, e = max(abs(ph) * wv - wv * 0.33, abs(d - (R0 + R1) * 0.5) - (R1 - R0) * 0.5), sh = 0.30 + 0.70 * smoothstep(-0.4, 0.4, ph) , rim = smoothstep(0.0, 1.0, rr); c = mix(c, vec3(0.125, 0.140, 0.165) * sh * (0.4 + 0.6 * rim), aa(e) * in_); float lead = exp(-pow((id - a) * 16.0, 2.0));
    c = mix(c, col * sh * (0.35 + 0.65 * rim) * mix(0.40, 1.0, id / max(a, 0.02)) + 0.40 * lead * sh * rim, aa(e) * in_ * on); c += col * on * in_ * 0.22 * gl(abs(d - 174.0) - 40.0, 14.0) * (0.35 + 0.65 * lead);
    float spin = pow(0.5 + 0.5 * cos(th * 3.0 - u_c.z * 1.4), 10.0); c += W * 0.11 * spin * aa(e) * in_; c = mix(c, vec3(0.008, 0.010, 0.013), aa(d - 125.0)); c += W * 0.34 * ln(d - 125.0, 0.5) * (0.35 + 0.65 * smoothstep(0.4, -1.0, q.y / 125.0)); c += W * 0.20 * ln(d - 226.0, 0.3) + u_ac * 0.9 * ln(d - 226.0, 1.1) * step(f, min(u_a.x * 1.083, 1.0)) * step(0.0, f);
    float m = box(p, u_map, 30.0); c = glass(c, m, (p.y - u_map.y) / u_map.w); c = still(c, p, m); c += u_ac * 0.18 * exp(-abs(p.y - 446.0) / 3.0) * step(232.0, q.x) * step(p.x, 900.0) * smoothstep(900.0, 720.0, p.x);
    c = bar(c, p, vec3(742.0, 366.0, 130.0), u_b.x, u_ac); c = bar(c, p, vec3(742.0, 536.0, 130.0), u_b.y, W * 0.8);
    done(p, c, 0.0, 30.0);`),
        text(v, t) {
            t.put('vel', [290, 240, 300, 240], [t.l(v.mode === 'BATTERY CONTROL' ? 'HYBRID' : v.mode, 440, 306, 0.5, 1), t.c('B', v.speed, 440, 424, -4), t.l('km/h', 440, 458, 0.5)]);
            t.put('pot', [340, 500, 200, 100], [t.c('M', v.value, 440, 562), t.l(v.valueName, 440, 592, 0.5)]);
            t.put('bat', [734, 286, 170, 70], [t.l('BATERIA', 742, 308), t.v('S', v.soc, 740, 348)]); t.put('comb', [734, 456, 170, 70], [t.l('COMBUSTÍVEL', 742, 478), t.v('S', v.fuel, 740, 518)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 110], ['EXTERIOR', v.temp, 0, 244], ['ÓLEO', v.oil, 0, 390]]); t.info('pd', R, [['AUTONOMIA', v.range, 1, 1540], ['ELÉTRICA', v.erange, 1, 1710]]); t.put('st', [1424, 126, 300, 40], [t.l(v.status, 1700, 156, 1, 1)]);
        } },
    /* 10. Rota: o mapa ocupa quase tudo; os dados pousam por cima. */
    rota: { name: 'Rota', font: 'rota', map: [300, 60, 1320, 530], hud: 'escala', sign: [510, 236],
        fs: fs(`
    c = still(c, p, box(p, u_map, 0.0) + 40.0); vec2 b = p - vec2(960.0, 1292.0); float d = length(b), R = 800.0, f = atan(b.x, -b.y) / 0.95 + 0.5, a = max(lv, rg), in_ = step(0.0, f) * step(f, 1.0), on = step(f, a), e = abs(d - R); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(f));
    float shade = smoothstep(R + 50.0, R + 6.0, d) * smoothstep(0.62, 0.52, abs(f - 0.5)); c = mix(c, vec3(0.005, 0.006, 0.009), shade); c = mix(c, vec3(0.075, 0.084, 0.098), aa(e - 5.0) * in_); c = mix(c, col * (0.30 + 0.70 * f / max(a, 0.02)) + 0.4 * exp(-pow((f - a) * 40.0, 2.0)), aa(e - 5.0) * in_ * on); c += col * on * in_ * 0.36 * gl(e - 5.0, 12.0) * f / max(a, 0.02);
    float n = mix(35.0, 40.0, step(0.5, u_a.w)), j = floor(f * n + 0.5); c = mix(c, mix(W * 0.5, RED, hot(j / n + 0.001)), ln((f - j / n) * 0.95 * d, 0.3) * step(d, R - 12.0) * step(R - 20.0 - 6.0 * step(mod(j, 5.0), 0.5), d) * step(-0.002, f) * step(f, 1.002));
    c = bar(c, p, vec3(1500.0, 330.0, 240.0), u_b.x, u_ac); c = bar(c, p, vec3(1500.0, 450.0, 240.0), u_b.y, W * 0.8);
    c += (hash(floor(p)) - 0.5) / 190.0; float m = u_ms < 0.0 ? u_b.w * smoothstep(300.0, 640.0, p.x) * smoothstep(1620.0, 1330.0, p.x) * smoothstep(60.0, 150.0, p.y) * smoothstep(588.0, 540.0, p.y) * (1.0 - shade) : hole(p, 0.0, 20.0) * (1.0 - shade), g = aa(box(p, vec4(${GEAR.map((n) => n + '.0').join(', ')}), 8.0));
    gl_FragColor = last(p, c, 1.0 - max(m, g));`),
        text(v, t) {
            t.put('vel', [120, 190, 440, 270], [t.l(v.mode, 150, 222, 0, 1), t.v('B', v.speed, 138, 366), t.l('km/h', 152, 406), t.l(v.status, 152, 446)]);
            t.put('b', [1490, 250, 260, 70], [t.l('BATERIA', 1500, 304), t.r('S', v.soc, 1740, 308)]); t.put('f', [1490, 370, 260, 70], [t.l('COMBUSTÍVEL', 1500, 424), t.r('S', v.fuel, 1740, 428)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 150], ['ELÉTRICA', v.erange, 1, 310]]); t.put('val', [860, 512, 220, 86], [t.c('S', v.value, 960, 560), t.l(v.valueName, 960, 588, 0.5)]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* Fim de tarde numa cidade de praia inventada por nós: céu cor-de-rosa, palmeiras, néon no mar, e os valores como num jogo de mundo aberto. */
    costa: { name: 'Costa Sul', font: 'gt3', map: [112, 214, 470, 300], hud: 'linha', sign: [640, 262],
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
    float ins = step(0.0, kx) * step(kx, 1.0), gp = aa(1.6 - abs(fract(kx * (E > 0.5 ? 16.0 : 14.0) + 0.5) - 0.5) * 620.0 / 14.0); c = mix(c, P * 0.75 + 0.55 * exp(-sl * 0.0 - pow((p.y - 501.0) / 3.5, 2.0)), ins * on * gp * aa(abs(p.y - 501.0) - 7.0)); c += P * 0.30 * ins * on * gl(abs(p.y - 501.0) - 7.0, 14.0);
    // o mapa e as duas barras por baixo dele
    float mp = box(p, u_map, 16.0); c *= 1.0 - 0.4 * exp(-max(mp, 0.0) / 14.0) * step(0.0, mp); c = mix(c, c * 0.25 + vec3(0.02, 0.01, 0.04), aa(mp)); c = mix(c, vec3(1.0), ln(mp + 1.0, 1.0) * 0.85); c = still(c, p, mp + 3.0);
    float b1 = box(p, vec4(112.0, 528.0, 229.0, 14.0), 4.0), b2 = box(p, vec4(353.0, 528.0, 229.0, 14.0), 4.0); c = mix(c, vec3(0.03, 0.02, 0.05), aa(min(b1, b2))); c = mix(c, vec3(0.24, 0.95, 0.82), aa(b1 + 2.5) * step(p.x, 112.0 + 229.0 * u_b.x)); c = mix(c, vec3(1.0, 0.62, 0.26), aa(b2 + 2.5) * step(p.x, 353.0 + 229.0 * u_b.y));
    c = mix(c, vec3(0.0), aa(box(p, vec4(1748.0, 186.0, 168.0, 104.0), 50.0)) * 0.5); done(p, min(c, 1.2), 0.0, 13.0);`),
        text(v, t) {
            t.put('vel', [1190, 190, 560, 280], [t.r('B', v.speed, 1560, 436, -4), t.l('km/h', 1578, 436), t.v('M', v.gear, 1578, 330), t.l(v.mode, 1578, 240, 0, 1)]); t.put('val', [1190, 520, 660, 66], [t.v('S', v.value, 1212, 566), t.l(v.valueName, 1330, 564), t.r('S', v.clock, 1700, 566), t.r('S', v.temp, 1828, 566)]);
            t.put('bar', [100, 544, 500, 48], [t.l('BATERIA', 114, 572), t.r('S', v.soc, 340, 580), t.l('COMB', 355, 572), t.r('S', v.fuel, 582, 580)]);
            t.info('a', [100, 606, 440, 106], [['ELÉTRICA', v.erange, 1, 116], ['AUTONOMIA', v.range, 1, 300]], 2); t.info('b', [690, 492, 480, 104], [['ÓLEO', v.oil, 0, 730], ['ÁGUA', v.coolant, 0, 870], ['TURBO', v.boost, 0, 1010]]); t.info('c', [1530, 606, 360, 106], [['BINÁRIO', v.torque, 0, 1540], ['FORÇA G', v.g, 0, 1700]], 2);
        } },
    /* 11. Maré: a fita ondulada da potência e das rotações, a cidade em perspetiva com a rota, e a velocidade dentro de um manómetro de lâminas. */
    mare: { name: 'Maré', font: 'mare', map: [560, 140, 800, 330], hud: 'mare', sign: [1700, 226], warn: [1210, 590],
        fs: fs(`
    vec2 gq = (p - vec2(960.0, 380.0)) / vec2(1050.0, 360.0); c += u_ac * vec3(0.10, 0.17, 0.22) * exp(-dot(gq, gq) * 1.7);
    // a cidade (só sem o mapa do telemóvel): um raio por entre quarteirões, e a rota a azul
    vec2 mc = u_map.xy + u_map.zw * 0.5, mq = (p - mc) / (u_map.zw * 0.5); float vis = (1.0 - u_b.w) * smoothstep(1.0, 0.45, length(mq * vec2(0.98, 0.92)));
    if (vis > 0.003) {
        vec2 s = vec2(mq.x * u_map.z / u_map.w, mq.y) * 0.62; vec3 ro = vec3(0.0, 3.3, 0.0), rd = normalize(vec3(s.x, -s.y - 0.46, 1.0)); float run = mod(u_c.z * 0.55, 64.0), T = 1e3, top = 0.0, fc = 0.0; vec2 cell = floor(vec2(ro.x, run)), st = vec2(rd.x < 0.0 ? -1.0 : 1.0, 1.0), iv = 1.0 / max(abs(rd.xz), vec2(1e-4)), nx = (vec2(rd.x < 0.0 ? fract(ro.x) : 1.0 - fract(ro.x), 1.0 - fract(run))) * iv; float t0 = 0.0;
        for (int i = 0; i < 30; i++) { float wz = cell.y + 0.5 - run, cx = cell.x + 0.5, road = -0.030 * max(wz - 3.5, 0.0) * max(wz - 3.5, 0.0), far = abs(cx - road), h = (0.16 + 1.05 * pow(hash(mod(cell, 64.0)), 2.2)) * smoothstep(0.75, 1.7, far) * step(0.12, hash(mod(cell, 64.0) + 7.0));
            if (h > 0.03) { vec3 lo = vec3(cell.x + 0.17, 0.0, cell.y + 0.15 - run), hi = vec3(cell.x + 0.85, h, cell.y + 0.84 - run), ird = 1.0 / rd, ta = (lo - ro) * ird, tb = (hi - ro) * ird, tn = min(ta, tb), tf = max(ta, tb); float a = max(tn.x, max(tn.y, tn.z)), b = min(tf.x, min(tf.y, tf.z)); if (a < b && a > 0.0) { T = a; fc = a == tn.y ? 2.0 : a == tn.z ? 1.0 : 0.0; top = h; break; } }
            if (nx.x < nx.y) { nx.x += iv.x; cell.x += st.x; } else { nx.y += iv.y; cell.y += 1.0; } }
        float tg = -ro.y / rd.y; vec3 k = vec3(0.0); float fog = exp(-min(T, max(tg, 0.0)) / 11.0);
        if (T < tg) { float hy = (ro.y + rd.y * T) / max(top, 0.01); k = (fc > 1.5 ? vec3(0.34, 0.46, 0.62) : fc > 0.5 ? vec3(0.17, 0.24, 0.34) * (0.45 + 0.55 * hy) : vec3(0.10, 0.145, 0.215) * (0.40 + 0.60 * hy)) * (0.75 + 0.5 * u_ac); }
        else { vec2 g = ro.xz + rd.xz * tg; float road = -0.030 * max(g.y - 3.5, 0.0) * max(g.y - 3.5, 0.0), e = abs(g.x - road), w = 0.15 + 0.004 * g.y; vec2 gr = abs(fract(vec2(g.x, g.y + run)) - 0.5); k = vec3(0.020, 0.032, 0.050) + vec3(0.030, 0.045, 0.065) * step(0.40, max(gr.x, gr.y)); vec3 rt = mix(u_ac, vec3(0.72, 0.90, 1.0), 0.45); k = mix(k, rt, 1.0 - smoothstep(w, w + 0.03, e)); k += u_ac * 0.55 * exp(-max(e - w, 0.0) / 0.16); fog = max(fog, 0.55 * step(e, w)); }
        c = mix(c, k, vis * fog * smoothstep(-0.10, -0.24, rd.y));
        vec2 ar = p - vec2(mc.x, mc.y + u_map.w * 0.30); float ad = max(abs(ar.x) * 0.90 - ar.y * 0.42 - 9.0, ar.y + abs(ar.x) * -0.35 - 12.0); c = mix(c, vec3(1.0), aa(ad) * vis); c += u_ac * 0.35 * exp(-length(ar) / 22.0) * vis; }
    // o manómetro: lâminas que se acendem com a velocidade
    { vec2 q = p - vec2(330.0, 306.0); float d = length(q), th = atan(q.x, -q.y), f = th / 4.9 + 0.5, a = min(u_d.x / 260.0, 1.0), R0 = 116.0, R1 = 186.0, rr = (d - R0) / (R1 - R0), sw = th + rr * 0.34, n = 64.0, kf = sw / 4.9 + 0.5, id = (floor(kf * n) + 0.5) / n, in_ = step(0.0, id) * step(id, 1.0), on = step(id, a), ph = fract(kf * n) - 0.5, wv = 4.9 / n * d, e = max(abs(ph) * wv - wv * 0.33, abs(d - (R0 + R1) * 0.5) - (R1 - R0) * 0.5), sh = 0.30 + 0.70 * smoothstep(-0.4, 0.4, ph), rim = smoothstep(0.0, 1.0, rr), lead = exp(-pow((id - a) * 16.0, 2.0));
      c = mix(c, vec3(0.004, 0.006, 0.010), 0.72 * aa(d - 200.0)); c = mix(c, vec3(0.110, 0.130, 0.160) * sh * (0.4 + 0.6 * rim), aa(e) * in_); vec3 col = mix(u_ac, vec3(0.75, 0.92, 1.0), 0.25 * id); c = mix(c, col * sh * (0.35 + 0.65 * rim) * mix(0.40, 1.0, id / max(a, 0.02)) + 0.45 * lead * sh * rim, aa(e) * in_ * on); c += col * on * in_ * 0.22 * gl(abs(d - 151.0) - 35.0, 13.0) * (0.35 + 0.65 * lead);
      float spin = pow(0.5 + 0.5 * cos(th * 3.0 - u_c.z * 1.4), 10.0); c += W * 0.11 * spin * aa(e) * in_; c = mix(c, vec3(0.006, 0.009, 0.014), aa(d - 108.0)); c += W * 0.34 * ln(d - 108.0, 0.5) * (0.35 + 0.65 * smoothstep(0.4, -1.0, q.y / 108.0)); c += W * 0.16 * ln(d - 199.0, 0.3) * step(0.0, f) * step(f, 1.0) + u_ac * 0.9 * ln(d - 199.0, 1.1) * step(f, a) * step(0.0, f); }
    // a fita
    { float k = (p.x - 60.0) / 1800.0, y = p.y - 522.0, E = u_a.w, Z = 0.30, P = u_a.y, el = P >= 0.0 ? Z + P * (1.0 - Z) : Z + P * Z, hd = mix(u_a.z, el, E), fa = mix(0.0, min(Z, el), E), fb = mix(u_a.z, max(Z, el), E), ph = u_time * 0.8 + u_c.z, near = exp(-pow((k - hd) / 0.085, 2.0)), pw = mix(u_a.z, abs(P), E);
      float mid = 7.0 * sin(k * 9.2 + 0.6 - ph * 0.35) - 4.0 * sin(k * 19.0 - ph * 0.6), h = max(1.0, 11.0 + 4.0 * sin(k * 7.0 + 1.0 - ph * 0.5) + (12.0 + 14.0 * pw) * near), s = (y - mid) / h, a = k * 11.0 - ph * 0.45, u = s; for (int i = 0; i < 4; i++) u = clamp(u - (0.28 * sin(a + 2.4 * u) + 0.78 * u - s) / (0.672 * cos(a + 2.4 * u) + 0.78), -1.0, 1.0);
      float slope = 0.672 * cos(a + 2.4 * u) + 0.78, ins = aa((s - 0.78 - 0.28 * sin(a + 2.4)) * h) * aa((0.28 * sin(a - 2.4) - 0.78 - s) * h), body = ins * mix(0.75, 0.45 + 0.6 * pow(0.5 + 0.5 * cos(u * 50.0), 2.0), smoothstep(11.0, 24.0, h)) * clamp(0.62 / slope, 0.3, 2.4), ou = max(0.0, abs(s) - 0.95) * h, gw = 0.42 * exp(-ou / 7.0) + 0.16 * exp(-ou / 22.0), lit = step(fa, k) * step(k, fb) * step(0.004, fb - fa), q = clamp((k - fa) / max(0.001, fb - fa), 0.0, 1.0), rgk = step(P, -0.002) * E, red = (1.0 - E) * step(u_d.z, k);
      vec3 on = q < 0.55 ? mix(u_ac * vec3(0.55, 0.55, 1.0), u_ac, q / 0.55) : mix(u_ac, mix(u_ac, vec3(1.0), 0.72), (q - 0.55) / 0.45); on = mix(mix(on, RG, rgk), RED, red * 0.8); vec3 off = mix(mix(vec3(0.31, 0.43, 0.50), vec3(0.24, 0.47, 0.38), E * step(k, Z)), vec3(0.86, 0.20, 0.24), red);
      float gain = mix(0.30 + 0.22 * red + 0.25 * near, 0.80 + 0.45 * mix(q, 1.0 - q, rgk), lit); vec3 col = mix(mix(off, on, lit), vec3(1.0), clamp(lit * ins * clamp(0.62 / slope - 0.9, 0.0, 0.55), 0.0, 1.0)); float al = (body + gw * mix(0.35, 1.0, lit)) * gain * smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.97, 1.0, k)) * smoothstep(92.0, 70.0, abs(y));
      c = mix(c, col, clamp(al, 0.0, 1.0)); float hand = aa(abs((k - hd) * 1800.0) - 2.0) * aa(abs(y - mid) - h - 10.0); c = mix(c, vec3(1.0), hand); c += u_ac * 0.5 * exp(-abs((k - hd) * 1800.0) / 7.0) * aa(abs(y - mid) - h - 6.0);
      float n = mix(14.0, 20.0, step(0.5, E)), tj = E > 0.5 ? (k - Z) / (1.0 - Z) * 16.0 : k * n, td = abs(tj - floor(tj + 0.5)) / (E > 0.5 ? 16.0 / (1.0 - Z) : n) * 1800.0; c = mix(c, W * 0.55, ln(td, 0.3) * step(560.0, p.y) * step(p.y, 567.0) * step(0.0, k) * step(k, 1.0) * step(E > 0.5 ? Z - 0.001 : 0.0, k)); }
    done(p, c, 46.0, 60.0);`),
        text(v, t) {
            t.put('vel', [200, 210, 260, 200], [t.l(v.mode === 'BATTERY CONTROL' ? 'BATERIA' : v.mode, 330, 244, 0.5, 1), t.c('B', v.speed, 330, 348, -3), t.l('km/h', 330, 382, 0.5)]);
            t.ribbon(60, 1800, 590, 0.30);
            t.put('dir', [1400, 190, 260, 300], [t.c('B', v.gear, 1530, 302), t.c('M', v.value, 1530, 404), t.l(v.valueName, 1530, 438, 0.5), t.l(v.status, 1530, 466, 0.5, 1)]);
            t.info('esq', [96, 618, 400, 100], [['BATERIA', v.soc, 0, 130], ['ELÉTRICA', v.erange, 1, 320]]); t.info('ex', [1690, 290, 200, 90], [['EXTERIOR', v.temp, 0, 1730]]); t.info('ol', [1690, 386, 200, 90], [['ÓLEO', v.oil, 0, 1730]]); t.info('ho', [1204, 618, 118, 100], [['HORAS', v.clock, 0, 1214]]); t.info('pd', [1530, 618, 380, 100], [['COMBUSTÍVEL', v.fuel, 0, 1540], ['AUTONOMIA', v.range, 1, 1716]]);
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
module.exports = { ZONES, HOOD, PANELS, NAMES: Object.keys(PANELS).filter((k) => !PANELS[k].hidden), BOOT, GEAR, MODE, pad2, curtain };
