// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/*
 * The cruise control and the speed limiter, as the car says them (1.42.0). No name of such a signal is known to us, and cars differ: so the names are looked for in the head unit's own catalogue
 * (find()), a few of them are listened to, and what they say is read by its names (leaves(), Cruise). Only listened to: nothing is called, nothing is set.
 *
 * Never a number that is not certain. Which unit and step a set speed has is not in the catalogue. So it is learned, from the car alone: while the control is on and has held the car for HOLD_MS, the
 * set speed is the car's speed; the one step (STEPS) for which that is so is kept for good. Until then nothing is shown: a signal whose name only sounds like it never becomes a sign.
 * A limiter does not hold the car at its number: it is shown once a control of the same interface has taught the step.
 *
 * BMW's own (1.46.0): the cluster's display data says it whole: which lamp, its state, the set speed as shown and its unit. Where the catalogue has it (EXACT) it is read by its exact names (ldm()), at once,
 * nothing to learn; what was found by a likely name counts only while this has said nothing. The names: JittersCluster (MIT), read from a head unit's catalogue; not seen on a car by us.
 *
 * 1.48.0, after the owner's photo (29 Dec 2026): his car has these three, and gives our service none of them. So the app asks for them too (app.json) and hands them over (link.js). The older DisplayDataServer
 * has other names than 2 (dds1()); FASuS says which function drives and the speed asked for, in a unit not known: its number shows once learned as below, its lamp at once (fas()).
 */
const EXACT = [['de.bmw.infotainment.displaydata.DisplayDataServer2', 'functionalLibraryData'], ['de.bmw.infotainment.displaydataserver.DisplayDataServer', 'functionalLibraryData'], ['de.bmw.infotainment.fasus.FASuS', 'displayDriverAssistenceSystemLongitudinalGuidance']], OLD_MS = 10000;
const ICONS = ['OFF', 'SLD', 'HDC', 'DCC', 'DCC_DEGRADED', 'ACC_WITHOUT_TARGET_OBJECT', 'ACC_WITH_TARGET_OBJECT'], STATES = ['OFF', 'STANDBY', 'ACTIVE', 'OVERRIDE', 'GO_REQUEST', 'BRAKE_ONLY', 'TAKE_OVER_REQUEST', 'WARNING_FOR_SLD'];
const SYMS = ['OFF', 'DCC', 'DCC_ASSIST', 'ACC', 'ACC_ASSIST', 'ACC_AUTO', 'HDC', 'SLD'], SYM_STATES = ['OFF', 'ACTIVE', 'OVERRIDE', 'STANDBY', 'CRITICAL', 'BRAKE_ONLY'], FUNCS = ['KEINE_LAENGSDYNAMIKFUNKTION_AKTIV', 'XCC_AKTIV', 'HDC_AKTIV', 'SLD_AKTIV'];
const UNITS = ['OFF', 'KMH', 'MPH'], COLOURS = ['OFF', 'ACTIVE_GREEN', 'INACTIVE_GREY'];
// (DCC and ACC as they are written: not the acc of acceleration)
const SHORT = /(^|[a-z_.])(DCC|ACC)([A-Z][a-z]|[_0-9.]|$)/, either = (re) => ({ test: (s) => re.test(s) || SHORT.test(s) });
const WANT = either(/cruise|limiter|tempomat|geschwindigkeitsregel|(set|desired|wunsch|soll)_?(speed|geschw|velocity)|(speed|geschwindigkeit)s?_?(set(?!t)|limiter|begrenz|limitation|limitdevice|regel)|speed_?limit_?(device|function|manual)|(manual|driver)_?speed_?limit|longitudinal_?(guidance|control|assist)/i);
const NOT = /traffic|sign_?recog|verkehrsz|navigation|\bmap|gear|rpm|wiper|fan|blower|window|volume|warning_?limit|winter/i;
const SPEED = /speed|geschw|velocity/i, GOAL = either(/set(?!t)|desired|target|wunsch|soll|limit|cruise|regel/i), STATE = /status|state|mode|qualifier|activ|aktiv|function|funktion|control/i;
const MOST = 6, DEPTH = 4;
const STEPS = [1, 1.609344, 0.1, 0.01, 0.015625, 0.5], HOLD_MS = 4000, NEAR = 2.5, FROM = 28, FAIR = 0.75;

/* the catalogue -> [{ iface, field }], the likeliest first: a field or event whose own name, or a member's, speaks of it */
function find(all) {
    const dt = all.datatypes || {}, out = [];
    const names = (ref, deep) => { const def = dt[ref]; if (!def || deep > DEPTH) return []; let l = def.extends ? names(def.extends, deep + 1) : []; (def.members || []).forEach((m) => { l = l.concat(m.name, names(m.dataRef, deep + 1)); }); return def.dataRef ? l.concat(names(def.dataRef, deep + 1)) : l; };
    const ifs = all.interfaces || {};
    Object.keys(ifs).forEach((iface) => {
        const i = ifs[iface] || {}; if (NOT.test(iface)) return;
        const look = (n, refs, heard) => {
            if (!heard || NOT.test(n)) return;
            const m = refs.reduce((a, r) => a.concat(names(r, 0)), []), own = WANT.test(n) || WANT.test(iface.split('.').pop()), in_ = m.filter((x) => WANT.test(x) && !NOT.test(x)); if (!own && !in_.length) return;
            const goal = m.concat(n).some((x) => SPEED.test(x) && GOAL.test(x)); if (!goal && !m.concat(n).some((x) => STATE.test(x))) return;
            out.push({ iface: iface, field: n, rank: (own ? 2 : 0) + (goal ? 3 : 0) + (/\.dass\.|driverassist|kombi|display/i.test(iface) ? 1 : 0) + Math.min(2, in_.length) });
        };
        Object.keys(i.fields || {}).forEach((n) => look(n, [i.fields[n].dataRef], i.fields[n].notifier || i.fields[n].getter));
        Object.keys(i.events || {}).forEach((n) => look(n, (i.events[n].outputs || []).map((o) => o.dataRef), true));
    });
    const own = EXACT.filter((q) => ifs[q[0]] && ((ifs[q[0]].fields || {})[q[1]] || (ifs[q[0]].events || {})[q[1]])).map((q) => ({ iface: q[0], field: q[1] }));
    // (a likely name only where none of the exact ones is there)
    return own.length ? own : out.sort((a, b) => b.rank - a.rank).slice(0, MOST).map((q) => ({ iface: q.iface, field: q.field }));
}

/* the part of the cluster's display data with the cruise control's lamp in it; null: it has none */
const MARKS = ['ldmIconId', 'ldmSym', 'activeFunctionDriverAssistenceSystemLDM'];
function ldmOf(v, deep) { if (!v || typeof v !== 'object') return null; if (MARKS.some((m) => v[m] !== undefined)) return v; if ((deep || 0) > 1) return null; const k = Object.keys(v); for (let i = 0; i < k.length; i++) { const q = ldmOf(v[k[i]], (deep || 0) + 1); if (q) return q; } return null; }
const sayOf = (word) => (n, x, l) => (typeof x === 'number' ? (word && word(n, x)) || l[x] || '' : String(x === undefined || x === null ? '' : x)).toUpperCase().replace(/^LDM_(SYM_)?/, '').replace(/ /g, '_');
const kindOf = (w) => (/^SLD/.test(w) ? 'lim' : /^ACC/.test(w) ? 'acc' : /^(DCC|XCC)/.test(w) ? 'cc' : null);
/* the older one: { on, what, raw: its number or null, in a unit not known }; null: no lamp */
function dds1(d, word) {
    const say = sayOf(word), what = kindOf(say('ldmSym', d.ldmSym, SYMS)), state = say('ldmSymColor', d.ldmSymColor, SYM_STATES).replace('UEBERTRETEN', 'OVERRIDE'); if (!what || SYM_STATES.indexOf(state) < 1) return null;
    return { on: state !== 'STANDBY', what: what, raw: numOf(d.cruiseCtrlSpeedHUD) };
}
/* FASuS: the same; it names a function only while that one works */
function fas(d, word) { const what = kindOf(sayOf(word)('activeFunctionDriverAssistenceSystemLDM', d.activeFunctionDriverAssistenceSystemLDM, FUNCS)); return what && { on: true, what: what, raw: numOf(d.valueRequestSpeed) }; }
const numOf = (n) => (typeof n === 'number' && isFinite(n) && n > 0 && NONE.indexOf(n) < 0 && n < 65000 ? n : null), NONE = [255, 254, 4095, 4094, 1023, 511, 65535, 65534];
/* what of it is worth handing over from the app to the service (it comes many times a second, with much else in it) */
function slim(v) { const d = ldmOf(v); if (!d) return v && v.speed ? { speed: v.speed } : v; if (d.activeFunctionDriverAssistenceSystemLDM !== undefined) return d; const o = {}; Object.keys(d).forEach((k) => { if (/^(ldm|cruise|activeFunction|valueRequest|speed$)/i.test(k)) o[k] = d[k]; }); if (!o.speed && v.speed) o.speed = v.speed; return o; }
/* DisplayDataServer2 -> { on, what, kmh (null: none shown) }; null: no lamp (off, hill descent, or a word not known); undefined: this is not such data */
function ldm(v, word) {
    const d = ldmOf(v); if (!d || d.ldmIconId === undefined) return undefined;
    const say = sayOf(word), s = d.ldmSetSpeed || {}, u = (d.speed || v.speed || {}).unitFirstSpeed;
    const icon = say('ldmIconId', d.ldmIconId, ICONS), what = kindOf(icon); if (!what) return null;
    const state = say('ldmIconState', d.ldmIconState, STATES), colour = say('ldmSetSpeedColour', s.ldmSetSpeedColour, COLOURS), unit = say('unitFirstSpeed', u, UNITS); if (STATES.indexOf(state) < 1) return null;
    // (the number only as BMW shows it: its colour on, its unit said, and one a car can be set to)
    const n = s.ldmSetSpeedValue, kmh = typeof n === 'number' && isFinite(n) && /GREEN|GREY/.test(colour) ? (/^MPH/.test(unit) ? n * 1.609344 : /^KM/.test(unit) ? n : null) : null;
    return { on: state !== 'STANDBY', what: what, kmh: kmh !== null && kmh >= 5 && kmh <= 270 ? kmh : null };
}

/* a value as a flat list: [[path of names, value]] */
function leaves(v, at, out, deep) {
    out = out || []; at = at || []; if (v === null || v === undefined || (deep || 0) > 6 || out.length > 80) return out;
    if (Array.isArray(v)) v.slice(0, 4).forEach((q) => leaves(q, at, out, (deep || 0) + 1)); else if (typeof v === 'object') Object.keys(v).forEach((k) => leaves(v[k], at.concat(k), out, (deep || 0) + 1)); else out.push([at, v]);
    return out;
}
/* what a state's word means: true on, false ready but not holding, null off, undefined: it does not say */
function stateOf(w) {
    if (w === true) return true; if (w === false) return null;
    const s = String(w).toUpperCase(); if (!/[A-Z]{2}/.test(s) || /INVALID|UNGUELTIG|SNA|INIT|RESERV|FEHLER|ERROR/.test(s)) return undefined;
    if (/STAND_?BY|PASSIV|INTERRUPT|UNTERBROCHEN|SUSPEND|READY|BEREIT|PAUSE/.test(s)) return false;
    if (/(^|_)(OFF|AUS|NOT|NICHT|NO|KEIN\w*|UNAVAILABLE)(_|$)|INACTIV|INAKTIV|DEACTIV|DEAKTIV/.test(s)) return null;
    return /ACTIV|AKTIV|(^|_)(ON|EIN|ENGAGED|REGEL\w*|CONTROLLING|HOLD\w*)(_|$)/.test(s) ? true : undefined;
}
const whatOf = (s) => (/limiter|limitation|begrenz|limit_?(device|function|manual)|manual_?speed_?limit/i.test(s) ? 'lim' : /(^|[a-z_.])ACC([A-Z_0-9.]|$)|distance|abstand|adaptive/.test(s) ? 'acc' : 'cc');

class Cruise {
    /* o: { kept: () => what was learned: { key: step }, keep: (it) => {}, log } */
    constructor(o) { this.o = o; this.by = {}; this.own = {}; this.raw = {}; this.steps = Object.assign({}, o.kept && o.kept()); }

    /* key: interface and field; word(member, number): the catalogue's word for it, or '' */
    hear(key, v, word, t) {
        if (EXACT.some((q) => q[0] + '.' + q[1] === key)) {
            const d = ldmOf(v); if (!d) { this.raw[key] = v; return; }
            this.raw[key] = slim(v);
            const two = d.ldmIconId !== undefined, x = two ? ldm(v, word) : d.ldmSym !== undefined ? dds1(d, word) : fas(d, word), s = JSON.stringify(x), was = this.own[key];
            if ((!was || was.s !== s) && this.o.log) this.o.log.info('cruise: ' + key.split('.').slice(-2)[0] + ' says ' + s);
            // (only told on a change: never too old)
            this.own[key] = { is: x, s: s, at: t, stays: d.activeFunctionDriverAssistenceSystemLDM !== undefined };
            if (!two) this.by[key] = { on: x ? x.on : null, set: x ? x.raw : null, what: x ? x.what : 'cc', at: t, raw: this.raw[key], fit: this.by[key] && this.by[key].fit };
            return;
        }
        const l = leaves(v), name = key.split('.').pop(); let on, set = null, path = '';
        l.forEach((q) => {
            const own = q[0][q[0].length - 1] || name, all = name + '.' + q[0].join('.');
            if (STATE.test(own) && (WANT.test(all) || WANT.test(key))) { const x = stateOf(typeof q[1] === 'number' ? word(own, q[1]) : q[1]); if (x !== undefined && (on === undefined || x === true || (x === false && on === null))) on = x; }
            if (typeof q[1] === 'number' && isFinite(q[1]) && SPEED.test(own) && GOAL.test(all) && !STATE.test(own) && q[1] > 0 && q[1] < 65000 && [255, 254, 4095, 1023, 511, 65535, 65534].indexOf(q[1]) < 0) { set = q[1]; path = all; }
        });
        const was = this.by[key]; this.by[key] = { on: on, set: set, what: whatOf(name + '.' + path + '.' + l.map((q) => q[0].join('.')).join('.') + '.' + key), at: t, raw: v, since: was && was.on === on && was.set === set ? was.since : t };
    }

    /* the car's speed, km/h: teaches the step */
    speed(kmh, t) {
        Object.keys(this.by).forEach((key) => {
            const c = this.by[key]; if (c.on !== true || c.set === null || c.what === 'lim' || this.steps[key]) { c.fit = null; return; }
            if (kmh < FROM) { c.fit = null; return; }
            const ok = STEPS.filter((k) => Math.abs(c.set * k - kmh) <= NEAR); if (!ok.length) { c.fit = null; return; }
            if (!c.fit || c.fit.set !== c.set) c.fit = { set: c.set, from: t, n: 0, by: {} };
            c.fit.n++; ok.forEach((k) => { c.fit.by[k] = (c.fit.by[k] || 0) + 1; });
            if (t - c.fit.from < HOLD_MS || c.fit.n < 5) return;
            const sure = STEPS.filter((k) => (c.fit.by[k] || 0) / c.fit.n >= FAIR); if (sure.length !== 1) return;
            this.steps[key] = sure[0]; if (this.o.keep) this.o.keep(Object.assign({}, this.steps)); if (this.o.log) this.o.log.info('cruise: the set speed of ' + key + ' is known: ' + c.set + ' x ' + sure[0] + ' at ' + Math.round(kmh) + ' km/h');
        });
    }

    /* what is shown: { on, what, kmh (null: none set) }, or null: nothing certain. One that holds the car goes before one that waits */
    now(t) {
        // (BMW's own data first, in EXACT's order: the first that has a lamp, FASuS last as it knows no pause; a number it does not have, from another that has)
        const own = EXACT.map((q) => q[0] + '.' + q[1]).filter((k) => this.own[k]).filter((k) => this.own[k].stays || t === undefined || t - this.own[k].at <= OLD_MS);
        if (own.length) {
            const l = own.map((k) => { const x = this.own[k].is; if (!x || x.kmh !== undefined) return x; const s = this.steps[k], v = s && x.raw !== null ? x.raw * s : null; return { on: x.on, what: x.what, kmh: v !== null && v >= 5 && v <= 270 ? v : null }; }).filter(Boolean);
            if (!l.length) return null;
            const n = l.find((x) => x.kmh !== null && x.what !== undefined && (x.what === 'lim') === (l[0].what === 'lim')); return { on: l[0].on, what: l[0].what, kmh: n ? n.kmh : null };
        }
        if (Object.keys(this.own).length) return null;        // (heard, and all of it old)
        const step = (c) => this.steps[c.key] || (c.what === 'lim' ? this.stepOf(c.key) : null);
        const l = Object.keys(this.by).map((k) => Object.assign({ key: k }, this.by[k])).filter((c) => step(c) && (c.on === true || (c.on === false && c.set !== null))); if (!l.length) return null;
        const rank = (c) => (c.on ? 4 : 0) + (c.set !== null ? 2 : 0) + (c.what === 'lim' ? 0 : 1);
        const c = l.sort((a, b) => rank(b) - rank(a))[0], k = step(c), kmh = k && c.set !== null ? c.set * k : null; return { on: c.on, what: c.what, kmh: kmh !== null && kmh >= 5 && kmh <= 270 ? kmh : null };
    }
    /* a limiter never holds the car at its number: it has the step of a control of the same interface */
    stepOf(key) { const i = key.slice(0, key.lastIndexOf('.')), l = Object.keys(this.steps).filter((k) => k.slice(0, k.lastIndexOf('.')) === i); return l.length ? this.steps[l[0]] : null; }

    /* for a photo: what is listened to, and what it says */
    lines(found) { return (found || []).map((q) => { const k = q.iface + '.' + q.field, own = this.own[k], v = own || this.raw[k] ? this.raw[k] : this.by[k] && this.by[k].raw; return k.replace(/^de\.bmw\.(infotainment\.)?/, '') + ' = ' + (v ? JSON.stringify(v).slice(0, 420) + (this.steps[k] ? '  (x ' + this.steps[k] + ')' : '') + (own ? '  -> ' + own.s : '') : 'nothing yet'); }); }
}
module.exports = { find, ldm, dds1, fas, slim, ldmOf, EXACT, OLD_MS, leaves, stateOf, whatOf, Cruise, WANT, STEPS, HOLD_MS };
