# My Dash

Painéis de ecrã inteiro e HUD para o iDrive 7 (MGU), pensados para o G31 530e. **Só testada em simulador, nunca num carro.** Licença: **GPL-3.0-or-later**.

- **21 painéis**, cada um com o seu filme de arranque:
  - do BCS CLUSTER (GPL-3.0), adaptados: M Sport, M Road, ID7 M, Neon Coast e Pocket Racer;
  - do Cluster Themes (MIT): M, M view, Vector, Sport e Retro 80s;
  - nossos: Costa Sul, Apex, GT, Telemetria, Pista, Carbono, Híbrido, Stealth, Blade, Turbina e Rota.
- **HUD independente**: os dez esquemas do Redline e nove skins nossas.
- Um painel e um HUD para cada modo: Electric, Hybrid, Sport e Battery Control.

## Arranque
Cerca de oito segundos: faixas de cor, o símbolo da skin em grande, cortes para preto, moldura de linhas, símbolo a brilhar e os mostradores a abrir. A sequência é a mesma em todas; cores, direção, fundo e símbolo são de cada skin. Escolhe-se *Completo*, *Curto* ou *Só abertura*. Ao mudar de modo de condução só corre a abertura; com o carro a andar é interrompido. No M Sport e no M Road, a luz, as linhas e o brilho passam por azul-claro, azul-escuro e vermelho, e o mesmo varrimento corre sobre o painel ao mudar de modo com o carro parado.

## Híbrido
Todos os painéis e todos os esquemas do HUD mostram a carga da bateria e a autonomia elétrica. Nos nossos onze painéis estão sempre visíveis; nos temas do BCS CLUSTER e do Cluster Themes escolhe-se bateria e autonomia, só uma delas ou nenhuma, e no HUD liga-se cada valor à parte. Um valor que o carro não diga não aparece. Nos esquemas normal, cápsula, digital e Arc do HUD, a nota da passagem tapa um ou ambos os valores por instantes.

## Potência elétrica e regeneração
- Ao lado do conta-rotações de cada painel, uma faixa segue a curva dele: azul a puxar, verde a regenerar, com o valor em kW. No ID7 M, no M e na Pista, o ramo esquerdo é a regeneração e o direito a potência; no Híbrido é o próprio anel esquerdo; no Pocket Racer é cheia a puxar e às riscas a regenerar.
- Com o motor a gasolina parado, o conta-rotações passa a kW: números, unidade e agulha, sem zona vermelha nem luzes de passagem. Pode limitar-se ao modo ELECTRIC ou desligar-se (*Painel: híbrido*).
- Os kW são **estimados**: o carro anuncia uma parte do máximo, que se multiplica pelos valores de *Potência elétrica máxima* (80 kW, o do 530e) e *Regeneração máxima* (60 kW, suposição nossa a acertar no carro). Com *Potência da bateria (pergunta à bateria)* ligada no HUD, usa-se a potência medida.
- No HUD, uma barra com zero ao meio mostra regeneração e potência em quase todos os esquemas. Em elétrico, a barra das rotações passa também a kW. *Só luzes* mostra apenas o número e *asas* só a barra, em elétrico.

## Painel
- M Sport, M Road, ID7 M e Neon Coast têm páginas (mapa, música, força G, viagem, potência, temperaturas, pneus), trocadas com o botão BC do volante; o Pocket Racer tem as que cabem nele. Mostram a bateria e, se o carro os disser, o cruise control e as portas abertas.
- Os do Cluster Themes têm valores à escolha em *Painel > Valores*. Os textos deles ficam em inglês.

## HUD
- Luzes de passagem que se adaptam à subida das rotações, ponto aprendido por mudança, nota de cada passagem, setas de redução, proteção do motor frio, pico, limitador, tempo de arranque, direções, piscas, Auto Hold, ângulo morto, pneus e até quatro valores.
- *Cores*: oito partes, quinze cores, em qualquer esquema. *Fluidez*: imediata, normal ou suave; até 60 imagens por segundo (mais trabalho para a unidade).
- As opções que dizem "pergunta ao motor", "à caixa" ou "à bateria" fazem pedidos de leitura de diagnóstico. Vêm desligadas.

## O que ficou de fora
- Do BCS CLUSTER: o emblema M e as suas animações (marca da BMW), BLACK UNIT 01 e PINK RACER ANYA (direitos das imagens por confirmar), os HUD deles e a licença de seis meses da app deles.
- Do Redline: o M Mode (só existe nos carros M), as páginas do ecrã central e um conjunto completo de opções por modo (aqui muda a skin; o resto é comum).

## O menu
O menu no ecrã central tem a disposição do Redline, com as nossas cores:
- **Rotações, Passagens, Aprendido, Tempos, Força, Kickdown, Frio e quente**: as páginas do Redline. Nas Rotações, a potência elétrica e a regeneração estão sempre por baixo da escala, e a escala passa a kW quando só há tração elétrica.
- **Painel, HUD, Assistentes**: o estúdio do Redline. À esquerda a pré-visualização, à direita as skins, em cima o modo de condução, em baixo os subseparadores com os controlos. As nossas nove skins de HUD aparecem como imagem; já com as suas cores; as dez do Redline mexem e mostram também os valores.
- **Cores do HUD**: acompanham a skin do painel, e mudam com ela (`hud_colours.js`). Nas skins que mudam de cor com o modo, e com o painel original da BMW, são as do modo. Em *HUD > Aspeto* e *HUD > Cores* muda-se tudo ou parte a parte.
- **Painel original da BMW com o nosso HUD**: em *Painel* escolhe-se *Painel da BMW*; o HUD continua a ser o que estiver escolhido em *HUD*.
- **Botão BC do volante** (`bc.js`): cinco toques seguidos passam ao painel seguinte, cinco segundos carregado passam ao HUD seguinte. Em *Botão BC* liga-se, desliga-se e escolhe-se que skins entram na volta. O botão continua a fazer o que faz na BMW: cada toque muda também a página do computador de bordo, e mantê-lo carregado pode repor médias ou distâncias. Os sinais são os que o BCS CLUSTER lê; neste carro ainda não foram vistos.
- **Definições > Ecrã central > Cores do menu**: My Dash, Racing, Elétrico, Cobre, Neon, Titânio ou *Como o painel*, que segue a skin do painel.

## Assistentes da BMW
- **Um só módulo** (`assist.js`) lê limite de velocidade, proibição de ultrapassar, ACC, cruise control, limitador, velocidade programada, distância e carro à frente, ângulo morto e Check Control, para todas as skins do painel e do HUD.
- **A BMW tem sempre prioridade.** Um pedido para assumir o volante, um aviso agudo ou qualquer conteúdo novo que a BMW ponha no quadrante abre um recorte no ecrã todo: painel, mapa, filme e HUD nossos saem da frente. Não há definição para desligar isto. Uma mensagem Check Control nova abre a janela onde a BMW a escreve.
- **Assisted Driving, faixa, colisão e mãos no volante**: não se conhece sinal que as apps possam ler. Com a condução assistida ativa, abre-se ao centro uma janela para a imagem original da BMW, e a velocidade passa para o lado nas skins que a tinham aí. Os nossos ícones para estas quatro só acendem se o carro disser o estado por uma palavra clara; os primeiros valores ficam no registo.
- **Ícones próprios de cada skin** (`assist_draw.js`): 21 estilos no painel e 19 no HUD. No separador *Assistentes* escolhe-se, um a um, se aparece, o tamanho, o lugar e a cor. Os avisos ficam nas cores de aviso, e nenhum ícone entra nos lugares da BMW, da câmara do condutor ou das luzes.
- Nos temas do BCS CLUSTER o sinal de limite é o original da BMW, a não ser que se desligue o sinal em *Painel: aspeto*.

**Nada disto foi visto num carro.** Antes de confiar, confirmar com o carro parado e depois num percurso conhecido que os avisos da BMW aparecem. As luzes de aviso e a letra P/R/N/D continuam a ser da BMW.

## Instalar
Precisa de `cluster-render` 0.11.8, `idrive7-renderd` 2.1.15 e, para o mapa, *Maps on cluster*. O BCS NAV, o BCS CLUSTER, o Cluster Themes e o HUD do Redline têm de estar desligados. Primeira vez com o carro parado: *Demonstração*, depois *Ligar painel* e *Ligar HUD*.

## Desenvolver
- `motores.js`: liga os temas `bcs_*` e `ct_*`; `panels.js`, `scene.js`: os nossos; `film.js`, `marks.js`, `boots.js`: arranque; `hybrid_badge.js`: híbrido nos temas `ct_*`; `assist.js`, `assist_draw.js`: assistentes; `menu.js`, `menu_skins.js`, `menu_pt.js`, `previews.pack`: o menu; `lab.js`, `shiftlab.js`, `kickdown.js`, `shiftdemo.js`, `shiftpages.js`: tempos da caixa (do Redline); `power.js`, `kw.js`: potência junto do conta-rotações e escala em kW; `hud*.js`, `redline.js`: HUD; `page.js`: ecrã central.
- Os ficheiros `bcs_*` e `ct_*` não se editam à mão: saem de `tools/import_bcs.js` e `tools/import_ct.js`, com as nossas alterações lá escritas.
- `tools/bake_fonts.py`, `tools/make_manifest.py`, `tools/make_thumbs.py`, `tools/make_previews.py`, `tools/bake_marks.py`; testes: `node kit/tools/test_my_dash.js`.

Créditos e licenças em `NOTICE`.
