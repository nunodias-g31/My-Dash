'use strict';
/* Traz para o My Dash os temas do BCS CLUSTER (github.com/bcs-asia/bcs-apps, id7/apps/bcs_cluster_theme, GPL-3.0-or-later) e faz as alterações nossas.
 *   node tools/import_bcs.js <pasta bcs_cluster_theme> [só estes, separados por vírgulas]
 * Não traz: os emblemas M (marca da BMW, fora da licença deles), os painéis BLACK UNIT 01 e ANYA (direitos das imagens por confirmar; os HUD deles são só desenho em código, e vêm), nem o que não desenha. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const from = process.argv[2], to = path.join(__dirname, '..');
const FILES = ['scene', 'themes', 'shaders', 'msport', 'mroad', 'id7_m', 'neon', 'pocket', 'parts', 'car', 'tyres', 'tyre_car', 'badges', 'acc', 'glide', 'shiftfx', 'stop', 'cluster_render_text', 'data', 'welcome', 'car_link', 'cruise', 'hybrid', 'bmw_speed', 'someip_schema',
    'art_msport', 'art_mroad', 'art_id7_m', 'art_neon', 'art_pocket', 'fonts_msport', 'fonts_mroad', 'fonts_id7m', 'fonts_neon', 'fonts_pocket', 'fonts_data', 'fonts_black', 'hud_designs', 'hud_scene'].filter((n) => !process.argv[3] || process.argv[3].split(',').indexOf(n) >= 0);
const NOTE = '// My Dash: alterado a partir do BCS CLUSTER 1.48.1 em 2027-01-01 por tools/import_bcs.js; o que mudou está em NOTICE. GPL-3.0-or-later\n';
const must = (s, a, b, n) => { if (s.indexOf(a) < 0) throw new Error(n + ': não encontrado: ' + a.slice(0, 70)); return s.split(a).join(b); };
/* as nossas palavras, por ficheiro; só onde são texto no ecrã */
const WORDS = {
    scene: [["'Power (' + d.powerUnit", "'Potência (' + d.powerUnit"], ["'Torque (Nm)'", "'Binário (Nm)'"], ["'Peak power'", "'Potência máx.'"], ["'Peak torque'", "'Binário máx.'"], ["['Oil', 'Coolant', 'Transmission', 'Outside']", "['Óleo', 'Água', 'Caixa', 'Exterior']"], ["'Nothing playing'", "'Sem música'"], ["'NO MAP'", "'SEM MAPA'"], ["'ACC OFF'", "'ACC DESLIGADO'"]],
    msport: [["'1/min x 1000'", "'rpm x 1000'"], ["['Total', 'Side', 'Ahead', 'Peak']", "['Total', 'Lateral', 'Frente', 'Máximo']"], ["g: 'G-force', trip: 'Trip computer', power: 'Power'", "g: 'Força G', trip: 'Viagem', power: 'Potência'"], ["tyres: 'Tyre pressure'", "tyres: 'Pneus'"], ["'Values since factory'", "'Valores desde fábrica'"], ["'ACC OFF'", "'ACC DESLIGADO'"]],
    mroad: [["'Trip'); s._say", "'Dist.'); s._say"], ["['Total', 'Side', 'Ahead', 'Peak']", "['Total', 'Lateral', 'Frente', 'Máximo']"], ["'Power (' + d.powerUnit", "'Potência (' + d.powerUnit"], ["'Torque (Nm)', 'Peak', 'Peak'", "'Binário (Nm)', 'Máximo', 'Máximo'"], ["['Oil', 'Coolant', 'Transmission', 'Outside']", "['Óleo', 'Água', 'Caixa', 'Exterior']"], ["'Values since factory' : 'Trip computer'", "'Valores desde fábrica' : 'Viagem'"], ["'ACC OFF'", "'ACC DESLIGADO'"]],
    pocket: [["'OIL '", "'OLEO '"], ["'H2O '", "'AGUA '"], ["'DOOR OPEN'", "'PORTA ABERTA'"], ["'BONNET OPEN'", "'CAPO ABERTO'"], ["'BOOT OPEN'", "'MALA ABERTA'"], ["'TYRE LOW'", "'PNEU BAIXO'"], ["'TRIP  ", "'VIAGEM  "]],
    car: [["'Door' :", "'Porta' :"], ["'Bonnet' : 'Boot') + ' Opened'", "'Capô' : 'Mala') + ' aberta'"]],
};
FILES.forEach((n) => {
    let s = fs.readFileSync(path.join(from, n + '.js'), 'utf8');
    s = s.replace(/require\('\.\/([a-z0-9_]+)'\)/g, (m, x) => (x === 'cluster_render_client' ? m : x === 'start' || x === 'mark_start' ? "require('./bcs_start')" : "require('./bcs_" + x + "')"));
    s = s.replace(/'\.\/(fonts_[a-z0-9]+|art_[a-z0-9_]+|mesh_[a-z0-9_]+|character_[a-z]+)'/g, "'./bcs_$1'");
    (WORDS[n] || []).forEach((w) => { s = must(s, w[0], w[1], n); });
    if (n === 'scene') {
        s = must(s, "new ClusterRender('bcs_cluster_theme', this.o.socket)", "new ClusterRender('my_dash_temas', this.o.socket || undefined)", n);
        s = must(s, "black_unit_01: () => require('./bcs_black_unit_01'), ", '', n); s = must(s, "anya: () => require('./bcs_anya'), ", '', n);
        s = s.replace(" black_unit_01: ['./bcs_mesh_black_unit_01'],", '').replace(/, anya: \['\.\/bcs_art_anya'[^\]]*\]/, '');
        s = must(s, 'this.start = this.skin.START || START;', 'this.start = START.OF[o.theme] || this.skin.START;', n);
    }
    // (o arranque é do My Dash e desenha-se noutra ligação: sem exclusividade)
    s = s.replace(/\{ exclusive: 1 \}/g, '{}').replace(/\{ exclusive: 1, preload: 1 \}/g, '{ preload: 1 }');
    // letras com acentos: as da Inter, do mesmo tamanho, que eles já trazem na folha "text"
    if (n === 'scene') s = must(s, 'get: () => made || (made = fontOf(require(FONT_FILE[k])[k]))', 'get: () => made || (made = fontOf(k === \'mstext\' || k === \'idtext\' ? accents(require(FONT_FILE[k])[k]) : require(FONT_FILE[k])[k]))', n) ;
    if (n === 'scene') s = must(s, 'const FONTS = {}, FONT_FILE', `function accents(d) {
    const T = require('./bcs_fonts_data').text, px = zlib.inflateSync(Buffer.from(T.px, 'base64')), have = {}, add = [], more = []; let at = 0; d.glyphs.forEach((g) => { have[g[0]] = 1; });
    T.glyphs.forEach((g) => { const n = g[1] * g[2]; if (!have[g[0]] && 'áàâãçéêíóôõúÁÀÂÃÇÉÊÍÓÔÕÚ'.indexOf(String.fromCharCode(g[0])) >= 0) { add.push(g); more.push(px.slice(at, at + n)); } at += n; });
    return Object.assign({}, d, { glyphs: d.glyphs.concat(add), px: zlib.deflateSync(Buffer.concat([zlib.inflateSync(Buffer.from(d.px, 'base64'))].concat(more))).toString('base64') });
}
const FONTS = {}, FONT_FILE`, n);
    if (n === 'themes') s = s.replace(" black_unit_01: { name: 'BLACK UNIT 01' },", '').replace(/\n    anya: \{[^}]*\},/, '\n   ').replace("'black_unit_01', ", '').replace("'anya', ", '');
    if (n === 'stop') {
        s = s.replace(/^FS\.black_unit_01 = .*\n/m, '').replace(/FS\.anya = [\s\S]*?\n\}`;\n/, '');
        // (as três riscas do fim eram as cores M: aqui são as nossas, gelo, cinza e vermelho-laranja)
        s = s.replace(/(SKY *= *)vec3\([^)]*\)/, '$1vec3(0.86, 0.93, 1.0)').replace(/(NAVY *= *)vec3\([^)]*\)/, '$1vec3(0.34, 0.38, 0.45)').replace(/(RED *= *)vec3\([^)]*\)/, '$1vec3(1.0, 0.27, 0.12)');
    }
    if (n === 'id7_m') {
        s = s.replace(/    emblem: \{ r: EMBLEM.*\n/, '').replace(/^const TEX = .*$/m, 'const TEX = {};').replace("require('./bcs_start').DARK", 'undefined');
        s = s.replace(/en: \{[\s\S]*?\},\n    zh:/, (m) => m.replace("since: 'Values since', factory: 'factory', trip: 'trip start', individual: 'personal reset', door: 'Door open', bonnet: 'Bonnet open', boot: 'Boot open', g: ['G-force', 'Total', 'Side', 'Ahead', 'Peak'], power: ['Power', 'Power', 'Torque', 'Peak power', 'Peak torque']",
            "since: 'Valores desde', factory: 'fábrica', trip: 'o arranque', individual: 'a reposição', door: 'Porta aberta', bonnet: 'Capô aberto', boot: 'Mala aberta', g: ['Força G', 'Total', 'Lateral', 'Frente', 'Máximo'], power: ['Potência', 'Potência', 'Binário', 'Pot. máx.', 'Bin. máx.']"));
    }
    if (n === 'id7_m') s = must(s, 'module.exports = { START,', "/* My Dash: onde a zona vermelha e a amarela começam, para as repor ao voltar às rotações (motores.js) */\nconst zoneOf = (s) => [s.o.redline, s.o.redline - ZONE].map((v) => r3(along(MARKS, v / s.max * 8)));\nmodule.exports = { zoneOf, START,", n);
    // a escala das rotações passa a kW em modo elétrico (motores.js): lugar para números de dois e três algarismos
    if (n === 'msport') s = must(s, "put('n' + i, 'msnum', 1322 + 281.5", "put('n' + i, 'msnum', 1337 + 281.5", n), s = must(s, "25.5, 1.32, 84, 'center', PINK, { n: 2, ", "25.5, 1.32, 112, 'center', PINK, { n: 4, ", n);
    if (n === 'mroad') s = must(s, "27.6, 'left', 46, RED", "27.6, 'left', 92, RED", n);
    if (n === 'neon') { s = must(s, "face('figR', R, low, n > 8 ? 25 : 28, 12)", "face('figR', R, low, n > 8 ? 25 : 28, 40)", n); }
    if (n === 'pocket') s = must(s, "s.group('figs', 'pkrev', r, ink, parts, { n: 12,", "s.group('figs', 'pkrev', r, ink, parts, { n: 40,", n);
    if (n === 'badges') s = must(s, "hv: h ? (a.how", "hv: h ? h.text !== undefined ? h.text : (a.how", n);      // (o texto da bateria: motores.js)
    if (n === 'badges') s = must(s, 'h: 34, hh: 34, ink: [0.024', 'h: 34, hh: 21, ink: [0.024', n), s = must(s, 'hv: [506, 262], one: true', 'hv: [484, 256], one: true', n);      // (Pocket Racer: cabe ao lado de uma velocidade de três algarismos)
    if (n === 'scene') s = must(s, '    _say(k, s) {\n        s = String(s);', "    _say(k, s) {\n        s = require('./lang').tr(s);", n);      // (a língua escolhida: lang.js)
    if (n === 'scene') s = must(s, 'names(at, list) {\n        const key', "names(at, list) {\n        list = list.map(require('./lang').tr);\n        const key", n);
    if (n === 'neon') s = must(s, 'if (u_mark > 0.5 && z.x > 0.0', 'if (false && z.x > 0.0', n);      // (o logótipo deles ao fundo: nas cores M)
    if (n === 'id7_m') { s = s.split("'Values since'").join("'Valores desde'").split("'Values'").join("'Valores'").split("'Door open'").join("'Porta aberta'"); }
    if (n === 'hud_scene') {
        s = must(s, '!/(?:^|,)hud:/.test', '!/(?:^|,)hud(?::|,|$)/.test', n);
        s = must(s, "new ClusterRender('bcs_cluster_hud', this.o.socket)", "new ClusterRender('my_dash_bcs_hud', this.o.socket || undefined)", n);
        // num híbrido: sem o motor a gasolina a escala é em kW (os números, a unidade e a zona vermelha), no mesmo desenho
        s = must(s, "        const below = (q)", "        if (d.fig && this.o.kw) { const m = this.o.kw, k = m > 100 ? 4 : m % 40 === 0 ? 4 : 5, l = []; for (let i = 0; i <= k; i++) { const p = d.fig[1](i / k); l.push([p[0], p[1], String(Math.round(m * i / k))]); } still('figuresKw', c.num, d.fig[0], ink, l); this.kwN = k; }\n        const below = (q)", n);
        s = must(s, "[below(d.oil).concat(names[0])].concat(d.still || [])", "[below(d.oil).concat(names[0])]", n);
        s = must(s, "        still('nameCool'", "        (d.still || []).forEach((q) => { still('unit', d.nameFont || 'label', d.small || 17, dim, [q]); still('unitKw', d.nameFont || 'label', d.small || 17, dim, [[q[0], q[1], 'kW']]); });\n        still('nameCool'", n);
        s = must(s, "const names = d.names || ['OIL', 'COOLANT'];", "const tr = require('./lang').tr, up = (q) => q.toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''), names = d.nameFont === 'pkfoot' ? ['OLEO', 'AGUA'].map((q, i) => up(tr(i ? 'Água' : 'Óleo'))) : d.nameFont === 'nctext' ? ['Óleo', 'Água'].map((q) => tr(q).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')) : ['Óleo', 'Água'].map(tr);", n);
        s = must(s, "    _vis(k) { this.cr.set(this.L[k].ref, { visible: this.on && !(this.tall && (k === 'cool' || k === 'nameCool')) ? 1 : 0 }); }", `    _vis(k) { this.cr.set(this.L[k].ref, { visible: this.on && !(this.tall && (k === 'cool' || k === 'nameCool')) && !(this.el ? /^(figures|figuresHot|unit)$/ : /Kw$/).test(k) ? 1 : 0 }); }
    /* My Dash: rotações (false) ou kW (true) */
    electric(on) {
        on = !!on && !!this.o.kw; if (!!this.el === on) return; this.el = on; if (!this.built || this.o.frame) return;
        this.cr.uniform(this.main, 'u_n', [on ? this.kwN || 4 : this.max / 1000]); this.cr.uniform(this.main, 'u_red', [on ? 2 : r3(this.o.redline / this.max)]); Object.keys(this.L).forEach((k) => this._vis(k)); this.said.rev = undefined;
    }`, n);
        s = must(s, "clamp(rpm / this.max, 0, 1)", "clamp(this.el ? Math.abs(rpm) / this.o.kw : rpm / this.max, 0, 1)", n);
        s = must(s, "hot = v !== null && v >= this.o.shift;", "hot = !this.el && v !== null && v >= this.o.shift;", n);
        s = must(s, "d.rpm === null ? '' : Math.round(d.rpm / 50) * 50)", "d.rpm === null ? '' : this.el ? (Math.round(d.rpm) < 0 ? '-' : '') + Math.abs(Math.round(d.rpm)) : Math.round(d.rpm / 50) * 50)", n);
        // (os textos e os números que não mudam já lá estavam quando a escala muda: volta ao certo depois de uma ligação nova)
        s = must(s, "        this._set('ready');\n        this._step();\n    }\n\n    /* a ruler", "        if (this.el) { this.el = false; this.electric(true); }\n        this._set('ready');\n        this._step();\n    }\n\n    /* a ruler", n);
    }
    if (/^art_(msport|mroad|id7_m)$/.test(n)) s = blank(n, s);
    const at = s.indexOf('\n', s.indexOf('Copyright') >= 0 && s.indexOf('Copyright') < 200 ? s.indexOf('Copyright') : 0) + 1;
    fs.writeFileSync(path.join(to, 'bcs_' + n + '.js'), /^\/\//.test(s) ? s.slice(0, at) + NOTE + s.slice(at) : NOTE + s);
});
if (!process.argv[3]) fs.copyFileSync(path.join(from, 'art_neon.pack'), path.join(to, 'art_neon.pack'));
/* o lugar do emblema na imagem pronta, com a cor do que está à volta */
function blank(n, s) {
    const A = require(path.join(from, n + '.js')), b = zlib.inflateSync(Buffer.from(A.px, 'base64')), r = { art_msport: [78, 482, 102, 50], art_mroad: [10, 486, 104, 50], art_id7_m: [870, 2, 104, 50] }[n];
    for (let y = r[1]; y < r[1] + r[3]; y++) { const row = y * A.w; for (let x = r[0]; x < r[0] + r[2]; x++) b[row + x] = b[row + r[0] - 1]; }
    return s.replace(A.px, zlib.deflateSync(b, { level: 9 }).toString('base64'));
}
