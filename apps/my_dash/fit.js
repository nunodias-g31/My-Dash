'use strict';
/**
 * O tamanho e o lugar de cada painel, e do mapa dentro dele, para qualquer motor (os nossos, BCS CLUSTER, Cluster Themes).
 * Põe-se no envio do cluster_render_client: as camadas do painel saem esticadas à volta do centro do ecrã e deslocadas; quem as desenha não sabe de nada.
 *   set({ zx, zy, x, y }, mapOwn)   zx, zy: 1 é o tamanho de origem; x, y: píxeis.   mapOwn: o mapa é posto por nós (MapFrame), e o que o tema pedir não se envia
 *   free(fn)                        o que fn criar fica onde está: janelas da BMW, ícones dos assistentes, filme de arranque
 * O que é da BMW não se mexe: com um ajuste, main.js põe um fundo preto por trás e recortes nos lugares verdadeiros.
 */
const { ClusterRender } = require('./cluster_render_client'), { Layers } = require('./scene');
const CX = 960, CY = 360, KINDS = { image: 1, effect: 1, video: 1, mesh: 1 }, ID = { zx: 1, zy: 1, x: 0, y: 0 };
let F = ID, own = false, loose = 0; const clients = new Set(), proto = ClusterRender.prototype, send = proto._send;
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d), same = (a, b) => ['zx', 'zy', 'x', 'y'].every((k) => a[k] === b[k]);
/** Um ponto do desenho no ecrã. */
const point = (x, y, f) => { const g = f || F; return [(x - CX) * g.zx + CX + g.x, (y - CY) * g.zy + CY + g.y]; };
const rect = (r, f) => { const a = point(r[0], r[1], f), b = point(r[0] + r[2], r[1] + r[3], f); return [a[0], a[1], b[0] - a[0], b[1] - a[1]].map(Math.round); };
/** Onde fica uma camada b = { x, y, w, h, sx, sy, px, py, kind }: a escala é à volta do eixo dela. */
function placed(b) {
    if (b.kind === 'mesh') { const w = b.w * F.zy, h = b.h * F.zy, c = point(b.x + b.w / 2, b.y + b.h / 2); return { x: Math.round(c[0] - w / 2), y: Math.round(c[1] - h / 2), w: Math.round(w), h: Math.round(h) }; }
    const px = num(b.px, b.w / 2), py = num(b.py, b.h / 2), c = point(b.x + px, b.y + py); return { x: Math.round(c[0] - px), y: Math.round(c[1] - py), sx: Math.round(num(b.sx, 1) * F.zx * 1e4) / 1e4, sy: Math.round(num(b.sy, 1) * F.zy * 1e4) / 1e4 };
}
/** Um rectângulo ajustado e cortado ao ecrã. */
const inside = (r) => { const q = rect(r), x = Math.max(0, q[0]), y = Math.max(0, q[1]); return [x, y, Math.max(64, Math.min(1920, q[0] + q[2]) - x), Math.max(32, Math.min(720, q[1] + q[3]) - y)]; };
const hostOut = (m) => { const r = rect([m.x, m.y, m.w, m.h]), x = Math.max(0, r[0]), y = Math.max(0, r[1]); return Object.assign({}, m, { x, y, w: Math.max(64, Math.min(1920, r[0] + r[2]) - x), h: Math.max(32, Math.min(720, r[1] + r[3]) - y) }, m.card_w ? { card_x: undefined, card_top: undefined, card_w: undefined, card_bottom: undefined } : {}); };
const plain = () => same(F, ID);
proto._send = function (m) {
    const seen = this._fit || (this._fit = { at: new Map(), host: null });
    if (m.op === 'layer' && KINDS[m.kind] && m.ref && m.target === 'panel') {
        clients.add(this); const b = { kind: m.kind, x: m.x || 0, y: m.y || 0, w: m.w, h: m.h, sx: m.sx, sy: m.sy, px: m.px, py: m.py, free: seen.at.has(m.ref) ? seen.at.get(m.ref).free : loose > 0 }; seen.at.set(m.ref, b);
        if (!b.free && !plain()) m = Object.assign({}, m, placed(b));
    } else if (m.op === 'set' && seen.at.has(m.ref)) {
        const b = seen.at.get(m.ref); let moved = false; ['x', 'y', 'w', 'h', 'sx', 'sy', 'px', 'py'].forEach((k) => { if (m[k] !== undefined) { b[k] = m[k]; moved = true; } });
        if (moved && !b.free && !plain()) m = Object.assign({}, m, placed(b));
    } else if (m.op === 'drop') seen.at.delete(m.ref);
    else if (m.op === 'host' && m.into === 'panel' && !this.fitOwn) { clients.add(this); seen.host = m; if (own) return undefined; if (!plain()) m = hostOut(m); } else if (m.op === 'unhost' && !this.fitOwn) seen.host = null;
    return send.call(this, m);
};
function again() {
    clients.forEach((c) => {
        if (!c.connected && !c.ready) { if (c.closed) clients.delete(c); return; }
        c._fit.at.forEach((b, ref) => { if (b.free) return; const p = placed(b); send.call(c, Object.assign({ op: 'set', ref }, p)); });
        if (c._fit.host) send.call(c, own ? { op: 'unhost', into: 'panel', target: 'map' } : plain() ? c._fit.host : hostOut(c._fit.host));
    });
}
function set(f, mapOwn) { const n = { zx: num(f && f.zx, 1), zy: num(f && f.zy, 1), x: num(f && f.x, 0), y: num(f && f.y, 0) }; if (same(n, F) && !!mapOwn === own) return; F = n; own = !!mapOwn; again(); }
function free(fn) { loose++; try { return fn(); } finally { loose--; } }

/* ---------- o que se guarda por skin (definição fitP) ---------- */
/* os limites do desenho de cada skin, medidos nas imagens do simulador, para "Encher o ecrã" */
const BOX = { apex: [60, 138, 1780, 692], b_id7: [62, 104, 1866, 700], b_mroad: [114, 82, 1906, 710], b_msport: [82, 72, 1870, 710], b_neon: [0, 22, 1920, 708], b_pocket: [0, 0, 1920, 720], blade: [90, 158, 1700, 692], c_m: [76, 48, 1854, 708], c_mview: [2, 14, 1918, 708], c_retro: [126, 142, 1780, 714], c_sport: [78, 90, 1784, 708], c_vector: [36, 20, 1868, 708],
    carbono: [96, 150, 1824, 700], costa: [0, 0, 1920, 720], gt: [140, 130, 1802, 692], hibrido: [110, 136, 1780, 692], pista: [110, 190, 1790, 718], rota: [110, 60, 1800, 694], stealth: [100, 150, 1800, 692], telemetria: [110, 154, 1720, 692], turbina: [110, 118, 1720, 692], mare: [60, 80, 1860, 700] };
/* a janela do mapa dos temas que não desenhamos nós; os que não têm nenhuma recebem-na ao centro */
const MAPS = { b_msport: [430, 160, 700, 400], b_mroad: [434, 152, 1136, 422], b_id7: [1421, 144, 344, 416], b_neon: [668, 76, 584, 304], b_pocket: [700, 300, 520, 290], c_m: [572, 144, 776, 288], c_mview: [660, 110, 600, 500], c_vector: [600, 124, 720, 472], c_sport: [534, 146, 852, 442], c_retro: [660, 210, 600, 340] };
/* a cor a que o mapa se desfaz nas pontas, por cima de um tema que não é preto */
const EDGE = { b_msport: [0.010, 0.085, 0.29], b_mroad: [0.010, 0.065, 0.24], b_neon: [0.13, 0.04, 0.22], b_pocket: [0.757, 0.926, 0.215] };
const LIMIT = { z: [60, 160], x: [-400, 400], y: [-200, 200], m: [30, 250], soft: [0, 220] }, clampTo = (v, l) => Math.max(l[0], Math.min(l[1], v));
/** As definições de uma skin já certas: { on, f: { zx, zy, x, y }, map: null ou { r, soft } }. base: a janela do mapa de origem. */
function read(all, skin, base) {
    const q = (all && all[skin]) || {}, f = { zx: clampTo(num(q.zx, 100), LIMIT.z) / 100, zy: clampTo(num(q.zy, 100), LIMIT.z) / 100, x: clampTo(num(q.x, 0), LIMIT.x), y: clampTo(num(q.y, 0), LIMIT.y) }, b = base || MAPS[skin]; let map = null;
    if (q.map && b) { const k = clampTo(num(q.mw, 100), LIMIT.m) / 100, j = clampTo(num(q.mh, 100), LIMIT.m) / 100, w = Math.max(160, Math.min(1920, b[2] * k)), h = Math.max(96, Math.min(720, b[3] * j)), x = Math.max(0, Math.min(1920 - w, b[0] + b[2] / 2 - w / 2 + num(q.mx, 0))), y = Math.max(0, Math.min(720 - h, b[1] + b[3] / 2 - h / 2 + num(q.my, 0))); map = { r: [x, y, w, h].map(Math.round), soft: clampTo(num(q.ms, 40), LIMIT.soft) }; }
    return { on: !same(f, ID), f, map };
}
/** O ajuste que leva o desenho às margens: igual nos dois sentidos, e até 10 % mais no que sobrar. */
function fill(skin) {
    const b = BOX[skin] || [0, 0, 1920, 720], kx = Math.max(1, 1900 / (b[2] - b[0])), ky = Math.max(1, 712 / (b[3] - b[1])), k = Math.min(kx, ky), even = (v) => Math.floor(clampTo(v * 100, LIMIT.z) / 2) * 2, zx = even(Math.min(kx, k * 1.1)), zy = even(Math.min(ky, k * 1.1));
    return { zx, zy, x: Math.round(-((b[0] + b[2]) / 2 - CX) * zx / 100 / 2) * 2, y: Math.round(-((b[1] + b[3]) / 2 - CY) * zy / 100 / 2) * 2 };
}

/* ---------- o mapa à medida, por cima de um tema de outro motor ---------- */
const FRAME = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec3 u_k;
uniform vec2 u_p;
void main() {
    vec2 p = v_uv * u_size, h = u_size * 0.5, q = abs(p - h) - h + u_p.x; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_p.x;
    gl_FragColor = vec4(u_k, smoothstep(-max(u_p.x, 1.0), 0.0, d) * u_p.y);
}
`;
/** A moldura que desfaz as pontas; o mapa fica logo por baixo dela, por cima do tema (o cluster-render mostra-o por baixo da camada mais baixa do cliente que o pede). */
class MapFrame extends Layers {
    constructor(cr, skin, m) { super(cr, 'panel'); this.klass = 'overlay'; this.skin = skin; this.key = m.r.join() + m.soft; this.live = false; this.a = 0; cr.fitOwn = true; const r = { x: m.r[0], y: m.r[1], w: m.r[2], h: m.r[3] }; free(() => this.effect('m', r, 58, FRAME)); this.u('m', 'u_size', [r.w, r.h]); this.u('m', 'u_k', EDGE[skin] || [0.008, 0.009, 0.012]); this.soft = m.soft; this.u('m', 'u_p', [m.soft, 0]); hostAt(cr, m.r); }
    draw(live, al, dt) { this.a += ((live ? 1 : 0) - this.a) * Math.min(1, dt * 5); this.u('m', 'u_p', [this.soft, this.a * al]); }
    drop() { if (this.cr.ready) this.cr.unhost('map'); this.cr.fitOwn = false; super.drop(); }
}
/** Pede o mapa (1088 x 480) para um rectângulo, cortado para não deformar. */
function hostAt(cr, r) { const k = Math.max(r[2] / 1088, r[3] / 480), sw = Math.max(64, Math.round(r[2] / k)), sh = Math.max(32, Math.round(r[3] / k)); cr.host('panel', { target: 'map', x: r[0], y: r[1], w: r[2], h: r[3], src_x: Math.round((1088 - sw) / 2), src_y: Math.round((480 - sh) / 2), src_w: sw, src_h: sh }); }

/* ---------- o fundo preto por trás de um painel ajustado ---------- */
const BACK = 'precision mediump float;\nvoid main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }\n';
/* os lugares da BMW que continuam à vista por recortes: a letra da caixa, e nos temas do BCS as luzes do cinto e do airbag */
const HOLES = { gear: [1334, 648, 76, 54], gearB: [1372, 653, 138, 67], lamps: [505, 656, 263, 64], sign: [494, 577, 84, 84] };
class Back { constructor(socket) { this.cr = new ClusterRender('my_dash_fundo', socket); free(() => { this.ref = this.cr.effect({ target: 'panel', klass: 'ambient', z: -50, x: 0, y: 0, w: 1920, h: 720, fs: BACK }); }); this.cr.on('refused', () => {}); this.cr.connect(); } close() { this.cr.removeAllListeners(); this.cr.close(); } }
/** Os ícones dos assistentes acompanham a skin, desde que não caiam num lugar da BMW (safe) nem sejam dos grandes, que têm lugar certo. */
const follow = (list, f, safe, fixed) => list.map((i) => { if (fixed[i.id]) return i; const p = point(i.x, i.y, f), z = Math.round(i.z * Math.min(f.zx, f.zy)); return safe(false, p[0], p[1], z) ? Object.assign({}, i, { x: Math.round(p[0]), y: Math.round(p[1]), z }) : i; });
module.exports = { inside, follow, set, free, point, rect, read, fill, MapFrame, hostAt, Back, HOLES, BOX, MAPS, LIMIT, now: () => F };
