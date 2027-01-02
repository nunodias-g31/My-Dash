// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 BCS Automotive Solutions
// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later
'use strict';
/*
 * A hybrid, by itself (1.42.0): there is no "is a hybrid" signal, and a petrol car has the same fields, empty. So it is one once its high-voltage battery says real numbers: its energy, or its charge
 * together with an electric range or an electric drive (a 48 V mild hybrid has none of these and is not one here). What the fields are called is as Cockpit+ and the eDrive app of idrive7-apps read them.
 */
const isNum = (v) => typeof v === 'number' && isFinite(v);
/* the first record that has the member: some cars give a list */
const rec = (v, m) => { if (!v || typeof v !== 'object') return null; if (v[m] !== undefined) return v; for (const k of Object.keys(v)) if (Array.isArray(v[k]) && v[k][0] && v[k][0][m] !== undefined) return v[k][0]; return null; };
const GAIN_MS = 1500, GAIN = 3;
class Hybrid {
    constructor(log) { this.log = log; this.is = false; this.soc = null; this.shown = null; this.far = null; this.drive = false; this.gainAt = 0; }
    /* Vehicle2 highVoltageStorageInfoToExternal */
    energy(v) {
        if (!v || typeof v !== 'object') return;
        const r = v.electricRange !== undefined ? v.electricRange : v.rangeElectric, p = v.energyDischargeHighVoltageStoragePresentDynamic, m = v.energyDischargeHighVoltageStorageMaximalDynamic;
        if (isNum(r) && r >= 0 && r < 1000) this.far = r;
        if (isNum(p) && isNum(m) && m > 50 && m < 65530 && p >= 0 && p <= m) { this.soc = p / m * 100; this._is('energy ' + p + '/' + m); } else this._look();
    }
    /* Efficiencytainment2 statusChargeOfBatteryHybrid: the charge as BMW shows it, percent */
    charge(v) { const r = rec(v, 'displayChargingConditionHighVoltageStorage'), n = r ? r.displayChargingConditionHighVoltageStorage : v; if (isNum(n) && n >= 0 && n <= 100) { this.shown = n; this._look(); } }
    /* Efficiencytainment2 statusPowerRelativHybrid: the eDRIVE needle, percent of the most each way */
    power(v, t) { const r = rec(v, 'displayActualValuePowerRelativeDrivingElectric'); if (!r) return; const d = r.displayActualValuePowerRelativeDrivingElectric, g = r.displayActualValuePowerRelativeRecuperation; if (!isNum(d) || !isNum(g) || d > 254 || g > 254) return; if (d > 0 && d <= 100) { this.drive = true; this._look(); } if (g >= GAIN && g <= 100) this.gainAt = t; }
    /* KombiIF displayRangeElectricVehicle, in the car's own unit */
    range(v, miles) { const n = v && typeof v === 'object' ? v.displayRangeElectricVehicle : v; if (isNum(n) && n >= 0 && n < 1000) { this.far = miles ? n * 1.609344 : n; this._look(); } }
    _look() { if (!this.is && this.shown > 0 && (this.far > 0 || this.drive)) this._is('charge ' + this.shown + ' %'); }
    _is(why) { if (this.is) return; this.is = true; if (this.log) this.log.info('car: a hybrid, ' + why); }
    now(t) { const s = this.shown !== null && !(this.shown === 0 && this.soc > 1) ? this.shown : this.soc; return !this.is || s === null ? null : { soc: Math.round(s), km: this.far, gain: this.gainAt > 0 && t - this.gainAt >= 0 && t - this.gainAt < GAIN_MS }; }
}
module.exports = { Hybrid };
