# My Nav

![My Nav icon](icon.png)

**O mapa do telemóvel no painel e no HUD do BMW, com a próxima manobra, as faixas, a hora de chegada, a velocidade, a música, a viagem e os pneus.** Uma só app para o que fazem o [Maps on cluster](https://github.com/robertnisipeanu/idrive-apps) e o [ID7 Cockpit+](https://github.com/Hyperionism/idrive7-cockpit-plus), com o aspeto do My Dash. Gratuita, sem bloqueios.

*The phone's map on the cluster and the HUD, with directions and car data. One app for what Maps on cluster and ID7 Cockpit+ do. Portuguese and English.*

> My Nav is a **modified version of ID7 Cockpit+ 0.10.14** by Hyperionism, changed by Nuno Dias from 2 January 2027. It is not the official Cockpit+ and is not endorsed by its author. See [UPSTREAM.md](UPSTREAM.md) and [NOTICE](NOTICE).

Versão 0.1.1, **experimental: só foi vista no simulador, nunca num carro.** Começa desligada.

## O que faz

| Separador | |
|---|---|
| **Mapa** | grande entre os mostradores, pequeno no lugar da BMW, ou só o original; degradê e margem; pausa por modo de condução; cores do mapa do CarPlay |
| **Direções** | cartão da manobra e hora de chegada: quando aparecem, tamanho, fundo; faixas; o cartão do mapa pequeno |
| **Painel** | velocidade em números; cartão da direita (música, viagem e consumo, pneus), que passa com o botão BC; bateria, temperaturas, travagem |
| **HUD** | as nossas direções, o mapa do telemóvel, ou só a BMW; rua, saída, faixas, cruzamento, carro da frente e três linhas de dados à escolha |
| **Telemóvel** | CarPlay e Android Auto: estado, aplicar e remover a correção, zoom, reiniciar, captura (as funções do Maps on cluster) |
| **Posições** | o lugar e o tamanho de **cada texto e cada ícone**, no painel e no HUD. A seta, a distância e a rua do cartão movem-se separadas |
| **Sistema**, **Registos** | língua, cores, unidades, alertas; sensores e registos para o telemóvel por código QR |

## Instalar

1. Na Loja, junte as fontes `robertnisipeanu/idrive-apps` e `nunodias-g31/My-Dash` (Branch, `main`). O My Nav usa os serviços **originais** `cluster-render` (0.11.8) e `waze-on-cluster` (0.21.8), os mesmos do My Dash.
2. Instale o My Nav e reinicie a unidade quando a Loja pedir.
3. No carro: Instrumentos, Zona central: **Vista de mapa**.
4. Com o carro parado, abra o My Nav. Em **Telemóvel**, confirme que o CarPlay ou o Android Auto tem a correção aplicada; em **Sistema**, ligue o My Nav.
5. Ligue de novo o telemóvel: só então desenha o mapa na forma larga.

Desligue o BCS NAV e o Cockpit+ original se os tiver: usam os mesmos lugares do painel e do HUD.

## Com as outras apps

- **BMW:** os avisos vêm sempre primeiro. Com o aviso do cinto, ou algo que não conhecemos ao centro, abre-se ali uma janela para a BMW e o resto fica. Algo que não conhecemos noutro lugar tira-nos do painel. O HUD só cede ao que a BMW mostrar no próprio HUD. Se for uma vista normal, aceite-a em Sistema, com o carro parado. A vista de assistência também nos tira do painel (pode desligar-se).
- **My Dash:** com uma skin ligada fica a skin, e o mapa aparece na janela dela. Em Mapa pode pôr o My Nav por cima. No HUD é igual.
- **My Tube:** o vídeo, com o carro parado, fica por cima do My Nav.

## O que ainda não se sabe

- Nada foi provado num carro. O recorte do mapa grande é feito por nós (o serviço original não tem máscara): se as pontas saírem escuras, encurte o degradê ou aumente a margem.
- O zoom, o enquadramento e o filtro do mapa no HUD, e o cruzamento recortado do mapa, só existem no serviço de mapa do Cockpit+. Com o original, essas opções não aparecem; o tamanho e o lugar do mapa no HUD funcionam.
- A imagem 3D do cruzamento e as faixas do Amap precisam do `cockpit-fullview` do Cockpit+, e servem sobretudo apps de mapas da China.

## Provas

```
node apps/my_nav/test/test_my_nav.js
python3 kit/tools/build.py my_nav        # precisa do oap-sdk do carro
```
