'use strict';
/**
 * O menu no ecrã central. Os separadores, a disposição e os controlos são os do Redline (cauliflowermossgrape/idrive7-apps, MIT: main.js, o "HUD looks" dele):
 *   Rotações, Passagens, Aprendido   as páginas dele (aqui a escala passa a kW quando o carro anda só a eletricidade)
 *   Painel, HUD, Assistentes         o estúdio dele: à esquerda a pré-visualização, à direita as skins, em baixo os subseparadores e os controlos
 *   Tempos, Força, Kickdown, Frio    as páginas de tempos da caixa (shiftpages.js)
 * As cores são nossas (menu_skins.js). As imagens vêm de previews.pack (tools/make_previews.py).
 *   start(ctx, app)   app: { drive(), status(), moving(), preview(), slots(), setSlot(), sensors() }
 */
const path = require('path'), zlib = require('zlib');
const G = require('./kit/gauges'), { withAlpha } = require('./kit/canvas'), { makePicture } = require('./kit/record');
const HudBcs = require('./hud_bcs'), Hud = require('./hud'), Draw = require('./hud-draw'), Tyres = require('./hud-tyres'), Sig = require('./hud-signals'), Redline = require('./redline'), Colours = require('./hud_colours'), As = require('./assist_draw'), Skins = require('./menu_skins'), SPEC = require('./page_data');
const Fit = require('./fit'), Shift = require('./shiftpages'), MODEL = require('./model');
const Lang = require('./lang');
let THUMBS = {}, pack = null;
try { THUMBS = require('./thumbs'); } catch (e) { /* sem imagens: só nomes */ }
try { pack = require('./kit/pack').open(path.join(__dirname, 'previews')); } catch (e) { /* idem */ }

const W = 1600, H = 520, MPH = 1.609344, B = { font: 'bold', spacing: 0.3 }, GREEN = '#2fd27a', YELLOW = '#ffc21a', BLUE = '#2a7dff', LED = '#2ee66b';
const VCOL = { 'SPOT ON': GREEN, EARLY: BLUE, LATE: YELLOW, 'COLD REV': '#7fd1ff', LIMITER: '#ff2a2a', CRUISE: '#7d8694', AUTO: '#7d8694' }, VERDICT = { 'SPOT ON': 'No ponto', EARLY: 'Cedo', LATE: 'Tarde', 'COLD REV': 'Motor frio', LIMITER: 'Limitador', CRUISE: 'Passeio', AUTO: 'Automática' };
const MODES = [['Ev', 'Electric'], ['Hy', 'Hybrid'], ['Sp', 'Sport'], ['Bc', 'Battery Control']];
const TABS = ['Rotações', 'Passagens', 'Aprendido', 'Painel', 'HUD', 'Assistentes'].concat(Shift.PAGES);
const COL = { LX: 40, RX: 840, R1: 414, R2: 462, END: 1576 };
const hex = (c) => '#' + c.map((n) => ('0' + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2)).join(''), rgb = (s) => { const n = parseInt(s.slice(1, 7), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

/* ---------- imagens ---------- */
const pics = new Map();
function keep(k, make) { if (pics.has(k)) { const v = pics.get(k); pics.delete(k); pics.set(k, v); return v; } const v = make(); pics.set(k, v); if (pics.size > 220) pics.delete(pics.keys().next().value); return v; }
const thumb = (id, q) => keep(id + (q ? JSON.stringify(q) : ''), () => { const t = THUMBS[id]; return t && makePicture ? makePicture(t[0], t[1], () => { const d = zlib.inflateSync(Buffer.from(t[2], 'base64')); if (q) for (let i = 0; i < d.length; i += 4) { const o = tinted(d[i], d[i + 1], d[i + 2], q); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; } return d; }) : null; });
/**
 * As imagens dos nossos nove mostradores estão em azul: aqui o azul passa à cor do mostrador, o vermelho à da zona vermelha e o branco à dos valores.
 * tint: { c: [escura, viva, clara], red, text }, cada cor [r,g,b]
 */
function tinted(r, g, b, q) {
    const V = Math.max(r, g, b), m = Math.min(r, g, b), s = V ? (V - m) / V : 0; if (V < 6) return [r, g, b];
    if (b >= V - 2 && s > 0.16) { const w = r / b, k = Math.max(0, Math.min(1, (w - 0.22) / 0.46)), d = Math.max(0, Math.min(1, (0.22 - w) / 0.1)), e = Math.max(0.01, Math.max.apply(null, q.c[0])); return [0, 1, 2].map((i) => { const a = q.c[1][i] + (q.c[2][i] - q.c[1][i]) * k; return Math.min(255, V * (a + (q.c[0][i] / e - a) * d * 0.5)); }); }
    if (r >= V - 2 && s > 0.35) return q.red.map((c) => Math.min(255, V * c)); return q.text.map((c) => V * c);
}
/** Uma imagem grande de previews.pack: paleta e índices. */
const big = (id, q) => keep('big' + id + (q ? JSON.stringify(q) : ''), () => {
    const o = pack && pack.has(id + '.json') ? pack.json(id + '.json') : null; if (!o || !o.w) return null;
    return makePicture(o.w, o.h, () => { const e = pack.json(id + '.json'), pal = Buffer.from(Buffer.from(e.pal, 'base64')), px = Buffer.from(e.px, 'base64'), d = Buffer.alloc(px.length * 4); if (q) for (let i = 0; i < pal.length; i += 3) { const o = tinted(pal[i], pal[i + 1], pal[i + 2], q); pal[i] = o[0]; pal[i + 1] = o[1]; pal[i + 2] = o[2]; } for (let i = 0; i < px.length; i++) { const k = px[i] * 3; d[i * 4] = pal[k]; d[i * 4 + 1] = pal[k + 1]; d[i * 4 + 2] = pal[k + 2]; d[i * 4 + 3] = 255; } return d; });
});
/** O ícone de uma skin com as cores pedidas: no ficheiro estão a opacidade e as partes de cor e de detalhe (o resto é o fundo do ícone). */
function icon(style, name, c, d, bg) {
    const k = ['ic', style, name, c, d].join('|');
    return keep(k, () => {
        const file = 'i_' + style + '.json', o = pack && pack.has(file) ? pack.get(file, name) : null; if (!o) return null; const N = pack.get(file, 'size') || 64;
        return makePicture(N, N, () => {
            const src = zlib.inflateRawSync(Buffer.from(pack.get(file, name), 'base64')), n = N * N, out = Buffer.alloc(n * 4);
            for (let i = 0; i < n; i++) { const a = src[i], r = src[n + i] / 255, g = src[2 * n + i] / 255, b = Math.max(0, 1 - r - g); for (let j = 0; j < 3; j++) out[i * 4 + j] = Math.round(a * Math.min(1, c[j] * r + d[j] * g + bg[j] * b)); out[i * 4 + 3] = a; }
            return out;
        });
    });
}
const styleOf = (hud, skin) => (hud && As.STYLE[skin + '_h'] ? skin + '_h' : skin), nameOf = (i) => (i.id === 'drive' ? 'drive_' + i.kind : i.id);
/** Um ícone dos assistentes como sai no ecrã (i: de As.itemsOf). */
function drawIcon(cv, i, hud, skin, x, y, s) {
    const lcd = i.lcd, c = i.c, p = cv.picture ? icon(styleOf(hud, skin), nameOf(i), c, lcd ? c : [0.96, 0.97, 1], lcd ? [0.757, 0.926, 0.215] : [0.02, 0.022, 0.028]) : null;
    if (p) cv.picture(p, x - s / 2, y - s / 2, s, s, 0); else cv.roundRect(x - s / 2, y - s / 2, s, s, 4, hex(c));
    if (i.id === 'limit' && i.num) cv.text(i.num, x, y + s * 0.155, s * (i.num.length > 2 ? 0.36 : 0.44), lcd ? hex(c) : '#ffffff', { align: 'center', font: 'bold' });
}

/* ---------- os controlos de cada subseparador: duas filas por grupo ----------
 * ['c', definição, etiqueta, nomes curtos?]  escolha      ['n', definição, etiqueta]  menos / valor / mais
 * ['s', etiqueta, [[definição, nome], ...]]  interruptores  ['b', definição, nome]     botão
 * uma fila: a lista; 0..1 depois de um controlo: a largura que leva. */
const HUD_TABS = {
    look: ['Aspeto', 'Cores dos valores e do mostrador, letra da mudança e como se leem as rotações', [
        ['Letra', [['c', 'hudPalette', 'Cor dos valores', { skin: 'Da skin' }], ['c', 'hudGearFont', 'Letra da mudança', { auto: 'Do esquema' }]], [['c', 'hudLabels', 'Etiquetas'], ['c', 'hudRpmFormat', 'Rotações']]],
        ['Cor e brilho', [['c', 'hColor', 'Mostrador', { skin: 'Da skin', auto: 'Do modo' }]], [['n', 'hBright', 'Brilho'], ['c', 'hudGlide', 'Fluidez'], ['c', 'hudUnlit', 'Apagadas']]]]],
    colours: ['Cores', 'De origem, as da skin do painel; aqui muda-se parte a parte'],
    gauge: ['Mostrador', 'As luzes de passagem e as partes do mostrador', [
        ['', [['c', 'hudLightStyle', 'Luzes', { gt3: 'De fora p/ dentro', bar: 'Da esquerda', off: 'Sem luzes' }], ['c', 'lights', 'Cores', { m: 'Semáforo' }]], [['s', 'Mostrar', [['hudShowBar', 'Barra'], ['hudShowGear', 'Mudança'], ['hudShowMode', 'Modo da caixa'], ['hudIndicators', 'Piscas']]]]]]],
    readouts: ['Valores', 'Mostram-se até quatro, por esta ordem; um frio ou quente guarda o lugar', [
        ['Elétrico', [['s', 'Híbrido', [['hudShowHvSoc', 'Bateria'], ['hudShowHvRange', 'Autonomia'], ['hudShowPct', 'Potência'], ['hudShowHvBar', 'Barra de kW'], ['hudShowHvPower', 'Potência medida'], ['hudShowHvTemp', 'Temp.'], ['hudShowHvVolt', 'Tensão']]]], [['s', '12 V', [['hudShowBattSoc', 'Carga'], ['hudShowBattVolt', 'Tensão']]], ['c', 'hudLayoutPick', 'Motor parado', { auto: 'Automático' }]]],
        ['Motor', [['s', 'Motor', [['hudShowSpeed', 'Velocidade'], ['hudShowRpm', 'Rotações'], ['hudBoost', 'Turbo'], ['hudShowTorque', 'Binário'], ['hudShowPower', 'Potência'], ['hudShowG', 'Força g'], ['hudShowKnock', 'Ignição'], ['hudShowFuel', 'Consumo']]]], [['s', 'Outros', [['hudShowOil', 'Óleo'], ['hudShowWater', 'Água'], ['hudShowGearbox', 'Caixa'], ['hudShowIat', 'Admissão'], ['hudShowOutside', 'Exterior'], ['hudShowTyres', 'Pneus'], ['hudShowLimit', 'Limite a frio']]]]],
        ['Temperaturas', [['c', 'hudTempsMode', 'Quando']], []]]],
    alerts: ['Alertas', 'Depois de cada passagem, no limitador, na detonação e no arranque; e as setas de redução', [
        ['', [['c', 'hudChip', 'Nota da passagem'], ['s', '', [['hudLaunch', '0-100'], ['hudPeak', 'Pico'], ['hudShake', 'Tremer'], ['hudKnockWarn', 'Detonação']]]], [['c', 'downCue', 'Setas de redução'], ['c', 'downTarget', 'Mostram']]]]],
    tyres: ['Pneus', 'No lugar das direções, quando não há manobra', [
        ['', [['c', 'hudTyreWidget', 'Mostrar', { low: 'Se baixo', warm: 'A aquecer' }], ['c', 'hudTyreUnit', 'Unidade']], [['s', 'Partes', [['hudTyreCar', 'O carro'], ['hudTyreTarget', 'Pressão certa'], ['hudTyreTemp', 'Temperaturas']]]]]]],
    indicators: ['Piscas', 'Os piscas, o Auto Hold, as horas e o ângulo morto, por baixo do mostrador', [
        ['Setas', [['s', '', [['hudIndicators', 'Mostrar no HUD']]], ['c', 'hudIndColour', 'Cor'], ['c', 'hudIndIdle', 'A outra seta']], [['c', 'hudIndMiddle', 'Ao meio', { hold: 'Hold', clock: 'Horas', clocktemp: 'Horas e °', clockunder: 'Horas / °', clockrange: 'Horas / km', range: 'Autonomia', frost: 'Gelo' }], ['c', 'hudIndGap', 'Espaço']]],
        ['Horas', [['c', 'hudIndClockColour', 'Cor das horas'], ['c', 'hudIndClockSize', 'Tamanho das horas']], [['n', 'hudIndShift', 'Adiantar o piscar']]],
        ['Ângulo morto', [['s', '', [['hudIndBlind', 'Aviso']]], ['c', 'hudIndBlindLook', 'Forma'], ['n', 'hudIndBlindSize', 'Tamanho']], [['n', 'hudIndBlindGap', 'Distância'], ['n', 'hudIndBlindY', 'Altura']]]]],
    bc: ['Botão BC', 'Manter o botão BC do volante carregado 5 segundos passa ao HUD seguinte'],
    place: ['Lugar', 'O tamanho e o lugar de cada parte no vidro; a que se está a mudar tem moldura', [
        ['Mostrador', [['n', 'hudSize', 'Tamanho'], ['b', 'hudTest', 'Imagem de teste']], [['n', 'hudX', 'Esquerda / direita'], ['n', 'hudY', 'Cima / baixo']]],
        ['Valores', [['s', '', [['hudRoApart', 'Em sítio próprio']]], ['n', 'hudRoSize', 'Tamanho']], [['n', 'hudRoX', 'Esquerda / direita'], ['n', 'hudRoY', 'Cima / baixo']]],
        ['Piscas', [['n', 'hudIndSize', 'Tamanho']], [['n', 'hudIndX', 'Esquerda / direita'], ['n', 'hudIndY', 'Cima / baixo']]],
        ['Direções', [['c', 'hudNav', 'Mostrar', { route: 'Toda a rota', near: 'Só perto' }], ['n', 'hudNavSize', 'Tamanho']], [['n', 'hudNavX', 'Esquerda / direita'], ['n', 'hudNavY', 'Cima / baixo']]],
        ['HUD da BCS', [['n', 'hbSize', 'Tamanho'], ['n', 'hbTop', 'Onde começa o vidro']], [['n', 'hbUp', 'Mais acima']]]]],
};
const PANEL_TABS = {
    look: ['Aspeto', 'O brilho, as cores de noite, o emblema e as edições festivas', [
        ['', [['n', 'pBright', 'Brilho'], ['c', 'night', 'Cores de noite', { auto: 'Ao anoitecer' }], ['c', 'motion', 'Movimento']], [['c', 'badge', 'Emblema']]],
        ['Festas', [['c', 'holiday', 'Edição']], []]]],
    values: ['Valores', 'Escolha o lugar e depois, à direita, o que lá aparece'],
    hybrid: ['Híbrido', 'A bateria, a autonomia elétrica e a faixa de potência e regeneração junto do conta-rotações', [
        ['', [['c', 'hvShow', 'Bateria', { both: 'Carga e autonomia', soc: 'Só carga', range: 'Só autonomia' }], ['s', '', [['evTrack', 'Faixa de potência'], ['evNumber', 'Valor em kW'], ['hvPowerShow', 'Nos temas CT']]]], [['c', 'evScale', 'Escala em kW', { engine: 'Motor parado', mode: 'Modo Electric', off: 'Nunca' }], ['n', 'evMax', 'Máxima'], ['n', 'evRegen', 'Regeneração']]]]],
    map: ['Mapa e avisos', 'O mapa do telemóvel, o limite de velocidade e os avisos de temperatura e pressão', [
        ['', [['s', 'Mostrar', [['mapOn', 'Mapa do telemóvel'], ['sign', 'Limite de velocidade'], ['smartTemps', 'Cor nas temperaturas'], ['keepStrip', 'Faixa de baixo livre'], ['calib', 'Grelha']]]], [['n', 'warnOil', 'Óleo'], ['n', 'warnCoolant', 'Água'], ['n', 'warnBoost', 'Turbo']]]]],
    themes: ['Temas BCS', 'Só nos temas M Sport, M Road, ID7 M, Neon Coast e Pocket Racer', [
        ['', [['n', 'tTop', 'Velocidade máxima na escala'], ['s', '', [['tMotion', 'Cenário em movimento']]]], [['c', 'tSky', 'Céu do Neon Coast']]]]],
    film: ['Arranque', 'O filme de cada skin quando o carro liga, ou com o carro parado', [
        ['', [['s', '', [['intro', 'Com filme'], ['autoStart', 'Ligar com o carro']]], ['c', 'introLen', 'Duração', { full: 'Completo, 8 s', short: 'Curto, 4 s', open: 'Só a abertura' }]], [['b', 'introPlay', 'Ver o arranque agora']]]]],
};
PANEL_TABS.screen = ['Tamanho e lugar', 'O desenho inteiro e o mapa, só nesta skin; os lugares da BMW não se mexem'];
PANEL_TABS.bc = ['Botão BC', 'Cinco toques seguidos no botão BC do volante passam ao painel seguinte'];
const AS_TABS = { icon: ['Ícone', 'O tamanho e a cor de cada um, só nesta skin'], place: ['Lugar', 'A vermelho, os lugares dos avisos da BMW, da câmara e das luzes: nenhum ícone entra aí'], bmw: ['Prioridade da BMW', 'Os avisos de segurança da BMW passam sempre à frente; isso não se desliga'] };
const SIZES = [50, 60, 70, 80, 90, 100, 115, 130, 150, 175, 200], ACOL = [['', 'Origem']].concat(['verde', 'branco', 'azul', 'ciano', 'ambar', 'laranja', 'violeta', 'rosa'].map((c) => [c, { ambar: 'Âmbar' }[c] || c[0].toUpperCase() + c.slice(1)]));
const HC = [['hcText', 'Números'], ['hcBar', 'Rotações'], ['hcMid', 'Aviso'], ['hcRed', 'Zona vermelha'], ['hcLine', 'Escala'], ['hcArrow', 'Reduções'], ['hcPeak', 'Pico'], ['hcCold', 'Frio']];
const FIXED = ['limit', 'pass', 'crash', 'hands', 'check', 'blindL', 'blindR'];

function start(ctx, app) {
    const { ui, settings, log } = ctx; Lang.follow(settings); const get = (k) => settings.get(k);
    const st = { page: 0, mode: null, ptab: 'look', htab: 'look', atab: 'icon', grp: {}, off: {}, slot: 1, ct: null, part: 'hcText', hud: false, as: 'drive', step: 10, note: '', t0: Date.now(), cue: {}, drawnAt: 0 };
    const face = Redline.facade(settings, { style: () => hudSkin(), panel: () => panelNow(), mode: () => (st.mode || 'Hy').toLowerCase() });
    const set = (k, v) => { settings.set(k, v); return render(); }, mph = () => get('speedUnit') === 'mph', on = (k) => get(k) === true;
    /** As cores que o nosso mostrador teria agora no vidro. */
    function tintNow() {
        const part = (k) => (Draw.COLOURS[get(k)] ? rgb(Draw.COLOURS[get(k)]) : null), mode = (st.mode || 'Hy').toLowerCase(), three = (b) => [b.map((n) => n * 0.45), b, b.map((n) => n * 0.4 + 0.6)], own = part('hcBar'), P = MODEL.PALETTES, hc = get('hColor'), base = get('hudPalette');
        const c = own ? three(own) : (hc === 'skin' && Colours.gauge(panelNow())) || (P[hc] || P[mode === 'bc' ? 'hy' : mode] || P.hy).c, text = part('hcText') || (base === 'skin' ? rgb(Colours.of(panelNow(), mode).text) : rgb((Draw.PALETTES[base] || Draw.PALETTES.colour).text));
        return { c, red: part('hcRed') || [1, 0.24, 0.27], text };
    }
    const names = (hud) => (hud ? SPEC.hud : SPEC.panel), nameFor = (hud, id) => (names(hud).find((o) => o[0] === id) || ['', id])[1];
    const panelNow = () => { const p = get('panel' + (st.mode || 'Hy')); return get('panelOn') && p !== 'off' ? p : null; };
    /** O HUD do modo que se está a ver, com "como o painel" já resolvido. */
    function hudSkin() { let s = get('hud' + (st.mode || 'Hy')); if (s === 'same') { const p = get('panel' + (st.mode || 'Hy')); s = (require('./motores').LIST[p] || require('./panels').PANELS[p] || {}).hud || 'minimal'; } return s === 'off' ? 'none' : s; }

    /* ---------- peças do estúdio (do Redline) ---------- */
    function segmented(cv, t, x, y, options, cur, pick, key) {
        const h = 36, fs = 16, S = t.sel || t.accent, ws = options.map((o) => Math.round(cv.textWidth(o[1], fs, B)) + 40), total = ws.reduce((a, b) => a + b, 0);
        cv.roundRect(x, y, total, h, 10, withAlpha('#000000', 0.45)); cv.strokeRoundRect(x, y, total, h, 10, 1, withAlpha('#ffffff', 0.1));
        options.forEach((o, i) => { const sel = o[0] === cur; if (sel) cv.roundRect(x + 3, y + 3, ws[i] - 6, h - 6, 8, S); cv.text(o[1], x + ws[i] / 2, y + h / 2 + 5, fs, sel ? G.onColour(S) : t.dim, Object.assign({ align: 'center' }, B)); cv.target(x, y, ws[i], h, () => { pick(o[0]); return render(); }, key + o[0]); x += ws[i]; });
        return total;
    }
    function oneSwitch(cv, t, x, y, name, isOn, flip, key, fs) {
        const S = t.sel || t.accent, h = 40, w = cv.textWidth(name, fs, { font: 'bold' }) + 56;
        if (isOn) cv.roundRect(x - 3, y - 3, w + 6, h + 6, 13, withAlpha(S, 0.14));
        cv.roundRect(x, y, w, h, 10, withAlpha('#ffffff', 0.09)); if (isOn) cv.roundRect(x, y, w, h, 10, withAlpha(S, 0.22)); cv.strokeRoundRect(x, y, w, h, 10, 1.5, isOn ? withAlpha(S, 0.75) : withAlpha('#ffffff', 0.2));
        if (isOn) { cv.circle(x + 20, y + h / 2, 11, withAlpha(LED, 0.25)); cv.circle(x + 20, y + h / 2, 7, LED); } else cv.arc(x + 20, y + h / 2, 5.5, 7.5, 0, 360, withAlpha('#ffffff', 0.45));
        cv.text(name, x + 37, y + 26, fs, isOn ? t.text : t.dim, { font: 'bold' }); cv.target(x, y, w, h, () => { flip(); return render(); }, key); return w;
    }
    function tabs(cv, t, list, cur, pick, hint, warn) {
        cv.fillRect(24, 398, 1552, 1, withAlpha(t.tick, 0.6)); let x = 40;
        Object.keys(list).forEach((k) => { const sel = k === cur, name = list[k][0], w = cv.textWidth(name, 20, B); cv.text(name, x, 388, 20, sel ? t.text : t.dim, B); if (sel) cv.roundRect(x + w / 2 - 16, 394, 32, 3, 1.5, t.sel || t.accent); cv.target(x - 16, 362, w + 32, 40, () => { pick(k); return render(); }, 'tab_' + k); x += w + 44; });
        if (hint) { let fs = 16; while (fs > 12 && cv.textWidth(hint, fs) > 1576 - x) fs -= 0.5; cv.text(hint, 1576, 388, fs, warn ? t.warn : t.dim, { align: 'right' }); }
    }
    const step = (k, n) => { const it = settings.item(k), l = (it && it.steps) || [], i = Math.max(0, l.indexOf(get(k))); return set(k, l[Math.max(0, Math.min(l.length - 1, i + n))]); };
    const unit = (k) => { const it = settings.item(k) || {}, v = get(k); return it.labels && it.labels[String(v)] ? it.labels[String(v)] : v + (it.unit ? ' ' + it.unit : ''); };
    const LAB = 18, lw = (cv, s, fs) => (s ? cv.textWidth(s, fs || LAB, B) + 18 : 0);
    /** Uma fila de controlos, de 40 a end: cada um com a largura de que precisa, e o que sobra repartido pelas escolhas. */
    function row(cv, t, y, list, end) {
        if (!list || !list.length) return; const gap = 34, need = (f, fs) => {
            if (f[0] === 'c') { const it = settings.item(f[1]) || {}; return lw(cv, f[2], fs) + (it.options || []).reduce((a, o) => a + cv.textWidth((f[3] && f[3][o[0]]) || o[1], fs, B) + 30, 8); }
            if (f[0] === 'n') return lw(cv, f[2], fs) + 56 + 104 + 56; if (f[0] === 'b') return Math.max(200, cv.textWidth(f[2], fs, B) + 48);
            return lw(cv, f[1], fs) + f[2].reduce((a, o) => a + cv.textWidth(o[1], fs, { font: 'bold' }) + 66, -10);
        };
        let fs = LAB, sum; do { sum = list.reduce((a, f) => a + need(f, fs), gap * (list.length - 1)); if (sum <= end - 40) break; fs -= 0.5; } while (fs > 13);
        const wide = list.filter((f) => f[0] === 'c').length, more = wide ? Math.min(170, Math.max(0, (end - 40 - sum) / wide)) : 0; let x = 40;
        list.forEach((f) => {
            const w = need(f, fs) + (f[0] === 'c' ? more : 0), lab = f[0] === 's' ? f[1] : f[2], l = lw(cv, lab, fs);
            if (f[0] !== 'b' && lab) cv.text(lab, x, y + 27, fs, t.dim, B);
            if (f[0] === 'c') { const it = settings.item(f[1]) || {}, cur = get(f[1]); G.segment(cv, t, x + l, y, w - l, 40, (it.options || []).map((o) => ({ label: (f[3] && f[3][o[0]]) || o[1], run: () => set(f[1], o[0]), on: o[0] === cur, key: f[1] + '_' + o[0] }))); }
            if (f[0] === 'n') stepper(cv, t, x + l, y, unit(f[1]), (n) => step(f[1], n), f[1]);
            if (f[0] === 'b') G.button(cv, t, x, y, w, 40, f[2], () => (app.moving() ? null : set(f[1], !get(f[1]))), { key: f[1], primary: on(f[1]) });
            if (f[0] === 's') { let q = x + l; f[2].forEach((o) => { q += oneSwitch(cv, t, q, y, o[1], get(o[0]) === true, () => settings.set(o[0], !get(o[0])), 'sw_' + o[0], fs) + 10; }); }
            x += w + gap;
        });
    }
    function stepper(cv, t, x, y, text, go, key) { G.button(cv, t, x, y, 52, 40, '-', () => go(-1), { key: key + '-' }); cv.text(text, x + 108, y + 27, 18, t.text, { align: 'center', font: 'bold' }); G.button(cv, t, x + 164, y, 52, 40, '+', () => go(1), { key: key + '+' }); }
    /** As duas filas do grupo escolhido; havendo mais do que um, o comutador fica à direita, por cima delas (como o Motor / Elétrico do Redline). */
    function groups(cv, t, list, cur) {
        const g = list[cur][2], at = (list === HUD_TABS ? 'h' : 'p') + cur; if (!g) return; let i = Math.min(g.length - 1, st.grp[at] || 0), end = 1576;
        if (g.length > 1) { const o = g.map((q, n) => [n, q[0] || 'Geral']), w = o.reduce((a, q) => a + cv.textWidth(q[1], 16, B) + 40, 0), y = cv.chrome ? 6 : 325; segmented(cv, t, 1576 - w, cv.chrome ? 330 : y, o, i, (n) => { st.grp[at] = n; }, 'grp_'); }
        row(cv, t, COL.R1, g[i][1], end); row(cv, t, COL.R2, g[i][2], end);
    }
    /** As skins, pequenas, para tocar: três filas, a correr para os lados. */
    function tiles(cv, t, list, cur, pick, key, draw, cols) {
        const TC = cols || 3, n = Math.ceil(list.length / 3), max = Math.max(0, n - TC), sel = Math.floor(list.findIndex((o) => o[0] === cur) / 3), k = key + list.length, o = st.off[k] = st.off[k] || { at: 0, was: null };
        if (o.was !== cur) { o.was = cur; if (sel >= 0) o.at = sel < o.at ? sel : sel >= o.at + TC ? sel - TC + 1 : o.at; } o.at = Math.max(0, Math.min(max, o.at));
        const x0 = max ? 880 : 864, area = max ? 676 : 712, w = (area + 14) / TC - 14, tp = w + 14, S = t.sel || t.accent;
        list.forEach((l, i) => {
            const c = Math.floor(i / 3) - o.at; if (c < 0 || c >= TC) return; const x = x0 + c * tp, y = 48 + (i % 3) * 94, on_ = l[0] === cur;
            cv.roundRect(x, y, w, 88, 10, withAlpha('#ffffff', 0.05)); if (on_) cv.card(x, y, w, 88, 10, [[0, withAlpha(S, 0.02)], [1, withAlpha(S, 0.22)]]);
            draw(l, x, y, w, 88, on_); if (on_) cv.strokeRoundRect(x, y, w, 88, 10, 3, S); cv.target(x, y, w, 88, () => { pick(l[0]); return render(); }, key + l[0], 10);
        });
        if (!max) return;
        const arrow = (x, dir, can, id) => { cv.roundRect(x, 48, 28, 276, 8, withAlpha('#ffffff', can ? 0.08 : 0.03)); const cx = x + 14; cv.polyline([[cx - 5 * dir, 168], [cx + 5 * dir, 186], [cx - 5 * dir, 204]], 3, can ? t.text : withAlpha(t.dim, 0.5)); cv.target(x, 48, 28, 276, () => { if (can) o.at += dir; return render(); }, id); };
        arrow(846, -1, o.at > 0, key + '<'); arrow(x0 + TC * tp - 8, 1, o.at < max, key + '>');
    }
    const skinTile = (cv, t, pre) => (l, x, y, w, h, sel) => {
        const p = cv.picture ? thumb(pre + l[0], pre === 'h_' && Draw.OURS[l[0]] ? tintNow() : null) : null, c = sel ? t.accent : t.dim;
        if (p) { const ih = 62, iw = Math.min(w - 12, ih * p.w / p.h); cv.picture(p, x + (w - iw) / 2, y + 4, iw, iw * p.h / p.w, 5); } else cv.text({ off: 'BMW', none: 'Sem mostrador', same: 'A condizer' }[l[0]] || l[1], x + w / 2, y + 43, 20, c, { align: 'center', font: 'bold' });
        cv.text({ off: pre === 'p_' ? 'Painel da BMW' : 'HUD da BMW', none: 'Só valores e direções', same: 'Como o painel' }[l[0]] || l[1].replace(/^R\. /, 'Redline '), x + w / 2, y + 80, 15, c, { align: 'center', font: 'bold' });
    };
    const textTile = (cv, t) => (l, x, y, w, h, sel) => { let fs = 20; while (fs > 13 && cv.textWidth(l[1], fs, { font: 'bold' }) > w - 16) fs -= 0.5; cv.text(l[1], x + w / 2, y + 51, fs, sel ? t.accent : t.text, { align: 'center', font: 'bold' }); };
    /** A faixa por cima da pré-visualização: o modo que se edita e os botões. */
    function strip(cv, t, extra) {
        const y = cv.chrome ? 6 : 325; let x = 40 + segmented(cv, t, 40, y, MODES, st.mode, (v) => { st.mode = v; st.note = ''; }, 'mode_') + 20;
        const r = []; let end = 1576; extra.forEach((b) => { const w = Math.max(150, cv.textWidth(b[0], 15, B) + 44); end -= w; r.push([b, end, w]); end -= 10; });
        r.forEach((q) => { if (q[1] > x) G.button(cv, t, q[1], y, q[2], 34, q[0][0], q[0][1], { key: q[0][2], primary: q[0][3] }); });
    }
    const box = (cv) => cv.roundRect(24, 48, 816, 276, 12, '#000000');
    const say = (cv, t, s, warn) => { if (cv.chrome) { let fs = 15; while (fs > 11 && cv.textWidth(s, fs, { font: 'bold' }) > 790) fs -= 0.5; cv.text(s, 40, 348, fs, warn ? t.warn : t.dim, { font: 'bold' }); } };
    const demoButton = () => ['Demonstração', () => { if (!get('demoDrive')) { if (app.moving()) return null; settings.set('demoMode', { Ev: 'ev', Hy: 'hy', Sp: 'sp', Bc: 'bc' }[st.mode]); } return set('demoDrive', !get('demoDrive')); }, 'demo', !!get('demoDrive')];

    /* ---------- o tamanho e o lugar ---------- */
    const baseMap = (id) => { const P = require('./panels').PANELS[id]; return P && !require('./motores').LIST[id] ? P.map : Fit.MAPS[id]; };
    /** A pré-visualização ajustada: desenha-se antes do resto, que tapa o que sai da caixa. */
    function fitted(cv, t, id) {
        const k = 736 / 1920, all = get('fitP') || {}, q = Fit.read(all, id, baseMap(id)), r = Fit.rect([0, 0, 1920, 720], q.f), p = cv.picture ? big('p_' + id) : null, at = (b) => [64 + b[0] * k, 48 + b[1] * k, b[2] * k, b[3] * k];
        cv.fillRect(24, 48, 816, 276, '#000000'); { const b = at(r); if (p) cv.picture(p, b[0], b[1], b[2], b[3], 0); }
        const map = (q.map && q.map.r) || (baseMap(id) || null), b = map && at(Fit.rect(map, q.f)), map_ = st.grp.pscreen === 1;
        if (b && (map_ || q.map)) {
            if (q.map) { const s = Math.min(q.map.soft * k, b[2] / 2, b[3] / 2), n = 8; for (let i = 0; i < n; i++) { const d = s * i / n; cv.roundRect(b[0] + d, b[1] + d, b[2] - 2 * d, b[3] - 2 * d, Math.max(3, s - d), withAlpha('#2b3a4e', s > 1 ? 0.24 : i ? 0 : 0.9)); } }
            cv.strokeRoundRect(b[0], b[1], b[2], b[3], 5, map_ ? 2.5 : 1, map_ ? t.accent : withAlpha('#ffffff', 0.4)); cv.text('Mapa', b[0] + b[2] / 2, b[1] + b[3] / 2 + 6, 17, '#ffffff', { align: 'center', font: 'bold' });
        }
        cv.strokeRoundRect(64, 48, 736, 276, 2, 1, withAlpha('#ffffff', 0.28)); { const g = at(Fit.HOLES[id[0] === 'b' && id[1] === '_' ? 'gearB' : 'gear']); cv.strokeRoundRect(g[0], g[1], g[2], g[3], 3, 1.5, '#ff5040'); }
        [[0, 0, W, 48], [0, 48, 24, 276], [840, 48, 760, 276], [0, 324, W, 396]].forEach((m) => cv.fillRect(m[0], m[1], m[2], m[3], t.bg)); cv.fillRect(24, 48, 40, 276, '#000000'); cv.fillRect(800, 48, 40, 276, '#000000');
    }
    function screen(cv, t, id) {
        const all = get('fitP') || {}, mine = all[id] || {}, R1 = COL.R1, R2 = COL.R2, L = Fit.LIMIT, map = st.grp.pscreen === 1, lim = (v, l) => Math.max(l[0], Math.min(l[1], v));
        const keep = (o) => { const n = o === null ? null : Object.assign({}, mine, o), a = Object.assign({}, all), D = { zx: 100, zy: 100, x: 0, y: 0, mw: 100, mh: 100, mx: 0, my: 0, ms: 40 }; if (n) Object.keys(n).forEach((k) => { if (n[k] === undefined || n[k] === D[k] || n[k] === 0 && !D[k]) delete n[k]; }); if (n && Object.keys(n).length) a[id] = n; else delete a[id]; return set('fitP', a); };
        const o = [[0, 'O painel'], [1, 'O mapa']], w = o.reduce((a, q) => a + cv.textWidth(q[1], 16, B) + 40, 0); segmented(cv, t, 1576 - w, cv.chrome ? 330 : 325, o, map ? 1 : 0, (n) => { st.grp.pscreen = n; }, 'grp_');
        const num = (k, d) => (mine[k] === undefined ? d : mine[k]), by = st.step >= 40 ? 10 : st.step >= 10 ? 4 : 2, KX = map ? 'mw' : 'zx', KY = map ? 'mh' : 'zy', lz = map ? L.m : L.z, PX = map ? 'mx' : 'x', PY = map ? 'my' : 'y', lx = map ? [-960, 960] : L.x, ly = map ? [-360, 360] : L.y, both = st.both !== false, off_ = map && !mine.map;
        const size = (k, n) => { const c = {}; if (both) [KX, KY].forEach((q) => { c[q] = lim(num(q, 100) + n * by, lz); }); else c[k] = lim(num(k, 100) + n * by, lz); return keep(c); }, go = (k, n, l) => keep({ [k]: lim(num(k, 0) + n * st.step, l) });
        let x = 40; if (map) x += oneSwitch(cv, t, x, R1, 'À minha medida', !!mine.map, () => keep({ map: mine.map ? 0 : 1 }), 'mapon', 17) + 16;
        if (off_) { cv.text('Desligado, o mapa fica onde esta skin o tem. Ligue para escolher o tamanho, o lugar e o degradê das pontas.', 40, R2 + 27, 17, t.dim, { font: 'bold' }); return; }
        const size2 = (name, k) => { cv.text(name, x, R1 + 27, 17, t.dim, B); x += cv.textWidth(name, 17, B) + 12; stepper(cv, t, x, R1, num(k, 100) + ' %', (n) => size(k, n), k); x += 230; };
        size2('Largura', KX); size2('Altura', KY); x += oneSwitch(cv, t, x, R1, 'Juntas', both, () => { st.both = !both; }, 'both', 17) + 16;
        if (map) { cv.text('Degradê', x, R1 + 27, 17, t.dim, B); x += cv.textWidth('Degradê', 17, B) + 12; stepper(cv, t, x, R1, num('ms', 40) + ' px', (n) => keep({ ms: lim(num('ms', 40) + n * 20, L.soft) }), 'ms'); } else { x += G.button(cv, t, x, R1, 190, 40, 'Tamanho certo', () => keep(Fit.fill(id)), { key: 'fill', primary: true }) + 12; G.button(cv, t, x, R1, 130, 40, 'Repor', () => keep({ zx: 100, zy: 100, x: 0, y: 0 }), { key: 'fitrst' }); }
        x = 40; [['Esquerda', PX, -1, lx], ['Direita', PX, 1, lx], ['Cima', PY, -1, ly], ['Baixo', PY, 1, ly]].forEach((b) => { G.button(cv, t, x, R2, 128, 40, b[0], () => go(b[1], b[2], b[3]), { key: b[1] + (b[2] < 0 ? '-' : '+') }); x += 138; });
        cv.text('x ' + num(PX, 0) + '   y ' + num(PY, 0), x + 84, R2 + 27, 17, t.text, { align: 'center', font: 'bold' }); x += 178; cv.text('Passo', x, R2 + 27, 17, t.dim, B); x += 66; G.segment(cv, t, x, R2, 280, 40, [2, 10, 40].map((n) => ({ label: n + ' px', run: () => { st.step = n; return render(); }, on: st.step === n, key: 'p' + n }))); x += 296;
        if (map) G.button(cv, t, x, R2, 130, 40, 'Repor', () => keep({ mw: 100, mh: 100, mx: 0, my: 0, ms: 40 }), { key: 'maprst' }); else G.button(cv, t, x, R2, 250, 40, 'Tamanho certo em todas', () => { const a = Object.assign({}, all); SPEC.panel.forEach((q) => { if (q[0] !== 'off') a[q[0]] = Object.assign({}, a[q[0]], Fit.fill(q[0])); }); return set('fitP', a); }, { key: 'fillall' });
    }

    /* ---------- Painel ---------- */
    function drawPanel(cv, t) {
        const key = 'panel' + st.mode, id = get(key), name = nameFor(false, id), L = id !== 'off' && id[0] === 'c' && id[1] === '_' ? app.slots(id) : null;
        const size = st.ptab === 'screen' && id !== 'off'; if (size) fitted(cv, t, id);
        strip(cv, t, [[get('panelOn') ? 'Painel ligado' : 'Ligar o painel', () => set('panelOn', !get('panelOn')), 'panelOn', !!get('panelOn')], demoButton(), ['Ver arranque', () => (app.moving() ? null : set('introPlay', true)), 'film']]);
        if (!size) box(cv); const p = cv.picture && id !== 'off' ? big('p_' + id) : null;
        if (size) { /* já desenhada */ } else if (p) cv.picture(p, 64, 48, 736, 276, 12); else { cv.text(id === 'off' ? 'Neste modo está o painel da BMW' : name, 432, 186, 28, t.text, { align: 'center', font: 'bold' }); if (id === 'off') cv.text('Com todos os assistentes e avisos dela. O HUD é à parte:', 432, 220, 18, t.dim, { align: 'center' }), cv.text('no separador HUD escolhe qualquer um, também com este painel', 432, 246, 18, t.dim, { align: 'center' }); }
        // algo da BMW que não conhecemos: diz-se aqui, com o botão para o aceitar (o mesmo de Assistentes)
        const held = get('panelOn') && !size ? app.bmw() : null, odd = held && held.list.filter((q) => !q.alert)[0]; if (odd) cv.roundRect(64, 272, 736, 48, 10, '#06080c'), bmwViews(cv, t, 276, 76, 440);
        say(cv, t, !get('panelOn') ? 'O painel está desligado: ligue-o aqui em cima' : app.status(), !get('panelOn') || !!odd);
        tabs(cv, t, PANEL_TABS, st.ptab, (k) => { st.ptab = k; }, PANEL_TABS[st.ptab][1]);
        const skins = () => tiles(cv, t, SPEC.panel, id, (v) => settings.set(key, v), 'pskin_' + st.mode, skinTile(cv, t, 'p_'));
        if (st.ptab === 'screen') { skins(); if (id === 'off') cv.text('O painel da BMW fica como a BMW o desenha.', 40, COL.R1 + 27, LAB, t.dim, B); else screen(cv, t, id); return; }
        if (st.ptab === 'bc') { skins(); round(cv, t, false, id); return; }
        if (st.ptab !== 'values') { skins(); groups(cv, t, PANEL_TABS, st.ptab); return; }
        if (id === 'off') { skins(); cv.text('O painel da BMW não tem valores para trocar.', 40, COL.R1 + 27, LAB, t.dim, B); return; }
        const places = (list, cur, pick) => { const n = Math.ceil(list.length / 2) < 5 ? 4 : Math.ceil(list.length / 2), w = (1536 - 10 * (n - 1)) / n; list.forEach((o, i) => { const x = 40 + (i % n) * (w + 10), y = i < n ? COL.R1 : COL.R2, sel = o[0] === cur, S = t.sel || t.accent; cv.roundRect(x, y, w, 40, 8, withAlpha('#ffffff', 0.05)); if (sel) { cv.card(x, y, w, 40, 8, [[0, withAlpha(S, 0.06)], [1, withAlpha(S, 0.40)]]); cv.strokeRoundRect(x, y, w, 40, 8, 1.5, S); } let fs = 17; while (fs > 12 && cv.textWidth(o[1], fs, { font: 'bold' }) > w - 20) fs -= 0.5; cv.text(o[1], x + w / 2, y + 26, fs, sel ? t.text : t.dim, { align: 'center', font: 'bold' }); cv.target(x, y, w, 40, () => { pick(o[0]); return render(); }, 'pl_' + o[0], 8); }); };
        if (id[0] === 'b' && id[1] === '_') {
            tiles(cv, t, SPEC.pages, get('tPage'), (v) => { settings.set('tp_' + v, true); settings.set('tPage', v); }, 'pg_', textTile(cv, t));
            cv.text('A página do painel escolhe-se à direita. O botão BC do volante passa às que estiverem ligadas:', 40, COL.R1 + 27, LAB, t.dim, B); let x = 40; SPEC.pages.forEach((o) => { x += oneSwitch(cv, t, x, COL.R2, o[1], get('tp_' + o[0]) !== false, () => settings.set('tp_' + o[0], get('tp_' + o[0]) === false), 'tp_' + o[0], 18) + 10; });
        } else if (L) {
            if (!L.length) { skins(); cv.text('Este tema não tem valores para trocar.', 40, COL.R1 + 27, LAB, t.dim, B); return; }
            const cur = L.find((q) => q.id === st.ct) || L[0]; st.ct = cur.id; tiles(cv, t, app.sensors(), cur.sensor, (v) => app.setSlot(id, cur.id, v), 'sn_', textTile(cv, t)); places(L.slice(0, 16).map((q, i) => [q.id, (i + 1) + '. ' + q.name]), cur.id, (v) => { st.ct = v; });
        } else {
            const nm = {}; SPEC.slots.forEach((o) => { nm[o[0]] = o[1]; }); tiles(cv, t, SPEC.slots, get('slot' + st.slot), (v) => settings.set('slot' + st.slot, v), 'sl_', textTile(cv, t)); places([1, 2, 3, 4, 5, 6, 7, 8].map((i) => [i, i + '. ' + nm[get('slot' + i)]]), st.slot, (v) => { st.slot = v; });
        }
    }

    /* ---------- HUD ---------- */
    /* os que têm imagem pronta: os nossos e os da BCS; os do Redline desenham-se ao vivo */
    const painted = (k) => (Draw.OURS[k] && k !== 'none') || HudBcs.is(k);
    const SIGVIEW = () => Sig.viewOf({ turn: 'left', hold: 'holding', turnAt: 0, blindL: 'warn', blindR: 'warn', range: 420 }, Date.now(), Sig.styleOf(face), { outside: -2 });
    function preview(cv, t, D) {
        const skin = hudSkin(), o = Hud.optsFrom(face), f = Hud.demoFrame(Date.now() - st.t0, o, st.cue, D && D.hud ? D.hud.lead() : 200, Date.now()), sh = f.shake || [0, 0];
        if (st.htab === 'indicators') { const s = Sig.styleOf(face), k = Math.min(3, 800 / s.w, 180 / s.h); Sig.draw(Draw.scaled(cv, k, 432 - s.w * k / 2, 180 - s.h * k / 2), SIGVIEW(), s); return get('hudIndicators') ? 'Um exemplo: o pisca da esquerda' : 'Desligado: não aparece no HUD'; }
        if (st.htab === 'tyres') { const w = Tyres.widgetOf(face), live = D && D.tyres(); Tyres.drawWidget(Draw.scaled(cv, 3, 432 - Tyres.TW * 1.5, 180 - Tyres.TH * 1.5), live || Tyres.SAMPLE, w, skin === 'vfd' ? 'vfd' : o.palette); return w.show === 'off' ? 'Desligado: não aparece no HUD' : live ? 'Os seus pneus agora' : 'Um exemplo'; }
        if (st.htab === 'place') { placeMap(cv, t, f); return ''; }
        const own = painted(skin), p = own && cv.picture ? big('h_' + skin, Draw.OURS[skin] ? tintNow() : null) : null;
        if (p) { const k = Math.min(800 / p.w, 264 / p.h); cv.picture(p, 432 - p.w * k / 2, 186 - p.h * k / 2, p.w * k, p.h * k, 8); return 'Imagem da skin com as suas cores; os valores escolhidos vêem-se com Mostrar no HUD'; }
        Draw.drawLayer(Draw.scaled(cv, 2, 32 + sh[0] * 2, 56 + sh[1] * 2), Object.assign({}, f, { opts: Object.assign({}, f.opts, { roApart: false }) })); return '';
    }
    /** O vidro em pequeno, com cada parte no seu sítio. */
    function placeMap(cv, t, f) {
        const sc = Hud.scene(), k = Math.min(780 / sc.w, 252 / sc.h), ox = Math.round(432 - sc.w * k / 2), oy = Math.round(186 - sc.h * k / 2), r = (q) => [ox + q.x * k, oy + q.y * k, q.w * k, q.h * k], part = ['gauge', 'readouts', 'indicators', 'directions'][st.grp.hplace || 0], at = { gauge: Hud.placeOf(face), directions: Hud.navPlaceOf(face) };
        cv.strokeRoundRect(ox, oy, sc.w * k, sc.h * k, 4, 1, withAlpha(t.dim, 0.6)); if (sc.window && (sc.window.w !== sc.w || sc.window.h !== sc.h)) { const b = r(sc.window); cv.strokeRoundRect(b[0], b[1], b[2], b[3], 4, 1, withAlpha(t.dim, 0.35)); }
        const skin = hudSkin(), g = at.gauge, p = painted(skin) && cv.picture ? big('h_' + skin, Draw.OURS[skin] ? tintNow() : null) : null;
        if (p) { const b = r(g), w = Math.min(b[2], b[3] * p.w / p.h); cv.picture(p, b[0] + (b[2] - w) / 2, b[1], w, w * p.h / p.w, 0); } else Draw.drawLayer(Draw.scaled(cv, k * g.w / Draw.IW, ox + g.x * k, oy + g.y * k), f);
        if (f.opts.roApart) { const q = at.readouts = Hud.readoutsPlaceOf(face, f.opts.style); Draw.drawReadoutsBox(Draw.scaled(cv, k * q.w / Draw.RW, ox + q.x * k, oy + q.y * k), f); }
        if (get('hudIndicators')) { const s = Sig.styleOf(face), q = at.indicators = Hud.signalsPlaceOf(face, s); Sig.draw(Draw.scaled(cv, k * q.w / s.w, ox + q.x * k, oy + q.y * k), SIGVIEW(), s); }
        const n = r(at.directions); cv.strokeRoundRect(n[0], n[1], n[2], n[3], 4, 1, withAlpha(t.dim, 0.5)); cv.text('Direções', n[0] + n[2] / 2, n[1] + n[3] / 2 + 5, 13, withAlpha(t.dim, 0.9), { align: 'center', font: 'bold' });
        if (at[part]) { const b = r(at[part]); cv.strokeRoundRect(b[0] - 3, b[1] - 3, b[2] + 6, b[3] + 6, 6, 2, t.accent); }
    }
    /* porque é que o HUD não se vê, dito pelo próprio (hud.js status) */
    const HUD_SAYS = [[/not running/, 'Falta o cluster-render: instale-o pela loja'], [/display errors/, 'O cluster-render desligou o HUD depois de erros: reinicie o sistema'], [/to the call/, 'O HUD dá lugar à chamada'], [/directions/, 'O HUD dá lugar às direções da BMW'], [/switched on/, 'O HUD espera que o carro ligue'], [/giving way/, 'A BMW tem o lugar do HUD agora'], [/not available/, 'O HUD não está disponível agora']];
    function hudSays(D) { const s = D && D.hud && D.hud.status ? String(D.hud.status() || '') : '', h = HUD_SAYS.filter((q) => q[0].test(s))[0]; return h ? h[1] : ''; }
    function drawHud(cv, t, D) {
        const key = 'hud' + st.mode, id = get(key), playing = D && D.hud && D.hud.playing();
        strip(cv, t, [[get('hudOn') ? 'HUD ligado' : 'Ligar o HUD', () => set('hudOn', !get('hudOn')), 'hudOn', !!get('hudOn')], demoButton(), [playing ? 'Parar' : 'Mostrar no HUD', () => (app.moving() && !get('hudTour') ? null : set('hudTour', !get('hudTour'))), 'tour', !!get('hudTour')]]);
        box(cv); let note = ''; if (id === 'off') { cv.text('Neste modo está o HUD da BMW', 432, 186, 28, t.text, { align: 'center', font: 'bold' }); } else note = preview(cv, t, D);
        say(cv, t, !get('hudOn') ? 'O HUD está desligado: ligue-o aqui em cima' : note || hudSays(D) || (id === 'same' ? 'Como o painel: ' + nameFor(true, hudSkin()).replace(/^R\. /, 'Redline ') : ''), !get('hudOn'));
        const many = ['hudShowPct', 'hudShowHvSoc', 'hudShowHvRange', 'hudShowRpm', 'hudShowSpeed', 'hudBoost', 'hudShowTorque', 'hudShowPower', 'hudShowG', 'hudShowOil', 'hudShowWater', 'hudShowOutside', 'hudShowTyres', 'hudShowLimit', 'hudShowBattSoc', 'hudShowHvTemp', 'hudShowHvVolt', 'hudShowHvPower', 'hudShowBattVolt', 'hudShowGearbox', 'hudShowIat', 'hudShowFuel', 'hudShowKnock'].filter(on).length, over = st.htab === 'readouts' && many > Hud.MAX_READOUTS, out = st.htab === 'place' ? Hud.outsideGlass(Hud.placeOf(face), hudSkin()) : {}, side = { left: 'esquerda', right: 'direita', top: 'cima', bottom: 'baixo' }, far = Object.keys(out).map((k) => (side[k] || k) + ' ' + out[k] + ' px').join(', ');
        tabs(cv, t, HUD_TABS, st.htab, (k) => { st.htab = k; }, over ? many + ' ligados: mostram-se os primeiros ' + Hud.MAX_READOUTS + ' que tiverem valor' : far ? 'Parte fica fora do vidro (' + far + ')' : HUD_TABS[st.htab][1], over || far);
        tiles(cv, t, SPEC.hud, id, (v) => settings.set(key, v), 'hskin_' + st.mode, skinTile(cv, t, 'h_'));
        if (st.htab === 'bc') { round(cv, t, true, id); return; }
        if (st.htab !== 'colours') { groups(cv, t, HUD_TABS, st.htab); return; }
        const back = 1576 - 150; cv.text('Parte', 40, COL.R1 + 27, LAB, t.dim, B); G.segment(cv, t, 110, COL.R1, back - 120, 40, HC.map((o) => ({ label: o[1], run: () => { st.part = o[0]; return render(); }, on: st.part === o[0], key: o[0] }))); G.button(cv, t, back, COL.R1, 150, 40, 'Repor todas', () => { HC.forEach((o) => settings.set(o[0], 'auto')); return render(); }, { key: 'hcreset' });
        swatches(cv, t, COL.R2, SPEC.colours.map((o) => [o[0], o[0] === 'auto' ? 'Origem' : o[1], Draw.COLOURS[o[0]]]), get(st.part), (v) => settings.set(st.part, v), 40, 1576);
    }
    /** O botão BC: ligar, e que skins entram na volta (guarda-se só o que fica de fora). */
    function round(cv, t, hud, id) {
        const on_ = hud ? 'bcHold' : 'bcTaps', key = hud ? 'bcH' : 'bcP', out = get(key) || {}, list = names(hud).map((o) => o[0]).filter((k) => k !== 'same' && k !== 'none'), skin = hud && id === 'same' ? hudSkin() : id, can = list.indexOf(skin) >= 0, n = list.filter((k) => !out[k]).length, put = (o) => settings.set(key, o); let x = 40;
        x += oneSwitch(cv, t, x, COL.R1, hud ? '5 segundos mudam de HUD' : '5 toques mudam de painel', get(on_) !== false, () => settings.set(on_, get(on_) === false), on_, 18) + 14;
        if (can) x += oneSwitch(cv, t, x, COL.R1, 'Esta skin entra na volta', !out[skin], () => { const o = Object.assign({}, out); if (o[skin]) delete o[skin]; else o[skin] = 1; put(o); }, 'bcin', 18) + 14;
        x += G.button(cv, t, x, COL.R1, 130, 40, 'Todas', () => { put({}); return render(); }, { key: 'bcall' }) + 14; G.button(cv, t, x, COL.R1, 190, 40, 'Tirar as outras', () => { const o = {}; list.forEach((k) => { if (k !== skin) o[k] = 1; }); put(o); return render(); }, { key: 'bcnone', busy: !can });
        const h = app.bc ? app.bc() : null, s = h ? Math.round((Date.now() - h.at) / 1000) : 0, heard = h ? (h.what === 'hold' ? 'Ouvido: 5 segundos' : 'Ouvido: um toque') + ', há ' + (s < 90 ? s + ' s' : Math.round(s / 60) + ' min') : 'Ainda não ouvi o botão BC neste arranque';
        cv.text((n < 2 ? 'Com menos de duas na volta, passam todas.' : n + ' na volta, com ' + (hud ? 'o HUD original' : 'o painel original') + ' da BMW incluído' + (out.off ? ' só se o ligar.' : '.')) + '  Muda no modo em que o carro está.   ' + heard + '.', 40, COL.R2 + 27, LAB, t.dim, { font: 'bold' });
    }
    function swatches(cv, t, y, list, cur, pick, x0, x1) { const w = (x1 - x0 - 6 * (list.length - 1)) / list.length, S = t.sel || t.accent; list.forEach((o, i) => { const x = x0 + i * (w + 6), sel = o[0] === cur; cv.roundRect(x, y, w, 40, 8, withAlpha('#ffffff', 0.06)); if (o[2]) cv.roundRect(x + 6, y + 6, w - 12, 8, 4, o[2]); let fs = 14; while (fs > 10 && cv.textWidth(o[1], fs, { font: 'bold' }) > w - 8) fs -= 0.5; cv.text(o[1], x + w / 2, y + (o[2] ? 32 : 26), fs, sel ? t.text : t.dim, { align: 'center', font: 'bold' }); if (sel) cv.strokeRoundRect(x, y, w, 40, 8, 2.5, S); cv.target(x, y, w, 40, () => { pick(o[0]); return render(); }, 'sw' + o[0], 8); }); }

    /* ---------- Assistentes ---------- */
    /* o que a BMW tem no quadrante e não conhecemos: com o carro parado e sem avisos, o condutor pode dizer que é uma vista normal */
    function bmwViews(cv, t, y, x0, xb) {
        const X = x0 || 40, XB = xb || 800, W = xb ? 352 : 400;
        const b = app.bmw(), n = b.list.filter((q) => !q.alert)[0], ok = get('bmwOk') || {}, some = Object.keys(ok).length;
        if (b.list.some((q) => q.alert)) { cv.text(b.list.some((q) => q.alert && q.slot >= 0x200) ? 'Aviso BMW fora do centro: painel original.' : 'O aviso do cinto está no quadrante: a BMW tem o centro.', X, y + 27, LAB, t.text, { font: 'bold' }); return; }
        if (n) {
            const hex16 = '0x' + n.id.toString(16), can = !app.moving() && !b.check; cv.text('A BMW mostra ' + hex16 + (n.slot < 0x200 ? ' ao centro.' : ': vista por identificar.'), X, y + 27, LAB, t.text, { font: 'bold' });
            if (can) G.button(cv, t, XB, y, W, 40, 'É uma vista normal, não um aviso', () => { const now = app.bmw(); if (app.moving() || now.check || !now.list.some((q) => q.id === n.id)) return render(); settings.set('bmwOk', Object.assign({}, ok, { [n.id]: 1 })); return render(); }, { key: 'bmwok' }); else cv.text('Só com o carro parado e sem avisos ativos', XB, y + 27, LAB, t.dim, B);
        } else cv.text('Os avisos BMW mantêm a prioridade.', X, y + 27, LAB, t.text, { font: 'bold' });
        if (some && !x0) G.button(cv, t, 1216, y, 330, 40, 'Esquecer vistas aceites', () => { settings.set('bmwOk', {}); return render(); }, { key: 'bmwno' });
    }
    function drawAssist(cv, t) {
        const hud = st.hud, key = hud ? 'asH' : 'asP', raw = hud ? hudSkin() : get('panel' + st.mode), skin = hud && raw === 'none' ? 'minimal' : raw, all = get(key) || {}, mine = all[skin] || {}, id = st.as, q = mine[id] || {}, mode = hud ? 'asHud' : 'asPanel';
        strip(cv, t, [[get(mode) !== false ? 'Ícones ligados' : 'Ligar os ícones', () => set(mode, get(mode) === false), 'ason', get(mode) !== false], ['Mostrar no ecrã', () => { app.preview(); return null; }, 'show']]);
        { const y = cv.chrome ? 6 : 325, x = 60 + MODES.reduce((a, m) => a + Math.round(cv.textWidth(m[1], 16, B)) + 40, 0); segmented(cv, t, x + 10, y, [['p', 'No painel'], ['h', 'No HUD']], hud ? 'h' : 'p', (v) => { st.hud = v === 'h'; st.note = ''; }, 'where_'); }
        box(cv); tabs(cv, t, AS_TABS, st.atab, (k) => { st.atab = k; }, st.note || AS_TABS[st.atab][1], !!st.note);
        if (skin === 'off') { cv.text('Neste modo está o painel da BMW', 432, 186, 28, t.text, { align: 'center', font: 'bold' }); cv.text('Com os assistentes dela', 432, 220, 18, t.dim, { align: 'center' }); return; }
        const VW = hud ? 800 : 1920, VH = hud ? 480 : 720, k = 276 / VH, bx = 432 - VW * k / 2, p = cv.picture ? big((hud ? 'f_' : 'p_') + skin, hud && Draw.OURS[skin] ? tintNow() : null) : null, full = Object.assign({}, As.sample, { crash: 'warn' }), list = As.itemsOf(full, skin, mine, hud, {}), cur = list.find((i) => i.id === id);
        if (p) cv.picture(p, bx, 48, VW * k, 276, hud ? 4 : 12);
        if (st.atab === 'place') As.KEEP[hud ? 'hud' : 'panel'].forEach((z) => { const a = Math.max(0, z[0]), b = Math.max(0, z[1]), c = Math.min(VW, z[2]), d = Math.min(VH, z[3]); if (c > a && d > b) cv.roundRect(bx + a * k, 48 + b * k, (c - a) * k, (d - b) * k, 3, withAlpha('#ff4030', 0.30)); });
        if (st.atab === 'bmw' && !hud) { const w = As.WIN; cv.roundRect(bx + w[0] * k, 48 + w[1] * k, w[2] * k, w[3] * k, 6, '#06080c'); cv.strokeRoundRect(bx + w[0] * k, 48 + w[1] * k, w[2] * k, w[3] * k, 6, 2, t.accent); cv.text('Imagem original da BMW', bx + (w[0] + w[2] / 2) * k, 48 + (w[1] + w[3] / 2) * k, 16, t.text, { align: 'center', font: 'bold' }); cv.text('faixas, carro à frente, pedidos', bx + (w[0] + w[2] / 2) * k, 68 + (w[1] + w[3] / 2) * k, 13, t.dim, { align: 'center' }); }
        else list.filter((i) => i.id === id || (i.id !== 'crash' && i.id !== 'hands')).forEach((i) => { const x = bx + i.x * k, y = 48 + i.y * k, s = Math.max(hud ? 18 : 15, i.z * k); drawIcon(cv, i, hud, skin, x, y, s); if (i.id === id) cv.strokeRoundRect(x - s / 2 - 4, y - s / 2 - 4, s + 8, s + 8, 6, 2, t.accent); });
        say(cv, t, nameFor(hud, skin).replace(/^R\. /, 'Redline ') + (hud ? ' no HUD' : ' no painel') + ': ' + As.NAME[id] + (q.off ? ', escondido' : cur ? '  ·  ' + (q.z || 100) + ' %  ·  x ' + Math.round(cur.x) + '  y ' + Math.round(cur.y) : ''));
        // as funções, cada uma com o ícone que tem nesta skin
        const own = {}; As.itemsOf(full, skin, Object.keys(mine).reduce((a, n) => { a[n] = Object.assign({}, mine[n], { off: 0 }); return a; }, {}), hud, {}).forEach((i) => { own[i.id] = i; });
        tiles(cv, t, As.IDS.map((n) => [n, As.NAME[n]]), id, (v) => { st.as = v; st.note = ''; }, 'as_', (l, x, y, w, h, sel) => {
            const i = own[l[0]], off = mine[l[0]] && mine[l[0]].off; if (i) { if (i.lcd) cv.roundRect(x + w / 2 - 29, y + 5, 58, 58, 8, '#c1ec37'); drawIcon(cv, i, hud, skin, x + w / 2, y + 34, 54); } if (off) cv.roundRect(x, y, w, h, 10, withAlpha(t.bg, 0.66));
            let fs = 14; while (fs > 10.5 && cv.textWidth(l[1], fs, { font: 'bold' }) > w - 10) fs -= 0.5; cv.text(l[1], x + w / 2, y + 80, fs, sel ? t.accent : t.dim, { align: 'center', font: 'bold' });
        }, 4);
        const save = (o) => { const n = Object.assign({}, mine); if (o === null) delete n[id]; else n[id] = Object.assign({}, q, o); const a = Object.assign({}, all); a[skin] = n; if (!Object.keys(n).length) delete a[skin]; settings.set(key, a); app.preview(); return render(); };
        function move(o) {
            const n = Object.assign({}, mine); n[id] = Object.assign({}, q, o, { off: 0 }); const find = (m) => As.itemsOf(full, skin, m, hud, {}).find((e) => e.id === id), i = find(n), b = find({ [id]: {} });
            if (i && (Math.abs(i.x - b.x - (n[id].x || 0)) > 0.5 || Math.abs(i.y - b.y - (n[id].y || 0)) > 0.5 || !As.safe(hud, i.x, i.y, i.z))) { st.note = 'Aí não pode ser: é lugar de um aviso da BMW, ou fica fora do ecrã'; return render(); } st.note = ''; return save(o);
        }
        const R1 = COL.R1, R2 = COL.R2;
        if (st.atab === 'icon') {
            oneSwitch(cv, t, 40, R1, 'Mostrar este', !q.off, () => save({ off: q.off ? 0 : 1 }), 'off', 18); cv.text('Tamanho', 250, R1 + 27, LAB, t.dim, B); const z = q.z || 100, zi = SIZES.indexOf(z) < 0 ? 5 : SIZES.indexOf(z); stepper(cv, t, 344, R1, z + ' %', (n) => move({ z: SIZES[Math.max(0, Math.min(SIZES.length - 1, zi + n))] }), 'z');
            G.button(cv, t, 640, R1, 160, 40, 'Repor este', () => save(null), { key: 'rst' }); G.button(cv, t, 816, R1, 200, 40, 'Repor esta skin', () => { const a = Object.assign({}, all); delete a[skin]; settings.set(key, a); return render(); }, { key: 'rsk' });
            G.button(cv, t, 1032, R1, 300, 40, 'Cores e tamanhos em todas', () => { const a = {}; names(hud).map((o) => o[0]).filter((n) => ['off', 'none', 'same'].indexOf(n) < 0).forEach((n) => { const was = all[n] || {}, o = {}; As.IDS.forEach((i) => { const m = mine[i] || {}, w = was[i] || {}, e = { x: w.x, y: w.y, z: m.z, c: m.c, off: m.off }; Object.keys(e).forEach((f) => { if (!e[f] || (f === 'z' && e[f] === 100)) delete e[f]; }); if (Object.keys(e).length) o[i] = e; }); if (Object.keys(o).length) a[n] = o; }); settings.set(key, a); return render(); }, { key: 'all' });
            cv.text('Cor', 40, R2 + 27, LAB, t.dim, B); if (FIXED.indexOf(id) >= 0) cv.text('Este fica sempre na cor de aviso.', 110, R2 + 27, LAB, t.text, { font: 'bold' }); else swatches(cv, t, R2, ACOL.map((o) => [o[0], o[1], o[0] ? hex(As.COLOURS[o[0]]) : null]), q.c || '', (v) => save({ c: v || undefined }), 110, 1332);
        } else if (st.atab === 'place') {
            const go = (dx, dy) => () => move({ x: (q.x || 0) + dx * st.step, y: (q.y || 0) + dy * st.step }); cv.text('Mover', 40, R1 + 27, LAB, t.dim, B); [['Esquerda', -1, 0, 'x-'], ['Direita', 1, 0, 'x+'], ['Cima', 0, -1, 'y-'], ['Baixo', 0, 1, 'y+']].forEach((b, i) => G.button(cv, t, 130 + i * 152, R1, 142, 40, b[0], go(b[1], b[2]), { key: b[3] }));
            cv.text('Passo', 40, R2 + 27, LAB, t.dim, B); G.segment(cv, t, 130, R2, 446, 40, [2, 10, 40].map((n) => ({ label: n + ' px', run: () => { st.step = n; return render(); }, on: st.step === n, key: 'p' + n }))); G.button(cv, t, 800, R1, 200, 40, 'Repor o lugar', () => save({ x: undefined, y: undefined }), { key: 'rpl' });
        } else { row(cv, t, R1, [['c', 'asWin', 'Abrir a imagem da BMW ao centro', { auto: 'Com a condução assistida', alert: 'Só em avisos' }]], 1100); bmwViews(cv, t, R2); }
    }

    /* ---------- Rotações, Passagens, Aprendido ---------- */
    const BAR = { x0: 400, x1: 1200, y0: 213, y1: 275, slant: 22 }, BW = BAR.x1 - BAR.x0 - BAR.slant, BH = BAR.y1 - BAR.y0, GX = 800, off = (y) => BAR.slant * (BAR.y1 - y) / BH;
    const ramp = (stops, f) => { const n = stops.length - 1, i = Math.min(n - 1, Math.floor(f * n)), a = rgb(stops[i]), b = rgb(stops[i + 1]), k = f * n - i; return hex(a.map((v, j) => v + (b[j] - v) * k)); };
    function drawTach(cv, t, D) {
        const d = D ? D.data() : {}, now = Date.now(), el = D && D.electric(), ev = !!(el && el.on) && !(d.rpm > 400), top = ev ? el.max : D ? D.maxRpm() : 7000, red = ev ? el.max : D ? D.redline() : 6500, sp = D ? D.shiftPoint(d.oil, d.gear) : { rpm: 6000, cold: false };
        const X = (v) => BAR.x0 + G.clamp(v / top, 0, 1) * BW, band = (a, b, c, pad) => { pad = pad || 0; const xa = X(a), xb = X(b); if (xb > xa) cv.quad([[xa + off(BAR.y0) - pad, BAR.y0 - pad], [xb + off(BAR.y0) + pad, BAR.y0 - pad], [xb + off(BAR.y1) + pad, BAR.y1 + pad], [xa + off(BAR.y1) - pad, BAR.y1 + pad]], c); }, gapAt = (v) => { const x = X(v); cv.quad([[x + off(BAR.y0) - 1.5, BAR.y0], [x + off(BAR.y0) + 1.5, BAR.y0], [x + off(BAR.y1) + 1.5, BAR.y1], [x + off(BAR.y1) - 1.5, BAR.y1]], t.bg); };
        const fl = withAlpha(t.tick, 0.55); cv.polyline([[24, 92], [330, 92], [370, 122], [1230, 122], [1270, 92], [1576, 92]], 2, fl); cv.polyline([[370, 122], [1230, 122]], 3, withAlpha(t.accent, 0.5)); cv.polyline([[24, 512], [330, 512], [370, 486], [1230, 486], [1270, 512], [1576, 512]], 2, fl);
        const minor = ev ? top / 16 : 500, major = ev ? top / 8 : 1000; band(0, red, t.track); if (!ev) band(red, top, withAlpha(t.crit, 0.3)); if (!ev && sp.cold) band(sp.rpm, red, withAlpha(t.warn, 0.28)); for (let r = minor; r < top - 1; r += minor) gapAt(r);
        for (let i = 0, r = 0; r <= top + 0.01; i++, r += minor) { const x = X(r), m = i % 2 === 0, hot = !ev && r >= red; cv.fillRect(x - (m ? 1.5 : 1), BAR.y1 + 8, m ? 3 : 2, m ? 14 : 8, hot ? t.crit : m ? t.text : t.tick); if (m) cv.text(String(ev ? Math.round(r) : r / 1000), x, BAR.y1 + 44, 24, hot ? t.crit : t.text, { align: 'center', font: 'bold' }); }
        const cue = D && D.cue(), rpm = ev ? null : d.rpm, shift = !ev && G.isNum(rpm) && cue && cue.shift, blink = Math.floor(now / 62) % 2 === 0, redNow = shift && blink, style = get('lights'), cols = Array.from({ length: 12 }, (_, i) => { const f = i / 11; return style === 'mono' ? t.accent : style === 'f1' ? (f < 0.42 ? GREEN : f < 0.84 ? '#ff2a2a' : BLUE) : f < 0.42 ? GREEN : f < 0.75 ? YELLOW : '#ff2a2a'; });
        const litN = !ev && G.isNum(rpm) && cue && !shift ? Math.ceil(G.clamp((rpm - cue.from) / Math.max(1, cue.at - cue.from), 0, 1) * 11) : 0; for (let i = 0; i < 12; i++) { const w = (660 - 110) / 12, x = GX - 330 + i * (w + 10), up = shift ? redNow : i < litN, c = shift ? '#ff2a2a' : cols[i]; if (up) cv.roundRect(x - 4, 44, w + 8, 38, 10, withAlpha(c, 0.25)); cv.roundRect(x, 48, w, 30, 7, up ? c : withAlpha(c, 0.12)); }
        const hot = t.hotRamp || t.ramp, val = ev ? Math.max(0, el.kw) : rpm, colOf = (r) => (shift ? '#ff2a2a' : ramp(ev ? [t.sel, t.accent2] : hot, G.clamp(r / (ev ? top : sp.rpm), 0, 1)));
        if (G.isNum(val) && val > top * 0.006) { band(0, val, withAlpha(colOf(val), 0.14), 7); const e = Math.min(val, top); for (let r = 0; r < e; r += minor) band(r, Math.min(e, r + minor), colOf(r + minor / 2)); for (let r = minor; r < e; r += minor) gapAt(r); const x = X(val); cv.line(x, BAR.y1 + 4, x + BAR.slant, BAR.y0 - 4, 6, '#ffffff'); }
        if (!ev) { cv.fillRect(X(red) + BAR.slant - 2, BAR.y0 - 14, 4, 12, t.crit); cv.fillRect(X(sp.rpm) + BAR.slant - 2, BAR.y0 - 14, 4, 12, t.warn); const pk = D ? D.peak() : 0; if (pk > 0 && !(G.isNum(rpm) && rpm >= pk)) cv.line(X(pk) + BAR.slant, BAR.y0, X(pk), BAR.y1, 3, t.hang || '#ffffff'); }
        // a potência elétrica e a regeneração, sempre por baixo da escala
        if (el) { const y = 334, zero = BAR.x0 + BW * 0.34, reg = el.kw < -0.5, k = Math.abs(el.kw) / Math.max(1, reg ? el.regenMax : el.max), w = Math.min(1, k) * (reg ? BW * 0.34 - 4 : BW * 0.66 - 4), c = reg ? GREEN : t.sel; cv.roundRect(BAR.x0, y, BW, 10, 5, t.track); if (w > 2) { cv.roundRect(reg ? zero - 2 - w : zero + 2, y - 3, w, 16, 8, withAlpha(c, 0.22)); cv.roundRect(reg ? zero - 2 - w : zero + 2, y, w, 10, 5, c); } cv.fillRect(zero - 1.5, y - 5, 3, 20, t.text); cv.text('Regeneração', BAR.x0, y + 32, 16, reg ? GREEN : t.dim, B); cv.text('Elétrico', BAR.x0 + BW, y + 32, 16, !reg && k > 0.01 ? t.accent : t.dim, Object.assign({ align: 'right' }, B)); cv.text(Math.round(el.kw) + ' kW', BAR.x0 + BW + 30, y + 13, 22, reg ? GREEN : t.text, { font: 'num' }); }
        const big_ = ev ? String(Math.round(el.kw)) : G.isNum(rpm) ? String(Math.round(rpm / 10) * 10) : '----', rw = cv.text(big_, GX - 30, 198, 80, shift ? '#ff4a4a' : ev || G.isNum(rpm) ? t.text : t.dim, { align: 'center', font: 'num' }); cv.text(ev ? 'kW' : 'RPM', GX - 30 + rw / 2 + 12, 198, 22, t.dim, B);
        const g = d.gear, s = d.stage, gs = s === 'P' || s === 'R' || s === 'N' ? s : G.isNum(g) && g > 0 ? String(g) : s === 'D' ? 'D' : g === 0 ? 'N' : '-'; cv.text(gs, GX, 506, 176, redNow ? '#ff2a2a' : t.text, { align: 'center', font: 'gear' }); if (D) Draw.drawDown(cv, GX + 120, 470, D.downshift(), 2); if (shift) cv.text('Passar', GX + 150, 436, 30, redNow ? '#ff2a2a' : withAlpha('#ff2a2a', 0.5), B);
        const v = G.isNum(d.speed) ? d.speed / (mph() ? MPH : 1) : null, T = (c) => (get('hudTempUnit') === 'f' ? c * 9 / 5 + 32 : c); cv.text('Velocidade', 40, 156, 22, t.dim, B); const vw = cv.text(G.fmt(v, 0), 36, 276, 116, G.isNum(v) ? t.text : t.dim, { font: 'num' }); cv.text(mph() ? 'mph' : 'km/h', 46 + vw, 276, 26, t.dim); cv.fillRect(40, 298, 300, 1, withAlpha(t.tick, 0.6));
        const warm = get('warmOil'), cold = G.isNum(d.oil) && d.oil < warm, air = D ? (D.demo() ? 31 : D.intake()) : null; [['Óleo', d.oil, !G.isNum(d.oil) ? t.dim : d.oil < 60 ? t.cold : cold ? YELLOW : d.oil > 130 ? t.crit : t.text, 40], ['Água', d.coolant, t.text, 150], ['Admissão', air, t.text, 250]].forEach((o) => { const ok = G.isNum(o[1]); cv.text(o[0], o[3], 334, 20, t.dim, B); cv.text(ok ? G.fmt(T(o[1]), 0) + '°' : '--', o[3], 376, 40, ok ? o[2] : t.dim, { font: 'bold' }); });
        if (cold) { cv.roundRect(40, 392, 300, 36, 8, withAlpha(t.cold, 0.2)); cv.text(sp.cold ? 'Frio  ·  limite ' + sp.rpm : 'Óleo frio  ·  com calma', 190, 417, 20, t.cold, Object.assign({ align: 'center' }, B)); }
        const top_ = D ? D.top() : { hits: 0 }; cv.text('Pico ' + (D && D.peak() ? Math.round(D.peak()) : '--') + '  ·  Limitador ' + top_.hits + 'x', 40, 476, 20, t.dim, B);
        const R = W - 40, r = { align: 'right' }, e = D && D.hud ? 1 : 0; cv.text('Passar às', R, 156, 22, t.dim, Object.assign({}, r, B)); cv.text(String(sp.rpm), R, 222, 64, sp.cold ? t.cold : t.text, { align: 'right', font: 'num' }); cv.fillRect(W - 340, 298, 300, 1, withAlpha(t.tick, 0.6)); cv.text('Última passagem', R, 334, 22, t.dim, Object.assign({}, r, B));
        const last = D && D.shifts()[0]; if (last && e) { const c = VCOL[last.verdict], young = now - last.at < 2500, w2 = cv.text(String(last.rpm), R, 386, 52, t.text, { align: 'right', font: 'num' }); cv.text(last.from + ' > ' + last.to, R - w2 - 14, 386, 22, t.dim, { align: 'right', font: 'bold' }); cv.roundRect(R - 200, 404, 200, 38, 8, withAlpha(c, young ? 0.45 : 0.18)); cv.text(VERDICT[last.verdict], R - 100, 431, 22, young ? t.text : c, Object.assign({ align: 'center' }, B)); } else cv.text('--', R, 386, 52, t.dim, { align: 'right', font: 'num' });
    }
    function drawLog(cv, t, D) {
        const all = D ? D.shifts() : [], lp = G.panel(cv, t, 24, 44, 760, 468, 'Últimas passagens'); G.button(cv, t, 584, 56, 180, 40, 'Apagar', () => { if (D) D.clear(); return render(); }, { key: 'reset', confirm: true });
        const up = all.slice(0, 9 + Math.floor((lp.y + lp.h - G.BOTTOM) / 41)), two = (n) => String(n).padStart(2, '0'); if (!up.length) cv.text('Ainda sem passagens: ande e use as rotações.', 48, 189, 24, t.dim);
        up.forEach((s, i) => { const y = 135 + i * 41, d = new Date(s.at), c = VCOL[s.verdict]; cv.text(two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()), 48, y, 22, t.dim); cv.text(s.from + ' > ' + s.to, 200, y, 26, t.text, { font: 'bold' }); cv.text(String(s.rpm), 470, y, 28, t.text, { align: 'right', font: 'num' }); cv.text('/ ' + s.target, 480, y, 22, t.dim); cv.roundRect(590, y - 26, 170, 34, 7, withAlpha(c, 0.25)); cv.text(VERDICT[s.verdict], 675, y - 1, 20, c, Object.assign({ align: 'center' }, B)); });
        const ap = G.panel(cv, t, 808, 44, 768, 468, 'Precisão'), pitch = 46 + (ap.y + ap.h - G.BOTTOM) / 4, aimed = all.filter((s) => D.graded(s)), n = aimed.length, cnt = (v) => aimed.filter((s) => s.verdict === v).length;
        cv.text(n ? Math.round(cnt('SPOT ON') / n * 100) + '%' : '--', 832, 199, 96, n ? GREEN : t.dim, { font: 'num' }); cv.text('No ponto (' + n + ' com nota)', 836, 235, 22, t.dim, B);
        ['EARLY', 'SPOT ON', 'LATE', 'COLD REV', 'LIMITER'].forEach((v, i) => { const y = 276 + Math.round(i * pitch), c = cnt(v), f = n ? c / n : 0; cv.text(VERDICT[v], 836, y + 22, 22, VCOL[v], B); cv.roundRect(990, y + 2, 460, 26, 6, t.track); if (f > 0) cv.roundRect(990, y + 2, Math.max(12, 460 * f), 26, 6, VCOL[v]); cv.text(String(c), 1540, y + 24, 26, t.text, { align: 'right', font: 'num' }); });
        if (n) { const a = aimed.slice(0, 30).reduce((x, s) => x + s.rpm - s.target, 0) / Math.min(30, n), q = D.top(); cv.text('Média ' + (a >= 0 ? '+' : '') + Math.round(a) + ' rpm do ponto', 1240, 199, 24, t.text, { align: 'center', font: 'bold' }); cv.text('Pico ' + Math.round(q.rpm) + ' rpm  ·  ' + G.fmt(q.speed / (mph() ? MPH : 1), 0) + (mph() ? ' mph' : ' km/h'), 1240, 235, 22, t.dim, Object.assign({ align: 'center' }, B)); }
    }
    let seen = null;
    function drawLearned(cv, t, D) {
        const cp = G.panel(cv, t, 24, 44, 760, 468, 'Curva de binário (a fundo)'); if (!D) { G.panel(cv, t, 808, 44, 768, 468, 'Pontos de passagem'); return; }
        const forget = (k) => () => { D.forget(k); seen = null; return render(); }; G.button(cv, t, 614, 56, 150, 40, 'Apagar', forget('map'), { key: 'resetMap', confirm: true, color: t.warn });
        if (!seen || Date.now() - seen.t > 1000) seen = { t: Date.now(), pts: D.shiftMap.curve(), table: D.shiftMap.table() };
        const U = { nm: [1, 'Nm', 100], lbft: [0.737562, 'lb-ft', 100], kgm: [1 / 9.80665, 'kgm', 10, 10] }[get('hudTorqueUnit')] || [1, 'Nm', 100], pts = seen.pts.filter((p) => p[0] >= 1000 && p[0] <= D.maxRpm()).map((p) => [p[0], p[1] * U[0]]), top = pts.reduce((m, p) => Math.max(m, p[1]), 0);
        G.chart(cv, t, 44, 116, 720, Math.max(200, cp.y + cp.h - 136), { xMin: 1000, xMax: D.maxRpm(), xStep: 1000, xFmt: (v) => String(v / 1000), xUnit: 'x1000 rpm', yMin: 0, yMax: Math.max(U[2], Math.ceil(top / U[2]) * U[2] + U[2] / 2), yStep: U[3], yUnit: U[1], padTop: 22, series: pts.length ? [{ pts, color: t.accent, width: 3 }] : [], empty: 'Ainda nada: enche-se com acelerações a fundo desde baixas rotações' });
        G.panel(cv, t, 808, 44, 768, 468, 'Pontos de passagem'); G.button(cv, t, 1386, 56, 170, 40, 'Apagar tudo', forget('all'), { key: 'resetAll', confirm: true, color: t.warn });
        let y = 130; const H1 = (s, x, a) => cv.text(s, x, y, 18, t.dim, Object.assign(a ? { align: a } : {}, B)); H1('Mudança', 836); H1('Passar às', 1080, 'right'); H1('RPM por km/h', 1300, 'right');
        for (let g = 1; g <= 7; g++) { y += 28; const k = D.shiftMap.ratio(g), pr = D.shiftMap.ratioProgress(g), at = seen.table[g], r = { align: 'right', font: 'num' }; cv.text(g + ' > ' + (g + 1), 836, y, 22, t.text, { font: 'bold' }); cv.text(G.isNum(at) ? String(D.normalShift(g)) : '--', 1080, y, 24, G.isNum(at) ? t.text : t.dim, r); cv.text(k ? k.toFixed(1) : pr.n ? 'a aprender ' + pr.n + '/' + pr.of : '--', 1300, y, k ? 22 : 18, k ? t.text : t.dim, { align: 'right', font: k ? 'num' : 'bold' }); }
        y += 42; cv.fillRect(836, y - 30, 712, 1, withAlpha(t.tick, 0.6)); cv.text('Zona vermelha', 836, y, 20, t.dim, B); cv.text(D.redline() + ' rpm  ·  ' + D.redlineFrom(), 1010, y, 20, t.text, { font: 'bold' }); G.button(cv, t, 1436, y - 28, 120, 36, 'Apagar', forget('redline'), { key: 'resetRedline', confirm: true, color: t.warn });
        const lead = D.lead(); y += 42; cv.text('Reação', 836, y, 20, t.dim, B); cv.text(lead ? lead.ms + ' ms antes  ·  ' + (lead.auto ? 'aprendida em ' + lead.shifts + ' passagens' : 'escolhida à mão') : '--', 1010, y, 20, t.text, { font: 'bold' }); G.button(cv, t, 1436, y - 28, 120, 36, 'Apagar', forget('lead'), { key: 'resetLead', confirm: true, color: t.warn });
        y += 42; cv.text('Carro', 836, y, 20, t.dim, B); cv.text('530e, híbrido a gasolina  ·  ' + (D.tyresSeen() ? 'com sensores nos pneus' : 'pneus ainda sem leitura'), 1010, y, 18, t.text, { font: 'bold' }); if (!D.learning()) cv.text('Aprender está desligado: os valores ficam como estão', 836, Math.min(506, y + 36), 16, t.warn, { font: 'bold' });
    }

    /* ---------- desenhar ---------- */
    let busy = false, again = false, drawnAt = 0, dirty = true;
    function draw(cv, t) {
        cv.clear(t.bg); const D = app.drive ? app.drive() : null, p = st.page;
        G.frame(cv, t, TABS, p, [get('demoDrive') && { text: 'Demonstração' }].filter(Boolean));
        if (p === 0) drawTach(cv, t, D); else if (p === 1) drawLog(cv, t, D); else if (p === 2) drawLearned(cv, t, D); else if (p === 3) drawPanel(cv, t); else if (p === 4) drawHud(cv, t, D); else if (p === 5) drawAssist(cv, t);
        else if (D) { const v = D.lab.view(D.demo()), c = v.clear; Shift.draw(cv, t, Shift.WHICH[p - 6], Object.assign(v, { clear: c ? () => { c(); return render(); } : null })); }
    }
    async function render() {
        if (busy) { again = true; return; } busy = true; dirty = false; drawnAt = Date.now();
        try {
            const now = Date.now(), m = app.mode ? app.mode() : null; if (!st.mode || now - st.drawnAt > 5000) st.mode = { ev: 'Ev', hy: 'Hy', sp: 'Sp', bc: 'Bc' }[m] || st.mode || 'Hy'; st.drawnAt = now;      // (de volta ao menu: o modo em que o carro está)
            if (get('theme') === 'md_painel') Skins.follow(get('panel' + st.mode));
            const cv = ctx.canvas(W, H); draw(cv, ctx.theme()); await ui.image('MAIN_GFX', cv);
        } catch (e) { log.warn('menu: ' + (e && e.stack || e)); }
        busy = false; if (again) { again = false; return render(); }
    }
    // o que mexe desenha-se a 15 imagens por segundo; o resto só quando muda, ou 2 vezes por segundo
    const lively = () => st.page === 0 || (st.page === 4 && st.htab !== 'place' && (!painted(hudSkin()) || st.htab === 'indicators'));
    const go = (n) => () => { st.page = (st.page + n + TABS.length) % TABS.length; return render(); };
    ctx.onTab((i) => { if (i >= 0 && i < TABS.length) { st.page = i; return render(); } return null; });
    if (ui.onClick) { ui.onClick('BTN_PAGE', go(1)); ui.onClick('BTN_PREV', go(-1)); }
    settings.onChange(() => { dirty = true; });
    if (ctx.loop) ctx.loop('MAIN', 15, () => (lively() || dirty || Date.now() - drawnAt > 480 ? render() : null));
    return render();
}
module.exports = { start, TABS, HUD_TABS, PANEL_TABS, AS_TABS };
