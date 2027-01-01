# My Dash

Painéis de ecrã inteiro e HUD para o iDrive 7 (MGU), pensados para o G31 530e. **Só testada em simulador, nunca num carro.**

- **23 painéis**, cada um com a sua animação de arranque (3 s). Dez são nossos: Apex, GT, Telemetria, Pista, Carbono, Híbrido, Stealth, Blade, Turbina e Rota. Treze são remakes dos temas do Cluster Themes: GT3, Motorsport (M), Moldura (M view), Vector, Sport, Minimal, Track, Drag, Rally, Digital (Retro 80s), Cruise, Dyno e Ribbon.
- **HUD independente**: nove skins nossas e sete esquemas do Redline, com as funções dele.
- Um painel e um HUD para cada modo: Electric, Hybrid, Sport e Battery Control.

## Painel
- Mapa do telemóvel dentro do painel (*Maps on cluster*), menos em Minimal, Drag e Dyno.
- Oito valores à escolha, avisos de óleo, água e turbo, cores de noite, emblema, edições festivas, unidades.
- Força g com rasto e máximos (Apex, Track, Rally), pneus (Track), 0-100 com recorde guardado (Drag), curva de potência e binário (Dyno), música (Vector).

## HUD
- Luzes de passagem que se adaptam à subida das rotações, ponto aprendido por mudança, nota de cada passagem, setas de redução, proteção do motor frio, pico, limitador, tempo de arranque.
- Direções, piscas, Auto Hold, ângulo morto, pneus e até quatro valores. Com o motor parado mostra os valores elétricos.
- As opções que dizem "pergunta ao motor", "à caixa" ou "à bateria" fazem pedidos de leitura de diagnóstico. Vêm desligadas.

## O que ficou de fora
- Do Redline: os esquemas Arc, Ramp e Dial e o M Mode, que seguem o HUD dos BMW M; as páginas do ecrã central; um conjunto completo de opções para cada modo (aqui muda a skin, o resto é comum).
- Do Cluster Themes: as quatro linhas de afinação do tema M, o nível de combustível lido ao motor e o fuso horário (usa-se a hora do carro).

## O que continua a ser da BMW
As luzes de aviso, a letra P/R/N/D e o texto dos avisos. O cruise control e os assistentes **ficam tapados** pelos painéis; "Abrir janelas dos assistentes da BMW" volta a mostrá-los.

## Instalar
Precisa de `cluster-render` 0.11.8, `idrive7-renderd` 2.1.15 e, para o mapa, *Maps on cluster*. O BCS NAV, o BCS CLUSTER e o HUD do Redline têm de estar desligados. Primeira vez com o carro parado: *Demonstração*, depois *Ligar painel* e *Ligar HUD*. A animação de arranque não aparece com o carro a andar.

## Desenvolver
- `panels.js`, `themes.js`: painéis; `boots.js`: arranques; `scene.js`: camadas, textos e valores; `hud_skins.js`: mostradores do HUD; `redline.js`: contas do Redline; `extras.js`: cronómetro, curva, música, festas; `page.js`: ecrã central.
- `tools/bake_fonts.py`, `tools/make_manifest.py`, `tools/make_thumbs.py`; testes: `node kit/tools/test_my_dash.js`.

Créditos e licenças em `NOTICE`.
