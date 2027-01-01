'use strict';
/**
 * As cores do menu do My Dash no ecrã central: o desenho é o do Redline, as skins são nossas. Juntam-se aos temas do kit (kit/themes.js) para valerem também na barra de cima e nas Definições.
 * "md_painel" segue a skin do painel do modo em que o carro está.
 */
const T = require('./kit/themes'), LOOK = require('./film').LOOK;
const hex = (c) => '#' + c.map((n) => ('0' + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2)).join('');
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** Um tema inteiro a partir da cor viva [r,g,b], de uma segunda cor e do fundo. */
function make(name, a, b, base) {
    const g = base || [0.016, 0.021, 0.030], up = (k, t) => hex(mix(mix(g, [1, 1, 1], k), a, t || 0)), A = hex(a), B = hex(b);
    return {
        name, bg: hex(g), panelTop: up(0.065, 0.035), panelBottom: up(0.025, 0.012), panelEdge: up(0.14, 0.06), tab: '#e9edf3', track: up(0.085, 0.02), tick: up(0.30, 0.04), text: '#f4f7fb', dim: up(0.56, 0.03),
        accent: hex(mix(a, [1, 1, 1], 0.22)), accent2: B, ok: A, warn: '#ffb020', crit: '#ff2f2f', cold: '#7fd1ff', glow: A + '50', stripes: [A, B], oil: hex(mix(b, [1, 1, 1], 0.1)), bar: A, hang: '#ffffff', sel: A, selText: '#ffffff', marker: '#ffffff',
        ramp: [hex(mix(a, [0, 0, 0], 0.55)), A, hex(mix(a, [1, 1, 1], 0.45))], hotRamp: [hex(mix(a, [0, 0, 0], 0.45)), A, A, B, '#ff2f2f'],
    };
}
const OWN = {
    md_pulso: ['My Dash', [0.10, 0.66, 1], [0.52, 0.36, 1]], md_racing: ['Racing', [0.95, 0.13, 0.16], [1, 0.48, 0.16], [0.022, 0.018, 0.020]], md_eletrico: ['Elétrico', [0.08, 0.84, 0.62], [0.16, 0.70, 1], [0.012, 0.026, 0.026]],
    md_cobre: ['Cobre', [0.95, 0.52, 0.22], [1, 0.76, 0.36], [0.026, 0.021, 0.018]], md_neon: ['Neon', [0.94, 0.24, 0.66], [0.24, 0.84, 1], [0.026, 0.014, 0.036]], md_titanio: ['Titânio', [0.72, 0.77, 0.84], [0.42, 0.66, 0.92], [0.022, 0.024, 0.028]],
};
const sat = (c) => Math.max.apply(null, c) - Math.min.apply(null, c);
/** O tema com as cores de uma skin do painel: a mais viva das três do filme dela, e a seguinte. */
function ofPanel(id) { const o = LOOK[id]; if (!o) return make.apply(null, OWN.md_pulso); const l = [o.a, o.b, o.c].sort((x, y) => sat(y) * Math.max.apply(null, y) - sat(x) * Math.max.apply(null, x)); return make('Como o painel', mix(l[0], [1, 1, 1], 0.06), l[1], mix([0.018, 0.020, 0.025], o.deep, 0.05)); }
let was = null;
function follow(id) { if (id === was) return; was = id; T.THEMES.md_painel = ofPanel(id); }
Object.keys(OWN).forEach((k) => { T.THEMES[k] = make.apply(null, OWN[k]); });
follow('');
module.exports = { OWN, ofPanel, follow, make, LIST: Object.keys(OWN).map((k) => [k, OWN[k][0]]).concat([['md_painel', 'Como o painel']]) };
