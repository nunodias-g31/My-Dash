'use strict';
/**
 * O botão BC do volante (da alavanca): 5 toques seguidos mudam de painel, 5 segundos carregado mudam de HUD. Só se ouve: o botão continua a fazer o que faz na BMW.
 *   KombiIF statusKombiSelection muda a cada toque; Light IndicatorSteeringColumn, bit 0x40, enquanto está carregado (os dois como o BCS CLUSTER os lê). Nenhum foi ainda visto no carro do dono.
 * Os toques contam-se por cada sinal em separado: um carro que dê os dois não conta a dobrar.
 */
const TAPS = 5, GAP_MS = 1200, HOLD_MS = 5000, TAP_MS = 1500, REST_MS = 1500, isNum = (v) => typeof v === 'number' && isFinite(v);

class Bc {
    /* o: { skin(), hud(), log } */
    constructor(o) { this.o = o; this.sel = null; this.down = null; this.downAt = 0; this.fired = false; this.n = { sel: [], stalk: [] }; this.rest = 0; this.last = null; this.heard = {}; }
    watches() {
        return {
            'de.bmw.infotainment.KombiIF': { statusKombiSelection: (v) => this.select(v, Date.now()) },
            'de.bmw.body.Light': { IndicatorSteeringColumn: (v) => this.stalk(v && typeof v === 'object' ? v.operationColumnStalks : v, Date.now()) },
        };
    }
    once(k, v) { if (!this.heard[k]) { this.heard[k] = true; if (this.o.log) this.o.log.info('botão BC: primeiro sinal de ' + k + ' (' + v + ')'); } }
    select(v, now) {
        if (v && typeof v === 'object') { v = v.statusActivationInstrumentPackBC; }
        if (!isNum(v) || v < 0 || v >= 2147483647) return; this.once('kombi', v);
        const changed = this.sel !== null && v !== this.sel; this.sel = v; if (changed) this.tap('sel', now);
    }
    stalk(raw, now) {
        if (!isNum(raw) || raw < 0 || raw >= 255) return; this.once('alavanca', raw);
        const d = (raw & 0x40) !== 0; if (this.down === null) { this.down = d; this.fired = true; return; }      // (já carregado quando a app liga: não conta)
        if (d && !this.down) { this.downAt = now; this.fired = false; } else if (!d && this.down && !this.fired && now - this.downAt <= TAP_MS) this.tap('stalk', now);
        this.down = d; if (!d) this.fired = false;
    }
    tap(from, now) {
        this.last = { what: 'tap', at: now }; if (now < this.rest) return; const l = this.n[from]; if (l.length && now - l[l.length - 1] > GAP_MS) l.length = 0; l.push(now);
        if (l.length >= TAPS) { this.n.sel = []; this.n.stalk = []; this.rest = now + REST_MS; this.o.skin(); }
    }
    tick(now) { if (this.down && !this.fired && now - this.downAt >= HOLD_MS) { this.fired = true; this.n.sel = []; this.n.stalk = []; this.rest = now + REST_MS; this.last = { what: 'hold', at: now }; this.o.hud(); } }
}
/** O seguinte de uma lista, só entre os que o dono deixou na volta (skip: { id: 1 }); com menos de dois, todos. */
function next(list, cur, skip) { let l = list.filter((k) => !(skip || {})[k]); if (l.length < 2) l = list; const i = list.indexOf(cur); for (let n = 1; n <= list.length; n++) { const k = list[(i + n + list.length) % list.length]; if (l.indexOf(k) >= 0) return k; } return cur; }
module.exports = { Bc, next, TAPS, GAP_MS, HOLD_MS, TAP_MS };
