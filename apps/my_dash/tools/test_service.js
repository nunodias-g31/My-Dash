#!/usr/bin/env node
'use strict';
/* O serviço my-dash-d, tal como vai no pacote, com um carro, um cluster-render e uma app a fingir. Corre sozinho: node tools/test_service.js */
const assert = require('assert'), fs = require('fs'), net = require('net'), os = require('os'), path = require('path'), cp = require('child_process');
const D = fs.mkdtempSync(path.join(os.tmpdir(), 'mydash-')), PKG = path.join(__dirname, '../../../packages/my-dash-d/files/dashd.js'), SOCK = path.join(D, 'ctl.sock'), CR = path.join(D, 'cr.sock'), wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (s) => console.log('ok   ' + s);
fs.mkdirSync(path.join(D, 'state')); require('./fake_car').catalogue(path.join(D, 'cat.json'));
let ops = [], svc = null, out = ''; const until = async (f, ms, what) => { const t = Date.now(); while (Date.now() - t < ms) { const v = f(); if (v) return v; await wait(50); } throw new Error('não aconteceu: ' + what + '\n' + out.split('\n').slice(-12).join('\n')); };
/* um cluster-render que só aponta o que lhe pedem */
net.createServer((s) => {
    let b = Buffer.alloc(0); const say = (o) => { const j = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(5); h.writeUInt32LE(j.length + 1, 0); h[4] = 0x4a; s.write(Buffer.concat([h, j])); }; s.on('error', () => {});
    s.on('data', (d) => { b = Buffer.concat([b, d]); while (b.length >= 5) { const n = b.readUInt32LE(0); if (b.length < 4 + n) break; if (b[4] === 0x4a) { const m = JSON.parse(b.slice(5, 4 + n).toString()); m.at = Date.now(); ops.push(m); if (m.op === 'hello') { say({ ev: 'hello', proto: 1, backend: 'teste', targets: 'map:1088x480,panel:1920x720,hud:800x480', values: 1, canvas: 1, preload: 1, host_layers: 1 }); ['panel', 'hud'].forEach((t) => say({ ev: 'target', target: t, state: 'shown' })); } } else ops.push({ op: 'pixels', at: Date.now() }); b = b.slice(4 + n); } });
}).listen(CR);
function start(extra) { svc = cp.spawn(process.execPath, [PKG], { env: Object.assign({}, process.env, { MY_DASH_D_SOCK: SOCK, MY_DASH_D_STATE: path.join(D, 'state'), HUD_CLUSTER_SOCKET: CR, MY_DASH_SOMEIP: path.join(__dirname, 'fake_car.js'), MY_DASH_IFACES: path.join(D, 'cat.json'), MY_DASH_NEED_MS: '800', MY_DASH_ALIVE_MS: '1500', MY_DASH_NATIVE_MS: '900' }, extra) }); ['stdout', 'stderr'].forEach((k) => svc[k].on('data', (d) => { out += d; })); }
function app() { const got = [], s = net.connect(SOCK); let b = ''; s.on('error', () => {}); s.setEncoding('utf8'); s.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { got.push(JSON.parse(b.slice(0, i))); b = b.slice(i + 1); } }); return { got, s, send: (m) => s.write(JSON.stringify(m) + '\n'), one: (ev) => got.filter((m) => m.ev === ev).pop() }; }
const drawn = (name, ms) => ops.filter((m) => m.op === 'uniform' && m.name === name && Date.now() - m.at < (ms || 1000)).length;
const VALS = { panelOn: true, hudOn: true, intro: false, hudIntro: false, panelHy: 'apex', hudHy: 'bcs_apex', holiday: 'off', night: 'off' };
(async () => {
    cp.execFileSync('python3', [path.join(__dirname, 'make_service.py'), '--check']); ok('o pacote está em dia com a app');
    start({ FAKE_SILENT: 'statusEngineTemperature', FAKE_NO_TASU: '1' }); await until(() => fs.existsSync(SOCK), 8000, 'o socket'); await wait(1200);
    assert(!ops.some((m) => m.op === 'layer' || m.op === 'effect'), 'desenhou antes da app'); ok('antes de a app aparecer pela primeira vez, não desenha nada');
    let a = app(); await until(() => a.one('hello'), 2000, 'hello'); assert.strictEqual(a.one('hello').seeded, false); a.send({ cmd: 'hello', version: 't', vals: VALS });
    await until(() => drawn('u_m') > 30, 8000, 'o painel a mexer'); ok('com a app: desenha o painel, ' + drawn('u_m') + ' passos no último segundo');
    await until(() => /HUD BCS msport: shown/.test(out), 6000, 'o HUD da BCS'); ok('e o HUD da BCS');
    const need = await until(() => a.one('need'), 9000, 'need'), has = (f) => need.list.some((q) => q.fields.indexOf(f) >= 0); assert(has('statusEngineTemperature') && !has('statusEngineSpeed2')); ok('pede à app só o que o carro não lhe diz');
    a.send({ cmd: 'feed', iface: 'de.bmw.infotainment.vehicle.CDS', inst: '1', f: 'statusEngineTemperature', v: { temperatureEngineOilDrive: 150, temperatureEngineDrive: 140 } });
    a.send({ cmd: 'vals', vals: { hudHy: 'arco', hudHybridSeen: true, hudShowHvPower: true, hudShowHvTemp: true } });      // (estes valores perguntam-se ao carro)
    const av = await until(() => a.got.filter((m) => m.ev === 'rpc' && m.op === 'available')[0], 8000, 'pedido de leitura pela app'); a.send({ cmd: 'rpce', id: av.id, v: true }); a.send({ cmd: 'rpcr', id: av.id, v: true }); ok('o que o carro só aceita de uma app passa pela app');
    a.send({ cmd: 'vals', vals: { panelHy: 'mare' } }); await until(() => /painel: mare/.test(out), 4000, 'a troca de skin'); ok('uma definição mudada na app vale logo no serviço');
    a.send({ cmd: 'do', fn: 'exit', a: [] }); a.send({ cmd: 'do', fn: 'constructor', a: [] });
    a.s.destroy(); await wait(2500); assert(drawn('u_m') > 30, 'parou com a app'); ok('a app sai: o painel continua, ' + drawn('u_m') + ' passos no último segundo');
    svc.kill('SIGTERM'); await new Promise((r) => svc.on('exit', r)); await wait(300); ops = []; start({}); await until(() => drawn('u_m') > 30, 9000, 'o painel sem a app'); ok('arranca com o carro, sozinho, com as definições guardadas');
    svc.kill('SIGKILL'); await new Promise((r) => svc.on('exit', r)); fs.writeFileSync(path.join(D, 'state', 'starts.json'), '{"n":3}'); ops = []; out = ''; start({}); await wait(3000); assert(!drawn('u_m', 3000)); ok('depois de três quedas seguidas deixa o quadrante à BMW'); a = app(); await until(() => a.one('hello'), 3000, 'hello'); a.send({ cmd: 'hello', version: 't', vals: VALS }); await until(() => drawn('u_m') > 30, 8000, 'o regresso'); ok('e volta quando a app aparece');
    svc.kill('SIGKILL'); process.exit(0);
})().catch((e) => { console.error('FALHOU', e.message); if (svc) svc.kill('SIGKILL'); process.exit(1); });
