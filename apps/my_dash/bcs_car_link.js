// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/* The transmission temperature for BCS Cluster and BCS NAV (the same file in all three). Many cars never fill the broadcast field those two listen to; BCS Engine
 * asks the gearbox itself and says the answer in memory, /dev/shm/bcs-car-engine-<its user>.json: {"gear":84,"at":123456}   (C; at: the car's running clock)
 * The other two only read this file: they still send nothing to the car. BCS Engine missing, a broken or an old file: null. No links, never more than a line. */
const fs = require('fs'), path = require('path');
const DIR = process.env.BCS_THEME_DIR || '/dev/shm', LIKE = /^bcs-car-engine-\d+\.json$/, MAX = 200, FRESH_MS = 45000;
const now = () => { const t = process.hrtime(); return Math.round(t[0] * 1000 + t[1] / 1e6); };

class CarLink {
    constructor(dir) { this.dir = dir || DIR; this.file = path.join(this.dir, 'bcs-car-engine-' + (process.getuid ? process.getuid() : 0) + '.json'); }
    /* BCS Engine: a value it has just read */
    say(gear) {
        const tmp = this.file + '.new';
        try { try { fs.unlinkSync(tmp); } catch (e) { /* none */ } fs.writeFileSync(tmp, JSON.stringify({ gear: Math.round(gear), at: now() }) + '\n', { flag: 'wx', mode: 0o644 }); fs.chmodSync(tmp, 0o644); fs.renameSync(tmp, this.file); return true; } catch (e) { return false; }
    }
    /* the others: C, or null */
    gear() {
        let best = null;
        try {
            fs.readdirSync(this.dir).forEach((n) => {
                if (!LIKE.test(n)) return;
                try {
                    const f = path.join(this.dir, n), s = fs.lstatSync(f); if (!s.isFile() || s.size > MAX) return;
                    const j = JSON.parse(fs.readFileSync(f, 'utf8')), t = now();
                    if (j && typeof j.gear === 'number' && j.gear >= -40 && j.gear <= 160 && typeof j.at === 'number' && j.at <= t + 1000 && t - j.at < FRESH_MS && (!best || j.at > best.at)) best = j;
                } catch (e) { /* not a value */ }
            });
        } catch (e) { return null; }
        return best ? best.gear : null;
    }
}
module.exports = { CarLink };
