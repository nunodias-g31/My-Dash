# My Dash

![My Dash application icon](apps/my_dash/icon.png)

**Personal BMW G31 530e plug-in hybrid project — iDrive 7 / MGU**

My Dash is an independently maintained personal-use dashboard and head-up display (HUD) remake and integration project. It was created for the author's own BMW G31 530e hybrid, not as a commercial product or an official BMW application.

It is **not an unmodified copy, repackaging or rebranding of any single existing application**. My Dash has its own application identity (`my_dash`), original dashboard and HUD designs, hybrid-specific features, settings and integration logic. It also deliberately reuses and adapts open-source components and selected themes from other projects under their respective licences. It is not a clean-room implementation, and no ownership of upstream code, artwork or designs is claimed.

The development and validation scope is exclusively the **BMW G31 530e plug-in hybrid with iDrive 7 (MGU)**. As of version 0.15.0, the documented tests are simulator tests targeting that configuration; physical validation in a vehicle has not yet been confirmed. No compatibility or safety guarantee is made for other BMW models, head units or software versions.

## Install for evaluation

**v0.15.0 is an experimental, source-published build for stationary evaluation, not a road-validated release.** The dashboards and the HUD are now drawn by a service of the head unit, `my-dash-d`, which the Store installs with the app: leaving the app no longer slows or stops them. It also adds the seven BCS CLUSTER HUD designs. Since v0.12.4 it removes the blanket full-cluster cutout triggered solely by an unidentified non-central BMW content ID. Native renderer arbitration, central BMW windows, critical-state fallback and lost-status fallback remain in place. The installer is built on the head unit using its own SDK; the public repository contains no BMW SDK or SDK-bundled install archives.

1. In the [MGU Store](https://github.com/robertnisipeanu/mgu-store), keep the original upstream sources: [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps) for `cluster-render` (0.11.8 or compatible newer) and [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps) for `idrive7-renderd` (2.1.15 or compatible newer). The My Dash source lists `my_dash` and its `my-dash-d` service, `my_nav`, `my_tube` and its `my-tube-d` service; it does not offer replacement copies of other apps or renderers.
2. Open **Sources → Add source**, enter `nunodias-g31/My-Dash`, choose **Branch** and select `main`.
3. Select **My Dash 0.15.0** and follow the Store's build and dependency checks. If the build or an interface check fails, stop and report the Store's error; do not override compatibility checks.
4. With the vehicle stationary, open My Dash. The dashboard and HUD overlays are off by default. Start in demo mode and keep the original BMW displays available. Check factory warnings, driver-assistance states, loss of data and the ability to return to the original displays before any road-use evaluation.

The installation/build has not yet been confirmed on a physical BMW. See the [application README](apps/my_dash/README.md#bmw-information-and-driver-assistance-integration) for the known signal limitations and safety considerations.

## My Nav (ID7)

![My Nav application icon](apps/my_nav/icon.png)

**My Nav 0.1.1** puts the phone's map (CarPlay, Android Auto) on the instrument cluster and the HUD, with directions, arrival time, speed, music, trip and tyres; every text and icon can be moved and resized. It is a modified version of [ID7 Cockpit+](https://github.com/Hyperionism/idrive7-cockpit-plus) by Hyperionism joined with the functions of [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps) by Robert Nisipeanu, and it uses the original `cluster-render` and `waze-on-cluster` services. Simulator tested only. See the [My Nav README](apps/my_nav/README.md).

## My Tube (ID7)

![My Tube application icon](apps/my_tube/icon.png)

**My Tube 0.1.0** is an experimental video application for stationary evaluation. The same `branch:main` source offers My Tube and its qualified ID7 service. Keep the original MGU Store dependency sources, including RideTube for `jap-node22`. Installation on a physical BMW has not yet been confirmed. See the [My Tube README](apps/my_tube/README.md) for requirements, testing and upstream attribution.

[![My Tube interface preview](docs/my-tube/home.webp)](apps/my_tube/README.md#interface-previews)

*Simulator preview using sample content. [View all six interface previews](apps/my_tube/README.md#interface-previews).*

## Development gallery

**My Dash v0.12.0 — simulator and demo previews.** These screenshots come from the application's own [preview pack](apps/my_dash/previews.pack) and [menu rendering code](apps/my_dash/menu.js), not from concept mockups or photographs of a vehicle. The values and navigation shown are simulated. The examples below do not establish that the corresponding vehicle signals have been validated on the road.

### Digital instrument cluster

**Maré (Tide) — new My Dash skin in v0.12.0**

![Maré hybrid cluster with navigation, speed, RPM, battery and power scale](docs/my-dash/gallery/cluster-mare.png)

| Apex — My Dash | Híbrido (Hybrid) — My Dash |
|---|---|
| ![Apex skin](docs/my-dash/gallery/cluster-apex.png) | ![Hybrid skin](docs/my-dash/gallery/cluster-hybrid.png) |
| **Blade — My Dash** | **Costa Sul (South Coast) — My Dash** |
| ![Blade skin](docs/my-dash/gallery/cluster-blade.png) | ![South Coast skin](docs/my-dash/gallery/cluster-south-coast.png) |
| **M Sport — BCS CLUSTER (adapted)** | **Vector — Cluster Themes (adapted)** |
| ![BCS CLUSTER M Sport theme with My Dash adaptations](docs/my-dash/gallery/cluster-bcs-m-sport.png) | ![Cluster Themes Vector layout with My Dash adaptations](docs/my-dash/gallery/cluster-ct-vector.png) |

### Head-up display

A selection of My Dash's HUD designs, with hybrid battery and electric range readouts. HUD and cluster skins can be selected independently.

| Maré (Tide) | Órbita (Orbit) |
|---|---|
| ![Maré HUD with a wave-shaped RPM scale](docs/my-dash/gallery/hud-mare.png) | ![Orbit HUD](docs/my-dash/gallery/hud-orbit.png) |
| **Lâminas (Blades)** | **Turbina (Turbine)** |
| ![Blades HUD](docs/my-dash/gallery/hud-blades.png) | ![Turbine HUD](docs/my-dash/gallery/hud-turbine.png) |

### Central display and configuration

The menu screens below were rendered in the new English interface with simulated telemetry. Pre-baked skin images retain their original labels.

**Cluster studio — skin selection and hybrid instrumentation**

![Cluster studio with electric range, charge, power and regeneration settings](docs/my-dash/gallery/menu-cluster.png)

**HUD studio — independent HUD skins and colour customisation**

![HUD studio with HUD style and colour controls](docs/my-dash/gallery/menu-hud.png)

**Driver-assistance studio — cluster**

![Cluster assistant settings for speed limits, ACC, cruise control, Assisted Driving, lane and blind spot warnings](docs/my-dash/gallery/menu-cluster-assistants.png)

**Driver-assistance studio — HUD**

![HUD assistant settings with sample warning icons and navigation directions](docs/my-dash/gallery/menu-hud-assistants.png)

**Revs and shift performance**

![Demo screen showing revs, gear, shift target, engine temperatures and regenerative power](docs/my-dash/gallery/menu-revs.png)

The adapted BCS CLUSTER and Cluster Themes screenshots retain their upstream attribution. The central menu and Redline-derived features are credited to Redline's authors; the original and adapted components remain subject to the licences and notices described below. See the [application NOTICE](apps/my_dash/NOTICE) for details.

## Respect for upstream projects

My Dash is intended to complement, not replace or impersonate, the existing iDrive application ecosystem.

- **BCS CLUSTER:** the five selected BCS themes retain their original visual identity and rendering approach as closely as possible. They are credited as BCS designs, not My Dash originals. The adaptations include BMW warning and driver-assistance overlays, plug-in hybrid instrumentation, localisation, startup integration and other compatibility changes. Certain logos, branded artwork and themes with unconfirmed distribution rights are excluded. The changes are documented in the [application's NOTICE](apps/my_dash/NOTICE) and [BCS import script](apps/my_dash/tools/import_bcs.js).
- **Redline:** the HUD engine, existing HUD layouts and related features are credited to the upstream Redline project; My Dash adds its own HUD designs and hybrid-specific integration.
- **Cluster Themes:** the selected layouts and their rendering code are credited to bimmer-lab.
- **Rendering infrastructure:** My Dash uses the existing shared `cluster-render` and `idrive7-renderd` infrastructure and the upstream rendering protocol. Its application and theme clients have their own identities, without requesting exclusive ownership of the BCS panel in the imported theme path. The intention is coexistence with other applications, not a dedicated exclusive rendering channel that blocks or disables them. Concurrent overlays on the same display may still conflict; compatibility with every application has not been validated.

The project is independent and is not affiliated with, endorsed by or sponsored by BMW AG, BCS Automotive Solutions, Redline's authors, bimmer-lab, Robert Nisipeanu or any other upstream contributor. Their names are used for identification and attribution. All third-party copyright and trademark rights remain with their respective holders.

## Repository contents and licences

| Path | Description | Upstream source | Licence |
|---|---|---|---|
| [`apps/my_dash`](apps/my_dash) | My Dash: 22 dashboard skins, 20 HUD layouts, hybrid instrumentation and driver-assistance integration | Original My Dash contributions and adaptations from BCS CLUSTER, Redline and Cluster Themes | [GPL-3.0-or-later](apps/my_dash/LICENSE); third-party terms in [NOTICE](apps/my_dash/NOTICE) |
| [`apps/my_tube`](apps/my_tube) | My Tube: video in the car (an unofficial client for YouTube) with My Dash's look, and its picture on the cluster and HUD while parked | Fork of BCS TUBE (BCS Automotive Solutions), a fork of RideTube (JustAnotherPU), with our changes | GPL-3.0-or-later; see its [NOTICE](apps/my_tube/NOTICE) |
| `apps/*` (other apps), `kit`, `deploy`, `third_party` | Imported applications and build kit | [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps) | [MIT](LICENSE-idrive7-apps), with component-specific licences where applicable |
| `idrive-apps` | Maps on cluster, cluster-render and waze-on-cluster | [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps) | See [LICENSE](idrive-apps/LICENSE) and [LICENSES](idrive-apps/LICENSES) |

Additional upstream sources: [BCS Automotive Solutions / bcs-apps](https://github.com/bcs-asia/bcs-apps) (the selected GPL-3.0-or-later BCS CLUSTER components) and [bimmer-lab / apps](https://github.com/bimmer-lab/apps) (MIT). Imported repository revisions are recorded in [UPSTREAM.md](UPSTREAM.md); the original kit documentation is in [docs/idrive7-apps](docs/idrive7-apps).

The [repository licensing notice](LICENSE) describes the mixed-licence structure. The complete My Dash application remains GPL-3.0-or-later ([GPL text](LICENSE-GPL)). The original contributions in four explicitly identified source files (`panels.js`, `hud_skins.js`, `boots.js` and `kw.js`) are additionally available under [MIT](LICENSE-MIT) at the recipient's option. This does not relicense any upstream work or change the licence of the combined application. The original [upstream MIT licence](LICENSE-idrive7-apps) and all other component licences remain intact. See the [copyright and attribution notice](NOTICE) for scope and provenance.

This project's personal-use motivation describes its development scope; it does not impose additional restrictions on the rights granted by the applicable open-source licences. Third-party licence texts and copyright notices must be retained. No permission is implied for proprietary software, third-party trademarks, artwork or other assets outside those licences.

## Free sharing, forks and non-commercial project philosophy

My Dash is a personal project made available to the community free of charge. The maintainer welcomes and authorises copying, redistribution, modification, forks and independent remakes of the licensed software, without seeking any additional permission or paying any licence fee to the maintainer, subject to the applicable open-source licences. Preserve the relevant copyright notices, attribution, licence texts and source-code availability obligations.

**The maintainer's express wish is that My Dash and its forks or remakes remain free of charge and are not commercialised under any circumstances.** Please do not sell, resell, monetise or place community distributions of this project behind a paywall. The project is intended for personal use, learning, development and free community sharing, not as a commercial product.

This is a voluntary community principle and a request from the maintainer, not an additional licence condition or an enforceable prohibition on commercial use. The GPL-3.0-or-later, MIT and other applicable licences continue to govern the software, including the commercial rights that they grant. Nothing in this statement modifies, restricts or withdraws those rights, and it does not grant rights to any third-party material outside its applicable licence.

## Experimental status and safety

My Dash is experimental and is not a certified instrument cluster or driver-assistance system. Its aim is to preserve the original BMW information and give factory warnings priority. This behaviour, including fault and communication-loss handling, still needs validation. Do not rely on the experimental displays for driving or safety-critical information; keep the original BMW displays available. See the [application README](apps/my_dash/README.md) for requirements, known limitations and the current testing status.

## Contribution and distribution guidelines

- Give each new application a unique ID in `app.json` and a matching folder name so it does not overwrite the original application.
- Preserve upstream copyright notices, licence files, attribution and change records. Respect the separate terms applying to each component.
- Do not upload proprietary BMW software, the `oap-sdk` directory, `.mgu` files, confidential data or assets for which distribution rights have not been established.
- Do not present upstream work as original My Dash work or imply endorsement by another project.

If a copyright holder or upstream maintainer identifies a specific attribution, licensing or asset concern, please contact the repository maintainer through GitHub with the relevant file or path so that it can be reviewed and, where necessary, corrected.
