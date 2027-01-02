// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os sinais do carro para um serviço, que não é uma app: as mesmas funções de kit/runtime/signals.js (cauliflowermossgrape, MIT; a fila de chamadas e watch() vêm de lá), com
 * as descrições tiradas do catálogo da própria unidade central, como faz o bcs-cluster-d (BCS Automotive Solutions, GPL-3.0-or-later; missing() e feed() são ideia sua).
 * Só ouve e pergunta: nada é escrito no carro. O que o carro não diz a este utilizador pede-se à app (link.js), e a app faz os pedidos que só ela pode fazer.
 *   setup({ someip, ifaces, file, log })      remote(fn): fn(mensagem) envia à app, ou null      answer(m), feed(...), missing()
 */
const fs = require('fs'), convert = require('../bcs_someip_schema');
const TRIES = [2000, 5000, 10000, 30000, 60000], STEP_MS = 15000, URGENT_RUN = 4, NATIVE_MS = Number(process.env.MY_DASH_NATIVE_MS) || 6000;
let someip = null, conf = {}, kept = {}, key = '', all = null, more = false, saveT = null, send = null, rpcId = 0;
const log = (s) => (conf.log ? conf.log.info('carro: ' + s) : null), waits = new Map(), listens = new Map(), subs = [], lanes = [[], []], holds = new Set(), watched = new Map();

function setup(o) {
    conf = o; someip = null; kept = {}; all = null; try { someip = require(o.someip); } catch (e) { log('sem SOME/IP: ' + e.message); }
    try { const st = fs.statSync(o.ifaces); key = [st.size, Math.round(st.mtime.getTime()), o.version].join(); const j = JSON.parse(fs.readFileSync(o.file, 'utf8')); if (j.key === key && j.kept) kept = j.kept; } catch (e) { /* a primeira vez */ }
}
/* o catálogo é grande: lê-se uma vez por versão, e guarda-se só o que se usa */
function loadConfig(iface) {
    if (kept[iface] === undefined) {
        more = true; if (!all) { all = JSON.parse(fs.readFileSync(conf.ifaces, 'utf8')); log('catálogo de sinais lido'); } try { kept[iface] = convert(all, iface); } catch (e) { kept[iface] = null; }
        clearTimeout(saveT); saveT = setTimeout(() => { all = null; try { fs.writeFileSync(conf.file + '.tmp', JSON.stringify({ key, kept })); fs.renameSync(conf.file + '.tmp', conf.file); } catch (e) { log('catálogo: ' + e.message); } }, 5000); if (saveT.unref) saveT.unref();
    }
    if (!kept[iface]) throw new Error('esta unidade não tem ' + iface); return kept[iface];
}
/* uma chamada de cada vez, e sempre de uma volta nova do ciclo: a biblioteca da BMW prende-se com duas ao mesmo tempo. A que não responde prende as outras só STEP_MS */
let running = false, urgentRun = 0;
function pump() {
    if (running) return; const low = lanes[1].length > 0 && (!lanes[0].length || urgentRun >= URGENT_RUN), job = low ? lanes[1].shift() : lanes[0].shift(); if (!job) return;
    urgentRun = low ? 0 : urgentRun + 1; running = true;
    setImmediate(() => { let p, over = false; const end = () => { if (!over) { over = true; clearTimeout(t); running = false; pump(); } }, t = setTimeout(() => { job.reject(new Error('sem resposta')); end(); }, STEP_MS); try { p = Promise.resolve(job.fn()); } catch (e) { p = Promise.reject(e); } p.then(job.resolve, job.reject).then(end, end); });
}
const tick = (fn, urgent) => new Promise((resolve, reject) => { lanes[urgent ? 0 : 1].push({ fn, resolve, reject }); pump(); });
const held = () => Array.from(holds).some((f) => f());

async function watch(iface, instance, handlers, l, opts) {
    const names = Object.keys(handlers || {}), res = { iface, available: false, proxy: null, error: null, shutdown: () => Promise.resolve() }, sub = { iface, inst: String(instance), handlers: handlers || {}, heard: {}, pollMs: (opts && opts.pollMs) || 0, res }; subs.push(sub);
    watched.set(iface, (watched.get(iface) || 0) + 1); let down = false, poll = null, cfg = null;
    res.shutdown = () => { if (down) return Promise.resolve(); down = true; watched.set(iface, watched.get(iface) - 1); subs.splice(subs.indexOf(sub), 1); if (poll) clearInterval(poll); const p = res.proxy; return Promise.resolve().then(() => p && p.shutdown && p.shutdown()).catch(() => {}); };
    try { cfg = loadConfig(iface); } catch (e) { res.error = e.message; sub.none = true; return res; }
    if (!someip) { res.error = 'sem SOME/IP'; return res; }
    const has = (f) => (cfg.fields && cfg.fields[f]) || (cfg.events && cfg.events[f]), give = (f, v) => { if (down) return; sub.heard[f] = true; res.available = true; try { handlers[f](v); } catch (e) { if (l) l.warn(iface + '.' + f + ': ' + e); } };
    const fetchAll = () => names.forEach((f) => { if (cfg.fields && cfg.fields[f] && cfg.fields[f].getter) try { res.proxy.getValue(f, 3000).then((v) => give(f, v)).catch(() => {}); } catch (e) { /* o seguinte */ } });
    const once = async () => {
        const p = await tick(() => someip.buildProxy(cfg, sub.inst).then((x) => x.init().then(() => x))); res.proxy = p; res.error = null;
        await tick(() => { try { return p.subscribeToAvailability((a) => { res.available = !!a; if (a) setImmediate(fetchAll); }); } catch (e) { return null; } }).catch(() => {});
        for (const f of names) { if (!has(f)) continue; try { await tick(() => p.subscribe({ name: f, onReceive: (v) => give(f, v) })); } catch (e) { log(iface.split('.').pop() + '.' + f + ': ' + (e && e.message || e)); } }
        if (p.isAvailable && p.isAvailable()) { res.available = true; fetchAll(); } if (sub.pollMs && !poll && !down) poll = setInterval(() => { if (res.available && !held()) setImmediate(fetchAll); }, sub.pollMs);
    };
    const attempt = (n) => once().catch((e) => { res.error = String(e && e.message || e); if (n < TRIES.length && !down) setTimeout(() => attempt(n + 1), TRIES[n]); });
    await attempt(0); return res;
}
/* ---------- pedidos de leitura: primeiro daqui; se o carro não os aceita deste utilizador, pela app ---------- */
function rpc(op, iface, inst, more_, ms) {
    return new Promise((resolve, reject) => {
        const id = ++rpcId, m = Object.assign({ ev: 'rpc', id, op, iface, inst: String(inst) }, more_); if (!send || !send(m)) { reject(new Error('a app não está')); return; }
        const t = setTimeout(() => { waits.delete(id); reject(new Error('a app não respondeu')); }, ms || 8000); waits.set(id, { resolve, reject, t }); if (more_ && more_.listen) listens.set(id, more_.listen);
    });
}
function answer(m) { if (m.cmd === 'rpce') { const f = listens.get(m.id); if (f) f(m.v); return; } const w = waits.get(m.id); if (!w) return; waits.delete(m.id); clearTimeout(w.t); if (m.err !== undefined) w.reject(new Error(m.err)); else w.resolve(m.v); }
const open = [];
async function proxy(iface, inst) {
    const px = { iface, inst: String(inst), native: null, live: false, app: false, born: Date.now(), on: [], avail: [] }; open.push(px);
    try { const cfg = loadConfig(iface); if (someip) px.native = await tick(() => someip.buildProxy(cfg, px.inst).then((p) => p.init().then(() => p)), true); } catch (e) { log(iface.split('.').pop() + ' pela app: ' + (e && e.message || e)); }
    return px;
}
const tell = (px) => { const a = px.live || px.app; if (a === px.said) return; px.said = a; px.avail.forEach((f) => f(a)); };
/* a app chegou, ou foi-se: as ligações sem resposta daqui passam por ela */
function through(px) {
    if (px.live || !send || px.asked) return; px.asked = true; const gone = () => { px.asked = false; };
    rpc('available', px.iface, px.inst, { listen: (a) => { px.app = !!a; tell(px); } }).then(() => px.on.forEach((o) => rpc('on', px.iface, px.inst, { name: o.name, listen: o.fn }).catch(() => {})), gone);
}
function remote(fn) { send = fn; if (!fn) { waits.forEach((w) => { clearTimeout(w.t); w.reject(new Error('a app foi-se embora')); }); waits.clear(); listens.clear(); } open.forEach((px) => { px.app = false; px.asked = false; tell(px); if (fn && Date.now() - px.born > NATIVE_MS) through(px); }); }
function onAvailable(px, fn) {
    px.avail.push(fn); setTimeout(() => through(px), NATIVE_MS); if (!px.native) return Promise.resolve();
    return tick(() => { try { return px.native.subscribeToAvailability((a) => { px.live = !!a; tell(px); }); } catch (e) { return null; } }, true).then(() => { if (px.native.isAvailable && px.native.isAvailable()) { px.live = true; tell(px); } });
}
const on = (px, name, fn, l) => { const f = (v) => { try { fn(v); } catch (e) { if (l) l.warn(name + ': ' + e); } }; px.on.push({ name, fn: f }); return px.native ? tick(() => px.native.subscribe({ name, onReceive: f }), true).catch((e) => log(name + ': ' + (e && e.message || e))) : Promise.resolve(); };
function call(px, method, params, ms) {
    if (px.live || (px.native && !px.app)) return tick(() => px.native.callMethod(method, params || {}, ms || 5000), true).catch((e) => { if (!px.app) throw e; return rpc('call', px.iface, px.inst, { method, params: params || {}, timeout: ms || 5000 }, (ms || 5000) + 3000); });
    return rpc('call', px.iface, px.inst, { method, params: params || {}, timeout: ms || 5000 }, (ms || 5000) + 3000);
}
/* ---------- o que falta ouvir, e o que a app diz ---------- */
function missing() {
    const by = {}; subs.forEach((s) => { if (s.none) return; const f = Object.keys(s.handlers).filter((n) => !s.heard[n]); if (!f.length) return; const k = s.iface + '/' + s.inst, o = by[k] || (by[k] = { iface: s.iface, inst: s.inst, fields: [], pollMs: 0 }); f.forEach((n) => { if (o.fields.indexOf(n) < 0) o.fields.push(n); }); o.pollMs = o.pollMs && s.pollMs ? Math.min(o.pollMs, s.pollMs) : o.pollMs || s.pollMs; });
    return Object.keys(by).map((k) => by[k]);
}
function feed(iface, inst, f, v) { subs.forEach((s) => { if (s.iface !== iface || s.inst !== String(inst) || s.heard[f] || !Object.prototype.hasOwnProperty.call(s.handlers, f)) return; s.res.available = true; try { s.handlers[f](v); } catch (e) { log('da app: ' + f + ': ' + e.message); } }); }
const said = () => { let y = 0, n = 0; subs.forEach((s) => Object.keys(s.handlers).forEach((f) => { if (s.heard[f]) y++; else n++; })); return { yes: y, no: n }; };
module.exports = { setup, watch, proxy, call, on, onAvailable, loadConfig, remote, answer, missing, feed, said, watching: (i) => watched.get(i) || 0, holdPolls: (f) => { holds.add(f); }, set: () => Promise.reject(new Error('este serviço não escreve no carro')), hasNative: () => !!someip };
