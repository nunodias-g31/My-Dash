'use strict';
// screens.js: the picture on the cluster and the HUD. Only while parked, whatever else is said; over everything; BMW's gear letter open
const assert = require('assert'), { Screens, wanted, place, inside, GEAR, FRESH_MS } = require('../screens.js'), { toAtlas, viewOf, parseHeader } = require('../mgvf.js');
const P = { x: 100, y: 100, w: 1600, h: 600, soft: 20, black: true }, H = { x: 0, y: 0, w: 800, h: 480 }, T = 1e6, both = { parked: true, panel: P, hud: H };
// never without a fresh "parked"
assert.ok(wanted(both, T, T + 100).panel && wanted(both, T, T + 100).hud);
[[Object.assign({}, both, { parked: false }), 0], [Object.assign({}, both, { parked: undefined }), 0], [Object.assign({}, both, { parked: 1 }), 0], [Object.assign({}, both, { parked: 'true' }), 0], [both, FRESH_MS], [both, -5000], [null, 0]].forEach((q) => assert.deepStrictEqual(wanted(q[0], T, T + q[1]), { panel: null, hud: null }, JSON.stringify(q)));
// places held inside the screen; the video's shape kept
assert.deepStrictEqual(place('panel', { x: 5000, y: -50, w: 9999, h: 300, soft: 'x' }), { x: 0, y: 0, w: 1920, h: 300, soft: 0, black: false }); assert.strictEqual(place('hud', null), null); assert.deepStrictEqual(inside({ x: 0, y: 0, w: 1920, h: 720 }, 640, 360), { x: 320, y: 0, w: 1280, h: 720 });
let crs = [], frames = [];
const fake = () => { let n = 0; const c = { ready: true, sent: [], layers: {}, calls: [], on() {}, removeAllListeners() {}, close() { c.closed = true; }, _send(m) { c.sent.push(m); }, effect(o) { c.layers[++n] = o; return n; }, video(o) { c.layers[++n] = Object.assign({ video: 1 }, o); return n; }, uniform() {}, drop(r) { delete c.layers[r]; }, frameBytes: (r) => (c.layers[r] ? c.layers[r].vw * c.layers[r].vh * 1.5 : 0), frame(r, a, i) { c.calls.push([r, a.length, i]); return true; } }; crs.push(c); return c; };
const s = new Screens({ cr: fake, log() {}, frames: { next: () => frames.shift() || null } }), atlas = Buffer.alloc(640 * 360 * 1.5);
s.tick(T); assert.strictEqual(crs.length, 0, 'nothing asked: no connection');
s.hear(both, T); s.tick(T); assert.strictEqual(Object.keys(crs[0].layers).length, 0, 'no frame yet: nothing drawn');
frames.push({ w: 640, h: 360, atlas }); s.tick(T + 60); const l = Object.keys(crs[0].layers).map((k) => crs[0].layers[k]);
assert.strictEqual(l.filter((q) => q.video).length, 2); assert.ok(l.every((q) => q.klass === 'overlay' && q.z >= 998), 'over any skin and HUD'); assert.strictEqual(crs[0].calls.length, 2);
assert.deepStrictEqual(crs[0].sent.slice(-1)[0], { op: 'cutout', target: 'panel', id: 0, x: GEAR[0], y: GEAR[1], w: GEAR[2], h: GEAR[3] }, 'the gear letter stays BMW\'s');
s.tick(T + 120); assert.strictEqual(crs[0].calls.length, 2, 'no new frame: nothing sent'); s.hear(both, T + 2100); s.tick(T + 2100); assert.strictEqual(crs[0].calls.length, 4, 'paused: kept alive');
s.hear(Object.assign({}, both, { hud: null }), T + 2200); s.tick(T + 2200); assert.deepStrictEqual(Object.keys(s.on), ['panel']);
s.hear({ parked: false, panel: P, hud: H }, T + 2300); s.tick(T + 2300); assert.ok(crs[0].closed && !Object.keys(crs[0].layers).length, 'moving: gone at once'); s.tick(T + 2400); assert.strictEqual(crs.length, 1);
s.hear(both, T + 3000); frames.push({ w: 640, h: 360, atlas }); s.tick(T + 3000); assert.strictEqual(crs.length, 2); s.tick(T + 3000 + FRESH_MS); assert.ok(crs[1].closed, 'the app gone quiet: off');
// the frame file's reader: a black-barred 4:2:0 frame to the atlas
{ const w = 64, h = 32, src = Buffer.alloc(w * h * 1.5, 128); const v = viewOf(w, h, 0, false), out = Buffer.alloc(v.ow * v.oh * 1.5); toAtlas(src, w, h, 0, v, out); assert.ok(out.every((b) => b === 128)); assert.strictEqual(parseHeader(Buffer.alloc(64)), null); }
// the service: parked, fresh, a video in use, its client there
{ const { Daemon } = require('../ytd.js'), d = Object.create(Daemon.prototype), ev = []; Object.assign(d, { opts: { screensCmd: null }, client: {}, state: 'playing', videoCluster: false, videoApp: false, videoOn: false, emit: (e) => ev.push(e), applyVideo() {}, log() {} });
    d.screens(both); assert.strictEqual(d.clusterWants(), false, 'switched off in the options'); d.opts.screensCmd = [process.execPath, '-e', 'process.stdin.resume()']; d.opts.videoFile = '/none'; d.screens(both); assert.strictEqual(d.clusterWants(), true); assert.ok(d.screensChild && d.videoCluster); assert.deepStrictEqual(ev.slice(-1)[0], { ev: 'screens', on: true });
    d.state = 'idle'; assert.strictEqual(d.clusterWants(), false, 'no video'); d.state = 'paused'; d.screensAt -= 3000; assert.strictEqual(d.clusterWants(), false, 'not fresh'); d.screens(both); d.client = null; assert.strictEqual(d.clusterWants(), false, 'no app'); d.client = {};
    d.screens(Object.assign({}, both, { parked: false })); assert.deepStrictEqual([d.clusterWants(), d.videoCluster], [false, false], 'moving: at once'); d.screensChild.kill('SIGKILL'); }
console.log('test_screens: all ok'); process.exit(0);
