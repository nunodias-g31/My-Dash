// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os ícones dos assistentes, desenhados por nós (não são os da BMW), no estilo de cada skin do painel e do HUD. Cada ícone é uma lista de traços, pintada aqui
 * (icon_px.js) e enviada uma vez como imagem: o quadrante do G31 não desenhava o shader que isto era.
 *   STYLE[skin] = { car, wheel, road, alert: a família das formas; f: moldura; w: traço; t: acabamento; s: inclinação }      PLACE[skin]: onde ficam por omissão
 *   new Signs(cr, alvo, skin, letras).draw(itens, { brilho, piscar })      itemsOf(view, skin, escolhas, mph) -> itens
 */
const { Layers, row } = require('./scene'), { Canvas } = require('./kit/canvas'), Px = require('./icon_px');
const IDS = ['limit', 'pass', 'drive', 'dist', 'steer', 'lane', 'crash', 'hands', 'check', 'blindL', 'blindR'];
const NAME = { limit: 'Limite de velocidade', pass: 'Proibido ultrapassar', drive: 'ACC, cruise e limitador', dist: 'Distância e carro à frente', steer: 'Assisted Driving', lane: 'Faixa de rodagem', crash: 'Aviso de colisão', hands: 'Mãos no volante', check: 'Check Control', blindL: 'Ângulo morto esquerdo', blindR: 'Ângulo morto direito' };
/* molduras */
const NONE = 0, RING = 1, HEX = 2, ROUND = 3, SLANT = 4, SQUARE = 5, CORNERS = 6, UNDER = 7, DIAMOND = 8, CHEVRON = 9, DISC = 10, DOUBLE = 11;
/* acabamentos */
const SOLID = 0, HOLLOW = 1, CUTS = 2, PIXEL = 3, NEON = 4, LINES = 5;
const S = (car, wheel, road, alert, f, w, t, s) => ({ car, wheel, road, alert, f, w, t: t || 0, s: s || 0 });
const STYLE = {
    b_msport: S('sharp', 'flat', 'track', 'tri', SLANT, 2.3, SOLID, 0.28), b_mroad: S('sharp', 'flat', 'road', 'tri', CHEVRON, 2.0), b_id7: S('soft', 'round', 'road', 'tri', NONE, 1.7), b_neon: S('low', 'round', 'road', 'tri', RING, 1.5, NEON),
    b_pocket: S('box', 'flat', 'track', 'box', SQUARE, 3.0, PIXEL), c_m: S('soft', 'flat', 'road', 'tri', UNDER, 1.9), c_mview: S('soft', 'round', 'dash', 'ring', ROUND, 1.6), c_vector: S('top', 'flat', 'track', 'box', CORNERS, 3.0, HOLLOW),
    c_sport: S('sharp', 'round', 'road', 'tri', HEX, 2.0), c_retro: S('box', 'flat', 'dash', 'box', SQUARE, 2.6, CUTS), costa: S('low', 'round', 'road', 'ring', DISC, 2.0, NEON), apex: S('low', 'flat', 'road', 'tri', RING, 1.9), gt: S('soft', 'round', 'road', 'ring', DOUBLE, 1.4),
    telemetria: S('top', 'flat', 'track', 'box', CORNERS, 1.8, LINES), pista: S('sharp', 'flat', 'road', 'tri', SLANT, 2.6, CUTS, 0.22), carbono: S('box', 'flat', 'track', 'box', ROUND, 2.8, CUTS), hibrido: S('top', 'round', 'dash', 'ring', DISC, 1.8), stealth: S('low', 'round', 'dash', 'tri', NONE, 1.1),
    blade: S('sharp', 'flat', 'track', 'tri', SLANT, 2.6, HOLLOW, 0.36), turbina: S('soft', 'flat', 'road', 'ring', DOUBLE, 2.2), rota: S('top', 'round', 'road', 'tri', DIAMOND, 1.9), mare: S('soft', 'round', 'road', 'tri', DISC, 1.5),
    // HUD: só luz, sem fundos
    ramp: S('low', 'flat', 'road', 'tri', UNDER, 2.0), arc: S('soft', 'round', 'road', 'ring', NONE, 1.9), dial: S('box', 'round', 'track', 'box', RING, 2.1), standard: S('sharp', 'flat', 'road', 'tri', NONE, 2.4), minimal: S('low', 'round', 'dash', 'tri', NONE, 1.5), wings: S('low', 'flat', 'track', 'tri', CHEVRON, 2.3),
    digital: S('box', 'flat', 'track', 'box', SQUARE, 2.4, CUTS), vfd: S('box', 'flat', 'dash', 'box', CORNERS, 2.6, PIXEL), vector: S('sharp', 'flat', 'track', 'tri', HEX, 3.0, HOLLOW), pill: S('soft', 'round', 'dash', 'ring', ROUND, 1.9), led: S('top', 'flat', 'track', 'box', SLANT, 2.6, CUTS, 0.28), laminas: S('sharp', 'flat', 'track', 'tri', SLANT, 2.2, SOLID, 0.42),
    barra: S('soft', 'round', 'dash', 'ring', UNDER, 1.6), escala: S('top', 'round', 'road', 'tri', CORNERS, 1.6), linha: S('low', 'round', 'dash', 'tri', UNDER, 1.2), ponteiro: S('soft', 'flat', 'road', 'ring', RING, 1.7), orbita: S('top', 'round', 'dash', 'ring', DOUBLE, 1.5), arco: S('low', 'flat', 'road', 'ring', RING, 1.3, NEON), turbina_h: S('soft', 'flat', 'road', 'tri', DOUBLE, 2.0, LINES), mare_h: S('soft', 'round', 'road', 'tri', UNDER, 1.3, NEON),
};
/* lugares por omissão, por esta ordem: limite (com a proibição), velocidade programada, distância, direção, faixa, Check Control; depois o tamanho. Fora da câmara, do cinto, do travão de mão e da letra da BMW */
/* os HUD da BCS, com as formas da skin de cada um */
Object.assign(STYLE, { bcs_apex: STYLE.b_msport, bcs_mroad: STYLE.b_mroad, bcs_id7: STYLE.b_id7, bcs_black: STYLE.b_id7, bcs_neon: STYLE.b_neon, bcs_pocket: STYLE.b_pocket, bcs_pink: STYLE.b_mroad });
const rowAt = (x, y, d, z) => ({ at: [0, 1, 2, 3, 4, 5].map((i) => [x + i * d, y]), z }), grid = (x, y, d, c, z) => ({ at: [0, 1, 2, 3, 4, 5].map((i) => [x + (i % c) * d, y + Math.floor(i / c) * Math.round(d * 1.3)]), z });        // (entre filas cabe a velocidade programada)
const PLACE = {
    b_msport: { at: [[1724, 148], [1784, 148], [1724, 214], [1784, 214], [1724, 266], [1784, 266]], z: 46 }, b_mroad: rowAt(484, 104, 44, 40), b_id7: rowAt(216, 498, 54, 46), b_neon: { at: [[654, 400], [654, 470], [654, 540], [1268, 400], [1268, 470], [1268, 540]], z: 50 }, b_pocket: grid(556, 330, 56, 3, 46), c_m: { at: [[276, 118], [336, 118], [396, 118], [276, 188], [336, 188], [396, 188]], z: 48 }, c_mview: rowAt(808, 196, 60, 52),
    c_vector: rowAt(676, 172, 58, 48), c_sport: grid(566, 222, 62, 3, 52), c_retro: rowAt(262, 134, 54, 44), costa: rowAt(140, 170, 60, 50), apex: rowAt(186, 148, 62, 54), gt: rowAt(800, 446, 64, 54), telemetria: rowAt(1270, 160, 56, 46), pista: rowAt(168, 150, 62, 54), carbono: rowAt(300, 126, 54, 44), hibrido: rowAt(176, 154, 62, 52),
    stealth: rowAt(140, 158, 62, 52), blade: rowAt(160, 152, 60, 50), turbina: rowAt(1226, 148, 48, 42), rota: rowAt(172, 154, 60, 50), mare: rowAt(1338, 152, 50, 42),
};
['c_m', 'c_mview', 'c_vector'].forEach((k) => { PLACE[k].blind = { blindL: [62, 322], blindR: [1858, 322] }; });
{ const { PANELS } = require('./panels'); Object.keys(PLACE).forEach((k) => { const p = PANELS[k]; if (p && p.sign) { PLACE[k].at[0] = p.sign.slice(); PLACE[k].sign = 84; } }); }
/* lugares da BMW e do carro, onde nenhum ícone entra: a câmara do condutor, o cinto e o airbag, a letra da caixa, o travão de mão; no HUD, a velocidade e o sinal dela */
const KEEP = { panel: [[725, 0, 1215, 145], [498, 645, 775, 720], [740, 600, 1200, 720], [1326, 630, 1516, 720], [1830, 165, 1920, 285]], hud: [[120, 270, 350, 380]] };
const safe = (hud, x, y, z) => { const h = z / 2; return !KEEP[hud ? 'hud' : 'panel'].some((r) => x + h > r[0] && x - h < r[2] && y + h > r[1] && y - h < r[3]) && x - h >= 0 && y - h >= 0 && x + h <= (hud ? 800 : 1920) && y + h <= (hud ? 480 : 720); };
/* a janela por onde se vê a imagem da BMW (dentro dos 704 x 480 que ela desenha ao centro), e onde passa a estar a velocidade das skins que a têm lá */
/* MID: a janela para algo da BMW que não conhecemos ao centro: mais alta, para apanhar a caixa por cima do mapa */
const WIN = [616, 134, 688, 458], MID = [616, 92, 688, 500], SPEED = { apex: [1322, 214], pista: [1372, 214], carbono: [1322, 262], c_m: [1452, 96], c_sport: [1326, 214], c_retro: [1322, 330], b_msport: [318, 300], b_id7: [1470, 262], b_pocket: [1316, 290], costa: [1314, 246, 300, 206] };
const SLOT = { limit: 0, pass: 0, drive: 1, dist: 2, steer: 3, lane: 4, check: 5 }, HUD_AT = { limit: [620, 148], drive: [661, 148], dist: [620, 200], steer: [661, 200], lane: [620, 246], check: [661, 246], pass: [420, 304] };
/* as cinco com a barra de lado a lado: nada por cima dela */
const HUD_BAND = { limit: [372, 306], pass: [416, 306], check: [372, 262], drive: [620, 196], dist: [661, 196], steer: [620, 250], lane: [661, 250] }, BANDS = ['led', 'laminas', 'barra', 'escala', 'linha', 'mare'];
/* os avisos e o ângulo morto, maiores e em sítios fixos: [x, y, quanto maiores] */
const BIG = { crash: [960, 268, 2.0], hands: [960, 268, 2.0], blindL: [86, 470, 1.25], blindR: [1834, 470, 1.25] }, BIG_HUD = { crash: [400, 214, 2.0], hands: [400, 214, 2.0], blindL: [142, 236, 1], blindR: [661, 304, 1] };
/* o que as skins do BCS CLUSTER têm aberto: o sinal é o da própria BMW */
const BMW_SIGN = /^b_/;

/* ---------- as formas: traços num quadrado de -24 a 24 ---------- */
const seg = (a, b, c, d, w, tone) => [1, a, b, c, d, w || 1, tone || 0, 0], arc = (x, y, r, mid, half, w, tone) => [2, x, y, r, mid, w || 1, tone || 0, half], box = (x, y, hw, hh, r, tone) => [3, x, y, hw, hh, 1, tone || 0, r || 0];
const line = (p, w, tone) => p.slice(1).map((q, i) => seg(p[i][0], p[i][1], q[0], q[1], w, tone)), PI = Math.PI;
const move = (l, k, x, y) => l.map((q) => { const o = q.slice(); if (o[0] === 1) { o[1] = o[1] * k + x; o[2] = o[2] * k + y; o[3] = o[3] * k + x; o[4] = o[4] * k + y; } else if (o[0] === 2) { o[1] = o[1] * k + x; o[2] = o[2] * k + y; o[3] *= k; } else { o[1] = o[1] * k + x; o[2] = o[2] * k + y; o[3] *= k; o[4] *= k; o[7] *= k; } return o; });
const CAR = {
    sharp: line([[-12, 7], [-12, 0], [-7, -8], [7, -8], [12, 0], [12, 7], [-12, 7]]).concat([seg(-8, 1, -5, 2), seg(8, 1, 5, 2)]),
    soft: [arc(0, 0, 9, 0, 1.25), box(0, 4, 12, 4, 3), seg(-7, 9, -7, 10, 1.6), seg(7, 9, 7, 10, 1.6)],
    low: line([[-13, 6], [-13, 1], [-8, -5], [8, -5], [13, 1], [13, 6]]).concat([seg(-9, 6, 9, 6)]),
    top: [box(0, 0, 6.5, 12, 4), seg(-5, -4, 5, -4), seg(-4.5, 6, 4.5, 6)],
    box: [box(0, 3.5, 12, 4.5, 0), box(0, -4.5, 8, 3.5, 0), box(-7.5, 10, 1.6, 1.4, 0), box(7.5, 10, 1.6, 1.4, 0)],
};
const WHEEL = {
    round: [arc(0, 0, 14, 0, PI), seg(-13, 0, -4, 1), seg(13, 0, 4, 1), seg(0, 5, 0, 13), arc(0, 1, 3.4, 0, PI)],
    flat: [arc(0, 0, 14, 0, 2.45), seg(-9, 11, 9, 11), seg(-13, -1, -4, 1), seg(13, -1, 4, 1), box(0, 2, 4, 2.6, 1.5), seg(-3, 5, -5, 11), seg(3, 5, 5, 11)],
    box: [box(0, 0, 13, 12, 0), seg(-12, 1, -4, 1), seg(12, 1, 4, 1), box(0, 1, 3, 3, 0)],
};
const ROAD = { road: [seg(-6, -15, -16, 15, 1.1), seg(6, -15, 16, 15, 1.1)], track: [seg(-15, -15, -15, 15, 1.3), seg(15, -15, 15, 15, 1.3)], dash: [seg(-7, -15, -9, -7), seg(-11, -1, -13, 5), seg(-14, 10, -15, 15), seg(7, -15, 9, -7), seg(11, -1, 13, 5), seg(14, 10, 15, 15)] };
const MARK = [seg(0, -6, 0, 3, 1.3), seg(0, 8.5, 0, 9, 1.5)];
const ALERT = { tri: line([[0, -14], [15, 12], [-15, 12], [0, -14]]).concat(MARK), ring: [arc(0, 0, 14.5, 0, PI)].concat(move(MARK, 1, 0, -1)), box: [box(0, 0, 13, 13, 1)].concat(move(MARK, 1, 0, -1)) };
/* as barras da distância: as escolhidas acesas, as outras apagadas (tom 1) */
const bars = (n, pix) => [0, 1, 2, 3].map((i) => seg(-5 - i * 2.6, 3 + i * 4.6, 5 + i * 2.6, 3 + i * 4.6, pix ? 0.9 : 1.1, n === null || i >= 4 - n ? 0 : 1));
function glyph(id, st, x) {
    const c = CAR[st.car], tall = st.car === 'top';
    switch (id) {
    case 'limit': return [arc(0, 0, 19, 0, PI, 1.9)];
    case 'pass': return [arc(0, 0, 19, 0, PI, 1.5)].concat(move(c, tall ? 0.52 : 0.46, -7, 0), move(c, tall ? 0.52 : 0.46, 7, 0).map((q) => { q[6] = 2; return q; }));
    case 'drive': return x.kind === 'acc' ? [arc(0, 1, 17, 0, 2.3), seg(11, -10, 16, -15, 1.1)].concat(move(c, 0.62, 0, 3))
        : x.kind === 'lim' ? [arc(0, 1, 16, 0, 2.3), seg(0, 2, 8, -6), seg(-7, 14, 7, 14, 1.6), seg(13, -15, 18, -10, 1.3)] : [arc(0, 1, 16, 0, 2.3), seg(0, 2, 8, -6), seg(12, -12, 18, -11), seg(12, -12, 13, -18), seg(12, -12, 18, -18)];
    case 'dist': return (x.car ? move(c, tall ? 0.55 : 0.62, 0, -11) : []).concat(bars(x.bars, st.t === PIXEL));
    case 'steer': return WHEEL[st.wheel];
    case 'lane': return ROAD[st.road].concat(move(c, tall ? 0.56 : 0.5, 0, 4));
    case 'crash': return move(c, tall ? 0.7 : 0.8, 0, 8).concat([seg(0, -18, 0, -9, 1.2), seg(-13, -14, -7, -7, 1.2), seg(13, -14, 7, -7, 1.2)]);
    case 'hands': return move(WHEEL[st.wheel], 0.86, 0, -2).concat([arc(-13, -2, 6, -PI / 2, 1.1, 1.9), arc(13, -2, 6, PI / 2, 1.1, 1.9)]);
    case 'check': return ALERT[st.alert];
    default: { const k = id === 'blindL' ? -1 : 1; return move(CAR.top, 0.95, k * 8, 0).concat([arc(k * 2, 4, 11, -k * PI * 0.62, 0.5), arc(k * 2, 4, 17, -k * PI * 0.62, 0.5)]); }
    }
}

/* a dimensão do desenho dentro da moldura */
const INSIDE = [1, 0.68, 0.74, 0.80, 0.74, 0.80, 0.84, 0.86, 0.54, 0.70, 0.72, 0.62];
const COLOURS = { verde: [0.22, 0.88, 0.40], branco: [0.95, 0.97, 1], cinza: [0.60, 0.65, 0.72], azul: [0.24, 0.66, 1], ciano: [0.20, 0.92, 0.92], ambar: [1, 0.70, 0.12], laranja: [1, 0.45, 0.12], vermelho: [1, 0.20, 0.20], violeta: [0.72, 0.48, 1], rosa: [1, 0.36, 0.66], tinta: [0.035, 0.184, 0.043] };
const DEF = { on: 'verde', wait: 'cinza', warn: 'ambar', alarm: 'vermelho' };
/** Com a janela da BMW aberta: só os que ficam de fora dela. */
const outside = (i) => { const h = i.z / 2 + 4; return i.x + h < WIN[0] || i.x - h > WIN[0] + WIN[2] || i.y + h < WIN[1] || i.y - h > WIN[1] + WIN[3]; };
/** O que se desenha agora. pick: as escolhas desta skin { id: { off, z, x, y, c } }; hud: no HUD. */
function itemsOf(v, skin, pick, hud, o) {
    const out = [], st = STYLE[hud && STYLE[skin + '_h'] ? skin + '_h' : skin] || STYLE.minimal, pl = PLACE[skin] || PLACE.apex, P = pick || {}, lcd = skin === 'b_pocket', kmh = (n) => Math.round(o && o.mph ? n * 0.621371 : n);
    const add = (id, state, x) => {
        const q = P[id] || {}; if (q.off) return; const big = (hud ? BIG_HUD : BIG)[id], at = (!hud && pl.blind && pl.blind[id]) || big || (o && o.at && o.at[id]) || (hud ? (BANDS.indexOf(skin) >= 0 ? HUD_BAND : HUD_AT)[id] : pl.at[SLOT[id]]); let z = (hud ? 36 : pl.z) * (big ? big[2] : 1) * (q.z || 100) / 100; const warn = state === 'warn' || state === 'alarm';
        if (id === 'limit' || id === 'pass') { if (!hud && pl.sign) { z = pl.sign * (q.z || 100) / 100; } }
        let X = at[0] + (q.x || 0), Y = at[1] + (q.y || 0); if (!safe(hud, X, Y, z)) { X = at[0]; Y = at[1]; }
        const c = lcd ? COLOURS.tinta : id === 'limit' || id === 'pass' ? COLOURS.vermelho : warn ? COLOURS[DEF[state]] : COLOURS[state === 'on' && q.c || DEF[state]];
        out.push(Object.assign({ id, state, st, x: X, y: Y, z: Math.round(z), c, lcd }, x));
    };
    if (v.limit !== null && !(o && o.noSign)) add('limit', v.over ? 'warn' : 'on', { num: String(kmh(v.limit)) });
    if (v.pass && !(o && o.noSign)) add('pass', 'on', hud ? {} : { side: pl.sign ? 1 : -1 });
    if (v.drive) add('drive', v.drive.state, { kind: v.drive.kind, set: v.drive.set === null ? '' : String(kmh(v.drive.set)) });
    if (v.dist) add('dist', v.dist.state, { bars: v.dist.bars, car: v.dist.car });
    ['steer', 'lane', 'crash', 'hands'].forEach((id) => { if (v[id]) add(id, v[id]); });
    if (v.check.n) add('check', 'warn'); if (v.blind.left) add('blindL', v.blind.left === 'acute' ? 'alarm' : 'warn'); if (v.blind.right) add('blindR', v.blind.right === 'acute' ? 'alarm' : 'warn');
    return out;
}
class Signs {
    constructor(cr, target, skin, o) { this.cr = cr; this.target = target; this.skin = skin; this.z = (o && o.z) || 80; this.dark = target === 'panel'; this.on = {}; this.waitTo = 0;
        // recusada (memória do serviço cheia, por exemplo a meio de uma troca de skin): tenta-se outra vez daí a pouco
        this.no = (op, ref) => { const k = op === 'layer' && Object.keys(this.on).filter((n) => this.on[n].ref === ref)[0]; if (k) { delete this.on[k]; this.waitTo = Date.now() + 2000; } }; if (cr.on) cr.on('refused', this.no); }
    lose(k) { const q = this.on[k]; if (q) { this.cr.drop(q.ref); delete this.on[k]; } }
    draw(list, al, blink) {
        const H = this.target === 'hud' ? 480 : 720, W = this.target === 'hud' ? 800 : 1920, now = {}; list.forEach((i) => { now[i.id] = 1; }); Object.keys(this.on).forEach((k) => { if (!now[k]) this.lose(k); });
        list.forEach((i) => {
            const x = Math.max(0, Math.min(W - i.z, Math.round(i.x - i.z / 2 + (i.side ? i.side * i.z * (i.side < 0 ? 0.70 : 0.88) : 0)))), y = Math.max(0, Math.min(H - i.z, Math.round(i.y - i.z / 2 + (i.side ? i.z * 0.42 : 0)))), z = i.side ? Math.round(i.z * 0.66) : i.z;
            const st = i.st, sign = i.id === 'limit' || i.id === 'pass', big = BIG[i.id], f = sign ? 12 : st.f, num = i.num || i.set || '', h = num && !sign ? Math.ceil(z * 1.42) : z, place = [x, y, z, h].join(), look = [i.id, st.f, st.w, st.t, st.s, i.c, i.kind, i.bars, i.car, num, i.state === 'wait', i.lcd].join('|');
            let q = this.on[i.id]; if (q && q.place !== place) { this.lose(i.id); q = null; }
            if (!q && Date.now() < this.waitTo) return;
            if (!q) { q = this.on[i.id] = { place, look: '', al: null, ref: this.cr.image({ target: this.target, klass: 'overlay', z: this.z + (i.side ? 2 : 0), x, y, w: z, h, iw: z, ih: h, fps: 10, sampling: 'bilinear' }) }; if (!q.ref) { delete this.on[i.id]; return; } }
            if (q.look !== look) {
                q.look = look; const bg = i.lcd ? [0.757, 0.926, 0.215, 1] : [0.02, 0.022, 0.028, !this.dark ? 0 : big ? 0.86 : sign ? 0.72 : f === DISC ? 0.82 : f ? 0.55 : 0];
                const cv = Px.raster(Canvas, { z, h, glyph: glyph(i.id, st, i), f, w: sign ? Math.max(1.8, st.w) : st.w, t: sign && st.t !== PIXEL && st.t !== CUTS ? 0 : st.t, s: sign ? 0 : st.s, k: sign ? 1.12 : (INSIDE[f] || 1) * (f ? 1.08 : 1.05), c: i.c, c2: i.lcd ? i.c : [0.96, 0.97, 1], bg });
                // o número: dentro do sinal, ou por baixo do ícone da velocidade programada
                if (num) { const c = i.lcd ? i.c : sign ? [0.97, 0.98, 1] : i.state === 'wait' ? COLOURS.cinza : [0.95, 0.97, 1], size = z * (sign ? (num.length > 2 ? 0.40 : 0.48) : 0.40); cv.text(num, z / 2, sign ? z / 2 + size * 0.36 : z * 1.36, size, '#' + c.map((n) => ('0' + Math.round(n * 255).toString(16)).slice(-2)).join(''), { align: 'center', font: 'bold' }); }
                this.cr.pixels(q.ref, null, Buffer.from(cv.d.buffer, cv.d.byteOffset, cv.d.length));
            }
            const a = Math.round(al * (i.state === 'alarm' && !blink ? 0.25 : 1) * 50) / 50; if (a !== q.al) { q.al = a; this.cr.set(q.ref, { opacity: a }); }
        });
    }
    drop() { if (this.cr.removeListener) this.cr.removeListener('refused', this.no); Object.keys(this.on).forEach((k) => this.lose(k)); }
}
/* a moldura da janela da BMW, com a cor da skin, e a velocidade ao lado */
const FRAME = `precision highp float;
varying vec2 v_uv;
uniform vec2 u_size;
uniform vec3 u_c;
uniform vec4 u_m;
void main() { vec2 p = v_uv * u_size, h = u_size * 0.5 - 7.0, q = abs(p - u_size * 0.5) - h + u_m.x; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_m.x, l = 1.0 - smoothstep(0.0, 1.2, abs(d) - 0.8), g = 0.35 * exp(-abs(d) / 4.0), b = (1.0 - smoothstep(-0.5, 0.5, d)) * u_m.z; gl_FragColor = vec4(mix(vec3(0.01, 0.012, 0.016), u_c, max(l, g)), max(b, max(l, g)) * u_m.w); }
`;
class Window extends Layers {
    constructor(cr, skin, rect) {
        super(cr, 'panel'); this.rect = rect || WIN; this.klass = 'overlay'; this.z = 78; this.tz = 79; this.at = SPEED[skin]; this.wh = this.at && this.at[2] ? this.at.slice(2) : [236, 132]; const r = this.rect; this.effect('f', { x: r[0] - 8, y: r[1] - 8, w: r[2] + 16, h: r[3] + 16 }, this.z, FRAME); this.u('f', 'u_size', [r[2] + 16, r[3] + 16]);
        if (this.at) { this.sheet(require('./font_hud')); this.effect('p', { x: this.at[0], y: this.at[1], w: this.wh[0], h: this.wh[1] }, this.z, FRAME); this.u('p', 'u_size', this.wh); }
    }
    draw(accent, al, speed, unit) {
        this.u('f', 'u_c', accent); this.u('f', 'u_m', [10, 0, 0, al]); if (!this.at) return;
        this.u('p', 'u_c', accent); this.u('p', 'u_m', [14, 0, 0.94, al]); const x = this.at[0], y = this.at[1];
        const k = this.wh[0] / 236, b = y + this.wh[1] / 2 + 22 * k; this.put('v', [x, y, this.wh[0], this.wh[1]], [row(this.F, String(speed).split('').map((c) => 'B' + c), x + 156 * k, b, 1, 0, 1.15 * k), row(this.F, [unit], x + 166 * k, b, 0, 0, k)], al, accent);
    }
}
/* tudo ligado, para escolher lugares e cores com o carro parado */
const sample = { limit: 90, over: false, pass: true, drive: { kind: 'acc', state: 'on', set: 90 }, dist: { bars: 3, car: true, state: 'on' }, steer: 'on', lane: 'on', crash: null, hands: 'warn', check: { n: 1 }, blind: { left: 'warn', right: 'warn' } };
module.exports = { outside, sample, Window, WIN, MID, SPEED, KEEP, safe, Signs, itemsOf, glyph, STYLE, PLACE, COLOURS, DEF, IDS, NAME, BIG, BIG_HUD, HUD_AT, SLOT, BMW_SIGN, INSIDE };
