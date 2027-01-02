'use strict';
/* Provas do My Nav, sem carro: node apps/my_nav/test/test_my_nav.js   (Node 8.16.2 e mais novos) */
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), net = require('net');
const A = path.join(__dirname, '..'), Module = require('module'), find = Module._resolveFilename;
/* no carro o kit está em kit/, aqui em kit/runtime/ */
Module._resolveFilename = function (r) { const a = Array.from(arguments); if (/^\.\/kit\//.test(r)) a[0] = path.join(A, 'kit', 'runtime', r.slice(6)); return find.apply(this, a); };
const Place = require('../place'), { Around, Shape, raise, SHAPE, LIFT, MID, cut } = require('../around'), { WORDS, ABOUT } = require('../words');
const tests = [], test = (n, f) => tests.push([n, f]), S = (txt) => 'slot ' + txt, T0 = 1000000;
const ok = S('0x203 status 2: 0x10004f8 class 0 map 1'), dash = 'layer 12 effect of my_dash on panel, overlay z 0: shown', dashH = 'layer 3 image of my_dash on hud, overlay z 0: shown';

test('a BMW primeiro: cinto, janela desconhecida, assistência, e o silêncio', () => {
    const a = new Around(null, () => ({})); a.askedAt = T0; a.feed(ok, T0); assert.strictEqual(a.panel({}, T0), '');
    a.feed(ok + '\n' + S('0x103 status 2: 0x1000314 class 0 map 1'), T0); assert.deepStrictEqual(a.hole(T0), MID, 'o cinto abre o centro'); assert.strictEqual(a.panel({}, T0), ''); assert.strictEqual(a.hud({}, T0), ''); a.feed(ok, T0 + 400); assert(a.hole(T0 + 1000), 'um aviso não pisca'); assert.strictEqual(a.hole(T0 + 2000), null);
    a.feed(ok + '\n' + S('0x202 status 2: 0x1000998 class 0 map 1'), T0 + 3000); a.askedAt = T0 + 3000; assert(/^bmw/.test(a.panel({}, T0 + 3000)), 'fora do centro sai o painel'); assert.strictEqual(a.hud({}, T0 + 3000), '', 'o HUD fica'); ['0x1000312', '0x1000301'].forEach((id) => { const n = new Around(null); n.askedAt = T0; n.feed(S('0x105 status 2: ' + id + ' class 0 map 1'), T0); assert.strictEqual(n.hole(T0), null); });
    const out = [], cr = { ready: true, _send: (m) => out.push(m) }; cut(cr, null); cut(cr, MID); cut(cr, MID); cut(cr, null); assert.deepStrictEqual(out.map((m) => [m.op, m.w]), [['cutout', MID[2]], ['cutout', undefined]]);
    const b = new Around(null, () => ({ [0x1000999]: 1, [0x1000314]: 1 })); b.askedAt = T0; b.feed(S('0x111 status 2: 0x1000999 class 0 map 1'), T0); assert.strictEqual(b.hole(T0), null, 'vista que o condutor disse ser normal'); b.feed(S('0x111 status 2: 0x1000314 class 0 map 1'), T0); assert(b.hole(T0), 'o aviso do cinto nunca se aceita');
    const c = new Around(null); c.askedAt = T0; c.feed(S('0x111 status 2: 0x1000360 class 0 map 1'), T0); assert(/assistida/.test(c.panel({}, T0))); assert.strictEqual(c.panel({ assistYield: false }, T0), '');
    const d = new Around(null); d.askedAt = T0; d.feed(ok, T0); d.askedAt = T0 + 6000; assert(/sem estado/.test(d.panel({}, T0 + 6000)));
});
test('com o My Dash: fica a skin, a não ser que o condutor diga o contrário; e um aviso ganha sempre', () => {
    const a = new Around(null); a.askedAt = T0; a.feed(ok + '\n' + dash, T0); assert.strictEqual(a.panel({}, T0), 'my_dash'); assert.strictEqual(a.hud({}, T0), ''); assert.strictEqual(a.panel({ withDash: 'nav' }, T0), ''); assert.strictEqual(a.panel({}, T0 + 5000) === 'my_dash', false);
    a.feed(ok + '\n' + dashH, T0 + 9000); a.askedAt = T0 + 9000; assert.strictEqual(a.hud({}, T0 + 9000), 'my_dash'); assert.strictEqual(a.hud({ withDashHud: 'nav' }, T0 + 9000), '');
    a.feed(dash + '\n' + S('0x103 status 2: 0x1000314 class 0 map 1'), T0 + 9100); assert(a.hole(T0 + 9100));
});
test('por cima das skins e por baixo do My Tube; o HUD não muda', () => { const out = [], cr = { _send(m) { out.push(m); } }; raise(cr); raise(cr); cr._send({ op: 'layer', target: 'panel', z: 12, klass: 'content' }); cr._send({ op: 'layer', target: 'hud', z: 12 }); assert.deepStrictEqual([out[0].z, out[0].klass, out[1].z], [12 + LIFT, 'overlay', 12]); assert(LIFT > 95 && LIFT + 30 < 998); });
test('o recorte: apaga, não pinta, e fica uma só camada', () => {
    const out = [], cr = { effect: (o) => { out.push(o); return 7; }, uniform: (r, n, v) => out.push(v), drop: (r) => out.push('fora ' + r) }, s = new Shape(); s.set(cr, { fade: 36, inset: 24, all: false }); s.set(cr, { fade: 36, inset: 24, all: false }); s.set(cr, { fade: 36, inset: 24, all: true }); s.set(cr, null); s.set(cr, null);
    assert.strictEqual(out.length, 4); assert.strictEqual(out[0].blend_src, 'zero'); assert.strictEqual(out[0].blend_dst, 'one_minus_src_alpha'); assert.deepStrictEqual(out[2], [36, 24, 1]); assert(/gl_FragColor = vec4\(0\.0, 0\.0, 0\.0/.test(SHAPE));
});
test('cada texto e cada ícone: lugar, tamanho, limites', () => {
    const ids = Place.PARTS.map((p) => p.id); assert.strictEqual(new Set(ids).size, ids.length); Place.PARTS.forEach((p) => { assert(p.name[0] && p.name[1], p.id); assert(Place.home(p.id, null).w > 0, p.id); assert(!p.of || Place.BY[p.of], p.id); });
    Place.PARTS.forEach((p) => [[-9999, -9999, 200], [9999, 9999, 200], [9999, -9999, 50]].forEach((q) => { const r = Place.moved(Place.home(p.id, null), Place.read({ [p.id]: { x: q[0], y: q[1], z: q[2] } }, p.id), p.c, p.target), Z = Place.SIZE[p.target]; assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= Z[0] && r.y + r.h <= Z[1], p.id + ' sai do ecrã'); }));
    assert.strictEqual(Place.read({ turn: { x: 'a', y: null } }, 'turn'), null); assert.strictEqual(Place.read({}, 'turn'), null);
});
test('o lugar escolhido vale para camadas novas, mudadas e que já lá estavam, e a seta cresce à volta dela', () => {
    const sent = [], cr = { ready: true, _send(m) { sent.push(m); } }, p = new Place.Placer(); p.attach(cr); p.follow({ speed: { x: 50, y: -20, z: 100 } });
    p.as('speed', () => cr._send({ op: 'layer', ref: 1, target: 'panel', x: 334, y: 318, w: 296, h: 108 })); assert.deepStrictEqual([sent[0].x, sent[0].y, sent[0].w], [384, 298, 296]); cr._send({ op: 'set', ref: 1, x: 344 }); assert.strictEqual(sent[1].x, 394); cr._send({ op: 'set', ref: 1, visible: 0 }); assert.deepStrictEqual(sent[2], { op: 'set', ref: 1, visible: 0 });
    cr._send({ op: 'layer', ref: 9, target: 'panel', x: 1, y: 2, w: 3, h: 4 }); assert.strictEqual(sent[3].x, 1, 'o que não é de peça nenhuma não se mexe');
    p.follow({}); const back = sent[sent.length - 1]; assert.deepStrictEqual([back.x, back.y], [344, 318]); cr._send({ op: 'layer', ref: 1, target: 'panel', x: 334, y: 318, w: 296, h: 108 }); assert.strictEqual(sent[sent.length - 1].x, 334);
    p.as('turn_arrow', () => cr._send({ op: 'layer', ref: 2, target: 'panel', x: 760, y: 118, w: 400, h: 96 })); const h = Place.home('turn_arrow', { x: 760, y: 118, w: 400, h: 96 }), c = (m) => [m.x + (h.x + h.w / 2 - 760) * m.w / 400, m.y + (h.y + h.h / 2 - 118) * m.h / 96], a = c(sent[sent.length - 1]); p.follow({ turn_arrow: { z: 150 } }); const b = c(sent[sent.length - 1]); assert(Math.abs(a[0] - b[0]) < 3 && Math.abs(a[1] - b[1]) < 3, 'o centro da seta fica'); assert.strictEqual(sent[sent.length - 1].w, 600);
    assert.deepStrictEqual(p.tags('guidance_turn_card'), ['arrow']);
});
test('o que se desenha com uma marca sai noutra imagem, e sem marcas é tudo como era', () => { const c = new Place.TagCanvas(8, 8, ['road']); c.fillRect(0, 0, 2, 2, '#ffffff'); Place.on('road', (cv) => cv.fillRect(4, 4, 2, 2, '#ffffff'))(c); assert.strictEqual(c.d[3], 255); assert.strictEqual(c.d[(4 * 8 + 4) * 4 + 3], 0); assert.strictEqual(c.subs.road[(4 * 8 + 4) * 4 + 3], 255); Place.on('outra', (cv) => cv.fillRect(6, 6, 1, 1, '#ffffff'))(c); assert.strictEqual(c.d[(6 * 8 + 6) * 4 + 3], 255); c.clear(); assert(!c.subs.road.some((v) => v) && !c.d.some((v) => v)); });
test('todas as opções estão em português, e o menu só usa o que existe', () => {
    const pt = JSON.parse(fs.readFileSync(path.join(A, 'kit/runtime/locales/pt.json'), 'utf8')), app = JSON.parse(fs.readFileSync(path.join(A, 'app.json'), 'utf8')), miss = []; app.settings.forEach((s) => { [s.label].concat((s.options || []).map((o) => o[1])).forEach((l) => { if (pt[l] === undefined) miss.push(l); }); }); assert.deepStrictEqual(miss, []);
    const K = new Set(app.settings.map((s) => s.key)), M = require('../menu'), P = require('../phone').NAMES, own = ['part', 'xAxis', 'yAxis', 'zAxis', 'reset', 'resetAll', 'bmwViews', 'aboutRead', 'exportLogs']; Object.keys(M.pages).forEach((p) => M.pages[p].split(' ').forEach((k) => assert(K.has(k) || WORDS[k] || M.pages[k] || P.indexOf(k) >= 0 || own.indexOf(k) >= 0, p + ': ' + k)));
    Object.keys(WORDS).forEach((k) => assert(WORDS[k].length === 2 && WORDS[k][0] && WORDS[k][1], k)); assert.strictEqual(ABOUT.pt.length, ABOUT.en.length); assert(/Hyperionism/.test(ABOUT.pt.join()) && /Robert Nisipeanu/.test(ABOUT.pt.join()));
});
test('nada nosso liga sozinho, não há bloqueios, e o pacote leva a forma do mapa', () => {
    const app = JSON.parse(fs.readFileSync(path.join(A, 'app.json'), 'utf8')); assert.strictEqual(app.settings.find((s) => s.key === 'enabled').default, false); const js = fs.readdirSync(A).filter((f) => /\.js$/.test(f)).map((f) => fs.readFileSync(path.join(A, f), 'utf8')).join('\n'); assert(!/store_lock|bcs_lock|remote lock|activation code/i.test(js));
    const l = JSON.parse(fs.readFileSync(path.join(A, 'cluster-map-layouts.json'), 'utf8')).layouts[0]; assert(l.w % 4 === 0 && l.w <= 1920 && l.h % 2 === 0 && l.h <= 720 && l.safe.x + l.safe.w <= l.w && l.safe.y + l.safe.h <= l.h && l.name === 'wide');
});
test('o telemóvel: aplicar e reiniciar só parado e com confirmação; o resto chega ao serviço', () => new Promise((done, fail) => {
    const D = fs.mkdtempSync(path.join(os.tmpdir(), 'nav')), got = [], R = { ev: 'status', state: 'showing', cluster: 1, hud: 1, hud_state: 'showing', hud_width_pct: 60, hud_x: 0, hud_y: 0, hud_room_x: 99, hud_room_y: 99, hud_keep_shown: 0, turn_card: 'top', turn_card_size_pct: 100, hide_bmw_guidance: 1 }, P = { ev: 'status', state: 'original', carplay: 'ok', aa: { state: 'patched', removable: true, dpi: 160, diskCard: 'shown', densities: [120, 240, 20] } };
    const srv = (f, s) => net.createServer((c) => { c.on('error', () => {}); c.write(JSON.stringify(s) + '\n'); c.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => got.push(JSON.parse(l)))); }).listen(path.join(D, f)), a = srv('r', R), b = srv('p', P); let moving = true;
    const { Phone } = require('../phone'), p = new Phone({ log: { info() {}, warn() {} }, moving: () => moving, paths: { renderPath: path.join(D, 'r'), patchPath: path.join(D, 'p'), pendingPath: path.join(D, 'x'), aaPendingPath: path.join(D, 'y') } }); assert(p.row('phNone')); p.show(true);
    setTimeout(() => { try {
        assert.strictEqual(p.row('phNone'), null); assert(p.row('phCp').off, 'em andamento não'); moving = false; const r = p.row('phCp'); assert(!r.off); assert.strictEqual(r.options[0][0], ''); r.pick(''); assert(!got.some((m) => m.cmd === 'apply')); r.pick('patch'); p.row('phHudMove').pick('left'); p.row('phGuide').run(); p.row('phCard').pick('bottom');
        setTimeout(() => { try { const c = got.map((m) => m.cmd); ['apply', 'hud', 'hud-pos', 'guide', 'turn_card'].forEach((k) => assert(c.indexOf(k) >= 0, k)); p.show(false); a.close(); b.close(); done(); } catch (e) { fail(e); } }, 200);
    } catch (e) { fail(e); } }, 400);
}));
(async () => { let bad = 0; for (const t of tests) { try { await t[1](); console.log('ok   ' + t[0]); } catch (e) { bad++; console.log('FALHA ' + t[0] + '\n  ' + e.stack.split('\n').slice(0, 4).join('\n  ')); } } console.log(bad ? bad + ' falharam' : tests.length + ' provas passam'); process.exit(bad ? 1 : 0); })();
