// SPDX-License-Identifier: GPL-3.0-only
// Copyright (C) 2026 Hyperionism (ID7 Cockpit+ Contributors)
'use strict';

/*
 * O menu do My Nav no ecrã central, com o aspeto do My Dash: separadores em cima, as opções à esquerda e a pré-visualização à direita.
 * O comando, o toque, a fila de opções e as pré-visualizações são os do Cockpit+ (cockpit_menu.js); mudou o desenho, os separadores passaram a fazer parte da fila,
 * e juntaram-se a página do telemóvel (phone.js, do Maps on cluster) e o lugar de cada texto e ícone (place.js).
 */
// Strict Node 8.16.2 (ES2017): no optional chaining, no ??, no parameterless catch.
const { Canvas } = require('./kit/canvas');
const { t, getLanguage } = require('./kit/i18n');
const studioAssets = require('./studio_assets');
const hudMapLayout = require('./hud_map_layout');
const Look = require('./look'), Place = require('./place'), { WORDS, ABOUT } = require('./words');
const W = 1280, H = 416, COUNT = 5;

const pages = {
    nav: 'phShow mapHostMode withDash mapBezelFeather mapBezelFeatherCustomPx mapInset nativeMapZoom assistYield clusterPause callsHudOnly mClusterMode mClusterSportPolicy phColours phSame phGuide phNone',
    guide: 'clusterTurnCard turnCardTriggerM turnCardScale turnCardPlate turnCardAlign clusterEtaPill etaPillScale etaPillPlate phCard phCardSize phExample amapLaneOutput clusterCidLaneScale cidJunctionCluster',
    cluster: 'clusterSpeedOverlay speedFontStyle speedScale speedPlate speedDisplayOffset ' +
        'widgetMedia mediaBackdrop mediaShowAlbum widgetTrip tripArcTheme widgetTpms bcDefaultPage ' +
        'gearDisplay brakeIndicator cabinTempDisplay hvSocGauge iceChargeBar cornerLeftDisplay cornerRightDisplay ' +
        'belowSpeedLine1 belowSpeedLine2 belowSpeedPlate',
    hud: 'hudNavMode withDashHud hudMapMode hudMapSize hudMapZoom hudMapAnchor hudMapPureFilter hudMapNavOverlay hudMapLayout phHudSize phHudMove phHudKeep hudLayoutProfile hudShowRoad hudShowTurn hudJunctionMode hudJunctionTriggerM ' +
        'hudShowLanes hudHeadway hudShowVitals hudLine1 hudLine2 hudLine3 hudPauseInSport hudCalib scene',
    phone: 'phNone phMap phCp phAa phZoom phAaCard phWifi phLayouts phRestart phCapture',
    layout: 'part xAxis yAxis zAxis posStep reset resetAll',
    system: 'enabled displayTarget uiLanguage theme vehicle driverProfileOwn smartAlerts unitSystem tempUnit fuelEffUnit evEffUnit pressUnit coldOilC oilWarnC coolantWarnC gearboxWarnC bmwViews about classicMenu',
    diagnostics: 'record exportLogs stopExport read details alerts',
    clusterPause: 'clusterPauseInSport clusterPauseSportPlus clusterPauseComfortPlus clusterPauseEcoPro',
    hudCalib: 'calibBox calibDemo calibPhoneQr', sensors: 'sensorPower sensorTemps sensorChassis sensorAux sensorNav read', about: 'aboutRead',
};
const TABS = ['nav', 'guide', 'cluster', 'hud', 'phone', 'layout', 'system', 'diagnostics'], PARENT = { clusterPause: 'nav', hudCalib: 'hud', sensors: 'diagnostics', about: 'system' }, FROM = { sensors: 'details' };
const FORK = { hudMapZoom: 1, hudMapAnchor: 1, hudMapPureFilter: 1, nativeMapZoom: 1 };      // (só com o serviço de mapa do Cockpit+)

const scenes = ['ordinary', 'junction', 'highway', 'lanes'];
function word(key) { const e = WORDS[key]; return e ? e[getLanguage() === 'pt' ? 1 : 0] : String(key); }

function fitPage(cv) {
    const extra = (cv && typeof cv.extra === 'number' && cv.extra > 0) ? cv.extra : 0;
    const topY = cv.chrome ? 38 : 0;
    const effH = (520 - topY) + extra;
    const scale = Math.min(1600 / W, effH / H);
    const ox = (1600 - W * scale) / 2;
    const oy = topY + Math.max(0, (effH - H * scale) / 2);
    function points(list) { return list.map(p => [ox + p[0] * scale, oy + p[1] * scale]); }
    return {
        ox, oy, scale,
        clear: c => cv.clear(c),
        text: (str, x, y, size, c, o) => cv.text(str, Math.round(ox + x * scale), Math.round(oy + y * scale), Math.round(size * scale), c, o),
        textWidth: (str, size, o) => cv.textWidth(str, Math.round(size * scale), o) / scale,
        line: (x, y, u, v, w, c) => cv.line(ox + x * scale, oy + y * scale, ox + u * scale, oy + v * scale, w * scale, c),
        polyline: (list, w, c) => cv.polyline(points(list), w * scale, c),
        quad: (list, c) => cv.quad(points(list), c),
        arc: (x, y, a, b, start, end, c) => cv.arc(ox + x * scale, oy + y * scale, a * scale, b * scale, start, end, c),
        circle: (x, y, r, c) => cv.circle(ox + x * scale, oy + y * scale, r * scale, c),
        roundRect: (x, y, w, h, r, c) => cv.roundRect(ox + x * scale, oy + y * scale, w * scale, h * scale, r * scale, c),
        strokeRoundRect: (x, y, w, h, r, l, c) => cv.strokeRoundRect(ox + x * scale, oy + y * scale, w * scale, h * scale, r * scale, l * scale, c),
        fillRect: (x, y, w, h, c) => cv.fillRect(ox + x * scale, oy + y * scale, w * scale, h * scale, c),
        rampRect: (x, y, w, h, r, c) => cv.rampRect(ox + x * scale, oy + y * scale, w * scale, h * scale, r * scale, c),
        image: (asset, x, y, w, h) => {
            if (!asset) return;
            const dx = ox + x * scale, dy = oy + y * scale, dw = w * scale, dh = h * scale;
            if (typeof cv.image === 'function') cv.image(asset.id, dx, dy, dw, dh);
            else if (typeof cv.drawImage === 'function' && asset.data) cv.drawImage(asset.data, asset.w, asset.h, dx, dy, dw, dh, asset.blend);
        },
        target: (x, y, w, h, fn, key) => cv.target(ox + x * scale, oy + y * scale, w * scale, h * scale, fn, key, 6),
    };
}

function createMenu(ctx, actions) {
    const { ui, settings } = ctx;
    const hideBarBtn = typeof ctx.hideButton === 'function'
        ? (id) => ctx.hideButton(id)
        : (ctx.display && typeof ctx.display.hideButton === 'function' ? (id) => ctx.display.hideButton(id) : null);
    if (hideBarBtn) ['ST_PREV', 'ST_NEXT', 'ST_OK', 'ST_BACK'].forEach(hideBarBtn);
    let shown = false, focus = true, covered = false, asleep = false, stopped = false, editing = false, diagOn = false;
    let page = 'nav', index = 0, tab = -1, part = 'turn', note = '', scene = 0, surface = null, dirty = true, pending = false, visEpoch = 0;
    let language, generation = 0, nextSample = 0, telemetry, reading = false;
    let lastSnapshot = '', choice = null, axis = '', qr = null, bridge = null;
    let bridgeDropTimer = null, knobTimer = null, knobDelta = 0, fallbackDone = false;
    let renderdPrev, inputSource = '';

    const FALLBACK_OTHER_SCREENS = ['SETTINGS', 'MAIN', 'GENERAL', 'UNITS', 'ALERTS', 'CLUSTER', 'COCKPIT_NAV', 'LAYOUT_POS', 'HUD', 'HUD_CALIB', 'DIAG'];
    function isCovered() {
        const d = ctx.display;
        if (d && typeof d._otherScreenVisible === 'function') return Boolean(d._otherScreenVisible());
        if (!ui || typeof ui.isVisible !== 'function') return false;
        if (ui.isVisible('SETTINGS')) return true;
        const list = (ctx.spec && Array.isArray(ctx.spec.screens) && ctx.spec.screens.length)
            ? ctx.spec.screens.map(s => s && s.name).filter(n => n && n !== 'STUDIO')
            : FALLBACK_OTHER_SCREENS;
        for (let i = 0; i < list.length; i++) {
            if (ui.isVisible(list[i])) return true;
        }
        return false;
    }

    function resetRenderdCcu() { renderdPrev = undefined; inputSource = ''; clearKnob(); }

    function handleCcuPacket(v, prevRef, fromRenderd) {
        if (!v) return prevRef;
        const n = v.frontRotaryEncoderOperation;
        if (!Number.isInteger(n) || n < 0 || n > 65535) return prevRef;
        const pb = v.frontRotaryEncoderPushButton, def = v.frontRotaryEncoderDeflection;
        const pressed = pb === 1 || pb === 2 || /^DREHGEBER_(KURZ|LANG)_GEDRUECKT$/.test(pb);
        let dir = '';
        ['NORD', 'OST', 'SUED', 'WEST'].forEach((name, j) => {
            if (def === 1 + j * 3 || def === 2 + j * 3 || (String(def).indexOf(name + '_') === 0 &&
                /_(KURZ|LANG)_GEDRUECKT$/.test(def))) dir = name;
        });
        const old = prevRef;
        const nextPrev = { n, pressed, dir };
        if (!old) return nextPrev;
        const delta = ((n - old.n + 32768) & 65535) - 32768;
        if (pb === 15 && def === 15) return nextPrev;
        if (pressed && !old.pressed) {
            flushKnob();
            go(tab >= 0 ? 'tab-' + TABS[tab] : keys()[index]);
        } else if (dir && dir !== old.dir) {
            if (dir === 'OST') { flushKnob(); go(tab >= 0 ? 'tab-' + TABS[tab] : keys()[index]); }
            else if (dir === 'WEST' && fromRenderd) { flushKnob(); go('back'); }
            else if (dir === 'NORD' || dir === 'SUED') move(dir === 'NORD' ? -1 : 1);
        } else if (delta && Math.abs(delta) <= 64) {
            queueKnob(Math.sign(delta) * Math.min(5, Math.abs(delta)));
        }
        return nextPrev;
    }

    if (ctx.controller && typeof ctx.controller.onInput === 'function') {
        ctx.controller.onInput((v) => {
            const d = ctx.display;
            if (!active() || (d && d.own && !d.own()) || (d && typeof d._shown === 'function' && !d._shown())) {
                resetRenderdCcu();
                return;
            }
            if (inputSource && inputSource !== 'renderd') clearKnob();
            inputSource = 'renderd';
            renderdPrev = handleCcuPacket(v, renderdPrev, true);
        });
    }

    function wantsBridge() {
        const d = ctx.display;
        return active() && ctx.signals && ctx.signals.watch && d && d.own && d.own() &&
            d.active('STUDIO') && d.gpu && d.gpu.info && d.gpu.info.controller === false;
    }

    function clearKnob() {
        if (knobTimer) { clearTimeout(knobTimer); knobTimer = null; }
        knobDelta = 0;
    }

    function teardownBridge() {
        clearKnob();
        if (bridgeDropTimer) { clearTimeout(bridgeDropTimer); bridgeDropTimer = null; }
        if (!bridge) return;
        const old = bridge;
        bridge = null;
        if (old && old.sub) old.sub.shutdown();
    }

    function syncController(immediateDrop) {
        if (!wantsBridge()) {
            if (immediateDrop || !active()) clearKnob();
            if (bridge) {
                clearKnob();
                if (bridge.reset) bridge.reset();
            }
            if (!bridge) return;
            if (immediateDrop || !shown || asleep || !focus || covered) {
                teardownBridge();
                return;
            }
            // Debounce transient display.active/onScreen flicker so FrontCCU stays consistent
            if (!bridgeDropTimer) {
                bridgeDropTimer = setTimeout(() => {
                    bridgeDropTimer = null;
                    if (!wantsBridge()) teardownBridge();
                }, 400);
                if (bridgeDropTimer && typeof bridgeDropTimer.unref === 'function') bridgeDropTimer.unref();
            }
            return;
        }
        if (bridgeDropTimer) { clearTimeout(bridgeDropTimer); bridgeDropTimer = null; }
        if (bridge) return;
        const owner = bridge = {};
        let prev;
        owner.reset = () => { prev = undefined; };
        function receive(v) {
            if (owner !== bridge || !v) return;
            if (!wantsBridge()) { prev = undefined; clearKnob(); return; }
            if (inputSource && inputSource !== 'bridge') clearKnob();
            inputSource = 'bridge';
            prev = handleCcuPacket(v, prev, false);
        }
        ctx.signals.watch('de.bmw.infotainment.controlelements.FrontCCU', '1',
            { statusRotaryEncoderState: receive }, ctx.log).then(sub => {
            if (bridge !== owner) sub.shutdown();
            else owner.sub = sub;
        }).catch(err => ctx.log.warn('Menu controller: ' + err));
    }

    function flushKnob() {
        if (knobTimer) { clearTimeout(knobTimer); knobTimer = null; }
        if (knobDelta) { const d = knobDelta; knobDelta = 0; move(d); }
    }

    function queueKnob(delta) {
        if (!active()) return;
        knobDelta += delta;
        if (knobTimer) return;
        // Apply immediately on first turn, coalesce rapid burst ticks over 40ms
        const first = knobDelta;
        knobDelta = 0;
        move(first);
        knobTimer = setTimeout(() => {
            knobTimer = null;
            if (knobDelta && active()) {
                const rem = knobDelta;
                knobDelta = 0;
                move(rem);
            }
        }, 40);
        if (knobTimer && typeof knobTimer.unref === 'function') knobTimer.unref();
    }

    function snapshot(view) {
        const data = {};
        if (view === 'system') {
            ['enabled', 'displayTarget', 'vehicle', 'uiLanguage', 'unitSystem'].forEach(k => {
                data[k] = [t(settings.item(k).label), k === 'enabled' ? word(settings.get(k) ? 'on' : 'off') : t(settings.display(k))];
            });
        } else if (view === 'diagnostics') {
            const mem = process.memoryUsage(), mb = bytes => Math.round(bytes / 1048576);
            data.rss = mb(mem.rss); data.heap = mb(mem.heapUsed); data.external = mb(mem.external);
            const st = actions.recording();
            data.active = st.active;
            data.hasTrace = Boolean(st.hasTrace || st.active);
            data.recovered = Boolean(st.recovered);
            data.totalElapsedSec = st.totalElapsedSec || 0;
            const ex = st.exportState || {};
            data.busy = !!ex.busy; data.failed = !!ex.error;
            data.url = !st.active && ex.active && !ex.busy && !ex.error ? ex.url : '';
            data.archive = ex.archiveName || '';
            data.kb = Math.ceil((ex.archiveSize || 0) / 1024);
            data.localTime = ex.localTime || '';
            data.durationSec = ex.durationSec || 0;
            data.version = ex.version || ((ctx.spec && ctx.spec.version) ? ('v' + ctx.spec.version) : '');
            data.remainMin = ex.expiresAt ? Math.max(1, Math.ceil((ex.expiresAt - Date.now()) / 60000)) : 0;
            data.log = st.active ? Math.ceil(st.remainSec / 60) + ' ' + word('minUnit') : word('off');
            const v = telemetry || {};
            data.temps = [v.oilTempC, v.coolantTempC, v.gearboxOilC].map(n => Number.isFinite(n) ? Math.round(n) : '--').join(' / ') + ' C';
            data.read = reading ? t('Reading UDS...') : '--';
        } else if (view === 'sensors') {
            data.groups = typeof actions.sensors === 'function' ? (actions.sensors() || {}) : {};
            data.read = reading ? t('Reading UDS...') : '--';
        } else if (view === 'hudCalib') {
            const hc = typeof actions.hudCalib === 'function' ? (actions.hudCalib() || {}) : {};
            const phone = hc.phone || {};
            data.boxSec = hc.boxSec || 0;
            data.demoSec = hc.demoSec || 0;
            data.phoneActive = !!(phone.active || phone.pending);
            data.phonePending = !!phone.pending;
            data.phoneError = phone.error || '';
            data.url = phone.active && phone.url ? phone.url : '';
            data.shortUrl = data.url ? data.url.split('?')[0] : '';
            data.remainSec = phone.remainSec || 0;
        } else if (view === 'about') data.version = (ctx.spec && ctx.spec.version) ? ('v' + ctx.spec.version) : '';
        return data;
    }

    function active() { return shown && focus && !asleep && !covered; }
    function targetKey() {
        const k = String(settings.get('posTarget') || '');
        return actions.targets[k] ? k : 'turn_card';
    }
    function target() { return actions.targets[targetKey()] || actions.targets.turn_card; }

    const r0 = {}; let lastNeedsBack = false;
    function needsBackRow() {
        const d = ctx.display;
        return Boolean(PARENT[page] && !choice && d && d.gpu && d.gpu.info && d.gpu.info.controller === false);
    }

    function keys() {
        if (choice) return choice.options.map((v, i) => 'option' + i);
        const list = pages[page].split(' ').filter(k => {
            if (/^ph[A-Z]/.test(k)) return !!phRow(k) && !(page === 'hud' && settings.get('hudNavMode') === 'map_projection');
            if (FORK[k] && actions.fork && !actions.fork()) return false;
            if (k === 'mapInset') return settings.get('mapHostMode') === 'fullview_dials' && !(actions.masked && actions.masked());
            if (/^mapBezel/.test(k)) return settings.get('mapHostMode') === 'fullview_dials' && (k === 'mapBezelFeather' || settings.get('mapBezelFeather') === 'custom');
            if (k === 'bmwViews') return views().length > 0;
            if (k === 'aboutRead') return false;
            if (k === 'stopExport') {
                const ex = actions.recording().exportState;
                return ex && (ex.active || ex.busy);
            }
            if (k === 'mClusterSportPolicy' && (!settings.get('mClusterMode') || settings.get(k) !== 'yield_panel')) return false;
            if (page === 'hud') {
                const hMode = settings.get('hudNavMode') || 'own_nav_minimap';
                if (k === 'hudMapLayout' && (hMode !== 'map_projection' || settings.get('hudMapNavOverlay') === false)) return false;
                if (hMode !== 'map_projection' && /^(hudMapMode|hudMapSize|hudMapZoom|hudMapAnchor|hudMapPureFilter|hudMapNavOverlay)$/.test(k)) return false;
                if (hMode === 'map_projection' && /^(hudLayoutProfile|hudJunctionMode|hudJunctionTriggerM)$/.test(k)) return false;
                if (hMode === 'yield_route' && /^(scene|hudLayoutProfile|hudShowLanes|hudShowRoad|hudShowTurn|hudJunctionMode|hudJunctionTriggerM)$/.test(k)) return false;
            }
            return true;
        });
        if (needsBackRow() || page === 'about') list.push('rowBack');
        return list;
    }
    const phRow = (k) => (actions.phone ? actions.phone.row(k) : null);
    /* as vistas da BMW que não conhecemos: as de agora, e as que o condutor já disse serem normais */
    function views() { const ok = settings.get('bmwOk') || {}, l = (actions.views ? actions.views() : []).filter((v) => !v.alert).map((v) => [v.id, false]); Object.keys(ok).forEach((id) => { if (ok[id]) l.push([Number(id), true]); }); return l; }
    /* o lugar e o tamanho da peça escolhida */
    function shift(dx, dy, dz) {
        const all = settings.get('place') || {}, p = Place.BY[part], q = Object.assign({ x: 0, y: 0, z: 100 }, all[part]), st = Number(settings.get('posStep')) || 10, lim = Place.LIMIT, cl = (v, l) => Math.max(l[0], Math.min(l[1], v));
        q.x = cl(q.x + dx * st, lim[p.target][0]); q.y = cl(q.y + dy * st, lim[p.target][1]); q.z = cl(q.z + dz * 5, lim.z); const next = Object.assign({}, all, { [part]: q });
        const was = rectOf(all, part), now = rectOf(next, part); if (Place.bad(now, p.target) && !Place.bad(was, p.target)) { note = getLanguage() === 'pt' ? 'Aí não pode ser: é o lugar de uma indicação da BMW' : 'Not there: BMW shows something in that place'; return; }
        note = ''; if (!q.x && !q.y && q.z === 100) delete next[part]; settings.set('place', next);
    }
    function rectOf(all, id) { const p = Place.BY[id], own = actions.spot ? actions.spot(p.of || id) : null, base = Place.home(id, own); let r = base; if (p.of) r = Place.moved(r, Place.read(all, p.of), Place.BY[p.of].c, p.target); return Place.moved(r, Place.read(all, id), p.c, p.target); }

    function sync(immediateDrop) {
        syncController(immediateDrop);
        if (!active()) resetRenderdCcu();
        if (!active() || !stopped) {
            axis = '';
            if (page === 'layout' && choice) { index = choice.parent; choice = null; }
        }
        if (!active() || (page !== 'diagnostics' && page !== 'hudCalib' && page !== 'about')) qr = null;
        const next = active() && stopped && page === 'layout';
        if (editing !== next) { editing = next; actions.editing(next); }
        const nextDiag = active() && (page === 'diagnostics' || page === 'sensors');
        if (diagOn !== nextDiag) {
            diagOn = nextDiag;
            if (typeof actions.diagActive === 'function') actions.diagActive(nextDiag);
        }
    }

    function refresh() {
        dirty = true;
        if (!active() || pending) return;
        pending = true;
        setImmediate(() => {
            pending = false;
            if (!active() || !dirty) return;
            dirty = false;
            try { paint(); } catch (err) { fail(err); }
        });
    }

    function fail(err) {
        ctx.log.warn('Graphical menu: ' + err);
        if (shown && !fallbackDone) {
            fallbackDone = true;
            visible(false);
            if (ui && typeof ui.open === 'function') ui.open('MAIN');
        }
    }

    function releaseStudioLastPx(expectedVisEpoch) {
        if (shown) return;
        if (expectedVisEpoch !== undefined && visEpoch !== expectedVisEpoch) return;
        const st = ui && ui._img && ui._img.STUDIO_GFX;
        if (!st) return;
        if (st.busy) {
            const closeVisEpoch = visEpoch;
            Promise.resolve(st.busy).then(() => {
                if (shown || visEpoch !== closeVisEpoch) return;
                const cur = ui && ui._img && ui._img.STUDIO_GFX;
                if (!cur) return;
                if (cur.busy) { releaseStudioLastPx(closeVisEpoch); return; }
                if (cur.lastPx) cur.lastPx = null;
            }, () => {});
            return;
        }
        if (st.lastPx) st.lastPx = null;
    }

    function visible(on) {
        shown = on;
        visEpoch++;
        lastSnapshot = ''; nextSample = 0; telemetry = null;
        focus = true;
        covered = on ? isCovered() : false;
        generation++;
        if (!on) {
            resetRenderdCcu();
            surface = null; choice = null; axis = ''; qr = null;
            page = 'nav'; index = 0; tab = -1; note = '';
            if (actions.phone) actions.phone.show(false);
            studioAssets.releaseAssets();
            releaseStudioLastPx(visEpoch);
        }
        if (on && actions.phone) actions.phone.show(true);
        sync(!on); refresh();
    }

    function update(model) {
        const v = model.telemetry || {};
        if (shown) telemetry = v;
        syncController(false);
        const curNeedsBack = needsBackRow();
        const backChanged = curNeedsBack !== lastNeedsBack;
        if (backChanged) {
            lastNeedsBack = curNeedsBack;
            const maxIdx = Math.max(0, keys().length - 1);
            if (index > maxIdx) index = maxIdx;
            lastSnapshot = '';
            generation++;
        }
        const sleep = !!(v.carLocked || v.huPowerOff);
        const stationary = v.speedKmh === 0 && !v.demo;
        if (active() && !sleep && (page === 'diagnostics' || page === 'hudCalib' || page === 'sensors') && Date.now() >= nextSample) {
            nextSample = Date.now() + 1000;
            refresh();
        }
        if (!backChanged && asleep === sleep && stopped === stationary && language === getLanguage()) return;
        if (asleep !== sleep) lastSnapshot = '';
        asleep = sleep; stopped = stationary; language = getLanguage();
        sync(sleep); refresh();
    }

    function go(key) {
        if (!active() || !key) return;
        if (key.slice(0, 4) === 'tab-') { page = key.slice(4); index = 0; choice = null; axis = ''; note = ''; tab = TABS.indexOf(page); generation++; sync(false); refresh(); return; }
        tab = -1;
        if (key === 'rowBack') key = 'back';
        if (pages[key]) { choice = null; axis = ''; }
        if (choice) {
            if (key !== 'back') {
                const optIdx = keys().indexOf(key);
                const pick = optIdx >= 0 ? choice.options[optIdx] : null;
                if (pick && (page !== 'layout' || stopped)) {
                    if (choice.pick) { choice.pick(pick[0]); if (choice.stay) { index = optIdx; generation++; refresh(); return; } }
                    else if (choice.key === 'scene') scene = pick[0];
                    else settings.set(choice.key, pick[0]);
                }
            }
            index = choice.parent; choice = null;
            generation++; sync(false); refresh(); return;
        }
        if (axis && key === 'back') { axis = ''; generation++; refresh(); return; }
        if (key !== 'xAxis' && key !== 'yAxis' && key !== 'zAxis') axis = '';
        const selected = keys().indexOf(key);
        if (selected >= 0) index = selected;
        if (key === 'back' && !PARENT[page]) return ui.close('STUDIO');
        if (key === 'back') {
            const from = FROM[page] || page; page = PARENT[page]; index = Math.max(0, keys().indexOf(from));
        } else if (pages[key]) {
            page = key;
            // Land directly on the 1st actionable item (no redundant Back row)
            index = 0;
        } else if (key === 'classicMenu') {
            if (actions.classicMenu) actions.classicMenu();
        } else if (page === 'hudCalib') {
            if (key === 'calibBox' && actions.calibBox) actions.calibBox();
            else if (key === 'calibDemo' && actions.calibDemo) {
                const hc = typeof actions.hudCalib === 'function' ? (actions.hudCalib() || {}) : {};
                if (stopped || (hc.demoSec || 0) > 0) actions.calibDemo();
            }
            else if (key === 'calibPhoneQr' && actions.calibPhoneQr) actions.calibPhoneQr();
        } else if (page === 'diagnostics' || page === 'sensors') {
            if (key === 'read') {
                if (reading) return;
                reading = true;
                const done = () => { reading = false; refresh(); };
                Promise.resolve(actions.read()).then(done, done);
            } else if (key === 'details') {
                page = 'sensors';
                index = 0;
            } else if (page === 'sensors') {
                // Selecting a sensor group refreshes the right pane immediately
            } else if (actions[key]) actions[key]();
        } else if (page === 'layout' && !stopped) return;
        else if (/^ph[A-Z]/.test(key)) { const r = phRow(key); if (r && !r.off) { if (r.options) choice = { key, parent: index, title: r.label, options: r.options, value: r.cur, pick: r.pick, stay: r.stay }; else if (r.run) r.run(); if (choice) index = Math.max(0, r.options.findIndex((v) => v[0] === r.cur)); } }
        else if (key === 'part') { const pt = getLanguage() === 'pt' ? 1 : 0; choice = { key, parent: index, title: pt ? 'O que se move' : 'What to move', options: Place.PARTS.map((p) => [p.id, p.name[pt]]), value: part, pick: (v) => { part = v; note = ''; const p = Place.BY[v], pos = p.pos || (p.of && Place.BY[p.of].pos); if (pos) settings.set('posTarget', pos); } }; index = Math.max(0, Place.PARTS.findIndex((p) => p.id === part)); }
        else if (key === 'bmwViews') { const pt = getLanguage() === 'pt'; choice = { key, parent: index, title: pt ? 'Vistas da BMW' : "BMW's views", options: views().map((v) => [v[0], '0x' + v[0].toString(16) + (v[1] ? (pt ? ': normal, tocar para voltar a ceder' : ': normal, tap to give way again') : (pt ? ': cede o painel; tocar se for normal' : ': takes the cluster; tap if it is normal'))]), value: null, pick: (v) => { if (!stopped) return; const ok = Object.assign({}, settings.get('bmwOk')); if (ok[v]) delete ok[v]; else ok[v] = 1; settings.set('bmwOk', ok); } }; index = 0; }
        else if (key === 'reset') { const all = Object.assign({}, settings.get('place')); delete all[part]; note = ''; settings.set('place', all); }
        else if (key === 'resetAll') { note = ''; settings.set('place', {}); }
        else if (key === 'xAxis' || key === 'yAxis' || key === 'zAxis') axis = axis === key ? '' : key;
        else {
            const it = settings.item(key);
            const options = key === 'scene' ? scenes.map((v, i) => [i, word(v)]) :
                it && (it.options || (it.steps && it.steps.map(v => [v, (it.labels && it.labels[v]) || String(v) + (it.unit ? ' ' + it.unit : '')])));
            if (options && options.length) {
                const value = key === 'scene' ? scene : settings.get(key);
                choice = { key, parent: index, options, value };
                const curIdx = options.findIndex(v => v[0] === value);
                index = curIdx >= 0 ? curIdx : 0;
            } else if (it) settings.cycle(key);
        }
        generation++; sync(false); refresh();
    }

    function move(delta) {
        if (!active()) return;
        if (axis && stopped) {
            shift(axis === 'xAxis' ? delta : 0, axis === 'yAxis' ? delta : 0, axis === 'zAxis' ? delta : 0);
            generation++; refresh(); return;
        }
        const n = keys().length;
        if (choice) index = (index + delta % n + n) % n;
        else { const T = TABS.length, all = T + n, at = ((tab >= 0 ? tab : T + index) + delta % all + all) % all; tab = at < T ? at : -1; if (at >= T) index = at - T; }
        generation++; refresh();
    }

    function jumpPage(nextIndex) {
        if (!active()) return;
        axis = '';
        const n = keys().length;
        if (!n) return;
        index = Math.max(0, Math.min(n - 1, nextIndex));
        generation++; refresh();
    }

    function paint() {
        syncController(false);
        lastNeedsBack = needsBackRow();
        const list = keys();
        if (index >= list.length) index = Math.max(0, list.length - 1);
        index = Math.min(index, list.length - 1);
        const size = COUNT;
        const start = Math.floor(index / size) * size;
        const view = page;
        const data = snapshot(view);
        if (choice) data.title = choice.title ? choice.title : choice.key === 'scene' ? word('scene') : t(settings.item(choice.key).label);
        if (page === 'diagnostics' || page === 'hudCalib' || page === 'sensors') {
            const key = JSON.stringify([generation, index, language, data]);
            if (key === lastSnapshot) return;
            lastSnapshot = key;
        }
        const frame = ctx.display && ctx.display.active('STUDIO') ? ctx.canvas(1600, 520) : null;
        if (frame) surface = null;
        const output = frame || surface || (surface = new Canvas(1600, 520));
        const cv = fitPage(output);
        const gpuInfo = ctx.display && ctx.display.gpu && ctx.display.gpu.info;
        const pixmapSide = !frame ? Infinity : (gpuInfo && gpuInfo.pixmap ? (Number(gpuInfo.pixmapSide) || Infinity) : 0);
        function getPixmapAsset(name) {
            if (!pixmapSide) return null;
            const asset = studioAssets.getAsset(name, pixmapSide);
            if (!asset) return null;
            if (asset.w > pixmapSide || asset.h > pixmapSide) return null;
            return asset;
        }
        const token = generation;
        function hit(key, x, y, w, h, fn) {
            if (frame && frame.own) cv.target(x, y, w, h, () => {
                if (token === generation && active()) fn();
            }, page + '-' + key);
        }
        const focusedKey = choice ? choice.key : list[index];
        const rows = list.slice(start, start + size).map((key, i) => {
            const sel = index === i + start;
            if (choice) {
                const opt = choice.options[i + start];
                return { key, label: t(opt[1]), checked: opt[0] === choice.value, selected: sel };
            }
            if (key === 'xAxis' || key === 'yAxis' || key === 'zAxis') {
                const q = Object.assign({ x: 0, y: 0, z: 100 }, (settings.get('place') || {})[part]), v = key === 'zAxis' ? q.z + ' %' : q[key[0]] + ' px';
                return { key, label: key === 'zAxis' ? (getLanguage() === 'pt' ? 'Tamanho' : 'Size') : word(key), value: !stopped ? word('parked') : axis === key ? v + '  ·  ' + word('adjust') : v, selected: sel, step: true };
            }
            if (key === 'part') return { key, label: getLanguage() === 'pt' ? 'O que se move' : 'What to move', value: Place.BY[part].name[getLanguage() === 'pt' ? 1 : 0], selected: sel };
            if (key === 'resetAll') return { key, label: getLanguage() === 'pt' ? 'Repor tudo' : 'Reset everything', selected: sel };
            if (key === 'bmwViews') return { key, label: getLanguage() === 'pt' ? 'Vistas da BMW por conhecer' : "BMW's unknown views", value: String(views().length), selected: sel };
            if (/^ph[A-Z]/.test(key)) { const r = phRow(key) || { label: '' }; return { key, label: r.label, value: r.value || (r.toggle ? word(r.on ? 'on' : 'off') : ''), toggle: r.toggle, toggleOn: r.on, off: r.off, info: r.info, selected: sel }; }
            if (key === 'exportLogs') {
                const lblKey = data.busy ? 'packing'
                    : (data.active ? 'finish'
                        : (data.url ? 'refreshLogs' : (data.hasTrace ? 'exportFull' : 'exportBasic')));
                return { key, label: word(lblKey), selected: sel };
            }
            if (key === 'rowBack') return { key: 'rowBack', label: word('backParent'), selected: sel, isBackRow: true };
            if (key === 'hudCalib') return { key, label: word('hudCalib'), selected: sel };
            if (key === 'calibBox') return { key, toggle: true, toggleOn: data.boxSec > 0, label: word('calibBox'), value: data.boxSec > 0 ? (word('on') + ' (' + data.boxSec + word('secUnit') + ')') : word('off'), selected: sel };
            if (key === 'calibDemo') {
                const on = data.demoSec > 0;
                return {
                    key,
                    toggle: true,
                    toggleOn: on,
                    label: word('calibDemo'),
                    value: on ? (word('on') + ' (' + data.demoSec + word('secUnit') + ')') : (stopped ? word('off') : word('parked')),
                    selected: sel,
                };
            }
            if (key === 'calibPhoneQr') return { key, toggle: true, toggleOn: data.phoneActive, label: word('calibPhoneQr'), value: data.phoneActive ? word('calibRunning') : word('off'), selected: sel };
            if (key === 'clusterPause') {
                const modes = pages.clusterPause.split(' ').filter(k => settings.get(k));
                return { key, label: word(key), value: modes.length ? modes.length + ' / 4' : word('off'), selected: sel };
            }
            const item = settings.item(key);
            const value = key === 'scene' ? word(scenes[scene]) : !item ? '' :
                item.type === 'bool' ? word(settings.get(key) ? 'on' : 'off') :
                (key === 'posTarget' && item.options
                    ? t((item.options.find(v => v[0] === targetKey()) || item.options[0])[1])
                    : t(settings.display(key)));
            return {
                key,
                toggle: item && item.type === 'bool',
                toggleOn: item && item.type === 'bool' ? !!settings.get(key) : false,
                label: page === 'clusterPause' && item ? item.label.split(' in ').pop() : item ? t(item.label) : word(key === 'record' && data.active ? 'stop' : key),
                value,
                selected: sel,
            };
        });
        const previewValues = (choice && choice.options && choice.options[index])
            ? Object.assign({}, settings.values, { [choice.key]: choice.options[index][0] })
            : settings.values;
        r0.tab = tab; r0.part = part; r0.note = note; r0.rect = (id) => rectOf(previewValues.place, id); r0.touched = () => { tab = -1; generation++; refresh(); }; r0.nudge = (k, d) => { if (!stopped) return; shift(k === 'xAxis' ? d : 0, k === 'yAxis' ? d : 0, k === 'zAxis' ? d : 0); generation++; refresh(); }; r0.C = Look.palette(settings.get('theme'));
        draw(cv, previewValues, data, page, view, rows, index, list.length, scene, stopped, target(), focusedKey, getPixmapAsset, hit, go, move, jumpPage, targetKey(), r0);
        if ((page === 'diagnostics' || page === 'hudCalib' || false) && data.url) {
            if (!qr || qr.url !== data.url) qr = { url: data.url, m: require('./qr_gen').makeMatrix(data.url) };
            if (qr.m) {
                drawCode(output, qr.m, (output && typeof output.extra === 'number' && output.extra > 0) ? output.extra : 0);
            }
        } else qr = null;
        const isSoftwareFrame = !frame;
        const prevImg = ui && ui._img && ui._img.STUDIO_GFX;
        const prevPush = (prevImg && prevImg.lastPush) || 0;
        const hadLastPx = Boolean(prevImg && prevImg.lastPx);
        Promise.resolve(ui.image('STUDIO_GFX', output)).then(() => {
            if (generation !== token || !shown) return;
            const imgState = ui && ui._img && ui._img.STUDIO_GFX;
            if (isSoftwareFrame && imgState) {
                const pushedOk = Boolean(imgState.shown && imgState.lastPx !== null && (hadLastPx || imgState.lastPx || (imgState.lastPush || 0) > prevPush));
                if (pushedOk) fallbackDone = false;
                else if (!fallbackDone) fail('software first frame not shown');
            } else {
                fallbackDone = false;
            }
        }).catch(err => { if (generation === token) fail(err); });
    }

    ui.onClick('BTN_STUDIO', () => ui.close('MAIN'));
    function usingCcu() {
        const d = ctx.display;
        return Boolean((bridge && bridge.sub && bridge.sub.available) ||
            (d && d.own && d.own() && d.gpu && d.gpu.info && d.gpu.info.controller));
    }
    ui.onClick('ST_PREV', () => { if (!usingCcu()) move(-1); });
    ui.onClick('ST_NEXT', () => { if (!usingCcu()) move(1); });
    ui.onClick('ST_OK', () => { if (!usingCcu()) go(tab >= 0 ? 'tab-' + TABS[tab] : keys()[index]); });
    ui.onClick('ST_BACK', () => go('back'));
    if (ctx.onLayout) ctx.onLayout(() => { syncController(false); lastSnapshot = ''; refresh(); });
    if (ui.onVisible) ui.onVisible((name) => {
        if (name === 'STUDIO') return;
        const nextCov = isCovered();
        if (nextCov !== covered) {
            covered = nextCov;
            generation++;
            sync(covered);
            refresh();
        }
    });
    if (ui.onFocus) ui.onFocus((name, on) => {
        if (name === 'STUDIO') { focus = on; generation++; sync(!on); refresh(); }
    });
    settings.onChange(refresh);
    return { visible, update, refresh, state: () => ({ page, index, tab, part, keys: keys() }) };
}

function drawCode(out, m, extra) {
    const p = Math.floor(276 / (m.size + 8)), w = p * (m.size + 8);
    const x = 1350 - Math.floor(w / 2), y = 264 + Math.round((extra || 0) / 2) - Math.floor(w / 2);
    out.roundRect(x - 10, y - 10, w + 20, w + 20, 12, '#ffffff');
    for (let r = 0; r < m.size; r++) {
        let c = 0;
        while (c < m.size) {
            if (!m.modules[r * m.size + c]) { c++; continue; }
            const a = c++;
            while (c < m.size && m.modules[r * m.size + c]) c++;
            out.fillRect(x + (a + 4) * p, y + (r + 4) * p, (c - a) * p, p, '#000000');
        }
    }
}

function drawCodeInBox(out, m, cv, boxX, boxY, boxW, boxH) {
    const cx = cv.ox + boxX * cv.scale;
    const cy = cv.oy + boxY * cv.scale;
    const cw = boxW * cv.scale;
    const ch = boxH * cv.scale;
    const pl = (out && out.place && out.place.full && out.place.scale > 0) ? out.place : null;
    const ps = pl ? pl.scale : 1;
    const pox = pl ? pl.ox : 0;
    const poy = pl ? pl.oy : 0;
    const sx = cx * ps + pox;
    const sy = cy * ps + poy;
    const sw = cw * ps;
    const sh = ch * ps;
    const totalMod = m.size + 8;
    const dp = Math.max(1, Math.floor(Math.min(sw, sh) / totalMod));
    const dw = dp * totalMod;
    const qx = Math.round(sx + (sw - dw) / 2);
    const qy = Math.round(sy + (sh - dw) / 2);
    const rx = (qx - pox) / ps;
    const ry = (qy - poy) / ps;
    const rw = dw / ps;
    const mp = dp / ps;
    const rad = Math.min(Math.round(10 * cv.scale * ps) / ps, mp * 1.8);
    out.roundRect(rx, ry, rw, rw, rad, '#ffffff');
    for (let r = 0; r < m.size; r++) {
        let c = 0;
        while (c < m.size) {
            if (!m.modules[r * m.size + c]) { c++; continue; }
            const a = c++;
            while (c < m.size && m.modules[r * m.size + c]) c++;
            out.fillRect((qx + (a + 4) * dp - pox) / ps, (qy + (r + 4) * dp - poy) / ps, ((c - a) * dp) / ps, dp / ps, '#000000');
        }
    }
}

let ink = '#f4f7fb', muted = '#9eb5ce', aqua = '#66e5fa', red = '#ff5545', card = '#0c1828', edge = '#24466b';
const green = '#38d996', amber = '#ffeeb8';
/* as cores do tema escolhido (look.js, as do My Dash) */
function paintWith(C) { const n = [1, 3, 5].map((i) => parseInt(C.red.substr(i, 2), 16)), up = (k) => '#' + n.map((v) => ('0' + Math.round(v + (255 - v) * k).toString(16)).slice(-2)).join(''); ink = C.text; muted = C.dim; red = C.red; aqua = up(0.42); card = C.card; edge = C.edge; }

function formatDur(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    if (!s) return '';
    if (s < 60) return s + ' ' + word('secUnit');
    return Math.ceil(s / 60) + ' ' + word('minUnit');
}

function draw(cv, s, data, page, view, rows, index, count, scene, stopped, cfg, focusedKey, getPixmapAsset, hit, go, move, jumpPage, posTargetKey, r0) {
    const C = r0.C; paintWith(C); cv.clear(C.bg);
    function text(str, x, y, size, color, align, max) {
        const opt = { literal: true, align: align || 'left', font: 'bold' };
        if (max && cv.textWidth(str, size, opt) > max) {
            size = Math.max(17, Math.floor(size * max / cv.textWidth(str, size, opt)));
            if (cv.textWidth(str, size, opt) > max) {
                while (str.length && cv.textWidth(str + '...', size, opt) > max) str = str.slice(0, -1);
                str += '...';
            }
        }
        cv.text(str, x, y, size, color || ink, opt);
    }
    function wrapLines(str, maxW, size) {
        const opt = { literal: true, font: 'bold' };
        const raw = String(str || '');
        if (!raw) return [];
        const chars = Array.from(raw);
        const noLead = '，。、；：！？）》】」』·.,;:!?)';
        const rtrim = s => s.replace(/\s+$/, '');
        const isAsciiWord = ch => /^[A-Za-z0-9_.\/\-\u2013]$/.test(ch);
        const tokens = [];
        for (let i = 0; i < chars.length; ) {
            const ch = chars[i];
            if (/\s/.test(ch)) {
                while (i < chars.length && /\s/.test(chars[i])) i++;
                tokens.push(' ');
            } else if (isAsciiWord(ch)) {
                let w = ch;
                i++;
                while (i < chars.length && isAsciiWord(chars[i])) { w += chars[i]; i++; }
                tokens.push(w);
            } else {
                tokens.push(ch);
                i++;
            }
        }
        const splitOversized = (tok) => {
            const parts = [];
            const cps = Array.from(tok);
            let chunk = '';
            for (let i = 0; i < cps.length; i++) {
                const nc = chunk + cps[i];
                if (chunk && cv.textWidth(nc, size, opt) > maxW) {
                    parts.push(chunk);
                    chunk = cps[i];
                } else {
                    chunk = nc;
                }
            }
            if (chunk) parts.push(chunk);
            return parts;
        };
        const lines = [];
        let curTokens = [];
        const flush = () => {
            const line = rtrim(curTokens.join(''));
            if (line) lines.push(line);
            curTokens = [];
        };
        const hangLimit = Math.min(size * 0.45, 8);
        for (let k = 0; k < tokens.length; k++) {
            const tok = tokens[k];
            if (curTokens.length === 0 && tok === ' ') continue;
            if (curTokens.length === 0) {
                if (cv.textWidth(tok, size, opt) > maxW) {
                    const pieces = splitOversized(tok);
                    for (let p = 0; p < pieces.length - 1; p++) lines.push(pieces[p]);
                    curTokens = [pieces[pieces.length - 1]];
                } else {
                    curTokens.push(tok);
                }
                continue;
            }
            const cur = curTokens.join('');
            const cand = cur + tok;
            if (cv.textWidth(cand, size, opt) <= maxW) {
                curTokens.push(tok);
            } else if (noLead.indexOf(tok) >= 0) {
                // Include any consecutive trailing punctuation (e.g. ")." or "）。") in the hang check
                let runEnd = k + 1;
                let punctRun = tok;
                while (runEnd < tokens.length && noLead.indexOf(tokens[runEnd]) >= 0) {
                    punctRun += tokens[runEnd++];
                }
                if (cv.textWidth(cur + punctRun, size, opt) <= maxW + hangLimit) {
                    curTokens.push(tok);
                } else {
                    while (curTokens.length > 1 && curTokens[curTokens.length - 1] === ' ') curTokens.pop();
                    let pullIdx = curTokens.length - 1;
                    while (pullIdx > 0 && noLead.indexOf(curTokens[pullIdx]) >= 0) pullIdx--;
                    const pulled = curTokens.slice(pullIdx);
                    if (pullIdx > 0 && cv.textWidth(pulled.join('') + punctRun, size, opt) <= maxW) {
                        curTokens = curTokens.slice(0, pullIdx);
                        flush();
                        curTokens = pulled.concat([tok]);
                    } else {
                        flush();
                        curTokens = [tok];
                    }
                }
            } else {
                flush();
                if (tok !== ' ') {
                    if (cv.textWidth(tok, size, opt) > maxW) {
                        const pieces = splitOversized(tok);
                        for (let p = 0; p < pieces.length - 1; p++) lines.push(pieces[p]);
                        curTokens = [pieces[pieces.length - 1]];
                    } else {
                        curTokens = [tok];
                    }
                }
            }
        }
        flush();
        return lines;
    }
    function chevron(x, y, d, color) {
        cv.polyline([[x - 7 * d, y - 9], [x + 3 * d, y], [x - 7 * d, y + 9]], 2.8, color);
    }

    const layout = page === 'layout';
    /* os separadores, como no My Dash */
    let tx = 16; const tw = TABS.map((k) => cv.textWidth(word(k), 21, { literal: true, font: 'bold' })), gap = Math.min(40, (1248 - tw.reduce((p, n) => p + n, 0)) / (TABS.length - 1)), top = PARENT[page] || page;
    TABS.forEach((k, i) => { const w = tw[i], sel = k === top, f = r0.tab === i; if (f) { cv.roundRect(tx - 10, 8, w + 20, 38, 9, '#ffffff2e'); cv.strokeRoundRect(tx - 10, 8, w + 20, 38, 9, 2, '#ffffff'); } cv.text(word(k), tx, 35, 21, sel || f ? ink : muted, { literal: true, font: 'bold' }); if (sel) cv.roundRect(tx + w / 2 - 18, 48, 36, 3, 1.5, red); hit('tab-' + k, tx - gap / 2, 0, w + gap, 54, () => { go('tab-' + k); r0.touched(); }); tx += w + gap; });
    cv.fillRect(0, 54, W, 1, edge);
    const sub = data.title || (PARENT[page] ? word(page === 'sensors' ? 'sensorsPage' : page) : ''), x0 = 14, x1 = 536, y0 = sub ? 100 : 66, rh = sub ? 56 : 62;
    if (sub) { chevron(28, 78, -1, red); text(sub, 46, 86, 22, ink, 'left', 440); hit('back', 0, 56, 500, 42, () => go('back')); }
    rows.forEach((r, i) => {
        const y = y0 + i * rh, h = rh - 8, sel = r.selected && r0.tab < 0, w = x1 - x0;
        if (sel) { cv.roundRect(x0 - 3, y - 3, w + 6, h + 6, 12, red + '30'); cv.roundRect(x0, y, w, h, 9, C.bg); cv.rampRect(x0 + 1, y + 1, w - 2, h - 2, 8, [red + 'a0', red + '58', red + '28']); cv.strokeRoundRect(x0, y, w, h, 9, 2, red); } else { cv.roundRect(x0, y, w, h, 9, card); cv.strokeRoundRect(x0, y, w, h, 9, 1.2, edge); }
        const dimmed = r.off && !r.info, lab = dimmed ? muted : ink, right = r.toggle ? 90 : r.checked !== undefined ? 50 : 40;
        text(r.label, x0 + 16, y + (r.value ? h * 0.44 : h * 0.62), 20, r.isBackRow ? aqua : lab, 'left', w - right - 16); if (r.value) text(r.value, x0 + 16, y + h * 0.84, 17, sel ? '#ffffff' : aqua, 'left', w - right - 16);
        if (r.checked !== undefined) { cv.circle(x1 - 28, y + h / 2, 11, muted); cv.circle(x1 - 28, y + h / 2, 8, r.checked ? '#2ee66b' : C.bg); } else if (r.toggle) { const ty = Math.round(y + h / 2 - 14); cv.roundRect(x1 - 76, ty, 58, 28, 14, r.toggleOn ? red : edge); cv.circle(r.toggleOn ? x1 - 32 : x1 - 62, ty + 14, 10, r.toggleOn ? '#ffffff' : muted); } else if (r.step && stopped) { [-1, 1].forEach((d) => { const bx = x1 - 54 + (d < 0 ? -56 : 0); cv.roundRect(bx, y + 7, 48, h - 14, 8, C.lift); cv.fillRect(bx + 15, y + h / 2 - 1.5, 18, 3, ink); if (d > 0) cv.fillRect(bx + 22.5, y + h / 2 - 9, 3, 18, ink); }); } else if (!r.info && !dimmed) chevron(x1 - 24, y + h / 2, 1, sel ? ink : muted);
        if ((!layout || stopped || r.key === 'part' || data.title) && !r.info) hit(r.key, x0, y, r.step ? w - 116 : w, h, () => go(r.key));
        if (r.step && stopped) [-1, 1].forEach((d) => hit(r.key + (d < 0 ? '-' : '+'), x1 - 58 + (d < 0 ? -56 : 0), y, 56, h, () => r0.nudge(r.key, d)));
    });
    if (count > COUNT) { const n = Math.ceil(count / COUNT), at = Math.floor(index / COUNT); [-1, 1].forEach((d) => { chevron(275 + d * 62, 394, d, ink); hit('page' + d, 275 + d * 62 - 34, 374, 68, 42, () => jumpPage(((at + d + n) % n) * COUNT)); }); text((at + 1) + ' / ' + n, 275, 401, 19, muted, 'center'); }
    cv.fillRect(552, 66, 1, H - 78, edge);

    // Right pane: Built-in All Sensor Details (live UDS + SOME/IP telemetry)
    if (view === 'sensors') {
        const catMap = { sensorPower: 'power', sensorTemps: 'temps', sensorChassis: 'chassis', sensorAux: 'aux', sensorNav: 'nav' };
        const catKey = catMap[focusedKey] || 'power';
        const catTitleKey = catMap[focusedKey] ? focusedKey : 'sensorPower';
        if (data.read && data.read !== '--') text(data.read, 1236, 402, 17, aqua, 'right', 260);
        const rowsList = (data.groups && Array.isArray(data.groups[catKey])) ? data.groups[catKey] : [];
        rowsList.slice(0, 6).forEach((pair, i) => {
            const fy = 100 + i * 50;
            text(String(pair[0] || ''), 578, fy, 20, muted, 'left', 260);
            text(String(pair[1] != null ? pair[1] : '--'), 1236, fy, 20, ink, 'right', 390);
            cv.fillRect(578, fy + 13, 658, 1, edge);
        });
        return;
    }

    // Right pane: HUD Calibration (built-in subpage with QR + concise guidance)
    if (view === 'hudCalib') {
        if (data.url) {
            text(data.shortUrl, 578, 104, 21, aqua, 'left', 400);
            const cFields = [
                [word('calibBox'), data.boxSec > 0 ? (word('on') + ' (' + data.boxSec + word('secUnit') + ')') : word('off')],
                [word('horzOff'), (s.hudNudgeX || 0) + ' px'],
                [word('vertOff'), (s.hudNudgeY || 0) + ' px'],
            ];
            cFields.forEach((p, i) => {
                const fy = 160 + i * 50;
                text(p[0], 578, fy, 20, muted, 'left', 220);
                text(p[1], 950, fy, 20, ink, 'right', 170);
                cv.fillRect(578, fy + 12, 372, 1, edge);
            });
            text(word('calibGuide1'), 578, 344, 18, muted, 'left', 385);
            text(word('calibGuide2'), 578, 372, 18, muted, 'left', 385);
            return;
        }
        const cFields = [
            [word('calibBox'), data.boxSec > 0 ? (word('on') + ' (' + data.boxSec + word('secUnit') + ')') : word('off')],
            [word('calibDemo'), data.demoSec > 0 ? (word('on') + ' (' + data.demoSec + word('secUnit') + ')') : (stopped ? word('off') : word('parked'))],
            [word('horzOff'), (s.hudNudgeX || 0) + ' px'],
            [word('vertOff'), (s.hudNudgeY || 0) + ' px'],
        ];
        cFields.forEach((p, i) => {
            const fy = 104 + i * 52;
            text(p[0], 578, fy, 22, muted, 'left', 300);
            text(p[1], 1236, fy, 22, ink, 'right', 300);
            cv.fillRect(578, fy + 14, 658, 1, edge);
        });
        cv.roundRect(578, 326, 658, 72, 10, card);
        text(word('calibGuide1'), 598, 356, 19, muted, 'left', 620);
        text(word('calibGuide2'), 598, 384, 19, muted, 'left', 620);
        return;
    }

    // os créditos: a licença do Cockpit+ pede-os à vista, no carro
    if (view === 'about') {
        text('My Nav ' + (data.version || ''), 578, 92, 26, ink); const l = ABOUT[getLanguage() === 'pt' ? 'pt' : 'en'];
        l.forEach((q, i) => text(q, 578, 126 + i * 32, 18, /^github/.test(q) ? aqua : i ? muted : ink, 'left', 660)); return;
    }
    // o telemóvel: o que fazer com cada linha
    if (view === 'phone') {
        const pt = getLanguage() === 'pt', l = pt ? ['O mapa do telemóvel chega ao painel pelo serviço do Maps on cluster.', 'CarPlay: Waze, Google Maps, Apple Maps. Android Auto: Google Maps.', '', 'Se CarPlay ou Android Auto disser "Sem correção", carregue e escolha', 'Aplicar agora. Fica a valer depois de reiniciar a unidade.', '', 'No carro, em Instrumentos, Zona central: escolha Vista de mapa.', 'Estas mudanças só se fazem com o carro parado.']
            : ["The phone's map reaches the cluster through the Maps on cluster service.", 'CarPlay: Waze, Google Maps, Apple Maps. Android Auto: Google Maps.', '', 'If CarPlay or Android Auto says "Not patched", press it and choose', 'Apply now. It counts once the head unit has restarted.', '', "In the car, Instrument cluster, Central display area: choose Map view.", 'These changes are made only while the car is parked.'];
        cv.roundRect(572, 72, 682, 318, 12, card); cv.strokeRoundRect(572, 72, 682, 318, 12, 1.2, edge); l.forEach((q, i) => text(q, 596, 116 + i * 34, 19, i > 2 && i < 5 ? ink : muted, 'left', 640)); return;
    }
    // o lugar de cada texto e ícone
    if (view === 'layout') {
        const p = Place.BY[r0.part], S = Place.SIZE[p.target], hudP = p.target === 'hud', k = hudP ? 0.62 : 0.352, ox = hudP ? 913 - 400 * k : 576, oy = 76, pt = getLanguage() === 'pt' ? 1 : 0;
        const bg = hudP ? null : getPixmapAsset('full260'); cv.roundRect(ox, oy, S[0] * k, S[1] * k, 10, '#000000'); if (bg) cv.image(bg, ox, oy, S[0] * k, S[1] * k); cv.strokeRoundRect(ox, oy, S[0] * k, S[1] * k, 10, 1.2, edge);
        Place.KEEP[p.target].forEach((q) => { cv.roundRect(ox + q[0] * k, oy + q[1] * k, (q[2] - q[0]) * k, (q[3] - q[1]) * k, 3, '#ff3a3030'); cv.strokeRoundRect(ox + q[0] * k, oy + q[1] * k, (q[2] - q[0]) * k, (q[3] - q[1]) * k, 3, 1, '#ff5040'); });
        Place.PARTS.filter((q) => q.target === p.target && q.id !== p.id && !q.of).forEach((q) => { const r = r0.rect(q.id); cv.strokeRoundRect(ox + r.x * k, oy + r.y * k, r.w * k, r.h * k, 3, 1, '#ffffff50'); });
        { const r = r0.rect(p.id), x = ox + r.x * k, y = oy + r.y * k, w = r.w * k, h = r.h * k; cv.roundRect(x, y, w, h, 3, red + '55'); cv.strokeRoundRect(x, y, w, h, 3, 2.5, aqua); }
        text(p.name[pt], 576, 350, 22, ink, 'left', 420); text(r0.note || (stopped ? (pt ? 'A vermelho, os lugares da BMW. O que mexer vê-se logo no carro.' : "Red: BMW's places. What you move shows in the car at once.") : word('parked')), 576, 380, 17, r0.note || !stopped ? '#ffb020' : muted, 'left', 670); return;
    }

    // Right pane: System or Diagnostics & Logs
    if (view === 'system' || view === 'diagnostics') {
        const diag = view === 'diagnostics';
        if (diag && data.version) text(data.version, 1236, 410, 16, aqua, 'right');
        if (diag && data.url) {
            text(word('scan'), 578, 92, 24, aqua, 'left', 360);
            cv.roundRect(578, 108, 380, 74, 10, card);
            cv.strokeRoundRect(578, 108, 380, 74, 10, 1.2, edge);
            text(data.localTime || data.archive, 596, 142, 23, ink, 'left', 346);
            const subParts = [];
            const durS = formatDur(data.durationSec);
            if (durS) subParts.push(word('recPrefix') + ' ' + durS);
            subParts.push(data.kb >= 1024 ? ((data.kb / 1024).toFixed(1) + ' MB') : (data.kb + ' KB'));
            text(subParts.join('  ·  '), 596, 171, 18, green, 'left', 346);
            const exRows = [];
            if (data.version) exRows.push([word('version'), data.version]);
            if (data.remainMin) exRows.push([word('valid'), data.remainMin + ' ' + word('minUnit')]);
            exRows.forEach((p, i) => {
                const fy = 224 + i * 44;
                text(p[0], 578, fy, 19, muted, 'left', 160);
                text(p[1], 958, fy, 19, ink, 'right', 200);
                cv.fillRect(578, fy + 11, 380, 1, edge);
            });
            text(word('diagGuide3'), 578, 366, 18, muted, 'left', 385);
            return;
        }
        if (diag && data.failed && !data.busy) text(word('failed'), 1236, 247, 18, '#ffb020', 'right');
        const fields = diag ? [
            [word('temps'), data.temps], [word('record'), data.log], [word('sensors'), data.read],
        ] : ['enabled', 'displayTarget', 'vehicle', 'uiLanguage', 'unitSystem'].map(k => [data[k][0], data[k][1]]);
        fields.forEach((pair, i) => {
            const fy = 104 + i * 52;
            text(pair[0], 578, fy, 22, muted, 'left', 290);
            text(pair[1], 1236, fy, 22, ink, 'right', 340);
            cv.fillRect(578, fy + 14, 658, 1, edge);
        });
        if (diag) {
            const badgeText = data.active
                ? (data.recovered ? word('diagModeRecCrash') : word('diagModeRec'))
                : (data.hasTrace ? word('diagModeFull') : word('diagModeBasic'));
            const badgeCol = data.active ? green : (data.hasTrace ? aqua : amber);
            const badgeBg = data.active ? '#0d261e' : (data.hasTrace ? card : '#261e0d');
            cv.roundRect(578, 258, 658, 34, 8, badgeBg);
            text(badgeText, 596, 282, 18, badgeCol, 'left', 624);
            cv.roundRect(578, 300, 658, 96, 10, card);
            text(word('diagDiff1'), 598, 326, 18, muted, 'left', 620);
            text(word('diagDiff2'), 598, 354, 18, ink, 'left', 620);
            text(word('diagGuide3'), 598, 382, 18, muted, 'left', 620);
        }
        return;
    }

    // Right pane: Live Cluster / HUD Preview
    const hud = view === 'hud';
    const selected = '';
        if (hud) {
        const scLabel = word(scenes[scene]);
        const pw = Math.max(92, Math.round(cv.textWidth(scLabel, 19, { literal: true, font: 'bold' }) + 28));
        cv.roundRect(1240 - pw, 74, pw, 30, 15, card);
        cv.strokeRoundRect(1240 - pw, 74, pw, 30, 15, 1.2, edge);
        text(scLabel, 1240 - pw / 2, 95, 18, aqua, 'center');
        if (page === 'hud' && !data.title && s.hudNavMode !== 'yield_route') hit('scene-switch', 1100, 66, 150, 46, () => go('scene'));
    }

    // Non-interfering crisp vector lane row (separated straight stem & angled turn branch)
    function lanes(x, y, n, sc) {
        const k = sc || 1;
        const step = 30 * k;
        for (let i = 0; i < n; i++) {
            const u = x + (i - (n - 1) / 2) * step;
            const hi = i >= n - 2;
            const c = hi ? ink : '#6b829c';
            if (i < n - 1) {
                const dx = u + step / 2;
                cv.line(dx, y - 10 * k, dx, y - 4 * k, 1.5, '#465d75');
                cv.line(dx, y + 1 * k, dx, y + 7 * k, 1.5, '#465d75');
            }
            if (i === n - 1) {
                // Combined straight + right turn: offset straight stem left, branch departs cleanly from lower stem
                const sx = u - 3 * k;
                cv.line(sx, y + 10 * k, sx, y - 9 * k, 2.8 * k, c);
                cv.polyline([[sx - 4.5 * k, y - 4 * k], [sx, y - 10 * k], [sx + 4.5 * k, y - 4 * k]], 2.5 * k, c);
                cv.polyline([[sx, y + 4 * k], [sx + 6 * k, y - 1 * k], [sx + 10 * k, y - 1 * k]], 2.4 * k, c);
                cv.polyline([[sx + 7 * k, y - 4.5 * k], [sx + 11 * k, y - 1 * k], [sx + 7 * k, y + 2.5 * k]], 2.1 * k, c);
            } else {
                cv.line(u, y + 10 * k, u, y - 9 * k, 2.8 * k, c);
                cv.polyline([[u - 5 * k, y - 3.5 * k], [u, y - 10 * k], [u + 5 * k, y - 3.5 * k]], 2.5 * k, c);
            }
            if (hi) cv.fillRect(u - 9 * k, y + 13 * k, 18 * k, 2.8 * k, aqua);
        }
    }

    function turn(x, y, sc, c) {
        const k = sc || 1;
        cv.polyline([[x, y + 12 * k], [x, y - 4 * k], [x + 18 * k, y - 4 * k]], 4.2 * k, c);
        cv.polyline([[x + 11 * k, y - 11 * k], [x + 19 * k, y - 4 * k], [x + 11 * k, y + 3 * k]], 4.2 * k, c);
    }

    if (hud) {
        const vx = 574, vy = 66, vw = 674, vh = layout ? 286 : 278;
        const hudBg = getPixmapAsset('hud');
        if (hudBg) {
            cv.image(hudBg, vx, vy, vw, vh);
            cv.strokeRoundRect(vx, vy, vw, vh, 12, 1.2, '#22364c');
        } else {
            cv.roundRect(vx, vy, vw, vh, 12, '#07111e');
            cv.strokeRoundRect(vx, vy, vw, vh, 12, 1.2, '#283d54');
        }
        const ox = vx + 454 + (s.hudNudgeX || 0) * 0.6;
        const oy = vy + 18 + (s.hudNudgeY || 0) * 0.5;
        const compact = s.hudLayoutProfile !== 'standard';
        const junction = view === 'hud' && scene === 1 && s.hudJunctionMode !== 'off';
        const laneY = vy + (layout ? 244 : 238);
        const hMode = s.hudNavMode || 'own_nav_minimap';
        const hudMapOn = hMode === 'map_projection';

        if ((!hudMapOn && s.hudShowVitals) || layout) {
            text('92° / 90°', vx + 178, vy + 110, 17, '#7ee0ff', 'center');
        }
        if (s.hudShowVitals || hudMapOn || layout) {
            cv.circle(vx + 96, vy + 204, 17, '#ffffff');
            cv.arc(vx + 96, vy + 204, 12, 17, 0, 360, '#e32727');
            text('40', vx + 96, vy + 210, 15, '#111111', 'center');
            cv.fillRect(vx + 126, vy + 180, 82, 2, '#dde8f5');
            text(scene === 2 ? '110' : '68', vx + 168, vy + 218, 42, ink, 'center');
            text('km/h', vx + 208, vy + 206, 15, muted, 'left');
            if (hudMapOn) {
                cv.roundRect(vx + 136, vy + 132, 64, 30, 6, '#103220d0');
                cv.strokeRoundRect(vx + 136, vy + 132, 64, 30, 6, 1.4, '#4ce08a');
                text('ACC 68', vx + 168, vy + 153, 13, '#72f5a8', 'center');
            }
        }
        if (hudMapOn && !layout) {
            // Same layout decision as the HUD, using only settings and sample values.
            const szKey = s.hudMapSize === 'compact' ? 'compact' : 'standard';
            const plan = hudMapLayout(s);
            const mapW = szKey === 'compact' ? 168 : 204;
            const mapH = !plan.compat ? mapW : (szKey === 'compact' ? 140 : (plan.tallHeader ? 153 : 170));
            const mapX = vx + vw - 20 - mapW;
            const mapY = vy + vh - 16 - mapH;
            const dataX = plan.aboveMap ? mapX + mapW - 190 : vx + 68;
            const dataY = plan.aboveMap ? mapY - (plan.tallHeader ? 65 : 44) : vy + 42;
            if (plan.vitals) {
                const samples = { efficiency_gear: '6.8 L/100 D5', efficiency: '6.8 L/100', power: '32 kW',
                    power_gear: '32 kW D5', gear: 'D5', soc: '68%', soc12: '12V 72%', temps: '92° / 90°',
                    headway: '1.8 s  34 m', odometer: '12345 km', brake: '0.12 g', soc_oil: '68%  92°' };
                let row = 0;
                for (const mode of [s.hudLine1, s.hudLine2, s.hudLine3]) {
                    if (samples[mode]) text(samples[mode], dataX, dataY + 16 + 19 * row++, 15, aqua, 'left', 110);
                }
            }
            if (plan.headway) {
                text('1.8 s', dataX + 186, dataY + 17, 18, ink, 'right');
                text(s.hudHeadway === 'compact' ? '34 m' : '34m  -6km/h', dataX + 186, dataY + 35, 12, aqua, 'right', 79);
            }
            const filterMode = (s.hudMapPureFilter === 'off' || s.hudMapPureFilter === false)
                ? 'off'
                : (s.hudMapPureFilter === 'pure' ? 'pure' : (s.hudMapPureFilter === 'night_only' ? 'night_only' : 'auto'));
            if (filterMode === 'off') {
                cv.roundRect(mapX, mapY, mapW, mapH, 8, '#0c1b2de0');
                cv.strokeRoundRect(mapX, mapY, mapW, mapH, 8, 1.2, edge);
            } else if (filterMode === 'night_only') {
                cv.roundRect(mapX, mapY, mapW, mapH, 8, '#0a1626c8');
                cv.strokeRoundRect(mapX, mapY, mapW, mapH, 8, 1, '#2a4a68');
            } else if (filterMode === 'auto') {
                cv.roundRect(mapX, mapY, mapW, mapH, 8, '#081320b0');
                cv.strokeRoundRect(mapX, mapY, mapW, mapH, 8, 1, '#26445f');
            } else {
                cv.strokeRoundRect(mapX, mapY, mapW, mapH, 8, 1, '#1f3a52');
            }
            const mx = mapX + Math.round(mapW * 0.5);
            const myBot = mapY + mapH - 6;
            const myTop = mapY + 14;
            const spread = Math.round(mapW * 0.30);
            cv.polyline([[mx - spread, myBot], [mx - Math.round(spread * 0.24), myTop]], 2, '#d8e4f0');
            cv.polyline([[mx + spread, myBot], [mx + Math.round(spread * 0.24), myTop]], 2, '#d8e4f0');
            cv.polyline([[mx - Math.round(spread * 0.34), myBot], [mx - 3, myTop + 4]], 2, '#f2c94c');
            cv.polyline([[mx + Math.round(spread * 0.34), myBot], [mx + 3, myTop + 4]], 5, '#38e6a2');
            if (s.hudMapNavOverlay !== false) {
                if (!plan.compactNav) {
                    const cardX = vx + 68;
                    const cardY = vy + 30;
                    if (s.hudShowTurn !== false) {
                        turn(cardX + 18, cardY + 24, 0.68, ink);
                        text(scene === 2 ? '1.2 km' : '350 m', cardX + 44, cardY + 26, 20, ink, 'left');
                    }
                    if (s.hudShowRoad !== false) {
                        text(word('road'), cardX + 44, cardY + 48, 15, '#d8e4f0', 'left', 148);
                    }
                    if (s.hudShowLanes !== false) {
                        lanes(cardX + 98, cardY + 78, scene === 3 ? 5 : 3, 0.72);
                    } else {
                        text('18:38 · 6m · 3.2km', cardX + 12, cardY + 80, 14, aqua, 'left', 184);
                    }
                } else {
                    const barX = mapX;
                    const barY = Math.max(vy + 26, mapY - 38);
                    if (s.hudShowTurn !== false) {
                        turn(barX + 14, barY + 18, 0.56, ink);
                        text(scene === 2 ? '1.2 km' : '350 m', barX + 34, barY + 22, 16, ink, 'left');
                    }
                    if (s.hudShowLanes !== false) {
                        lanes(barX + mapW - 56, barY + 18, 3, 0.58);
                    } else if (s.hudShowRoad !== false) {
                        text(word('road'), barX + 94, barY + 22, 14, '#d8e4f0', 'left', Math.max(60, mapW - 98));
                    }
                }
            }
        } else if (hMode === 'yield_route' && !layout) {
            cv.roundRect(vx + 340, vy + 94, 286, 86, 10, '#0a1624b0');
            cv.strokeRoundRect(vx + 340, vy + 94, 286, 86, 10, 1.2, '#274059');
            text(word('hudOemTag'), vx + 483, vy + 145, 22, muted, 'center');
        } else if (hMode !== 'yield_route' || layout) {
            if (junction) {
                if (s.hudShowTurn !== false || layout) {
                    turn(ox - 84, oy + 32, 0.85, amber);
                    text('350 m', ox - 56, oy + 36, 26, amber, 'left');
                    cv.roundRect(ox + 28, oy + 14, 42, 22, 5, '#12734b');
                    text(word('exit'), ox + 49, oy + 31, 15, ink, 'center');
                }
                if (s.hudShowRoad !== false || layout) {
                    text(word('road'), ox - 56, oy + 62, 20, ink, 'left');
                }
                const jImg = getPixmapAsset('junc');
                if (jImg) cv.image(jImg, ox - 84, oy + 76, 198, 99);
                else {
                    cv.roundRect(ox - 84, oy + 76, 198, 99, 8, '#142a42');
                    cv.polyline([[ox - 12, oy + 168], [ox - 4, oy + 126], [ox + 64, oy + 104]], 8, '#38e6a2');
                }
            } else {
                if (s.hudShowRoad || layout) {
                    text(word('road'), ox + 6, oy + (compact ? 94 : 66), compact ? 22 : 24, ink, 'center');
                }
                if (s.hudShowTurn || layout) {
                    const ty = oy + (compact ? 148 : 122);
                    turn(ox - 54, ty, compact ? 0.92 : 1.08, amber);
                    text(scene === 2 ? '1.2 km' : '350 m', ox - 20, ty + 11, compact ? 30 : 34, amber, 'left');
                }
            }
            if (s.hudShowLanes !== false || layout) {
                lanes(ox + 8, laneY, scene === 3 ? 5 : 2, 0.96);
            }
        }

        // Contextual 1-2 line description card below HUD preview (non-layout view)
        if (!layout) {
            const szHintMap = {
                standard: 'hudHintSzStd',
                compact: 'hudHintSzCompact',
            };
            const modeHintMap = {
                own_nav_minimap: 'hudHintOwn',
                map_projection: 'hudHintMap',
                yield_route: 'hudHintYield',
            };
            let hintKey = modeHintMap[hMode] || 'hudHintOwn';
            if (focusedKey === 'hudMapMode') hintKey = 'hudHintTiming';
            else if (focusedKey === 'hudMapSize') hintKey = szHintMap[s.hudMapSize || 'standard'] || 'hudHintSzStd';
            else if (focusedKey === 'hudMapZoom') hintKey = 'hudHintZoom';
            else if (focusedKey === 'hudMapAnchor') hintKey = 'hudHintAnchor';
            else if (focusedKey === 'hudMapPureFilter') hintKey = 'hudHintPure';
            else if (focusedKey === 'hudMapNavOverlay') hintKey = 'hudHintBar';
            else if (focusedKey === 'hudMapLayout') hintKey = s.hudMapLayout === 'vitals_first' ? 'hudHintVitalsFirst' : 'hudHintNavFirst';
            const hintText = word(hintKey);
            const cardY = 352, cardH = 58;
            cv.roundRect(vx, cardY, vw, cardH, 10, card);
            cv.strokeRoundRect(vx, cardY, vw, cardH, 10, 1.1, '#223a54');
            const hLines = wrapLines(hintText, vw - 28, 16).slice(0, 2);
            const hBase = hLines.length > 1 ? (cardY + 24) : (cardY + 35);
            hLines.forEach((ln, i) => text(ln, vx + 14, hBase + i * 22, 16, '#d6e3f2', 'left', vw - 28));
        }
    } else if (!require('./studio_cluster').drawCluster(cv, s, focusedKey, getPixmapAsset, text, lanes)) {
        // Keep interactive position handles and the fallback for smaller pixmaps.
        // KOMBI4 cluster preview (8:3 aspect ratio: 676 x 254 at x=572, y=76)
        const bx = 572, by = 76, bw = 676, bh = 254;
        const cx = bx + bw / 2 + (s.clusterNudgeX || 0) * 0.25;
        const cy = by + bh / 2 + (s.clusterNudgeY || 0) * 0.25;
        const kombiBg = getPixmapAsset('kombi');
        if (kombiBg && s.mapHostMode !== 'native') {
            cv.image(kombiBg, bx, by, bw, bh);
            cv.strokeRoundRect(bx, by, bw, bh, 12, 1.2, '#1f3348');
        } else {
            cv.roundRect(bx, by, bw, bh, 12, '#060c15');
            cv.strokeRoundRect(bx, by, bw, bh, 12, 1.2, '#22364c');
            if (s.mapHostMode !== 'native') {
                const mw = s.mapHostMode === 'center_panel' ? 110 : 150;
                cv.rampRect(cx - mw, by + 16, mw * 2, bh - 44, 14, ['#07101d', '#142c44', '#07101d']);
                cv.polyline([[cx - 18, by + bh - 36], [cx + 4, cy + 8], [cx + 68, cy - 32]], 6, '#1a94ff');
            }
            for (const d of [-1, 1]) {
                const p = [[116, -98], [218, -94], [286, -48], [308, 6], [272, 78], [182, 98]].map(q => [cx + q[0] * d, cy + q[1]]);
                cv.polyline(p, 8, '#16304c');
                cv.polyline(p, 2.5, d < 0 ? aqua : '#ff6448');
            }
        }

        const scale = k => ({ compact: 0.85, large: 1.12, xlarge: 1.22 }[s[k]] || 1);
        function badge(key, x, y, w, h, content, plain) {
            const lit = selected === key;
            x = Math.max(bx + w / 2 + 4, Math.min(bx + bw - w / 2 - 4, x));
            y = Math.max(by + h / 2 + 4, Math.min(by + bh - h / 2 - 14, y));
            if (lit || !plain) cv.roundRect(x - w / 2, y - h / 2, w, h, 8, lit ? '#4a2130e8' : '#07111fd4');
            if (lit) cv.strokeRoundRect(x - w / 2, y - h / 2, w, h, 8, 2, red);
            content(x, y);
        }

        // Left-wing Speed (clean, no wireframe box)
        if (s.clusterSpeedOverlay !== 'off' || selected === 'speed_overlay') {
            badge('speed_overlay', cx - 186 + (s.speedOverlayNudgeX || 0) * 0.25, cy - 8 + (s.speedOverlayNudgeY || 0) * 0.28, 104, 72, (x, y) => {
                text(String(s.speedDisplayOffset === 'oem' ? 71 : 68 + Number(s.speedDisplayOffset || 0)), x, y + 10, 44 * scale('speedScale'), ink, 'center');
                text('km/h', x, y + 30, 16, muted, 'center');
            }, true);
        }

        // Right-wing Focus-Driven BC Preview (Trip Boomerang / TPMS / 3D Junction / Media)
        const rightMode =
            (focusedKey === 'widgetTrip' || focusedKey === 'tripArcTheme') ? 'trip' :
            (focusedKey === 'widgetTpms') ? 'tpms' :
            (focusedKey === 'cidJunctionCluster') ? 'junction' :
            (focusedKey === 'widgetMedia' || focusedKey === 'mediaBackdrop' || focusedKey === 'mediaShowAlbum') ? 'media' :
            (s.widgetTrip ? 'trip' : (s.widgetMedia ? 'media' : ''));
        const rx = cx + 182, ry = cy - 6;
        if (rightMode === 'trip') {
            const themeCols = {
                orange: '#ff7a14', blue: '#2db8ff', red: '#ff3838', gray: '#c8d4e0', auto: '#ff7a14',
            };
            const bc = themeCols[s.tripArcTheme] || '#ff7a14';
            cv.polyline([[rx + 28, ry - 44], [rx + 50, ry - 6], [rx + 36, ry + 42]], 10, '#1a2a3c');
            cv.polyline([[rx + 39, ry - 24], [rx + 50, ry - 6], [rx + 42, ry + 24]], 10, bc);
            cv.polyline([[rx + 42, ry + 24], [rx + 36, ry + 42]], 10, '#1d9cff');
            text('7.2', rx + 18, ry + 4, 30, ink, 'right');
            text('L/100', rx + 18, ry + 24, 15, muted, 'right');
        } else if (rightMode === 'tpms') {
            cv.roundRect(rx - 14, ry - 38, 28, 68, 10, '#182b40');
            cv.strokeRoundRect(rx - 14, ry - 38, 28, 68, 10, 1.5, '#6893b8');
            text('2.4', rx - 24, ry - 18, 16, green, 'right');
            text('2.4', rx + 24, ry - 18, 16, green, 'left');
            text('2.6', rx - 24, ry + 24, 16, green, 'right');
            text('2.6', rx + 24, ry + 24, 16, green, 'left');
        } else if (rightMode === 'junction') {
            const jImg = getPixmapAsset('junc');
            if (jImg) cv.image(jImg, rx - 58, ry - 36, 118, 59);
            else {
                cv.roundRect(rx - 58, ry - 36, 118, 59, 6, '#142a42');
                cv.polyline([[rx - 8, ry + 18], [rx - 2, ry - 6], [rx + 36, ry - 18]], 5, green);
            }
        } else if (rightMode === 'media') {
            cv.rampRect(rx - 32, ry - 34, 64, 54, 6, s.mediaBackdrop ? ['#144461', '#5eaad6'] : ['#223042']);
            for (let i = 0; i < 6; i++) {
                const hh = [10, 18, 26, 16, 30, 14][i];
                cv.fillRect(rx - 20 + i * 8, ry - 7 - hh / 2, 4, hh, ink);
            }
            text(s.mediaShowAlbum ? 'ALBUM' : 'MEDIA', rx, ry + 38, 16, muted, 'center');
        }

        // Top-center Turn Card
        if (s.clusterTurnCard || selected.indexOf('turn_card') === 0) {
            badge('turn_card', cx + (s.turnCardNudgeX || 0) * 0.28, by + 32 + (s.turnCardNudgeY || 0) * 0.30, 164 * scale('turnCardScale'), 42, (x, y) => {
                turn(x - 58, y, 0.72, aqua);
                text('350 m', x + 10 + (s.turnCardTextOffsetX || 0) * 0.25, y + 8, 22, ink, 'center');
            }, false);
        }

        // Bottom-center Lane Bar & ETA Pill (accurate low placement right above bottom OEM bar)
        if (s.amapLaneOutput !== 'off' || selected === 'cluster_cid_lane') {
            badge('cluster_cid_lane', cx + (s.clusterCidLaneNudgeX || 0) * 0.28, by + bh - 68 + (s.clusterCidLaneNudgeY || 0) * 0.26, 134 * scale('clusterCidLaneScale'), 34, (x, y) => {
                lanes(x, y - 1, 4, 0.80);
            }, false);
        }
        if (s.clusterEtaPill || selected === 'eta_pill') {
            badge('eta_pill', cx + (s.etaPillNudgeX || 0) * 0.28, by + bh - 34 + (s.etaPillNudgeY || 0) * 0.26, 184 * scale('etaPillScale'), 24, (x, y) => {
                text('22:48  ·  5.9 km', x, y + 7, 16, aqua, 'center');
            }, false);
        }
        if (s.gearDisplay !== 'off' || selected === 'gear_d') {
            badge('gear_d', cx + 178 + (s.gearNudgeX || 0) * 0.25, by + bh - 36 + (s.gearNudgeY || 0) * 0.26, 44, 28, (x, y) => {
                text('D4', x, y + 8, 20, aqua, 'center');
            }, false);
        }
    }

    if (page === 'nav' && (focusedKey === 'mapBezelFeather' || focusedKey === 'mapBezelFeatherCustomPx')) {
        const mode = focusedKey === 'mapBezelFeatherCustomPx' ? 'custom' : s.mapBezelFeather;
        const fw = require('./overlay_renderer').resolveMapFeatherPx(mode, s.mapBezelFeatherCustomPx);
        cv.roundRect(866, 351, 88, 36, 10, '#0a1f36e0');
        text(fw + ' px', 910, 376, 19, aqua, 'center');
    }
    if (page === 'clusterPause' || (page === 'nav' && focusedKey === 'clusterPause')) {
        cv.roundRect(572, 340, 676, 70, 10, card);
        text(word('pauseScope'), 586, 366, 19, '#d6e3f2', 'left', 648);
        text(word('pauseResume'), 586, 394, 19, aqua, 'left', 648);
    }
    if (page === 'nav' && focusedKey === 'mClusterMode') {
        cv.roundRect(572, 335, 676, 78, 10, card);
        cv.strokeRoundRect(572, 335, 676, 78, 10, 1.1, '#223a54');
        text(word('mClusterGearHint'), 586, 356, 20, '#d6e3f2', 'left', 648);
        text(word('mClusterMediaHint'), 586, 380, 20, '#d6e3f2', 'left', 648);
        text(word('mClusterBracketHint'), 586, 404, 20, aqua, 'left', 648);
    }
}

module.exports = { createMenu, pages, TABS };
