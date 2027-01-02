// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * O lado da app na conversa com o serviço (wire.js). Com o serviço a desenhar, o motor daqui fica calado (engine.js idle): ouve o carro para as páginas do menu, e mais nada.
 * Sem serviço, ou 30 s sem resposta, desenha a app, como até à 0.14.0, até o serviço voltar. Nunca os dois ao mesmo tempo.
 *   new Link(ctx) .start()   .idle() -> o serviço está a desenhar   .view   .ask(fn, a)   .open()
 * Ao serviço dá-se também o que o carro só diz às apps: os sinais que ele não recebeu (need), e os pedidos de leitura que não lhe são respondidos (rpc).
 */
const fs = require('fs'), net = require('net');
const { SOCK, HOME, lines, up, ASKS } = require('./wire');
const AWAY_MS = Number(process.env.MY_DASH_D_AWAY) || 30000, SAME_MS = 2000;
class Link {
    constructor(ctx, version) {
        this.ctx = ctx; this.log = ctx.log; this.version = version; this.sock = null; this.up = false; this.view = null; this.other = ''; this.lost = up(); this.missed = 0; this.fed = {}; this.needs = {}; this.proxies = new Map(); this.subs = {}; this.taking = false; this.wasOpen = false;
        this.there = fs.existsSync(HOME) || fs.existsSync(SOCK);
        ctx.settings.onChange((k, v) => { if (!this.taking && k[0] !== '_') this.send({ cmd: 'vals', vals: { [k]: v } }); });
    }
    /* calado enquanto o serviço está, ou ainda pode chegar */
    idle() { return this.up || (this.there && up() - this.lost < AWAY_MS); }
    start() {
        this.connect(); const t = setInterval(() => { this.connect(); if (!this.up) return; if (this.missed >= 4) { this.log.warn('serviço: sem resposta'); if (this.sock) this.sock.destroy(); return; } this.missed++; this.send({ cmd: 'ping' }); }, 3000); if (t.unref) t.unref();
        this.log.info(this.there ? 'o motor corre no serviço my-dash-d' : 'sem o serviço my-dash-d: o motor corre na app, e pode abrandar com ela em segundo plano');
    }
    connect() {
        if (this.sock) return; const s = this.sock = net.connect(SOCK);
        s.on('error', () => {});
        s.on('close', () => { if (this.sock !== s) return; this.sock = null; if (this.up) { this.up = false; this.view = null; this.lost = up(); this.log.warn('serviço: foi-se embora'); } });
        lines(s, (m) => { if (this.sock === s) { this.missed = 0; try { this.hear(m); } catch (e) { this.log.warn('serviço: ' + (e && e.stack || e)); } } });
    }
    send(m) { if (this.sock && (this.up || m.cmd === 'hello')) try { this.sock.write(JSON.stringify(m) + '\n'); } catch (e) { /* foi-se */ } }
    take(vals) { this.taking = true; try { Object.keys(vals || {}).forEach((k) => { if (JSON.stringify(this.ctx.settings.get(k)) !== JSON.stringify(vals[k])) this.ctx.settings.set(k, vals[k]); }); } finally { this.taking = false; } }
    hear(m) {
        if (m.ev === 'hello') {
            // (o que mudou lá enquanto a app não estava: o botão BC, o que se aprendeu; depois contam as definições daqui)
            this.take(m.mine); this.up = this.there = true; this.other = m.version; this.log.info('serviço my-dash-d ' + m.version + (m.version === this.version ? '' : ' (a app é a ' + this.version + ')'));
            const v = {}; Object.keys(this.ctx.settings.values).forEach((k) => { if (k[0] !== '_') v[k] = this.ctx.settings.values[k]; }); this.fed = {}; this.send({ cmd: 'hello', version: this.version, vals: v }); if (this.wasOpen) this.send({ cmd: 'open' });
        } else if (m.ev === 'vals') this.take(m.vals); else if (m.ev === 'view') this.view = m.v; else if (m.ev === 'need') this.feed(m.list || []); else if (m.ev === 'rpc') this.rpc(m);
    }
    ask(fn, a) { if (ASKS.indexOf(fn) >= 0) this.send({ cmd: 'do', fn, a: a || [] }); }
    open() { this.wasOpen = true; this.send({ cmd: 'open' }); }
    /* sinais que o carro não diz ao serviço */
    feed(list) {
        this.needs = {}; list.forEach((q) => q.fields.forEach((f) => { this.needs[q.iface + '/' + q.inst + '/' + f] = true; }));
        list.forEach((q) => {
            const id = q.iface + '/' + q.inst, last = this.last = this.last || {}, now = (f) => { const l = last[id + '/' + f]; if (l) this.send({ cmd: 'feed', iface: q.iface, inst: q.inst, f, v: l.v }); }, fresh = q.fields.filter((f) => { if (!this.subs[id + '/' + f]) return true; if (!this.fed[id + '/' + f]) { this.fed[id + '/' + f] = true; now(f); } return false; }); if (!fresh.length) return;
            const h = {}; fresh.forEach((f) => { const k = id + '/' + f; this.subs[k] = this.fed[k] = true; h[f] = (v) => { const s = JSON.stringify(v), t = Date.now(), l = last[k]; last[k] = { s, v, at: l && l.s === s && this.needs[k] && t >= l.at && t - l.at < SAME_MS ? l.at : t }; if (!this.up || !this.needs[k] || (l && l.s === s && t >= l.at && t - l.at < SAME_MS)) return; this.send({ cmd: 'feed', iface: q.iface, inst: q.inst, f, v }); }; });
            this.ctx.signals.watch(q.iface, q.inst, h, this.log, q.pollMs ? { pollMs: q.pollMs } : undefined).catch(() => {});
        });
        if (list.length) this.log.info('para o serviço: ' + list.map((q) => q.iface.split('.').pop() + ' ' + q.fields.join(' ')).join(', '));
    }
    /* pedidos de leitura que o carro só aceita de uma app: feitos aqui, respondidos lá */
    rpc(m) {
        const S = this.ctx.signals, k = m.iface + '/' + m.inst, done = (v) => this.send({ cmd: 'rpcr', id: m.id, v }), bad = (e) => this.send({ cmd: 'rpcr', id: m.id, err: String(e && e.message || e) });
        if (!S.proxy) { bad('sem ligação ao carro'); return; }
        let p = this.proxies.get(k); if (!p) { p = S.proxy(m.iface, m.inst); this.proxies.set(k, p); p.catch(() => { this.proxies.delete(k); }); }
        p.then((x) => {
            if (m.op === 'call') return S.call(x, m.method, m.params, m.timeout);
            if (m.op === 'on') return S.on(x, m.name, (v) => this.send({ cmd: 'rpce', id: m.id, v }), this.log);
            if (m.op === 'available') return S.onAvailable(x, (a) => this.send({ cmd: 'rpce', id: m.id, v: a }));
            return null;
        }).then((v) => done(m.op === 'call' ? v : true), bad);
    }
}
module.exports = { Link };
