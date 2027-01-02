// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2027 Nuno Dias (My Nav)
'use strict';
/**
 * As funções do Maps on cluster dentro do My Nav: o mesmo cliente dele (waze_cluster_control.js, Robert Nisipeanu) e as mesmas regras de quando cada uma se pode usar.
 *   const p = new Phone({ log, moving, onChange });  p.show(true | false)  p.row(nome)
 *   row: null (não existe aqui) ou { label, value, off, toggle, on, options, cur, pick(v), run(), stay }
 */
const { WazeClusterControl } = require('./waze_cluster_control'), { getLanguage } = require('./kit/i18n'), { WORDS } = require('./words');
const W = (en, pt) => (getLanguage() === 'pt' ? pt : en), word = (k) => WORDS[k][getLanguage() === 'pt' ? 1 : 0];
/* "Estado: aplicado" -> "aplicado" */
const tail = (s) => { const i = String(s || '').indexOf(': '); return i < 0 ? String(s || '') : s.slice(i + 2); };
const NAMES = ['phShow', 'phColours', 'phSame', 'phGuide', 'phCard', 'phCardSize', 'phExample', 'phHudSize', 'phHudMove', 'phHudKeep', 'phMap', 'phCp', 'phAa', 'phZoom', 'phAaCard', 'phWifi', 'phLayouts', 'phRestart', 'phCapture', 'phNone'];
class Phone {
    constructor(o) { this.moving = o.moving || (() => false); this.c = new WazeClusterControl(Object.assign({ log: o.log }, o.paths)); if (o.onChange) this.c.on('change', o.onChange); this.open = false; }
    show(on) { if (on === this.open) return; this.open = on; if (on) this.c.open(); else this.c.close(); }
    up() { return this.c.render.connected() || this.c.connectedPatch(); }
    /* uma mudança que mexe no telemóvel ou reinicia: só parado, e só depois de confirmada */
    sure(label, value, can, list) { const ok = can && !this.moving(); return { label, value, off: !ok, options: ok ? [['', word('cancel')]].concat(list.map((l) => [l[0], l[1]])) : null, cur: '', pick: (v) => { const l = list.find((q) => q[0] === v); if (l) l[2](); } }; }
    row(k) {
        const c = this.c, up = this.up();
        if (k === 'phNone') return up ? null : { label: word('phoneNone'), value: word('phoneHint'), off: true };
        if (!up) return null;
        switch (k) {
        case 'phShow': { const s = c.shownOn(), o = [['cluster', W('Cluster', 'Painel')], ['hud', 'HUD'], ['both', W('Cluster and HUD', 'Painel e HUD')], ['off', W('Off', 'Desligado')]]; return s === null ? null : { label: W("Show the phone's map on", 'Mapa do telemóvel em'), value: (o.find((q) => q[0] === s) || ['', s])[1], off: !c.canChooseShownOn(), options: o, cur: s, pick: (v) => c.showOn(v) }; }
        case 'phColours': { const s = c.mapColours(), o = [['auto', W('With the car', 'As do carro')], ['day', W('Day', 'De dia')], ['night', W('Night', 'De noite')]]; return s === null ? null : { label: W('Map colours (CarPlay)', 'Cores do mapa (CarPlay)'), value: (o.find((q) => q[0] === s) || ['', s])[1], options: o, cur: s, pick: (v) => c.setMapColours(v) }; }
        case 'phSame': { const s = c.sameView(); return s === null ? null : { label: W('Apple Maps: same view on both', 'Apple Maps: a mesma vista nos dois'), value: c.sameViewDroppedText(), toggle: true, on: s, run: () => c.toggleSameView() }; }
        case 'phGuide': { const s = c.hideGuidance(); return s === null ? null : { label: W("Hide BMW's turn box", 'Esconder a manobra da BMW'), toggle: true, on: s, off: !c.canToggleGuidance(), run: () => c.toggleGuidance() }; }
        case 'phCard': { const s = c.turnCard(), o = [['off', W('Off', 'Desligado')], ['top', W('At the top', 'Em cima')], ['bottom', W('Below the arrow', 'Por baixo da seta')]].concat(c.hasPhoneCard() ? [['phone', W('From the map app', 'Da app de mapas')]] : []); return s === null ? null : { label: W("Small map's own turn card", 'Cartão do mapa pequeno'), value: (o.find((q) => q[0] === s) || ['', s])[1] + (c.turnCardHint() ? ' · ' + c.turnCardHint() : ''), off: !c.canSetTurnCard(), options: o, cur: s, pick: (v) => c.setTurnCard(v) }; }
        case 'phCardSize': { const n = c.turnCardSizeStep(); return n === null || !c.canSetTurnCardSize() ? null : { label: W("Small map's card: size", 'Cartão do mapa pequeno: tamanho'), value: tail(c.turnCardSizeText()), options: Array.from({ length: 16 }, (_, i) => [i, 75 + i * 5 + ' %']), cur: n, pick: (v) => c.setTurnCardSizeStep(v) }; }
        case 'phExample': return c.canShowTurnCardExample() ? { label: W('Show an example card (10 s)', 'Mostrar um cartão de exemplo (10 s)'), run: () => c.showTurnCardExample() } : null;
        case 'phHudSize': { const n = c.hudSizeStep(); return n === null || !c.hudOn() ? null : { label: W('HUD map: size', 'Mapa no HUD: tamanho'), value: tail(c.hudSizeText()), off: !c.canChangeHudSize(), options: Array.from({ length: 12 }, (_, i) => [i, c._hudMinPct() + i * 5 + ' %']), cur: n, pick: (v) => c.setHudSizeStep(v) }; }
        case 'phHudMove': return !c.hudOn() || !c.hudOffset() ? null : { label: W('HUD map: place', 'Mapa no HUD: lugar'), value: tail(c.hudPositionText()), off: !c.canChangeHudSize(), stay: true, options: [['left', W('Left', 'Esquerda')], ['right', W('Right', 'Direita')], ['up', W('Up', 'Cima')], ['down', W('Down', 'Baixo')], ['centre', W('Centre', 'Centro')]], cur: null, pick: (v) => (v === 'centre' ? c.centreHud() : c.moveHud(v)) };
        case 'phHudKeep': { const s = c.hudKeepShown(); return s === null || !c.hudOn() ? null : { label: W("HUD map over BMW's pop-ups", 'Mapa no HUD por cima dos avisos da BMW'), toggle: true, on: s, off: !c.canKeepHud(), run: () => c.toggleHudKeep() }; }
        case 'phMap': return { label: W('Map on the cluster', 'Mapa no painel'), value: tail(c.mapText()).replace(/\bmap$/, W('map', 'o mapa')), info: true };
        case 'phCp': return this.sure('CarPlay', tail(c.statusText()), c.canEnable() || c.canDisable(), [].concat(c.canEnable() ? [['patch', word('confirmPatch'), () => c.enableMap()]] : [], c.canDisable() ? [['remove', word('confirmRemove'), () => c.disableMap()]] : []));
        case 'phAa': return this.sure('Android Auto', tail(c.aaStatusText()), c.canEnableAa() || c.canDisableAa(), [].concat(c.canEnableAa() ? [['patch', word('confirmPatch'), () => c.enableAa()]] : [], c.canDisableAa() ? [['remove', word('confirmRemove'), () => c.disableAa()]] : []));
        case 'phZoom': { const n = c.zoomStep(), N = c.zoomSteps(), d = c._densities(); return n === null || !c.aaSettingsAvailable() ? null : { label: 'Android Auto: zoom', value: tail(c.zoomText()), off: !c.canZoom(), options: Array.from({ length: N + 1 }, (_, i) => [i, d[0] + i * d[2] + ' dpi']), cur: n, pick: (v) => c.setZoomStep(v) }; }
        case 'phAaCard': return c.aaSettingsAvailable() ? { label: W("Android Auto: hide the phone's card", 'Android Auto: esconder o cartão do telemóvel'), toggle: true, on: c.cardHidden(), off: !c.canToggleCard(), run: () => c.toggleCard() } : null;
        case 'phWifi': return c.wifiText() ? { label: 'CarPlay Wi-Fi', value: tail(c.wifiText()) + (c.wifiHint() ? ' · ' + c.wifiHint() : ''), info: true } : null;
        case 'phLayouts': return c.layoutsPendingText() ? { label: W('Large map shape', 'Forma do mapa grande'), value: tail(c.layoutsPendingText()), info: true } : null;
        case 'phRestart': return c.restartNeeded() || c.restartText() ? this.sure(W('Restart the head unit', 'Reiniciar a unidade'), tail(c.restartText()), c.canRestart(), [['go', word('confirmRestart'), () => c.requestRestart()]]) : null;
        case 'phCapture': return c.connectedPatch() ? { label: c.captureButtonText(), value: tail(c.captureText()), off: !c.canCapture(), run: () => c.capture() } : null;
        default: return null;
        }
    }
}
module.exports = { Phone, NAMES };
