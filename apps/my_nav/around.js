// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Nuno Dias (My Nav)
'use strict';
/**
 * O que está à volta do My Nav no quadrante, lido do estado do cluster-render (o mesmo texto para todas as apps):
 *   a BMW    algo que não conhecemos num lugar do centro (o aviso do cinto é aí): abre-se uma janela ao centro; noutro lugar: tudo o que é nosso sai do painel;
 *            a imagem da condução assistida também (definição assistYield). O HUD tem lugares próprios e cede sozinho
 *   My Dash  se tem uma skin no painel ou o seu HUD: por omissão fica ele, e o mapa aparece na janela da skin (definições withDash, withDashHud)
 * e as duas coisas que só dependem do cluster-render original:
 *   raise(cr)     as nossas camadas do painel ficam por cima das skins (o My Tube fica por cima de nós)
 *   class Shape   o mapa grande recortado pela forma dos mostradores, apagando o resto (o serviço do Cockpit+ recorta-o ele próprio)
 */
/* ---------- a BMW: os lugares e as vistas conhecidas são os do My Dash (apps/my_dash/assist.js) ---------- */
const VIEW = { slot: 0x111, id: 0x1000360 }, OURS = [0x10004f0, 0x1000400, 0x10004f1, 0x10004f8], GONE_MS = 1500, BLIND_MS = 5000, ASK_MS = 400;
const CALM = OURS.concat([0x1000300, 0x1000101, 0x1000310, 0x1000500, 0x1000501, 0x1000351, 0x1000301, 0x1000311, 0x1000312, 0x1000313, VIEW.id]), ALERT = [0x1000314];
const MID = [616, 92, 688, 500];      // a janela ao centro, a mesma do My Dash
const DASH = /^layer \d+ \w+ of (my_dash) on (panel|hud),.*: shown/;
class Around {
    /* ok(): { id: 1 }, as vistas que o condutor, com o carro parado, disse serem normais */
    constructor(log, ok) { this.log = log || { info() {} }; this.ok = ok || (() => ({})); this.up = []; this.said = {}; this.viewAt = this.midAt = this.wideAt = -Infinity; this.rowsAt = null; this.askedAt = null; this.seen = { panel: -Infinity, hud: -Infinity }; }
    /* chamado em cada ciclo: pergunta de 0,4 em 0,4 s */
    ask(cr, now) { if (!cr || !cr.ready || !cr.status || (this.askedAt !== null && now >= this.askedAt && now - this.askedAt < ASK_MS)) return; if (this.rowsAt !== null && (this.askedAt === null || now - this.askedAt > 2000)) this.rowsAt = now; this.askedAt = now; cr.status(); }
    static slots(text) {
        const out = []; String(text || '').split('\n').forEach((l) => { const m = /slot (0x[0-9a-f]+) status \d+:(.*)$/i.exec(l.trim()); if (!m) return; (m[2].match(/0x[0-9a-f]+ class \d+ map \d+/gi) || []).forEach((q) => { const w = q.split(' '); out.push({ slot: parseInt(m[1], 16), id: parseInt(w[0], 16), on: w[4] === '1' || w[4] === '2' }); }); });
        return out;
    }
    feed(text, now) {
        String(text || '').split('\n').forEach((l) => { const m = DASH.exec(l.trim()); if (m) this.seen[m[2]] = now; });
        const rows = Around.slots(text); if (!rows.length) return; this.rowsAt = now;
        const on = rows.filter((r) => r.on && r.slot < 0x300); if (on.some((r) => r.slot === VIEW.slot && r.id === VIEW.id)) this.viewAt = now;
        this.up = on.filter((r) => CALM.indexOf(r.id) < 0); this.up.forEach((r) => { const k = r.id + '@' + r.slot; if (!this.said[k]) { this.said[k] = 1; this.log.info('no quadrante, por conhecer: 0x' + r.id.toString(16) + ' no lugar 0x' + r.slot.toString(16)); } });
        this.list().forEach((r) => { if (r.slot < 0x200) this.midAt = now; else this.wideAt = now; });
    }
    /* as vistas por conhecer que estão agora no quadrante */
    list() { const ok = this.ok() || {}; return this.up.filter((r) => ALERT.indexOf(r.id) >= 0 || !ok[r.id]).map((r) => ({ id: r.id, slot: r.slot, alert: ALERT.indexOf(r.id) >= 0 })); }
    dash(target, now) { return now - this.seen[target] < GONE_MS; }
    /* algo ao centro: a janela que se abre, ou null */
    hole(now) { return this.list().some((r) => r.slot < 0x200) || now - this.midAt < GONE_MS ? MID : null; }
    /* o painel é da BMW: 'aviso' ou 'sem estado' */
    alert(now) { return this.list().some((r) => r.slot >= 0x200) || now - this.wideAt < GONE_MS ? 'aviso' : this.rowsAt !== null && this.askedAt !== null && now - this.askedAt < 2000 && now - this.rowsAt > BLIND_MS ? 'sem estado' : ''; }
    /* porque é que o painel não é nosso agora ('' : é) */
    panel(s, now) { const a = this.alert(now); return a ? 'bmw: ' + a : s.assistYield !== false && now - this.viewAt < GONE_MS ? 'bmw: condução assistida' : s.withDash !== 'nav' && this.dash('panel', now) ? 'my_dash' : ''; }
    hud(s, now) { return s.withDashHud !== 'nav' && this.dash('hud', now) ? 'my_dash' : ''; }
}

/* ---------- por cima das skins ---------- */
const LIFT = 200;
function raise(cr) {
    if (!cr || typeof cr._send !== 'function' || cr._raised) return; cr._raised = true; const send = cr._send;
    cr._send = function (m) { return send.call(this, m && m.op === 'layer' && m.target === 'panel' ? Object.assign({}, m, { klass: 'overlay', z: (m.z || 0) + LIFT }) : m); };
}

/* ---------- a forma dos mostradores ----------
 * A curva é a do Cockpit+ (native/fullview-patch.js, medida no carro dele): meia largura 808 px a y 360, a estreitar para cima e para baixo; topo 86, fundo 606.
 * u_k: degradê em px, margem em px, tudo (1: apaga o painel todo, para se ver o da BMW) */
const SHAPE = `precision highp float;
varying vec2 v_uv;
uniform vec3 u_k;
float smin_(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
void main() {
    vec2 p = v_uv * vec2(1920.0, 720.0); float f = clamp(u_k.x, 12.0, 160.0), ax = abs(p.x - 960.0), halfW, inv;
    if (p.y <= 360.0) { float u = clamp((360.0 - p.y) / 237.0, 0.0, 1.4); halfW = 808.0 + u * (-42.11 + u * (-230.84 + u * (172.68 - 157.64 * u))); inv = clamp(0.9935 + u * (-0.4654 - 0.1617 * u), 0.25, 1.0); }
    else { float v = clamp((p.y - 360.0) / 239.0, 0.0, 1.4); halfW = 808.0 + v * (-30.44 + v * (-144.06 + 18.44 * v)); inv = clamp(1.0045 + v * (-0.3488 + 0.0061 * v), 0.60, 1.0); }
    float tT = clamp(ax / 560.0, 0.0, 1.4), tB = clamp(ax / 560.0, 0.0, 1.0), fy = clamp(f * 0.85, 12.0, 92.0), fb = clamp(f * 0.85, 12.0, 64.0);
    float nd = -smin_(-((ax - halfW + u_k.y) * inv / f), -((86.0 + 26.0 * tT * tT - p.y + u_k.y) / fy), 0.45); nd = -smin_(-nd, -((p.y - (606.0 - 8.0 * tB * tB) + u_k.y) / fb), 0.45);
    gl_FragColor = vec4(0.0, 0.0, 0.0, max(u_k.z, smoothstep(-1.0, 0.0, nd)));
}
`;
const RUB = { blend_src: 'zero', blend_dst: 'one_minus_src_alpha', blend_src_alpha: 'zero', blend_dst_alpha: 'one_minus_src_alpha' };
class Shape {
    constructor() { this.cr = null; this.ref = 0; this.key = ''; }
    /* o: null, ou { fade, inset, all } */
    set(cr, o) {
        if (cr !== this.cr) { this.cr = cr; this.ref = 0; this.key = ''; } if (!cr) return;
        if (!o) { if (this.ref) { cr.drop(this.ref); this.ref = 0; this.key = ''; } return; }
        if (!this.ref) this.ref = cr.effect(Object.assign({ target: 'panel', klass: 'overlay', z: 0, x: 0, y: 0, w: 1920, h: 720, fs: SHAPE }, RUB));
        const k = [o.fade, o.inset, o.all ? 1 : 0], j = k.join(); if (this.ref && j !== this.key) { this.key = j; cr.uniform(this.ref, 'u_k', k); }
    }
}
/** A janela ao centro por todas as camadas, a do My Dash também; q null fecha-a. Só se envia quando muda. */
function cut(cr, q) { const k = q ? q.join() : ''; if (!cr || !cr.ready || typeof cr._send !== 'function' || (cr._holeKey || '') === k) return; cr._holeKey = k; cr._send(q ? { op: 'cutout', target: 'panel', id: 9, x: q[0], y: q[1], w: q[2], h: q[3] } : { op: 'cutout', target: 'panel', id: 9 }); }
module.exports = { cut, MID, Around, Shape, raise, SHAPE, LIFT, ALERT };
