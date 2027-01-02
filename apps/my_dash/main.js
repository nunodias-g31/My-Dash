'use strict';
/**
 * My Dash, a app: o menu no ecrã central. O motor (engine.js) desenha no serviço my-dash-d; aqui só ouve o carro para as páginas do menu, e toma o lugar dele onde o serviço falta (link.js).
 */
const mgu = require('./kit/mgu'), { Slots } = require('./motores'), { Link } = require('./link'), { engine, chosen, options, LAYOUTS } = require('./engine');

/** O que o menu vê: as contas do motor daqui, e do serviço o que só quem desenha sabe. */
function face(link, E, sl) {
    const V = () => (link && link.up && link.view) || null, drive = () => {
        const d = E() && E().drive ? E().drive() : null, v = V(); if (!d || !v) return d;
        return Object.assign({}, d, { hud: Object.assign({}, d.hud, { status: () => v.hud, playing: () => v.playing, lead: () => v.lead }), intake: () => (v.intake === null ? d.intake() : v.intake), clear: () => { d.clear(); link.ask('clear'); }, forget: (k) => { d.forget(k); link.ask('forget', [k]); } });
    };
    return {
        drive, mode: () => (E() ? E().mode() : null), moving: () => !!E() && E().moving(), bc: () => (V() ? V().bc : E() ? E().bc() : null), bmw: () => (V() ? V().bmw : E() ? E().bmw() : { list: [], check: 0 }),
        status: () => (V() ? V().status : !E() ? '' : link && link.idle() ? 'À espera do serviço do My Dash' : E().status()), preview: () => { if (V()) link.ask('preview'); else if (E()) E().preview(); },
        slots: (id) => sl.list(id), setSlot: (a, b, c) => { sl.set(a, b, c); if (V()) link.ask('setSlot', [a, b, c]); }, sensors: () => sl.sensors(),
    };
}
if (require.main === module || !process.env.MYDASH_UNIT) {
    let up = null, link = null; const begin = (ctx) => { if (!up) up = engine(ctx, { idle: () => link.idle() }); };
    mgu.run({
        background(bg) {
            link = new Link(bg, bg.spec.version); link.start();
            // "Ligar com o carro" desligado, e sem serviço: nada até se abrir a app
            const wait = bg.app && String(bg.app.startReason) === 'AUTOSTART' && bg.settings.get('autoStart') === false && !link.there; if (!wait) begin(bg); return up;
        },
        start(ctx) {
            if (!link) { link = new Link(ctx, ctx.spec.version); link.start(); }
            if (ctx.ui && ctx.canvas) { const sl = new Slots(ctx.dataDir, () => (up && !link.up ? up.ct() : null)); require('./menu').start(ctx, face(link, () => up, sl)); }
            if (ctx.ui && ctx.ui.onVisible) ctx.ui.onVisible((n, on) => { if (on) link.open(); }); else link.open();
            if (up) return;
            if (ctx.app && String(ctx.app.startReason) === 'AUTOSTART' && ctx.settings.get('autoStart') === false && ctx.ui && ctx.ui.onVisible) ctx.ui.onVisible((n, on) => { if (on) begin(ctx); }); else begin(ctx);
        },
    });
}
module.exports = { chosen, options, LAYOUTS, face };
