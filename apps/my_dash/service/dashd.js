// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * my-dash-d: o motor do My Dash (engine.js, o mesmo ficheiro da app) como serviço da unidade central. Uma app em segundo plano é abrandada, e às vezes parada, pela BMW: era isso
 * que prendia o quadrante e o HUD ao sair do My Dash em andamento. Um serviço corre ao lado dos da BMW, desde o arranque, e a app fica só para escolher e ver (link.js).
 * O modelo é o do BCS CLUSTER (bcs-cluster-d, BCS Automotive Solutions, GPL-3.0-or-later). Sem licença nem código de ativação: o My Dash é livre.
 *
 * Só ouve o carro. Não desenha nada:
 *   - antes de a app ter aparecido uma vez (é dela que vêm as definições); com "Ligar com o carro" desligado, até se abrir a app;
 *   - NO_APP_MS depois de um arranque sem a app (foi desinstalada), assim que o carro parar, e nos arranques seguintes, até ela voltar;
 *   - depois de CRASHES arranques seguidos que não duraram ALIVE_MS, até a app aparecer: um programa que cai não fica com o quadrante da BMW.
 */
const fs = require('fs'), net = require('net'), path = require('path'), os = require('os');
const env = process.env, APP = path.join(__dirname, 'app'), here = fs.existsSync(APP) ? APP : path.join(__dirname, '..');
const O = { state: env.MY_DASH_D_STATE || '/var/opt/my-dash-d/state', group: env.MY_DASH_D_GROUP || 'tm_oap_app', someip: env.MY_DASH_SOMEIP || '/usr/lib/someip.node', ifaces: env.MY_DASH_IFACES || '/etc/oap/someip/someip-interfaces.json', noAppMs: Number(env.MY_DASH_NO_APP_MS) || 300000, aliveMs: Number(env.MY_DASH_ALIVE_MS) || 20000, needMs: Number(env.MY_DASH_NEED_MS) || 6000 };
const CRASHES = 3, FULL = 4 * 1048576, { SOCK, PROTO, lines, up, ASKS } = require(here + '/wire');
const SPEC = JSON.parse(fs.readFileSync(path.join(here, 'app.json'), 'utf8')), VERSION = SPEC.version;
const text = (a) => (a && a.stack) || (typeof a === 'object' ? JSON.stringify(a) : String(a)), log = {}; ['info', 'warn', 'error', 'debug'].forEach((k) => { log[k] = function () { if (k !== 'debug') console.log((k === 'info' ? '' : k.toUpperCase() + ' ') + Array.prototype.map.call(arguments, text).join(' ')); }; });
const F = (n) => path.join(O.state, n), read = (n) => { try { const j = JSON.parse(fs.readFileSync(F(n), 'utf8')); return j && typeof j === 'object' ? j : null; } catch (e) { return null; } };
/* inteiro, ou nada */
function write(n, o) { try { const fd = fs.openSync(F(n + '.tmp'), 'w'); try { fs.writeSync(fd, JSON.stringify(o)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); } fs.renameSync(F(n + '.tmp'), F(n)); } catch (e) { log.warn('estado: ' + e.message); } }

/* as definições da app, guardadas aqui para o arranque seguinte; o que o motor muda (botão BC, o que se aprendeu) volta para ela */
class Settings {
    constructor(tell) { const j = read('settings.json'); this.seeded = !!j; this.values = {}; (SPEC.settings || []).forEach((s) => { if (s.default !== undefined) this.values[s.key] = s.default; }); Object.assign(this.values, j || {}); this.mine = read('mine.json') || {}; this.fns = []; this.tell = tell; this.t = null; }
    get(k) { return this.values[k]; }
    item(k) { return (SPEC.settings || []).find((s) => s.key === k); }
    onChange(f) { this.fns.push(f); }
    put(k, v) { if (JSON.stringify(this.values[k]) === JSON.stringify(v)) return; this.values[k] = v; this.keep(); this.fns.forEach((f) => { try { f(k, v); } catch (e) { log.error(e); } }); }
    set(k, v) { const same = JSON.stringify(this.values[k]) === JSON.stringify(v); this.put(k, v); if (!same && !this.tell({ [k]: v })) { this.mine[k] = v; write('mine.json', this.mine); } }
    take(o) { this.seeded = true; Object.keys(o).forEach((k) => this.put(k, o[k])); }
    keep() { if (!this.t) this.t = setTimeout(() => this.save(), 400); }
    save() { clearTimeout(this.t); this.t = null; if (this.seeded) write('settings.json', this.values); }
}

class Service {
    constructor(S) {
        this.S = S; this.born = up(); this.peer = null; this.met = this.opened = false; this.said = this.needSaid = '';
        this.noApp = (read('gate.json') || {}).noApp === true; const n = (read('starts.json') || {}).n || 0; this.crashed = n >= CRASHES; write('starts.json', { n: n + 1 }); if (this.crashed) log.warn(n + ' arranques seguidos não duraram: nada se desenha até a app aparecer');
        this.settings = new Settings((vals) => this.send({ ev: 'vals', vals }));
        const { engine } = require(here + '/engine'), { Slots } = require(here + '/motores');
        this.E = engine({ app: {}, log, settings: this.settings, signals: S, spec: SPEC, dataDir: O.state }, { service: true, idle: () => !this.may() }); this.slots = new Slots(O.state, () => this.E.ct());
    }
    may() { return this.settings.seeded && !this.noApp && !this.crashed && (this.settings.get('autoStart') !== false || this.opened); }
    start() {
        this.listen(); log.info('my-dash-d ' + VERSION + ', unidade central ligada há ' + Math.round(os.uptime()) + ' s' + (this.settings.seeded ? '' : ', à espera da app pela primeira vez'));
        setTimeout(() => { write('starts.json', { n: 0 }); log.info('a correr, ' + Math.round(process.memoryUsage().rss / 1048576) + ' MB'); }, O.aliveMs);
        setInterval(() => this.push(), 500); setInterval(() => this.need(), 5000);
        const alone = setInterval(() => { if (this.met) { clearInterval(alone); return; } if (up() - this.born < O.noAppMs || this.E.moving()) return; clearInterval(alone); this.noApp = true; write('gate.json', { noApp: true }); log.warn('a app não apareceu: o quadrante é da BMW'); }, 2000);
    }
    stop() { this.settings.save(); try { this.E.stop(); } catch (e) { /* a sair */ } if (this.server) this.server.close(); }
    listen() {
        try { fs.unlinkSync(SOCK); } catch (e) { /* não havia */ }
        this.server = net.createServer((c) => this.client(c)); this.server.on('error', (e) => { log.error('ctl.sock: ' + e.message); process.exit(1); });
        this.server.listen(SOCK, () => { try { const l = fs.readFileSync('/etc/group', 'utf8').split('\n').find((q) => q.split(':')[0] === O.group); if (l) fs.chownSync(SOCK, process.getuid(), Number(l.split(':')[2])); fs.chmodSync(SOCK, 0o660); } catch (e) { log.warn('ctl.sock: ' + e.message); } });
    }
    client(c) {
        c.on('error', () => {}); const old = this.peer; this.peer = c; this.ready = false; if (old) old.destroy();
        c.on('close', () => { if (this.peer !== c) return; this.peer = null; this.ready = false; this.S.remote(null); log.info('a app saiu'); });
        lines(c, (m) => { if (this.peer === c) try { this.hear(m); } catch (e) { log.error(e); } });
        this.send({ ev: 'hello', proto: PROTO, version: VERSION, seeded: this.settings.seeded, mine: this.settings.mine });
    }
    /* uma app parada pela unidade central não lê nada: larga-se antes de encher a memória */
    send(m) { const c = this.peer; if (!c) return false; if ((c.writableLength === undefined ? c.bufferSize : c.writableLength) > FULL) { c.destroy(); return false; } c.write(JSON.stringify(m) + '\n'); return true; }
    hear(m) {
        if (m.cmd === 'ping') this.send({ ev: 'pong' });
        else if (m.cmd === 'hello') {
            this.met = this.ready = true; log.info('a app está cá: ' + m.version); if (m.vals) this.settings.take(m.vals); this.settings.mine = {}; write('mine.json', {}); this.settings.save();
            if (this.noApp || this.crashed) { this.noApp = this.crashed = false; write('gate.json', { noApp: false }); } this.said = this.needSaid = ''; this.S.remote((q) => this.ready && this.send(q)); this.need(); this.push();
        } else if (m.cmd === 'vals') this.settings.take(m.vals || {}); else if (m.cmd === 'open') this.opened = true; else if (m.cmd === 'feed') this.S.feed(m.iface, m.inst, m.f, m.v); else if (m.cmd === 'rpcr' || m.cmd === 'rpce') this.S.answer(m);
        else if (m.cmd === 'do' && ASKS.indexOf(m.fn) >= 0) { const a = Array.isArray(m.a) ? m.a : [], D = this.E.drive(); if (m.fn === 'preview') this.E.preview(); else if (m.fn === 'setSlot') this.slots.set(a[0], a[1], a[2]); else if (D && (m.fn === 'clear' || m.fn === 'forget')) D[m.fn](a[0]); }
    }
    need() { if (!this.ready || up() - this.born < O.needMs) return; const l = this.S.missing(), j = JSON.stringify(l); if (j === this.needSaid) return; this.needSaid = j; const t = this.S.said(); log.info('o carro diz aqui ' + t.yes + ' sinais; ' + t.no + ' pedidos à app'); this.send({ ev: 'need', list: l }); }
    push() {
        if (!this.ready) return; const E = this.E, D = E.drive(), h = D && D.hud;
        const v = { on: this.may(), status: this.crashed ? 'O serviço parou várias vezes' : E.status(), bc: E.bc(), bmw: E.bmw(), hud: h && h.status ? String(h.status() || '') : '', playing: !!(h && h.playing && h.playing()), lead: h ? h.lead() : 200, intake: D ? D.intake() : null }, j = JSON.stringify(v); if (j !== this.said) { this.said = j; this.send({ ev: 'view', v }); }
    }
}
if (require.main === module) {
    process.on('uncaughtException', (e) => { log.error('falha', e); process.exit(1); });
    // os módulos do kit pedem './signals': aqui são os do serviço
    const S = require(here === APP ? './app/service/signals' : './signals'); S.setup({ someip: O.someip, ifaces: O.ifaces, file: F('interfaces.json'), version: VERSION, log }); const at = path.join(here, 'kit', 'signals.js'); require.cache[at] = { id: at, filename: at, loaded: true, exports: S };
    const s = new Service(S); ['SIGTERM', 'SIGINT'].forEach((n) => process.on(n, () => { write('starts.json', { n: 0 }); s.stop(); setTimeout(() => process.exit(0), 150); })); s.start();
}
module.exports = { Service, Settings, O };
