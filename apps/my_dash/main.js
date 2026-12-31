'use strict';
/**
 * My Dash: dez painéis de ecrã inteiro e dez skins de HUD, por modo de condução, com o mapa do telemóvel e direções no HUD.
 * Só lê o que o carro já anuncia; não envia pedidos de diagnóstico nem comandos. Desenha só pelo cluster-render
 * (robertnisipeanu/idrive-apps): o motor da BCS não é usado. Painel e HUD são independentes um do outro.
 * Começa com os dois desligados.
 */
const fs = require('fs');
const os = require('os');
const mgu = require('./kit/mgu');
const Car = require('./kit/car');
const { ClusterRender } = require('./cluster_render_client');
const { Model, Needle, modeOf } = require('./model');
const { Guard } = require('./guard');
const { Data, find } = require('./data');
const { PanelScene, HudScene } = require('./scene');
const { PANELS } = require('./panels');
const { SKINS } = require('./hud_skins');
const HudNav = require('./hud-nav');

const TICK_MS = 33;
const SOCKET = '/dev/shm/cluster-render/render.sock', BCS_SOCKET = '/dev/shm/bcs-nav-render/render.sock';
const DEMO = [[0, 0], [2, 0], [9, 50], [15, 50], [23, 105], [33, 120], [38, 120], [45, 50], [51, 0], [54, 0]];
const DEMO_INFO = (now) => ({ fuel: 0.62, range: 412, soc: 68, erange: 34, outside: 17, clock: { h: new Date(now).getHours(), m: new Date(now).getMinutes() }, limit: 90, ccOpen: false, warnings: 1 });
const MODE_KEYS = { ev: 'Ev', hy: 'Hy', sp: 'Sp', bc: 'Bc' };
const there = (f) => { try { fs.statSync(f); return true; } catch (e) { return false; } };

/** A skin para o modo: no painel um nome ou null (fica o da BMW); no HUD também 'none' (só valores e direções). */
function chosen(get, mode) {
    const m = MODE_KEYS[mode] || 'Hy', p = get('panel' + m), known = PANELS[p] ? p : null;
    const panel = get('panelOn') ? known : null;
    if (!get('hudOn')) return { panel, hud: null };
    const h = get('hud' + m);
    return { panel, hud: h === 'off' ? null : h === 'same' ? (known ? PANELS[known].hud : 'none') : SKINS[h] ? h : 'none' };
}
function options(get, target) {
    const num = (k, d) => { const v = Number(get(k)); return isFinite(v) ? v : d; };
    return {
        redline: num('redline', 6000), bright: num(target === 'panel' ? 'pBright' : 'hBright', 100) / 100, sign: !!get('sign'), assist: !!get('assist'),
        color: get('hColor'), value: get('hValue'), x: num('hX', 0), y: num('hY', 0), size: num('hSize', 100) / 100,
        navColor: get('navColor'), navSize: num('navSize', 115) / 100, navX: num('navX', 0), navY: num('navY', 0),
    };
}

function engine(ctx) {
    const { log, settings } = ctx, model = new Model(), needle = new Needle(), data = new Data(log), get = (k) => settings.get(k);
    const guard = new Guard(() => (process.env.HUD_CLUSTER_SOCKET ? 1e6 : os.uptime()));      // (no simulador não há arranque)
    const seen = {};
    const first = (what, raw) => { const k = what + JSON.stringify(raw); if (!seen[k] && Object.keys(seen).length < 40) { seen[k] = 1; log.info(what + ': ' + JSON.stringify(raw)); } };
    // o KombiIF pode só avisar de algumas mudanças: relê-se também a cada 10 s
    const slow = data.watches(), KOMBI = 'de.bmw.infotainment.KombiIF', kombi = slow[KOMBI];
    delete slow[KOMBI];
    if (ctx.signals && ctx.signals.watch) ctx.signals.watch(KOMBI, '1', kombi, log, { pollMs: 10000 }).then((r) => { if (r.error) log.warn('KombiIF: ' + r.error); }).catch((e) => log.warn('KombiIF: ' + e));
    const car = new Car(ctx, ['rpm', 'speed', 'temps', 'accel', 'condition'], Object.assign(slow, {
        'de.bmw.infotainment.drivingexcitement.FES': {
            statusFESVehicleDynamicSwitchHMI: (v) => { const raw = v && v.actualValueModeDrivingExperience, m = modeOf(raw); first('modo', raw); if (m) model.set({ mode: m }); },
        },
        'de.bmw.infotainment.drivingexcitement.Efficiencytainment2': {
            statusPowerRelativHybrid: (v) => {
                const d = find(v, 'displayActualValuePowerRelativeDrivingElectric'), r = find(v, 'displayActualValuePowerRelativeRecuperation'), top = Math.max(d || 0, r || 0);
                if (needle.max === undefined || top > needle.max) { needle.max = top; first('agulha', [d, r]); }
                const ds = needle.share(d), rs = needle.share(r);
                model.set({ drive: ds === null ? undefined : ds, regen: rs === null ? undefined : rs });
            },
            statusChargeOfBatteryHybrid: (v) => data.charge(v),
        },
    }));

    // as direções (nav.js, navlog.js): só se perguntam ao carro com o HUD e as direções ligados
    let nav = null;
    const shown = { panel: null, hud: null }, scenes = { panel: null, hud: null };
    try {
        let tracker = null;
        const on = () => !!shown.hud && get('navMode') !== 'off';
        const probe = require('./navlog').start(ctx, log, (s, f, v, at) => { if (tracker) tracker.tap(s, f, v, at); }, { wanted: on, routing: () => !!tracker && tracker.routing(), onGlass: () => false });
        tracker = nav = require('./nav').start(ctx, log, probe);
    } catch (e) { log.warn('direções não disponíveis: ' + (e && e.message || e)); }

    let cr = null, last = Date.now(), demoT = 0, said = '', failed = '', closeT = null, demoWas = false;
    const say = (s) => { if (s !== said) { said = s; log.info(s); } };
    function connect() {
        if (closeT) { clearTimeout(closeT); closeT = null; }
        if (cr) return;
        cr = new ClusterRender('my_dash', process.env.HUD_CLUSTER_SOCKET || SOCKET);
        cr.on('ready', () => { log.info('ligada ao cluster-render (' + cr.backend + ')'); if (scenes.panel) scenes.panel.reconnected(); });
        cr.on('hosting', (target, ev) => { if (target === 'map' && scenes.panel) { scenes.panel.live = ev.state === 'live'; log.info('mapa: ' + ev.state + (ev.reason ? ' (' + ev.reason + ')' : '')); } });
        cr.on('disconnected', () => log.warn('o cluster-render desligou-se; a tentar de novo'));
        cr.on('refused', (op, ref, reason) => log.warn('recusado: ' + op + ' ' + ref + ': ' + reason));
        cr.on('layer', (ref, state, reason) => { if (state === 'error') { failed = String(reason); log.warn('camada ' + ref + ': ' + reason); } });
        cr.connect();
    }
    function remove(t) { if (scenes[t]) { scenes[t].drop(); scenes[t] = null; } shown[t] = null; }
    /** Tudo fora do ecrã: a BMW volta a mostrar o seu painel e o seu HUD. */
    function clear() {
        remove('panel'); remove('hud');
        if (cr && !closeT) closeT = setTimeout(() => { closeT = null; if (cr) { cr.removeAllListeners(); cr.close(); cr = null; } }, 300);
    }
    settings.onChange((k) => { if (/^(panel|hud)/.test(k)) failed = ''; });

    function demo(dt) {
        demoT = (demoT + dt) % 54;
        const at = (t) => { for (let i = 1; i < DEMO.length; i++) if (t <= DEMO[i][0]) { const a = DEMO[i - 1], b = DEMO[i], u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); } return 0; };
        const mode = get('demoMode'), v = at(demoT), acc = (at((demoT + 0.2) % 54) - v) / 0.2, p = v < 1 ? 0 : Math.max(-1, Math.min(1, acc * 0.07 + v * 0.0016));
        const on = mode === 'sp' || (mode !== 'ev' && v > 62), g = mode === 'sp' ? (v < 40 ? 80 : v < 80 ? 55 : 42) : v < 80 ? 26 : 19;
        model.set({ speed: v, rpm: on ? Math.max(1000, v * g) : 0, drive: Math.max(0, p), regen: Math.max(0, -p), oil: 88, ready: true, mode, gLat: 0.35 * Math.sin(demoT * 0.6), gLong: Math.max(-0.5, Math.min(0.5, acc / 35)) });
        const left = 700 - Math.floor(demoT * 13) % 700;
        return Object.assign({}, HudNav.SAMPLE, { dir: 'RIGHT', road: 'Avenida Central', lanes: null, dist: String(Math.max(10, Math.round(left / 10) * 10)) });
    }

    // o mapa só é pedido enquanto o Maps on cluster o tem (o seu ficheiro de estado, uma vez por segundo)
    let mapT = 0, mapIs = false;
    function mapShowing(now) {
        if (process.env.HUD_CLUSTER_SOCKET) return process.env.MYDASH_MAP !== '0';
        if (now - mapT >= 1000) { mapT = now; try { mapIs = JSON.parse(fs.readFileSync('/run/waze-on-cluster/status.json', 'utf8')).state === 'showing'; } catch (e) { mapIs = false; } }
        return mapIs;
    }

    const timer = setInterval(() => {
        try {
            const now = Date.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
            const d = car.data(), demoOn = !!get('demoDrive') && !(car.live.speed > 3);      // nunca por cima de um carro em andamento
            guard.feed(d.condition, d.conditionKnown);
            let sample = null;
            if (demoOn) sample = demo(dt);
            else {
                if (demoWas) model.set({ mode: 'hy', drive: 0, regen: 0 });
                model.set({ speed: car.live.speed === undefined ? null : car.live.speed, rpm: car.live.rpm === undefined ? null : car.live.rpm, oil: car.live.oil === undefined ? null : car.live.oil, ready: d.condition === 10, gLat: car.live.gLat || 0, gLong: car.live.gLong || 0 });
            }
            demoWas = demoOn;
            const want = chosen(get, model.in.mode || 'hy');
            if (guard.drop() || failed || (!want.panel && !want.hud)) {
                if (cr && !closeT) clear();
                say(failed ? 'parada depois de uma falha: ' + failed : guard.drop() ? 'fora do ecrã: ' + guard.why() : 'desligada'); return;
            }
            if (want.panel !== shown.panel || want.hud !== shown.hud) {
                if (guard.hold()) { if (!shown.panel && !shown.hud) { say('à espera: ' + guard.why()); return; } } else {
                    const was = !shown.panel && !shown.hud;
                    connect();
                    ['panel', 'hud'].forEach((t) => { if (want[t] === shown[t]) return; remove(t); if (want[t]) { scenes[t] = t === 'panel' ? new PanelScene(cr, want[t]) : new HudScene(cr, want[t]); shown[t] = want[t]; } });
                    if (was) model.restart(); else model.pulse = 0;
                    say('painel: ' + (shown.panel || 'BMW') + ', HUD: ' + (shown.hud || 'BMW'));
                }
            }
            if (cr && !cr.ready && !process.env.HUD_CLUSTER_SOCKET && !there(SOCKET)) say(there(BCS_SOCKET) ? 'o cluster-render está desligado pelo motor da BCS: desligue o BCS NAV' : 'falta o cluster-render: instale-o pela loja');
            model.motion = { calm: 0.5, normal: 1, lively: 1.8 }[get('motion')] || 1;
            const v = model.step(dt);
            const info = demoOn ? DEMO_INFO(now) : data.view(now, Number(get('tank')) || 46);
            if (scenes.panel) { scenes.panel.map(!!get('mapOn') && mapShowing(now)); scenes.panel.draw(v, info, options(get, 'panel'), dt); }
            if (scenes.hud) {
                const mode = get('navMode'), turn = mode === 'off' ? null : sample || (nav ? nav.view(mode).show : null);
                scenes.hud.draw(v, info, options(get, 'hud'), turn);
            }
        } catch (e) { log.error('falha ao desenhar: ' + (e && e.stack || e)); failed = String(e && e.message || e); clear(); }
    }, TICK_MS);
    process.on('exit', () => { clearInterval(timer); try { if (cr) cr.close(); } catch (e) { /* a sair */ } });
    return { status: () => said };
}

if (require.main === module || !process.env.MYDASH_UNIT) {
    mgu.run({
        background(bg) { return engine(bg); },
        start(ctx) { if (!ctx.background) engine(ctx); },
    });
}
module.exports = { chosen, options };
