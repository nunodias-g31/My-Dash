// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Nuno Dias (My Nav)
'use strict';
/**
 * O lugar e o tamanho de cada texto e de cada ícone, no painel e no HUD, escolhidos pelo condutor (definição "place": { peça: { x, y, z } }, px e %).
 * Quem desenha não sabe de nada: muda-se na mensagem ao cluster-render, por cima do lugar que o motor lhe der.
 *   PARTS    as peças. of: a peça maior a que pertence (anda com ela); tag: a parte do desenho dela que sai numa imagem à parte, só quando foi mexida
 *   Placer   attach(cr): liga-se a uma ligação; as(peça, fn): o que fn criar é dessa peça; follow(definição): aplica
 *   TagCanvas   um Canvas que separa o que se desenha com cv.tag = 'arrow' | 'dist' | ... em imagens diferentes
 */
const { Canvas } = require('./kit/canvas');
/* [peça, alvo, português, inglês, { layers, slots, c: centro fixo das que têm várias camadas, of, tag }] */
const L = [
    ['turn', 'panel', 'Cartão da manobra', 'Turn card', { layers: ['guidance_turn_card'], kind: 'turn', pos: 'turn_card' }],
    ['turn_arrow', 'panel', 'Manobra: seta', 'Turn: arrow', { of: 'turn', tag: 'arrow' }], ['turn_dist', 'panel', 'Manobra: distância', 'Turn: distance', { of: 'turn', tag: 'dist' }], ['turn_road', 'panel', 'Manobra: rua', 'Turn: road', { of: 'turn', tag: 'road' }],
    ['eta', 'panel', 'Hora de chegada', 'Arrival time', { layers: ['eta_pill'], kind: 'eta', pos: 'eta_pill' }], ['lanes', 'panel', 'Faixas', 'Lanes', { layers: ['cluster_cid_lane'], kind: 'lane', pos: 'cluster_cid_lane' }],
    ['speed', 'panel', 'Velocidade', 'Speed', { layers: ['speed'], kind: 'speed', pos: 'speed_overlay', c: [482, 372] }], ['gear', 'panel', 'Mudança', 'Gear', { layers: ['gear_d', 'gear_badge'], slots: ['gear_d', 'gear_badge'], kind: ['digit', 'gear'], pos: 'gear_d' }],
    ['below', 'panel', 'Valores sob a velocidade', 'Values under the speed', { layers: ['below_speed'], slots: ['below_speed_hero', 'below_speed_unit', 'below_speed_sub'], c: [499, 487] }],
    ['right', 'panel', 'Cartão da direita', 'Right card', { layers: ['rw_backdrop', 'rw_media', 'rw_trip', 'rw_tpms', 'rw_alert', 'rw_aux'], slots: ['trip_hero', 'media_remain'], c: [1512, 348] }],
    ['cleft', 'panel', 'Óleo e água', 'Oil and coolant', { layers: ['corner_left'] }], ['cright', 'panel', 'Canto direito', 'Right corner', { layers: ['corner_right'], slots: ['corner_right_val', 'corner_right_tag'], c: [1865, 679] }],
    ['cabin', 'panel', 'Temperatura do habitáculo', 'Cabin temperature', { layers: ['cabin_temp'] }], ['hv', 'panel', 'Bateria no mostrador', 'Battery on the gauge', { layers: ['hv_soc_gauge'] }], ['brake', 'panel', 'Travagem', 'Braking', { layers: ['brake_rail'], slots: ['brake_rail_num'], c: [1428, 624] }],
    ['h_turn', 'hud', 'HUD: manobra', 'HUD: turn', { layers: ['hud_nav'], kind: 'nav', pos: 'hud_all' }], ['h_arrow', 'hud', 'HUD: seta', 'HUD: arrow', { of: 'h_turn', tag: 'arrow' }], ['h_dist', 'hud', 'HUD: distância', 'HUD: distance', { of: 'h_turn', tag: 'dist' }], ['h_name', 'hud', 'HUD: rua junto à seta', 'HUD: road by the arrow', { of: 'h_turn', tag: 'road' }], ['h_eta', 'hud', 'HUD: chegada', 'HUD: arrival', { of: 'h_turn', tag: 'eta' }],
    ['h_road', 'hud', 'HUD: rua e saída', 'HUD: road and exit', { layers: ['hud_road'], kind: 'road', pos: 'hud_all' }], ['h_lanes', 'hud', 'HUD: faixas', 'HUD: lanes', { layers: ['hud_cid_lane'] }], ['h_junc', 'hud', 'HUD: cruzamento', 'HUD: junction', { layers: ['hud_junction'] }],
    ['h_lead', 'hud', 'HUD: carro da frente', 'HUD: car ahead', { layers: ['hud_headway'] }], ['h_data', 'hud', 'HUD: dados do carro', 'HUD: car data', { layers: ['hud_main'] }], ['h_l1', 'hud', 'HUD: linha 1', 'HUD: line 1', { of: 'h_data', tag: 'l1' }], ['h_l2', 'hud', 'HUD: linha 2', 'HUD: line 2', { of: 'h_data', tag: 'l2' }], ['h_l3', 'hud', 'HUD: linha 3', 'HUD: line 3', { of: 'h_data', tag: 'l3' }],
];
const PARTS = L.map((p) => Object.assign({ id: p[0], target: p[1], name: [p[3], p[2]] }, p[4])), BY = {}, LAYER = {}, SLOT = {}, KIND = {};
PARTS.forEach((p) => { BY[p.id] = p; (p.layers || []).forEach((n) => { LAYER[n] = p.id; }); (p.slots || []).forEach((n) => { SLOT[n] = p.id; }); [].concat(p.kind || []).forEach((k) => { KIND[k] = p.id; }); });
const LIMIT = { panel: [[-1700, 1700], [-700, 700]], hud: [[-560, 560], [-320, 320]], z: [50, 200] }, SIZE = { panel: [1920, 720], hud: [800, 480] };
/* lugares onde nada nosso pode ficar: a letra da caixa e as luzes do cinto e do estacionamento; no HUD, a velocidade da BMW (como no My Dash) */
const KEEP = { panel: [[503, 575, 701, 720], [1326, 640, 1414, 710], [1828, 194, 1916, 282]], hud: [[120, 320, 350, 380]] };
/* onde cada peça está de origem, para o menu a mostrar antes de ela ter aparecido */
const HOME = { turn: [760, 118, 400, 96], turn_arrow: [780, 124, 56, 84], turn_dist: [846, 126, 170, 44], turn_road: [846, 172, 250, 36], eta: [760, 648, 400, 46], lanes: [804, 566, 312, 72], speed: [334, 318, 296, 108], gear: [1461, 650, 26, 56], below: [392, 445, 214, 84], right: [1244, 88, 536, 520], cleft: [8, 643, 116, 66], cright: [1816, 646, 98, 66], cabin: [1488, 654, 51, 50], hv: [1796, 452, 92, 56], brake: [1280, 609, 296, 31],
    h_turn: [412, 140, 268, 194], h_arrow: [440, 196, 90, 90], h_dist: [470, 290, 150, 44], h_name: [420, 142, 250, 30], h_eta: [420, 296, 250, 30], h_road: [132, 100, 544, 38], h_lanes: [426, 342, 248, 52], h_junc: [446, 142, 208, 160], h_lead: [284, 139, 120, 41], h_data: [136, 100, 268, 100], h_l1: [138, 134, 150, 26], h_l2: [138, 158, 150, 20], h_l3: [138, 178, 260, 22] };
/* own: o rectângulo que o motor lhe deu, se já a desenhou (das partes: o da peça maior, com a mesma proporção) */
function home(id, own) {
    const h = HOME[id], p = BY[id], r = { x: h[0], y: h[1], w: h[2], h: h[3] }; if (!own) return r; if (!p.of) return { x: own.x, y: own.y, w: own.w, h: own.h };
    const o = HOME[p.of]; return { x: own.x + (r.x - o[0]) * own.w / o[2], y: own.y + (r.y - o[1]) * own.h / o[3], w: r.w * own.w / o[2], h: r.h * own.h / o[3] };
}
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), clamp = (v, l) => Math.max(l[0], Math.min(l[1], v));
/* { x, y, z } de uma peça, já certo; null: como de origem */
function read(all, id) { const q = all && all[id], p = BY[id]; if (!q || !p) return null; const r = { x: clamp(num(q.x, 0), LIMIT[p.target][0]), y: clamp(num(q.y, 0), LIMIT[p.target][1]), z: clamp(num(q.z, 100), LIMIT.z) / 100 }; return r.x || r.y || r.z !== 1 ? r : null; }
/* um rectângulo movido: cresce à volta de c e fica inteiro no ecrã */
function moved(r, q, c, target) {
    if (!q) return r; const S = SIZE[target], w = Math.min(S[0], Math.max(1, Math.round(r.w * q.z))), h = Math.min(S[1], Math.max(1, Math.round(r.h * q.z))), o = c || [r.x + r.w / 2, r.y + r.h / 2], cx = o[0] + (r.x + r.w / 2 - o[0]) * q.z + q.x, cy = o[1] + (r.y + r.h / 2 - o[1]) * q.z + q.y;
    return { x: Math.max(0, Math.min(S[0] - w, Math.round(cx - w / 2))), y: Math.max(0, Math.min(S[1] - h, Math.round(cy - h / 2))), w, h };
}
const bad = (r, target) => KEEP[target].some((k) => r.x + r.w > k[0] && r.x < k[2] && r.y + r.h > k[1] && r.y < k[3]);

class TagCanvas extends Canvas {
    constructor(w, h, tags) { super(w, h); const base = this.d; this.tag = null; this.subs = {}; tags.forEach((t) => { this.subs[t] = new Uint8Array(base.length); }); Object.defineProperty(this, 'd', { get: () => (this.tag && this.subs[this.tag]) || base }); }
    clear(c) { const was = this.tag; this.tag = null; super.clear(c); this.tag = was; Object.keys(this.subs).forEach((t) => this.subs[t].fill(0)); return this; }
}
/* fn desenha com esta marca (num Canvas normal não muda nada) */
const on = (tag, fn) => function (cv) { const was = cv.tag; cv.tag = tag; try { return fn.apply(null, arguments); } finally { cv.tag = was; } };

class Placer {
    constructor() { this.all = {}; this.key = '{}'; this.cur = null; this.cr = null; this.send = null; this.at = new Map(); this.spot = {}; }
    attach(cr) {
        if (!cr || typeof cr._send !== 'function') return; this.cr = cr; this.at = new Map(); const send = this.send = cr._send, me = this;
        cr._send = function (m) { return send.call(this, me.cr === this && m ? me.out(m) : m); };
    }
    as(part, fn) { const was = this.cur; this.cur = part || was; try { return fn(); } finally { this.cur = was; } }
    get(id) { return read(this.all, id); }
    place(b) {
        const p = BY[b.part], r = { x: b.x, y: b.y, w: b.w, h: b.h }; if (!p.of) return moved(r, this.get(b.part), p.c, p.target);
        // uma parte: a imagem é do tamanho da peça toda, mas o que conta é o bocado onde ela está: cresce à volta dele, e é ele que não sai do ecrã
        const h = home(b.part, b), q = this.get(p.of), a = moved(r, q, null, p.target), k = a.w / r.w, h1 = { x: a.x + (h.x - r.x) * k, y: a.y + (h.y - r.y) * k, w: h.w * k, h: h.h * k }, h2 = moved(h1, this.get(b.part), null, p.target), z = h2.w / h1.w;
        return { x: Math.round(h2.x - (h1.x - a.x) * z), y: Math.round(h2.y - (h1.y - a.y) * z), w: Math.round(a.w * z), h: Math.round(a.h * z) };
    }
    out(m) {
        if (m.op === 'layer' && m.ref) {
            const was = this.at.get(m.ref), part = was ? was.part : this.cur; if (!part || !BY[part] || BY[part].target !== m.target || m.w === undefined) return m;
            const b = { part, x: m.x || 0, y: m.y || 0, w: m.w, h: m.h, size: m.size }; this.at.set(m.ref, b); return this.dress(Object.assign({}, m), b);
        }
        if (m.op === 'set') { const b = this.at.get(m.ref); if (!b) return m; let hit = false; ['x', 'y', 'w', 'h', 'size'].forEach((k) => { if (m[k] !== undefined) { b[k] = m[k]; hit = true; } }); return hit ? this.dress(Object.assign({}, m), b) : m; }
        if (m.op === 'drop') this.at.delete(m.ref);
        return m;
    }
    dress(m, b) { const r = this.place(b); this.spot[b.part] = r; m.x = r.x; m.y = r.y; m.w = r.w; m.h = r.h; if (b.size) m.size = Math.max(1, Math.round(b.size * r.h / b.h)); return m; }
    /* o lugar que o motor deu a uma peça (sem o nosso ajuste), ou null */
    base(id) { let r = null; this.at.forEach((b) => { if (b.part === id && (!r || b.w * b.h > r.w * r.h)) r = b; }); return r; }
    /* novas escolhas: as camadas que já existem mudam de sítio */
    follow(all) { const k = JSON.stringify(all || {}); if (k === this.key) return false; this.key = k; this.all = JSON.parse(k); if (this.cr && this.send && this.cr.ready) this.at.forEach((b, ref) => this.send.call(this.cr, this.dress({ op: 'set', ref }, b))); return true; }
    /* as partes do desenho de uma camada que foram mexidas */
    tags(layer) { const id = LAYER[layer] || layer; return PARTS.filter((p) => p.of === id && this.get(p.id)).map((p) => p.tag); }
}
module.exports = { home, PARTS, BY, LAYER, SLOT, KIND, LIMIT, SIZE, KEEP, read, moved, bad, on, TagCanvas, Placer };
