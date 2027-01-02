"""Uma folha de letras r8 por painel: font_<painel>.js.   python3 apps/my_dash/tools/bake_fonts.py
Chaves: B enorme, M grande, S valores, N escalas (um carácter); W: etiquetas inteiras. Algarismos todos da mesma largura. Fontes OFL em tools/fonts."""
import base64, json, os, zlib
from PIL import Image, ImageDraw, ImageFont
D = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(D, '..')
WORDS = ['km/h', 'km', 'POTÊNCIA', 'POTÊNCIA kW', 'RPM', 'BATERIA', 'COMBUSTÍVEL', 'ELÉTRICA', 'AUTONOMIA', 'EXTERIOR', 'ÓLEO', 'HORAS', 'FORÇA G', 'VELOCIDADE',
         'ELECTRIC', 'HYBRID', 'SPORT', 'BATTERY CONTROL', 'ELÉTRICO', 'A RECUPERAR', 'MOTOR A GASOLINA', 'PRONTO',
         'mph', 'mi', 'TURBO', 'BINÁRIO', 'ÁGUA', 'CAIXA', 'ADMISSÃO', 'MÉDIA', 'PONTO', 'PASSAGEM', 'PERFEITA', 'CEDO', 'TARDE', 'LIMITE', 'MOTOR FRIO', 'MELHOR', 'PICO', 'TEMPO',
         'PNEU FE', 'PNEU FD', 'PNEU TE', 'PNEU TD', 'bar', 'psi', 'Nm', 'cv', 'hp', 'kW', 'g', 's', 'V', '12 V', 'A PREPARAR', 'A CONTAR', 'FEITO', '0-100 km/h', '0-60 mph', 'A TOCAR', 'FELIZ NATAL', 'FELIZ ANO NOVO', 'BOAS FESTAS', 'SANTOS POPULARES',
         'HALLOWEEN', 'FELIZ PÁSCOA', 'DEMONSTRAÇÃO', 'MY DASH', '530e', 'G31 530e', 'BMW 530e', 'DRIVE', 'COMB', 'BAT']
# as mesmas em inglês (lang.js)
WORDS += [w for w in ['COOLANT', 'PS', 'POWER', 'POWER kW', 'BATTERY', 'FUEL', 'EV RANGE', 'RANGE', 'OUTSIDE', 'OIL', 'TIME', 'G-FORCE', 'SPEED', 'ELECTRIC', 'REGENERATING', 'PETROL ENGINE', 'READY', 'BOOST', 'TORQUE', 'GEARBOX', 'INTAKE', 'AVERAGE', 'SHIFT AT', 'LAST SHIFT', 'PERFECT', 'EARLY', 'LATE', 'LIMIT', 'COLD ENGINE', 'BEST', 'PEAK', 'BEST TIME', 'TYRE FL', 'TYRE FR', 'TYRE RL', 'TYRE RR', 'GET SET', 'TIMING', 'DONE', 'NOW PLAYING', 'MERRY CHRISTMAS', 'HAPPY NEW YEAR', 'HAPPY HOLIDAYS', 'JUNE FESTIVALS', 'HAPPY EASTER', 'DEMO', 'BATT'] if w not in WORDS]
# painel: (fonte dos números, fonte dos valores, fonte das etiquetas), B, M, S, N, etiquetas, espaço entre letras
F = {
    'apex': ('saira-300-normal', 'saira-300-normal', 'saira-500-normal', 146, 64, 38, 30, 19, 2),
    'gt': ('titillium-web-300-normal', 'titillium-web-300-normal', 'titillium-web-600-normal', 150, 60, 38, 26, 20, 2),
    'telemetria': ('saira-semi-condensed-500-normal', 'saira-semi-condensed-500-normal', 'saira-semi-condensed-500-normal', 170, 62, 36, 22, 19, 2),
    'pista': ('exo-2-600-italic', 'exo-2-600-italic', 'exo-2-500-normal', 210, 62, 36, 22, 19, 2),
    'carbono': ('kanit-500-italic', 'kanit-500-italic', 'kanit-400-normal', 250, 74, 38, 24, 19, 2),
    'hibrido': ('manrope-300-normal', 'manrope-300-normal', 'manrope-500-normal', 170, 72, 34, 22, 18, 2),
    'stealth': ('red-hat-display-300-normal', 'red-hat-display-300-normal', 'red-hat-display-500-normal', 300, 60, 34, 22, 18, 3),
    'blade': ('chakra-petch-500-normal', 'chakra-petch-500-normal', 'chakra-petch-500-normal', 176, 60, 34, 22, 18, 2),
    'turbina': ('rajdhani-500-normal', 'rajdhani-500-normal', 'rajdhani-500-normal', 164, 76, 42, 28, 22, 2),
    'rota': ('exo-2-300-normal', 'exo-2-300-normal', 'exo-2-500-normal', 170, 60, 36, 22, 19, 2),
    'gt3': ('barlow-condensed-600-italic', 'barlow-condensed-600-italic', 'barlow-condensed-500-normal', 250, 78, 44, 26, 22, 2),
    'mare': ('sora-200-normal', 'sora-200-normal', 'sora-400-normal', 104, 58, 32, 20, 18, 1),
    'hud': ('sora-200-normal', 'sora-200-normal', 'sora-400-normal', 60, 44, 24, 24, 19, 1),
}
def render(text, font, track):
    """Uma máscara com espaço entre letras; devolve imagem, dx, dy, avanço."""
    w = int(font.getlength(text) + track * len(text)) + 40; im = Image.new('L', (w, int(font.size * 2.2)), 0); d = ImageDraw.Draw(im); x = 20.0; base = int(font.size * 1.5)
    for i, c in enumerate(text): d.text((x, base), c, font=font, fill=255, anchor='ls'); x += font.getlength(c) + track
    box = im.getbbox() or (20, base - 1, 21, base)
    return im.crop(box), box[0] - 20, box[1] - base, x - 20 - (track if len(text) > 1 else 0)
F['kw'] = ('sora-400-normal', 'sora-400-normal', 'sora-400-normal', 0, 0, 27, 0, 22, 0)        # só o valor junto do conta-rotações (power.js): pouca memória
for name, (fb, fv, fl, b, m, s, n, w, tr) in F.items():
    f = lambda k, size: ImageFont.truetype(os.path.join(D, 'fonts', k + '.ttf'), size)
    items = []
    for kind, font, chars in (('B', f(fb, b), '0123456789-PRNDSM.'), ('M', f(fv, m), '0123456789:%-+.°PRNDSM'), ('S', f(fv, s), '0123456789:%-+.°PRNDSM'), ('N', f(fv, n), '0123456789-.°')) if name != 'kw' else (('S', f(fv, s), '0123456789-'),):
        wide = max(font.getlength(c) for c in '0123456789')
        for c in chars:
            im, dx, dy, adv = render(c, font, 0)
            if c.isdigit(): full = wide if c != '1' or kind == 'N' else adv + (wide - adv) * 0.4; dx += (full - adv) / 2; adv = full
            items.append((kind + c, im, round(dx), dy, adv))
    for t in (WORDS if name != 'kw' else ['kW']): items.append((t,) + render(t, f(fl, w), 0 if t in ('km', 'km/h', 'mph', 'mi', 'bar', 'psi', 'Nm', 'cv', 'hp', 'kW', 'g', 's', 'V', '530e', 'G31 530e', 'BMW 530e') else tr))
    items.sort(key=lambda i: -i[1].height)
    W, pad, x, y, rowh, g, put = 1024 if name != 'kw' else 256, 3, 3, 3, 0, {}, []
    for k, im, dx, dy, adv in items:
        if x + im.width + pad > W: x = pad; y += rowh + pad; rowh = 0
        put.append((im, x, y)); g[k] = [x, y, im.width, im.height, dx, dy, round(adv, 1)]; x += im.width + pad; rowh = max(rowh, im.height)
    H = (y + rowh + pad + 3) // 4 * 4; out = Image.new('L', (W, H))
    for im, px, py in put: out.paste(im, (px, py))
    z = base64.b64encode(zlib.compress(out.tobytes(), 9)).decode()
    open(os.path.join(OUT, 'font_' + name + '.js'), 'w', encoding='utf8', newline='\n').write(
        "'use strict';\n// Feito por tools/bake_fonts.py: %s (SIL Open Font License). g: x, y, w, h, dx, dy, avanço\nconst zlib = require('zlib');\n"
        "module.exports = { W: %d, H: %d, g: %s, pixels: () => zlib.inflateSync(Buffer.from('%s', 'base64')) };\n" % (', '.join(dict.fromkeys((fb, fl))), W, H, json.dumps(g, ensure_ascii=False), z))
    print(name, H, len(z))
