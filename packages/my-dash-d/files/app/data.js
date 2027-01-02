'use strict';
/**
 * Os valores do carro que os painéis redesenham, só pela leitura do que ele já anuncia. Escalas como lidas nas apps abertas
 * da comunidade (idrive7-apps, MIT): só factos. Cada valor que o carro não envie fica null e o painel mostra "--".
 */
const isNum = (v) => typeof v === 'number' && isFinite(v);
/** Um campo em qualquer nível do que o sinal traz. */
function find(v, key) {
    if (!v || typeof v !== 'object') return undefined;
    if (key in v) return v[key];
    for (const k of Object.keys(v)) { const x = find(v[k], key); if (x !== undefined) return x; }
    return undefined;
}
const within = (n, a, b) => (isNum(n) && n >= a && n <= b ? n : null);
const LIMIT_HOLD_MS = 60000, LIMIT_NONE = [0, 254, 255], CC_SHOW_MS = 12000;

class Data {
    constructor(log) {
        this.log = log; this.fuelL = null; this.range = null; this.soc = null; this.erange = null; this.outside = null;
        this.clock = null; this.limit = null; this.limitAt = 0; this.cc = []; this.ccAt = -Infinity; this.seen = {};
    }
    first(what, raw) { const k = what + JSON.stringify(raw); if (!this.seen[k] && Object.keys(this.seen).length < 60) { this.seen[k] = 1; this.log.info(what + ': ' + JSON.stringify(raw)); } }

    fuel(v) { this.fuelL = within(v && v.fluidLevelFuelTank, 0, 200); this.range = within(v && v.range, 0, 2500); }
    eRange(v) { this.erange = within(typeof v === 'number' ? v : v && v.displayRangeElectricVehicle, 0, 999); }
    charge(v) { const n = within(find(v, 'displayChargingConditionHighVoltageStorage'), 0, 100); this.first('bateria', n); if (n !== null) this.soc = n; }
    /** A bateria pela energia que tem (Vehicle2): serve enquanto o carro não disser a carga que o painel mostra. Campos lidos como no Cockpit+ e no eDrive: só factos. */
    energy(v) {
        const now = find(v, 'energyDischargeHighVoltageStoragePresentDynamic'), top = find(v, 'energyDischargeHighVoltageStorageMaximalDynamic'), far = within(find(v, 'electricRange') !== undefined ? find(v, 'electricRange') : find(v, 'rangeElectric'), 0, 400);
        this.first('energia', [now, top, far]);
        if (isNum(now) && isNum(top) && top > 50 && top < 65530 && now >= 0 && now <= top) this.socE = Math.round(now / top * 100);
        if (far !== null) this.farE = far;
    }
    /** A carga e a autonomia elétrica, a do painel da BMW primeiro. */
    get battery() { return this.soc !== null && !(this.soc === 0 && this.socE > 1) ? this.soc : this.socE === undefined ? this.soc : this.socE; }
    get electric() { return this.erange !== null ? this.erange : this.farE === undefined ? null : this.farE; }
    temp(v) { const r = v && v.temperatureExterior; this.outside = isNum(r) && r > 0 && r < 253 ? r * 0.5 - 40 : null; }
    time(v) {
        if (!v || v.statusDisplayClockTimeDate === 15) return;
        const h = within(v.displayHour, 0, 23), m = within(v.displayMinute, 0, 59);
        if (h !== null && m !== null) this.clock = { h, m, at: Date.now() - (within(v.displaySecond, 0, 59) || 0) * 1000 };
    }
    sign(v) {
        const n = typeof v === 'number' ? v : v && v.presentClassLimitSpeed, u = v && v.unitOfMeasurementSpeedLimit;
        this.first('sinal', [n, u]);
        this.limit = isNum(n) && LIMIT_NONE.indexOf(n) < 0 && n <= 32 && n % 1 === 0 && !u ? n * 5 : null; this.limitAt = Date.now();
    }
    /** Os avisos escritos (Check Control) ativos: uma mensagem nova abre a janela onde a BMW a mostra. */
    checks(v) {
        const now = [1, 2, 3].map((i) => v && v['numberCheckControlMessage' + i]).filter((n) => isNum(n) && n > 0 && n < 65534);
        if (now.some((n) => this.cc.indexOf(n) < 0)) this.ccAt = Date.now();
        this.cc = now;
    }
    fresh() { this.ccAt = Date.now(); }

    clockNow(now) {
        const c = this.clock; if (!c) return null;
        const t = (c.h * 60 + c.m + Math.floor((now - c.at) / 60000)) % 1440;
        return { h: Math.floor(t / 60), m: t % 60 };
    }
    view(now, tank) {
        return { fuel: this.fuelL === null ? null : Math.min(1, this.fuelL / tank), range: this.range, soc: this.battery, erange: this.electric, outside: this.outside, clock: this.clockNow(now),
            limit: this.limit !== null && now - this.limitAt < LIMIT_HOLD_MS ? this.limit : null, ccOpen: now - this.ccAt < CC_SHOW_MS, warnings: this.cc.length };
    }
    /** Para Car(ctx, grupos, extra). */
    watches() {
        return {
            'de.bmw.infotainment.KombiIF': { statusRangeTankStatus: (v) => this.fuel(v), displayRangeElectricVehicle: (v) => this.eRange(v), statusShowTimeDate: (v) => this.time(v), statusMenuCCMessage: (v) => this.checks(v) },
            'de.bmw.infotainment.vehicle.Vehicle2': { highVoltageStorageInfoToExternal: (v) => this.energy(v) },
            'de.bmw.infrastructure.EnvironmentalInformation': { ExteriorTemperature: (v) => this.temp(v) },
            'de.bmw.dass.TrafficSignRecognition': { presentClassLimitSpeed: (v) => this.sign(v) },
            'de.bmw.infotainment.KombiInterface_2': { newCCMessage: () => this.fresh() },
        };
    }
}
module.exports = { Data, find };
