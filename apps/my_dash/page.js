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

const MODES = [['Ev', 'Electric'], ['Hy', 'Hybrid'], ['Sp', 'Sport'], ['Bc', 'Battery Control']], TABS = ['Painel', 'HUD', 'Valores'];
const pics = {};
/** A miniatura de um painel ("p_") ou HUD ("h_"), desempacotada só quando se mostra. */
function pic(id) {
    if (!(id in pics)) { const t = THUMBS[id]; pics[id] = t && makePicture ? makePicture(t[0], t[1], () => zlib.inflateSync(Buffer.from(t[2], 'base64'))) : null; }
    return pics[id];
}

function start(ctx, app) {
    const { ui, settings, log } = ctx, state = { page: 0, mode: 'Sp', slot: 1 };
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
            const list = panel ? SPEC.panel : SPEC.hud, k = (panel ? 'panel' : 'hud') + state.mode, cols = panel ? 8 : 7, rows = 3, gap = 8, w = (1520 - gap * (cols - 1)) / cols, h = (380 - gap * (rows - 1)) / rows;
            list.forEach((o, i) => tile(cv, t, 40 + (i % cols) * (w + gap), 104 + Math.floor(i / cols) * (h + gap), w, h, o[1], (panel ? 'p_' : 'h_') + o[0], settings.get(k) === o[0], () => set(k, o[0]), k + o[0]));
        } else {
            const names = {}; SPEC.slots.forEach((o) => { names[o[0]] = o[1]; });
            cv.text('Os valores do painel, pela ordem em que aparecem', 40, Y + 26, 22, t.dim);
            for (let i = 1; i <= 8; i++) tile(cv, t, 40 + ((i - 1) % 2) * 262, 96 + Math.floor((i - 1) / 2) * 98, 254, 90, i + '. ' + names[settings.get('slot' + i)], null, state.slot === i, () => { state.slot = i; return render(); }, 's' + i);
            SPEC.slots.forEach((o, i) => tile(cv, t, 590 + (i % 4) * 244, 96 + Math.floor(i / 4) * 56, 236, 49, o[1], null, settings.get('slot' + state.slot) === o[0], () => set('slot' + state.slot, o[0]), 'v' + o[0]));
        }
        cv.text(app.status() || '', 40, 508, 18, t.dim);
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
