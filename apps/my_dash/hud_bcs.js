// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os sete HUD do BCS CLUSTER (bcs_hud_designs.js, bcs_hud_scene.js; BCS Automotive Solutions, GPL-3.0-or-later), escolhidos por modo como os outros. Cada um é um desenho feito no próprio HUD,
 * com uma só entrada a mudar com as rotações: quase nada viaja, e por isso são tão suaves. Têm a sua ligação ao cluster-render, à parte do painel.
 * As direções, os piscas e os avisos continuam a ser os nossos (redline.js facade tira só os valores e as luzes dele); com uma direção à vista, a água dá-lhe o lugar, como na BCS.
 *   new BcsHud(ctx)  .tick({ id, now, d, kw, max, electric, moving, redline, shift, top, size, up, turn, hold })   id null: sai
 */
const LIST = { bcs_apex: ['msport', 'Apex'], bcs_mroad: ['mroad', 'M Road'], bcs_id7: ['id7_m', 'ID7 M'], bcs_black: ['black_unit_01', 'Black Unit'], bcs_neon: ['neon_coast', 'Neon Coast'], bcs_pocket: ['pocket_racer', 'Pocket Racer'], bcs_pink: ['anya', 'Pink Racer'] };
/* os nossos ícones por cima do desenho, no meio (a zona deles começa em y 140) */
const ICONS = { limit: [640, 111], drive: [596, 111], dist: [552, 111], steer: [508, 111], lane: [464, 111], check: [420, 111], pass: [376, 111] };
const num = (v) => typeof v === 'number' && isFinite(v);
class BcsHud {
    constructor(log, socket) { this.log = log; this.socket = socket; this.hud = null; this.key = ''; this.at = 0; this.closing = null; }
    drop(now) { const h = this.hud; this.hud = null; this.key = ''; if (!h) return; if (now) { h.close(); return; } h.show(false); if (this.closing) this.closing.close(); this.closing = h; setTimeout(() => { if (this.closing === h) { h.close(); this.closing = null; } }, 600); }
    tick(q) {
        const id = q.id && LIST[q.id] ? LIST[q.id][0] : null, key = id ? [id, q.redline, q.shift, q.size, q.up, q.top, q.max, q.lang].join() : '';
        if (key !== this.key) { this.drop(false); if (!id) return; if (this.closing) return; const { HudScene } = require('./bcs_hud_scene'); this.key = key; this.hud = new HudScene({ theme: id, redline: q.redline, shift: q.shift, size: q.size, move: q.up, top: q.top, kw: q.max, socket: this.socket, log: this.log }); this.hud.on('state', (s) => this.log.info('HUD BCS ' + id + ': ' + s)); this.at = 0; }
        const h = this.hud; if (!h) return; h.electric(q.electric); const v = q.electric ? (num(q.kw) ? q.kw : 0) : num(q.d.rpm) ? q.d.rpm : null;
        if (q.now - this.at >= 200) { this.at = q.now; const t = (c) => (num(c) ? Math.round(q.fahrenheit ? c * 9 / 5 + 32 : c) : null); h.beside(!!q.turn); h.update({ rpm: v, moving: q.moving, gear: q.gear, oil: t(q.d.oil), oilC: num(q.d.oil) ? q.d.oil : null, coolant: t(q.d.coolant), coolantC: num(q.d.coolant) ? q.d.coolant : null, tempUnit: '°' }); h.show(!q.hold, !!q.hold); } else h.rpm(v);
    }
    /* para a linha do menu */
    status() { const h = this.hud; return !h ? '' : h.state === 'shown' ? 'on' : h.state === 'quarantine' ? 'display errors' : h.state === 'connecting' ? 'not running' : 'giving way'; }
}
module.exports = { BcsHud, LIST, ICONS, is: (k) => !!LIST[k], themeOf: (k) => (LIST[k] || [])[0] };
