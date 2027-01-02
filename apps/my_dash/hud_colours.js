'use strict';
/**
 * As cores do HUD que acompanham a skin do painel. As skins com cores próprias têm-nas aqui; as que mudam de cor com o modo de condução, e o painel original da BMW, dão as do modo.
 *   of(painel, modo) -> { bar, text, mid, high, arrow }   parts(...) -> as partes da paleta do hud-draw.js   gauge(...) -> as três cores do nosso mostrador
 */
const RED = '#ff2a2a';
const SKIN = {
    b_msport: ['#3da8f5', '#ffffff', '#ffc21a', RED, '#ef2b3a'], b_mroad: ['#2f74ea', '#eaf2ff', '#ff8a3a', RED, '#f0323c'], b_id7: ['#d4d9e2', '#ffffff', '#ffb020', RED, '#eb3a2a'], b_neon: ['#33e6ff', '#f4e8ff', '#b84dff', '#ff48b3', '#ff48b3'], b_pocket: ['#b6e82e', '#d8ff6a', '#e6ffa0', '#ff5a2a', '#d8ff6a'],
    costa: ['#ff5c99', '#ffe9d6', '#ffb357', '#ff3030', '#59ffeb'], c_m: ['#f0f0f4', '#ffffff', '#ff7a4a', RED, '#ff3824'], c_mview: ['#ffcc1a', '#f0f2f5', '#ff8a1a', RED, '#ffcc1a'], c_vector: ['#4da8e6', '#f5f7ff', '#ffc71a', RED, '#ffc71a'], c_sport: ['#66a8ff', '#ebf2ff', '#ff9e29', RED, '#ff9e29'], c_retro: ['#47ff75', '#ffad1a', '#ffad1a', '#ff4d1f', '#47ff75'],
    carbono: ['#2fe07a', '#ffffff', '#ffe01f', RED, '#2fe07a'], hibrido: ['#29d6ff', '#ebf5ff', '#ff7524', RED, '#ff7524'],
};
const MODE = { ev: ['#2fd2c0', '#f2fffc', '#9ff6ea', RED, '#2fd2c0'], hy: ['#38a6ff', '#f2f8ff', '#ffc21a', RED, '#38a6ff'], sp: ['#ff7a3a', '#fff6f2', '#ffc21a', RED, '#ff7a3a'] };
MODE.bc = MODE.hy;
function of(panel, mode) { const c = SKIN[panel] || MODE[mode] || MODE.hy; return { bar: c[0], text: c[1], mid: c[2], high: c[3], arrow: c[4] }; }
function parts(panel, mode) { const c = of(panel, mode); return { low: c.bar, bar: c.bar, mid: c.mid, warm: c.mid, high: c.high, flash: c.high, limit: c.high, hot: c.high, text: c.text, line: c.bar, arrow: c.arrow, peak: c.text }; }
const rgb = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
/** Nas skins que mudam com o modo: null, e o mostrador segue a mistura do próprio painel. */
function gauge(panel) { const c = SKIN[panel]; if (!c) return null; const b = rgb(c[0]); return [b.map((n) => n * 0.45), b, b.map((n) => n * 0.4 + 0.6)]; }
module.exports = { of, parts, gauge, rgb, SKIN, MODE };
