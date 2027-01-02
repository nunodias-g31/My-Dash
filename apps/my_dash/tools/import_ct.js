'use strict';
/* Traz o motor e os temas do Cluster Themes (github.com/bimmer-lab/apps, licença MIT) para o My Dash, com nomes ct_*.   node tools/import_ct.js <pasta do repositório> */
const fs = require('fs'), path = require('path'), from = process.argv[2], to = path.join(__dirname, '..');
const FILES = ['hud', 'hud_text', 'hud_data', 'hud_themes', 'layouts', 'shaders', 'icons', 'shift_score', 'demo_script', 'calibration', 'visible', 'waze', 'sensors', 'badges', 'screen', 'runs', 'tz', 'holidays', 'vehicle_state', 'shift_cue', 'smart_temps', 'hud_holiday', 'garland', 'nav', 'hud_nav'];
const NOTE = '// My Dash: do Cluster Themes de bimmer-lab (github.com/bimmer-lab/apps), licença MIT, Copyright (c) 2026 bimmer-lab; trazido por tools/import_ct.js. O que mudou está em NOTICE.\n';
FILES.forEach((n) => {
    let s = fs.readFileSync(path.join(from, 'shared', n + '.js'), 'utf8');
    s = s.replace(/require\('\.\/([a-z0-9_]+)'\)/g, (m, x) => (x === 'sun' ? m : "require('./ct_" + x + "')"));
    if (n === 'hud_data') s = s.replace("path.join(__dirname, 'hud')", "path.join(__dirname, 'ct_hud')");
    // os valores de um híbrido vêm do My Dash (motores.js), sem perguntar nada à bateria
    if (n === 'sensors') s = s.replace("    { id: 'tyrePFL'", "    { id: 'eRange', name: 'Electric range', cat: 'Fuel', head: 'E-RANGE', tok: 'eRange', unit: (us) => (us ? 'MI' : 'KM') },\n    { id: 'ePower', name: 'Electric power', cat: 'Fuel', head: 'E-POWER', tok: 'ePower', unit: () => 'kW' },\n    { id: 'tyrePFL'");
    if (n === 'hud') s = s.replace("            case 'hvSoc': {", "            case 'eRange': return isNum(this.hvFar) ? String(Math.round(us ? this.hvFar * 0.621371 : this.hvFar)) : '--';\n            case 'ePower': return isNum(this.hvPct) ? String(this.hvPct) : '--';\n            case 'hvSoc': {").replace('const wantHv = this.needsHv &&', 'const wantHv = this.needsHv && !this.hvGiven &&');
    // em modo elétrico (kwOn, kw, kwStep: motores.js) o conta-rotações mostra kW: a mesma escala, kwStep por cada milhar, sem zona vermelha nem luzes de passagem
    if (n === 'hud') {
        const must = (a, b) => { if (s.indexOf(a) < 0) throw new Error('hud: não encontrado: ' + a.slice(0, 70)); s = s.split(a).join(b); };
        must('const raw = isNum(test) ? test : this.car.data().rpm;', 'const raw = this.kwOn ? Math.max(0, this.kw) / this.kwStep * 1000 : isNum(test) ? test : this.car.data().rpm;');
        must("        sp.oilCold = isNum(d.oil)", "        if (this.kwOn) sp.now = false;\n        sp.oilCold = isNum(d.oil)");
        must("const flashing = isNum(rpm) && rpm >=", "const flashing = !this.kwOn && isNum(rpm) && rpm >=");
        must("if (!flashing && this._countIn()", "if (!flashing && !this.kwOn && this._countIn()");
        must("    _redMarks(max) {\n", "    _redMarks(max) {\n        if (this.kwOn) return [2, 2];\n");
        must("            case 'rpm': case 'rpm10': return", "            case 'rpm': case 'rpm10': if (this.kwOn) return '0'; return");
        must("            case 'eRange':", "            case 'kwUnit': return this.kwOn ? 'KW' : 'RPM';\n            case 'eRange':");
        must("    _resolve(template) { return", "    _resolve(template) { if (String(template).charAt(0) === '~') { const p = String(template).slice(1).split('|'); return p[1] === undefined ? String(Number(p[0]) * (this.kwOn ? this.kwStep : 1)) : p[this.kwOn ? 1 : 0]; } return");
        must("    _resolve(template) {", "    _resolve(template) { return require('./lang').ct(this._plainText(template)); }\n    _plainText(template) {");      // (as etiquetas em português: lang.js)
        must("            const label = String(i);\n", "            const label = String(i * (this.kwOn ? this.kwStep : 1));\n");
        must("w.redFrom && i * 1000 >= red ? hot", "w.redFrom && !this.kwOn && i * 1000 >= red ? hot");
        must("    _update(x, now, force) {\n        const w = x.w;\n", `    _update(x, now, force) {
        const w = x.w;
        if (x.kwOn !== undefined ? x.kwOn !== this.kwOn : this.kwOn) {
            const red = (max) => { const m = this._redMarks(max); x.c.uniform(x.ref, 'u_redFrom', [m[0]]); if (w.type !== 'vdash') x.c.uniform(x.ref, 'u_orange', [m[1]]); };
            if (w.type === 'sdash') red(w.rpmMax || 8000); else if (w.type === 'mview') red(MVIEW_RPM); else if (w.type === 'vdash') red(VDASH_RPM); else if (w.type === 'mtach') red(w.max || 8000); else if (w.type === 'scale') this._paintScale(x);
            else if (w.type === 'shiftbar') { const max = this._barMax(), r = this.setting('redline'), t = this.theme; x.c.uniform(x.ref, 'u_midAt', [this.kwOn ? 2 : t.bar.midAt === 'shift' ? (r - 1500) / max : t.bar.midAt]); x.c.uniform(x.ref, 'u_highAt', [this.kwOn ? 2 : (r - 500) / max]); }
        }
        x.kwOn = !!this.kwOn;
`);
    }
    fs.writeFileSync(path.join(to, 'ct_' + n + '.js'), NOTE + s);
});
const spec = JSON.parse(fs.readFileSync(path.join(from, 'apps', 'cluster_themes', 'app.json'), 'utf8'));
fs.writeFileSync(path.join(to, 'ct_spec.js'), "'use strict';\n" + NOTE + 'module.exports = ' + JSON.stringify({ config: spec.config, settings: spec.settings }) + ';\n');
// as letras e as disposições, sem as imagens da página: <destino>/ct_hud, para empacotar com kit/tools/pack_data.py
const out = process.argv[3]; fs.mkdirSync(out); const USED = ['m', 'mview', 'vector', 'sport', 'retro80s'];
['fonts', 'layouts'].forEach((d) => { fs.mkdirSync(path.join(out, d)); fs.readdirSync(path.join(from, 'apps', 'cluster_themes', 'hud', d)).filter((f) => d !== 'layouts' || USED.indexOf(f.slice(0, -5)) >= 0).forEach((f) => fs.copyFileSync(path.join(from, 'apps', 'cluster_themes', 'hud', d, f), path.join(out, d, f))); });
// as três riscas no alto de M e M view são as cores da BMW M: ficam de fora
['m', 'mview'].forEach((n) => { const f = path.join(out, 'layouts', n + '.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); j.widgets = j.widgets.filter((w) => w.type !== 'stripe' && !/stripe/i.test(w.id)); j.widgets.forEach((w) => { delete w.mark; }); fs.writeFileSync(f, JSON.stringify(j)); });
// (o último número de M não cabe com três algarismos, e as letras dele não têm W: o valor ao lado já diz kW)
// os números e a unidade do conta-rotações: "~3" e "~1/min x 1000|kW" (ct_hud.js _resolve)
USED.forEach((n) => { const f = path.join(out, 'layouts', n + '.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); let c = 0; j.widgets.forEach((w) => { if (w.type !== 'text') return; if (/^(m?n[lr]|rpm)\d$/.test(w.id)) { w.text = '~' + w.text + (n === 'm' && w.text === '7' ? '|' : ''); if (n === 'sport') w.w = 92; c++; } else if (/x ?1000$/i.test(w.text)) { w.text = '~' + w.text + '|' + (w.font === 'm_tiny' ? '' : 'kW'); c++; } else if (w.text === 'RPM') { w.text = '~RPM|kW'; c++; } }); console.log(n, c); fs.writeFileSync(f, JSON.stringify(j)); });
