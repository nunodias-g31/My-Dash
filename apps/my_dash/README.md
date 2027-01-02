# My Dash

**Personal-use BMW G31 530e plug-in hybrid dashboard and HUD remake for iDrive 7 (MGU).**

My Dash is a separate, independently maintained application (`my_dash`), combining original designs and hybrid-specific functionality with attributed, licensed open-source components. It is not an unmodified copy or a rebranding of any single existing application, nor is it a clean-room implementation.

Its development and testing scope is exclusively the author's BMW G31 530e hybrid configuration. **As of v0.15.0, testing documented in this repository has taken place in the simulator only; physical vehicle validation has not been confirmed.** Other vehicle configurations are not supported or validated by this project.

My Dash is experimental, not an official or certified BMW product. It is not affiliated with or endorsed by BMW AG, BCS Automotive Solutions, the Redline authors, bimmer-lab or the upstream renderer maintainers.

See the [development gallery on the repository's front page](../../README.md#development-gallery) for simulator previews of the cluster skins, HUDs and configuration menus.

## Installation and validation

The public Store catalogue includes My Dash alongside My Nav and My Tube. For v0.15.0, follow the [installation instructions on the repository front page](../../README.md#install-for-evaluation). The MGU Store builds the package on the target head unit with its own BMW SDK; no SDK-bundled packages are published. The application overlays remain off by default for the first stationary evaluation. Physical installation and vehicle signal validation are still pending.

**v0.12.4 validation:** the BMW-priority regression suite and full local My Dash unit/menu simulator suite passed, and the offline preview build completed. The app builds using the authorised SDK on the target MGU; installation, actual visibility of original BMW warnings and road behaviour remain unconfirmed.

## Upstream attribution and theme preservation

- **BCS CLUSTER 1.48.1**, Copyright (C) 2026 BCS Automotive Solutions, [bcs-asia/bcs-apps](https://github.com/bcs-asia/bcs-apps), GPL-3.0-or-later: the five selected themes retain their recognisable visual designs and original rendering approach. They are derived BCS themes, not My Dash originals. My Dash adds BMW warnings and driver-assistance overlays which were not fully integrated in the selected layouts, hybrid information and power/regeneration scales, localisation, startup integration and non-exclusive renderer integration. There are also changes to certain logos, artwork, fonts and other theme details; these are not represented as byte-for-byte unchanged themes. Branded emblems and assets with unconfirmed redistribution rights are excluded as documented in [NOTICE](NOTICE).
- **Redline**, [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps), MIT: upstream HUD layouts, rendering and signal modules, shift functions and performance analysis. My Dash adds original HUD layouts, colours, plug-in hybrid values, per-mode skin selection and its own integration. Existing upstream work remains credited.
- **Cluster Themes**, Copyright (c) 2026 bimmer-lab, [bimmer-lab/apps](https://github.com/bimmer-lab/apps), MIT: five adapted dashboard layouts and their rendering components.
- **Shared renderer**, Robert Nisipeanu, [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps): the existing renderer infrastructure and client protocol, with applicable component licences including MPL-2.0 for the client.

The original rendering services and their interfaces are reused; My Dash does not introduce a separate proprietary renderer or demand exclusive ownership of the imported BCS dashboard themes. The import removes the BCS theme path's exclusive rendering request and gives My Dash distinct client identities. The purpose is interoperability, not denying other applications access to the shared renderer, disabling them or replacing them. Simultaneous rendering on the same display may still produce conflicts and must be coordinated; universal compatibility has not been established.

The [import scripts](tools) and [NOTICE](NOTICE) document the adapted components and modifications. The original source revisions for the imported repositories are recorded in [UPSTREAM.md](../../UPSTREAM.md).

My Dash is licensed under [GPL-3.0-or-later](LICENSE), with the applicable third-party notices and licences preserved. An additional [MIT licence option](../../LICENSE-MIT) is offered for the copyright holder's original contributions in `panels.js`, `hud_skins.js`, `boots.js` and `kw.js`, as identified in the [repository licensing notice](../../LICENSE). This does not relicense any upstream material or change the GPL-3.0-or-later licence of the complete application. The author's personal-use purpose does not restrict rights granted under those licences. No upstream trademark rights or rights to proprietary software or unrelated artwork are granted by this project. The upstream BCS licence and application identity remain separate from My Dash; no affiliation or permission to use proprietary versions or assets is implied.

## Free sharing, forks and non-commercial project philosophy

My Dash is a personal project made available to the community free of charge. The maintainer welcomes and authorises copying, redistribution, modification, forks and independent remakes of the licensed software, without seeking any additional permission or paying any licence fee to the maintainer, subject to the applicable open-source licences. Preserve the relevant copyright notices, attribution, licence texts and source-code availability obligations.

**The maintainer's express wish is that My Dash and its forks or remakes remain free of charge and are not commercialised under any circumstances.** Please do not sell, resell, monetise or place community distributions of this project behind a paywall. The project is intended for personal use, learning, development and free community sharing, not as a commercial product.

This is a voluntary community principle and a request from the maintainer, not an additional licence condition or an enforceable prohibition on commercial use. The GPL-3.0-or-later, MIT and other applicable licences continue to govern the software, including the commercial rights that they grant. Nothing in this statement modifies, restricts or withdraws those rights, and it does not grant rights to any third-party material outside its applicable licence.

## Dashboard and HUD

- **22 dashboard skins**, each with its own startup sequence:
  - BCS CLUSTER adaptations: M Sport, M Road, ID7 M, Neon Coast and Pocket Racer.
  - Cluster Themes adaptations: M, M view, Vector, Sport and Retro 80s.
  - Original My Dash designs: Costa Sul, Apex, GT, Telemetria, Pista, Carbono, Híbrido, Stealth, Blade, Turbina, Rota and Maré.
- **20 independent HUD layouts:** ten from Redline and ten original My Dash designs.
- Select a dashboard and HUD independently for Electric, Hybrid, Sport and Battery Control.
- The original BMW instrument cluster can be retained while using the selected My Dash HUD.

**Maré** has a bladed speedometer, a city in perspective with a blue route when no map is shown, and a wavy ribbon that carries the revs, or kW in electric operation, with regeneration in green on the same ribbon. The Maré HUD has the same ribbon with a scale: 0 to 7, or kW with zero 30% of the way along.

## Size, position and map

Each dashboard skin has its own settings under *Dashboard > Size and place* (`fit.js`):

- **The cluster:** width, height and position, with *Fill the screen* and *Fill every skin*. BMW's own places (gear, lamps and driver camera) do not move; they are cut out of the resized dashboard. On resized BCS layouts the lamp cut-out can hide small parts of the drawing.
- **The map** (Waze or Google Maps, through *Maps on cluster*): size, position and edge fade. On the BCS and Cluster Themes layouts it is an additional My Dash map placed over the theme.

## Language

*Língua / Language* in the settings selects Portuguese or English for the menu, dashboards, HUD and readings (`lang.js`). Skin pictures in the menu are fixed and show Portuguese text. In Portuguese, Cluster Themes labels have no accents, because their typefaces lack them.

## Startup

The full sequence lasts approximately eight seconds: coloured bands, skin symbol, transitions to black, line frame, illuminated symbol and opening gauges. Its colours, direction, background and symbol vary by skin. Choose *Full*, *Short* or *Opening only*. Only the opening runs on a driving-mode change; the animation is interrupted when moving. M Sport and M Road have light-blue, dark-blue and red startup accents and a similar sweep when changing modes with the car stationary.

## Plug-in hybrid instrumentation

The dashboard skins and HUD layouts support battery charge and electric range. On the twelve original My Dash dashboards these are always visible; BCS and Cluster Themes layouts allow selection of charge, range, both or neither. HUD values are individually configurable. Unavailable vehicle values are omitted. On the Standard, Pill, Digital and Arc HUD layouts, the shift-rating overlay may temporarily cover one or both hybrid values.

- A power/regeneration track beside the tachometer follows its shape, blue for propulsion and green for regeneration, with a kW value. ID7 M, M and Pista use separate branches; Híbrido uses the left ring; Pocket Racer uses solid and striped fills.
- With the combustion engine stopped, the tachometer can change to a kW scale, without the redline or shift lights. This may be restricted to Electric mode or disabled.
- Power is **estimated** from the vehicle's relative-power signal and configurable maximum values (80 kW electric power and an assumed 60 kW regeneration maximum, to be verified on the vehicle). If optional diagnostic battery-power reading supplies measured power, that value is used instead.
- Most HUD layouts show a centred power/regeneration bar, and the tachometer bar can become a kW display in electric operation. Lights-only and Wings have reduced electric-mode displays.

## Dashboard pages and HUD

M Sport, M Road, ID7 M and Neon Coast have map, music, G-force, trip, power, temperature and tyre pages selected with the BC stalk button; Pocket Racer supports the pages that fit its layout. Battery, doors and cruise-control data are displayed when the corresponding signals are available. Cluster Themes values can be selected in the dashboard settings.

The HUD includes adaptive shift lights, learned shift points by gear, shift ratings, downshift prompts, cold-engine RPM warnings, peak RPM, limiter indication, launch timing, navigation directions, indicators, Auto Hold, blind-spot indication, tyre information and configurable readouts. Colours can be customised by display element, with up to 60 FPS available at increased MGU processing cost. Optional engine, gearbox and battery diagnostic requests are disabled by default.

## Menu and controls

The central-screen menu follows the Redline-style organisation, with My Dash colours and additional settings.

- **RPM, Shifts, Learned, Times, Force, Kickdown, Cold and hot:** performance pages; RPM also displays electric power and regeneration, changing to kW during electric propulsion.
- **Dashboard, HUD and Assistants:** preview skins, select a driving mode, and configure dashboard, HUD and individual assistant indicators. The ten Redline HUD previews are animated; the ten original HUD previews use images with their skin colours.
- **HUD colours:** follow the selected dashboard skin or driving mode by default; change the palette or individual colours.
- **BC stalk button (`bc.js`):** five consecutive presses cycle the dashboard; holding for five seconds cycles the HUD. Both behaviours and the selectable skins can be configured. This does not suppress the original BMW BC function; presses can change onboard-computer pages and a long press may reset averages or distances. These signals have not yet been observed on the target vehicle.
- **Central-screen themes:** My Dash, Racing, Electric, Copper, Neon, Titanium or matching the dashboard.

## Its own service (v0.15.0)

The head unit slows, and sometimes stops, an app in the background. Up to v0.14.0 the dashboards and the HUD were drawn inside the app, so they stalled once it was left. BCS CLUSTER draws from a service of the head unit (`bcs-cluster-d`); My Dash now does the same.

- **`my-dash-d`** (`service/`, packed into `packages/my-dash-d` by `tools/make_service.py`) runs the same engine as the app (`engine.js`) as user `hmi_5000` in `standard.slice`, from the start of the head unit. It listens to the car and draws through `cluster-render`; it writes nothing to the car. No licence or activation code.
- **The app** is its control panel (`link.js`, `wire.js`, `/run/my-dash-d/ctl.sock`). Signals the car gives only to apps, and diagnostic reads only an app may make, go through it; those values stop changing if the head unit stops the app.
- **Without the service**, or 30 s without an answer, the app draws by itself as before. Never both at once.
- **It draws nothing** before the app has been there once, five minutes after a start without the app (once the car stands), or after three starts in a row that did not last, until the app is there again.
- In the simulator, with the app frozen for 15 s, the dashboard and the HUD went on. Which signals this car gives the service is only known in the car: `journalctl -u my-dash-d -b` says how many.

`tools/test_service.js` runs the packaged service against a made-up car, renderer and app.

**BCS HUD designs.** Apex, M Road, ID7 M, Black Unit, Neon Coast, Pocket Racer and Pink Racer (`hud_bcs.js`, `bcs_hud_scene.js`, `bcs_hud_designs.js`), for any driving mode and beside any dashboard; BCS dashboards set to *match* now use their own. Added here: a kW scale while the combustion engine is off, Portuguese and English words, and our driver-assistance icons and directions.

## Second look in the car (v0.14.0)

The owner's report on v0.13.0, and what changed. The figures are from the simulator (Node 8.16.2, menu closed); they still have to be confirmed in the car.

- **Cluster and HUD stalling once the app was left, mostly while driving.** The likely cause: the HUD gauges were repainted and sent whole. The Maré gauge alone sent 1 to 2 MB a second, over a link that carries 5.5 MB a second for every app and that cluster-render slows to 2 MB a second when it struggles. Each gauge is now two pictures painted once (lit and unlit) and only the piece around the pointer is sent: 2 to 11 KB a step, held to about 400 KB a second (a whole picture, 200 KB at most, still goes when the mode or the colours change). The dashboard sends 110 to 130 messages a second instead of 540. Readings and text run 15 times a second and only the needles 60.
- **A busy head unit.** Steps that come late, not only steps that take long, now slow everything together (dashboard, Cluster Themes, HUD) to an even 30, then 20 a second (`pace.js`), and back up after 8 calm seconds.
- **The box around the gear letter.** Our window was wider than BCS CLUSTER's and showed BMW's own bar and the end of "BATTERY CONTROL". It is now the same window, and our art fades to black around it.
- **The twelve skins.** Redrawn: light tubes with depth, flowing energy, slow light veils, speed streaks (off when standing) and maps without a frame, which melt into the scene. In the simulator each costs less to draw than the three BCS themes measured beside them.

`tools/test_load.js` keeps the data per step, the gear window and the shader inputs within these limits.

## First look in a car (v0.13.0)

On 2 January 2027 the owner ran My Dash in his G31 530e (parked). What the photographs showed, and what changed:

- **Covered content.** *Fill the screen* enlarged the skins under the hood, the driver camera and the gear letter. The twelve My Dash skins are laid out again for the free areas measured in those photographs (`panels.js` `ZONES`, `HOOD`), sizes saved by earlier versions go back to normal once, and the button now restores the right size. `tools/test_zones.js` checks every skin, mode and value width.
- **Black box with the gear.** BMW draws it when its own gear letter is covered; our window was about 60 px too far left. Moved; not yet seen again in the car.
- **HUD skins all looked the same, signs without their ring.** The likely cause is that the cluster does not draw our heavier shaders. The ten HUD gauges (`gauges.js`) and the assistant icons (`icon_px.js`) are now pictures.
- **Stuck after a BCS theme.** Not reproduced in the simulator. Changing to or from a BCS or Cluster Themes skin now closes everything before opening the next one, and the *Cluster* tab says if cluster-render's loss guard has put My Dash aside until the next ignition cycle.
- **Battery `--`.** This car did not announce its charge; the cluster now uses the value the HUD reads from the battery, when that readout is on.
- A busy head unit drops My Dash from 60 to 30 steps a second until it recovers.

## Smoothness (v0.12.5)

Needles, bars and the HUD gauge move 60 times a second in every skin (the My Dash skins and the HUD were at 30, the Cluster Themes at 20). Between two of the car's readings, which come 10 to 20 times a second, `chase.js` follows the last movement with the method of BCS CLUSTER (`bcs_glide.js`, BCS Automotive Solutions, GPL-3.0-or-later). Written numbers, alerts and shift lights always use the car's own value. In the simulator the My Dash skins are lighter to draw than the five BCS-derived ones. None of this has been measured in a car. `tools/test_chase.js` checks it. The HUD's rate is in *HUD* > frames per second (`hudFps`).

## BMW information and driver-assistance integration

The aim is to preserve the original BMW warning and assistance information rather than obscure it with a custom dashboard.

- A common, read-only assistant-data module (`assist.js`) processes available traffic-sign speed limits, no-overtaking indications, ACC, conventional cruise control, limiter, set speed, following distance, lead vehicle, blind spot and Check Control information.
- The BMW-priority mechanism is designed to expose the original BMW display when driver-intervention requests, critical warnings or new BMW content are detected. Check Control has its own viewing window. The mechanism requires further validation; its detection logic does not guarantee that all original warnings will always remain visible.
- Assisted Driving, lane guidance, collision and hands-on-wheel states do not yet have fully verified readable signals. A window is intended to show the native BMW assistance graphic when available. Custom indicators are only used when a recognised state is received.
- `assist_draw.js` provides individual indicator designs for the 22 dashboard and 20 HUD layouts, with adjustable placement, size and colours. Warning colours and factory-display regions are protected by placement logic. Real-world layout and signal behaviour remain unverified.
- The BCS-derived layouts retain the native BMW speed-limit sign when the corresponding setting is enabled. Availability of no-overtaking and other signs depends on the received vehicle data.

**How stale and critical information is handled (since v0.12.1):**

- **Critical states:** the critical state of the older display-data interface is treated as a driver alarm, like the newer one's take-over request. A lamp state My Dash does not recognise also gives the whole screen to BMW. An alarm from one source is not cancelled by another source, nor by silence; it ends when the same source reports another state or the car is switched off.
- **Stale data:** signals that can be re-read are read again every four seconds and expire shortly after they stop answering (10 s for cruise control, 15 s for signs). Signals that only report changes are dropped when their vehicle service becomes unavailable.
- **BMW content (changed in v0.12.4):** unidentified central content, including the seat-belt panel, still opens a window instead of hiding the entire skin. An unidentified non-central content ID is recorded for diagnosis but no longer triggers a full-cluster cutout by itself. The unmodified upstream renderer and BMW retain their own slot arbitration and warning locks. A known warning outside the central area or loss of slot status still yields the cluster; a driver alarm or unknown driver-assistance lamp state still yields both cluster and HUD. These are separate from an unidentified layout ID. The visibility of original warnings and the geometry of the central window have not been verified in a physical car; evaluate while parked.
- **Accepting a view:** some ordinary BMW views are not in the known list, so a central window may remain open. The *Cluster* tab and *Assistants > BMW priority* show the identifier and let the driver accept it as a normal view, only when parked and with no active Check Control message. The seat-belt warning can never be accepted.

**Remaining limitations:** when only the FASuS interface reports cruise control, a critical state cannot be told from an active one, and a lost update is noticed only if the service itself goes away. Lane, collision and hands-on-wheel states have no verified signal. Warnings drawn by the instrument cluster itself are expected to take My Dash off the screen through the cluster's own slot lock, as documented by the renderer project; this has not been verified on the target car. Vehicle validation must be completed before any road use. Factory warning indicators, gear information and original safety systems must remain available. Never rely on My Dash as a replacement for them.

## Rendering and compatibility

My Dash retains the upstream shared rendering services:

- `cluster-render` 0.11.8
- `idrive7-renderd` 2.1.15
- *Maps on cluster* for the optional map view.

The BCS-derived rendering path uses the shared renderer and does not request exclusive panel ownership. My Dash uses independent client IDs and the existing renderer interfaces; it is not intended to block other applications or require their removal.

Coexistence is a design goal, not a guarantee of simultaneous use on the same surface. For initial controlled validation, turn off conflicting BCS NAV, BCS CLUSTER, Cluster Themes and Redline HUD overlays as necessary; do not uninstall or replace unrelated applications. With the vehicle stationary, use the demonstration mode first. Keep the original BMW instrument display enabled until all information and failure modes are validated. No road-use readiness is claimed.

## Upstream functionality not included

- BCS CLUSTER: BMW M emblems and their branded animations, the BLACK UNIT 01 and PINK RACER ANYA themes and associated imagery whose rights have not been verified, its HUD layouts, and original application-management/licensing components. My Dash does not act as the official BCS application or confer access rights to that application.
- Redline: M Mode (not applicable to the target G31 530e) and a complete separate configuration profile for every driving mode. My Dash has adapted performance pages and per-mode dashboard/HUD selection, with other options shared.

## Development

- `motores.js`: BCS and Cluster Themes integration; `panels.js`, `scene.js`: original dashboard rendering; `film.js`, `marks.js`, `boots.js`: startup; `hybrid_badge.js`: hybrid data on adapted Cluster Themes.
- `assist.js`, `assist_draw.js`: assistant data and indicators; `bc.js`: BC controls; `menu.js`, `menu_skins.js`, `previews.pack`: central-screen menu; `fit.js`: size, position and map; `lang.js`: languages.
- `lab.js`, `shiftlab.js`, `kickdown.js`, `shiftdemo.js`, `shiftpages.js`: adapted Redline performance features; `power.js`, `kw.js`: electrical power and kW scale; `hud*.js`, `seg.js`, `redline.js`: HUD.
- Generated `bcs_*` and `ct_*` files should be updated via `tools/import_bcs.js` and `tools/import_ct.js`, keeping upstream notices and the adaptation record intact.
- Build tools: `tools/bake_fonts.py`, `tools/make_manifest.py`, `tools/make_thumbs.py`, `tools/make_previews.py`, `tools/bake_marks.py`.
- Simulator/unit tests: `node kit/tools/test_my_dash.js` from the repository root.

See [NOTICE](NOTICE) for detailed contributor credits, copyright statements, licences, asset exclusions and modifications. Do not distribute proprietary BMW software, unlicensed artwork or other materials outside the applicable licences. Concerns about specific files or attribution are welcome through the repository's issue tracker.
