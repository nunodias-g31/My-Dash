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
    if (n === 'sensors') s = s.replace("    { id: 'tyrePFL'", "    { id: 'eRange', name: 'Electric range', cat: 'Fuel', head: 'E-RANGE', tok: 'eRange', unit: (us) => (us ? 'MI' : 'KM') },\n    { id: 'ePower', name: 'Electric power', cat: 'Fuel', head: 'E-POWER', tok: 'ePower', unit: () => '%' },\n    { id: 'tyrePFL'");
    if (n === 'hud') s = s.replace("            case 'hvSoc': {", "            case 'eRange': return isNum(this.hvFar) ? String(Math.round(us ? this.hvFar * 0.621371 : this.hvFar)) : '--';\n            case 'ePower': return isNum(this.hvPct) ? String(this.hvPct) : '--';\n            case 'hvSoc': {").replace('const wantHv = this.needsHv &&', 'const wantHv = this.needsHv && !this.hvGiven &&');
    fs.writeFileSync(path.join(to, 'ct_' + n + '.js'), NOTE + s);
});
const spec = JSON.parse(fs.readFileSync(path.join(from, 'apps', 'cluster_themes', 'app.json'), 'utf8'));
fs.writeFileSync(path.join(to, 'ct_spec.js'), "'use strict';\n" + NOTE + 'module.exports = ' + JSON.stringify({ config: spec.config, settings: spec.settings }) + ';\n');
// as letras e as disposições, sem as imagens da página: <destino>/ct_hud, para empacotar com kit/tools/pack_data.py
const out = process.argv[3]; fs.mkdirSync(out); const USED = ['m', 'mview', 'vector', 'sport', 'retro80s'];
['fonts', 'layouts'].forEach((d) => { fs.mkdirSync(path.join(out, d)); fs.readdirSync(path.join(from, 'apps', 'cluster_themes', 'hud', d)).filter((f) => d !== 'layouts' || USED.indexOf(f.slice(0, -5)) >= 0).forEach((f) => fs.copyFileSync(path.join(from, 'apps', 'cluster_themes', 'hud', d, f), path.join(out, d, f))); });
// as três riscas no alto de M e M view são as cores da BMW M: ficam de fora
['m', 'mview'].forEach((n) => { const f = path.join(out, 'layouts', n + '.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); j.widgets = j.widgets.filter((w) => w.type !== 'stripe' && !/stripe/i.test(w.id)); j.widgets.forEach((w) => { delete w.mark; }); fs.writeFileSync(f, JSON.stringify(j)); });
