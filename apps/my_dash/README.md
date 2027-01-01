# My Dash

Painéis de ecrã inteiro e HUD para o iDrive 7 (MGU), pensados para o G31 530e. **Só testada em simulador, nunca num carro.** Licença: **GPL-3.0-or-later**.

- **19 painéis**, cada um com o seu arranque:
  - do BCS CLUSTER (GPL-3.0), adaptados: M Sport, M Road, ID7 M, Neon Coast e Pocket Racer;
  - do Cluster Themes (MIT): GT3, M, M view, Vector, Sport, Minimal, Track, Drag, Rally, Retro 80s, Cruise, Dyno e Ribbon;
  - nosso: Costa Sul.
- **HUD independente**: os dez esquemas do Redline e nove skins nossas.
- Um painel e um HUD para cada modo: Electric, Hybrid, Sport e Battery Control.

## Painel
- M Sport, M Road, ID7 M e Neon Coast têm páginas (mapa, música, força G, viagem, potência, temperaturas, pneus), trocadas com o botão BC do volante; o Pocket Racer tem as que cabem nele. Mostram a bateria e, se o carro os disser, o cruise control e as portas abertas.
- Os do Cluster Themes têm valores à escolha em *Conteúdo*. Os textos deles ficam em inglês.

## HUD
- Luzes de passagem que se adaptam à subida das rotações, ponto aprendido por mudança, nota de cada passagem, setas de redução, proteção do motor frio, pico, limitador, tempo de arranque, direções, piscas, Auto Hold, ângulo morto, pneus e até quatro valores.
- *Cores*: oito partes, quinze cores, em qualquer esquema. *Fluidez*: imediata, normal ou suave; até 60 imagens por segundo (mais trabalho para a unidade).
- As opções que dizem "pergunta ao motor", "à caixa" ou "à bateria" fazem pedidos de leitura de diagnóstico. Vêm desligadas.

## O que ficou de fora
- Do BCS CLUSTER: o emblema M e as suas animações (marca da BMW), BLACK UNIT 01 e PINK RACER ANYA (direitos das imagens por confirmar), os HUD deles e a licença de seis meses da app deles.
- Do Redline: o M Mode (só existe nos carros M), as páginas do ecrã central e um conjunto completo de opções por modo (aqui muda a skin; o resto é comum).

## O que continua a ser da BMW
As luzes de aviso, a letra P/R/N/D e o sinal de limite nos temas do BCS CLUSTER. Os assistentes **ficam tapados**; "Abrir janelas dos assistentes da BMW" abre, nesses temas, a página ACC.

## Instalar
Precisa de `cluster-render` 0.11.8, `idrive7-renderd` 2.1.15 e, para o mapa, *Maps on cluster*. O BCS NAV, o BCS CLUSTER, o Cluster Themes e o HUD do Redline têm de estar desligados. Primeira vez com o carro parado: *Demonstração*, depois *Ligar painel* e *Ligar HUD*.

## Desenvolver
- `motores.js`: liga os temas `bcs_*` e `ct_*`; `panels.js`, `scene.js`: Costa Sul; `boots.js`: arranques; `hud*.js`, `redline.js`: HUD; `page.js`: ecrã central.
- Os ficheiros `bcs_*` e `ct_*` não se editam à mão: saem de `tools/import_bcs.js` e `tools/import_ct.js`, com as nossas alterações lá escritas.
- `tools/bake_fonts.py`, `tools/make_manifest.py`, `tools/make_thumbs.py`; testes: `node kit/tools/test_my_dash.js`.

Créditos e licenças em `NOTICE`.
