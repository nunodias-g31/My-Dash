# My Dash

Painéis e HUD próprios para o BMW G31 530e (iDrive 7, MGU), mais as apps abertas que lhes servem de base e de ponto de partida para remakes.

| Pasta | O que é | Origem | Licença |
|---|---|---|---|
| `apps/my_dash` | A nossa app: 21 painéis com arranque próprio, leituras de híbrido e HUD com os esquemas e funções do Redline (só testada em simulador) | deste repositório, com temas do BCS CLUSTER e do Cluster Themes | GPL-3.0-or-later; partes de terceiros em `apps/my_dash/NOTICE` |
| `apps/*` (as outras), `kit`, `deploy`, `third_party` | 16 apps e o kit para as construir | [cauliflowermossgrape/idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps) | MIT (`LICENSE-idrive7-apps`); o que tem licença própria traz-na na pasta |
| `idrive-apps` | Maps on cluster, `cluster-render` e `waze-on-cluster` | [robertnisipeanu/idrive-apps](https://github.com/robertnisipeanu/idrive-apps) | ver `idrive-apps/LICENSE` e `idrive-apps/LICENSES` |

As versões importadas estão em [UPSTREAM.md](UPSTREAM.md). A documentação original do kit está em `docs/idrive7-apps`.

## Ao refazer uma app
- Dar-lhe um `id` novo em `app.json` e o mesmo nome à pasta, para não substituir a original no carro.
- Manter a licença e os créditos de origem.
- Nunca enviar para aqui a pasta `oap-sdk` nem ficheiros `.mgu`: contêm software da BMW.
