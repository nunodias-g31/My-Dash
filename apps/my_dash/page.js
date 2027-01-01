'use strict';
/**
 * A página no ecrã central: escolher o painel e o HUD de cada modo por imagem, e trocar os valores do painel. O resto está em Definições.
 *   start(ctx, app)   app: { status(), moving() }
 */
const zlib = require('zlib');
const G = require('./kit/gauges');
const { withAlpha } = require('./kit/canvas');
const { makePicture } = require('./kit/record');
const SPEC = require('./page_data');
let THUMBS = {};
try { THUMBS = require('./thumbs'); } catch (e) { /* sem imagens: só nomes */ }

const MODES = [['Ev', 'Electric'], ['Hy', 'Hybrid'], ['Sp', 'Sport'], ['Bc', 'Battery Control']], TABS = ['Painel', 'HUD', 'Conteúdo', 'Cores', 'Assistentes'];
const { COLOURS } = require('./hud-draw');
const As = require('./assist_draw'), SIZES = [50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200], AC = [['', 'De origem']].concat(['verde', 'branco', 'azul', 'ciano', 'ambar', 'laranja', 'violeta', 'rosa'].map((c) => [c, { ambar: 'Âmbar' }[c] || c[0].toUpperCase() + c.slice(1)]));
const hex = (c) => '#' + c.map((n) => ('0' + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2)).join('');
const HC = [['hcText', 'Números'], ['hcBar', 'Rotações'], ['hcMid', 'Aviso de passagem'], ['hcRed', 'Zona vermelha'], ['hcLine', 'Escala'], ['hcArrow', 'Setas de redução'], ['hcPeak', 'Pico'], ['hcCold', 'Frio']];
const pics = {};
/** A miniatura de um painel ("p_") ou HUD ("h_"), desempacotada só quando se mostra. */
function pic(id) {
    if (!(id in pics)) { const t = THUMBS[id]; pics[id] = t && makePicture ? makePicture(t[0], t[1], () => zlib.inflateSync(Buffer.from(t[2], 'base64'))) : null; }
    return pics[id];
}

function start(ctx, app) {
    const { ui, settings, log } = ctx, state = { as: 'drive', hud: false, step: 10, note: '', page: 0, mode: 'Sp', slot: 1, part: 'hcText', ct: '1' };
    const set = (k, v) => { settings.set(k, v); return render(); };
    function tile(cv, t, x, y, w, h, name, id, on, run, key) {
        const p = id && cv.picture ? pic(id) : null, S = t.sel || t.accent;
        cv.roundRect(x, y, w, h, 10, on ? withAlpha(S, 0.30) : withAlpha('#ffffff', 0.06));
        if (p) { const iw = w - 6, ih = Math.min(h - 27, iw * p.h / p.w); cv.roundRect(x + 3, y + 3, iw, h - 27, 7, '#000000'); cv.picture(p, x + 3, y + 3 + (h - 27 - ih) / 2, iw, ih, 4); }
        cv.text(name, x + w / 2, p ? y + h - 7 : y + h / 2 + 7, p ? 17 : 21, on ? '#ffffff' : t.text, { align: 'center', font: on ? 'bold' : undefined });
        if (on) cv.strokeRoundRect(x, y, w, h, 10, 2.5, S);
        if (cv.target) cv.target(x, y, w, h, run, key, 10);
    }
    function chip(cv, t, x, y, w, h, label, run, o) {
        const S = t.sel || t.accent;
        cv.roundRect(x, y, w, h, 8, o.primary ? withAlpha(S, 0.85) : withAlpha('#ffffff', 0.08));
        cv.text(label, x + w / 2, y + h / 2 + 7, 20, o.primary ? '#ffffff' : t.text, { align: 'center', font: o.primary ? 'bold' : undefined });
        if (cv.target) cv.target(x, y, w, h, run, o.key, 8);
    }
    function draw(cv, t) {
        cv.clear(t.bg);
        G.frame(cv, t, TABS, state.page, []);
        const panel = state.page === 0, on = panel ? 'panelOn' : 'hudOn', Y = 52;
        if (state.page < 2) {
            chip(cv, t, 40, Y, 190, 40, settings.get(on) ? (panel ? 'Painel ligado' : 'HUD ligado') : (panel ? 'Ligar painel' : 'Ligar HUD'), () => set(on, !settings.get(on)), { key: 'on', primary: !!settings.get(on) });
            MODES.forEach((m, i) => chip(cv, t, 262 + i * 196, Y, 188, 40, m[1], () => { state.mode = m[0]; return render(); }, { key: 'm' + m[0], primary: state.mode === m[0] }));
            chip(cv, t, 1070, Y, 232, 40, settings.get('demoDrive') ? 'Parar demonstração' : 'Demonstração', () => {
                if (!settings.get('demoDrive')) { if (app.moving()) return null; settings.set('demoMode', { Ev: 'ev', Hy: 'hy', Sp: 'sp', Bc: 'bc' }[state.mode]); }
                return set('demoDrive', !settings.get('demoDrive'));
            }, { key: 'demo', primary: !!settings.get('demoDrive') });
            if (panel) chip(cv, t, 1314, Y, 246, 40, 'Ver arranque', () => set('introPlay', true), { key: 'intro' });
            else chip(cv, t, 1314, Y, 246, 40, settings.get('hudTour') ? 'Parar alertas' : 'Mostrar alertas', () => (app.moving() && !settings.get('hudTour') ? null : set('hudTour', !settings.get('hudTour'))), { key: 'tour', primary: !!settings.get('hudTour') });
            const list = panel ? SPEC.panel : SPEC.hud, k = (panel ? 'panel' : 'hud') + state.mode, cols = panel ? 7 : 8, rows = 3, gap = 8, w = (1520 - gap * (cols - 1)) / cols, h = (380 - gap * (rows - 1)) / rows;
            list.forEach((o, i) => tile(cv, t, 40 + (i % cols) * (w + gap), 104 + Math.floor(i / cols) * (h + gap), w, h, o[1], (panel ? 'p_' : 'h_') + o[0], settings.get(k) === o[0], () => set(k, o[0]), k + o[0]));
        } else if (state.page === 2) {
            MODES.forEach((m, i) => chip(cv, t, 40 + i * 196, Y, 188, 40, m[1], () => { state.mode = m[0]; return render(); }, { key: 'm' + m[0], primary: state.mode === m[0] }));
            const id = settings.get('panel' + state.mode), name = (SPEC.panel.find((o) => o[0] === id) || ['', ''])[1];
            if (id[0] === 'b') {
                cv.text(name + ': a página ao centro ou à esquerda. O botão BC do volante passa às que estiverem ligadas.', 40, 132, 21, t.dim);
                SPEC.pages.forEach((o, i) => { const x = 40 + (i % 4) * 384, y = 156 + Math.floor(i / 4) * 160, on = settings.get('tp_' + o[0]) !== false; tile(cv, t, x, y, 372, 92, o[1], null, settings.get('tPage') === o[0], () => { if (!on) settings.set('tp_' + o[0], true); return set('tPage', o[0]); }, 'pg' + o[0]); chip(cv, t, x, y + 98, 372, 40, on ? 'No botão BC' : 'Fora do botão BC', () => set('tp_' + o[0], !on), { key: 'pb' + o[0], primary: on }); });
            } else if (id[0] === 'c' && id[1] === '_') {
                const L = app.slots(id), cur = L.find((q) => q.id === state.ct) || L[0]; if (cur) state.ct = cur.id;
                cv.text(name + (L.length ? ': escolha o lugar e depois o valor.' : ': este tema não tem valores para trocar.'), 40, 132, 21, t.dim);
                L.forEach((q, i) => tile(cv, t, 40 + (i % 2) * 262, 150 + Math.floor(i / 2) * 50, 254, 44, (i + 1) + '. ' + q.name, null, q === cur, () => { state.ct = q.id; return render(); }, 'c' + q.id));
                if (cur) app.sensors().forEach((o, i) => tile(cv, t, 590 + (i % 4) * 244, 150 + Math.floor(i / 4) * 47, 236, 41, o[1], null, cur.sensor === o[0], () => { app.setSlot(id, cur.id, o[0]); return render(); }, 'w' + o[0]));
            } else if (id !== 'off') {
                const names = {}; SPEC.slots.forEach((o) => { names[o[0]] = o[1]; });
                cv.text(name + ': os valores, pela ordem em que aparecem', 40, 132, 21, t.dim);
                for (let i = 1; i <= 8; i++) tile(cv, t, 40 + ((i - 1) % 2) * 262, 150 + Math.floor((i - 1) / 2) * 82, 254, 74, i + '. ' + names[settings.get('slot' + i)], null, state.slot === i, () => { state.slot = i; return render(); }, 's' + i);
                SPEC.slots.forEach((o, i) => tile(cv, t, 590 + (i % 4) * 244, 150 + Math.floor(i / 4) * 47, 236, 41, o[1], null, settings.get('slot' + state.slot) === o[0], () => set('slot' + state.slot, o[0]), 'v' + o[0]));
            } else cv.text('Neste modo está o painel da BMW.', 40, 132, 21, t.dim);
        } else if (state.page === 4) signs(cv, t, Y);
        else {
            cv.text('As cores do HUD, parte a parte. Servem em todos os esquemas; "A do esquema" volta à original.', 40, Y + 26, 21, t.dim);
            HC.forEach((o, i) => { const c = COLOURS[settings.get(o[0])], x = 40 + (i % 2) * 262, y = 100 + Math.floor(i / 2) * 84; tile(cv, t, x, y, 254, 76, o[1], null, state.part === o[0], () => { state.part = o[0]; return render(); }, o[0]); cv.roundRect(x + 14, y + 64, 226, 5, 2, c || withAlpha('#ffffff', 0.18)); });
            SPEC.colours.forEach((o, i) => { const x = 590 + (i % 4) * 244, y = 100 + Math.floor(i / 4) * 84; tile(cv, t, x, y, 236, 76, o[1], null, settings.get(state.part) === o[0], () => set(state.part, o[0]), 'k' + o[0]); if (COLOURS[o[0]]) cv.roundRect(x + 12, y + 20, 30, 36, 6, COLOURS[o[0]]); });
            chip(cv, t, 40, 444, 516, 40, 'Repor todas', () => { HC.forEach((o) => settings.set(o[0], 'auto')); return render(); }, { key: 'reset' });
        }
        cv.text(app.status() || '', 40, 508, 18, t.dim);
    }
    /* Os ícones dos assistentes: por skin do painel ou do HUD, um a um. Só se guarda o que foge do lugar de origem */
    function signs(cv, t, Y) {
        const hud = state.hud, key = hud ? 'asH' : 'asP', of = (hud ? 'hud' : 'panel') + state.mode; let skin = settings.get(of); if (skin === 'same') { const p = settings.get('panel' + state.mode); skin = (require('./motores').LIST[p] || require('./panels').PANELS[p] || {}).hud || 'minimal'; } if (hud && (skin === 'none' || skin === 'off')) skin = 'minimal';
        const all = settings.get(key) || {}, mine = all[skin] || {}, id = state.as, q = mine[id] || {}, name = ((hud ? SPEC.hud : SPEC.panel).find((o) => o[0] === skin) || ['', ''])[1];
        const save = (o) => { const n = Object.assign({}, mine); if (o === null) delete n[id]; else n[id] = Object.assign({}, q, o); const a = Object.assign({}, all); a[skin] = n; if (!Object.keys(n).length) delete a[skin]; settings.set(key, a); if (app.preview) app.preview(); return render(); };
        MODES.forEach((m, i) => chip(cv, t, 40 + i * 158, Y, 150, 40, m[1], () => { state.mode = m[0]; state.note = ''; return render(); }, { key: 'm' + m[0], primary: state.mode === m[0] }));
        chip(cv, t, 686, Y, 130, 40, 'Painel', () => { state.hud = false; state.note = ''; return render(); }, { key: 'pn', primary: !hud }); chip(cv, t, 824, Y, 110, 40, 'HUD', () => { state.hud = true; state.note = ''; return render(); }, { key: 'hd', primary: hud });
        chip(cv, t, 1070, Y, 232, 40, 'Mostrar no ecrã', () => { if (app.preview) app.preview(); return null; }, { key: 'show' }); { const on = hud ? 'asHud' : 'asPanel', is = settings.get(on) !== false; chip(cv, t, 1314, Y, 246, 40, is ? 'Ícones ligados' : 'Ícones desligados', () => set(on, !is), { key: 'aon', primary: is }); }
        if (skin === 'off') { cv.text('Neste modo está o painel da BMW, com os assistentes dela.', 40, 140, 21, t.dim); return; }
        As.IDS.forEach((k, i) => { const off = mine[k] && mine[k].off; tile(cv, t, 40, 104 + i * 34, 300, 30, As.NAME[k] + (off ? ' (escondido)' : ''), null, k === id, () => { state.as = k; state.note = ''; return render(); }, 'a' + k); });
        // onde está cada um, e os lugares onde a BMW manda
        const W = hud ? 800 : 1920, H = hud ? 480 : 720, k = Math.min(700 / W, 262 / H), bx = 360, by = 130, at = (o) => [bx + o[0] * k, by + o[1] * k], full = Object.assign({}, As.sample, { crash: 'warn' });
        cv.text(name + (hud ? ' (HUD)' : ''), bx, 122, 20, t.text); cv.roundRect(bx, by, W * k, H * k, 8, '#050608'); As.KEEP[hud ? 'hud' : 'panel'].forEach((z) => cv.roundRect(bx + z[0] * k, by + z[1] * k, (z[2] - z[0]) * k, (z[3] - z[1]) * k, 3, withAlpha('#ff5040', 0.28)));
        const list = As.itemsOf(full, skin, mine, hud, {}), cur = list.find((i) => i.id === id);
        list.forEach((i) => { const c = at([i.x, i.y]), s = Math.max(9, i.z * k); cv.roundRect(c[0] - s / 2, c[1] - s / 2, s, s, 3, withAlpha(hex(i.lcd ? [0.6, 0.8, 0.2] : i.c), i.id === id ? 1 : 0.45)); if (i.id === id) cv.strokeRoundRect(c[0] - s / 2 - 4, c[1] - s / 2 - 4, s + 8, s + 8, 5, 2.5, '#ffffff'); });
        cv.text(state.note || 'A vermelho: lugares dos avisos da BMW, da câmara e das luzes. Nenhum ícone entra aí.', bx, by + H * k + 26, 17, state.note ? '#ffb020' : t.dim);
        const X = 1090; chip(cv, t, X, 104, 228, 40, q.off ? 'Mostrar este' : 'Esconder este', () => save({ off: q.off ? 0 : 1 }), { key: 'off', primary: !q.off }); chip(cv, t, X + 242, 104, 228, 40, 'Repor este', () => save(null), { key: 'rst' });
        const z = q.z || 100, zi = SIZES.indexOf(z) < 0 ? 5 : SIZES.indexOf(z), step = (n) => { const v = SIZES[Math.max(0, Math.min(SIZES.length - 1, zi + n))]; return move({ z: v }); };
        function move(o) { const n = Object.assign({}, mine); n[id] = Object.assign({}, q, o, { off: 0 }); const i = As.itemsOf(full, skin, n, hud, {}).find((e) => e.id === id), b = As.itemsOf(full, skin, { [id]: {} }, hud, {}).find((e) => e.id === id); if (i && (Math.abs(i.x - b.x - (n[id].x || 0)) > 0.5 || Math.abs(i.y - b.y - (n[id].y || 0)) > 0.5 || !As.safe(hud, i.x, i.y, i.z))) { state.note = 'Aí não pode ser: é lugar de um aviso da BMW, ou fica fora do ecrã.'; return render(); } state.note = ''; return save(o); }
        cv.text('Tamanho', X, 180, 20, t.dim); chip(cv, t, X + 130, 154, 70, 40, '-', () => step(-1), { key: 'z-' }); cv.text(z + ' %', X + 250, 181, 21, t.text, { align: 'center' }); chip(cv, t, X + 300, 154, 70, 40, '+', () => step(1), { key: 'z+' });
        cv.text('Posição', X, 230, 20, t.dim); const go = (dx, dy) => () => move({ x: (q.x || 0) + dx * state.step, y: (q.y || 0) + dy * state.step });
        chip(cv, t, X + 130, 204, 70, 40, '<', go(-1, 0), { key: 'x-' }); chip(cv, t, X + 206, 204, 70, 40, '>', go(1, 0), { key: 'x+' }); chip(cv, t, X + 282, 204, 88, 40, 'Cima', go(0, -1), { key: 'y-' }); chip(cv, t, X + 376, 204, 94, 40, 'Baixo', go(0, 1), { key: 'y+' });
        cv.text('Passo', X, 280, 20, t.dim); [2, 10, 40].forEach((n, i) => chip(cv, t, X + 130 + i * 76, 254, 70, 40, String(n), () => { state.step = n; return render(); }, { key: 'p' + n, primary: state.step === n })); if (cur) cv.text('x ' + Math.round(cur.x) + '  y ' + Math.round(cur.y), X + 376, 281, 19, t.dim);
        const fixed = ['limit', 'pass', 'crash', 'hands', 'check', 'blindL', 'blindR'].indexOf(id) >= 0; cv.text(fixed ? 'Este fica sempre na cor de aviso.' : 'Cor quando está ativo', X, 322, 19, t.dim);
        if (!fixed) AC.forEach((o, i) => { const x = X + (i % 3) * 158, y = 334 + Math.floor(i / 3) * 42; tile(cv, t, x, y, 150, 36, o[1], null, (q.c || '') === o[0], () => save({ c: o[0] || undefined }), 'q' + o[0]); if (o[0]) cv.roundRect(x + 8, y + 9, 18, 18, 4, hex(As.COLOURS[o[0]])); });
        chip(cv, t, X, 468, 228, 36, 'Repor esta skin', () => { const a = Object.assign({}, all); delete a[skin]; settings.set(key, a); return render(); }, { key: 'rsk' });
        chip(cv, t, X + 242, 468, 228, 36, 'Cores e tamanhos em todas', () => { const a = {}, names = (hud ? SPEC.hud : SPEC.panel).map((o) => o[0]).filter((n) => ['off', 'none', 'same'].indexOf(n) < 0); names.forEach((n) => { const was = all[n] || {}, o = {}; As.IDS.forEach((i) => { const m = mine[i] || {}, w = was[i] || {}, e = { x: w.x, y: w.y, z: m.z, c: m.c, off: m.off }; Object.keys(e).forEach((f) => { if (!e[f] || (f === 'z' && e[f] === 100)) delete e[f]; }); if (Object.keys(e).length) o[i] = e; }); if (Object.keys(o).length) a[n] = o; }); settings.set(key, a); return render(); }, { key: 'all' });
    }
    let busy = false, again = false;
    async function render() {
        if (busy) { again = true; return; }
        busy = true;
        try { const cv = ctx.canvas(1600, 520); draw(cv, ctx.theme()); await ui.image('MAIN_GFX', cv); } catch (e) { log.warn('página: ' + (e && e.stack || e)); }
        busy = false; if (again) { again = false; return render(); }
    }
    ctx.onTab((i) => { if (i >= 0 && i < TABS.length) { state.page = i; return render(); } return null; });
    if (ui.onClick) ui.onClick('BTN_PAGE', () => { state.page = (state.page + 1) % TABS.length; return render(); });
    settings.onChange(() => { render(); });
    if (ctx.loop) ctx.loop('MAIN', 4, render);
    return render();
}
module.exports = { start };
