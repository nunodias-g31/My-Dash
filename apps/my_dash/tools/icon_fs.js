// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/** O shader dos ícones, só para make_previews.py tirar as imagens do menu. No carro os ícones pintam-se em icon_px.js. */
const FS = `precision highp float;
varying vec2 v_uv;
uniform vec4 u_a[18];
uniform vec4 u_b[18];
uniform vec4 u_st;
uniform vec4 u_m;
uniform vec3 u_c;
uniform vec3 u_d;
uniform vec4 u_bg;
const float PI = 3.14159265;
float bx(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float frame(vec2 p, float k) {
    if (k < 1.5) return length(p) - 23.0; if (k < 2.5) { vec2 q = abs(p); return max(q.x * 0.866 + q.y * 0.5, q.y) - 21.0; } if (k < 3.5) return bx(p, vec2(23.0), 7.0); if (k < 4.5) return max(abs(p.y) - 22.0, abs(p.x + p.y * u_st.w) - 26.5 + 22.0 * u_st.w); if (k < 5.5) return bx(p, vec2(23.0), 0.0);
    if (k < 6.5) return bx(p, vec2(24.0), 3.0); if (k < 7.5) return bx(p - vec2(0.0, 23.0), vec2(17.0, 0.1), 0.0); if (k < 8.5) return (abs(p.x) + abs(p.y)) * 0.707 - 18.8; if (k < 9.5) return max(abs(p.y) - 22.0, abs(p.x + abs(p.y) * 0.45 - 5.0) - 23.0); return length(p) - 23.0;
}
void main() {
    vec2 p = (v_uv - 0.5) * 56.0; float px = 56.0 / u_m.x, tr = u_st.z, d = 99.0, e = 99.0, g = 99.0; if (tr > 2.5 && tr < 3.5) { p = (floor(p / 2.0) + 0.5) * 2.0; px = 0.02; }
    float fr = u_st.x > 0.5 ? frame(p, u_st.x) : 99.0; vec2 q = (p - vec2(u_st.x > 8.5 && u_st.x < 9.5 ? 1.0 : 0.0, 0.0)) / u_m.y; q.x += q.y * u_st.w * 0.5;
    for (int i = 0; i < 18; i++) { vec4 a = u_a[i], b = u_b[i]; if (a.x < 0.5) break; float s;
        if (a.x < 1.5) { vec2 u = a.yz, v = vec2(a.w, b.x) - u, w = q - u; s = length(w - v * clamp(dot(w, v) / max(dot(v, v), 0.001), 0.0, 1.0)); }
        else if (a.x < 2.5) { vec2 w = q - a.yz; float t = atan(w.x, -w.y) - b.x; t = abs(mod(t + PI, 2.0 * PI) - PI); s = t < b.w || b.w > 3.14 ? abs(length(w) - a.w) : length(w - a.w * vec2(sin(b.x + sign(sin(atan(w.x, -w.y) - b.x)) * b.w), -cos(b.x + sign(sin(atan(w.x, -w.y) - b.x)) * b.w))); }
        else s = abs(bx(q - a.yz, vec2(a.w, b.x), b.w));
        s -= u_st.y * b.y * 0.5; if (b.z < 0.5) d = min(d, s); else if (b.z < 1.5) e = min(e, s); else g = min(g, s); }
    d *= u_m.y; e *= u_m.y; g *= u_m.y; if (tr > 0.5 && tr < 1.5) d = abs(d + 0.75) - 0.55; float aw = 0.5 * px, A = 1.0 - smoothstep(-aw, aw, d), E = 1.0 - smoothstep(-aw, aw, e), G = 1.0 - smoothstep(-aw, aw, g);
    if (tr > 1.5 && tr < 2.5) A *= step(0.20, fract(p.y / 5.0)); if (tr > 4.5) A *= 0.55 + 0.45 * step(0.45, fract(p.y / 2.6));
    vec3 c = u_c; float a = A; if (tr > 3.5 && tr < 4.5) { c = mix(u_c, vec3(1.0), 0.65 * A); a = max(A, 0.75 * exp(-max(d, 0.0) / 2.6)); }
    a = max(a, E * 0.28); if (G > 0.0) { c = mix(c, u_d, G); a = max(a, G); }
    float B = 0.0, L = 0.0; if (u_st.x > 0.5) { B = u_st.x > 5.5 && u_st.x < 7.5 ? 0.0 : 1.0 - smoothstep(-aw, aw, fr); L = u_st.x > 5.5 && u_st.x < 6.5 ? (1.0 - smoothstep(-aw, aw, abs(fr + 0.9) - 0.8)) * step(14.0, min(abs(p.x), abs(p.y))) : u_st.x > 6.5 && u_st.x < 7.5 ? 1.0 - smoothstep(-aw, aw, abs(fr) - 0.9) : (u_st.x > 9.5 && u_st.x < 10.5) || u_st.x > 11.5 ? 0.0 : 1.0 - smoothstep(-aw, aw, abs(fr + 0.9) - 0.7); if (u_st.x > 10.5 && u_st.x < 11.5) L = max(L, 0.6 * (1.0 - smoothstep(-aw, aw, abs(fr + 4.0) - 0.4))); }
    L *= u_m.z; B *= u_bg.w; float o = a + (1.0 - a) * L * 0.62, al = o + (1.0 - o) * B; vec3 k = (c * o + u_bg.rgb * (1.0 - o) * B) / max(al, 0.001); gl_FragColor = vec4(k, al * u_m.w);
}
`;
module.exports = FS;
