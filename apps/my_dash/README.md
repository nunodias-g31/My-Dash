# My Dash

Dez painéis de ecrã inteiro e nove skins de HUD para o iDrive 7 (MGU), pensados para o G31 530e. **Ainda só testada em simulador, nunca num carro.**

- **Painéis**: Apex, GT, Telemetria, Pista, Carbono, Híbrido, Stealth, Blade, Turbina e Rota. Escolhe-se um para cada modo de condução, ou o da BMW.
- **HUD**: LED, Lâminas, Barra, Escala, Linha, Ponteiro, Órbita, Arco e Turbina. Funciona sem painel nosso, e escolhe-se à parte.
- **Mapa**: o do telemóvel, dentro do painel, através da app *Maps on cluster*. As direções vão para o HUD quando o telemóvel as envia.
- **Dados**: velocidade, potência ou rotações, modo, bateria, combustível, autonomias, óleo, temperatura exterior, horas, limite de velocidade e número de avisos ativos.

Precisa do `cluster-render` 0.11.8 ou mais recente e não usa o motor da BCS. O BCS NAV e o BCS CLUSTER têm de estar desligados.

## O que continua a ser da BMW
- As luzes de aviso, sempre por cima.
- A letra P/R/N/D, numa pequena janela em baixo.
- O texto dos avisos (Check Control): ao chegar um novo, abre-se uma janela durante 12 segundos.
- O estado do cruise control e dos assistentes **fica tapado**: ainda não se conhecem os sinais. A opção "abrir janelas dos assistentes da BMW" volta a mostrá-lo.

## Primeira vez
Com o carro parado: ligar *Demonstração*, depois *Painel* e *HUD*. A app começa desligada, e sai do ecrã se algo falhar.

## Desenvolver
- `panels.js`: os painéis; `hud_skins.js`: o HUD; `scene.js`: camadas e textos; `data.js` e `model.js`: valores do carro; `guard.js`: proteções no arranque.
- `python3 apps/my_dash/tools/bake_fonts.py` refaz as letras; `tools/make_manifest.py` refaz o `app.json`.
- `node kit/tools/test_my_dash.js` corre os testes.

## Créditos
Direções no HUD (`nav.js`, `navlog.js`, `hud-nav.js`, `nav-colours.js`): Redline, de idrive7-apps (MIT). `cluster_render_client.js`: MPL-2.0. Fontes: SIL Open Font License, textos em `tools/fonts`.
