'use strict';
/**
 * shiftpages.js - (em português para o My Dash; do Redline, MIT) Redline's shift timing pages (from Shift Lab, #253), next to Tach / Shift log / Learned / HUD looks:
 *
 *   Shift times    how long each gear change under load takes (average and best), how far the rpm drops, the last ones
 *   Pull           how hard the car pushes in each gear across the revs (g), one line per gear, and each gear's best
 *   Kickdown       how fast the gearbox drops a gear when you floor it, per driving mode; when it held the gear
 *                  instead; the newest one as a timeline; the last ones as a table
 *   Cold vs hot    upshift times against the gearbox oil temperature, and per temperature band with the kickdowns
 *
 *   draw(cv, t, which, s)   which = 'times' | 'pull' | 'kick' | 'cold';
 *                           s = { shifts, ratios, curves, perGear, minTorque, kicks, pedal, gb, armed }
 * Drawn on the kit's Recorder like the Learned page (record.js: quad, no convex). Times are shown to 10 ms (the car's
 * signals come 10 to 50 times a second); 'best' is the 10th percentile (shiftlab.js), not one lucky reading.
 */
const G = require('./kit/gauges');
const { withAlpha } = require('./kit/canvas');
const { byMode, byBand, BANDS } = require('./kickdown');

const GEAR_COL = ['#ff5a5a', '#ffa23a', '#ffd84a', '#2fd27a', '#3ac8ff', '#7d8bff', '#c06bff', '#ff6fb5', '#ffffff', '#aaaaaa'];
const gc = (g) => GEAR_COL[(g - 1) % GEAR_COL.length];
const isNum = G.isNum;
const two = (n) => (n < 10 ? '0' : '') + n;
const when = (ms) => { const d = new Date(ms); return d.getDate() + '.' + two(d.getMonth() + 1) + '. ' + two(d.getHours()) + ':' + two(d.getMinutes()); };
const sp = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** A time in ms as shown: to the nearest 10 ms. */
const ms10 = (v) => String(Math.round(v / 10) * 10);
const gears = (ratios) => Object.keys(ratios || {}).map(Number).filter((g) => g >= 1 && isNum(ratios[g])).sort((a, b) => a - b);

const GO_COL = '#2fd27a';

/* ---------- Shifts ---------- */
function shiftsPage(cv, t, s) {
    const pg = s.perGear;
    G.panel(cv, t, 24, 44, 760, 468, 'Quanto demora cada passagem');
    if (!pg.length) cv.text('Ainda sem passagens medidas: acelere pelas mudanças.', 48, 140, 21, t.dim);
    else {
        const n = pg.length, ymax = Math.max(300, Math.ceil(Math.max.apply(null, pg.map((p) => p.avgMs)) / 100) * 100 + 100);
        const c = G.chart(cv, t, 40, 100, 728, 218, { padTop: 26, xMin: 0, xMax: n, xStep: n, xFmt: () => '', yMin: 0, yMax: ymax, series: [] });
        cv.text('ms', c.px - 8, c.py - 16, 14, t.dim, { align: 'right', font: 'bold' });
        const slot = c.pw / n, bw = Math.min(46, slot * 0.32);
        pg.forEach((p, i) => {
            const cx = c.px + slot * (i + 0.5);
            [[p.avgMs, t.accent, -1], [p.bestMs, GO_COL, 1]].forEach(([v, col, side]) => {
                const x0 = cx + (side < 0 ? -bw - 3 : 3), y0 = c.Y(v);
                cv.roundRect(x0, y0, bw, c.py + c.ph - y0, 4, col);
                cv.text(ms10(v), x0 + bw / 2, y0 - 6, 16, t.text, { align: 'center', font: 'num' });
            });
            cv.text(p.from + ' > ' + p.to, cx, c.py + c.ph + 22, 18, t.text, { align: 'center', font: 'bold' });
        });
        cv.roundRect(500, 76, 14, 14, 3, t.accent); cv.text('média', 520, 89, 16, t.dim);
        cv.roundRect(600, 76, 14, 14, 3, GO_COL); cv.text('melhor (10 % mais rápidas)', 620, 89, 16, t.dim);
        // the rpm drop per change
        cv.text('Queda de rotações em cada passagem', 48, 372, 14, t.dim, { font: 'bold', spacing: 0.3 });
        const dmax = Math.max.apply(null, pg.map((p) => p.avgDrop)) || 1;
        pg.forEach((p, i) => {
            const y = 386 + i * Math.min(22, 100 / n), w = 520 * p.avgDrop / dmax;
            cv.text(p.from + ' > ' + p.to, 48, y + 14, 15, t.dim);
            cv.roundRect(110, y + 2, Math.max(4, w), 14, 4, withAlpha(gc(p.to), 0.85));
            cv.text(sp(p.avgDrop) + ' rpm, ' + p.n + 'x', 120 + w, y + 14, 15, t.text);
        });
    }
    G.panel(cv, t, 800, 44, 776, 468, 'Últimas passagens (' + s.shifts.length + ')');
    const rows = s.shifts.slice(0, 8).map((x) => [when(x.at), { text: x.from + ' > ' + x.to, color: gc(x.to) }, ms10(x.ms) + ' ms',
        sp(x.rpmBefore) + ' > ' + sp(x.rpmAfter), Math.round(x.kmh || 0) + ' km/h', isNum(x.gDip) ? x.gDip.toFixed(2) + ' g' : '--']);
    G.table(cv, t, 820, 104, 740, [{ label: 'Quando', w: 150 }, { label: 'Mudança', w: 90, font: 'bold' }, { label: 'Demorou', w: 100, align: 'right' },
        { label: 'rpm', w: 190, align: 'right' }, { label: 'Velocidade', w: 110, align: 'right' }, { label: 'g mínimo', w: 100, align: 'right' }], rows,
    { rowH: 40, size: 19, empty: 'Ainda nada' });
    // counted: gear changes up while the engine pulls (more than the setting's Nm, or 0.08 g)
    cv.text('Contam as subidas em carga (mais de ' + s.minTorque + ' Nm ou 0,08 g). Tempos dos sinais do carro: uma orientação.', 820, 496, 15, t.dim);
    // Clear (pressed twice) where the page has its own buttons (GPU renderer); the ratios stay
    if (s.clear) G.button(cv, t, 1396, 54, 164, 34, 'Apagar', s.clear, { confirm: true, key: 'redline-lab-clear' });
}

/* ---------- Pull ---------- */
/**
 * The gear colours between the title's end (x0) and the panel's right edge (x1), right-aligned: 'gear 1' ...,
 * or only the numbers when that doesn't fit (an 8- or 9-speed gearbox: #300), smaller still if need be.
 */
function pullLegend(cv, t, gl, x0, x1) {
    if (!gl.length) return;
    const fit = (name, size) => {
        const ws = gl.map((g) => 22 + cv.textWidth(name(g), size) + 16);
        return { ws, total: ws.reduce((a, b) => a + b, 0) - 16 };
    };
    let name = (g) => 'mudança ' + g, size = 16, f = fit(name, size);
    if (f.total > x1 - x0) { name = (g) => String(g); f = fit(name, size); }
    if (f.total > x1 - x0) { size = 14; f = fit(name, size); }
    let x = Math.max(x0, x1 - f.total);
    gl.forEach((g, i) => {
        cv.roundRect(x, 76, 16, 16, 4, gc(g));
        cv.text(name(g), x + 22, 90, size, t.text);
        x += f.ws[i];
    });
}

function pullPage(cv, t, s) {
    const cur = s.curves, gl = Object.keys(cur).map(Number).filter((g) => cur[g].length > 1).sort((a, b) => a - b);
    const TITLE = 'Com que força o carro puxa em cada mudança';
    G.panel(cv, t, 24, 44, 1100, 468, TITLE);
    let top = 0.2; gl.forEach((g) => cur[g].forEach((p) => { top = Math.max(top, p[1]); }));
    top = Math.ceil(top * 10 + 0.5) / 10;
    // (no '1k' under the axis: it would sit on the '0.0'; the g unit above the axis, clear of the top label: #300)
    const c = G.chart(cv, t, 40, 100, 1068, 350, { padTop: 26, xMin: 1000, xMax: 7500, xStep: 1000, xFmt: (v) => (v > 1000 ? v / 1000 + 'k' : ''), xUnit: 'rpm', yMin: 0, yMax: top, yStep: top > 0.6 ? 0.2 : 0.1,
        yFmt: (v) => v.toFixed(1), series: gl.map((g) => ({ pts: cur[g], color: gc(g), width: 3 })),
        empty: 'Acelere pelas mudanças: aparece uma linha por cada uma' });
    cv.text('g', c.px - 8, c.py - 16, 14, t.dim, { align: 'right', font: 'bold' });
    pullLegend(cv, t, gl, 24 + 18 + cv.textWidth(TITLE, 26, { font: 'bold' }) + 28, 1108);
    cv.text('Linha mais alta: mais força. A linha acaba onde a caixa passou à mudança seguinte.', 48, 494, 17, t.dim);

    G.panel(cv, t, 1140, 44, 436, 468, 'Maior força');
    const rows = gl.map((g) => {
        const best = cur[g].reduce((m, p) => (p[1] > m[1] ? p : m), cur[g][0]);
        return [{ text: String(g), color: gc(g) }, best[1].toFixed(2) + ' g', sp(best[0]) + ' rpm', isNum(s.ratios[g]) ? s.ratios[g].toFixed(1) : '--'];
    });
    G.table(cv, t, 1160, 104, 396, [{ label: 'Mud.', w: 70, font: 'bold' }, { label: 'g máximo', w: 100, align: 'right' }, { label: 'Às', w: 120, align: 'right' },
        { label: 'rpm/kmh', w: 106, align: 'right' }], rows, { rowH: 40, size: 20, empty: 'Ainda nada' });
    cv.text('rpm/kmh: a relação da mudança como o', 1160, 470, 15, t.dim);
    cv.text('carro a usa (maior = mais curta)', 1160, 492, 15, t.dim);
}


/* ---------- Kickdown ---------- */
const MODE_NAME = { sport: 'Sport', comfort: 'Comfort', eco: 'Eco Pro', hybrid: 'Hybrid', other: 'Sem modo' };
const MODE_COL = { sport: '#ff5a5a', comfort: '#3ac8ff', eco: '#2fd27a', hybrid: '#c06bff', other: '#aaaaaa' };
const gearsOf = (k) => (k.kind === 'held' ? 'manteve ' + k.from : k.from + ' > ' + k.to);

function kickPage(cv, t, s) {
    const kicks = s.kicks || [], modes = byMode(kicks), est = kicks.some((k) => k.est);
    G.panel(cv, t, 24, 44, 760, 468, 'Quanto demora a reduzir com o pé a fundo');
    if (!kicks.length) {
        ['Ainda sem nenhum kickdown.', '',
            'Carregue a fundo acima de 15 km/h:', 'aparece aqui o tempo até entrar a mudança mais baixa,',
            'por modo de condução, e quando a caixa não reduziu.']
            .forEach((l, i) => cv.text(l, 48, 140 + i * 32, 21, i ? t.dim : t.text, { font: i ? 'label' : 'bold' }));
    } else {
        const done = modes.filter((m) => isNum(m.avgMs));
        const fast = done.slice().sort((a, b) => a.avgMs - b.avgMs);
        const line = fast.length > 1 ? MODE_NAME[fast[0].mode] + ' reduz em ' + fast[0].avgMs + ' ms, em média; ' + MODE_NAME[fast[fast.length - 1].mode] + ' em ' + fast[fast.length - 1].avgMs + ' ms.'
            : fast.length ? MODE_NAME[fast[0].mode] + ': ' + fast[0].avgMs + ' ms até à mudança mais baixa.' : 'Até agora a caixa manteve sempre a mudança.';
        cv.text(line, 48, 126, 20, t.text, { font: 'bold' });
        const held = kicks.filter((k) => k.kind === 'held').length;
        cv.text(kicks.length + ' kickdowns, ' + held + ' sem reduzir' + (est ? '. Medido pelo salto do binário: uma estimativa' : ''), 48, 150, 16, est ? t.warn : t.dim);
        // average and best per mode
        const n = modes.length, ymax = Math.max(400, Math.ceil(Math.max.apply(null, done.map((m) => m.avgMs).concat([0])) / 100) * 100 + 100);
        const c = G.chart(cv, t, 40, 166, 728, 180, { padTop: 22, xMin: 0, xMax: n, xStep: n, xFmt: () => '', yMin: 0, yMax: ymax, series: [] });
        cv.text('ms', c.px - 8, c.py - 12, 14, t.dim, { align: 'right', font: 'bold' });
        const slot = c.pw / n, bw = Math.min(46, slot * 0.3);
        modes.forEach((m, i) => {
            const cx = c.px + slot * (i + 0.5);
            [[m.avgMs, MODE_COL[m.mode], -1], [m.bestMs, withAlpha(MODE_COL[m.mode], 0.5), 1]].forEach(([v, col, side]) => {
                if (!isNum(v)) return;
                const x0 = cx + (side < 0 ? -bw - 3 : 3), y0 = c.Y(v);
                cv.roundRect(x0, y0, bw, c.py + c.ph - y0, 4, col);
                cv.text(ms10(v), x0 + bw / 2, y0 - 6, 15, t.text, { align: 'center', font: 'num' });
            });
            cv.text(MODE_NAME[m.mode], cx, c.py + c.ph + 20, 17, t.text, { align: 'center', font: 'bold' });
            if (m.held) cv.text(m.held + 'x manteve', cx, c.py + c.ph + 40, 14, t.warn, { align: 'center' });
        });
        cv.text('cheio: média   ténue: melhor (10 % mais rápidos)', 768, 190, 14, t.dim, { align: 'right' });
        // the newest downshift as a timeline: the kick, rpm starts to rise, the lower gear
        const k = kicks.find((x) => x.kind === 'down' && isNum(x.doneMs));
        if (k) {
            const x0 = 64, w = 680, y = 448, full = Math.max(600, Math.ceil(k.doneMs / 200) * 200 + 200), X = (ms) => x0 + w * ms / full;
            cv.text('Último: ' + (MODE_NAME[k.mode] || '') + ', ' + gearsOf(k) + ' a ' + k.kmh + ' km/h', 48, 410, 14, t.dim, { font: 'bold', spacing: 0.3 });
            cv.roundRect(x0, y - 6, w, 12, 6, withAlpha(t.track, 0.7));
            if (isNum(k.startMs)) cv.roundRect(x0, y - 6, X(k.startMs) - x0, 12, 6, withAlpha(t.warn, 0.7));
            cv.roundRect(isNum(k.startMs) ? X(k.startMs) : x0, y - 6, X(k.doneMs) - (isNum(k.startMs) ? X(k.startMs) : x0), 12, 6, MODE_COL[k.mode] || t.accent);
            [[0, 'pé a fundo'], [k.startMs, 'rotações sobem'], [k.doneMs, 'em ' + k.to + '.ª' + ': ' + ms10(k.doneMs) + ' ms']].forEach(([ms, l], i) => {
                if (!isNum(ms)) return;
                cv.fillRect(X(ms) - 1, y - 14, 3, 28, t.text);
                cv.text(l, X(ms), y + 34, 15, i === 2 ? t.text : t.dim, { align: i === 0 ? 'left' : i === 2 ? 'right' : 'center' });
            });
        }
    }
    G.panel(cv, t, 800, 44, 776, 468, 'Últimos kickdowns (' + kicks.length + ')');
    const rows = kicks.slice(0, 8).map((k) => [when(k.at), { text: MODE_NAME[k.mode || 'other'], color: MODE_COL[k.mode || 'other'] },
        { text: gearsOf(k), color: k.kind === 'held' ? t.warn : t.text }, isNum(k.startMs) ? ms10(k.startMs) + ' ms' : '--', isNum(k.doneMs) ? ms10(k.doneMs) + ' ms' : '--',
        k.kmh + ' km/h', isNum(k.gb) ? k.gb + ' °C' : '--']);
    G.table(cv, t, 820, 104, 740, [{ label: 'Quando', w: 130 }, { label: 'Modo', w: 120, font: 'bold' }, { label: 'Mudança', w: 90 }, { label: 'Sobe', w: 90, align: 'right' },
        { label: 'Entra', w: 100, align: 'right' }, { label: 'Velocidade', w: 100, align: 'right' }, { label: 'Caixa', w: 110, align: 'right' }], rows,
    { rowH: 40, size: 18, empty: 'Ainda nada' });
    cv.text('Sobe: até as rotações começarem a subir. Entra: até a mudança mais baixa estar engrenada.', 820, 496, 15, t.dim);
}

/* ---------- Cold vs hot ---------- */
const BAND_COL = { cold: '#3ac8ff', cool: '#7d8bff', warm: '#2fd27a', hot: '#ffa23a' };
const BAND_NAME = { cold: 'frio', cool: 'morno', warm: 'quente', hot: 'muito quente' };
const BAND_TXT = { cold: 'menos de 40 °C', cool: '40 a 70 °C', warm: '70 a 90 °C', hot: 'mais de 90 °C' };

function coldPage(cv, t, s) {
    const shifts = (s.shifts || []).filter((x) => isNum(x.gb) && isNum(x.ms));
    G.panel(cv, t, 24, 44, 1000, 468, 'Tempo de passagem e temperatura do óleo da caixa');
    const tmin = 0, tmax = 120, ymax = Math.max(300, Math.ceil(Math.max.apply(null, shifts.map((x) => x.ms).concat([0])) / 100) * 100 + 100);
    const c = G.chart(cv, t, 40, 100, 968, 350, { padTop: 22, xMin: tmin, xMax: tmax, xStep: 20, xUnit: '°C', yMin: 0, yMax: ymax, series: [],
        empty: shifts.length ? null : 'Ainda sem passagens com a temperatura da caixa' });
    cv.text('ms', c.px - 8, c.py - 12, 14, t.dim, { align: 'right', font: 'bold' });
    BANDS.forEach((b) => {
        const a = c.X(Math.max(tmin, b[1])), z = c.X(Math.min(tmax, b[2]));
        cv.fillRect(a, c.py, z - a, c.ph, withAlpha(BAND_COL[b[0]], 0.07));
        cv.text(BAND_NAME[b[0]], (a + z) / 2, c.py + 14, 13, withAlpha(BAND_COL[b[0]], 0.9), { align: 'center', font: 'bold', spacing: 0.3 });
    });
    const bands = byBand(shifts, 'ms');
    bands.forEach((b) => { if (isNum(b.avgMs)) { const a = c.X(Math.max(tmin, b.lo)), z = c.X(Math.min(tmax, b.hi)); cv.fillRect(a + 4, Math.round(c.Y(b.avgMs)), z - a - 8, 3, BAND_COL[b.band]); } });
    shifts.forEach((x) => { cv.circle(c.X(Math.max(tmin, Math.min(tmax, x.gb))), c.Y(x.ms), 6, withAlpha(gc(x.to), 0.85)); });
    cv.text('Cada ponto é uma subida em carga; a linha é a média da faixa. Óleo frio: mais espesso, passagens mais lentas.', 48, 496, 16, t.dim);

    G.panel(cv, t, 1040, 44, 536, 468, 'Por faixa de temperatura');
    G.readout(cv, t, 1064, 96, { label: 'óleo da caixa agora', value: s.gb, unit: '°C', size: 40, labelSize: 14 });
    const kb = byBand((s.kicks || []).filter((k) => k.kind === 'down'), 'doneMs'), warm = bands.find((b) => b.band === 'warm' && isNum(b.avgMs));
    const cold = bands.find((b) => (b.band === 'cold' || b.band === 'cool') && isNum(b.avgMs));
    const say = warm && cold ? (BAND_TXT[cold.band] + ': as passagens demoram mais ' + Math.round((cold.avgMs / warm.avgMs - 1) * 100) + ' % do que a quente.')
        : isNum(s.gb) || shifts.length ? 'Para comparar, faltam passagens noutra faixa.' : 'O carro ainda não deu a temperatura da caixa.';
    cv.text(say, 1064, 192, 17, t.text);
    const top = Math.max(300, Math.max.apply(null, bands.concat(kb).map((b) => b.avgMs || 0)));
    BANDS.forEach((b, i) => {
        const y = 230 + i * 66, u = bands[i], k = kb[i];
        cv.text(BAND_NAME[b[0]], 1064, y + 16, 15, BAND_COL[b[0]], { font: 'bold', spacing: 0.3 });
        cv.text(BAND_TXT[b[0]], 1064, y + 36, 13, t.dim);
        [[u, 'passagem', BAND_COL[b[0]], 0], [k, 'kickdown', withAlpha(BAND_COL[b[0]], 0.5), 22]].forEach(([v, l, col, dy]) => {
            const w = isNum(v.avgMs) ? Math.max(6, 250 * v.avgMs / top) : 0;
            if (w) cv.roundRect(1180, y + 4 + dy, w, 16, 4, col);
            cv.text(isNum(v.avgMs) ? ms10(v.avgMs) + ' ms ' + l + ' (' + v.n + ')' : l + ': nada', 1180 + w + 8, y + 17 + dy, 14, isNum(v.avgMs) ? t.text : t.dim);
        });
    });
}

function draw(cv, t, which, s) {
    if (which === 'pull') pullPage(cv, t, s);
    else if (which === 'kick') kickPage(cv, t, s);
    else if (which === 'cold') coldPage(cv, t, s);
    else shiftsPage(cv, t, s);
}

module.exports = { draw, gc, when, PAGES: ['Tempos', 'Força', 'Kickdown', 'Frio e quente'], WHICH: ['times', 'pull', 'kick', 'cold'] };
