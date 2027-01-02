// SPDX-License-Identifier: GPL-3.0-or-later
'use strict';
/**
 * A conversa entre a app e o serviço my-dash-d, por /run/my-dash-d/ctl.sock: uma linha de JSON por mensagem. A ideia de ter o motor num serviço da unidade central, e a
 * app só como comando dele, é do BCS CLUSTER (bcs-cluster-d, BCS Automotive Solutions, GPL-3.0-or-later); o código daqui é nosso.
 *   da app       hello { version, vals }   vals { vals }   open   do { fn, a }   feed { iface, inst, f, v }   rpcr { id, v | err }   rpce { id, v }   ping
 *   do serviço   hello { proto, version, seeded, mine }   vals { vals }   view { v }   need { list }   rpc { id, op, ... }   pong
 */
const SOCK = process.env.MY_DASH_D_SOCK || '/run/my-dash-d/ctl.sock', HOME = process.env.MY_DASH_D_HOME || '/var/opt/my-dash-d/current/component.json', MAX = 4 * 1048576;
function lines(sock, take) {
    let buf = ''; sock.setEncoding('utf8');
    sock.on('data', (d) => { buf += d; if (buf.length > MAX) { sock.destroy(); return; } let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); let m = null; try { m = JSON.parse(l); } catch (e) { continue; } if (m && typeof m === 'object') take(m); } });
}
/* tempo que não salta com o relógio do carro */
const up = () => { const t = process.hrtime(); return t[0] * 1000 + t[1] / 1e6; };
/* o que a app pode pedir ao motor */
const ASKS = ['preview', 'clear', 'forget', 'setSlot'];
module.exports = { SOCK, HOME, lines, up, ASKS, PROTO: 1 };
