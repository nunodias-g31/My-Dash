'use strict';
/** Algarismos de sete segmentos desenhados por um shader, para quem não pode ter folha de letras. */
/* o valor sem folha de letras, para o Neon Coast, que já gasta toda a memória de imagens: algarismos de sete segmentos, inclinados, e kW */
/* (os algarismos servem também à escala do HUD Maré: hud_skins.js) */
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
/** Só as funções: dig(ponto em píxeis, algarismo), cada um com 9 x 17. */
const DIGITS = SEG.slice(SEG.indexOf('float seg('), SEG.indexOf('void main'));
module.exports = { SEG, DIGITS };
