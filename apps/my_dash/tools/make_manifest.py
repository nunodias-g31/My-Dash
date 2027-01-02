"""Escreve apps/my_dash/app.json.   python3 apps/my_dash/tools/make_manifest.py
As definições do HUD são as do Redline (os mesmos nomes, lidos por hud.js), em português; os sinais são os dele mais os nossos."""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
RL = json.load(open(os.path.join(D, '..', 'redline', 'app.json'), encoding='utf8')); RS = {s['key']: s for s in RL['settings']}
PN = [('b_msport', 'M Sport'), ('b_mroad', 'M Road'), ('b_id7', 'ID7 M'), ('b_neon', 'Neon Coast'), ('b_pocket', 'Pocket Racer'), ('costa', 'Costa Sul'), ('c_m', 'M'), ('c_mview', 'M view'), ('c_vector', 'Vector'), ('c_sport', 'Sport'), ('c_retro', 'Retro 80s'),
      ('apex', 'Apex'), ('gt', 'GT'), ('telemetria', 'Telemetria'), ('pista', 'Pista'), ('carbono', 'Carbono'), ('hibrido', 'Híbrido'), ('stealth', 'Stealth'), ('blade', 'Blade'), ('turbina', 'Turbina'), ('rota', 'Rota'), ('mare', 'Maré')]
HD = [('led', 'LED'), ('laminas', 'Lâminas'), ('barra', 'Barra'), ('escala', 'Escala'), ('linha', 'Linha'), ('mare', 'Maré'), ('ponteiro', 'Ponteiro'), ('orbita', 'Órbita'), ('arco', 'Arco'), ('turbina', 'Turbina'),
      ('bcs_apex', 'BCS: Apex'), ('bcs_mroad', 'BCS: M Road'), ('bcs_id7', 'BCS: ID7 M'), ('bcs_black', 'BCS: Black Unit'), ('bcs_neon', 'BCS: Neon Coast'), ('bcs_pocket', 'BCS: Pocket Racer'), ('bcs_pink', 'BCS: Pink Racer'),
      ('standard', 'Redline: normal'), ('minimal', 'Redline: só luzes'), ('wings', 'Redline: asas'), ('digital', 'Redline: digital'), ('vfd', 'Redline: VFD'), ('vector', 'Redline: contornos'), ('arc', 'Redline: Arc'), ('ramp', 'Redline: Ramp'), ('dial', 'Redline: Dial'), ('pill', 'Redline: cápsula')]
MODES = [('Ev', 'Electric', 'b_mroad'), ('Hy', 'Hybrid', 'b_id7'), ('Sp', 'Sport', 'b_msport'), ('Bc', 'Battery Control', 'rota')]
COL = [('auto', 'Conforme o modo'), ('azul', 'Azul'), ('agua', 'Verde-água'), ('laranja', 'Laranja'), ('branco', 'Branco'), ('ambar', 'Âmbar'), ('vermelho', 'Vermelho'), ('violeta', 'Violeta')]
SL = [('auto', 'O do painel'), ('range', 'Autonomia'), ('erange', 'Autonomia elétrica'), ('soc', 'Bateria'), ('fuel', 'Combustível'), ('temp', 'Temperatura exterior'), ('clock', 'Horas'), ('oil', 'Óleo'), ('coolant', 'Água'), ('gearbox', 'Óleo da caixa'), ('intake', 'Ar de admissão'), ('boost', 'Turbo'),
      ('torque', 'Binário'), ('power', 'Potência'), ('rpm', 'Rotações'), ('g', 'Força g'), ('gbest', 'Força g máxima'), ('avg', 'Velocidade média'), ('peak', 'Pico do turbo'), ('point', 'Ponto de passagem'), ('last', 'Última passagem'), ('best', 'Melhor 0-100'), ('fl', 'Pneu frente esq.'), ('fr', 'Pneu frente dir.'), ('rl', 'Pneu trás esq.'), ('rr', 'Pneu trás dir.')]
HC = [('auto', 'A do esquema'), ('branco', 'Branco'), ('creme', 'Creme'), ('gelo', 'Gelo'), ('cinza', 'Cinzento'), ('azul', 'Azul'), ('ciano', 'Ciano'), ('turquesa', 'Turquesa'), ('verde', 'Verde'), ('lima', 'Lima'), ('amarelo', 'Amarelo'), ('ambar', 'Âmbar'), ('laranja', 'Laranja'), ('vermelho', 'Vermelho'), ('rosa', 'Rosa'), ('violeta', 'Violeta')]
TP = [('nav', 'Mapa'), ('media', 'Música'), ('g', 'Força G'), ('trip', 'Viagem'), ('power', 'Potência'), ('temps', 'Temperaturas'), ('tyres', 'Pneus'), ('empty', 'Vazio')]
S = []; GROUP = None; WHEN = None
def add(k, l, t, d, **x):
    s = dict(key=k, label=l, type=t, default=d); s.update(x)
    if GROUP: s['group'] = GROUP
    if WHEN and 'when' not in s: s['when'] = WHEN
    S.append(s)
def choice(k, l, d, o, **x): add(k, l, 'choice', d, options=[list(i) for i in o], **x)
def flag(k, l, d, **x): add(k, l, 'bool', d, **x)
def num(k, l, d, steps, unit, labels=None, **x):
    if labels: x['labels'] = labels
    add(k, l, 'number', d, unit=unit, steps=steps, **x)
def rl(k, label, names=None, default=None):
    """Uma definição do Redline com os seus valores, em português."""
    s = RS[k]; d = s['default'] if default is None else default
    if s['type'] == 'bool': flag(k, label, d)
    elif s['type'] == 'choice':
        o = [[v, (names or {}).get(v, t)] for v, t in s['options']]
        assert not names or all(v in names for v, _ in s['options']), k
        choice(k, label, d, o)
    else:
        # listas compridas (posições, tamanhos) mais curtas, com o valor de origem: o pacote tem um limite de textos
        st = s['steps']; n = 1
        while len(st) / n > 11: n += 1
        i = st.index(d); st = [v for j, v in enumerate(st) if (j - i) % n == 0]
        num(k, label, d, st, s.get('unit', ''), {str(a): b for a, b in names.items()} if names else None)

P = {'panelOn': [True]}; H = {'hudOn': [True]}
flag('panelOn', 'Painel: ligar', False)
WHEN = P
for k, n, p in MODES: choice('panel' + k, 'Painel em ' + n, p, [('off', 'Painel da BMW')] + PN, hidden=True)
WHEN = None
flag('hudOn', 'HUD: ligar', False)
WHEN = H
for k, n, p in MODES: choice('hud' + k, 'HUD em ' + n, 'same', [('off', 'HUD da BMW'), ('none', 'Só valores e direções'), ('same', 'A condizer com o painel')] + HD, hidden=True)

GROUP, WHEN = None, None
choice('lang', 'Língua / Language', 'pt', [('pt', 'Português'), ('en', 'English')])
GROUP, WHEN = 'Ecrã central', None
choice('theme', 'Cores do menu', 'md_pulso', [('md_pulso', 'My Dash'), ('md_racing', 'Racing'), ('md_eletrico', 'Elétrico'), ('md_cobre', 'Cobre'), ('md_neon', 'Neon'), ('md_titanio', 'Titânio'), ('md_painel', 'Como o painel')])
GROUP, WHEN = 'Arranque', None
flag('autoStart', 'Ligar com o carro', True)
flag('intro', 'Animação de arranque', True)
choice('introLen', 'Filme de arranque', 'full', [('full', 'Completo (8 s)'), ('short', 'Curto (4 s)'), ('open', 'Só a abertura do painel')])
flag('introPlay', 'Ver o arranque agora (parado)', False)

GROUP, WHEN = 'Painel: aspeto', P
flag('mapOn', 'Mapa do telemóvel no painel', True)
flag('sign', 'Limite de velocidade', True)
num('pBright', 'Brilho', 100, [50, 60, 70, 80, 90, 100], '%')
choice('night', 'Cores de noite', 'auto', [('auto', 'Depois do pôr do sol'), ('on', 'Sempre'), ('off', 'Nunca')])
choice('badge', 'Emblema', 'none', [('none', 'Nenhum'), ('530e', '530e'), ('G31 530e', 'G31 530e'), ('BMW 530e', 'BMW 530e'), ('MY DASH', 'MY DASH')])
choice('holiday', 'Edições festivas', 'auto', [('auto', 'Pela data'), ('off', 'Nunca'), ('natal', 'Natal'), ('anonovo', 'Ano Novo'), ('pascoa', 'Páscoa'), ('santos', 'Santos Populares'), ('halloween', 'Halloween')])
choice('motion', 'Movimento', 'normal', [('calm', 'Calmo'), ('normal', 'Normal'), ('lively', 'Vivo')])
flag('keepStrip', 'Deixar livre a faixa de baixo da BMW', False)
flag('calib', 'Grelha de calibração', False)
GROUP = 'Painel: temas M, Neon e Pocket'
num('tTop', 'Velocidade máxima na escala', 260, [260, 300, 330], 'km/h')
choice('tSky', 'Neon Coast: céu', 'auto', [('auto', 'Do dia à noite'), ('sunset', 'Pôr do sol'), ('night', 'Noite')])
flag('tMotion', 'Cenário em movimento', True)
choice('tPage', 'Página', 'nav', TP, hidden=True)
for k, l in TP: flag('tp_' + k, 'Página ' + l, True, hidden=True)
add('ccSteps', 'ccSteps', 'object', {}, hidden=True)
GROUP = 'Painel: valores'
for i in range(1, 9): choice('slot%d' % i, 'Valor %d' % i, 'auto', SL, hidden=True)
flag('intakeOn', 'Ler o ar de admissão (pergunta ao motor)', False)
GROUP = 'Painel: híbrido'
choice('hvShow', 'Bateria (temas BCS e Cluster Themes)', 'both', [('both', 'Carga e autonomia elétrica'), ('soc', 'Só a carga'), ('range', 'Só a autonomia elétrica'), ('off', 'Não mostrar')])
flag('hvPowerShow', 'Potência elétrica (M, M view, Vector, Sport, Retro)', True)
flag('evTrack', 'Faixa de potência e regeneração junto do conta-rotações', True)
flag('evNumber', 'Valor em kW junto da faixa', True)
choice('evScale', 'Escala do conta-rotações em kW', 'engine', [('engine', 'Com o motor a gasolina parado'), ('mode', 'Só no modo ELECTRIC'), ('off', 'Nunca')])
num('evMax', 'Potência elétrica máxima', 80, [60, 80, 100, 120, 160, 200], 'kW')
num('evRegen', 'Regeneração máxima', 60, [20, 30, 40, 50, 60, 80, 100, 120], 'kW')
GROUP = 'Assistentes'
flag('asPanel', 'Ícones no painel', True)
flag('asHud', 'Ícones no HUD', True)
choice('asWin', 'Imagem da BMW ao centro (faixas, carro à frente, pedidos)', 'auto', [('auto', 'Com a condução assistida ativa'), ('alert', 'Só em avisos')])
flag('bcTaps', 'Botão BC: 5 toques mudam de painel', True, hidden=True); flag('bcHold', 'Botão BC: 5 segundos mudam de HUD', True, hidden=True); add('fitP', 'fitP', 'object', {}, hidden=True); add('fitV', 'fitV', 'object', {}, hidden=True); add('bmwOk', 'bmwOk', 'object', {}, hidden=True); add('bcP', 'bcP', 'object', {}, hidden=True); add('bcH', 'bcH', 'object', {}, hidden=True); add('asP', 'asP', 'object', {}, hidden=True); add('asH', 'asH', 'object', {}, hidden=True)
GROUP = 'Painel: avisos'
flag('smartTemps', 'Cor nas temperaturas frias e a aquecer', True)
num('warnOil', 'Aviso do óleo', 130, [0, 110, 115, 120, 125, 130, 135, 140, 145, 150], '°C', {'0': 'Desligado'})
num('warnCoolant', 'Aviso da água', 115, [0, 100, 105, 110, 115, 120, 125], '°C', {'0': 'Desligado'})
num('warnBoost', 'Aviso do turbo', 0, [0, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0], 'bar', {'0': 'Desligado'})
GROUP = 'Força g e viagem'; WHEN = None
num('gRange', 'Escala da força g', 1.2, [0.8, 1.0, 1.2, 1.5, 2.0], 'g')
num('gTrail', 'Rasto da força g', 2, [0, 1, 2, 4], 's', {'0': 'Desligado'})
flag('gFlipLat', 'Trocar esquerda e direita', False)
flag('gFlipLong', 'Travagem em cima', False)
flag('resetTrip', 'Apagar máximos e média', False)

GROUP = 'Passagem de caixa'
rl('shiftMode', 'Ponto de passagem', {'learned': 'Aprendido, por mudança', 'fixed': 'Fixo, antes da zona vermelha'})
num('redline', 'Zona vermelha', 6000, [0, 5000, 5500, 5800, 6000, 6200, 6500, 6800, 7000], 'rpm', {'0': 'Automática'})
rl('shiftBefore', 'Passar antes da zona vermelha'); rl('minShift', 'Ponto mínimo', {'0': 'Nenhum'})
rl('hudLead', 'Luzes adiantadas (tempo de reação)', {'-1': 'Aprendido'})
rl('lights', 'Cores das luzes', {'m': 'Verde, amarelo, vermelho', 'f1': 'Corrida', 'mono': 'Uma cor'})
rl('lightMode', 'As luzes contam', {'shift': 'Até ao ponto de passagem', 'rev': 'Rotações simples'}); rl('lightStart', 'Rotações simples a partir de')
rl('downCue', 'Setas de redução', {'slowing': 'A travar', 'always': 'Sempre', 'off': 'Desligadas'}); rl('downTarget', 'As setas mostram', {'all': 'Todas as possíveis', 'best': 'A melhor'})
rl('coldGuard', 'Proteger o motor frio'); rl('coldLimit', 'Limite com motor frio', {'0': 'Automático'}); rl('warmOil', 'Óleo quente a partir de'); rl('peakHold', 'Manter o pico', {'0': 'Até apagar'})
rl('learn', 'Aprender com a condução'); rl('learnRedline', 'Aprender a zona vermelha no limitador'); rl('labMinTorque', 'Tempos da caixa: contar a partir de')
flag('shiftTest', 'Testar as luzes (parado)', False); flag('forget', 'Apagar o que foi aprendido', False)

GROUP, WHEN = 'HUD: direções', H
rl('hudNav', 'Direções', {'route': 'Durante toda a rota', 'near': 'Só perto da manobra', 'off': 'Desligadas'}); rl('hudNavSize', 'Tamanho', default=110); rl('hudNavX', 'Na horizontal'); rl('hudNavY', 'Na vertical')
rl('hudWithMap', 'Com o mapa do Cluster functions no HUD', {'redline': 'Fica o nosso HUD', 'route': 'Mapa durante uma rota', 'map': 'Fica sempre o mapa'})
GROUP = 'HUD: aspeto'
for k, l in [('hcText', 'Números'), ('hcBar', 'Rotações'), ('hcMid', 'Aviso de passagem'), ('hcRed', 'Zona vermelha'), ('hcLine', 'Escala'), ('hcArrow', 'Setas de redução'), ('hcPeak', 'Pico'), ('hcCold', 'Frio')]: choice(k, l, 'auto', HC, hidden=True)
choice('hudGlide', 'Fluidez', 'normal', [('direct', 'Imediata'), ('normal', 'Normal'), ('soft', 'Suave')])
rl('hudGearFont', 'Letra da mudança', {'auto': 'A do esquema', 'ubuntu': 'Ubuntu', 'barlow': 'Barlow'})
choice('hColor', 'Cor do mostrador', 'skin', [('skin', 'A da skin')] + COL)
choice('hudPalette', 'Cor dos valores', 'skin', [('skin', 'As da skin'), ('colour', 'Branco'), ('agua', 'Verde-água'), ('amber', 'Âmbar'), ('ice', 'Gelo')])
num('hBright', 'Brilho', 100, [40, 50, 60, 70, 80, 90, 100], '%')
rl('hudLabels', 'Etiquetas', {'normal': 'Normais', 'clear': 'Maiores'}); rl('hudRpmFormat', 'Rotações', {'10': 'Exatas', '50': 'Estáveis', 'k': 'Em milhares'}, '10'); rl('hudUnlit', 'Partes apagadas', {'dim': 'Ténues', 'hidden': 'Escondidas'})
rl('hudLightStyle', 'Luzes de passagem', {'gt3': 'De fora para dentro', 'bar': 'Da esquerda para a direita', 'off': 'Desligadas'}); rl('hudShowBar', 'Barra de rotações (esquemas do Redline)'); rl('hudShowGear', 'Mudança'); rl('hudShowMode', 'Modo da caixa (D, S, M)')
GROUP = 'HUD: valores (até 4)'
flag('hudShowPct', 'Potência elétrica, só o número (sem a barra)', True)
for k, l, d in [('hudShowHvSoc', 'Bateria', True), ('hudShowHvRange', 'Autonomia elétrica', True), ('hudShowRpm', 'Rotações', True), ('hudShowSpeed', 'Velocidade', False), ('hudBoost', 'Turbo', True), ('hudShowTorque', 'Binário', False), ('hudShowPower', 'Potência do motor', False), ('hudShowG', 'Força g', False), ('hudShowOil', 'Óleo', True), ('hudShowWater', 'Água', True),
                ('hudShowOutside', 'Temperatura exterior', False), ('hudShowTyres', 'Pneus', False), ('hudShowLimit', 'Limite com motor frio', True), ('hudShowBattSoc', 'Carga da bateria de 12 V', False), ('hudShowHvTemp', 'Temperatura da bateria híbrida', False), ('hudShowHvVolt', 'Tensão da bateria híbrida', False),
                ('hudShowHvPower', 'Potência da bateria (pergunta à bateria)', False), ('hudShowHvBar', 'Barra de potência e regeneração, em kW', True), ('hudShowBattVolt', 'Tensão de 12 V (pergunta ao motor)', False), ('hudShowGearbox', 'Óleo da caixa (pergunta à caixa)', False), ('hudShowIat', 'Ar de admissão (pergunta ao motor)', False), ('hudShowFuel', 'Consumo (pergunta ao motor)', False), ('hudShowKnock', 'Atraso da ignição (pergunta ao motor)', False)]: flag(k, l, d) if k == 'hudShowHvRange' else rl(k, l, default=d)
rl('hudTempsMode', 'Temperaturas', {'smart': 'Só frias ou quentes', 'always': 'Sempre'})
choice('hudLayoutPick', 'Valores com o motor parado', 'auto', [('auto', 'Os elétricos, sozinhos'), ('engine', 'Os do motor'), ('electric', 'Sempre os elétricos')])
GROUP = 'HUD: alertas'
rl('hudChip', 'Nota de cada passagem', {'burst': 'Com efeito', 'simple': 'Simples', 'off': 'Desligada'}); rl('hudLaunch', 'Tempo de arranque 0-100'); rl('hudPeak', 'Marca do pico'); rl('hudShake', 'Tremer no limitador'); rl('hudKnockWarn', 'Aviso de detonação (pergunta ao motor)', default=False)
GROUP = 'HUD: piscas e Auto Hold'
rl('hudIndicators', 'Mostrar'); rl('hudIndMiddle', 'Entre as setas', {'hold': 'Auto Hold', 'clock': 'Horas', 'clocktemp': 'Horas e temperatura ao lado', 'clockunder': 'Horas e temperatura por baixo', 'clockrange': 'Horas e autonomia', 'range': 'Autonomia', 'frost': 'Floco de gelo', 'off': 'Nada'})
rl('hudIndColour', 'Cor', {'green': 'Verde', 'white': 'Branco', 'amber': 'Âmbar', 'blue': 'Azul'}); rl('hudIndIdle', 'A outra seta', {'off': 'Apagada', 'grey': 'Cinzenta', 'white': 'Branca'}); rl('hudIndGap', 'Espaço entre setas', {'close': 'Curto', 'normal': 'Normal', 'wide': 'Largo'})
rl('hudIndClockColour', 'Cor das horas', {'white': 'Branco', 'grey': 'Cinzento', 'arrows': 'A das setas'}); rl('hudIndClockSize', 'Tamanho das horas', {'small': 'Pequeno', 'normal': 'Normal', 'large': 'Grande'}); rl('hudIndShift', 'Adiantar o piscar')
rl('hudIndSize', 'Tamanho'); rl('hudIndX', 'Na horizontal'); rl('hudIndY', 'Na vertical'); rl('hudIndBlind', 'Aviso de ângulo morto'); rl('hudIndBlindLook', 'Ângulo morto: forma', {'bar': 'Barra', 'triangle': 'Triângulo'}); rl('hudIndBlindSize', 'Ângulo morto: tamanho'); rl('hudIndBlindGap', 'Ângulo morto: distância'); rl('hudIndBlindY', 'Ângulo morto: altura')
GROUP = 'HUD: pneus'
rl('hudTyreWidget', 'Desenho dos pneus', {'low': 'Se um estiver baixo', 'warm': 'Baixo ou a aquecer', 'always': 'Sempre', 'off': 'Nunca'}); rl('hudTyreCar', 'O carro'); rl('hudTyreTarget', 'Pressão recomendada'); rl('hudTyreTemp', 'Temperaturas')
GROUP = 'HUD: posição'
num('hbSize', 'HUD da BCS: tamanho', 100, [60, 70, 80, 90, 100], '%'); num('hbTop', 'HUD da BCS: onde começa o vidro', 140, [60, 80, 100, 120, 140, 160, 180, 200, 220], 'px'); num('hbUp', 'HUD da BCS: mais acima', 0, [0, 20, 40, 60, 80, 100], 'px')
rl('hudSize', 'Tamanho'); rl('hudX', 'Na horizontal'); rl('hudY', 'Na vertical'); rl('hudRoApart', 'Valores em sítio próprio'); rl('hudRoSize', 'Valores: tamanho'); rl('hudRoX', 'Valores: na horizontal'); rl('hudRoY', 'Valores: na vertical'); flag('hudTest', 'Imagem de teste no HUD', False)
GROUP = 'HUD: desempenho'
num('hudFps', 'Imagens por segundo', 60, [10, 20, 30, 45, 60], 'fps'); rl('hudReadoutRate', 'Atualizar valores'); rl('hvPowerRate', 'Ler a potência da bateria'); rl('hudHandBack', 'Devolver o HUD ao Cluster functions ao desligar', default=False)

GROUP, WHEN = 'Unidades', None
rl('speedUnit', 'Velocidade', {'kmh': 'km/h', 'mph': 'mph'}); rl('hudTempUnit', 'Temperatura', {'c': '°C', 'f': '°F'}); rl('hudBoostUnit', 'Pressão no painel e turbo', {'bar': 'bar', 'psi': 'psi', 'kpa': 'kPa'}); rl('hudTyreUnit', 'Pneus no HUD', {'bar': 'bar', 'psi': 'psi', 'kpa': 'kPa'})
rl('hudPowerUnit', 'Potência', {'hp': 'hp', 'ps': 'cv', 'kw': 'kW'}, 'ps'); rl('hudTorqueUnit', 'Binário no HUD', {'nm': 'Nm', 'lbft': 'lb-ft', 'kgm': 'kgm'}); rl('hudFuelUnit', 'Consumo', {'l100': 'l/100 km', 'mpguk': 'mpg (RU)', 'mpgus': 'mpg (EUA)', 'kml': 'km/l'}); rl('hudClockUnit', 'Horas', {'24': '24 h', '12': '12 h'})
num('tank', 'Depósito', 46, [40, 46, 52, 60, 66, 68], 'l')
GROUP = 'Demonstração (só parado)'
flag('demoDrive', 'Volta de demonstração', False)
choice('demoMode', 'Modo da demonstração', 'hy', [('ev', 'Electric'), ('hy', 'Hybrid'), ('sp', 'Sport'), ('bc', 'Battery Control')])
flag('hudTour', 'HUD: mostrar todos os alertas', False)
GROUP = None
# o que a app guarda ou não se pergunta
for k, d in [('engine', 'auto'), ('rpmScale', 0), ('hudHybridSeen', True), ('hudTyresSeen', False), ('hudBlindSeen', False), ('gearFromEngine', False)]:
    s = RS.get(k, dict(key=k, label=k, type='bool')); s = {a: b for a, b in s.items() if a not in ('when', 'group', 'reset')}; s['default'] = d; s['hidden'] = True; S.append(s)

V = 'de.bmw.infotainment.'
sig = {k: dict(v) for k, v in RL['signals'].items()}
def more(i, **f): sig.setdefault(i, {}).update({k: v for k, v in f.items()})
more(V + 'KombiIF', displayRangeElectricVehicle='rs', statusShowTimeDate='rs', statusMenuCCMessage='rs', _optional='combustível, autonomias, horas, avisos')
more(V + 'KombiInterface_2', newCCMessage='s', _optional='um aviso novo')
more(V + 'displaydata.DisplayDataServer2', functionalLibraryData='rs', _optional='ACC, limitador e velocidade programada')
more('de.bmw.dass.TrafficSignRecognition', presentClassLimitSpeed='rs', recognitionNoPassing='rs', _broadcasts=['TrafficSignRecognition'], _optional='o limite de velocidade')
more(V + 'hmi.hmimediastate.HmiMediaState', _instances='HMI_CID', playerMetadata='rs', trackProgress='rs', _optional='a música a tocar, no painel Vector')
# os do BCS CLUSTER e do Cluster Themes que faltavam
BC = json.load(open(os.path.join(D, 'tools', 'bcs_signals.json'), encoding='utf8'))
for i, f in BC.items():
    was = sig.get(i); new = {k: v for k, v in f.items() if k != '_optional' or was is None or '_optional' in was}
    sig.setdefault(i, {}).update({k: v for k, v in new.items() if k not in sig[i] if i in sig} if was else new)
app = dict(id='my_dash', title='My Dash', description='22 dashboard skins and 20 independent HUD layouts for the BMW G31 530e plug-in hybrid (iDrive 7). Hybrid data, optional navigation and driver-assistance display. Experimental; simulator tested only.',
           version='0.15.0', license='GPL-3.0-or-later', vendor='custom', loggingId='OAM7', iconGlyph='gauge', autostart=True, mguHmi=['ID7'], requires={'cluster-render': '0.11.8', 'idrive7-renderd': '2.1.15', 'my-dash-d': '0.15.0'},
           config={'target': 'panel'}, signals=sig, screens=[dict(name='MAIN', kind='canvas', title='My Dash', buttons=[['BTN_PAGE', 'Página seguinte'], ['BTN_PREV', 'Página anterior'], ['BTN_SETTINGS', 'Definições']])], settings=S)
open(os.path.join(D, 'page_data.js'), 'w', encoding='utf8', newline='\n').write("'use strict';\n// Feito por tools/make_manifest.py: as listas da página.\nmodule.exports = " + json.dumps(dict(panel=[['off', 'BMW']] + PN, hud=[['off', 'BMW'], ['none', 'Só valores'], ['same', 'Como o painel']] + [[a, b.replace('Redline: ', 'R. ')] for a, b in HD], slots=SL, pages=TP, colours=HC), ensure_ascii=False) + ';\n')
keys = [s['key'] for s in S]; assert len(keys) == len(set(keys)), [k for k in keys if keys.count(k) > 1]
json.dump(app, open(os.path.join(D, 'app.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=2)
print(len(S), 'definições;', 'do Redline sem par:', [k for k in RS if k not in keys])
