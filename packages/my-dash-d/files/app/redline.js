'use strict';
/**
 * O Redline (cauliflowermossgrape/idrive7-apps, MIT) sem ecrã próprio: as contas e leituras de main.js, ligadas ao HUD dele (hud.js).
 * Dá também ao painel a mudança, o ponto de passagem, a nota da última passagem, o turbo, o binário e as pressões.
 *   start(ctx, { watches, groups, style(), hidden(), hold(), demo(), gauge }) -> { car, hud, ... }
 * As leituras às centralinas são só de leitura (UDS 22 / OBD 01) e só enquanto a função que as usa está ligada.
 */
const Car = require('./kit/car'), Engine = require('./kit/engine'), G = require('./kit/gauges'), TwinDme = require('./kit/twin_dme');
const Draw = require('./hud-draw'), Hud = require('./hud'), GearboxTemp = require('./gearbox'), KnockWatch = require('./knock'), IatWatch = require('./iat'), FuelWatch = require('./fuel');
const { DmeGear } = require('./dmegear'), Electrical = require('./electrical'), Tyres = require('./tyres'), LaunchScore = require('./launch');
const Limiter = require('./limiter'), ShiftMap = require('./shiftmap'), Call = require('./call'), HudSignals = require('./hud-signals'), MirrorLamps = require('./mirrorlamps');
const Lang = require('./lang'), Colours = require('./hud_colours'), QuietLog = require('./quietlog'), Lab = require('./lab');
const PROGRAMS = { S_MINUS_PROGRAMM: 'S', M_MINUS_PROGRAMM: 'M', 1: 'S', 2: 'M' }, G0 = 9.80665, KOMBI = 'de.bmw.infotainment.KombiIF';

/** Junta vários conjuntos de sinais: um campo pedido por dois chama os dois. */
function merge(sets) {
    const out = {};
    sets.forEach((set) => Object.keys(set || {}).forEach((i) => {
        out[i] = out[i] || {};
        Object.keys(set[i]).forEach((f) => { const a = out[i][f], b = set[i][f]; out[i][f] = a ? (v) => { a(v); b(v); } : b; });
    }));
    return out;
}

/** As cores do HUD: a paleta escolhida, com as partes que o condutor mudou (hud-draw.js custom). */
const PARTS = { hcText: ['text'], hcBar: ['low', 'bar'], hcMid: ['mid', 'warm'], hcRed: ['high', 'flash', 'limit', 'hot'], hcLine: ['line'], hcArrow: ['arrow'], hcPeak: ['peak'], hcCold: ['cold'] };
function paletteOf(settings, src) {
    const style = src.style(), base = settings.get('hudPalette'), own = base === 'skin' ? Colours.parts(src.panel ? src.panel() : null, src.mode ? src.mode() : 'hy') : {}; Object.keys(PARTS).forEach((k) => { const c = Draw.COLOURS[settings.get(k)]; if (c) PARTS[k].forEach((p) => { own[p] = c; }); });
    if (Lang.now() === 'en') own.lang = 'en';      // (outro nome de paleta: o que está guardado em imagens volta a desenhar-se na língua nova)
    return Draw.custom(style === 'vfd' ? 'vfd' : base && base !== 'skin' ? base : 'colour', own);
}

/** As definições do My Dash vistas pelo Redline: o mesmo nome, menos o que aqui depende do modo de condução. */
function facade(settings, src) {
    // (um HUD da BCS já tem as rotações, a mudança, as luzes e as temperaturas: daqui ficam as direções, os piscas e os avisos)
    const bcs = () => /^bcs_/.test(src.style()), OFF = { hudLightStyle: 'off', hudChip: 'off', hudKnockWarn: false, hudLaunch: false, hudPeak: false, hudBoost: false, hudRoApart: false, hudTyreWidget: 'off' };
    const fixed = { hudComfortMode: 'same', hudHybridMode: 'same', hudMEnabled: false };
    const listeners = [];
    settings.onChange((k, v) => listeners.forEach((fn) => fn(k === 'hudOn' || k === 'hudTest' ? 'hud' : k, v)));
    return {
        values: settings.values,
        get(k) {
            if (k === 'hud') return !settings.get('hudOn') ? 'off' : settings.get('hudTest') ? 'test' : 'on';
            if (bcs()) { if (k === 'hudStyle') return 'none'; if (k in OFF) return OFF[k]; if (/^hudShow/.test(k)) return false; }
            if (k === 'hudStyle') return src.style();
            if (k === 'hudPalette') return paletteOf(settings, src);
            return k in fixed ? fixed[k] : settings.get(k);
        },
        set(k, v) { if (k === 'hud') settings.set('hudOn', v !== 'off'); else if (!(k in fixed)) settings.set(k, v); },
        onChange(fn) { listeners.push(fn); },
        item: (k) => (settings.item ? settings.item(k) : null),
    };
}

function start(ctx0, src) {
    const log = QuietLog.wrap(ctx0.log), settings = facade(ctx0.settings, src), ctx = Object.assign({}, ctx0, { log, settings });
    const engine = new Engine({ settings, dataDir: ctx.dataDir, log });
    const gearbox = new GearboxTemp(ctx), diag = () => gearbox.diag();
    const twin = new TwinDme(diag, { dataDir: ctx.dataDir, log, vin: true });
    engine.setAuto(twin.redline);
    const knock = new KnockWatch(ctx, diag, { twin }), iat = new IatWatch(ctx, diag), fuel = new FuelWatch(ctx, diag, { diesel: () => engine.profile() === 'diesel', twin });
    const electrical = new Electrical(ctx, diag), tyres = new Tyres(log, settings);
    const torque = { v: null, t: 0 }, boost = { v: null, t: 0, first: null, moved: false }, extra = { gLat: { v: null, t: 0 }, gLong: { v: null, t: 0 }, outside: { v: null, t: 0 } };
    let gearMode = null, car = null, hud = null, lastShift = null;
    const keep = (e, v) => { e.v = v; e.t = Date.now(); }, fresh = (e, ms) => (e.v !== null && Date.now() - e.t < ms ? e.v : null);
    const demo = () => (src.demo ? src.demo() : null), data = () => { const d = demo(), c = car.data(); return d ? Object.assign({}, c, d) : c; };

    const own = {
        'de.bmw.infotainment.drivingexcitement.FES': {
            statusActualValueTorque2: (v) => { const raw = v && v.actualValueTorqueCrankshaft; if (typeof raw === 'number' && raw < 4095) { torque.v = Math.max(0, raw * 0.5 - 1023.5); torque.t = Date.now(); } },
            statusSwitchDriveDynamicSport2: (v) => {
                const raw = v && v.displayBoostPressure;
                if (typeof raw !== 'number' || raw === 255 || raw < 0) return;
                if (boost.first === null) boost.first = raw; else if (raw !== boost.first) boost.moved = true;
                boost.v = tyres.units.press === 'PSI' ? raw * 0.1 / 14.5038 : raw * 0.01; boost.t = Date.now();
            },
        },
        'de.bmw.infotainment.vehicle.CDS2': {
            statusLateralAccelerationMassCenter: (v) => { const raw = v && v.lateralAccelerationCentreOfGravity; if (typeof raw === 'number' && raw !== 65535) keep(extra.gLat, (raw * 0.002 - 65) / G0); },
            statusLongitudinalAccelerationMassCenter: (v) => { const raw = v && v.longitudinalAccelerationCentreOfGravity; if (typeof raw === 'number' && raw !== 65535) keep(extra.gLong, (raw * 0.002 - 65) / G0); },
        },
        'de.bmw.infrastructure.EnvironmentalInformation': { ExteriorTemperature: (v) => { const raw = v && v.temperatureExterior; if (typeof raw === 'number' && raw !== 255) keep(extra.outside, raw * 0.5 - 40); } },
        'de.bmw.infotainment.misc.MDrive': { dataDisplayGearbox: (v) => { const raw = v && v.displayProgramGearbox; gearMode = PROGRAMS[raw] || (raw === 0 || /^D/i.test(String(raw)) ? 'D' : null); } },
    };
    const call = Call.start({ log }), indicators = HudSignals.start({ log, dataDir: ctx.dataDir, settings });
    const watches = merge([{ [Engine.SIGNAL[0]]: engine.handlers() }, gearbox.handlers(), electrical.handlers(), tyres.handlers(), own, call.handlers(), indicators.handlers(), src.watches]);
    // o KombiIF pode só avisar de algumas mudanças: relê-se também a cada 10 s
    const kombi = watches[KOMBI]; delete watches[KOMBI];
    if (kombi && ctx.signals && ctx.signals.watch) ctx.signals.watch(KOMBI, '1', kombi, log, { pollMs: 10000 }).then((r) => { if (r.error) log.warn('KombiIF: ' + r.error); }).catch((e) => log.warn('KombiIF: ' + e));
    car = new Car(ctx, ['rpm', 'speed', 'temps', 'gear', 'clusterGear', 'dataGear', 'condition'], watches);

    const dmeGear = new DmeGear(ctx, diag), on = () => settings.get('hud') === 'on';
    const mirrorLamps = new MirrorLamps(ctx, diag, { speed: () => car.data().speed, needed: () => !indicators.blindSent(), on: indicators.readLamps });
    car.gearSource = () => dmeGear.value();

    /* ---------- limites e ponto de passagem ---------- */
    const limiter = new Limiter({ dataDir: ctx.dataDir, log }), shiftMap = new ShiftMap({ dataDir: ctx.dataDir, log }), launch = new LaunchScore({ dataDir: ctx.dataDir, log });
    const learning = () => settings.get('learn') !== false;
    const baseRedline = () => { const v = settings.get('redline'); return (typeof v === 'number' && v > 0 ? v : 0) || (settings.get('learnRedline') !== false ? limiter.value() : null) || engine.redline(); };
    const maxRpm = () => { const s = settings.get('rpmScale'); return typeof s === 'number' && s > 0 ? s : Math.ceil((baseRedline() + 800) / 1000) * 1000; };
    const redline = () => Math.min(baseRedline(), maxRpm());
    const learnedShift = (gear) => { if (settings.get('shiftMode') === 'fixed' || !G.isNum(gear) || gear < 1) return null; const r = shiftMap.shiftFor(gear); return G.isNum(r) ? Math.min(r, redline() - 150) : null; };
    const minShift = () => { const v = settings.get('minShift'); return typeof v === 'number' && v > 0 ? Math.min(v, redline() - 150) : 0; };
    const normalShift = (gear) => Math.max(2500, minShift(), learnedShift(gear) || redline() - settings.get('shiftBefore'));
    const limits = () => { car.setRedline(redline()); shiftMap.setRedline(redline()); };
    limits(); engine.onChange(limits); limiter.onChange(limits);
    settings.onChange((k, v) => {
        if (k === 'redline' || k === 'rpmScale') limits();
        if (k === 'learnRedline' && v === false) limiter.forget();
        if (k === 'forget' && v === true) { shiftMap.forget(); limiter.forget(); launch.forget(); if (hud) hud.resetLead(); log.info('o que foi aprendido foi apagado'); ctx0.settings.set('forget', false); }
    });
    function shiftPoint(oil, gear) {
        const n = normalShift(gear);
        if (!settings.get('coldGuard') || !G.isNum(oil)) return { rpm: n, cold: false };
        const warm = settings.get('warmOil'), cold = Math.min(engine.value('coldLimit', { diesel: 3000, petrol: 4500 }), n);
        if (oil >= warm) return { rpm: n, cold: false };
        return { rpm: Math.round((cold + (n - cold) * G.clamp((oil - 30) / (warm - 30), 0, 1)) / 50) * 50, cold: true };
    }

    /* ---------- passagens ---------- */
    const recent = [], cueState = {}, modeNow = () => (demo() ? 'M' : gearMode);
    let shifts = [], topRpm = 0, topSpeed = 0, hits = 0, atLimit = false, lastDemo = false;
    const lab = new Lab(ctx, { shiftMap, mode: () => src.drive(), gearbox: () => gearbox.value(), gLong: () => fresh(extra.gLong, 500), minTorque: () => settings.get('labMinTorque') });
    let peakRpm = 0, peakT = 0, lastGear = null, slowingUntil = 0, lastRpm = null, lastRpmT = 0, cue = null;
    function downshift(source) {
        const P = source || settings, mode = P.get('downCue') || 'slowing', d = data(), gm = modeNow();
        if (demo()) return mode === 'off' ? 0 : demo().down || 0;
        if (mode === 'off' || !G.isNum(d.gear) || d.gear < 2 || !(d.speed > 10)) return 0;
        if (mode === 'slowing' && (Date.now() > slowingUntil || gm === 'D' || gm === 'S')) return 0;
        if (!shiftMap.ratio(d.gear)) return 0;
        let n = 0;
        for (let g = d.gear - 1; g >= 1 && n < 3; g--) { const k = shiftMap.ratio(g); if (!k || d.speed * k > shiftPoint(d.oil, g).rpm - 300) break; n++; }
        return P.get('downTarget') !== 'best' ? n : ShiftMap.bestDrop(d.gear, n, (g) => d.speed * (shiftMap.ratio(g) || 0), shiftMap.bandStart(0.9));
    }
    const verdict = (rpm, target, cold) => (rpm >= redline() - 25 ? 'LIMITER' : rpm < target - 250 ? 'EARLY' : rpm > target + 200 ? (cold ? 'COLD REV' : 'LATE') : 'SPOT ON');
    const gradeOf = (rpm, sp, mode) => (mode === 'D' || mode === 'S' ? 'AUTO' : rpm < sp.rpm - 1500 ? 'CRUISE' : verdict(rpm, sp.rpm, sp.cold));
    const graded = (s) => s.verdict !== 'CRUISE' && s.verdict !== 'AUTO';
    function recordShift(t, from, to) {
        const rpm = Math.max.apply(null, recent.filter((r) => t - r[0] < 600).map((r) => r[1]));
        if (!(rpm > 2500)) return;
        const sp = shiftPoint(data().oil, from), gm = modeNow();
        lastShift = { at: Date.now(), from, to, rpm: Math.round(rpm), target: sp.rpm, verdict: gradeOf(rpm, sp, gm) }; shifts.unshift(lastShift); shifts.length = Math.min(shifts.length, 40);
        if (hud && learning() && !demo()) hud.upshift(rpm);
    }
    function clearShifts() { shifts = []; lastShift = null; topRpm = topSpeed = hits = 0; }
    function feed(d, t) {
        if (!G.isNum(d.rpm)) { Hud.shiftCue(cueState, null, t, 0, 0, 0); cue = null; return; }
        recent.push([t, d.rpm, d.speed]); while (recent.length && t - recent[0][0] > 1200) recent.shift();
        cue = Hud.shiftCue(cueState, d.rpm, t, shiftPoint(d.oil, d.gear).rpm, redline(), hud ? hud.lead() : 200, d.gear, undefined, Hud.revOf(settings));
        const back = recent.find((r) => t - r[0] <= 500), now = Date.now(), hold = settings.get('peakHold') * 1000;
        if (back && G.isNum(back[2]) && G.isNum(d.speed) && t - back[0] >= 300 && (back[2] - d.speed) * 1000 / (t - back[0]) >= 6) slowingUntil = now + 800;
        if (!!demo() !== lastDemo) { lastDemo = !!demo(); clearShifts(); }      // (a demonstração não fica no registo)
        topRpm = Math.max(topRpm, d.rpm); if (G.isNum(d.speed)) topSpeed = Math.max(topSpeed, d.speed); { const lim = d.rpm >= redline() - 60; if (lim && !atLimit) hits++; atLimit = lim; }
        if (d.rpm >= peakRpm || (hold > 0 && now - peakT > hold)) { peakRpm = d.rpm; peakT = now; }
        if (!demo() && !car.data().demo) {
            if (G.isNum(d.speed)) launch.feed(t, d.speed);
            lab.feed(d, t, now - torque.t < 300 ? torque.v : null);
            if (learning()) shiftMap.feed(t, { rpm: d.rpm, speed: d.speed, gear: d.gear, torque: now - torque.t < 300 ? torque.v : null });
            if (d.rpm !== lastRpm) { lastRpm = d.rpm; lastRpmT = now; }
            const pr = Engine.PROFILES[engine.profile()].redline;
            if (now - lastRpmT < 300 && learning() && settings.get('learnRedline') !== false) limiter.feed(t, { rpm: d.rpm, gear: d.gear, speed: d.speed, warm: G.isNum(d.oil) && d.oil >= settings.get('warmOil') }, pr - 1000, pr + 1500);
        }
        const g = d.gear;
        if (G.isNum(g) && g > 0 && G.isNum(lastGear) && lastGear > 0 && g === lastGear + 1) recordShift(t, lastGear, g);
        if (G.isNum(g)) lastGear = g;
    }
    car.onSample((d, t) => { if (!demo()) feed(d, t); }, () => { recent.length = 0; lastGear = null; cue = null; Object.keys(cueState).forEach((k) => { delete cueState[k]; }); });

    /* ---------- leituras lentas ---------- */
    const every = (ms, fn) => { const t = setInterval(() => { try { fn(); } catch (e) { log.warn('redline: ' + (e && e.message || e)); } }, ms); if (t.unref) t.unref(); return t; };
    every(1000, () => {
        const d = car.data();
        if (on() && !demo() && settings.get('gearFromEngine') === true && (d.gearGuessed || d.gearFrom === 'engine') && G.isNum(d.rpm) && d.rpm > 400) dmeGear.start(); else dmeGear.stop();
        if (((hud && hud.wantsIntake()) || (src.wantsIntake && src.wantsIntake())) && !demo()) iat.start(); else iat.stop();
    });
    every(100, () => { if (!demo()) launch.idle(Date.now()); });
    every(5000, () => { if (gearbox.link) twin.on(); engine.setAuto(twin.redline); });

    /* ---------- direções e HUD ---------- */
    let nav = null;
    try {
        let tracker = null;
        const probe = require('./navlog').start(ctx, log, (s, f, v, at) => { if (tracker) tracker.tap(s, f, v, at); },
            { wanted: () => on() && settings.get('hudNav') !== 'off', routing: () => !!tracker && tracker.routing(), onGlass: () => false });
        tracker = nav = require('./nav').start(ctx, log, probe);
    } catch (e) { log.warn('direções não disponíveis: ' + (e && e.message || e)); }
    const boostNow = () => { const d = demo(); return d ? d.boost : boost.moved && Date.now() - boost.t < 2000 ? boost.v : null; };
    const extras = () => {
        const d = demo(), c = car.data(), e = Object.assign(electrical.value(), { tyres: tyres.value(), torque: Date.now() - torque.t < 2000 ? torque.v : null, gLat: fresh(extra.gLat, 2000), gLong: fresh(extra.gLong, 2000), outside: fresh(extra.outside, 600000), iat: iat.value(),
            knock: knock.value().retard, fuelLph: G.isNum(c.rpm) && c.rpm <= 400 && fuel.worked() ? 0 : fuel.value().lph, kmh: c.speed });
        // a carga que o carro anuncia serve, sem perguntar à bateria
        const s = src.soc ? src.soc() : null; if (s !== null) e.hvSoc = s;
        const far = src.erange ? src.erange() : null; if (far !== null) e.hvRange = far;
        e.pct = src.percent ? src.percent() : null; if (d) Object.assign(e, d.extras, { kmh: d.speed });
        // a potência elétrica: a medida na bateria, se for lida; senão a que o painel mostra (power.js)
        const el = src.electric ? src.electric() : null; e.hvMeasured = !d && G.isNum(e.hvKw) ? e.hvKw : null; if (el && (d || e.hvMeasured === null)) e.hvKw = el.kw; if (el) e.hvBarKw = [el.regenMax, el.max];
        return e;
    };
    const hvReads = { start: (w) => electrical.start(Object.assign({}, w, src.soc && src.soc() !== null ? { hvSoc: false, hv: !!w.hvKw } : {})), stop: () => electrical.stop() };
    hud = Hud.start(ctx, {
        intake: () => iat.value(), nav: nav ? { view: (m) => (src.turn && src.turn() && m !== 'off' ? { show: src.turn(), giveWay: false } : nav.view(m)), routing: () => nav.routing() } : null,
        data, shiftPoint, redline, maxRpm, gearbox, knock, fuel, electrical: hvReads, tyres: { value: () => (demo() && demo().extras.tyres) || tyres.value() }, downshift,
        ringing: () => call.ringing(), indicators: () => (demo() ? demo().indicators || indicators.value() : indicators.value()), mirrorLamps,
        peak: () => peakRpm, chip: () => (lastShift && graded(lastShift) && Date.now() - lastShift.at < 1500 ? { verdict: lastShift.verdict, at: lastShift.at } : null),
        mode: modeNow, launch: (now, mph) => launch.last(now, mph), driveMode: () => src.drive(), boost: boostNow, extras,
        electric: src.electric, gauge: src.gauge, hidden: src.hidden, hold: src.hold,
    });
    const blink = () => Math.floor(Date.now() / 100) % 2 === 0;
    /* para o menu (menu.js): as mesmas contas, sem as repetir */
    const menu = {
        data, demo: () => !!demo(), redline, maxRpm, shiftPoint, normalShift, cue: () => cue, peak: () => peakRpm, downshift: () => downshift(), intake: () => iat.value(), electric: () => (src.electric ? src.electric() : null),
        shifts: () => shifts, graded, top: () => ({ rpm: topRpm, speed: topSpeed, hits }), clear: () => { clearShifts(); peakRpm = 0; }, hud, shiftMap, limiter, launch, learning, lab, tyres: () => tyres.value(), tyresSeen: () => tyres.seen(), indicators: () => indicators.value(),
        redlineFrom: () => (settings.get('redline') > 0 ? 'escolhida à mão' : settings.get('learnRedline') !== false && limiter.value() ? 'aprendida' : 'do tipo de motor'), lead: () => hud.learned(), forget: (k) => { if (k === 'map' || k === 'all') shiftMap.forget(); if (k === 'redline' || k === 'all') limiter.forget(); if (k === 'lead' || k === 'all') hud.resetLead(); if (k === 'all') launch.forget(); },
    };
    return {
        menu, ringing: () => call.ringing(), turning: () => { try { const v = nav && settings.get('hudNav') !== 'off' ? (src.turn && src.turn() ? { show: true } : nav.view(settings.get('hudNav'))) : null; return !!(v && v.show); } catch (e) { return false; } },
        car, hud, data, redline, maxRpm, shiftPoint, feed, boost: boostNow, extras, log,
        blind: () => { const d = demo(), i = d ? d.indicators || indicators.value() : indicators.value(); return { left: (i && i.blindL) || null, right: (i && i.blindR) || null }; }, gearboxTemp: () => gearbox.value(), lastShift: () => (lastShift && graded(lastShift) ? lastShift : null), resetPeak: () => { peakRpm = 0; },
        /** Para as luzes: { count 0..1, flash (aceso agora), on (a piscar) }. */
        lights: () => { const d = data(); if (!cue || !G.isNum(d.rpm)) return { count: 0, flash: false, on: false }; const f = cue.shift || cue.limiter; return { count: f ? 1 : G.clamp((d.rpm - cue.from) / Math.max(1, cue.at - cue.from), 0, 1), flash: f && blink(), on: f }; },
    };
}
module.exports = { start, merge, facade };
