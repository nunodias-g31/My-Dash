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
const ZONES = { camera: [725, 0, 1215, 145], lamps: [498, 645, 775, 720], messages: [740, 600, 1200, 720], gear: [1366, 647, 1516, 720], brake: [1830, 165, 1920, 285] };
const HOOD = [[0, 273], [100, 138], [200, 100], [300, 70], [400, 50], [500, 35], [600, 26], [700, 18], [800, 10], [1100, 10], [1300, 20], [1400, 30], [1500, 48], [1600, 80], [1700, 105], [1800, 150], [1900, 232], [1920, 262]];
/*
 * A letra da caixa: a janela do BCS CLUSTER (bcs_msport.js WINDOW), corte seco e nada nosso lá dentro (um píxel que seja, e a BMW põe a sua caixa preta ao centro).
 * Até à 0.13.0 era [1326, 630, 190, 90], e viam-se nela a barra branca da BMW e o fim de "BATTERY CONTROL": o quadrado à volta do P. A nossa arte escurece
 * nos 46 píxeis à volta (gearDim), e a janela deixa de se ver.
 */
const GEAR = [1372, 653, 138, 67];

const HEAD = `precision highp float;
varying vec2 v_uv;
uniform vec4 u_m[3];
uniform vec4 u_b;
uniform vec4 u_map;
uniform float u_ms;
uniform vec3 u_ac;
uniform vec4 u_e;
uniform vec4 u_x;
uniform vec4 u_y;
uniform float u_time;
#define u_a u_m[0]
#define u_c u_m[1]
#define u_d u_m[2]
const float PI = 3.14159265;
const vec3 W_ = vec3(0.90, 0.94, 1.0);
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
float sat(float v) { return clamp(v, 0.0, 1.0); }
float sq(float v) { return v * v; }
float ar(float f, float s, float d, float R) { float e = max(max(-f, f - 1.0), 0.0) * s * d; return e > 0.0 ? length(vec2(d - R, e)) * sign(d - R + 0.001) : d - R; }
// o ar: duas cortinas de luz e fibras finas, a ondular devagar pelo relógio do quadrante (suaves mesmo com a app parada)
vec3 air(vec2 p, vec3 k, float y, float s) {
    float t = u_time * 0.13, a = p.y - y - s * (64.0 * sin(p.x * 0.0029 + t) + 26.0 * sin(p.x * 0.0071 - t * 1.6)), b = p.y - y - 30.0 + s * 58.0 * sin(p.x * 0.0036 - t * 0.8 + 1.0), f = pow(0.5 + 0.5 * cos(a * 0.15 + 5.0 * sin(p.x * 0.0023 + t)), 12.0);
    return vec3(0.006, 0.010, 0.018) * (0.5 + exp(-p.y / 380.0)) + k * (exp(-a * a / 10000.0) * (0.050 + 0.110 * f) + 0.060 * exp(-b * b / 34000.0));
}
// rastos de luz a sair do ponto de fuga, tanto mais depressa quanto mais se anda
vec3 rush(vec2 p, vec2 o, vec3 k) {
    vec2 q = p - o; float r = length(q), a = atan(q.y, q.x) * 19.0986, i = floor(a), h = hash(vec2(i, 3.0)), s = fract(log(max(r, 1.0)) * 0.9 - u_c.z * (0.07 + 0.08 * h) - h * 7.0);
    return k * smoothstep(0.45, 0.98, s) * smoothstep(1.0, 0.98, s) * step(0.66, h) * 0.62 * exp(-sq(abs(fract(a) - 0.5) * r * 0.0524 / (0.6 + r * 0.0014))) * smoothstep(260.0, 900.0, r) * smoothstep(20.0, 110.0, u_d.x) * (1.0 - 0.85 * smoothstep(540.0, 620.0, p.y));
}
// o chão: uma linha de luz curva e o seu reflexo
vec3 floor_(vec2 p, float y, vec3 k) { float e = p.y - y - 14.0 * cos((p.x - 960.0) * 0.0021), w = exp(-sq((p.x - 960.0) / 640.0)); return k * w * (0.55 * exp(-abs(e) / 1.3) + step(0.0, e) * 0.13 * exp(-e / 30.0) + 0.05 * exp(-abs(e) / 22.0)); }
// tubo de luz com volume; d: distância ao eixo, w: meia largura, l: aceso, q: 0..1 até à ponta
vec3 tube(vec3 c, float d, float w, vec3 k, float l, float q) {
    float x = d / w, b = sqrt(max(0.0, 1.0 - x * x)), i = aa(abs(d) - w), o = max(abs(d) - w, 0.0);
    c = mix(c, vec3(0.020, 0.025, 0.035) + vec3(0.085, 0.100, 0.125) * exp(-sq((x + 0.52) * 3.4)), i);
    c = mix(c, k * (0.22 + 0.86 * b * (0.35 + 0.65 * q)) * (0.86 + 0.14 * sin(q * 46.0 - u_time * 6.0)) + 0.80 * q * exp(-sq((x + 0.26) * 4.4)), i * l);
    return c + k * l * (1.0 - 0.7 * i) * (0.46 * exp(-o / (w * 0.7 + 3.0)) + 0.16 * exp(-o / (w * 2.6 + 16.0)) * (1.0 - smoothstep(0.80, 1.0, q))) * (0.35 + 0.65 * q) * (1.0 - 0.6 * smoothstep(0.95, 1.0, q));      // (o halo apaga-se antes da ponta, onde está a luz dela: sem corte a direito)
}
vec3 head(float l, vec3 k) { return k * 0.75 * exp(-l / 15.0) + vec3(0.95) * exp(-l * l / 46.0); }
// a janela do mapa, sem moldura: desfaz-se no cenário
float ovl(vec2 p) { vec2 q = abs(p - u_map.xy - u_map.zw * 0.5) / (u_map.zw * 0.5); return pow(pow(q.x, 3.4) + pow(q.y, 3.4), 0.2941); }
float melt(vec2 p) { return 1.0 - smoothstep(0.66, 1.0, ovl(p)); }
vec3 rim(vec2 p, vec3 k) { float e = ovl(p) - 1.015, x = abs(p.x - u_map.x - u_map.z * 0.5) / (u_map.z * 0.5); return k * smoothstep(0.70, 1.0, x) * (0.50 * exp(-sq(e * u_map.z * 0.40)) + 0.10 * exp(-abs(e) * 24.0)); }
// sem mapa: curvas de nível muito ténues
vec3 still(vec3 c, vec2 p, float m) { vec2 q = p * 0.0065; float h = sin(q.x + sin(q.y * 1.3)) + sin(q.y * 1.7 - q.x * 0.6 + 1.0 + u_time * 0.05) + 0.5 * sin(q.x * 2.3 + q.y), f = abs(fract(h * 3.0) - 0.5); return c + u_ac * 0.16 * smoothstep(0.455, 0.49, f) * m * (1.0 - u_b.w); }
// barra fina e redonda, com uma luz que a percorre
vec3 bar(vec3 c, vec2 p, vec3 r, float v, vec3 k) {
    float f = (p.x - r.x) / r.z, d = length(vec2(max(max(-f, f - 1.0), 0.0) * r.z, p.y - r.y)), l = 1.0 - smoothstep(v - 1.0 / r.z, v + 1.0 / r.z, f), i = aa(d - 2.6); vec3 q = k * (0.40 + 0.60 * sat(f / max(v, 0.01)));
    c = mix(c, vec3(0.060, 0.070, 0.090), i); c = mix(c, q + 0.5 * exp(-sq((fract(f * 0.5 - u_time * 0.16) - 0.5) * 16.0)), i * l); c += q * l * 0.34 * gl(d - 2.6, 6.0);
    return c + (k * 0.6 + 0.3) * exp(-length(p - vec2(r.x + v * r.z, r.y)) / 4.5) * step(0.01, v);
}
/*GEE*/
// o arranque deste painel (boots.js), e a saída: brilho, e a faixa de baixo da BMW livre se pedida
vec3 boot(vec3 c, vec2 p) { float b = u_e.y; if (b >= 1.0) return c; float e = smoothstep(0.0, 0.76, b); /*BOOT*/ }
float gearFar(vec2 p);
vec4 last(vec2 p, vec3 c, float a) { c = boot(c, p) * smoothstep(0.0, 46.0, gearFar(p)); return vec4(max(c, 0.0) * u_b.z, a * (1.0 - u_e.x * step(648.0, p.y))); }
// a abertura do mapa; u_ms: o degradê escolhido pelo condutor, em píxeis (menos de zero: o do painel)
float hole(vec2 p, float soft, float rad) { float s = u_ms < 0.0 ? soft : u_ms, r = max(rad, s); return u_b.w * (1.0 - smoothstep(-s - 0.75, 0.75, box(p, u_map, min(r, min(u_map.z, u_map.w) * 0.5)))); }
float gearFar(vec2 p) { return length(max(vec2(max(${GEAR[0]}.0 - p.x, p.x - ${GEAR[0] + GEAR[2]}.0), ${GEAR[1]}.0 - p.y), 0.0)); }
float gear(vec2 p) { return 1.0 - step(0.5, gearFar(p)); }
void done(vec2 p, vec3 c, float soft, float rad) {
    c += (hash(floor(p)) - 0.5) / 190.0;
    float m = u_ms < 0.0 && soft < 0.0 ? u_b.w * melt(p) : hole(p, soft, rad), g = gear(p);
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
vec3 gee(vec3 c, vec2 q, float R) { float d = length(q), t = atan(q.y, q.x); c *= 1.0 - 0.55 * exp(-sq(d / R) * sq(d / R)); c += u_ac * 0.06 * exp(-d / (R * 0.6)) + vec3(0.30, 0.36, 0.44) * (ln(d - R, 0.3) * (0.25 + 0.75 * pow(0.5 + 0.5 * cos(t * 2.0 + u_time * 0.5), 3.0)) + 0.40 * ln(d - R * 0.5, 0.1) + 0.22 * (ln(q.x, 0.1) + ln(q.y, 0.1)) * smoothstep(R, R * 0.3, d));
    c += W_ * 0.5 * ln(abs(d - R - 9.0), 0.4) * step(0.82, fract(t * 9.5493)) ;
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
    vec2 o = vec2(960.0, 385.0), q = p - o; float d = length(q), th = atan(q.x, -q.y), f = th / 4.7124 + 0.5, R = 212.0, on = step(0.0, f) * step(f, 1.0), a = max(lv, 0.0), e = ar(f, 4.7124, d, R); vec3 k = mix(u_ac, RED, hot(f));
    c = air(p, u_ac, 330.0, 1.0) + rush(p, vec2(960.0, 330.0), mix(u_ac, W, 0.35) * 0.5) + floor_(p, 622.0, u_ac); c = still(c, p, melt(p)) + rim(p, u_ac);
    // as asas: a luz do anel sai para os dois lados
    float wy = p.y - 385.0, wx = abs(q.x) - 246.0, wg = step(0.0, wx) * exp(-wx / 260.0); c += u_ac * wg * (0.05 + 0.16 * a) * (exp(-abs(abs(wy) - 120.0 * exp(-wx / 130.0) - 4.0) / 2.2) + 0.5 * exp(-abs(abs(wy) - 190.0 * exp(-wx / 190.0) - 10.0) / 1.6));
    c *= mix(1.0, 0.16, aa((d - R - 24.0) / 9.0)); c += u_ac * 0.11 * smoothstep(R, 60.0, length(q - vec2(0.0, 130.0))) * step(d, R) * (0.4 + 0.8 * a);
    c = tube(c, e, 15.0, k, (1.0 - smoothstep(lv, lv + 0.014, f)) * step(0.004, lv), sat(f / max(lv, 0.02))); vec2 tp = vec2(sin((lv - 0.5) * 4.7124), -cos((lv - 0.5) * 4.7124)) * R; c += head(length(q - tp) * 0.72, k) * step(0.004, lv);
    float n = mix(35.0, 40.0, step(0.5, u_a.w)), j = floor(f * n + 0.5), big = step(mod(j, mix(5.0, 10.0, step(0.5, u_a.w))), 0.5), near = exp(-sq((j / n - lv) * 9.0)), t = ln((f - j / n) * 4.7124 * d, 0.2 + 0.5 * big) * smoothstep(R - 33.0 - 9.0 * big - 7.0 * near, R - 30.0 - 9.0 * big - 7.0 * near, d) * step(d, R - 22.0) * step(-0.005, f) * step(f, 1.005);
    c = mix(c, mix(W * (0.45 + 0.55 * max(big, near)), RED, hot(j / n + 0.001)), t);
    // anéis finos a rodar por fora, e a recuperação em baixo
    c += W * 0.20 * ln(d - 258.0, 0.1) * smoothstep(0.35, 0.65, abs(fract(th * 0.9549 + u_time * 0.02) - 0.5) * 2.0) + u_ac * 0.75 * ln(d - 258.0, 0.6) * pow(fract(th / 6.28319 - u_time * 0.07), 9.0) + u_ac * 0.5 * ln(d - 266.0, 0.2) * pow(fract(-th / 6.28319 - u_time * 0.045), 7.0);
    float fb = atan(q.x, q.y) / 1.40 + 0.5; c = tube(c, ar(fb, 1.40, d, R), 3.6, RG, (1.0 - smoothstep(rg, rg + 0.014, 1.0 - fb)) * step(0.004, rg), 0.78);
    c = gee(c, p - vec2(1450.0, 380.0), 106.0); c = bar(c, p, vec3(1600.0, 330.0, 130.0), u_b.x, u_ac); c = bar(c, p, vec3(1600.0, 470.0, 130.0), u_b.y, W * 0.8);
    done(p, c, -1.0, 40.0);`),
        text(v, t) {
            t.scale(960, 385, 157, 4.7124);
            t.put('meio', [790, 250, 340, 330], [t.l(v.mode, 960, 292, 0.5, 1), t.c('B', v.speed, 960, 422, -7), t.l('km/h', 960, 458, 0.5), t.c('S', v.value, 960, 522), t.l(v.valueName, 960, 554, 0.5)]);
            t.put('dir', [1590, 230, 170, 300], [t.l('BATERIA', 1600, 262), t.v('S', v.soc, 1600, 308), t.l('COMBUSTÍVEL', 1600, 402), t.v('S', v.fuel, 1600, 448)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 150], ['ELÉTRICA', v.erange, 1, 320]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 2. Dois instrumentos finos e o mapa largo por trás. */
    gt: { name: 'GT', font: 'gt', map: [500, 160, 920, 320], hud: 'ponteiro', sign: [706, 196], warn: [1240, 170],
        fs: fs(`
    c = air(p, u_ac, 250.0, 1.2) + rush(p, vec2(960.0, 300.0), W * 0.35) + floor_(p, 612.0, u_ac); c = still(c, p, melt(p)); float md = 1.0;
    for (int i = 0; i < 2; i++) {
        bool A = i == 0; vec2 o = A ? vec2(350.0, 385.0) : vec2(1590.0, 385.0), q = p - o; float d = length(q), R = 236.0, th = atan(q.x, -q.y), f = th / 4.5 + 0.5, v = A ? min(u_a.x * 260.0 / 240.0, 1.0) : lv, on = step(0.0, f) * step(f, 1.0), e = ar(f, 4.5, d, R - 2.0);
        vec3 k = A ? u_ac : mix(u_ac, RED, hot(f)), kv = A ? u_ac : mix(u_ac, RED, hot(v)); float ds = smoothstep(R + 30.0, R - 4.0, d);
        c = mix(c, vec3(0.005, 0.007, 0.011) + kv * 0.05 * smoothstep(R, 0.0, length(q - vec2(0.0, 150.0))), ds);
        // o rasto do ponteiro: um leque de luz em camadas
        float g = sat(1.0 - (v - f) / 0.42) * step(f, v) * on; c += kv * g * g * (0.60 * smoothstep(R - 110.0, R - 8.0, d) + 0.10 * pow(0.5 + 0.5 * cos(d * 0.55 - u_time * 3.0), 8.0)) * step(d, R - 4.0);
        c = tube(c, e, 4.6, k, (1.0 - smoothstep(v, v + 0.014, f)) * step(0.004, v), sat(f / max(v, 0.02)));
        float n = A ? 48.0 : 35.0, sub = A ? 4.0 : 5.0; if (!A && u_a.w > 0.5) { n = 40.0; sub = 10.0; } float j = floor(f * n + 0.5), big = step(mod(j, sub), 0.5), near = exp(-sq((j / n - v) * 8.0));
        c = mix(c, A ? W : mix(W, RED, hot(j / n + 0.001)), ln((f - j / n) * 4.5 * d, 0.2 + 0.7 * big) * step(R - 20.0 - 9.0 * big - 8.0 * near, d) * step(d, R - 13.0) * step(-0.005, f) * step(f, 1.005) * (0.30 + 0.70 * max(near, 0.6 * big)));
        float an = (v - 0.5) * 4.5; vec2 nd = vec2(sin(an), -cos(an)); float al = dot(q, nd), ac = abs(dot(q, vec2(-nd.y, nd.x))), nl = smoothstep(120.0, R - 10.0, al) * step(al, R - 2.0); c += kv * 0.9 * exp(-ac / (3.0 + 7.0 * nl)) * nl; c = mix(c, vec3(1.0), aa(ac - 0.4 - 2.4 * nl) * nl); c += head(length(q - nd * (R - 3.0)), kv);
        c += W * 0.16 * ln(d - R - 15.0, 0.1) * smoothstep(0.3, 0.7, abs(fract(th * 1.2732 - u_time * (A ? 0.02 : -0.02)) - 0.5) * 2.0) + u_ac * 0.5 * ln(d - R - 15.0, 0.4) * pow(fract((A ? th : -th) / 6.28319 - u_time * 0.06), 9.0) * step(float(i) * -1.0 + 0.5, 1.0);
        md = min(md, smoothstep(R + 4.0, R + 74.0, d));
        float fb = atan(A ? q.x : -q.x, q.y) / 1.30 + 0.5, sv = A ? u_b.y : u_b.x; c = tube(c, ar(fb, 1.30, d, R - 2.0), 3.0, A ? W * 0.75 : u_ac, (1.0 - smoothstep(sv, sv + 0.014, fb)) * step(0.004, sv), sat(fb / max(sv, 0.02)));
    }
    c += (hash(floor(p)) - 0.5) / 190.0; float m = u_ms < 0.0 ? u_b.w * md * melt(p) : hole(p, 0.0, 20.0) * md, g = gear(p);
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
    c = air(p, u_ac, 300.0, 0.9) + floor_(p, 612.0, u_ac) + rush(p, vec2(900.0, 380.0), W * 0.25); c = still(c, p, melt(p)) + rim(p, u_ac);
    // o gráfico, sem caixa: uma grelha em pontos que se desfaz para os lados, duas ondas de luz e um varrimento
    vec4 r = vec4(604.0, 190.0, 606.0, 380.0); vec2 g = (p - r.xy) / r.zw; float in_ = smoothstep(0.0, 0.10, g.x) * smoothstep(1.02, 0.97, g.x) * step(0.0, g.y) * step(g.y, 1.0), sf = smoothstep(0.0, 0.16, g.y) * smoothstep(1.0, 0.84, g.y), px = clamp(g.x, 0.0, 1.0) * 29.0, sv = 0.0, pw = 0.0, s1 = 0.0, s2 = 0.0;
    for (int i = 0; i < 15; i++) { float f = px + u_d.w - float(i) * 2.0; if (f >= 0.0 && f < 2.0) { vec4 h = u_h[i], n = u_h[i + 1]; if (f < 1.0) { sv = mix(h.x, h.z, f); pw = mix(h.y, h.w, f); s1 = h.z - h.x; s2 = h.w - h.y; } else { sv = mix(h.z, n.x, f - 1.0); pw = mix(h.w, n.y, f - 1.0); s1 = n.x - h.z; s2 = n.y - h.w; } } }
    c *= 1.0 - 0.5 * in_ * sf; vec2 gd = abs(fract(vec2(p.x + u_d.w * 20.9, p.y) / 20.9) - 0.5) * 20.9; c += vec3(0.30, 0.38, 0.48) * in_ * sf * (0.50 * aa(length(gd - vec2(10.45)) - 0.7));
    c += u_ac * 0.10 * in_ * sf * exp(-sq((fract(g.x - u_time * 0.16) - 0.5) * 9.0));
    float ys = r.y + 200.0 - sv * 170.0, zy = r.y + r.w - 78.0, yp = zy - pw * 84.0, ks = sqrt(1.0 + sq(s1 * 8.21)), kp = sqrt(1.0 + sq(s2 * 4.06)); vec3 pc = pw < 0.0 ? RG : u_ac, sc = mix(W, u_ac, 0.15);
    c += sc * in_ * step(ys, p.y) * 0.20 * exp(-(p.y - ys) / 60.0) * (0.55 + 0.45 * pow(0.5 + 0.5 * cos((p.y - ys) * 0.30), 4.0)); c += sc * in_ * (0.95 * aa(abs(p.y - ys) / ks - 1.5) + 0.34 * gl(abs(p.y - ys) / ks - 1.5, 7.0) + 0.10 * gl(abs(p.y - ys) / ks, 26.0));
    float bt = step(min(yp, zy), p.y) * step(p.y, max(yp, zy)); c += pc * in_ * bt * (0.10 + 0.40 * sq(abs(p.y - zy) / 84.0)) * (0.6 + 0.4 * pow(0.5 + 0.5 * cos((p.y - yp) * 0.36), 4.0)); c += pc * in_ * (0.95 * aa(abs(p.y - yp) / kp - 1.4) + 0.36 * gl(abs(p.y - yp) / kp - 1.4, 7.0) + 0.10 * gl(abs(p.y - yp) / kp, 24.0)); c += W * 0.14 * in_ * ln(p.y - zy, 0.1);
    c += head(length(p - vec2(1204.0, r.y + 200.0 - u_h[15].x * 170.0)), sc) + head(length(p - vec2(1204.0, zy - u_h[15].y * 84.0)), pc);
    // a potência agora: um tubo de luz ao alto
    float ky = (566.0 - p.y) / 372.0, tv = max(lv, rg), e = length(vec2(p.x - 562.0, max(max(-ky, ky - 1.0), 0.0) * 372.0)) * sign(p.x - 561.99); vec3 cc = rg > 0.01 ? RG : mix(u_ac, RED, hot(ky)); c = tube(c, e, 8.5, cc, (1.0 - smoothstep(tv, tv + 0.014, ky)) * step(0.004, tv), sat(ky / max(tv, 0.02))); c += head(length(p - vec2(562.0, 566.0 - 372.0 * tv)), cc) * step(0.004, tv);
    c = bar(c, p, vec3(120.0, 500.0, 190.0), u_b.x, u_ac); c = bar(c, p, vec3(330.0, 500.0, 190.0), u_b.y, W * 0.8);
    done(p, c, -1.0, 40.0);`).replace('uniform float u_time;', 'uniform float u_time;\nuniform vec4 u_h[16];'),
        text(v, t) {
            t.put('a', [100, 180, 440, 260], [t.l(v.mode, 120, 214, 0, 1), t.v('B', v.speed, 108, 364), t.l('km/h', 122, 404), t.l(v.status, 200, 404, 0, 1)]); t.put('b', [100, 430, 440, 120], [t.l('BATERIA', 120, 450), t.v('S', v.soc, 118, 488), t.l('COMBUSTÍVEL', 330, 450), t.v('S', v.fuel, 328, 488)]);
            t.put('g', [600, 196, 600, 50], [t.l('VELOCIDADE', 610, 222)]); t.put('g2', [600, 404, 600, 160], [t.l(v.valueName, 610, 424, 0, 1), t.r('S', v.value, 1194, 430)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 120], ['ELÉTRICA', v.erange, 1, 330]]);
            t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 4. Pista: a estrada em perspetiva é o conta-rotações. */
    pista: { name: 'Pista', font: 'pista', map: [130, 200, 430, 350], hud: 'escala', sign: [1210, 236],
        fs: fs(`
    float hz = 176.0, y = p.y - hz, wd = 26.0 + y * 0.60, x = p.x - 960.0, ax = abs(x), z = 34.0 / max(y, 1.0), kv = sat((414.0 - y) / 408.0), tv = max(lv, rg);
    c = air(p, u_ac, 190.0, 0.7) + rush(p, vec2(960.0, hz), mix(u_ac, W, 0.5) * 0.75) + u_ac * (0.30 * exp(-abs(y) / 20.0) * exp(-ax / 190.0) + 0.10 * exp(-length(vec2(x * 0.45, y)) / 130.0)); c = still(c, p, melt(p)) + rim(p, u_ac);
    if (y > 0.0) { float e = ax - wd, fd = smoothstep(540.0, 400.0, y), road = aa(e / (1.0 + y * 0.01)) * fd; c = mix(c, vec3(0.012, 0.015, 0.022), road * 0.85 * smoothstep(0.0, 120.0, y));
        // asfalto molhado: as calhas e o horizonte refletem-se nele
        vec3 rc = rg > 0.01 ? RG : mix(u_ac, RED, hot(tv)); c += rc * road * (0.20 * exp(e / (14.0 + y * 0.28)) * smoothstep(tv + 0.16, tv - 0.10, kv) + 0.05 * (0.5 + 0.5 * sin(z * 60.0 + u_c.z * 14.0)) * smoothstep(20.0, 200.0, y));
        float ds = smoothstep(0.50, 0.60, fract(z * 5.0 + u_c.z * 2.2)) * smoothstep(1.0, 0.92, fract(z * 5.0 + u_c.z * 2.2)); c += W * 0.55 * ds * exp(-sq(x / (1.2 + y * 0.011))) * smoothstep(20.0, 200.0, y) * fd * (1.0 - 0.9 * exp(-sq((p.y - 545.0) / 40.0)));
        // duas calhas de luz, com impulsos a correr para nós
        float w = 2.2 + y * 0.040, ed = (ax - wd - w * 2.0) * 0.86, l = (1.0 - smoothstep(tv, tv + 0.014, kv)) * step(0.004, tv), q = sat(kv / max(tv, 0.02)); vec3 k = rg > 0.01 ? RG : mix(u_ac, RED, hot(kv)); float pu = pow(0.5 + 0.5 * cos(z * 42.0 + u_c.z * 9.0), 6.0);
        c = tube(c, y < 414.0 ? ed : length(vec2(ed, y - 414.0)) * sign(ed + 0.001), w, k, l, 0.35 + 0.65 * q); c += (k * 0.6 + 0.35) * l * pu * 0.55 * aa(abs(ed) - w * 0.7); c += W * 0.10 * ln(ax - wd - w * 5.0, 0.2) * step(y, 414.0); }
    float ty = hz + 414.0 - 408.0 * tv - 0.0, tw = 26.0 + (ty - hz) * 0.60 + (2.2 + (ty - hz) * 0.04) * 2.0; c += head(length(vec2(ax - tw, p.y - ty)), u_ac) * step(0.004, tv);
    c *= 1.0 - 0.78 * exp(-sq(sq(length((p - vec2(960.0, 356.0)) / vec2(262.0, 116.0))))); c += floor_(p, 604.0, u_ac) * 0.8;
    c = bar(c, p, vec3(1400.0, 340.0, 350.0), u_b.x, u_ac); c = bar(c, p, vec3(1400.0, 500.0, 350.0), u_b.y, W * 0.8);
    done(p, c, -1.0, 40.0);`),
        text(v, t) {
            t.put('vel', [700, 236, 520, 250], [t.c('B', v.speed, 960, 412, -4), t.l('km/h', 960, 450, 0.5)]); t.put('pot', [800, 470, 320, 120], [t.c('M', v.value, 960, 540), t.l(v.valueName, 960, 572, 0.5)]);
            t.put('b', [1390, 230, 380, 110], [t.l('BATERIA', 1400, 262), t.v('S', v.soc, 1400, 314), t.r('S', v.erange, 1718, 314), t.l('km', 1750, 314, 1)]); t.put('f', [1390, 390, 380, 100], [t.l('COMBUSTÍVEL', 1400, 422), t.v('S', v.fuel, 1400, 474), t.r('S', v.range, 1718, 474), t.l('km', 1750, 474, 1)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 150], ['EXTERIOR', v.temp, 0, 280], ['ÓLEO', v.oil, 0, 420]]); t.put('m', R, [t.l(v.mode, 1540, 640, 0, 1), t.l(v.status, 1540, 674)]);
        } },
    /* 5. Carbono: painel de corrida, luzes de passagem de caixa. */
    carbono: { name: 'Carbono', font: 'carbono', map: [120, 262, 420, 300], hud: 'led', sign: [620, 312],
        fs: fs(`
    // fibra de carbono polida, com uma luz que passa
    vec2 w2 = p / 9.0, id = floor(w2), f2 = fract(w2); float up = step(mod(id.x + id.y, 4.0), 1.5), tw = mix(f2.y, f2.x, up), sw = exp(-sq((p.x + p.y * 0.6 - mod(u_time * 210.0, 3600.0) + 500.0) / 190.0)), sh = exp(-length((p - vec2(960.0, 90.0)) / vec2(950.0, 300.0)));
    c = vec3(0.030, 0.034, 0.042) * sin(tw * PI) * (0.20 + 1.15 * sh + 0.9 * sw * (0.3 + sh)) * mix(0.55, 1.0, up) + u_ac * 0.035 * sh; c += floor_(p, 606.0, u_ac);
    // luzes de passagem: gotas de vidro sobre uma curva suave
    float a = max(lv, rg), n = 32.0, k = (p.x - 118.0) / 1604.0, i = clamp(floor(k * n), 0.0, n - 1.0), kc = (i + 0.5) / n, on = step(kc, a); vec2 q = vec2(p.x - 118.0 - kc * 1604.0, p.y - 197.0); q.x += q.y * 0.24; float e = length(vec2(q.x, max(abs(q.y) - 9.0, 0.0))) - 14.5, b = sat(-e / 14.5);
    vec3 col = u_a.w > 0.5 ? mix(vec3(0.05, 0.45, 1.0), vec3(0.45, 0.95, 1.0), kc) : mix(mix(vec3(0.05, 0.95, 0.45), vec3(1.0, 0.74, 0.06), smoothstep(0.34, 0.50, kc)), RED, smoothstep(0.64, 0.76, kc)); col = rg > 0.01 ? RG : col; float fl = lv > u_d.z && u_a.w < 0.5 ? step(0.45, fract(u_time * 8.0)) : 1.0, ld = exp(-sq((kc - a) * 9.0));
    c *= 1.0 - 0.55 * exp(-sq((p.y - 197.0) / 52.0)); c = mix(c, vec3(0.018, 0.021, 0.028) + 0.11 * exp(-sq(length(q + vec2(4.0, 10.0)) / 7.0)), aa(e)); c += W * 0.10 * ln(e, 0.2);
    c = mix(c, col * (0.30 + 1.0 * b) + 0.75 * exp(-sq(length(q + vec2(3.0, 7.0)) / 7.5)) + 0.25 * ld, aa(e) * on * fl); c += col * on * fl * (0.34 + 0.4 * ld) * gl(e, 9.0) + col * on * fl * 0.10 * gl(e, 40.0);
    // o centro: um foco de luz por baixo da velocidade, e arcos finos em vez de caixas
    vec2 m = p - vec2(966.0, 430.0); c *= 1.0 - 0.78 * exp(-sq(sq(length(m / vec2(330.0, 190.0))))); float ae = length(m * vec2(0.62, 1.0)) - 190.0, sd = smoothstep(150.0, 290.0, abs(m.x)); c += u_ac * sd * (0.75 * exp(-abs(ae) / 1.3) + 0.10 * exp(-abs(ae) / 16.0)) * smoothstep(170.0, 60.0, abs(m.y)); c += u_ac * 0.16 * exp(-length((p - vec2(966.0, 596.0)) / vec2(3.4, 1.0)) / 40.0);
    c *= 1.0 - 0.62 * exp(-sq(sq(length((p - vec2(1510.0, 425.0)) / vec2(240.0, 175.0))))); c += W * 0.20 * ln(p.y - 424.0, 0.1) * exp(-sq((p.x - 1510.0) / 130.0)) + W * 0.20 * ln(p.x - 1510.0, 0.1) * exp(-sq((p.y - 424.0) / 90.0)) + u_ac * 0.5 * exp(-length(p - vec2(1510.0, 424.0)) / 5.0);
    c = bar(c, p, vec3(1312.0, 398.0, 170.0), u_b.x, u_ac); c = bar(c, p, vec3(1538.0, 398.0, 170.0), u_b.y, vec3(1.0, 0.74, 0.10));
    c *= mix(1.0, 0.45, exp(-sq((ovl(p) - 0.9) * 4.0))); c = still(c, p, melt(p)) + rim(p, u_ac); done(p, c, -1.0, 40.0);`),
        text(v, t) {
            t.put('vel', [690, 258, 560, 330], [t.c('B', v.speed, 962, 486, -4), t.l('km/h', 970, 530, 0.5), t.l(v.mode, 970, 292, 0.5, 1), t.l(v.status, 970, 566, 0.5)]);
            t.put('c1', [1290, 258, 214, 161], [t.l('BATERIA', 1312, 292), t.v('M', v.soc, 1308, 368)]); t.put('c2', [1516, 258, 214, 161], [t.l('COMBUSTÍVEL', 1538, 292), t.v('M', v.fuel, 1534, 368)]);
            t.put('c3', [1290, 427, 214, 161], [t.l(v.valueName, 1312, 462), t.v(v.value.length > 4 ? 'S' : 'M', v.value, 1308, 544)]); t.put('c4', [1516, 427, 214, 161], [t.l('ÓLEO', 1538, 462), t.v('M', v.oil, 1534, 544)]);
            t.info('esq', L, [['AUTONOMIA', v.range, 1, 130], ['ELÉTRICA', v.erange, 1, 310]], 14); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1550], ['HORAS', v.clock, 0, 1700]], 14);
        } },
    /* 6. Híbrido: os dois motores à volta do mapa; elétrico à esquerda, gasolina à direita. */
    hibrido: { name: 'Híbrido', font: 'hibrido', map: [796, 224, 328, 328], hud: 'orbita', sign: [560, 232],
        fs: fs(`
    vec2 q = p - vec2(960.0, 388.0); float d = length(q), R = 200.0, a = atan(abs(q.x), -q.y), f = 1.0 - (a - 0.20) / 2.74, L_ = step(q.x, 0.0), in_ = step(0.0, f) * step(f, 1.0), t = u_time; vec3 E = vec3(0.10, 0.80, 1.0), G = vec3(1.0, 0.36, 0.10);
    rg = max(0.0, -u_a.y); float v = L_ > 0.5 ? abs(u_a.y) : u_a.z * (1.0 - u_a.w), act = L_ > 0.5 ? max(u_a.w, 0.12) : 1.0 - u_a.w; vec3 col = L_ > 0.5 ? (rg > 0.01 ? RG : E) : mix(G, RED, step(u_d.z, f)), sc = L_ > 0.5 ? (rg > 0.01 ? RG : E) : G;
    c = air(p, sc * (0.25 + 0.75 * act) * smoothstep(0.0, 260.0, abs(q.x)), 388.0, 0.6) + floor_(p, 612.0, mix(E * (0.25 + 0.75 * u_a.w), G * (1.0 - 0.8 * u_a.w), smoothstep(-260.0, 260.0, q.x)));
    // a energia entre os motores e o anel: cinco fios que ondulam e se juntam
    float s = abs(q.x) - 222.0, dir = rg > 0.01 && L_ > 0.5 ? -1.0 : 1.0, fd = step(0.0, s) * smoothstep(600.0, 300.0, s), am = 46.0 * smoothstep(0.0, 200.0, s) * smoothstep(620.0, 200.0, s); if (fd > 0.0) for (int i = 0; i < 5; i++) { float n = float(i), yy = am * sin(s * (0.008 + 0.0016 * n) + t * dir * (0.9 + 0.22 * n) + n * 1.3) * (0.35 + 0.16 * n), h = abs(q.y - yy), pu = pow(0.5 + 0.5 * sin(s * 0.022 + t * dir * 4.0 + n * 1.9), 6.0); c += sc * fd * (0.06 + 0.94 * act) * (exp(-h / 1.1) * (0.18 + 0.62 * pu) + 0.050 * exp(-h / 11.0) * (0.4 + pu)); }
    // o anel de plasma
    float e = ar(f, 2.74, d, R), on = (1.0 - smoothstep(v, v + 0.014, f)) * step(0.004, v) * smoothstep(0.0, 46.0, abs(q.x)), qv = sat(f / max(v, 0.02)); c *= mix(1.0, 0.25, smoothstep(R + 42.0, R + 10.0, d)); c = tube(c, e, 17.0, col, on, qv); float pl = pow(0.5 + 0.5 * sin(f * 34.0 - t * 5.0 * dir + 2.0 * sin((d - R) * 0.16 + t * 2.0)), 5.0); c += (col * 0.7 + 0.25) * pl * 0.42 * on * aa(abs(d - R) - 13.0) * sqrt(max(0.0, 1.0 - sq((d - R) / 17.0)));
    float ta = 0.20 + 2.74 * (1.0 - v); vec2 tp = vec2(sin(ta) * (L_ > 0.5 ? -1.0 : 1.0), -cos(ta)) * R; c += head(length(q - tp) * 0.7, sc) * step(0.01, v);
    float j = floor(f * 20.0 + 0.5); c = mix(c, W * (0.35 + 0.5 * exp(-sq((j / 20.0 - v) * 7.0))), ln((f - j / 20.0) * 2.74 * d, 0.2) * step(R + 27.0, d) * step(d, R + 34.0 + 6.0 * step(mod(j, 5.0), 0.5)) * step(-0.01, f) * step(f, 1.01));
    c += W * 0.18 * ln(d - 250.0, 0.1) * smoothstep(0.4, 0.6, abs(fract(atan(q.x, q.y) * 0.9549 + t * 0.03) - 0.5) * 2.0) + sc * 0.6 * ln(d - 250.0, 0.5) * pow(fract(atan(q.x, q.y) / 6.28319 - t * 0.08), 9.0);
    c = mix(c, vec3(0.005, 0.007, 0.010), smoothstep(178.0, 166.0, d)); c += sc * 0.22 * exp(-abs(d - 174.0) / 3.0); c = still(c, p, smoothstep(170.0, 120.0, d));
    c = bar(c, p, vec3(150.0, 530.0, 330.0), u_b.x, E); c = bar(c, p, vec3(1440.0, 530.0, 290.0), u_b.y, G);
    done(p, c, 26.0, 164.0);`),
        text(v, t) {
            t.put('vel', [130, 200, 480, 190], [t.v('B', v.speed, 140, 358), t.l('km/h', 470, 358)]); t.put('dir', [1360, 200, 380, 190], [t.r('M', v.value, 1730, 356), t.l(v.valueName, 1730, 290, 1), t.l(v.mode, 1730, 244, 1, 1)]);
            t.put('bat', [140, 420, 360, 100], [t.l('BATERIA', 150, 452), t.v('S', v.soc, 150, 504), t.r('S', v.erange, 448, 504), t.l('km', 480, 504, 1)]); t.put('comb', [1430, 420, 320, 100], [t.l('COMBUSTÍVEL', 1440, 452), t.v('S', v.fuel, 1440, 504), t.r('S', v.range, 1698, 504), t.l('km', 1730, 504, 1)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 150], ['EXTERIOR', v.temp, 0, 280], ['ÓLEO', v.oil, 0, 420]]); t.put('st', [1530, 640, 380, 60], [t.l(v.status, 1730, 676, 1, 1)]);
        } },
    /* 7. Stealth: o mínimo, em grande. */
    stealth: { name: 'Stealth', font: 'stealth', map: [900, 150, 860, 420], hud: 'linha', sign: [800, 232],
        fs: fs(`
    float k = (p.x - 110.0) / 1700.0, a = max(lv, rg), e = p.y - 592.0, hx = 110.0 + 1700.0 * a, near = exp(-sq((p.x - hx) / 190.0)); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(k)), hc = rg > 0.01 ? RG : mix(u_ac, RED, hot(a));
    c = vec3(0.002, 0.003, 0.005); c = still(c, p, melt(p));
    // a aurora: véus de luz que sobem da linha, só por cima do que está aceso
    float t = u_time * 0.25, up = max(-e, 0.0), lit = 1.0 - smoothstep(a - 0.02, a + 0.03, k), v1 = 0.5 + 0.5 * sin(p.x * 0.011 + 2.2 * sin(p.x * 0.0041 - t) + t * 1.3), v2 = 0.5 + 0.5 * sin(p.x * 0.029 - 1.6 * sin(p.x * 0.007 + t) - t * 2.0);
    c += col * lit * step(e, 0.0) * smoothstep(-0.02, 0.10, k) * step(0.004, a) * (0.20 * v1 * exp(-up / (34.0 + 70.0 * v1)) + 0.13 * sq(v2) * exp(-up / (20.0 + 46.0 * v2))) * (0.30 + 0.70 * sat(k / max(a, 0.02)));
    c += hc * (0.24 * exp(-length(vec2(p.x - hx, e * 1.5)) / 70.0) + 0.05 * exp(-length(vec2((p.x - hx) * 0.5, e)) / 150.0)) * step(0.004, a) * (e > 0.0 ? 0.5 : 1.0);
    // a linha
    float d = length(vec2(max(max(-k, k - 1.0), 0.0) * 1700.0, e)); c += vec3(0.16, 0.19, 0.24) * ln(d, 0.1); c = mix(c, mix(col * 0.40, mix(col, vec3(1.0), 0.35), pow(sat(k / max(a, 0.02)), 2.0)), lit * ln(d, 1.5) * step(0.004, a)); c += col * lit * 0.5 * gl(d - 1.3, 7.0) * sat(k / max(a, 0.02)) * step(0.004, a);
    c += (W * 0.8 + col) * 0.5 * lit * ln(d, 0.8) * pow(fract(k * 1.4 - u_time * 0.28), 14.0); c += head(length(vec2(p.x - hx, e * 1.3)) * 0.8, hc) * step(0.004, a);
    c = mix(c, RED * 0.8, (1.0 - u_a.w) * ln(p.y - 599.0, 0.3) * smoothstep(u_d.z, u_d.z + 0.01, k) * step(k, 1.0)); done(p, c, 130.0, 150.0);`),
        text(v, t) {
            t.put('vel', [96, 200, 760, 326], [t.v('B', v.speed, 104, 452, -8), t.l('km/h', 122, 510)]); t.put('modo', [110, 530, 800, 50], [t.l(v.mode, 122, 566, 0, 1), t.l(v.status, 330, 566)]); t.put('val', [1500, 530, 320, 50], [t.r('S', v.value, 1690, 572), t.l(v.electric ? 'kW' : v.valueName, 1700, 566)]);
            t.info('esq', L, [['COMBUSTÍVEL', v.fuel, 0, 122], ['AUTONOMIA', v.range, 1, 310]]); t.info('bt', [620, 292, 260, 100], [['BATERIA', v.soc, 0, 660]]); t.info('el', [620, 392, 260, 100], [['ELÉTRICA', v.erange, 1, 660]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['ÓLEO', v.oil, 0, 1680], ['HORAS', v.clock, 0, 1784]]);
        } },
    /* 8. Blade: lâminas que crescem com a potência. */
    blade: { name: 'Blade', font: 'blade', map: [640, 160, 500, 252], hud: 'laminas', sign: [570, 232],
        fs: fs(`
    float base = 580.0, h = base - p.y, sx = p.x - h * 0.42, k = (sx - 90.0) / 1480.0, n = 46.0, i = clamp(floor(k * n), 0.0, n - 1.0), kc = (i + 0.5) / n, H = 26.0 + 340.0 * pow(kc, 2.6), a = max(lv, rg), on = step(kc, a), hx = 90.0 + 1480.0 * a; vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(kc)), hc = rg > 0.01 ? RG : mix(u_ac, RED, hot(a));
    c = air(p, u_ac, 250.0, 1.0) + rush(p, vec2(300.0, 560.0), mix(u_ac, W, 0.4) * 0.6); c = still(c, p, melt(p)) + rim(p, u_ac);
    // lâminas de luz, com a ponta redonda e o fio aceso
    float x = sx - 90.0 - (kc * 1480.0), w = 7.5 + 2.5 * kc, e = length(vec2(x, max(max(-h + 4.0, h - H + w), 0.0))) - w, fc = sat(h / H), ld = exp(-sq((kc - a) * 11.0)), wave = 0.80 + 0.20 * sin(h * 0.05 - u_time * 5.0 + i * 0.5), b = sat(-e / w), lim = step(-14.0, h);
    c = mix(c, vec3(0.016, 0.020, 0.028) + vec3(0.075, 0.088, 0.11) * (0.3 + 0.7 * fc) * exp(-sq((x + w * 0.5) / 2.6)), aa(e) * lim);
    c = mix(c, col * (0.20 + 0.80 * fc) * (0.35 + 0.75 * b) * wave * mix(0.55, 1.15, pow(sat(kc / max(a, 0.02)), 1.5)) + (0.20 + 0.65 * ld) * fc * exp(-sq((x + w * 0.35) / 2.2)), aa(e) * on * lim);
    c += col * on * lim * (0.16 + 0.38 * ld) * gl(e, 9.0) * (0.3 + 0.7 * fc); c += hc * (0.22 * exp(-length((p - vec2(hx + 60.0 * a, 575.0 - 150.0 * pow(a, 2.6))) / vec2(1.3, 1.0)) / 120.0)) * step(0.004, a);
    // o reflexo no chão
    float rf = p.y - base - 4.0; if (rf > 0.0) { float rx = p.x + rf * 0.42, k2 = (rx - 90.0) / 1480.0, c2 = (clamp(floor(k2 * n), 0.0, n - 1.0) + 0.5) / n, x2 = rx - 90.0 - c2 * 1480.0; vec3 q2 = rg > 0.01 ? RG : mix(u_ac, RED, hot(c2)); c += q2 * step(c2, a) * 0.34 * exp(-sq(x2 / (6.0 + rf * 0.16))) * exp(-rf / 17.0) * (0.35 + 0.65 * c2 + exp(-sq((c2 - a) * 11.0))); } c += u_ac * 0.35 * exp(-abs(p.y - base - 3.0) / 1.1) * smoothstep(1760.0, 900.0, p.x);
    // a curva por cima, com um brilho que a percorre
    float kk = clamp(k, 0.0, 1.0), top = 38.0 + 340.0 * pow(kk, 2.6), sl = 1.0 / sqrt(1.0 + sq(0.60 * pow(kk, 1.6))), g = (h - top) * sl, ends = smoothstep(0.0, 0.03, k) * smoothstep(1.0, 0.985, k); c += ends * mix(W * 0.34, RED, hot(k)) * ln(g, 0.4); c += ends * u_ac * (1.2 * ln(g, 0.8) + 0.25 * exp(-abs(g) / 7.0)) * pow(fract(k - u_time * 0.20), 12.0);
    done(p, c, -1.0, 30.0);`),
        text(v, t) {
            t.put('vel', [110, 190, 460, 230], [t.l(v.mode, 126, 224, 0, 1), t.v('B', v.speed, 112, 372), t.l('km/h', 126, 412)]);
            t.put('val', [1180, 180, 330, 150], [t.v('M', v.value, 1190, 276), t.l(v.valueName, 1192, 312), t.l(v.status, 1192, 220 - 6, 0, 1)]);
            t.info('esq', L, [['COMBUSTÍVEL', v.fuel, 0, 96], ['AUTONOMIA', v.range, 1, 252], ['ÓLEO', v.oil, 0, 404]], 20); t.info('pe', [110, 418, 460, 100], [['BATERIA', v.soc, 0, 126], ['ELÉTRICA', v.erange, 1, 286]]); t.info('pd', R, [['EXTERIOR', v.temp, 0, 1540], ['HORAS', v.clock, 0, 1700]], 20);
        } },
    /* 9. Turbina: palhetas a rodar com a velocidade. */
    turbina: { name: 'Turbina', font: 'turbina', map: [910, 176, 800, 394], hud: 'turbina', sign: [806, 222],
        fs: fs(`
    vec2 q = p - vec2(440.0, 374.0); float d = length(q), th = atan(q.x, -q.y), f = th / 4.9 + 0.5, a = max(lv, rg), R0 = 134.0, R1 = 214.0, rr = (d - R0) / (R1 - R0), ph0 = u_c.z * 1.4; vec3 hc = rg > 0.01 ? RG : mix(u_ac, RED, hot(a));
    c = air(p, u_ac, 340.0, 1.0) + floor_(p, 614.0, u_ac);
    // o sopro: fios de ar quente que saem da turbina para o mapa
    { float s = p.x - 640.0, fd = smoothstep(-40.0, 90.0, s) * exp(-max(s, 0.0) / 520.0); for (int i = 0; i < 4; i++) { float n = float(i) - 1.5, y = p.y - 374.0 - n * (34.0 + s * 0.16) - 9.0 * sin(s * 0.012 - u_time * (1.6 + 0.3 * n) + n * 2.0), pu = pow(fract(s * 0.0016 - ph0 * 0.20 - u_time * 0.10 + n * 0.37), 3.0); c += u_ac * fd * (0.05 + 0.30 * a) * (exp(-abs(y) / 1.4) * (0.25 + 0.9 * pu) + 0.09 * exp(-abs(y) / 14.0)); } }
    c = still(c, p, melt(p)) + rim(p, u_ac); c *= mix(1.0, 0.20, smoothstep(262.0, 222.0, d));
    // as palhetas: metal polido, acesas por dentro
    float sw = th + rr * 0.40, n = 64.0, kf = sw / 4.9 + 0.5, id = (floor(kf * n) + 0.5) / n, in_ = step(0.0, id) * step(id, 1.0), on = step(id, a), ph = fract(kf * n) - 0.5, wv = 4.9 / n * d, e = length(vec2(max(abs(ph) * wv - wv * 0.36 + 2.0, 0.0), max(abs(d - 174.0) - 38.0, 0.0))) - 2.0, sh = exp(-sq((ph - 0.16) * 5.0)), rm = smoothstep(0.0, 1.0, rr), ld = exp(-sq((id - a) * 14.0)); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(id));
    c = mix(c, vec3(0.022, 0.027, 0.036) + vec3(0.15, 0.17, 0.20) * sh * (0.25 + 0.75 * rm), aa(e) * in_); c = mix(c, col * (0.22 + 0.85 * sh) * (0.35 + 0.75 * rm) * mix(0.45, 1.1, id / max(a, 0.02)) + (0.18 + 0.60 * ld) * sh * rm, aa(e) * in_ * on);
    c += col * on * in_ * (0.20 + 0.34 * ld) * gl(abs(d - 176.0) - 36.0, 15.0); c += hc * 0.30 * exp(-length(q - vec2(sin((a - 0.5) * 4.9), -cos((a - 0.5) * 4.9)) * 196.0) / 34.0) * step(0.004, a);
    // o brilho que roda com a velocidade, e o cubo
    float spin = pow(0.5 + 0.5 * cos(th * 3.0 - ph0), 8.0); c += (W * 0.14 + u_ac * 0.12) * spin * aa(e) * in_ + u_ac * 0.06 * spin * smoothstep(222.0, 150.0, d) * step(128.0, d);
    c = mix(c, vec3(0.005, 0.007, 0.010) + hc * 0.10 * smoothstep(130.0, 20.0, length(q - vec2(0.0, 96.0))), smoothstep(130.0, 124.0, d)); c += W * 0.50 * ln(d - 126.0, 0.5) * (0.20 + 0.80 * sq(0.5 - 0.5 * q.y / 126.0)) + hc * 0.35 * exp(-abs(d - 126.0) / 5.0);
    c += W * 0.15 * ln(d - 226.0, 0.2); float vs = min(u_a.x * 1.083, 1.0); c = tube(c, ar(f, 4.9, d, 226.0), 2.4, u_ac, (1.0 - smoothstep(vs, vs + 0.01, f)) * step(0.004, vs), sat(f / max(vs, 0.02))); c += u_ac * 0.5 * ln(d - 250.0, 0.4) * pow(fract(th / 6.28319 - u_time * 0.06), 9.0) + W * 0.12 * ln(d - 250.0, 0.1) * smoothstep(0.4, 0.6, abs(fract(th * 0.9549) - 0.5) * 2.0);
    c = bar(c, p, vec3(742.0, 366.0, 130.0), u_b.x, u_ac); c = bar(c, p, vec3(742.0, 536.0, 130.0), u_b.y, W * 0.8);
    done(p, c, -1.0, 40.0);`),
        text(v, t) {
            t.put('vel', [290, 240, 300, 240], [t.l(v.mode === 'BATTERY CONTROL' ? 'HYBRID' : v.mode, 440, 306, 0.5, 1), t.c('B', v.speed, 440, 424, -4), t.l('km/h', 440, 458, 0.5)]);
            t.put('pot', [340, 500, 200, 100], [t.c('M', v.value, 440, 562), t.l(v.valueName, 440, 592, 0.5)]);
            t.put('bat', [734, 286, 170, 70], [t.l('BATERIA', 742, 308), t.v('S', v.soc, 740, 348)]); t.put('comb', [734, 456, 170, 70], [t.l('COMBUSTÍVEL', 742, 478), t.v('S', v.fuel, 740, 518)]);
            t.info('esq', L, [['HORAS', v.clock, 0, 110], ['EXTERIOR', v.temp, 0, 244], ['ÓLEO', v.oil, 0, 390]]); t.info('pd', R, [['AUTONOMIA', v.range, 1, 1540], ['ELÉTRICA', v.erange, 1, 1710]]); t.put('st', [1424, 126, 300, 40], [t.l(v.status, 1700, 156, 1, 1)]);
        } },
    /* 10. Rota: o mapa ocupa quase tudo; os dados pousam por cima. */
    rota: { name: 'Rota', font: 'rota', map: [300, 60, 1320, 530], hud: 'escala', sign: [510, 236],
        fs: fs(`
    vec2 b = p - vec2(960.0, 1292.0); float d = length(b), R = 800.0, f = atan(b.x, -b.y) / 0.95 + 0.5, a = max(lv, rg), sh = smoothstep(R + 86.0, R + 10.0, d) * smoothstep(0.72, 0.50, abs(f - 0.5)); vec3 col = rg > 0.01 ? RG : mix(u_ac, RED, hot(f)), hc = rg > 0.01 ? RG : mix(u_ac, RED, hot(a));
    c = air(p, u_ac, 210.0, 1.3) + rush(p, vec2(960.0, 300.0), mix(u_ac, W, 0.4) * 0.55); c = still(c, p, melt(p));
    // a atmosfera por cima do arco, como a de um planeta
    c += u_ac * (0.20 * exp(-max(d - R, 0.0) / 46.0) + 0.07 * exp(-max(d - R, 0.0) / 150.0)) * smoothstep(0.80, 0.30, abs(f - 0.5)) * step(R, d); c = mix(c, vec3(0.004, 0.006, 0.010), sh * step(d, R + 9.0)); c += hc * 0.10 * smoothstep(R - 130.0, R, d) * step(d, R) * exp(-sq((f - a * 0.6) * 2.6));
    c = tube(c, ar(f, 0.95, d, R), 6.0, col, (1.0 - smoothstep(a, a + 0.006, f)) * step(0.004, a), sat(f / max(a, 0.02))); float an = (a - 0.5) * 0.95; c += head(length(b - vec2(sin(an), -cos(an)) * R), hc) * step(0.004, a) * 1.1;
    float n = mix(35.0, 40.0, step(0.5, u_a.w)), j = floor(f * n + 0.5), nr = exp(-sq((j / n - a) * 9.0)); c = mix(c, mix(W * (0.40 + 0.6 * nr), RED, hot(j / n + 0.001)), ln((f - j / n) * 0.95 * d, 0.25) * step(d, R - 13.0) * step(R - 20.0 - 6.0 * step(mod(j, 5.0), 0.5) - 6.0 * nr, d) * step(-0.002, f) * step(f, 1.002));
    c = bar(c, p, vec3(1500.0, 330.0, 240.0), u_b.x, u_ac); c = bar(c, p, vec3(1500.0, 450.0, 240.0), u_b.y, W * 0.8);
    c += (hash(floor(p)) - 0.5) / 190.0; float m = u_ms < 0.0 ? u_b.w * smoothstep(300.0, 680.0, p.x) * smoothstep(1620.0, 1290.0, p.x) * smoothstep(60.0, 190.0, p.y) * smoothstep(592.0, 520.0, p.y + 40.0 * sq((p.x - 960.0) / 500.0)) * (1.0 - sh) : hole(p, 0.0, 20.0) * (1.0 - sh), g = gear(p);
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
    c = mix(c, mix(vec3(0.085, 0.020, 0.115), vec3(0.010, 0.046, 0.086), E) * exp(-max(y - 604.0, 0.0) / 34.0), smoothstep(598.0, 606.0, y)); c += mix(vec3(1.0, 0.34, 0.60), vec3(0.20, 0.95, 0.90), E) * 0.20 * step(604.0, y) * exp(-(y - 604.0) / 16.0) * (0.6 + 0.4 * sin(p.x * 0.03 + sin(y * 0.3 + u_time) * 2.0)); c += mix(vec3(1.0, 0.34, 0.60), vec3(0.20, 0.95, 0.90), E) * (0.85 * ln(y - 603.0, 0.7) + 0.16 * gl(abs(y - 603.0), 10.0));
    // sombra atrás dos números
    c *= 1.0 - 0.52 * exp(-pow(length((p - vec2(1540.0, 330.0)) / vec2(330.0, 170.0)), 3.0));
    // o tubo de néon das rotações, ou da potência
    vec3 P = rg > 0.01 ? vec3(0.30, 1.0, 0.60) : mix(mix(vec3(1.0, 0.24, 0.62), vec3(0.16, 1.0, 0.92), E), RED, hot((p.x - 1210.0) / 620.0)); float kx = (p.x - 1210.0) / 620.0, sl = p.y - 500.0 + 0.0, on = 1.0 - smoothstep(a - 0.002, a + 0.002, kx), tb = box(p, vec4(1204.0, 490.0, 632.0, 22.0), 11.0); c = mix(c, vec3(0.05, 0.02, 0.07), aa(tb) * 0.82); c += 0.5 * ln(tb, 0.4);
    float ins = step(0.0, kx) * step(kx, 1.0), gp = aa(1.6 - abs(fract(kx * (E > 0.5 ? 16.0 : 14.0) + 0.5) - 0.5) * 620.0 / 14.0); c = mix(c, P * 0.75 + 0.55 * exp(-sl * 0.0 - pow((p.y - 501.0) / 3.5, 2.0)), ins * on * gp * aa(abs(p.y - 501.0) - 7.0)); c += P * 0.30 * ins * on * gl(abs(p.y - 501.0) - 7.0, 14.0);
    // o mapa e as duas barras por baixo dele
    float mp = ovl(p); c *= 1.0 - 0.72 * smoothstep(1.10, 0.92, mp); { vec3 nk = mix(vec3(1.0, 0.36, 0.66), vec3(0.24, 1.0, 0.94), E); float ne = abs(mp - 1.02) * u_map.w * 0.46, fl = 0.90 + 0.10 * sin(u_time * 9.0) * step(0.96, fract(u_time * 0.13)); c = mix(c, mix(nk, vec3(1.0), 0.72), ln(ne, 1.1) * 0.95 * fl); c += nk * fl * (0.55 * exp(-ne / 6.0) + 0.18 * exp(-ne / 24.0)); } c = still(c, p, melt(p));
    float b1 = box(p, vec4(112.0, 528.0, 229.0, 14.0), 4.0), b2 = box(p, vec4(353.0, 528.0, 229.0, 14.0), 4.0); c = mix(c, vec3(0.03, 0.02, 0.05), aa(min(b1, b2))); c = mix(c, vec3(0.24, 0.95, 0.82), aa(b1 + 2.5) * step(p.x, 112.0 + 229.0 * u_b.x)); c = mix(c, vec3(1.0, 0.62, 0.26), aa(b2 + 2.5) * step(p.x, 353.0 + 229.0 * u_b.y));
    c *= 1.0 - 0.55 * exp(-sq(sq(length((p - vec2(1874.0, 226.0)) / vec2(120.0, 78.0))))); done(p, min(c, 1.2), -1.0, 30.0);`),
        text(v, t) {
            t.put('vel', [1190, 190, 560, 280], [t.r('B', v.speed, 1560, 436, -4), t.l('km/h', 1578, 436), t.v('M', v.gear, 1578, 330), t.l(v.mode, 1578, 240, 0, 1)]); t.put('val', [1190, 520, 660, 66], [t.v('S', v.value, 1212, 566), t.l(v.valueName, 1330, 564), t.r('S', v.clock, 1700, 566), t.r('S', v.temp, 1828, 566)]);
            t.put('bar', [100, 544, 500, 48], [t.l('BATERIA', 114, 572), t.r('S', v.soc, 340, 580), t.l('COMB', 355, 572), t.r('S', v.fuel, 582, 580)]);
            t.info('a', [100, 606, 440, 106], [['ELÉTRICA', v.erange, 1, 116], ['AUTONOMIA', v.range, 1, 300]], 2); t.info('b', [690, 492, 480, 104], [['ÓLEO', v.oil, 0, 730], ['ÁGUA', v.coolant, 0, 870], ['TURBO', v.boost, 0, 1010]]); t.info('c', [1530, 606, 360, 106], [['BINÁRIO', v.torque, 0, 1540], ['FORÇA G', v.g, 0, 1700]], 2);
        } },
    /* 11. Maré: a fita ondulada da potência e das rotações, a cidade em perspetiva com a rota, e a velocidade dentro de um manómetro de lâminas. */
    mare: { name: 'Maré', font: 'mare', map: [560, 140, 800, 330], hud: 'mare', sign: [1700, 226], warn: [1210, 590],
        fs: fs(`
    c = air(p, u_ac * vec3(0.8, 0.95, 1.0), 300.0, 1.3) + rush(p, vec2(960.0, 300.0), mix(u_ac, W, 0.5) * 0.45) + rim(p, u_ac) * 0.8; c = still(c, p, 0.0);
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
    // a fita, e o seu reflexo na água
    { float y = p.y - 540.0; if (y > 0.0) { float k = (p.x - 60.0) / 1800.0 + 0.010 * sin(y * 0.33 + u_time * 1.3) + 0.004 * sin(y * 0.9 - u_time * 2.1), E = u_a.w, el = 0.30 + u_a.y * (u_a.y > 0.0 ? 0.70 : 0.30), hd = mix(u_a.z, el, E), fa = mix(0.0, min(0.30, el), E), fb = mix(u_a.z, max(0.30, el), E); vec3 rk = mix(u_ac, RG, step(u_a.y, -0.002) * E); c += rk * smoothstep(fa - 0.02, fa + 0.02, k) * smoothstep(fb + 0.02, fb - 0.02, k) * (0.20 * exp(-y / 46.0)) * (0.55 + 0.45 * sin(y * 0.55 + sin(p.x * 0.013 + u_time) * 2.2)); c += mix(rk, vec3(1.0), 0.5) * 0.34 * exp(-sq((k - hd) * 1800.0 / (10.0 + y * 0.35))) * exp(-y / 52.0) * (0.5 + 0.5 * sin(y * 0.55 + u_time * 1.5)); } }
    { float k = (p.x - 60.0) / 1800.0, y = p.y - 522.0, E = u_a.w, Z = 0.30, P = u_a.y, el = P >= 0.0 ? Z + P * (1.0 - Z) : Z + P * Z, hd = mix(u_a.z, el, E), fa = mix(0.0, min(Z, el), E), fb = mix(u_a.z, max(Z, el), E), ph = u_time * 0.8 + u_c.z, near = exp(-pow((k - hd) / 0.085, 2.0)), pw = mix(u_a.z, abs(P), E);
      float mid = 7.0 * sin(k * 9.2 + 0.6 - ph * 0.35) - 4.0 * sin(k * 19.0 - ph * 0.6), h = max(1.0, 11.0 + 4.0 * sin(k * 7.0 + 1.0 - ph * 0.5) + (12.0 + 14.0 * pw) * near), s = (y - mid) / h, a = k * 11.0 - ph * 0.45, u = s; for (int i = 0; i < 4; i++) u = clamp(u - (0.28 * sin(a + 2.4 * u) + 0.78 * u - s) / (0.672 * cos(a + 2.4 * u) + 0.78), -1.0, 1.0);
      float slope = 0.672 * cos(a + 2.4 * u) + 0.78, ins = aa((s - 0.78 - 0.28 * sin(a + 2.4)) * h) * aa((0.28 * sin(a - 2.4) - 0.78 - s) * h), body = ins * mix(0.75, 0.45 + 0.6 * pow(0.5 + 0.5 * cos(u * 50.0), 2.0), smoothstep(11.0, 24.0, h)) * clamp(0.62 / slope, 0.3, 2.4), ou = max(0.0, abs(s) - 0.95) * h, gw = 0.42 * exp(-ou / 7.0) + 0.16 * exp(-ou / 22.0), lit = smoothstep(fa - 0.004, fa + 0.006, k) * smoothstep(fb + 0.005, fb - 0.001, k) * step(0.004, fb - fa), q = clamp((k - fa) / max(0.001, fb - fa), 0.0, 1.0), rgk = step(P, -0.002) * E, red = (1.0 - E) * step(u_d.z, k);
      vec3 on = q < 0.55 ? mix(u_ac * vec3(0.55, 0.55, 1.0), u_ac, q / 0.55) : mix(u_ac, mix(u_ac, vec3(1.0), 0.72), (q - 0.55) / 0.45); on = mix(mix(on, RG, rgk), RED, red * 0.8); vec3 off = mix(mix(vec3(0.31, 0.43, 0.50), vec3(0.24, 0.47, 0.38), E * step(k, Z)), vec3(0.86, 0.20, 0.24), red);
      float gain = mix(0.30 + 0.22 * red + 0.25 * near, 0.80 + 0.45 * mix(q, 1.0 - q, rgk), lit); vec3 col = mix(mix(off, on, lit), vec3(1.0), clamp(lit * ins * clamp(0.62 / slope - 0.9, 0.0, 0.55), 0.0, 1.0)); float al = (body + gw * mix(0.35, 1.0, lit)) * gain * smoothstep(0.0, 0.03, k) * (1.0 - smoothstep(0.97, 1.0, k)) * smoothstep(92.0, 70.0, abs(y));
      c = mix(c, col, clamp(al, 0.0, 1.0)); float hand = aa(abs((k - hd) * 1800.0) - 2.0) * aa(abs(y - mid) - h - 10.0); c = mix(c, vec3(1.0), hand); c += u_ac * 0.5 * exp(-abs((k - hd) * 1800.0) / 7.0) * aa(abs(y - mid) - h - 6.0);
      float n = mix(14.0, 20.0, step(0.5, E)), tj = E > 0.5 ? (k - Z) / (1.0 - Z) * 16.0 : k * n, td = abs(tj - floor(tj + 0.5)) / (E > 0.5 ? 16.0 / (1.0 - Z) : n) * 1800.0; c = mix(c, W * 0.55, ln(td, 0.3) * step(560.0, p.y) * step(p.y, 567.0) * step(0.0, k) * step(k, 1.0) * step(E > 0.5 ? Z - 0.001 : 0.0, k)); }
    done(p, c, -1.0, 60.0);`),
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
