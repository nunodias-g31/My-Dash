// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * O compasso de tudo o que se mexe, decidido num só sítio (main.js pump) e igual para o painel, os temas CT e as imagens do HUD: 0 = 60 passos por segundo,
 * 1 = 30, 2 = 20. Sem isto, com a unidade central ocupada, o painel abrandava e o HUD continuava a gastar o que faltava.
 *   skip('hud') -> true quando este passo de 60 é para saltar
 */
const n = {};
module.exports = { level: 0, skip(k) { if (!this.level) return false; n[k] = (n[k] || 0) + 1; return n[k] % (this.level + 1) !== 0; } };
