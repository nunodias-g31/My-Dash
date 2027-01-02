// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os assistentes da BMW, lidos num só sítio e iguais para todas as skins do painel e do HUD. Só se escuta: nada é pedido nem mudado no carro.
 *   const a = new Assist({ log, signals, kept, keep });   a.watches()   a.speed(km/h, agora)   a.view(agora, { kmh, blind, cc })   Assist.demo(t)
 *   a.link(serviço, está disponível)   a.reread(serviço, campo, valor, agora): relido a pedido, de LINKS   a.reset(): o carro desligou
 * Um valor só vale enquanto há sinal dele. O que se consegue reler (de 4 em 4 s) caduca poucos segundos depois de deixar de responder; o que só avisa quando muda cai com o serviço dele.
 * Ao contrário, um alarme, ou um estado que não sabemos ler, não caduca com o silêncio: fica até o carro dizer outra coisa ou se desligar, porque nessa altura quem está no ecrã é a BMW.
 * O que o carro anuncia, segundo as apps abertas da comunidade (nenhum visto ainda por nós num carro):
 *   limite e proibição de ultrapassar   TrafficSignRecognition   ·   ACC, cruise, limitador: estado, velocidade, carro à frente   DisplayDataServer2, DisplayDataServer, FASuS (bcs_cruise.js)
 *   ângulo morto   LateralCollisionAvoidance (hud-signals.js)   ·   Check Control   KombiIF, CheckControlMaster
 * Não se conhece sinal para Assisted Driving, faixa, colisão e mãos no volante. Procuram-se pelo nome nos mesmos dados, e só contam se o carro disser o estado por uma palavra
 * sem dúvida; o primeiro valor de cada um fica no registo. Até lá, quem os mostra é a BMW, pela janela que a Guard (em baixo) lhe abre.
 *   view: { limit, over, pass, drive: { kind, state, set }, dist: { bars, car }, steer, lane, crash, hands: null | 'on' | 'wait' | 'warn' | 'alarm', check: { n, fresh }, blind: { left, right }, alarm, unsure }
 */
const CR = require('./bcs_cruise'), { wordIn } = require('./bcs_data');
const isNum = (v) => typeof v === 'number' && isFinite(v);
const LDM = ['OFF', 'STANDBY', 'ACTIVE', 'OVERRIDE', 'GO_REQUEST', 'BRAKE_ONLY', 'TAKE_OVER_REQUEST', 'WARNING_FOR_SLD'];
const STATE = { STANDBY: 'wait', ACTIVE: 'on', OVERRIDE: 'on', GO_REQUEST: 'warn', BRAKE_ONLY: 'on', TAKE_OVER_REQUEST: 'alarm', WARNING_FOR_SLD: 'warn' };
const ICON = ['OFF', 'SLD', 'HDC', 'DCC', 'DCC_DEGRADED', 'ACC_WITHOUT_TARGET_OBJECT', 'ACC_WITH_TARGET_OBJECT'];
/* as siglas só contam em maiúsculas: "STA" não é o "sta" de "status" */
const WORDS = {
    hands: [/(^|[a-z_])HOD([A-Z_]|$)/, /hands?_?(on|off)|take_?over|uebernahme|haende/i], crash: [/(^|[a-z_])(FCW|AEB)([A-Z_]|$)/, /collision|kollision|auffahrwarn|frontal_?(warn|coll)|emergency_?brak|notbrems/i],
    steer: [/(^|[a-z_])(TJA|LKS|STA)([A-Z_]|$)/, /traffic_?jam|stauassist|steering_?(assist|guidance)|lateral_?guidance|querfuehr|assisted_?driving|lenkfuehr/i], lane: [/(^|[a-z_])(LDW|LKA)([A-Z_]|$)/, /lane_?(depart|keep)|spurverlass|spurhalt/i],
};
const HOLD_MS = 600000, NEW_CC_MS = 12000, LIVE_MS = 15000, TSR = 'de.bmw.dass.TrafficSignRecognition', KEYS = CR.EXACT.map((q) => q[0] + '.' + q[1]);
/* o DisplayDataServer antigo diz o estado pela cor do símbolo */
const SYM = { ACTIVE: 'on', OVERRIDE: 'on', STANDBY: 'wait', CRITICAL: 'alarm', BRAKE_ONLY: 'on' }, SYM_ICON = ['OFF', 'DCC', 'DCC_ASSIST', 'ACC', 'ACC_ASSIST', 'ACC_AUTO', 'HDC', 'SLD'], SYM_LIST = ['OFF', 'ACTIVE', 'OVERRIDE', 'STANDBY', 'CRITICAL', 'BRAKE_ONLY'];
const RANK = { wait: 1, on: 2, warn: 3, unsure: 4, alarm: 5 }, worst = (a, b) => ((RANK[b] || 0) > (RANK[a] || 0) ? b : a), KEPT = { alarm: 1, unsure: 1 };
/* o estado de uma luz acesa: uma palavra da tabela; senão o que ela quer dizer; senão 'unsure', e então mostra a BMW */
function lamp(s, table) {
    if (table[s]) return table[s]; if (!s || s === 'OFF' || /INVALID|UNGUELTIG|(^|_)(SNA|INIT)/.test(s) || Number(s) >= 14) return null;
    if (/CRIT|KRIT/.test(s)) return 'alarm'; if (/OVERRIDE|UEBERTRET|BRAKE_ONLY/.test(s)) return 'on'; const x = level(s); return x === undefined ? 'unsure' : x;
}

/* uma palavra do catálogo: 'alarm', 'warn', 'on', 'wait', null (desligado), undefined (não diz) */
function level(w) {
    if (w === true) return 'on'; if (w === false) return null;
    const s = String(w === undefined || w === null ? '' : w).toUpperCase(); if (!/[A-Z]{2}/.test(s) || /INVALID|UNGUELTIG|SNA|INIT|RESERV|FEHLER|ERROR/.test(s)) return undefined;
    if (/(^|_)(NO|NOT|KEINE?|NICHT|OFF|AUS|NONE)(_|$)|INACTIV|INAKTIV/.test(s)) return null;
    if (/ACUTE|AKUT|CRITICAL|ALARM|TAKE_?OVER|UEBERNAHME|EMERGENCY|NOTBREMS/.test(s)) return 'alarm'; if (/WARN|REQUEST|ANFORDER/.test(s)) return 'warn';
    const x = CR.stateOf(s); return x === true ? 'on' : x === false ? 'wait' : x === null ? null : undefined;
}

const named = (f, v) => (v && typeof v === 'object' ? v : { [f]: v });

class Assist {
    constructor(o) {
        this.o = o || {}; this.log = this.o.log || { info() {} }; this.seen = {}; this.extra = {}; this.says = {}; this.spoke = {}; this.away = {}; this.live = {}; this.sign = null; this.signAt = -Infinity; this.noPass = null; this.passAt = -Infinity; this.cc = 0; this.ccAt = -Infinity; this.ids = [];
        this.cruise = new CR.Cruise({ kept: this.o.kept || (() => ({})), keep: this.o.keep || (() => {}), log: this.log });
    }
    first(what, raw) { const k = what + '=' + JSON.stringify(raw); if (!this.seen[k] && Object.keys(this.seen).length < 120) { this.seen[k] = 1; this.log.info('assistentes: ' + k.slice(0, 260)); } }
    word(iface, field) { return (k, x) => { try { return wordIn(this.o.signals.loadConfig(iface).fields[field].schema, k, x) || ''; } catch (e) { return ''; } }; }
    watches() {
        const w = {}, self = this;
        CR.EXACT.forEach((q) => { const word = this.word(q[0], q[1]); (w[q[0]] = w[q[0]] || {})[q[1]] = (v) => self.display(q[0] + '.' + q[1], v, word, Date.now()); });
        w[TSR] = { presentClassLimitSpeed: (v) => this.limit(v, Date.now()), recognitionNoPassing: (v) => this.limit(named('recognitionNoPassing', v), Date.now()), TrafficSignRecognition: (v) => this.limit(v, Date.now()) };
        w['de.bmw.infotainment.KombiIF'] = { statusMenuCCMessage: (v) => this.menu(v, Date.now()) };
        w['de.bmw.infotainment.KombiInterface_2'] = { newCCMessage: () => { this.ccAt = Date.now(); } };
        return w;
    }
    /* o serviço do carro respondeu ou foi-se: o que ele disse deixa de valer */
    link(iface, on) { if (!!this.away[iface] === !on) return; this.away[iface] = !on; this.log.info('assistentes: ' + iface.split('.').pop() + (on ? ' voltou' : ' deixou de responder')); if (!on && iface === TSR) { this.sign = this.noPass = null; } }
    /* um valor pedido por nós: daí em diante, se deixar de vir, caduca depressa */
    reread(iface, field, v, t) {
        if (v === undefined || v === null) return; if (iface === TSR) { const was = [this.signAt, this.passAt]; this.limit(named(field, v), t); if (this.signAt !== was[0]) this.live.limit = true; if (this.passAt !== was[1]) this.live.pass = true; return; }
        if (KEYS.indexOf(iface + '.' + field) >= 0) this.display(iface + '.' + field, v, this.word(iface, field), t);
    }
    reset() { this.says = {}; this.spoke = {}; this.extra = {}; this.live = {}; this.sign = this.noPass = null; this.ids = []; this.ccAt = -Infinity; this.cruise.own = {}; this.cruise.by = {}; }
    /* os dados do próprio quadrante: o controlo de velocidade, e o que mais lá houver com um nome conhecido */
    display(key, v, word, t) {
        this.cruise.hear(key, v, word, t);
        const d = CR.ldmOf(v);
        const say = (n, x, l) => String((isNum(x) ? word(n, x) || l[x] || x : x) || '').toUpperCase().replace(/^LDM_(SYM_)?/, '').replace(/ /g, '_');
        if (d && d.ldmIconId !== undefined) {
            const icon = say('ldmIconId', d.ldmIconId, ICON), state = say('ldmIconState', d.ldmIconState, LDM), bars = isNum(d.ldmAccBars) && d.ldmAccBars >= 0 && d.ldmAccBars <= 5 ? d.ldmAccBars : null;
            this.heard(key, icon, lamp(state, STATE), { word: state, bars, car: /WITH_TARGET/.test(icon) }, t); this.first('ldm', [icon, state, bars]);
        } else if (d && d.ldmSym !== undefined) {
            const icon = say('ldmSym', d.ldmSym, SYM_ICON), state = say('ldmSymColor', d.ldmSymColor, SYM_LIST); this.heard(key, icon, lamp(state, SYM), { word: state, bars: null, car: false }, t); this.first('ldmSym', [icon, state]);
        }
        const best = {};
        CR.leaves(v).forEach((q) => {
            const path = q[0].join('.'); if (/ldm|cruise|speed/i.test(path)) return;
            const id = Object.keys(WORDS).find((n) => WORDS[n].some((r) => r.test(path))); if (!id) return;
            const own = q[0][q[0].length - 1], w = isNum(q[1]) ? word(own, q[1]) : q[1], x = level(w); this.first(path, [q[1], w]);
            // (vários valores da mesma função na mesma mensagem: conta o mais grave)
            if (x !== undefined) best[id] = id in best ? worst(best[id], x) : x;
        });
        Object.keys(best).forEach((id) => { (this.extra[id] = this.extra[id] || {})[key] = { is: best[id], at: t }; });
    }
    /* um alarme conta com qualquer símbolo; o resto só com o de um controlo de velocidade */
    heard(key, icon, is, more, t) {
        const ours = /^(SLD|ACC|DCC|XCC)/.test(icon), x = is === 'alarm' || ours ? is : null; if (x && ours) this.spoke[key] = true;
        if (KEPT[x] && !(this.says[key] && this.says[key].is === x)) this.log.info('assistentes: ' + (x === 'alarm' ? 'a BMW pede ação ao condutor' : 'estado por conhecer, mostra a BMW') + ': ' + icon + ' ' + more.word);
        this.says[key] = Object.assign({ is: x, at: t }, more);
    }
    /* se esta fonte ainda vale: o serviço responde e, nas que se releem, respondeu há pouco */
    fresh(key, now) { return !this.away[key.slice(0, key.lastIndexOf('.'))] && (key === KEYS[2] || (!!this.says[key] && now - this.says[key].at <= CR.OLD_MS)); }
    /* o controlo de velocidade: só das fontes que ainda valem. A FASuS nunca diz que se desligou, por isso cala-se quando o quadrante, que já o mostrou, o dá por apagado */
    control(now) {
        const c = this.cruise, own = c.own, keys = Object.keys(own); if (!keys.length) return c.now(now);
        const lamps = KEYS.slice(0, 2).filter((k) => this.spoke[k]), off = lamps.length && !lamps.some((k) => this.fresh(k, now) && this.says[k].is), use = {};
        keys.filter((k) => this.fresh(k, now) && !(off && k === KEYS[2])).forEach((k) => { use[k] = own[k]; }); if (!Object.keys(use).length) return null;
        c.own = use; try { return c.now(now); } finally { c.own = own; }
    }
    limit(v, t) {
        const find = (o, k) => { if (!o || typeof o !== 'object') return undefined; if (k in o) return o[k]; for (const n of Object.keys(o)) { const r = find(o[n], k); if (r !== undefined) return r; } return undefined; };
        const n = isNum(v) ? v : find(v, 'presentClassLimitSpeed'), u = find(v, 'unitOfMeasurementSpeedLimit'), p = find(v, 'recognitionNoPassing');
        if (n !== undefined) { this.first('limite', [n, u]); this.sign = isNum(n) && n > 0 && n <= 32 && n % 1 === 0 && !u ? n * 5 : null; this.signAt = t; }
        if (p !== undefined && p !== null) { this.passAt = t; this.first('ultrapassar', p); const x = isNum(p) ? p === 1 : level(p) === 'on' || /^NO_?PASS|UEBERHOLVERBOT$/i.test(String(p)); this.noPass = x; }
    }
    /* as mensagens Check Control ativas: uma nova abre a janela onde a BMW a escreve */
    menu(v, t) { const now = [1, 2, 3].map((i) => v && v['numberCheckControlMessage' + i]).filter((n) => isNum(n) && n > 0 && n < 65534); if (now.some((n) => this.ids.indexOf(n) < 0)) this.ccAt = t; this.ids = now; }
    speed(kmh, t) { if (isNum(kmh)) this.cruise.speed(kmh, t); }

    view(now, x) {
        x = x || {}; const c = this.control(now), lk = KEYS.slice(0, 2).find((k) => this.fresh(k, now) && this.says[k].is), l = lk ? this.says[lk] : null;
        const ex = (id) => Object.keys(this.extra[id] || {}).map((k) => this.extra[id][k]).filter((q) => KEPT[q.is] || now - q.at < 10000).reduce((a, q) => worst(a, q.is), null);
        const ok = (at, live) => now - at < (live ? LIVE_MS : HOLD_MS), limit = this.sign !== null && ok(this.signAt, this.live.limit) ? this.sign : null;
        const said = Object.keys(this.says).map((k) => this.says[k].is), call = said.indexOf('alarm') >= 0, unsure = said.indexOf('unsure') >= 0;
        const drive = c ? { kind: c.what, state: call ? 'alarm' : l ? (l.is === 'unsure' ? 'warn' : l.is) : c.on ? 'on' : 'wait', set: c.kmh, word: l ? l.word : '' } : null;
        const acc = drive && drive.kind === 'acc', hands = call ? 'alarm' : ex('hands'), blind = x.blind || {};
        // (a proibição só por si, se for das que se releem; senão, só com um limite à vista)
        const r = { limit, over: limit !== null && isNum(x.kmh) && x.kmh > limit + 0.5, pass: !!this.noPass && ok(this.passAt, this.live.pass) && (!!this.live.pass || limit !== null), drive, dist: acc && l && (l.car || l.bars !== null) ? { bars: l.bars, car: l.car, state: drive.state } : null,
            steer: ex('steer'), lane: ex('lane'), crash: ex('crash'), hands, check: { n: this.ids.length, fresh: now - this.ccAt < NEW_CC_MS }, blind: { left: blind.left || null, right: blind.right || null } };
        r.alarm = [r.crash, r.hands, r.lane, r.steer].indexOf('alarm') >= 0; r.unsure = unsure; r.active = !!(r.steer || (drive && drive.kind !== 'lim' && drive.state !== 'wait'));
        return r;
    }
    /** Para a demonstração e o menu: todos, um de cada vez nos seus vários estados. t em segundos. */
    static demo(t) {
        const s = t % 54, far = s > 40 && s < 52, kind = s > 30 && s < 36 ? 'cc' : s >= 36 && s < 41 ? 'lim' : 'acc';
        return { limit: s > 24 ? 120 : 90, over: false, pass: s < 22, drive: { kind, state: s < 3 ? 'wait' : 'on', set: s > 24 ? 120 : 90, word: '' }, dist: kind === 'acc' ? { bars: 1 + Math.floor(s / 6) % 4, car: s > 5, state: s < 3 ? 'wait' : 'on' } : null,
            steer: s < 3 ? 'wait' : 'on', lane: far ? 'warn' : 'on', crash: s > 46 && s < 50 ? 'warn' : null, hands: s > 42 && s < 46 ? 'warn' : null, check: { n: 1, fresh: false }, blind: { left: s > 12 && s < 20 ? 'warn' : null, right: s > 26 && s < 30 ? 'acute' : null }, alarm: false, active: true };
    }
}

/**
 * A prioridade da BMW. O cluster-render diz que conteúdos a BMW tem em cada lugar do quadrante ("slot 0x111 status 2: 0x1000360 class 0 map 1"):
 *   view    a imagem da condução assistida está lá (faixas, carro à frente, distância, pedidos ao condutor): abre-se a janela ao centro
 *   fresh   está no quadrante algo que não conhecemos: pode ser um aviso que nenhum sinal anuncia. Enquanto lá estiver, dure o que durar, e também se já lá estava quando começámos:
 *             mid    num lugar do centro (abaixo de 0x200: mapa, caixa das direções, condução assistida; o aviso do cinto é aí): abre-se a janela ao centro e o resto da skin fica
 *             wide   noutro lugar: registo para diagnóstico, não apaga a skin por um ID desconhecido. O renderer original arbitra os lugares.
 *             alert  aviso conhecido fora do centro: o painel cede à BMW.
 *           Só deixa de contar o que o condutor disser, com o carro parado, que é uma vista normal (ok), e nunca o aviso do cinto (ALERT).
 *           O HUD não sai por isto: tem lugares próprios (0x300 e acima), onde o cluster-render já cede à BMW. Até à 0.12.2 saía tudo, painel e HUD, e uma vista normal
 *           que não conhecêssemos, ou o painel do cinto, que a BMW pode ter lá sempre, deixava o carro sem skin nenhuma
 *   blind   o cluster-render deixou de dizer o que está no quadrante: sem o saber, mostra a BMW
 * (Os avisos que o próprio quadrante desenha não passam por aqui: a BMW tranca esses lugares e tira-nos de lá sozinha.)
 */
const VIEW = { slot: 0x111, id: 0x1000360 }, OURS = [0x10004f0, 0x1000400, 0x10004f1, 0x10004f8], GONE_MS = 1500, BLIND_MS = 5000;
/* vistas normais conhecidas: mapa e direções (0x1000300, 301, 310 a 313: is_guidance do cluster-render), indicação do CarPlay, widget do botão BC (0x200, 0x220), listas que passam do HUD (0x202) */
const CALM = OURS.concat([0x1000300, 0x1000101, 0x1000310, 0x1000500, 0x1000501, 0x1000351, 0x1000301, 0x1000311, 0x1000312, 0x1000313, VIEW.id]), ALERT = [0x1000314];
class Guard {
    /* ok(): { id: 1 } as vistas que o condutor aceitou */
    constructor(log, ok) { this.log = log || { info() {} }; this.ok = ok || (() => ({})); this.up = []; this.viewAt = -Infinity; this.view_ = null; this.midAt = this.wideAt = this.alertOutsideAt = -Infinity; this.rowsAt = null; this.askedAt = null; this.said = {}; }
    static parse(text) {
        const out = []; String(text || '').split('\n').forEach((l) => { const m = /slot (0x[0-9a-f]+) status \d+:(.*)$/i.exec(l.trim()); if (!m) return; (m[2].match(/0x[0-9a-f]+ class \d+ map \d+/gi) || []).forEach((q) => { const w = q.split(' '); out.push({ slot: parseInt(m[1], 16), id: parseInt(w[0], 16), on: w[4] === '1' || w[4] === '2' }); }); });
        return out;
    }
    feed(text, now) {
        const rows = Guard.parse(text); if (!rows.length) return; this.rowsAt = now;
        const on = rows.filter((r) => r.on && r.slot < 0x300), view = on.some((r) => r.slot === VIEW.slot && r.id === VIEW.id); if (view) this.viewAt = now; this.view_ = view;
        this.up = on.filter((r) => CALM.indexOf(r.id) < 0); this.up.forEach((r) => { const k = r.id + '@' + r.slot; if (!this.said[k]) { this.said[k] = 1; this.log.info('no quadrante, por conhecer: 0x' + r.id.toString(16) + ' no lugar 0x' + r.slot.toString(16)); } });
        this.list().forEach((r) => { if (r.slot < 0x200) this.midAt = now; else { this.wideAt = now; if (r.alert) this.alertOutsideAt = now; } });
    }
    /* o que está no quadrante e não conhecemos: [{ id, slot, alert }] */
    list() { const ok = this.ok() || {}; return this.up.filter((r) => ALERT.indexOf(r.id) >= 0 || !ok[r.id]).map((r) => ({ id: r.id, slot: r.slot, alert: ALERT.indexOf(r.id) >= 0 })); }
    /* perguntou-se agora (depois de um intervalo, a contagem recomeça) */
    asked(now) { if (this.rowsAt !== null && (this.askedAt === null || now - this.askedAt > 2000)) this.rowsAt = now; this.askedAt = now; }
    blind(now) { return this.rowsAt !== null && this.askedAt !== null && now - this.askedAt < 2000 && now - this.rowsAt > BLIND_MS; }
    view(now) { return !!this.view_ || now - this.viewAt < GONE_MS; }
    /* (mais um instante depois de sair: um aviso não pisca) */
    mid(now) { return this.list().some((r) => r.slot < 0x200) || now - this.midAt < GONE_MS; }
    wide(now) { return this.list().some((r) => r.slot >= 0x200) || now - this.wideAt < GONE_MS; }
    alertOutside(now) { return this.list().some((r) => r.slot >= 0x200 && r.alert) || now - this.alertOutsideAt < GONE_MS; }
}
/** Só um alarme/estado de segurança, aviso conhecido, perda do estado do quadrante ou conteúdo central justificam recortes.
 * Um ID desconhecido fora do centro não é por si só um aviso: fica no diagnóstico. Não se alteram os locks/slots da BMW. */
const reason = (v, guard, now) => (v.alarm ? 'alarm' : v.unsure ? 'unsure' : guard.alertOutside(now) ? 'alert' : guard.blind(now) ? 'blind' : guard.mid(now) ? 'mid' : '');
const OPEN = { alarm: 'all', unsure: 'all', alert: 'panel', blind: 'panel', mid: 'mid' };
/**
 * O que se abre: 'all' o painel e o HUD saem, 'panel' só o painel, 'mid' a janela ao centro para algo por conhecer, 'view' a mesma para a condução assistida, 'cc' a das mensagens, '' nada.
 * Os avisos ganham sempre; só a janela da assistência se pode desligar.
 */
const openFor = (v, guard, now, win) => (reason(v, guard, now) ? OPEN[reason(v, guard, now)] : win !== 'alert' && guard.view(now) ? 'view' : v.check.fresh ? 'cc' : '');
module.exports = { Assist, Guard, openFor, reason, level, VIEW, LINKS: KEYS.slice(0, 2).map((k) => CR.EXACT.find((q) => k === q[0] + '.' + q[1])).concat([CR.EXACT[2], [TSR, 'presentClassLimitSpeed'], [TSR, 'recognitionNoPassing']]) };
