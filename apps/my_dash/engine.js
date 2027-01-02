'use strict';
/**
 * O motor do My Dash: lê o carro e desenha o painel e o HUD. Não sabe do ecrã central, e corre num de dois sítios, nunca nos dois:
 *   my-dash-d   o serviço da unidade central (service/dashd.js), ao lado dos da BMW: não abranda nem para quando se sai da app
 *   a app       só onde o serviço não está instalado ou não responde (main.js, link.js)
 * opt.idle(): o motor ouve o carro, para as páginas do menu, e não desenha nada (o outro é que desenha).
 *
 * My Dash: painéis de ecrã inteiro e HUD independente, por modo de condução, com o mapa do telemóvel, direções e arranques animados.
 *   motores.js            os temas do BCS CLUSTER e do Cluster Themes    panels.js  o painel nosso    hud.js, hud-draw.js, redline.js  o HUD do Redline com as nossas skins (hud_skins.js)
 *   boots.js              os arranques          extras.js                        cronómetro, curva, força g, música, festas
 * O painel desenha-se só pelo cluster-render (robertnisipeanu/idrive-apps). Nada é enviado ao carro além de pedidos de leitura, e esses
 * só com as funções que os dizem nas definições. Começa com tudo desligado.
 */
const fs = require('fs'), os = require('os');
const { ClusterRender } = require('./cluster_render_client');
const { Model, Needle, modeOf } = require('./model');
const { Guard } = require('./guard');
const { Data, find } = require('./data');
const { PanelScene, HudGauge, Layers } = require('./scene');
const { PANELS, curtain } = require('./panels'), Fit = require('./fit'), Lang = require('./lang');
const { LIST, Motores, Slots } = require('./motores'), { HybridBadge } = require('./hybrid_badge'), { Electric, PowerTrack, TRACK } = require('./power');
const { Assist, Guard: Bmw, openFor, reason, LINKS } = require('./assist'), As = require('./assist_draw');
const { OURS } = require('./hud-draw'), HudColours = require('./hud_colours'), { Bc, next: nextOf } = require('./bc'), { NAMES: HUD_NAMES } = require('./hud_skins');
const Extras = require('./extras'), HudBcs = require('./hud_bcs');
const Redline = require('./redline'), Film = require('./film');

const Pace = require('./pace');
const BEAT_MS = 1000 / 60, MAP_STATUS = '/run/waze-on-cluster/status.json';
const SOCKET = '/dev/shm/cluster-render/render.sock', BCS_SOCKET = '/dev/shm/bcs-nav-render/render.sock';
const DEMO = [[0, 0], [2, 0], [9, 50], [15, 50], [23, 105], [33, 120], [38, 120], [45, 50], [51, 0], [54, 0]], DEMO_S = 54;
const RATIO = [0, 118, 72, 48, 36, 28, 23, 19, 15.5];      // rpm por km/h em cada mudança, só para a demonstração
const MODE_KEYS = { ev: 'Ev', hy: 'Hy', sp: 'Sp', bc: 'Bc' };
/* Os esquemas do próprio Redline, todos. */
const LAYOUTS = ['standard', 'minimal', 'wings', 'digital', 'vfd', 'vector', 'arc', 'ramp', 'dial', 'pill'];
const there = (f) => { try { fs.statSync(f); return true; } catch (e) { return false; } };
const isNum = (v) => typeof v === 'number' && isFinite(v), BENCH = !!process.env.HUD_CLUSTER_SOCKET;

/** O painel (null: o da BMW) e o HUD (null: o da BMW; 'none': só valores e direções) para o modo. */
function chosen(get, mode) {
    const m = MODE_KEYS[mode] || 'Hy', p = get('panel' + m), known = PANELS[p] || LIST[p] ? p : null;
    const panel = !get('panelOn') ? null : get('calib') ? 'grelha' : known;
    if (!get('hudOn')) return { panel, hud: null };
    const h = get('hud' + m);
    return { panel, hud: h === 'off' ? null : h === 'same' ? (known ? (PANELS[known] || LIST[known]).hud : 'none') : OURS[h] || HudBcs.is(h) || LAYOUTS.indexOf(h) >= 0 ? h : 'none' };
}
function options(get, now) {
    const num = (k, d) => { const v = Number(get(k)); return isFinite(v) ? v : d; };
    return {
        bright: num('pBright', 100) / 100, sign: !!get('sign'), assist: get('asPanel') !== false, strip: !!get('keepStrip'), night: Extras.night(get('night'), now), mph: get('speedUnit') === 'mph', fahrenheit: get('hudTempUnit') === 'f',
        press: get('hudBoostUnit'), power: get('hudPowerUnit'), h12: String(get('hudClockUnit')) === '12', smart: !!get('smartTemps'), warnOil: num('warnOil', 130), warnCoolant: num('warnCoolant', 115), warnBoost: num('warnBoost', 0),
        badge: get('badge') === 'none' ? '' : get('badge'), trail: num('gTrail', 2), slots: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => get('slot' + i)), festa: Extras.festa(get('holiday'), new Date(now)),
    };
}

/* o que uma cópia calada não faz: desenhar, e ouvir o botão BC */
const QUIET = { panelOn: false, hudOn: false, hudTest: false, hudTour: false, bcTaps: false, bcHold: false, asWin: false };
function quietable(settings, idle) {
    const fns = []; let was = idle(); settings.onChange((k, v) => fns.forEach((f) => f(k, idle() && k in QUIET ? QUIET[k] : v)));
    return { settings: { get values() { return settings.values; }, get: (k) => (k in QUIET && idle() ? QUIET[k] : settings.get(k)), set: (k, v, by) => { if (!(idle() && k in QUIET)) settings.set(k, v, by); }, onChange: (f) => { fns.push(f); }, item: (k) => (settings.item ? settings.item(k) : null) },
        /* mudou de papel: quem ouve as definições fica a saber */
        role() { const now = idle(); if (now === was) return; was = now; Object.keys(QUIET).forEach((k) => fns.forEach((f) => f(k, now ? QUIET[k] : settings.get(k)))); } };
}
function engine(ctx0, opt) {
    const idle = (opt && opt.idle) || (() => false), part = quietable(ctx0.settings, idle), ctx = Object.assign({}, ctx0, { settings: part.settings });
    if (!(opt && opt.idle) || (opt && opt.service)) Lang.follow(ctx0.settings);
    /* uma vez: o "Encher o ecrã" das versões até à 0.12.5 levava as skins para debaixo da pala, da câmara e da letra da caixa. O tamanho volta ao certo; o mapa fica como estava */
    if ((ctx.settings.get('fitV') || {}).v !== 2) { const a = ctx.settings.get('fitP') || {}, n = {}; Object.keys(a).forEach((k) => { const q = Object.assign({}, a[k]); ['zx', 'zy', 'x', 'y'].forEach((c) => { delete q[c]; }); if (Object.keys(q).length) n[k] = q; }); ctx.settings.set('fitP', n); ctx.settings.set('fitV', { v: 2 }); ctx.log.info('o tamanho das skins voltou ao de origem'); }
    const { log, settings } = ctx, get = (k) => settings.get(k), model = new Model(), needle = new Needle(), data = new Data(log), gauge = new HudGauge();
    const guard = new Guard(() => (BENCH ? 1e6 : os.uptime()));      // (no simulador não há arranque)
    const media = new Extras.Media(log), drag = new Extras.Drag(ctx.dataDir, log), curve = new Extras.Curve(), trip = new Extras.Trip();
    const seen = {}, first = (what, raw) => { const k = what + JSON.stringify(raw); if (!seen[k] && Object.keys(seen).length < 40) { seen[k] = 1; log.info(what + ': ' + JSON.stringify(raw)); } };
    /* os assistentes da BMW, lidos uma vez para tudo (assist.js), e a guarda que lhes dá passagem */
    const assist = new Assist({ log, signals: ctx.signals, kept: () => get('ccSteps'), keep: (v) => settings.set('ccSteps', v) }), bmw = new Bmw(log, () => get('bmwOk'));
    const WHY = { alarm: 'aviso ao condutor', unsure: 'estado por conhecer', alert: 'aviso BMW fora do centro', blind: 'não se sabe o que está no quadrante', mid: 'algo que não conhecemos, ou o aviso do cinto' };
    let why = '', place = null, away = '', swapAt = 0, openAt = 0;      // (porque é que a BMW tem o lugar; o que o cluster-render diz do nosso painel)
    let asView = null, previewTo = 0, signs = null, hudSigns = null, win = null, open = '', cuts = {}, askAt = 0, rereadAt = 0, asking = {};
    /* de 4 em 4 s: que serviços respondem, e o que dizem agora os que se podem reler. Só leitura, e só com o carro ligado */
    function reread(now) {
        if (now - rereadAt < 4000) return; rereadAt = now; if (guard.drop()) { assist.reset(); return; }
        LINKS.forEach((q) => {
            const s = car.subs[q[0]] && car.subs[q[0]].sub, k = q.join('.'); if (!s || !s.proxy) return; assist.link(q[0], s.available); if (!s.available || asking[k]) return;
            let f = null; try { f = (ctx.signals.loadConfig(q[0]).fields || {})[q[1]]; } catch (e) { /* este carro não o tem */ } if (!f || !f.getter) return;
            const end = () => { asking[k] = false; }; asking[k] = true; s.proxy.getValue(q[1], 3000).then((v) => { end(); assist.reread(q[0], q[1], v, Date.now()); }).catch(end);
        });
    }
    /* o botão BC: a skin seguinte do painel ou do HUD, no modo em que o carro está; 'off' é o original da BMW */
    const bc = new Bc({ log, skin: () => turn('panel', 'bcTaps', 'bcP', ['off'].concat(Object.keys(LIST), Object.keys(PANELS).filter((k) => k !== 'grelha'))), hud: () => turn('hud', 'bcHold', 'bcH', ['off'].concat(HUD_NAMES, Object.keys(HudBcs.LIST), LAYOUTS)) });
    function turn(what, set, skip, list) {
        if (get(set) === false || !get(what + 'On')) return; const k = what + (MODE_KEYS[model.in.mode] || 'Hy'), cur = get(k) === 'same' ? want.hud : get(k), v = nextOf(list, cur, get(skip) || {});
        quick = true; try { settings.set(k, v); } finally { quick = false; } filmDue = false; log.info('botão BC: ' + k + ' = ' + v);
    }
    let quick = false;
    const electric = new Electric(); let elNow = { on: false, kw: 0, max: 80, regenMax: 60 };
    let want = { panel: null, hud: null }, demoNow = null, sample = null, failed = '', shown = null, scene = null, cr = null, closeT = null, said = '', last = Date.now(), lastFull = last;
    const say = (s) => { if (s !== said) { said = s; log.info(s); } };

    const rl = Redline.start(ctx, {
        watches: Redline.merge([bc.watches(), data.watches(), media.watches(), assist.watches(), {
            'de.bmw.infotainment.drivingexcitement.FES': { statusFESVehicleDynamicSwitchHMI: (v) => { const raw = v && v.actualValueModeDrivingExperience, m = modeOf(raw); first('modo', raw); if (m) model.set({ mode: m }); } },
            'de.bmw.infotainment.drivingexcitement.Efficiencytainment2': {
                statusPowerRelativHybrid: (v) => {
                    const d = find(v, 'displayActualValuePowerRelativeDrivingElectric'), r = find(v, 'displayActualValuePowerRelativeRecuperation'), top = Math.max(d || 0, r || 0);
                    if (needle.max === undefined || top > needle.max) { needle.max = top; first('agulha', [d, r]); }
                    const ds = needle.share(d), rs = needle.share(r);
                    model.set({ drive: ds === null ? undefined : ds, regen: rs === null ? undefined : rs });
                },
                statusChargeOfBatteryHybrid: (v) => data.charge(v),
            },
        }]),
        style: () => want.hud || 'none', hidden: () => !want.hud || !!failed, panel: () => (get('panelOn') ? want.panel : null), mode: () => model.in.mode || 'hy', hold: () => guard.hold(), demo: () => demoNow, turn: () => sample, gauge,
        drive: () => ({ ev: 'hybrid', hy: 'hybrid', bc: 'hybrid' }[model.in.mode] || 'sport'), soc: () => data.battery, erange: () => data.electric, percent: () => model.p, electric: () => elNow, wantsIntake: () => get('intakeOn') === true && !!shown,
    });
    const car = rl.car;

    function connect() {
        if (closeT) { clearTimeout(closeT); closeT = null; }
        if (cr) return;
        cr = new ClusterRender('my_dash', process.env.HUD_CLUSTER_SOCKET || SOCKET);
        cr.on('status', (t) => bmw.feed(t, Date.now()));
        cr.on('ready', () => { cuts = {}; log.info('ligada ao cluster-render (' + cr.backend + ')'); });
        cr.on('hosting', (target, ev) => { if (target === 'map' && frame) frame.live = ev.state === 'live'; if (target === 'map' && scene) { scene.live = ev.state === 'live'; log.info('mapa: ' + ev.state + (ev.reason ? ' (' + ev.reason + ')' : '')); } });
        cr.on('quarantine', (r) => { if (!away) log.warn('o cluster-render afastou o My Dash até à próxima ignição: ' + r); away = r || 'sim'; }); cr.on('ready', () => { away = ''; });
        cr.on('target', (t, state, holder, reason_, guide, off) => { if (t === 'panel') { if (!place || place.state !== state || place.off !== off) log.info('o painel no cluster-render: ' + state + (reason_ ? ' (' + reason_ + ')' : '')); place = { state, off }; } });
        cr.on('disconnected', () => log.warn('o cluster-render desligou-se; a tentar de novo'));
        cr.on('refused', (op, ref, reason) => log.warn('recusado: ' + op + ' ' + ref + ': ' + reason));
        cr.on('layer', (ref, state, reason) => { if (state === 'error') { failed = String(reason); log.warn('camada ' + ref + ': ' + reason); } });
        cr.connect();
    }
    const ext = new Motores(ctx, { boost: () => rl.boost(), redline: () => rl.redline(), shift: () => { const p = rl.shiftPoint(rl.data().oil, rl.data().gear); return (p && p.rpm) || rl.redline() - 300; }, map: () => !!get('mapOn') && mapShowing(Date.now()), media: () => (demoNow ? { title: 'Título da música', artist: 'Artista', pos: Math.round(demoT), dur: DEMO_S } : media.view()) });
    /*
     * O arranque, por cima de tudo: o filme da skin (film.js, 7,7 s) e depois a maneira de ela se abrir. Cada painel prepara-se por baixo, às escuras:
     *   b_*  só se mostra no fim do filme e abre-se sozinho      c_*  uma cortina abre-o (boots.js)      os nossos  abrem-se no próprio desenho (model.boot)
     * 'short': o mesmo filme em metade do tempo; 'open': só a abertura. Andar com o carro acaba logo com ele.
     */
    const OPEN_S = 1.8, SPEED = () => (get('introLen') === 'short' ? 2 : 1);
    let veil = null, filmDue = true;
    function layer(k, fs_) { const v = new Layers(cr, 'panel'); Fit.free(() => v.effect(k, { x: 0, y: 0, w: 1920, h: 720 }, 95, fs_, false, 'overlay')); return v; }
    function play(id, full) {
        lift(); const boot = LIST[id] ? LIST[id].boot : null;
        if (!full && !boot && !(Film.LOOK[id] && Film.LOOK[id].plain)) return;
        veil = { id, film: null, open: null, t: 0, b: 0, boot, wait: 0, full };
        if (full) { const v = veil.film = layer('f', Film.film(id)), a = cr.asset({ target: 'panel', format: 'r8', w: Film.marks.W, h: Film.marks.H, sampling: 'bilinear' }); v.mark = a; cr.pixels(a, null, Film.marks.pixels(id)); cr.bind(v.refs.f, 'u_tex', a); v.u('f', 'u_t', [0]); v.u('f', 'u_fade', [1]); } else curtain_();
        roll();
    }
    function curtain_() { const v = veil.open = layer('v', veil.boot ? curtain(veil.boot) : Film.sweep(veil.id)); v.u('v', 'u_b', [0, 0, 1, 0]); v.u('v', 'u_e', [0, 0, 0, 0]); v.u('v', 'u_ac', model.pal ? model.pal.accent : [1, 1, 1]); }
    function unfilm() { if (veil && veil.film) { const v = veil.film; veil.film = null; v.drop(); cr.drop(v.mark); } }
    function lift() { if (veil) { clearInterval(veil.timer); unfilm(); if (veil.open) veil.open.drop(); veil = null; } }
    /* true: o filme ainda tapa o painel */
    const filming = () => !!veil && !!veil.film;
    /* 60 imagens por segundo, pelo relógio, à parte do resto; uma pausa da app não faz saltar o filme */
    function roll() {
        if (!veil || veil.timer) return;
        let was = Date.now(); const mine = veil;
        veil.timer = setInterval(() => { if (veil !== mine) { clearInterval(mine.timer); return; } const t = Date.now(), dt = Math.max(0, Math.min(0.1, (t - was) / 1000)); was = t; try { open_(dt, model.pal.accent); } catch (e) { log.warn('arranque: ' + e.message); lift(); } }, 16);
    }
    function open_(dt, accent) {
        if (!veil) return;
        const fz = BENCH && process.env.MYDASH_FILM ? Number(process.env.MYDASH_FILM) : null;
        if (veil.film) {
            veil.t = fz !== null ? fz : Math.min(Film.END, veil.t + dt * SPEED()); veil.film.u('f', 'u_t', [veil.t]);
            if (veil.t < Film.END) return;
            veil.wait += dt; if (LIST[veil.id] && !ext.ready() && veil.wait < 4) return;      // (ainda a preparar-se: fica o preto do fim do filme)
            if (veil.boot) { curtain_(); ext.sweep(); } else if (!LIST[veil.id]) model.restart(false);
            unfilm(); if (!veil.open) { veil = null; return; }
        }
        veil.wait += dt; if (!veil.b && !veil.full && !ext.ready() && veil.wait < 4) return;
        veil.b = BENCH && process.env.MYDASH_INTRO ? Number(process.env.MYDASH_INTRO) : veil.b + dt / OPEN_S; if (veil.b >= 1) { lift(); return; }
        veil.open.u('v', 'u_e', [0, veil.b, 0, 0]); veil.open.u('v', 'u_ac', accent);
    }
    let badge = null, rail = null;
    /* a potência elétrica agora: a medida, se "Ler a potência da bateria" a der; senão a parte do máximo que o carro anuncia, vezes os kW das definições */
    function power(v, e, dt) { return electric.feed({ signed: v.signed, measured: isNum(e.hvMeasured) ? e.hvMeasured : null, electric: v.electric > 0.5, mode: model.in.mode, max: Number(get('evMax')) || 80, regenMax: Number(get('evRegen')) || 60, when: get('evScale') || 'engine', now: !!demoNow }, dt); }
    /* a faixa da potência junto do conta-rotações, igual em todos os motores */
    function track(ev, top, on, fade) {
        const mark = get('evTrack') !== false, number = get('evNumber') !== false;
        if (!rail && on && (mark || number) && TRACK[shown]) rail = new PowerTrack(cr, shown);
        if (rail) { rail.spread(ext.wide()); rail.draw(ev, top, on ? (Number(get('pBright')) || 100) / 100 * (fade === undefined ? 1 : fade) : 0, { mark: mark && !(ev.on && !LIST[shown]), number: number && !(ev.on && !LIST[shown]) }); }
    }
    /* uma abertura por todas as camadas do cluster-render, de quem quer que sejam: por ela vê-se o que a BMW desenha por baixo */
    function cut(c, target, id, q) { const k = target + id, j = q ? q.join() : ''; if ((cuts[k] || '') === j || !c || !c.ready) return; cuts[k] = j; c._send(q ? { op: 'cutout', target, id, x: q[0], y: q[1], w: q[2], h: q[3] } : { op: 'cutout', target, id }); }
    /* o tamanho e o lugar desta skin e do mapa dela (fit.js): com um ajuste, um fundo preto por trás e recortes nos lugares da BMW */
    let back = null, frame = null, fitKey = '', fitNow = { on: false, map: null };
    function fitting(now, dt) {
        const ours = shown && !LIST[shown], key = shown ? shown + JSON.stringify((get('fitP') || {})[shown] || 0) : '';
        if (key !== fitKey) { fitKey = key; fitNow = shown ? Fit.read(get('fitP'), shown, ours ? PANELS[shown].map : null) : { on: false, f: null, map: null }; Fit.set(fitNow.f, !!(fitNow.map && !ours)); if (scene) scene.window(fitNow.map); if (frame) { frame.drop(); frame = null; } }
        const need = !!shown && (fitNow.on || !!(fitNow.map && !ours)), b = shown && shown[0] === 'b' && shown[1] === '_';
        if (need && !back) back = new Fit.Back(process.env.HUD_CLUSTER_SOCKET || SOCKET); else if (!need && back) { back.close(); back = null; }
        if (cr && cr.ready) { cut(cr, 'panel', 2, need ? (b ? Fit.HOLES.gearB : Fit.HOLES.gear) : null); cut(cr, 'panel', 3, need && b ? Fit.HOLES.lamps : null); cut(cr, 'panel', 7, need && b && shown !== 'b_id7' && get('sign') ? Fit.HOLES.sign : null); }
        const map = !!shown && !ours && !!fitNow.map && !!get('mapOn') && mapShowing(now) && cr && cr.ready && ext.ready() && !filming();
        if (map && !frame) { frame = new Fit.MapFrame(cr, shown, { r: Fit.inside(fitNow.map.r), soft: fitNow.map.soft }); } else if (!map && frame) { frame.drop(); frame = null; }
        if (frame) frame.draw(frame.live, (Number(get('pBright')) || 100) / 100, dt);
    }
    /* os assistentes: a BMW primeiro, depois os nossos ícones. Corre em todos os ciclos, com qualquer skin */
    function assistants(now, v, d, al) {
        const blind = rl.blind(), demoOn = !!demoNow && testT <= 0, show = previewTo > now && !moving(), real = assist.view(now, { kmh: d.speed, blind });
        assist.speed(d.speed, now); asView = show ? As.sample : demoOn && !show ? Assist.demo(demoT) : real;
        const ask = cr && cr.ready ? cr : gauge.live && gauge.cr && gauge.cr.ready ? gauge.cr : null; if (ask && now - askAt >= 400) { askAt = now; if (ask !== cr && !ask.asked) { ask.asked = true; ask.on('status', (t) => bmw.feed(t, Date.now())); } ask.status(); bmw.asked(now); }
        reread(now);
        // (a prioridade vem sempre do carro, nunca da demonstração)
        const was = open; open = openFor(real, bmw, now, get('asWin')); why = reason(real, bmw, now); if (open !== was && why) log.info((open === 'mid' ? 'janela da BMW ao centro: ' : open === 'all' ? 'painel e HUD da BMW: ' : 'o painel é da BMW: ') + WHY[why]); if (open !== was && (open === 'all' || open === 'panel')) lift();
        if (cr && shown) { cut(cr, 'panel', 1, open === 'cc' || (open === 'view' || open === 'mid') && real.check.fresh ? [740, 570, 580, 78] : null); cut(cr, 'panel', 4, open === 'view' ? As.WIN : open === 'mid' ? As.MID : null); cut(cr, 'panel', 5, open === 'all' || open === 'panel' ? [0, 0, 1920, 720] : null); }
        if (gauge.live && gauge.cr) cut(gauge.cr, 'hud', 6, open === 'all' ? [0, 0, 800, 480] : null);
        const mph = get('speedUnit') === 'mph', blink = Math.floor(now / 250) % 2 === 0, ready = shown && cr && cr.ready && !filming() && (!LIST[shown] || ext.ready());
        const hole = open === 'view' ? As.WIN : open === 'mid' ? As.MID : null; if (win && win.rect !== hole) { win.drop(); win = null; }
        if (ready && hole) { if (!win) win = new As.Window(cr, shown, hole); win.draw(v.pal.accent, al, Math.round((d.speed || 0) * (mph ? 0.621371 : 1)), mph ? 'mph' : 'km/h'); } else if (win) { win.drop(); win = null; }
        if (ready && get('asPanel') !== false) { if (!signs) signs = new As.Signs(cr, 'panel', shown, { noSheet: shown === 'b_neon' }); signs.draw((fitNow.on ? (l) => Fit.follow(l, fitNow.f, As.safe, As.BIG) : (l) => l)(As.itemsOf(asView, shown, (get('asP') || {})[shown], false, { mph, noSign: As.BMW_SIGN.test(shown) && !!get('sign') || !get('sign') })).filter((i) => !hole || As.outside(i)), al, blink); } else if (signs) { signs.drop(); signs = null; }
        const hk = want.hud && want.hud !== 'none' ? want.hud : 'minimal';
        if (gauge.live && gauge.cr && gauge.cr.ready && want.hud && get('asHud') !== false) {
            if (hudSigns && (hudSigns.cr !== gauge.cr || hudSigns.skin !== hk)) { if (hudSigns.cr === gauge.cr) hudSigns.drop(); hudSigns = null; } if (!hudSigns) hudSigns = new As.Signs(gauge.cr, 'hud', hk, { z: 20 });
            hudSigns.draw(As.itemsOf(asView, hk, (get('asH') || {})[hk], true, { mph, at: HudBcs.is(hk) ? HudBcs.ICONS : null }).filter((i) => get('hudIndBlind') === false || !/^blind/.test(i.id)), (Number(get('hBright')) || 100) / 100, blink);
        } else if (hudSigns) { if (hudSigns.cr.ready) hudSigns.drop(); hudSigns = null; }
    }
    /* os HUD da BCS: desenhados no próprio HUD, com a sua ligação */
    const hudB = new HudBcs.BcsHud(log, process.env.HUD_CLUSTER_SOCKET || SOCKET);
    function bcsHud(now) {
        const id = HudBcs.is(want.hud) && !failed && !idle() ? want.hud : null; if (!id && !hudB.hud) return; const d = rl.data(), s = d.stage, sp = rl.shiftPoint(d.oil, d.gear);
        hudB.tick({ id, now, d, kw: elNow.kw, max: elNow.max || 80, electric: elNow.on, moving: moving(), redline: rl.redline(), shift: Math.round(((sp && sp.rpm) || rl.redline() - 300) / 100) * 100, top: Number(get('hbTop')) || 140, size: Number(get('hbSize')) || 100, up: -(Number(get('hbUp')) || 0), fahrenheit: get('hudTempUnit') === 'f', lang: Lang.now(),
            gear: s === 'P' || s === 'R' || s === 'N' ? s : isNum(d.gear) && d.gear > 0 ? String(d.gear) : s === 'D' ? 'D' : '-', turn: rl.turning(), hold: guard.drop() || guard.hold() || open === 'all' || rl.ringing() });
    }
    function remove(now) { if (frame) { frame.drop(); frame = null; } fitKey = ''; if (signs) { signs.drop(); signs = null; } if (win) { win.drop(); win = null; } if (cr && cr.ready) ['panel1', 'panel2', 'panel3', 'panel4', 'panel5', 'panel7'].forEach((k) => { if (cuts[k]) cut(cr, 'panel', Number(k.slice(5)), null); }); if (rail) { rail.drop(); rail = null; } if (badge) { badge.drop(); badge = null; } if (scene) { scene.drop(); scene = null; } lift(); ext.stop(now !== false); shown = null; }
    /** O painel fora do ecrã: a BMW volta a mostrar o seu. */
    function clear() {
        remove();
        if (cr && !closeT) closeT = setTimeout(() => { closeT = null; if (cr) { cr.removeAllListeners(); cr.close(); cr = null; } }, 300);
    }
    const moving = () => car.live.speed > 3;
    let testT = 0;
    settings.onChange((k, v) => {
        if (/^(panel|hud|calib)/.test(k)) failed = '';
        // botões: fazem o que dizem e voltam a desligado
        if (v === true && k === 'introPlay') { if (!moving()) { if (shown && cr && !filming()) { if (LIST[shown]) ext.stop(true); else if (scene) { scene.drop(); scene = new PanelScene(cr, shown); } play(shown, get('introLen') !== 'open'); } model.restart(false); } settings.set(k, false); }
        if (/^(panel|introLen)/.test(k) && !quick) filmDue = true;      // escolhido agora: com o filme; só por mudar de modo, sem ele
        if (v === true && k === 'shiftTest') { if (!moving()) testT = 4; settings.set(k, false); }
        if (v === true && k === 'resetTrip') { const t = new Extras.Trip(); Object.assign(trip, t); curve.clear(); rl.resetPeak(); settings.set(k, false); }
        if (k === 'hudTour' && v === false) rl.hud.stopPlay();
    });

    /* ---------- demonstração: uma volta de 54 s, só com o carro parado ---------- */
    let demoT = BENCH && Number(process.env.MYDASH_DEMO_T) || 0, gear = 1, gearT = 0, demoWas = false;
    function demo(dt) {
        demoT = (demoT + dt) % DEMO_S; gearT += dt;
        const at = (t) => { for (let i = 1; i < DEMO.length; i++) if (t <= DEMO[i][0]) { const a = DEMO[i - 1], b = DEMO[i], u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); } return 0; };
        const mode = get('demoMode'), v = at(demoT), acc = (at((demoT + 0.2) % DEMO_S) - v) / 0.2, p = v < 1 ? 0 : Math.max(-1, Math.min(1, acc * 0.07 + v * 0.0016)), on = mode === 'sp' || (mode !== 'ev' && v > 62);
        const top = mode === 'sp' ? 5750 : 2600; let rpm = Math.max(900, v * RATIO[gear]);
        if (gearT > 0.5) { if (rpm > top && gear < 8 && acc > 0) { gear++; gearT = 0; } else if (gear > 1 && v * RATIO[gear] < (mode === 'sp' ? 2300 : 1300)) { gear--; gearT = 0; } }
        rpm = Math.max(900, v * RATIO[gear]);
        const pull = Math.max(0, Math.min(1, acc / 8)), gx = 0.55 * Math.sin(demoT * 0.6) * Math.min(1, v / 40), gy = Math.max(-0.7, Math.min(0.5, acc / 24)), tq = on ? 90 + 300 * pull : 0;
        model.set({ speed: v, rpm: on ? rpm : 0, drive: Math.max(0, p), regen: Math.max(0, -p), ready: true, mode });
        demoNow = { rpm: on ? rpm : 0, speed: v, gear: v < 1 ? 0 : gear, stage: v < 1 ? 'P' : 'D', oil: 92, coolant: 89, boost: on ? 0.1 + 1.1 * pull : 0, down: acc < -4 && on ? 1 : 0, indicators: null,
            extras: { torque: tq, gLat: gx, gLong: gy, outside: 17, iat: 31, knock: 0, fuelLph: on ? 2 + 22 * pull : 0, soc12: 86, v12: 14.2, hvSoc: 68, hvRange: 34, hvKw: Math.round(p * 80), hvTemp: 27, hvVolt: 352, tyres: { p: { FL: 2.4, FR: 2.4, RL: 2.6, RR: 2.1 }, tgt: { FL: 2.4, FR: 2.4, RL: 2.6, RR: 2.6 }, t: { FL: 31, FR: 32, RL: 34, RR: 33 } } } };
        sample = { act: 'TURN', dir: 'RIGHT', road: 'Avenida Central', lanes: null, unit: 'm', dist: String(Math.max(10, Math.round((700 - Math.floor(demoT * 13) % 700) / 10) * 10)) };
        sample = Object.assign({}, require('./hud-nav').SAMPLE, { dir: 'RIGHT', road: sample.road, lanes: null, dist: sample.dist });
    }
    const DEMO_INFO = (now) => ({ fuel: 0.62, range: 412, soc: 68, erange: 34, outside: 17, clock: { h: new Date(now).getHours(), m: new Date(now).getMinutes() }, limit: 90, ccOpen: false, warnings: 1 });

    // o mapa só é pedido enquanto o Maps on cluster o tem (o seu ficheiro de estado, uma vez por segundo)
    let mapT = 0, mapIs = false;
    function mapShowing(now) {
        if (BENCH) return process.env.MYDASH_MAP !== '0';
        if (now - mapT >= 1000) { mapT = now; try { mapIs = JSON.parse(fs.readFileSync(MAP_STATUS, 'utf8')).state === 'showing'; } catch (e) { mapIs = false; } }
        return mapIs;
    }

    /* a carga que o HUD já pergunta à bateria serve também ao painel, se o carro não a anunciar (o G31 530e da fotografia não a anunciou) */
    const known = (q) => { if (q.soc === null && isNum(lastE.hvSoc)) q.soc = lastE.hvSoc; return q; };
    let hudWas = false, lastE = {}, gaugeO = null, trackO = null;
    /*
     * 60 passos por segundo, contados de um compasso certo (um atraso não empurra os seguintes): num, o ciclo inteiro; no outro, só o que se mexe
     * (as agulhas, a faixa da potência, o mostrador do HUD), com os valores do carro já lidos. Tudo numa só mensagem por passo.
     */
    function moving_() {
        const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (failed || guard.drop()) return;
        const v = model.step(dt), el = elNow = power(v, lastE, dt); if (gaugeO) gauge.tick(v, gaugeO);
        if (!shown || !cr || !cr.ready || shown !== want.panel) return; if (trackO) track(el, LIST[shown] ? ext.top(shown, el.max) : el.max, trackO[0], LIST[shown] ? trackO[1] : v.show); if (!LIST[shown] && scene && !filming()) scene.move(v);
    }
    function full() {
        try {
            part.role();
            // step: desde o último passo, leve ou não (as agulhas); dt: desde o último ciclo inteiro (as contas da viagem, a demonstração, o gráfico)
            const now = Date.now(), step = Math.min(0.1, (now - last) / 1000), dt = Math.min(0.25, (now - lastFull) / 1000); last = lastFull = now;
            const c = car.data(), demoOn = !!get('demoDrive') && !moving() && !c.demo;      // nunca por cima de um carro em andamento
            guard.feed(c.condition, c.conditionKnown);
            if (demoOn) { demo(dt); rl.feed(rl.data(), now); } else {
                if (demoWas) { demoNow = null; sample = null; model.set({ mode: 'hy', drive: 0, regen: 0 }); rl.resetPeak(); }
                model.set({ speed: isNum(car.live.speed) ? car.live.speed : null, rpm: isNum(car.live.rpm) ? car.live.rpm : null, ready: c.condition === 10 });
            }
            demoWas = demoOn;
            if (testT > 0) {        // testar as luzes: as rotações sobem até ao ponto de passagem
                testT -= dt; const r = 1500 + (rl.redline() - 1500) * Math.min(1, (4 - testT) / 3);
                if (testT > 0 && !moving()) { demoNow = Object.assign({ extras: {}, boost: null, stage: 'D' }, demoNow, { rpm: r, speed: 0, gear: 3 }); model.set({ rpm: r }); rl.feed(rl.data(), now); } else { testT = 0; demoNow = null; }
            }
            if (get('hudTour') && !moving() && want.hud && !rl.hud.playing()) rl.hud.play();
            bc.tick(now); want = chosen(get, model.in.mode || 'hy');
            const instant = moving() || !get('intro');
            if (want.hud && !hudWas && !shown && !want.panel) model.restart(instant);
            hudWas = !!want.hud; bcsHud(now);
            model.motion = { calm: 0.5, normal: 1, lively: 1.8 }[get('motion')] || 1;
            const v = model.step(step), d = rl.data(), e = rl.extras(), boost = rl.boost();
            const el = elNow = power(v, e, step); lastE = e; trackO = null;
            if (BENCH && process.env.MYDASH_INTRO) { v.intro = Number(process.env.MYDASH_INTRO); v.show = 0; }      // (simulador: fixar o arranque num instante)
            if (!idle()) { fitting(now, dt); Fit.free(() => assistants(now, v, d, (Number(get('pBright')) || 100) / 100)); } else assist.speed(d.speed, now);
            gaugeO = { max: Number(get('evMax')) || 80, skin: get('hColor') === 'skin' ? HudColours.gauge(get('panelOn') ? want.panel : null) : null, color: get('hColor'), bar: get('hcBar'), red: get('hcRed'), bright: (Number(get('hBright')) || 100) / 100 }; gauge.tick(v, gaugeO);

            // contas da viagem, sempre a andar
            const flip = [get('gFlipLat') ? -1 : 1, get('gFlipLong') ? -1 : 1], gr = [(e.gLat || 0) * flip[0], (e.gLong || 0) * flip[1]], R = Number(get('gRange')) || 1.2, g = [gr[0] / R, gr[1] / R];
            trip.feed(dt, d.speed || 0, g[0], g[1], boost, Number(get('gTrail')) || 2);
            drag.feed(now, d.speed || 0, get('speedUnit') === 'mph', boost, !demoOn); drag.idle(now);
            if (isNum(e.torque)) curve.feed(d.rpm, e.torque);

            if (guard.drop()) filmDue = true;      // (a próxima vez que o carro ligar)
            if (guard.drop() || failed || !want.panel) {
                if (shown && LIST[shown] && !guard.drop() && !failed && !moving() && !ext.stop(false)) return;      // (despede-se com a sua animação)
                if ((cr || shown) && !closeT) clear();
                say(failed ? 'painel parado depois de uma falha: ' + failed : guard.drop() ? 'fora do ecrã: ' + guard.why() : 'painel da BMW' + (want.hud ? ', HUD: ' + want.hud : '')); return;
            }
            if (want.panel !== shown) {
                if (guard.hold()) { if (!shown) { say('à espera: ' + guard.why()); return; } } else {
                    /* de ou para um tema BCS ou Cluster Themes: fecha-se primeiro tudo, ligações e memória de imagens, e só depois se abre o seguinte. Os dois ao mesmo tempo
                     * enchiam a memória do cluster-render (16 MB para todas as apps) e davam ao quadrante dezenas de desenhos novos de uma vez */
                    if (shown && shown !== want.panel && (LIST[shown] || LIST[want.panel])) { remove(); if (closeT) { clearTimeout(closeT); closeT = null; } if (cr) { cr.removeAllListeners(); cr.close(); cr = null; } swapAt = now + 400; say('a trocar para ' + want.panel); }
                    if (now < swapAt) return; swapAt = 0; openAt = now;
                    connect(); remove(); if (!LIST[want.panel]) scene = new PanelScene(cr, want.panel); shown = want.panel;
                    model.restart(instant); { const full = filmDue && !instant && get('introLen') !== 'open'; filmDue = false; if (!instant) play(shown, full); } say('painel: ' + shown + ', HUD: ' + (want.hud || 'BMW'));
                }
            }
            if (cr && !cr.ready && !BENCH && !there(SOCKET)) say(there(BCS_SOCKET) ? 'o cluster-render está desligado pelo motor da BCS: desligue o BCS NAV e o BCS CLUSTER' : 'falta o cluster-render: instale-o pela loja');
            if (moving()) lift();
            if (LIST[shown]) {
                // a bateria, a autonomia elétrica e a potência, lidas uma vez e iguais para todos os temas
                const inf = demoOn ? DEMO_INFO(now) : known(data.view(now, 46)), hv = { soc: inf.soc, far: inf.erange, gain: el.kw < -1, pct: Math.round(el.kw), max: el.max, show: get('hvShow') || 'both', power: get('hvPowerShow') !== false, mph: get('speedUnit') === 'mph' };
                if (shown[0] === 'c') { if (!badge && cr.ready) badge = new HybridBadge(cr); if (badge) badge.draw(hv, v.pal.accent, (Number(get('pBright')) || 100) / 100); }
                trackO = [cr.ready && ext.ready() && !(veil && (veil.film || veil.b < 0.9))]; track(el, ext.top(shown, el.max), trackO[0]);
                const why = ext.tick({ hv, ev: el, assist: get('asPanel') !== false, cc: assist.control(now), id: shown, demo: demoOn || testT > 0 ? demoNow : null, mode: model.in.mode, electric: v.electric > 0.5, moving: moving(), now, wait: filming() && veil.t < Film.END - 0.5 * SPEED() });
                if (why) { failed = 'o cluster-render não desenhou: ' + why; log.warn(failed); }
                return;
            }
            if (filming()) model.restart(false);      // (o nosso painel espera às escuras)
            const sp = rl.shiftPoint(d.oil, d.gear), stage = d.stage, x = {
                gear: stage === 'P' || stage === 'R' || stage === 'N' ? stage : isNum(d.gear) && d.gear > 0 ? String(d.gear) : stage === 'D' ? 'D' : '',
                boost: isNum(boost) ? boost : null, oil: isNum(d.oil) ? d.oil : null, coolant: isNum(d.coolant) ? d.coolant : null, gearbox: rl.gearboxTemp(), iat: isNum(e.iat) ? e.iat : null, torque: isNum(e.torque) ? e.torque : null,
                tyres: e.tyres, g, gRaw: gr, gMax: trip.g, gBest: trip.best * R, trail: trip.trail, avg: trip.avg(), peakBoost: trip.peakBoost, point: sp && sp.rpm, last: rl.lastShift(), lights: rl.lights(), drag: drag.view(), curve, music: demoOn ? { title: 'Título da música', artist: 'Artista', share: demoT / DEMO_S } : media.view(),
            };
            scene.map(!!get('mapOn') && mapShowing(now));
            scene.draw(v, demoOn ? DEMO_INFO(now) : known(data.view(now, Number(get('tank')) || 46)), Object.assign(options(get, now), { redline: rl.redline() }), dt, x, el);
            trackO = [v.show > 0.5]; track(el, el.max, v.show > 0.5, v.show);
        } catch (e) { log.error('falha ao desenhar: ' + (e && e.stack || e)); failed = String(e && e.message || e); clear(); }
    }
    /*
     * As agulhas 60 vezes por segundo; o resto (leituras, textos, avisos) 15, e 30 enquanto o painel se abre ou é um tema BCS ou CT. Com a app em segundo plano a
     * BMW dá-nos menos CPU, e em andamento precisa dele para si: se os passos chegam tarde ou enchem o tempo todo, passa-se a 30 e depois a 20, certos. Um
     * compasso mais lento e regular vê-se muito melhor do que 60 aos solavancos. Ao fim de 8 s calmos tenta-se outra vez o de cima.
     */
    const PACE = [[BEAT_MS, 4], [2 * BEAT_MS, 2], [3 * BEAT_MS, 1]];
    let beat = Date.now(), n_ = 0, timer = null, load = 0, late = 0, pace = 0, calm = Date.now();
    const corked = (c, fn) => { const k = c && c.sock, one = k && k.cork && k.uncork; if (one) k.cork(); try { fn(); } finally { if (one) k.uncork(); } };
    const pump = () => {
        const t0 = process.hrtime(), P = idle() ? [100, 1] : PACE[pace], opening = !!shown && (LIST[shown] || filming() || (elNow && model.boot < 3.2)), every = opening ? Math.max(1, P[1] >> 1) : P[1], whole = n_++ % every === 0;
        corked(cr, () => corked(gauge.cr !== cr ? gauge.cr : null, () => { if (whole) full(); else { try { moving_(); } catch (e) { log.error('falha ao mover: ' + (e && e.stack || e)); failed = String(e && e.message || e); clear(); } } }));
        const took = process.hrtime(t0), now = Date.now(), slip = now - beat; load += ((took[0] * 1000 + took[1] / 1e6) / P[0] - load) * 0.03; late += ((slip > 0.9 * P[0] ? 1 : 0) - late) * 0.03;
        if (idle()) { load = late = 0; } else if (pace < 2 && (load > 0.55 || late > 0.30)) { Pace.level = ++pace; load = late = 0; calm = now; log.info('unidade central ocupada: ' + Math.round(1000 / PACE[pace][0]) + ' passos por segundo'); }
        else if (load > 0.25 || late > 0.08) calm = now; else if (pace && now - calm > 8000) { Pace.level = --pace; calm = now; load = late = 0; log.info(Math.round(1000 / PACE[pace][0]) + ' passos por segundo'); }
        const s_ = idle() ? 100 : PACE[pace][0]; beat = beat + 2 * s_ < now || beat > now + s_ ? now + s_ : beat + s_; timer = setTimeout(pump, Math.max(1, Math.round(beat - now)));
    };
    timer = setTimeout(pump, BEAT_MS);
    /* para de vez: o painel e o HUD voltam à BMW (o serviço a terminar) */
    const stop = () => { clearTimeout(timer); if (veil) clearInterval(veil.timer); try { if (cr) cr.close(); rl.hud.stop(); hudB.drop(true); } catch (e) { /* a sair */ } };
    process.on('exit', stop);
    /* uma linha para o menu: porque é que o painel não se vê, ou qual está */
    function status() {
        if (away) return 'O cluster-render afastou o My Dash até desligar e voltar a ligar o carro'; if (!shown || !cr) return said; if (!cr.ready) return there(SOCKET) ? 'À espera do cluster-render' : said;
        if (why && why !== 'mid') return 'O painel é da BMW: ' + WHY[why]; if (place && place.off) return 'O cluster-render desligou o painel depois de erros: reinicie o sistema';
        if (place && place.state !== 'shown' && !BENCH) return { parked: 'A BMW tem o lugar do painel agora', waiting: 'À espera de lugar no quadrante', unavailable: 'O quadrante não aceita o painel agora' }[place.state] || 'O painel está a abrir';
        if (LIST[shown] && !ext.ready() && !filming()) return Date.now() - openAt < 20000 ? 'A skin está a abrir' : 'Esta skin não abriu: escolha outra';
        return why === 'mid' ? 'A BMW tem uma janela ao centro: o resto da skin fica' : bmw.wide(Date.now()) ? 'Skin ativa: vista BMW por identificar' : said;
    }
    return { bc: () => bc.last, drive: () => rl.menu, mode: () => model.in.mode, preview: () => { previewTo = Date.now() + 20000; }, status, moving, bmw: () => ({ list: bmw.list(), check: assist.ids.length }), ct: () => ext.c.app, stop, ready: () => model.in.ready };
}

module.exports = { chosen, options, LAYOUTS, engine };
