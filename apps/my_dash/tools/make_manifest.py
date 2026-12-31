"""Escreve apps/my_dash/app.json.   python3 apps/my_dash/tools/make_manifest.py"""
import json, os
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PN = [('apex', 'Apex'), ('gt', 'GT'), ('telemetria', 'Telemetria'), ('pista', 'Pista'), ('carbono', 'Carbono'), ('hibrido', 'Híbrido'), ('stealth', 'Stealth'), ('blade', 'Blade'), ('turbina', 'Turbina'), ('rota', 'Rota')]
HD = [('led', 'LED'), ('laminas', 'Lâminas'), ('barra', 'Barra'), ('escala', 'Escala'), ('linha', 'Linha'), ('ponteiro', 'Ponteiro'), ('orbita', 'Órbita'), ('arco', 'Arco'), ('turbina', 'Turbina')]
MODES = [('Ev', 'Electric', 'stealth'), ('Hy', 'Hybrid', 'hibrido'), ('Sp', 'Sport', 'apex'), ('Bc', 'Battery Control', 'rota')]
COL = [('auto', 'Conforme o modo'), ('azul', 'Azul'), ('agua', 'Verde-água'), ('laranja', 'Laranja'), ('branco', 'Branco'), ('ambar', 'Âmbar'), ('vermelho', 'Vermelho'), ('violeta', 'Violeta')]
S = []
def choice(k, l, d, o): S.append(dict(key=k, label=l, type='choice', default=d, options=[list(x) for x in o]))
def flag(k, l, d): S.append(dict(key=k, label=l, type='bool', default=d))
def num(k, l, d, steps, unit): S.append(dict(key=k, label=l, type='number', unit=unit, default=d, steps=steps))
flag('panelOn', 'Painel: ligar', False)
for k, n, p in MODES: choice('panel' + k, 'Painel em ' + n, p, [('off', 'Painel da BMW')] + PN)
flag('mapOn', 'Painel: mapa do telemóvel', True)
flag('sign', 'Painel: limite de velocidade', True)
flag('assist', 'Painel: abrir janelas dos assistentes da BMW', False)
num('pBright', 'Painel: brilho', 100, [50, 60, 70, 80, 90, 100], '%')
flag('hudOn', 'HUD: ligar', False)
for k, n, p in MODES: choice('hud' + k, 'HUD em ' + n, 'same', [('off', 'HUD da BMW'), ('none', 'Só valor e direções'), ('same', 'A condizer com o painel')] + HD)
choice('navMode', 'HUD: direções', 'route', [('off', 'Desligadas'), ('route', 'Durante toda a rota'), ('near', 'Só perto da manobra')])
choice('navColor', 'HUD: cor das direções', 'colour', [('colour', 'Branco'), ('agua', 'Verde-água'), ('ambar', 'Âmbar'), ('azul', 'Azul')])
num('navSize', 'HUD: tamanho das direções', 115, [80, 100, 115, 130, 150], '%')
num('navX', 'HUD: direções na horizontal', 0, list(range(-100, 1, 20)), 'px')
num('navY', 'HUD: direções na vertical', 0, list(range(-60, 41, 20)), 'px')
choice('hValue', 'HUD: valor', 'power', [('off', 'Nenhum'), ('power', 'Potência ou rotações'), ('soc', 'Bateria'), ('oil', 'Óleo'), ('speed', 'Velocidade')])
choice('hColor', 'HUD: cor', 'auto', COL)
num('hBright', 'HUD: brilho', 100, [40, 50, 60, 70, 80, 90, 100], '%')
num('hSize', 'HUD: tamanho', 100, [70, 80, 90, 100, 110], '%')
num('hX', 'HUD: posição horizontal', 0, list(range(-60, 61, 20)), 'px')
num('hY', 'HUD: posição vertical', 0, list(range(0, 61, 10)), 'px')
choice('motion', 'Movimento', 'normal', [('calm', 'Calmo'), ('normal', 'Normal'), ('lively', 'Vivo')])
num('redline', 'Zona vermelha a partir de', 6000, [5000, 5500, 6000, 6500, 7000], 'rpm')
num('tank', 'Depósito', 46, [40, 46, 52, 60, 66, 68], 'l')
flag('demoDrive', 'Demonstração (só parado)', False)
choice('demoMode', 'Demonstração: modo', 'hy', [('ev', 'Electric'), ('hy', 'Hybrid'), ('sp', 'Sport'), ('bc', 'Battery Control')])
red = json.load(open(os.path.join(D, '..', 'redline', 'app.json'), encoding='utf8'))['signals']
V = 'de.bmw.infotainment.'
sig = {
    'de.bmw.infrastructure.VehicleCondition': {'_optional': 'carro a ligar ou desligar: nada de novo no painel', 'VehicleCondition': 's', 'vehicleConditionNoCrc': 's'},
    V + 'vehicle.CDS': {'statusEngineSpeed2': 'rs', 'statusEngineTemperature': 'rs'},
    V + 'vehicle.CDS2': {'_optional': 'o horizonte do Cockpit', 'statusLongitudinalAccelerationMassCenter': 'rs', 'statusLateralAccelerationMassCenter': 'rs'},
    V + 'vehicle.Vehicle2': {'statusCarSpeed2': 'rs'},
    V + 'KombiIF': {'_optional': 'combustível, autonomias, horas, avisos', 'statusRangeTankStatus': 'rs', 'displayRangeElectricVehicle': 'rs', 'statusShowTimeDate': 'rs', 'statusMenuCCMessage': 'rs'},
    V + 'KombiInterface_2': {'_optional': 'um aviso novo', 'newCCMessage': 's'},
    'de.bmw.dass.TrafficSignRecognition': {'_optional': 'o limite de velocidade', 'presentClassLimitSpeed': 'rs', '_broadcasts': ['TrafficSignRecognition']},
    'de.bmw.infrastructure.EnvironmentalInformation': {'_optional': 'a temperatura exterior', 'ExteriorTemperature': 's'},
    V + 'drivingexcitement.FES': {'_optional': 'o modo de condução', 'statusFESVehicleDynamicSwitchHMI': 'rs'},
    V + 'drivingexcitement.Efficiencytainment2': {'_optional': 'potência elétrica, recuperação e bateria', 'statusPowerRelativHybrid': 'rs', 'statusChargeOfBatteryHybrid': 'rs'}}
for k, v in red.items():
    if any(s in k for s in ('guiding', 'CarPlayManager', 'AndroidAutoProjectedManager')): sig[k] = dict(v, _optional='as direções do telemóvel no HUD')
app = dict(id='my_dash', title='My Dash', description='Dez painéis de ecrã inteiro e HUD independente, por modo de condução, com mapa e direções. Feita para híbridos plug-in',
           version='0.3.0', vendor='custom', loggingId='OAM7', iconGlyph='gauge', autostart=True, mguHmi=['ID7'], requires={'cluster-render': '0.11.8'},
           config={'target': 'panel'}, signals=sig, screens=[dict(name='MAIN', kind='settings', title='My Dash')], settings=S)
json.dump(app, open(os.path.join(D, 'app.json'), 'w', encoding='utf8', newline='\n'), ensure_ascii=False, indent=2)
print(len(S), 'definições')
