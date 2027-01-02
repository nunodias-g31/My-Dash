'use strict';
/* Um carro a fingir para os testes do serviço: no lugar de /usr/lib/someip.node e do catálogo da unidade (nada da BMW aqui). FAKE_SILENT: campos que este utilizador não recebe, separados por vírgulas. */
const fs = require('fs'), path = require('path'), silent = (process.env.FAKE_SILENT || '').split(',');
const t0 = Date.now(), T = () => (Date.now() - t0) / 1000, kmh = () => 60 + 40 * Math.sin(T() / 3), rpm = () => 2600 + 1500 * Math.sin(T() / 2);
const V = { statusEngineSpeed2: () => ({ actualValueRPMEngineCrankshaft: Math.round(rpm() * 4) }), statusCarSpeed2: () => ({ speedVehicleCentreOfGravity: Math.round(kmh() * 64) }), VehicleCondition: () => ({ statusConditionVehicle: 10 }), statusEngineTemperature: () => ({ temperatureEngineOilDrive: 140, temperatureEngineDrive: 138 }) };
function buildProxy(cfg) {
    const on = {}, p = {
        init: () => Promise.resolve(), isAvailable: () => !(/Tasu/.test(cfg.name) && process.env.FAKE_NO_TASU), shutdown: () => Promise.resolve(), subscribeToAvailability: (f) => { if (/Tasu/.test(cfg.name) && process.env.FAKE_NO_TASU) return; setTimeout(() => f(true), 20); },
        subscribe: (o) => { if (silent.indexOf(o.name) >= 0) return; on[o.name] = o.onReceive; if (V[o.name]) setInterval(() => o.onReceive(V[o.name]()), 50).unref(); },
        getValue: (f) => (V[f] && silent.indexOf(f) < 0 ? Promise.resolve(V[f]()) : Promise.reject(new Error('nada'))), callMethod: (m, a) => (process.env.FAKE_NO_TASU ? Promise.reject(new Error('recusado')) : Promise.resolve({ method: m, echo: a })),
    };
    return Promise.resolve(p);
}
/* um catálogo com os nomes que a app pede */
function catalogue(file) {
    const ids = {}, S = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'app.json'), 'utf8')).signals, interfaces = {}; let n = 1;
    Object.keys(S).forEach((i) => { const fields = {}; Object.keys(S[i]).forEach((f) => { if (f[0] !== '_') fields[f] = { dataRef: 'UInt8', getter: { id: n++ }, notifier: { id: n++, eventgroups: [1] } }; }); ids[i] = { 1: 1 }; interfaces[i] = { name: i, serviceId: n++, version: '1.0', methods: {}, fields, events: {} }; });
    fs.writeFileSync(file, JSON.stringify({ datatypes: {}, instanceIDs: ids, interfaces }));
}
module.exports = { buildProxy, catalogue };
