'use strict';
/** As frases do kit (Definições, modo seguro, confirmar) em português: a app está toda em português, e o kit não tem esse catálogo. */
const M = {
    Settings: 'Definições', Done: 'Feito', Back: 'Voltar', Close: 'Fechar', Confirm: 'Confirmar', On: 'Ligado', Off: 'Desligado', Cancel: 'Cancelar', Next: 'Seguinte', Previous: 'Anterior',
    'Stop all': 'Parar tudo', "Stops every app's work on the car": 'Para o que todas as apps fazem no carro', 'Press again to stop every app': 'Carregue outra vez para parar todas as apps', 'Press again to go back': 'Carregue outra vez para voltar atrás',
    'STOPPED BY STOP ALL': 'PARADO POR "PARAR TUDO"', 'Nothing is sent to the car.  Tap here to resume': 'Nada é enviado ao carro.  Toque aqui para retomar', 'Settings history': 'Histórico das definições', 'Only my changes': 'Só as minhas mudanças',
    'Reset settings to defaults': 'Repor todas as definições', 'Reset to defaults': 'Repor as definições', 'Safe mode': 'Modo seguro', 'SAFE MODE': 'MODO SEGURO', 'Safe mode: Try normal start again': 'Modo seguro: tentar o arranque normal', 'Try normal start again': 'Tentar o arranque normal', 'Starting normally ...': 'A arrancar...',
    'THE ERROR': 'O ERRO', 'WHAT YOU CAN DO': 'O QUE PODE FAZER', WHEN: 'QUANDO', 'WHERE IT FAILED': 'ONDE FALHOU', 'Log as QR': 'Registo em QR', 'QR log': 'Registo em QR', "The app's log as codes to photograph": 'O registo da app em códigos para fotografar', Large: 'Grande', Medium: 'Médio', Small: 'Pequeno', Credits: 'Créditos',
};
const LAST = [[/^Version (\S+)$/, 'Versão $1'], [/^(\d+) changes? kept$/, '$1 mudanças guardadas']];
const I = require('./kit/i18n');
if (I.ownWords) I.ownWords(M, (s) => { for (const r of LAST) if (r[0].test(s)) return s.replace(r[0], r[1]); return s; });
