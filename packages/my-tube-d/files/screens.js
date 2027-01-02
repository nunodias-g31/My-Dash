// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2027 Nuno Dias (My Tube)
'use strict';
/*
 * The picture on the instrument cluster and the head-up display, over whatever app draws there (My Dash, a theme, BMW's
 * own dials). A process of its own, started by ytd.js: nothing here can hold up the sound.
 *
 *   stdin, a JSON line at least once a second: { parked, panel: {x, y, w, h, soft, black} | null, hud: {..} | null }
 *   stdout: lines for the service's log
 *
 * ONLY WHILE PARKED, whatever "Video while driving" says (that is the centre screen's alone): drawn while the newest line
 * says parked === true and is under FRESH_MS old. Anything else, or the service gone, takes it off at once.
 * It gives way to BMW: the cluster locks its slots for its own warnings (cluster-render), and the cut-outs of any app for
 * BMW's places cut this picture too; ours keep BMW's gear letter open (GEAR).
 */
const FRESH_MS = 2500, FPS = 15, KEEP_MS = 2000, SIZE = { panel: [1920, 720], hud: [800, 480] }, GEAR = [1334, 648, 76, 54], TOP = 1000;
const FRAME = 'precision highp float; varying vec2 v_uv; uniform vec2 u_size; uniform float u_soft; void main() { vec2 p = v_uv * u_size, q = min(p, u_size - p); float e = min(q.x, q.y); gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - smoothstep(0.0, max(1.0, u_soft), e)); }';
const BLACK = 'precision mediump float; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }';
const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d);

/* a place as the app asks for it, kept inside its screen; null: none asked */
function place(t, q) {
    if (!q || typeof q !== 'object') return null; const S = SIZE[t], w = num(q.w, 80, S[0], S[0]), h = num(q.h, 45, S[1], S[1]);
    return { x: num(q.x, 0, S[0] - w, Math.round((S[0] - w) / 2)), y: num(q.y, 0, S[1] - h, Math.round((S[1] - h) / 2)), w, h, soft: num(q.soft, 0, 160, 0), black: q.black === true };
}
/* the whole video inside a place, its shape kept: { x, y, w, h } */
function inside(r, vw, vh) { const k = Math.min(r.w / vw, r.h / vh), w = Math.round(vw * k), h = Math.round(vh * k); return { x: r.x + Math.round((r.w - w) / 2), y: r.y + Math.round((r.h - h) / 2), w, h }; }
const meets = (a, b) => a.x < b[0] + b[2] && a.x + a.w > b[0] && a.y < b[1] + b[3] && a.y + a.h > b[1];
/* what may be drawn now, from the newest line */
function wanted(m, at, now) { const ok = !!m && m.parked === true && now - at < FRESH_MS && now >= at - 1000; return { panel: ok ? place('panel', m.panel) : null, hud: ok ? place('hud', m.hud) : null }; }

class Screens {
    /* o: { cr() a new client, frames (mgvf.js FrameFile), log } */
    constructor(o) { this.o = o; this.m = null; this.at = -Infinity; this.cr = null; this.on = {}; this.n = 0; this.last = null; this.sentAt = -Infinity; }
    hear(m, now) { this.m = m; this.at = now; }
    tick(now) {
        const w = wanted(this.m, this.at, now); if (!w.panel && !w.hud) { this.drop(); return false; }
        if (!this.cr) { this.cr = this.o.cr(); this.open = false; this.cr.on('ready', () => { if (this.open) this.gear(true); this.sentAt = -Infinity; }); }
        const f = this.o.frames.next(now); if (f) this.last = { w: f.w, h: f.h, atlas: f.atlas };
        if (!this.last) return true;
        ['panel', 'hud'].forEach((t) => this.show(t, w[t]));
        // (a paused video: the same picture again now and then, or the renderer takes the layer for a stalled one)
        if ((f || now - this.sentAt > KEEP_MS) && this.cr.ready) { this.sentAt = now; this.n++; Object.keys(this.on).forEach((t) => { const l = this.on[t]; if (this.cr.frameBytes(l.video) === this.last.atlas.length) this.cr.frame(l.video, this.last.atlas, this.n); }); }
        return true;
    }
    show(t, r) {
        const l = this.on[t]; if (!r) { if (l) this.hide(t); return; }
        const key = [r.x, r.y, r.w, r.h, r.soft, r.black, this.last.w, this.last.h].join(); if (l && l.key === key) return; if (l) this.hide(t);
        const v = inside(r, this.last.w, this.last.h), at = Object.assign({ target: t, klass: 'overlay' }, v), n = { key, video: 0, more: [] };
        if (r.black) n.more.push(this.cr.effect({ target: t, klass: 'overlay', x: 0, y: 0, w: SIZE[t][0], h: SIZE[t][1], z: TOP - 2, fs: BLACK }));
        n.video = this.cr.video(Object.assign({ z: TOP - 1, vw: this.last.w, vh: this.last.h, fps: FPS }, at));
        if (r.soft) { const s = this.cr.effect(Object.assign({ z: TOP, fs: FRAME }, at)); this.cr.uniform(s, 'u_size', [v.w, v.h]); this.cr.uniform(s, 'u_soft', [r.soft]); n.more.push(s); }
        if (t === 'panel') this.gear(r.black || meets(v, GEAR));
        this.on[t] = n; this.sentAt = -Infinity; this.o.log('picture on the ' + (t === 'hud' ? 'head-up display' : 'cluster') + ': ' + [v.x, v.y, v.w, v.h].join(' '));
    }
    /* BMW's gear letter open in the picture; said again on every connection (cluster-render forgets it with one) */
    gear(on) { this.open = on; if (this.cr && this.cr.ready) this.cr._send(on ? { op: 'cutout', target: 'panel', id: 0, x: GEAR[0], y: GEAR[1], w: GEAR[2], h: GEAR[3] } : { op: 'cutout', target: 'panel', id: 0 }); }
    hide(t) { const l = this.on[t]; delete this.on[t]; if (!this.cr) return; l.more.concat(l.video).forEach((q) => this.cr.drop(q)); if (t === 'panel') this.gear(false); }
    drop() { if (!this.cr) return; if (Object.keys(this.on).length) this.o.log('picture off'); Object.keys(this.on).forEach((t) => this.hide(t)); const c = this.cr; this.cr = null; this.last = null; this.sentAt = -Infinity; c.removeAllListeners(); c.close(); }
}

function client(log) {
    const { ClusterRender } = require('./vendor/cluster-render/cluster_render_client.js'), cr = new ClusterRender('my_tube', process.env.HUD_CLUSTER_SOCKET || '/dev/shm/cluster-render/render.sock');
    cr.on('refused', (op, ref, why) => log('cluster-render refused ' + op + ': ' + why)); cr.on('error', (e) => log('cluster-render: ' + (e && e.message || e))); cr.connect(); return cr;
}

if (require.main === module) {
    const { FrameFile } = require('./mgvf.js'), log = (s) => process.stdout.write(s + '\n');
    const s = new Screens({ cr: () => client(log), frames: new FrameFile(process.argv[2] || '/dev/shm/mgu-video-mytube'), log }); let buf = '';
    const end = () => { s.drop(); setTimeout(() => process.exit(0), 60); };
    process.stdin.setEncoding('utf8'); process.stdin.on('data', (d) => { buf = (buf + d).slice(-8192); const l = buf.split('\n'); buf = l.pop(); const t = l.filter(Boolean).pop(); if (t) { try { s.hear(JSON.parse(t), Date.now()); } catch (e) { /* not a line */ } } });
    process.stdin.on('end', end); process.on('SIGTERM', end);
    process.on('uncaughtException', (e) => { log('screens: ' + (e && e.stack || e)); process.exit(1); });
    setInterval(() => s.tick(Date.now()), Math.round(1000 / FPS));
}
module.exports = { Screens, place, inside, wanted, FRESH_MS, SIZE, GEAR };
