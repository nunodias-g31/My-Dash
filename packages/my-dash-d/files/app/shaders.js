'use strict';
/** O sinal de limite de velocidade; u_p = visível, a exceder (pisca o aro). */
const SIGN = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_p;
void main() {
    float d = length((v_uv - 0.5) * 92.0);
    float a = 1.0 - smoothstep(43.0, 44.5, d), w = 1.0 - smoothstep(33.0, 34.5, d);
    vec3 c = mix(mix(vec3(0.80, 0.07, 0.09), vec3(1.0, 0.16, 0.14), u_p.y), vec3(0.96), w);
    gl_FragColor = vec4(c, a * u_p.x);
}
`;
/** O triângulo de avisos ativos (Check Control): fica enquanto houver algum, com o número ao lado. */
const WARN = `precision highp float;
varying vec2 v_uv;
uniform float u_p;
void main() {
    vec2 p = v_uv * vec2(60.0, 48.0) - vec2(30.0, 42.0);
    float d = max(p.y, dot(vec2(abs(p.x), -p.y), vec2(0.866, 0.5)) - 18.5);
    float a = 1.0 - smoothstep(-0.7, 0.7, d);
    float bang = step(abs(p.x), 2.2) * (step(-24.0, p.y) * step(p.y, -11.0) + step(-8.0, p.y) * step(p.y, -4.0));
    gl_FragColor = vec4(mix(vec3(1.0, 0.74, 0.16), vec3(0.08, 0.06, 0.02), bang), a * u_p);
}
`;
/** 16 letras ou palavras: u_s = canto e tamanho na folha; ao x junta-se 2048 x cor (0 valor, 1 etiqueta, 2 destaque, 3 vermelho, 4 azul, 5 amarelo). */
const TEXT16 = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec2 u_sheet;
uniform sampler2D u_atlas;
uniform vec4 u_d[16];
uniform vec4 u_s[16];
uniform vec4 u_col;
uniform vec3 u_lab;
uniform vec3 u_acc;
void main() {
    vec2 p = v_uv * u_size, at = vec2(0.0);
    vec3 c = u_col.rgb;
    float hit = 0.0, k = 0.0;
    for (int i = 0; i < 16; i++) {
        vec2 q = p - u_d[i].xy;
        if (q.x >= 0.0 && q.y >= 0.0 && q.x < u_d[i].z && q.y < u_d[i].w) { k = floor(u_s[i].x / 2048.0); at = vec2(u_s[i].x - k * 2048.0, u_s[i].y) + q * u_s[i].zw / u_d[i].zw; hit = 1.0; }
    }
    c = k < 0.5 ? c : k < 1.5 ? u_lab : k < 2.5 ? u_acc : k < 3.5 ? vec3(1.0, 0.20, 0.16) : k < 4.5 ? vec3(0.35, 0.66, 1.0) : vec3(1.0, 0.78, 0.20);
    gl_FragColor = vec4(c, texture2D(u_atlas, at / u_sheet).r * hit * u_col.a);
}
`;
const LABEL = [0.56, 0.61, 0.68];
/** Luzes e enfeites das datas festivas, por cima de qualquer painel: u_f = festa (1 Natal, 2 Ano Novo, 3 Santos, 4 Halloween, 5 Páscoa), visível. */
const FESTA = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_f;
uniform float u_time;
float h1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
vec3 pal(float i) { float k = mod(i, 4.0); if (u_f.x < 1.5) return k < 0.5 ? vec3(1.0, 0.16, 0.14) : k < 1.5 ? vec3(0.16, 0.90, 0.36) : k < 2.5 ? vec3(1.0, 0.80, 0.34) : vec3(0.26, 0.56, 1.0);
    if (u_f.x < 2.5) return k < 1.5 ? vec3(1.0, 0.82, 0.42) : vec3(0.95, 0.97, 1.0); if (u_f.x < 3.5) return k < 0.5 ? vec3(0.10, 0.80, 0.36) : k < 1.5 ? vec3(1.0, 0.24, 0.20) : k < 2.5 ? vec3(1.0, 0.82, 0.16) : vec3(0.28, 0.52, 1.0);
    if (u_f.x < 4.5) return k < 1.5 ? vec3(1.0, 0.48, 0.06) : vec3(0.62, 0.26, 1.0); return k < 0.5 ? vec3(1.0, 0.72, 0.80) : k < 1.5 ? vec3(0.72, 0.92, 1.0) : k < 2.5 ? vec3(1.0, 0.94, 0.62) : vec3(0.76, 1.0, 0.80); }
void main() {
    vec2 p = v_uv * vec2(1920.0, 720.0); vec3 c = vec3(0.0); float a = 0.0;
    float y0 = 42.0 + pow(abs(p.x - 960.0) / 960.0, 2.6) * 190.0 + 20.0 * pow(sin(p.x * 0.01636), 2.0), i = floor(p.x / 48.0), x = 48.0 * (i + 0.5), yb = 42.0 + pow(abs(x - 960.0) / 960.0, 2.6) * 190.0 + 20.0 * pow(sin(x * 0.01636), 2.0) + 9.0;
    if (p.y < 330.0) { float d = length(vec2(p.x - x, (p.y - yb) * 0.8)), tw = 0.55 + 0.45 * sin(u_time * 1.6 + i * 1.9); vec3 k = pal(i); float w = 1.0 - smoothstep(0.5, 1.6, abs(p.y - y0)), b = 1.0 - smoothstep(4.6, 6.0, d), g = exp(-max(d - 5.0, 0.0) / 11.0) * 0.60 * tw; c = vec3(0.16) * w; c = mix(c, k, max(b, g)); c = mix(c, vec3(1.0), b * 0.45 * tw); a = max(w * 0.7, max(b, g)); }
    for (int j = 0; j < 3; j++) { float f = float(j), s = 74.0 - f * 16.0, sp = (u_f.x > 1.5 && u_f.x < 2.5 ? -1.0 : 1.0) * (16.0 + 9.0 * f); vec2 q = vec2(p.x + 16.0 * sin(u_time * 0.4 + p.y * 0.008 + f), p.y - u_time * sp); vec2 g = floor(q / s), z = fract(q / s) - 0.5; float n = h1(g.x * 1.7 + g.y * 57.0 + f * 13.0), on = step(0.86, n); vec2 o = vec2(h1(n * 31.0) - 0.5, h1(n * 77.0) - 0.5) * 0.6; float r = (1.6 + 1.3 * h1(n * 9.0)) / s, d = length(z - o); vec3 k = u_f.x < 1.5 ? vec3(0.9, 0.95, 1.0) : pal(floor(n * 400.0)); float e = on * (1.0 - smoothstep(r * 0.5, r * 1.5, d)) * 0.42 * (0.6 + 0.4 * sin(u_time * 2.0 + n * 40.0)); c = mix(c, k, e * (1.0 - a)); a = max(a, e); }
    gl_FragColor = vec4(c, a * u_f.y);
}
`;
module.exports = { FESTA, SIGN, WARN, TEXT16, LABEL };
