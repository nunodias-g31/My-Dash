'use strict';
/**
 * My Dash: painéis de ecrã inteiro e HUD independente, por modo de condução, com o mapa do telemóvel, direções e arranques animados.
 *   motores.js            os temas do BCS CLUSTER e do Cluster Themes    panels.js  o painel nosso    hud.js, hud-draw.js, redline.js  o HUD do Redline com as nossas skins (hud_skins.js)
 *   boots.js              os arranques          extras.js                        cronómetro, curva, força g, música, festas
 * O painel desenha-se só pelo cluster-render (robertnisipeanu/idrive-apps). Nada é enviado ao carro além de pedidos de leitura, e esses
 * só com as funções que os dizem nas definições. Começa com tudo desligado.
 */
const fs = require('fs'), os = require('os');
const mgu = require('./kit/mgu');
const { ClusterRender } = require('./cluster_render_client');
const { Model, Needle, modeOf } = require('./model');
const { Guard } = require('./guard');
const { Data, find } = require('./data');
const { PanelScene, HudGauge, Layers } = require('./scene');
const { PANELS, curtain } = require('./panels');
const { LIST, Motores, Slots } = require('./motores');
const { OURS } = require('./hud-draw');
const Extras = require('./extras');
const Redline = require('./redline');

const TICK_MS = 33, MAP_STATUS = '/run/waze-on-cluster/status.json';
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
    return { panel, hud: h === 'off' ? null : h === 'same' ? (known ? (PANELS[known] || LIST[known]).hud : 'none') : OURS[h] || LAYOUTS.indexOf(h) >= 0 ? h : 'none' };
}
function options(get, now) {
    const num = (k, d) => { const v = Number(get(k)); return isFinite(v) ? v : d; };
    return {
        bright: num('pBright', 100) / 100, sign: !!get('sign'), assist: !!get('assist'), strip: !!get('keepStrip'), night: Extras.night(get('night'), now), mph: get('speedUnit') === 'mph', fahrenheit: get('hudTempUnit') === 'f',
        press: get('hudBoostUnit'), power: get('hudPowerUnit'), h12: String(get('hudClockUnit')) === '12', smart: !!get('smartTemps'), warnOil: num('warnOil', 130), warnCoolant: num('warnCoolant', 115), warnBoost: num('warnBoost', 0),
        badge: get('badge') === 'none' ? '' : get('badge'), trail: num('gTrail', 2), slots: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => get('slot' + i)), festa: Extras.festa(get('holiday'), new Date(now)),
    };
}

function engine(ctx) {
    const { log, settings } = ctx, get = (k) => settings.get(k), model = new Model(), needle = new Needle(), data = new Data(log), gauge = new HudGauge();
    const guard = new Guard(() => (BENCH ? 1e6 : os.uptime()));      // (no simulador não há arranque)
    const media = new Extras.Media(log), drag = new Extras.Drag(ctx.dataDir, log), curve = new Extras.Curve(), trip = new Extras.Trip();
    const seen = {}, first = (what, raw) => { const k = what + JSON.stringify(raw); if (!seen[k] && Object.keys(seen).length < 40) { seen[k] = 1; log.info(what + ': ' + JSON.stringify(raw)); } };
    let want = { panel: null, hud: null }, demoNow = null, sample = null, failed = '', shown = null, scene = null, cr = null, closeT = null, said = '', last = Date.now();
    const say = (s) => { if (s !== said) { said = s; log.info(s); } };

    const rl = Redline.start(ctx, {
        watches: Redline.merge([data.watches(), media.watches(), {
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
        style: () => want.hud || 'none', hidden: () => !want.hud || !!failed, hold: () => guard.hold(), demo: () => demoNow, turn: () => sample, gauge,
        drive: () => ({ ev: 'hybrid', hy: 'hybrid', bc: 'hybrid' }[model.in.mode] || 'sport'), soc: () => data.soc, percent: () => model.p, wantsIntake: () => get('intakeOn') === true && !!shown,
    });
    const car = rl.car;

    function connect() {
        if (closeT) { clearTimeout(closeT); closeT = null; }
        if (cr) return;
        cr = new ClusterRender('my_dash', process.env.HUD_CLUSTER_SOCKET || SOCKET);
        cr.on('ready', () => { log.info('ligada ao cluster-render (' + cr.backend + ')'); if (scene) scene.reconnected(); });
        cr.on('hosting', (target, ev) => { if (target === 'map' && scene) { scene.live = ev.state === 'live'; log.info('mapa: ' + ev.state + (ev.reason ? ' (' + ev.reason + ')' : '')); } });
        cr.on('disconnected', () => log.warn('o cluster-render desligou-se; a tentar de novo'));
        cr.on('refused', (op, ref, reason) => log.warn('recusado: ' + op + ' ' + ref + ': ' + reason));
        cr.on('layer', (ref, state, reason) => { if (state === 'error') { failed = String(reason); log.warn('camada ' + ref + ': ' + reason); } });
        cr.connect();
    }
    const ext = new Motores(ctx, { boost: () => rl.boost(), redline: () => rl.redline(), shift: () => { const p = rl.shiftPoint(rl.data().oil, rl.data().gear); return (p && p.rpm) || rl.redline() - 300; }, map: () => !!get('mapOn') && mapShowing(Date.now()), media: () => (demoNow ? { title: 'Título da música', artist: 'Artista', pos: Math.round(demoT), dur: DEMO_S } : media.view()) });
    /* a cortina do arranque por cima de um tema de outro motor: fechada até ele estar pronto (4 s no máximo), depois abre em 3 s */
    let veil = null;
    function draw_(k) { if (!k) return; lift(); veil = new Layers(cr, 'panel'); veil.k = k; veil.b = 0; veil.t = 0; veil.effect('v', { x: 0, y: 0, w: 1920, h: 720 }, 95, curtain(k), true, 'overlay'); veil.u('v', 'u_b', [0, 0, 1, 0]); veil.u('v', 'u_e', [0, 0, 0, 0]); }
    function lift() { if (veil) { veil.drop(); veil = null; } }
    function open_(dt, accent) {
        if (!veil) return;
        veil.t += dt; if (veil.b > 0 || ext.ready() || veil.t > 4) veil.b += dt / 3;
        const b = BENCH && process.env.MYDASH_INTRO ? Number(process.env.MYDASH_INTRO) : veil.b; if (b >= 1) { lift(); return; } veil.u('v', 'u_e', [0, b, 0, 0]); veil.u('v', 'u_ac', accent);
    }
    function remove(now) { if (scene) { scene.drop(); scene = null; } lift(); ext.stop(now !== false); shown = null; }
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
        if (v === true && k === 'introPlay') { if (!moving()) { model.restart(false); if (shown && LIST[shown] && cr) { if (LIST[shown].boot) draw_(LIST[shown].boot); else if (ext.b.scene) ext.b.scene.replay(); } } settings.set(k, false); }
        if (v === true && k === 'shiftTest') { if (!moving()) testT = 4; settings.set(k, false); }
        if (v === true && k === 'resetTrip') { const t = new Extras.Trip(); Object.assign(trip, t); curve.clear(); rl.resetPeak(); settings.set(k, false); }
        if (k === 'hudTour' && v === false) rl.hud.stopPlay();
    });

    /* ---------- demonstração: uma volta de 54 s, só com o carro parado ---------- */
    let demoT = 0, gear = 1, gearT = 0, demoWas = false;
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
            extras: { torque: tq, gLat: gx, gLong: gy, outside: 17, iat: 31, knock: 0, fuelLph: on ? 2 + 22 * pull : 0, soc12: 86, v12: 14.2, hvSoc: 68, hvKw: Math.round(p * 80), hvTemp: 27, hvVolt: 352, tyres: { p: { FL: 2.4, FR: 2.4, RL: 2.6, RR: 2.1 }, tgt: { FL: 2.4, FR: 2.4, RL: 2.6, RR: 2.6 }, t: { FL: 31, FR: 32, RL: 34, RR: 33 } } } };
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

    let hudWas = false;
    const timer = setInterval(() => {
        try {
            const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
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
            want = chosen(get, model.in.mode || 'hy');
            const instant = moving() || !get('intro');
            if (want.hud && !hudWas && !shown && !want.panel) model.restart(instant);
            hudWas = !!want.hud;
            model.motion = { calm: 0.5, normal: 1, lively: 1.8 }[get('motion')] || 1;
            const v = model.step(dt), d = rl.data(), e = rl.extras(), boost = rl.boost();
            if (BENCH && process.env.MYDASH_INTRO) { v.intro = Number(process.env.MYDASH_INTRO); v.show = 0; }      // (simulador: fixar o arranque num instante)
            gauge.tick(v, { color: get('hColor'), bar: get('hcBar'), red: get('hcRed'), bright: (Number(get('hBright')) || 100) / 100 });

            // contas da viagem, sempre a andar
            const flip = [get('gFlipLat') ? -1 : 1, get('gFlipLong') ? -1 : 1], gr = [(e.gLat || 0) * flip[0], (e.gLong || 0) * flip[1]], R = Number(get('gRange')) || 1.2, g = [gr[0] / R, gr[1] / R];
            trip.feed(dt, d.speed || 0, g[0], g[1], boost, Number(get('gTrail')) || 2);
            drag.feed(now, d.speed || 0, get('speedUnit') === 'mph', boost, !demoOn); drag.idle(now);
            if (isNum(e.torque)) curve.feed(d.rpm, e.torque);

            if (guard.drop() || failed || !want.panel) {
                if (shown && LIST[shown] && !guard.drop() && !failed && !moving() && !ext.stop(false)) return;      // (despede-se com a sua animação)
                if ((cr || shown) && !closeT) clear();
                say(failed ? 'painel parado depois de uma falha: ' + failed : guard.drop() ? 'fora do ecrã: ' + guard.why() : 'painel da BMW' + (want.hud ? ', HUD: ' + want.hud : '')); return;
            }
            if (want.panel !== shown) {
                if (guard.hold()) { if (!shown) { say('à espera: ' + guard.why()); return; } } else {
                    connect(); remove(); if (!LIST[want.panel]) scene = new PanelScene(cr, want.panel); shown = want.panel; if (LIST[shown] && !instant) draw_(LIST[shown].boot);
                    model.restart(instant); say('painel: ' + shown + ', HUD: ' + (want.hud || 'BMW'));
                }
            }
            if (cr && !cr.ready && !BENCH && !there(SOCKET)) say(there(BCS_SOCKET) ? 'o cluster-render está desligado pelo motor da BCS: desligue o BCS NAV e o BCS CLUSTER' : 'falta o cluster-render: instale-o pela loja');
            if (LIST[shown]) {
                const why = ext.tick({ id: shown, demo: demoOn || testT > 0 ? demoNow : null, mode: model.in.mode, electric: v.electric > 0.5, moving: moving(), now });
                if (why) { failed = 'o cluster-render não desenhou: ' + why; log.warn(failed); }
                open_(dt, v.pal.accent); return;
            }
            const sp = rl.shiftPoint(d.oil, d.gear), stage = d.stage, x = {
                gear: stage === 'P' || stage === 'R' || stage === 'N' ? stage : isNum(d.gear) && d.gear > 0 ? String(d.gear) : stage === 'D' ? 'D' : '',
                boost: isNum(boost) ? boost : null, oil: isNum(d.oil) ? d.oil : null, coolant: isNum(d.coolant) ? d.coolant : null, gearbox: rl.gearboxTemp(), iat: isNum(e.iat) ? e.iat : null, torque: isNum(e.torque) ? e.torque : null,
                tyres: e.tyres, g, gRaw: gr, gMax: trip.g, gBest: trip.best * R, trail: trip.trail, avg: trip.avg(), peakBoost: trip.peakBoost, point: sp && sp.rpm, last: rl.lastShift(), lights: rl.lights(), drag: drag.view(), curve, music: demoOn ? { title: 'Título da música', artist: 'Artista', share: demoT / DEMO_S } : media.view(),
            };
            scene.map(!!get('mapOn') && mapShowing(now));
            scene.draw(v, demoOn ? DEMO_INFO(now) : data.view(now, Number(get('tank')) || 46), Object.assign(options(get, now), { redline: rl.redline() }), dt, x);
        } catch (e) { log.error('falha ao desenhar: ' + (e && e.stack || e)); failed = String(e && e.message || e); clear(); }
    }, TICK_MS);
    process.on('exit', () => { clearInterval(timer); try { if (cr) cr.close(); rl.hud.stop(); } catch (e) { /* a sair */ } });
    return { status: () => said, moving, ct: () => ext.c.app };
}

if (require.main === module || !process.env.MYDASH_UNIT) {
    let up = null;
    mgu.run({
        // "Ligar com o carro" desligado: nada até se abrir a app
        background(bg) { const wait = bg.app && String(bg.app.startReason) === 'AUTOSTART' && bg.settings.get('autoStart') === false; if (!wait) up = engine(bg); return up; },
        start(ctx) {
            if (ctx.ui && ctx.canvas) { const sl = new Slots(ctx.dataDir, () => (up ? up.ct() : null)); require('./page').start(ctx, { status: () => (up ? up.status() : ''), moving: () => !!up && up.moving(), slots: (id) => sl.list(id), setSlot: (a, b, c) => sl.set(a, b, c), sensors: () => sl.sensors() }); }
            if (up) return;
            const go = () => { if (!up) up = engine(ctx); };
            if (ctx.app && String(ctx.app.startReason) === 'AUTOSTART' && ctx.settings.get('autoStart') === false && ctx.ui && ctx.ui.onVisible) ctx.ui.onVisible((n, on) => { if (on) go(); }); else go();
        },
    });
}
module.exports = { chosen, options, LAYOUTS };
