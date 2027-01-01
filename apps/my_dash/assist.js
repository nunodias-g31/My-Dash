// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * Os assistentes da BMW, lidos num só sítio e iguais para todas as skins do painel e do HUD. Só se escuta: nada é pedido nem mudado no carro.
 *   const a = new Assist({ log, signals, kept, keep });   a.watches()   a.speed(km/h, agora)   a.view(agora, { kmh, blind, cc })   Assist.demo(t)
 * O que o carro anuncia, segundo as apps abertas da comunidade (nenhum visto ainda por nós num carro):
 *   limite e proibição de ultrapassar   TrafficSignRecognition   ·   ACC, cruise, limitador: estado, velocidade, carro à frente   DisplayDataServer2, DisplayDataServer, FASuS (bcs_cruise.js)
 *   ângulo morto   LateralCollisionAvoidance (hud-signals.js)   ·   Check Control   KombiIF, CheckControlMaster
 * Não se conhece sinal para Assisted Driving, faixa, colisão e mãos no volante. Procuram-se pelo nome nos mesmos dados, e só contam se o carro disser o estado por uma palavra
 * sem dúvida; o primeiro valor de cada um fica no registo. Até lá, quem os mostra é a BMW, pela janela que a Guard (em baixo) lhe abre.
 *   view: { limit, over, pass, drive: { kind, state, set }, dist: { bars, car }, steer, lane, crash, hands: null | 'on' | 'wait' | 'warn' | 'alarm', check: { n, fresh }, blind: { left, right }, alarm }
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
const HOLD_MS = 600000, NEW_CC_MS = 12000;

/* uma palavra do catálogo: 'alarm', 'warn', 'on', 'wait', null (desligado), undefined (não diz) */
function level(w) {
    if (w === true) return 'on'; if (w === false) return null;
    const s = String(w === undefined || w === null ? '' : w).toUpperCase(); if (!/[A-Z]{2}/.test(s) || /INVALID|UNGUELTIG|SNA|INIT|RESERV|FEHLER|ERROR/.test(s)) return undefined;
    if (/(^|_)(NO|NOT|KEINE?|NICHT|OFF|AUS|NONE)(_|$)|INACTIV|INAKTIV/.test(s)) return null;
    if (/ACUTE|AKUT|CRITICAL|ALARM|TAKE_?OVER|UEBERNAHME|EMERGENCY|NOTBREMS/.test(s)) return 'alarm'; if (/WARN|REQUEST|ANFORDER/.test(s)) return 'warn';
    const x = CR.stateOf(s); return x === true ? 'on' : x === false ? 'wait' : x === null ? null : undefined;
}

class Assist {
    constructor(o) {
        this.o = o || {}; this.log = this.o.log || { info() {} }; this.seen = {}; this.extra = {}; this.ldm = null; this.sign = null; this.signAt = -Infinity; this.noPass = null; this.cc = 0; this.ccAt = -Infinity; this.ids = [];
        this.cruise = new CR.Cruise({ kept: this.o.kept || (() => ({})), keep: this.o.keep || (() => {}), log: this.log });
    }
    first(what, raw) { const k = what + '=' + JSON.stringify(raw); if (!this.seen[k] && Object.keys(this.seen).length < 120) { this.seen[k] = 1; this.log.info('assistentes: ' + k.slice(0, 260)); } }
    word(iface, field) { return (k, x) => { try { return wordIn(this.o.signals.loadConfig(iface).fields[field].schema, k, x) || ''; } catch (e) { return ''; } }; }
    watches() {
        const w = {}, self = this;
        CR.EXACT.forEach((q) => { const word = this.word(q[0], q[1]); (w[q[0]] = w[q[0]] || {})[q[1]] = (v) => self.display(q[0] + '.' + q[1], v, word, Date.now()); });
        w['de.bmw.dass.TrafficSignRecognition'] = { presentClassLimitSpeed: (v) => this.limit(v, Date.now()), TrafficSignRecognition: (v) => this.limit(v, Date.now()) };
        w['de.bmw.infotainment.KombiIF'] = { statusMenuCCMessage: (v) => this.menu(v, Date.now()) };
        w['de.bmw.infotainment.KombiInterface_2'] = { newCCMessage: () => { this.ccAt = Date.now(); } };
        return w;
    }
    /* os dados do próprio quadrante: o controlo de velocidade, e o que mais lá houver com um nome conhecido */
    display(key, v, word, t) {
        this.cruise.hear(key, v, word, t);
        const d = CR.ldmOf(v);
        if (d && d.ldmIconId !== undefined) {
            const say = (n, x, l) => String((isNum(x) ? word(n, x) || l[x] : x) || '').toUpperCase().replace(/^LDM_/, '');
            const icon = say('ldmIconId', d.ldmIconId, ICON), state = say('ldmIconState', d.ldmIconState, LDM), bars = isNum(d.ldmAccBars) && d.ldmAccBars >= 0 && d.ldmAccBars <= 5 ? d.ldmAccBars : null;
            this.ldm = { icon, state, bars, car: /WITH_TARGET/.test(icon), at: t }; this.first('ldm', [icon, state, bars]);
        }
        CR.leaves(v).forEach((q) => {
            const path = q[0].join('.'); if (/ldm|cruise|speed/i.test(path)) return;
            const id = Object.keys(WORDS).find((n) => WORDS[n].some((r) => r.test(path))); if (!id) return;
            const own = q[0][q[0].length - 1], w = isNum(q[1]) ? word(own, q[1]) : q[1], x = level(w); this.first(path, [q[1], w]);
            if (x !== undefined) this.extra[id] = { is: x, at: t };
        });
    }
    limit(v, t) {
        const find = (o, k) => { if (!o || typeof o !== 'object') return undefined; if (k in o) return o[k]; for (const n of Object.keys(o)) { const r = find(o[n], k); if (r !== undefined) return r; } return undefined; };
        const n = isNum(v) ? v : find(v, 'presentClassLimitSpeed'), u = find(v, 'unitOfMeasurementSpeedLimit'), p = find(v, 'recognitionNoPassing');
        if (n !== undefined) { this.first('limite', [n, u]); this.sign = isNum(n) && n > 0 && n <= 32 && n % 1 === 0 && !u ? n * 5 : null; this.signAt = t; }
        if (p !== undefined) { this.first('ultrapassar', p); const x = isNum(p) ? p === 1 : level(p) === 'on' || /^NO_?PASS|UEBERHOLVERBOT$/i.test(String(p)); this.noPass = x; }
    }
    /* as mensagens Check Control ativas: uma nova abre a janela onde a BMW a escreve */
    menu(v, t) { const now = [1, 2, 3].map((i) => v && v['numberCheckControlMessage' + i]).filter((n) => isNum(n) && n > 0 && n < 65534); if (now.some((n) => this.ids.indexOf(n) < 0)) this.ccAt = t; this.ids = now; }
    speed(kmh, t) { if (isNum(kmh)) this.cruise.speed(kmh, t); }

    view(now, x) {
        x = x || {}; const c = this.cruise.now(now), l = this.ldm && (now - this.ldm.at < 10000 || c) ? this.ldm : null, ex = (id) => (this.extra[id] && now - this.extra[id].at < 10000 ? this.extra[id].is : null);
        const limit = this.sign !== null && now - this.signAt < HOLD_MS ? this.sign : null;
        const st = l && STATE[l.state], drive = c ? { kind: c.what, state: st || (c.on ? 'on' : 'wait'), set: c.kmh, word: l ? l.state : '' } : null;
        const acc = drive && drive.kind === 'acc', hands = ex('hands') || (drive && drive.state === 'alarm' ? 'alarm' : null), blind = x.blind || {};
        const r = { limit, over: limit !== null && isNum(x.kmh) && x.kmh > limit + 0.5, pass: !!this.noPass && limit !== null, drive, dist: acc && l && (l.car || l.bars !== null) ? { bars: l.bars, car: l.car, state: drive.state } : null,
            steer: ex('steer'), lane: ex('lane'), crash: ex('crash'), hands, check: { n: this.ids.length, fresh: now - this.ccAt < NEW_CC_MS }, blind: { left: blind.left || null, right: blind.right || null } };
        r.alarm = [r.crash, r.hands, r.lane].indexOf('alarm') >= 0; r.active = !!(r.steer || (drive && drive.kind !== 'lim' && drive.state !== 'wait'));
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
 *   fresh   apareceu no quadrante algo que não estava: pode ser um aviso que nenhum sinal anuncia. Tudo o que é nosso sai da frente enquanto lá estiver; passados STAY_MS é só outra vista
 */
const VIEW = { slot: 0x111, id: 0x1000360 }, OURS = [0x10004f0, 0x1000400, 0x10004f1, 0x10004f8], CALM = OURS.concat([0x1000300, 0x1000101, 0x1000310, VIEW.id]), STAY_MS = 10000, GONE_MS = 1500;
class Guard {
    constructor(log) { this.log = log || { info() {} }; this.base = null; this.up = {}; this.viewAt = -Infinity; this.view_ = null; this.freshAt = -Infinity; this.said = {}; }
    static parse(text) {
        const out = []; String(text || '').split('\n').forEach((l) => { const m = /slot (0x[0-9a-f]+) status \d+:(.*)$/i.exec(l.trim()); if (!m) return; (m[2].match(/0x[0-9a-f]+ class \d+ map \d+/gi) || []).forEach((q) => { const w = q.split(' '); out.push({ slot: parseInt(m[1], 16), id: parseInt(w[0], 16), on: w[4] === '1' || w[4] === '2' }); }); });
        return out;
    }
    feed(text, now) {
        const rows = Guard.parse(text); if (!rows.length) return;
        const on = rows.filter((r) => r.on && r.slot < 0x300), view = on.some((r) => r.slot === VIEW.slot && r.id === VIEW.id); if (view) this.viewAt = now; this.view_ = view;
        const ids = on.map((r) => r.id).filter((id) => CALM.indexOf(id) < 0);
        if (!this.base) { this.base = {}; ids.forEach((id) => { this.base[id] = 1; }); return; }
        Object.keys(this.up).forEach((id) => { if (ids.indexOf(Number(id)) < 0) delete this.up[id]; });
        Object.keys(this.base).forEach((id) => { if (ids.indexOf(Number(id)) < 0) delete this.base[id]; });        // (se voltar, conta de novo como novo)
        ids.forEach((id) => {
            if (this.base[id]) return; if (this.up[id] === undefined) { this.up[id] = now; if (!this.said[id]) { this.said[id] = 1; this.log.info('a BMW mostra algo novo no quadrante: 0x' + id.toString(16)); } }
            if (now - this.up[id] > STAY_MS) { this.base[id] = 1; delete this.up[id]; } else this.freshAt = now;
        });
    }
    view(now) { return !!this.view_ || now - this.viewAt < GONE_MS; }
    /* (enquanto lá estiver, mesmo que o estado seguinte demore a chegar: um aviso não pisca) */
    fresh(now) { return now - this.freshAt < GONE_MS || Object.keys(this.up).some((id) => now - this.up[id] <= STAY_MS); }
}
/** O que se abre: 'all' tudo o que é nosso sai, 'view' a janela ao centro, 'cc' a das mensagens, '' nada. Os avisos ganham sempre; só a janela da assistência se pode desligar. */
const openFor = (v, guard, now, win) => (v.alarm || guard.fresh(now) ? 'all' : win !== 'alert' && guard.view(now) ? 'view' : v.check.fresh ? 'cc' : '');
module.exports = { Assist, Guard, openFor, level, VIEW, STAY_MS };
