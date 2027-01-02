// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/*
 * The speed as BMW's HUD shows it. One file for both: apps/bcs_cluster_theme/bmw_speed.js and native/bcs-nav-map/patch/bmw_speed.js are the same (test_cluster.js, test_bmw_speed.js).
 *
 * Worked out: the car's real speed + 1.5 %, LAG_MS later (the owner's video of the HUD, 29 Dec 2026).
 * BMW's own: the cluster's display data (DisplayDataServer functionalLibraryData) has a speed { kmH }. Whether that is the number BMW shows, or only the real speed, nobody has said: so it is measured,
 * on each car, by listening alone. While the car holds a speed over FROM km/h the two are compared: BMW's display stands about 1.5 % above the real speed, a second real speed does not. Only what is
 * clearly the first is ever shown, and never where it is far from the worked-out number; until then, and wherever it is missing or old, the worked-out number shows.
 * When it comes is measured too, as the car gains and loses speed (the mean of both, so that rounding does not count): it is held for what is left of LAG_MS.
 */
const IFACE = 'de.bmw.infotainment.displaydataserver.DisplayDataServer', FIELD = 'functionalLibraryData';
const LAG_MS = 275, OVER = 0.015, FROM = 60, SPEEDS = 6, EACH = 3, STEADY_MS = 1000, STEADY = 0.6, EVERY_MS = 250, FRESH_MS = 3000, QUIET_MS = 500, STEPS = 6, KEEP_MS = 2500, MILE = 1.609344;
const isNum = (v) => typeof v === 'number' && isFinite(v);
/* km/h, not rounded; null: none */
const dial = (k) => (!isNum(k) || k < 0 || k >= 400 ? null : k < 0.8 ? 0 : k * (1 + OVER));
/* { v: km/h, unit: what one of its steps is in km/h }, or null */
function read(raw) {
    const s = raw && raw.speed; if (!s || typeof s !== 'object') return null;
    for (const k of Object.keys(s)) { const u = /^km_?p?h$/i.test(k) ? 1 : /^(mph|mi_?h|miles?_?p?h)$/i.test(k) ? MILE : 0, v = s[k]; if (u && isNum(v) && v >= 0 && v * u < 400) return { v: v * u, unit: u, whole: Math.abs(v - Math.round(v)) < 1e-6 }; }
    return null;
}
const middle = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];

class BmwSpeed {
    /* o: { kept: what was learned before, keep: (it) => {}, changed: () => {}, log: (text) => {} } */
    constructor(o) {
        this.o = o || {}; this.hist = []; this.got = null; this.sample = ''; this.at = 0; this.seq = 0; this.last = null; this.by = {}; this.up = []; this.down = []; this.heard = 0; this.near = null;
        this.is = null; this.lag = null; this.adopt(this.o.kept);
    }
    /* learned at an earlier start */
    adopt(k) { if (!k || this.is !== null) return; if (k.is === 'yes' && isNum(k.lag)) { this.is = 'yes'; this.lag = k.lag; this.mean = k.mean; } else if (k.is === 'no') { this.is = 'no'; this.mean = k.mean; } }
    get ready() { return this.is === 'yes' && this.lag !== null; }
    get done() { return this.is === 'no' || this.ready; }

    /* the real speed as it comes */
    real(k, t) {
        if (this.done || !isNum(k)) return;
        const h = this.hist; if (h.length && t < h[h.length - 1][0]) h.length = 0;
        h.push([t, k]); while (h.length > 2 && h[1][0] < t - KEEP_MS) h.shift();
    }
    /* the speed held for STEADY_MS, or null */
    _steady(t) {
        const h = this.hist, n = h.length; if (!n || h[0][0] > t - STEADY_MS || t - h[n - 1][0] > KEEP_MS) return null;
        let lo = 1e9, hi = 0, sum = 0, c = 0;
        for (let i = n - 1; i >= 0; i--) { const k = h[i][1]; lo = Math.min(lo, k); hi = Math.max(hi, k); sum += k; c++; if (h[i][0] <= t - STEADY_MS) break; }
        return hi - lo <= STEADY ? sum / c : null;
    }
    /* BMW's display data as it comes */
    bmw(raw, t) {
        if (this.is === 'no') return;
        const s = read(raw);
        if (!this.heard++) this._log('BMW\'s display data is heard: speed ' + JSON.stringify(raw && raw.speed));
        if (!s) return;
        this.sample = JSON.stringify(raw.speed);
        if (!this.done) this._learn(s, t);
        this.last = s;
        if (!this.ready) return;
        const n = ++this.seq, wait = Math.max(0, LAG_MS - this.lag), take = () => { if (this.got && n < this.got.n) return; const was = this.got; this.got = { v: s.v, unit: s.unit, whole: s.whole, n: n, at: Date.now() }; if ((!was || was.v !== s.v) && this.o.changed) this.o.changed(); };
        if (wait < 5) take(); else { const w = setTimeout(take, wait); if (w.unref) w.unref(); }
    }
    _learn(s, t) {
        const r = this.is === null ? this._steady(t) : null;
        if (r !== null && r >= FROM && (t - this.at >= EVERY_MS || t < this.at)) { this.at = t; const b = this.by[Math.round(r)] = this.by[Math.round(r)] || { n: 0, r: 0, d: 0 }; b.n++; b.r += r; b.d += s.v - r; this._judge(); }
        // a step of its number, against when the worked-out number passed the middle of it
        const a = this.last; if (!a || a.unit !== s.unit) return;
        const from = Math.round(a.v / a.unit), to = Math.round(s.v / s.unit), h = this.hist; if (Math.abs(to - from) !== 1) return;
        const line = (from + to) / 2 * s.unit / (1 + OVER), dir = to - from;
        for (let i = h.length - 1; i > 0; i--) {
            const p = h[i - 1], q = h[i], dt = q[0] - p[0]; if (!((q[1] - line) * dir >= 0 && (p[1] - line) * dir < 0)) continue;
            const late = t - (p[0] + (line - p[1]) / (q[1] - p[1]) * dt);
            if (dt > 0 && dt < 500 && Math.abs(q[1] - p[1]) / dt * 1000 >= 2 && late <= 1200) { const l = dir > 0 ? this.up : this.down; l.push(late); if (l.length > 15) l.shift(); }
            break;
        }
        if (this.lag === null && this.up.length >= STEPS && this.down.length >= STEPS) { this.lag = Math.round(Math.max(0, (middle(this.up) + middle(this.down)) / 2)); this._log('BMW\'s speed comes ' + this.lag + ' ms after the real one'); this._keep(); }
    }
    _judge() {
        const l = Object.keys(this.by).map((k) => this.by[k]).filter((b) => b.n >= EACH); if (l.length < SPEEDS) return;
        const over = l.reduce((a, b) => a + b.d / b.n, 0) / l.length, r = l.reduce((a, b) => a + b.r / b.n, 0) / l.length, want = r * OVER;
        this.mean = [Math.round(over * 100) / 100, Math.round(r)];
        // (between the two: not certain, more is listened to)
        const is = over >= 0.65 * want && over <= want + 1 + r * 0.01 ? 'yes' : over <= 0.35 * want || over > want + 1 + r * 0.01 ? 'no' : null;
        if (is) { this.is = is; this._log('BMW\'s display data ' + (is === 'yes' ? 'is the speed BMW shows' : 'is not the speed BMW shows') + ': ' + over.toFixed(2) + ' km/h over the real one at ' + Math.round(r)); this._keep(); }
    }
    _keep() { if (this.done) { this.hist.length = 0; if (this.o.keep) this.o.keep({ is: this.is, lag: this.lag, mean: this.mean }); } }
    _log(m) { if (this.o.log) this.o.log(m); }

    /* what to show now (one silent for QUIET_MS may only be a number that has not changed: it counts as long as the worked-out one is close to it): k: the real speed, already LAG_MS late. { v: km/h, bmw: is it BMW's own }, or null. BMW's whole number holds the needle within its half step */
    pick(k, t) {
        const f = dial(k), g = this.got; if (f === null) return null;
        if (!this.ready || !g || t - g.at > FRESH_MS || t < g.at || Math.abs(g.v - f) > (t - g.at > QUIET_MS ? 1 : 2.5 + f * 0.02)) return { v: f, bmw: false };
        return { v: g.whole || g.unit !== 1 ? Math.max(0, Math.max(g.v - 0.499 * g.unit, Math.min(g.v + 0.499 * g.unit, f))) : g.v, bmw: true };
    }

    /* for a photo and the log */
    lines() {
        const n = Object.keys(this.by).filter((k) => this.by[k].n >= EACH).length, m = this.mean ? ' (' + (this.mean[0] < 0 ? '' : '+') + this.mean[0] + ' km/h at ' + this.mean[1] + ')' : '';
        const l = ['Speed: ' + (this.ready ? 'BMW\'s own number' + m + ', it comes ' + this.lag + ' ms after the real one' : 'worked out, real + 1.5 %. ' + (this.is === 'no' ? 'BMW\'s display data is not the HUD\'s number' + m : !this.heard ? 'BMW\'s display data: nothing heard' : !this.sample ? 'BMW\'s display data has no speed in it'
            : 'Checking BMW\'s: ' + (this.is === 'yes' ? 'it is the HUD\'s' + m : Math.min(n, SPEEDS) + ' of ' + SPEEDS + ' steady speeds over ' + FROM + ' km/h') + ', timing ' + Math.min(this.up.length, STEPS) + ' of ' + STEPS + ' up, ' + Math.min(this.down.length, STEPS) + ' of ' + STEPS + ' down'))];
        const d = Object.keys(this.by).map((k) => k + ': ' + (this.by[k].d / this.by[k].n).toFixed(1)); if (d.length) l.push('BMW\'s less the real one, by speed: ' + d.slice(0, 24).join(', '));
        return l;
    }
}
/* the number as written: mph: in miles. A car that rolls never reads 0, unless BMW says so */
const number = (p, mph) => { if (!p) return null; const n = Math.round(p.v / (mph ? MILE : 1)); return p.bmw || p.v === 0 ? n : Math.max(1, n); };
/* in the head unit's catalogue? */
const find = (all) => { const i = (all.interfaces || {})[IFACE]; return i && ((i.fields || {})[FIELD] || (i.events || {})[FIELD]) ? [{ iface: IFACE, field: FIELD }] : []; };
module.exports = { BmwSpeed, read, dial, number, find, IFACE, FIELD, LAG_MS };
