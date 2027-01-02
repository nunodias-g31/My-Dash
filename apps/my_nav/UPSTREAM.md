# De onde vem o My Nav

| Parte | Origem | Licença |
|---|---|---|
| Toda a app, menos o que está em baixo | [Hyperionism/idrive7-cockpit-plus](https://github.com/Hyperionism/idrive7-cockpit-plus) 0.10.14, commit 113b16a | GPL-3.0-only, com os termos do [NOTICE](NOTICE) |
| `waze_cluster_control.js`, `woc_words.js` | [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps), Maps on cluster 0.11.7 | GPL-3.0-or-later |
| `cluster_render_client.js` | o mesmo repositório, cluster-render | MPL-2.0 |
| `kit/`, `redline_nav.js`, `redline_hud_nav.js` | [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps) | MIT |
| `look.js`, `place.js`, `around.js`, `phone.js`, `words.js`, `test/` | My Nav | GPL-3.0-only |

O conjunto distribui-se em GPL-3.0-only.

## O que mudámos no Cockpit+ (desde 2 de janeiro de 2027, Nuno Dias)

- `menu.js` era `cockpit_menu.js`: novo desenho com separadores, página do telemóvel e página das posições.
- `overlay_renderer.js`: funciona com o `cluster-render` original (recorte do mapa em `around.js`, forma do mapa em `cluster-map-layouts.json`); cede à BMW e ao My Dash; cada texto e ícone com lugar e tamanho (`place.js`).
- `hud_nav_renderer.js`: cada parte das direções pode sair numa imagem à parte.
- `main.js`, `units.js`, `studio_cluster.js`, `diag_recorder.js`: ligações às peças novas, unidades métricas em português, nomes dos ficheiros.
- Duas falhas corrigidas, que também existem no original: a carga da bateria lida do sinal do híbrido ficava no primeiro valor (`signals.js`), e a linha "Mudança" do HUD saía vazia com a mudança do painel desligada. As temperaturas do HUD encurtam quando não cabem.
- `kit/`: português, letras com acentos, e a app constrói-se a partir da própria pasta. Saíram o chinês, o coreano e o russo dos textos do menu; as letras para títulos e ruas nessas línguas ficaram.
- Começa desligado. O ícone é nosso. O código QR de donativos deu lugar à ligação para o projeto.

O motor modificado passa as 102 provas do Cockpit+ (`test/run_tests.js` do projeto deles), postas de lado três diferenças de propósito: o recorte sem máscara do serviço, a forma pedida ao telemóvel e os nomes (da app e da ligação).
