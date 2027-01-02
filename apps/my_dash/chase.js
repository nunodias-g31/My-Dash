// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * O movimento entre duas leituras do carro, igual para as nossas skins, os temas CT e o HUD. O carro diz as rotações e a velocidade 10 a 20 vezes por segundo;
 * desenha-se a 60. A conta é a do BCS CLUSTER (bcs_glide.js follow, BCS Automotive Solutions, GPL-3.0-or-later): segue-se a última subida ou descida e
 * puxa-se para a leitura como uma mola sem balanço, por isso não há degraus nem um atraso a crescer.
 *   const c = new Chase(mínimo, máximo)      c.at(valor do carro, agora) -> o valor a desenhar; null se o carro não diz      c.reset()
 * Os números escritos, os alertas e as luzes de passagem usam sempre o valor do carro, nunca este.
 */
const { follow } = require('./bcs_glide');
const GAP = 60, GAP_MAX = 250, LOST = 400, isNum = (v) => typeof v === 'number' && isFinite(v);
class Chase {
    constructor(lo, hi) { this.lo = lo; this.span = hi - lo; this.c = null; this.raw = null; }
    reset() { this.c = null; this.raw = null; }
    at(v, now) {
        if (!isNum(v)) { this.reset(); return null; }
        const x = Math.max(0, Math.min(1, (v - this.lo) / this.span)); let c = this.c;
        // (sem valor antes, ou uma pausa da app: começa já no sítio)
        if (!c || now < c.t || now - c.t > 1000) { this.c = { p: x, v: 0, x, slope: 0, at: now, t: now, gap: GAP, lo: 0, hi: 1 }; this.raw = x; return v; }
        const since = now - c.at;
        if (x !== this.raw) {
            follow(c, now);
            if (since < LOST) { const g = Math.min(GAP_MAX, Math.max(4, since)) - c.gap; c.gap += g * (g > 0 ? 0.5 : 0.2); c.slope = (x - c.x) / Math.max(since, c.gap * 0.8); } else c.slope = 0;
            c.x = x; c.at = now; this.raw = x;
        } else {
            // o mesmo valor durante mais do que o intervalo normal: o carro parou ali, não se continua a subir
            if (c.slope && since > 1.4 * c.gap) c.slope = 0;
            follow(c, now);
        }
        return this.lo + c.p * this.span;
    }
}
module.exports = { Chase };
