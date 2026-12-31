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
/** 16 letras ou palavras: largura negativa na origem = cor de destaque, altura negativa = etiqueta. */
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
    float hit = 0.0;
    for (int i = 0; i < 16; i++) {
        vec2 q = p - u_d[i].xy;
        if (q.x >= 0.0 && q.y >= 0.0 && q.x < u_d[i].z && q.y < u_d[i].w) { at = u_s[i].xy + q; hit = 1.0; c = u_s[i].z < 0.0 ? u_acc : u_s[i].w < 0.0 ? u_lab : u_col.rgb; }
    }
    gl_FragColor = vec4(c, texture2D(u_atlas, at / u_sheet).r * hit * u_col.a);
}
`;
const LABEL = [0.56, 0.61, 0.68];
module.exports = { SIGN, WARN, TEXT16, LABEL };
