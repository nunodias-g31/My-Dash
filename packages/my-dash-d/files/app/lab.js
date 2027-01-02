'use strict';
/**
 * Os tempos da caixa (páginas Tempos, Força, Kickdown, Frio e quente): o registo do Redline (shiftlab.js, kickdown.js; cauliflowermossgrape, MIT), alimentado e guardado como no main.js dele.
 * Só lê; nunca a demonstração. Guardado em data/shiftlab.json, com poucas escritas.
 */
const fs = require('fs'), path = require('path'), { ShiftLog, perGear, pullCurves } = require('./shiftlab'), { KickLog, torqueAt } = require('./kickdown'), Hud = require('./hud');

class Lab {
    constructor(ctx, src) {
        const { shiftMap } = src; let full = [], at = 0;
        this.src = src; this.log = ctx.log; this.file = path.join(ctx.dataDir, 'shiftlab.json'); this.savedAt = Date.now(); this.fake = null;
        this.lab = new ShiftLog({ minTorque: src.minTorque() || 150, known: (g) => shiftMap.ratio(g) });
        this.kick = new KickLog({ fullTorque: (rpm) => { if (Date.now() - at > 2000) { at = Date.now(); full = shiftMap.curve(); } return torqueAt(full, rpm); } });
        try { const o = JSON.parse(fs.readFileSync(this.file, 'utf8')); this.lab.load(o); this.kick.load(o.kicks); } catch (e) { /* primeira vez */ }
        const t = setInterval(() => this.save(false), 30000); if (t.unref) t.unref(); process.on('exit', () => this.save(true));
    }
    save(force) {
        const { lab, kick } = this; if (!lab.unsaved() && !kick.changed) return;
        if (!force && !lab.changed && !kick.changed && Date.now() - this.savedAt < 300000) return;
        lab.saved(); kick.changed = false; this.savedAt = Date.now();
        Hud.writeAtomic(this.file, JSON.stringify(Object.assign(lab.toJSON(), { kicks: kick.toJSON() })), this.log, 'tempos da caixa: não guardados');
    }
    feed(d, t, torque) {
        const s = { rpm: d.rpm, speed: d.speed, gear: d.gear, torque, gLong: this.src.gLong(), mode: this.src.mode(), gb: this.src.gearbox() };
        this.lab.minTorque = this.src.minTorque() || 150; this.lab.feed(s, t); this.kick.feed(s, this.lab.ratios, t);
    }
    view(demo) {
        const min = this.src.minTorque() || 150;
        if (demo) { const f = this.fake = this.fake || require('./shiftdemo').make(Date.now()); return { shifts: f.shifts, ratios: f.ratios, curves: pullCurves(f.pull), perGear: perGear(f.shifts), kicks: f.kicks, gb: 82, minTorque: min, clear: null }; }
        return { shifts: this.lab.shifts, ratios: this.lab.ratios, curves: this.lab.pullCurves(), perGear: this.lab.perGear(), kicks: this.kick.kicks, gb: this.src.gearbox(), minTorque: min, clear: () => { this.lab.clear(); this.kick.clear(); this.save(true); } };
    }
}
module.exports = Lab;
