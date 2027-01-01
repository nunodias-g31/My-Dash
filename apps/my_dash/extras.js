'use strict';
/** O que os temas mostram além do carro: música, cronómetro 0-100, curva de potência, forças g, médias, datas festivas e noite. */
const fs = require('fs'), path = require('path');
const { RunTimer } = require('./kit/run_timer');
const Sun = require('./sun');
const isNum = (v) => typeof v === 'number' && isFinite(v);

/* Música: HmiMediaState, só o ecrã da frente. O formato dos campos é o lido pelo bimmer-lab (MIT): só factos. */
const TYPES = { 1: 'TITLE', 2: 'ARTIST', 3: 'ALBUM' };
const clean = (t) => String(t === undefined || t === null ? '' : typeof t === 'object' ? t.text || t.value || '' : t).replace(/\s+/g, ' ').trim();
class Media {
    constructor(log) { this.log = log; this.n = 0; this.title = ''; this.artist = ''; this.elapsed = 0; this.total = 0; this.at = 0; this.moved = 0; }
    front(v) { if (this.n++ < 6) this.log.info('música: ' + JSON.stringify(v).slice(0, 300)); return v && typeof v === 'object' && (v.sink === undefined || v.sink === 0 || v.sink === 'FRONT'); }
    meta(v) {
        if (!this.front(v)) return;
        const L = [[clean(v.firstLineText), v.firstLineType], [clean(v.secondLineText), v.secondLineType]].map((x) => [x[0], TYPES[x[1]] || String(x[1] || '').toUpperCase()]);
        const pick = (k) => (L.find((x) => x[0] && x[1] === k) || [''])[0];
        let title = pick('TITLE'), artist = pick('ARTIST');
        if (!title) title = (L.find((x) => x[0] && x[1] !== 'ARTIST') || [''])[0];
        if (!artist) artist = (L.find((x) => x[0] && x[0] !== title) || [''])[0];
        if (!title && v.threeRowText) { const r = String(v.threeRowText).split(/[\r\n]+/).map(clean).filter(Boolean); title = r[0] || ''; artist = r[1] || ''; }
        if (title !== this.title) { this.elapsed = this.total = 0; }
        this.title = title; this.artist = artist;
    }
    progress(v) {
        if (!this.front(v)) return;
        const num = (ks) => { for (const k of Object.keys(v)) if (ks.test(k) && isNum(v[k])) return v[k]; return null; };
        const e = num(/elapsed|current|position/i), t = num(/total|duration|length/i);
        if (e === null) return;
        if (e !== this.elapsed) this.moved = Date.now();
        this.elapsed = e; this.total = t || 0; this.at = Date.now();
    }
    view() { return this.title ? { title: this.title, artist: this.artist, share: this.total > 0 ? Math.min(1, this.elapsed / this.total) : null, pos: this.elapsed, dur: this.total } : null; }
    watches() { return { 'de.bmw.infotainment.hmi.hmimediastate.HmiMediaState': { playerMetadata: (v) => this.meta(v), trackProgress: (v) => this.progress(v) } }; }
}

/* Cronómetro: parado 0,5-1 s fica PRONTO; arranca com o carro; acaba aos 100 km/h (ou 60 mph). O melhor fica guardado. */
class Drag {
    constructor(dir, log) {
        this.file = path.join(dir || '.', 'arranques.json'); this.best = {}; this.log = log; this.top = 100; this.last = null; this.peak = 0; this.make(100);
        try { const j = JSON.parse(fs.readFileSync(this.file, 'utf8')); ['100', '60'].forEach((k) => { if (isNum(j[k]) && j[k] > 1 && j[k] < 60) this.best[k] = j[k]; }); } catch (e) { /* ainda nenhum */ }
    }
    key() { return this.top === 100 ? '100' : '60'; }
    make(top) { this.top = top; this.t = new RunTimer([{ key: 'a', label: 'a', from: 0, to: top }], { onLaunch: () => { this.launch = Date.now(); this.last = null; this.peak = 0; } }); this.launch = 0; }
    feed(ms, kmh, mph, boost, keep) {
        const top = mph ? 96.56 : 100; if (top !== this.top) this.make(top);
        this.t.feed(ms, kmh); this.v = kmh;
        if (this.t.state === 'run' && isNum(boost)) this.peak = Math.max(this.peak, boost);
        const r = this.t.result.a;
        if (isNum(r) && this.last === null && this.launch) {
            this.last = r; const k = this.key(), was = this.best[k];
            if (keep && (!was || r < was)) { this.best[k] = Math.round(r * 100) / 100; try { fs.writeFileSync(this.file, JSON.stringify(this.best)); } catch (e) { this.log.warn('arranques: ' + e.message); } }
        }
    }
    idle(ms) { if (this.t.idle) this.t.idle(ms); }
    view() {
        const run = this.t.state === 'run' && this.last === null, s = this.last !== null ? this.last : run ? (Date.now() - this.launch) / 1000 : 0;
        return { state: run ? 2 : this.last !== null && this.v > 1 ? 3 : this.t.state === 'ready' ? 1 : this.last !== null ? 3 : 0, time: s, share: Math.min(1, (this.v || 0) / this.top), best: this.best[this.key()] || null, peak: this.peak };
    }
}

/* Potência e binário máximos por rotação (32 degraus até 7000), desta viagem. */
class Curve {
    constructor() { this.clear(); }
    clear() { this.p = []; this.t = []; for (let i = 0; i < 32; i++) { this.p.push(0); this.t.push(0); } this.maxP = 0; this.maxT = 0; }
    feed(rpm, nm) {
        if (!isNum(rpm) || !isNum(nm) || rpm < 500) return;
        const i = Math.min(31, Math.round(rpm / 7000 * 31)), kw = nm * rpm / 9549;
        this.t[i] = Math.max(this.t[i], nm); this.p[i] = Math.max(this.p[i], kw); this.maxP = Math.max(this.maxP, kw); this.maxT = Math.max(this.maxT, nm);
    }
    /** 16 vec4: potência e binário de dois degraus seguidos, 0..1. */
    uniform(top) { const o = []; for (let i = 0; i < 32; i++) o.push(Math.min(1, this.p[i] / top.kw), Math.min(1, this.t[i] / top.nm)); return o; }
}

class Trip {
    constructor() { this.s = 0; this.m = 0; this.peakBoost = 0; this.g = [0, 0, 0, 0]; this.best = 0; this.trail = []; this.acc = 0; }
    feed(dt, v, gx, gy, boost, trailS) {
        if (v > 1) { this.s += dt; this.m += v / 3.6 * dt; }
        if (isNum(boost)) this.peakBoost = Math.max(this.peakBoost, boost);
        this.g = [Math.max(this.g[0], gx), Math.max(this.g[1], -gx), Math.max(this.g[2], gy), Math.max(this.g[3], -gy)]; this.best = Math.max(this.best, Math.hypot(gx, gy));
        this.acc += dt; const step = Math.max(0.05, trailS / 12);
        if (this.acc >= step) { this.acc = 0; this.trail.unshift([gx, gy]); this.trail.length = Math.min(this.trail.length, 12); }
    }
    avg() { return this.s > 60 ? this.m / this.s * 3.6 : null; }
}

/* Datas festivas (Portugal). */
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1); }
const FEST = { natal: 1, anonovo: 2, santos: 3, halloween: 4, pascoa: 5 };
function festa(pick, date) {
    if (pick !== 'auto') return FEST[pick] ? pick : null;
    const m = date.getMonth() + 1, d = date.getDate(), e = (Date.UTC(date.getFullYear(), m - 1, d) - easter(date.getFullYear())) / 864e5;
    if (m === 12 && d <= 26) return 'natal';
    if ((m === 12 && d >= 27) || (m === 1 && d <= 2)) return 'anonovo';
    if (m === 6 && d >= 12 && d <= 29) return 'santos';
    if (m === 10 && d >= 28) return 'halloween';
    return e >= -3 && e <= 1 ? 'pascoa' : null;
}
/* A noite, pela posição do sol a meio de Portugal. */
const night = (mode, now) => (mode === 'on' ? true : mode === 'off' ? false : Sun.isNight(now, 39.5, -8.3));
module.exports = { Media, Drag, Curve, Trip, festa, FEST, night, easter };
