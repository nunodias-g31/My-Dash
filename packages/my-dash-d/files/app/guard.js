'use strict';
/**
 * Quando se pode desenhar no painel. O painel não gosta de camadas novas enquanto arranca ou desliga (o motor gráfico
 * conta isso como falha e pode desligar-se), por isso, com o estado do veículo da BMW:
 *   - nada de novo com o carro desligado (5 ou menos), a preparar (8) ou a terminar (12), ou num estado desconhecido;
 *   - o que está no ecrã sai em 12 e em 5 ou menos;
 *   - e só dois minutos depois de a unidade ligar.
 * Regras de cauliflowermossgrape (Redline), bimmer-lab (vehicle_state.js) e Paget96 (os dois minutos), licença MIT / GPL: só factos.
 */
const AFTER_BOOT_S = 120;
class Guard {
    constructor(uptime) { this.uptime = uptime; this.state = undefined; this.known = null; }
    feed(n, known) { this.known = known; if (typeof n === 'number') this.state = n; }
    drop() { return typeof this.state === 'number' && (this.state <= 5 || this.state === 12); }
    hold() { return this.known === false || this.drop() || this.state === 8 || this.uptime() < AFTER_BOOT_S; }
    why() { return this.known === false ? 'estado do carro desconhecido' : this.drop() ? 'carro desligado' : this.state === 8 ? 'carro a preparar' : this.uptime() < AFTER_BOOT_S ? 'a aguardar o arranque' : ''; }
}
module.exports = { Guard, AFTER_BOOT_S };
