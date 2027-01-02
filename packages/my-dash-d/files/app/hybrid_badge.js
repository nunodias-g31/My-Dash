'use strict';
/**
 * O que um híbrido precisa de ver, nos temas do Cluster Themes, que não o têm: a carga, a autonomia elétrica e a potência elétrica, nos dois lugares
 * livres da faixa de baixo (entre as horas e a luz do cinto, e antes da letra da BMW).   draw({ soc, far, pct, gain, show, power, mph }, cor, brilho)
 */
const Lang = require('./lang');
const { Layers, row } = require('./scene');
const FS = `precision highp float;
varying vec2 v_uv;
uniform vec4 u_v;
uniform vec3 u_ac;
uniform float u_al;
float aa(float d) { return clamp(0.5 - d, 0.0, 1.0); }
float box(vec2 p, vec2 c, vec2 h) { vec2 q = abs(p - c) - h; return max(q.x, q.y); }
void main() {
    vec2 p = v_uv * vec2(260.0, 62.0); vec3 c = vec3(0.0); float a = 0.0, hot = step(u_v.x, 0.10) * step(0.0, u_v.x);
    // o raio
    vec2 b = p - vec2(13.0, 21.0); b.x += b.y * 0.36; float l = min(max(abs(b.x + 1.0) - 3.4 + (b.y - 4.0) * 0.10, abs(b.y + 5.0) - 6.5), max(abs(b.x - 1.6) - 3.4 + (b.y + 2.0) * 0.18, abs(b.y - 5.5) - 6.5));
    vec3 k = mix(mix(u_ac, vec3(0.20, 0.90, 0.45), u_v.z), vec3(1.0, 0.30, 0.16), hot); c = k; a = aa(l);
    // dez células; na potência, a partir do meio
    float f = (p.x - 4.0) / 25.0, n = floor(f), in_ = step(0.0, n) * step(n, 9.5), d = max(abs(fract(f) - 0.5) * 25.0 - 11.0, abs(p.y - 50.0) - 3.5), v = (n + 0.5) / 10.0;
    float on = u_v.y < 0.5 ? step(v - 0.05, u_v.x) * step(0.0, u_v.x) : u_v.x >= 0.0 ? step(0.5, v) * step(v, 0.5 + u_v.x * 0.5 + 0.04) * step(0.01, u_v.x) : step(v, 0.5) * step(0.5 + u_v.x * 0.5 - 0.04, v);
    c = mix(c, mix(vec3(0.17, 0.19, 0.22), k, on), aa(d) * in_); a = max(a, aa(d) * in_); gl_FragColor = vec4(c, a * u_al);
}
`;
class HybridBadge extends Layers {
    constructor(cr) { super(cr, 'panel'); this.klass = 'overlay'; this.sheet(require('./font_hud')); this.said = ''; }
    one(k, x, on, v, parts, accent, al) {
        if (!on) { if (this.refs[k]) { this.cr.drop(this.refs[k]); Object.keys(this.refs).filter((n) => n.indexOf(k + 't') === 0).forEach((n) => { this.cr.drop(this.refs[n]); delete this.refs[n]; }); delete this.refs[k]; Object.keys(this.sent).filter((n) => n.indexOf(k) === 0).forEach((n) => { delete this.sent[n]; }); } return; }
        if (!this.refs[k]) this.effect(k, { x, y: 655, w: 260, h: 62 }, 60, FS);
        this.u(k, 'u_v', v); this.u(k, 'u_ac', accent); this.u(k, 'u_al', [al]);
        const L = []; let at = x + 28; parts.forEach((p) => { p.forEach((q) => { const w = q[1] ? [Lang.word(q[0])] : String(q[0]).split('').map((c) => 'S' + c), r = row(this.F, w, at, 686, 0, 0, q[1] ? 1.1 : 1.28); r.forEach((i) => { i[4] = q[1] ? 1 : 0; }); L.push(r); at += r.reduce((n, i) => n + this.F.g[i[0]][6] * i[3], 0) + 5; }); at += 13; });
        this.put(k + 't', [x, 655, 260, 62], L, al, accent);
    }
    draw(h, accent, al) {
        const soc = h.soc !== null && h.show !== 'range' && h.show !== 'off', far = h.far !== null && h.show !== 'soc' && h.show !== 'off', A = [];
        if (soc) A.push([[Math.round(h.soc) + '%']]); if (far) A.push([[Math.round(h.far * (h.mph ? 0.621371 : 1))], [h.mph ? 'mi' : 'km', 1]]);
        this.one('a', 318, soc || far, [h.soc === null ? -1 : h.soc / 100, 0, h.gain ? 1 : 0, 0], A, accent, al);
        this.one('b', 1062, h.power && h.show !== 'off', [Math.max(-1, Math.min(1, h.pct / (h.max || 80))), 1, h.gain ? 1 : 0, 0], [[[String(h.pct)], ['kW', 1], ['POTÊNCIA', 1]]], accent, al);
    }
}
module.exports = { HybridBadge };
