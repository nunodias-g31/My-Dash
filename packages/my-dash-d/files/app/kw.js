// SPDX-FileCopyrightText: 2027 Nuno Dias
// SPDX-License-Identifier: MIT OR GPL-3.0-or-later
'use strict';
/* Os kW por cada marca, num conta-rotações de n marcas que tem de chegar a max: números redondos. */
const STEPS = [5, 10, 15, 20, 25, 30, 40, 50];
module.exports = { stepFor: (n, max) => STEPS.find((s) => s * n >= max) || Math.ceil(max / n / 10) * 10 };
