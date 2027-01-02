"""As marcas do filme de arranque, uma por painel, desenhadas aqui: marks.js.   python3 apps/my_dash/tools/bake_marks.py [folha.png]
Cada uma é um campo de distâncias de 192 x 144; a marca tem altura 1 e largura até 1,42, com 0,15 de margem."""
import base64, math, os, sys, zlib
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt
W, H, Q = 192, 144, 6; U = W / 1.726 * Q; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'marks.js')
class M:
    def __init__(s, k=0.0): s.im = Image.new('L', (W * Q, H * Q)); s.d = ImageDraw.Draw(s.im); s.k = k
    def p(s, x, y): return ((x + s.k * (1 - y) + 0.15) * U, (y + 0.15) * U)
    def poly(s, *pts, c=255): s.d.polygon([s.p(*q) for q in pts], fill=c); return s
    def line(s, pts, w, c=255):
        q = [s.p(*a) for a in pts]; r = w * U / 2; s.d.line(q, fill=c, width=int(r * 2), joint='curve'); return s
    def ring(s, x, y, r, w, a0=0, a1=360, c=255):
        f = lambda q, t: (x + q * math.sin(math.radians(t)), y - q * math.cos(math.radians(t))); n = np.linspace(a0, a1, 120)
        if a1 - a0 >= 360: s.disc(x, y, r + w / 2, c); return s.disc(x, y, r - w / 2, 0)
        return s.poly(*([f(r + w / 2, t) for t in n] + [f(r - w / 2, t) for t in n[::-1]]), c=c)
    def disc(s, x, y, r, c=255): return s.poly(*[(x + r * math.sin(a), y - r * math.cos(a)) for a in np.linspace(0, 2 * math.pi, 90)], c=c)
    def box(s, x, y, w, h, c=255): return s.poly((x, y), (x + w, y), (x + w, y + h), (x, y + h), c=c)
def palm(m, x, y, z, base):
    m.line([(x + 0.10 * z * (t * t), y + (base - y) * t) for t in np.linspace(0, 1, 20)], 0.055 * z)
    for a in (-178, -150, -118, -66, -32, -4):
        r = math.radians(a); L = 0.42 * z; up, dn = [], []
        for t in np.linspace(0, 1, 14):
            cx, cy = x + math.cos(r) * L * t, y + math.sin(r) * L * t + 0.20 * z * t * t; w = 0.055 * z * math.sin(math.pi * min(1, t * 0.9 + 0.1)); up.append((cx, cy - w)); dn.append((cx, cy + w))
        m.poly(*(up + dn[::-1]))
    return m
K = 0.416
def msport():      # o hexágono do painel, cortado pela fita das rotações
    m = M(); m.poly((0.0, 0.5), (0.27, 0.02), (1.02, 0.02), (0.60, 0.98), (0.27, 0.98)); m.poly((0.20, 0.5), (0.36, 0.20), (0.76, 0.20), (0.50, 0.80), (0.36, 0.80), c=0); return m.poly((1.16, 0.02), (1.42, 0.02), (1.00, 0.98), (0.74, 0.98))
def mroad():       # as duas calhas, frente a frente, e a estrada
    m = M(); [m.line([(x(0.40), 0.05), (x(0.08), 0.5), (x(0.40), 0.95)], 0.15) for x in (lambda v: v, lambda v: 1.42 - v)]; return m.poly((0.64, 0.25), (0.78, 0.25), (0.94, 0.80), (0.48, 0.80)).poly((0.69, 0.25), (0.73, 0.25), (0.745, 0.80), (0.675, 0.80), c=0)
def id7():         # duas réguas curvas e a agulha
    m = M(); m.ring(-0.42, 0.5, 0.86, 0.15, 55, 125); m.ring(1.84, 0.5, 0.86, 0.15, 235, 305); return m.box(0.62, 0.45, 0.18, 0.10)
def neon(): return palm(M().ring(0.71, 0.5, 0.44, 0.075, 0, 360), 0.66, 0.30, 0.78, 0.92)
def pocket():      # um carro em píxeis
    m = M(); rows = ['...#######...', '..#.......#..', '..#.......#..', '.###########.', '#############', '##..#####..##', '#############', '.##.......##.', '.##.......##.']; z = 1.42 / 13
    for j, r in enumerate(rows): [m.box(i * z, 0.01 + j * z, z * 1.02, z * 1.02) for i, c in enumerate(r) if c == '#']
    return m
def costa():       # o sol a pôr-se e a palmeira
    m = M(); m.disc(0.86, 0.58, 0.40); m.box(0, 0.62, 1.42, 0.5, c=0)
    for j, (a, b) in enumerate([(0.42, 1.34), (0.52, 1.20), (0.64, 1.08)]): m.box(a, 0.69 + j * 0.115, b - a, 0.055)
    return palm(m, 0.34, 0.26, 0.86, 1.0)
def m_():          # duas lâminas inclinadas
    m = M(); m.poly((0.10, 0.02), (0.34, 0.02), (0.56, 0.5), (0.34, 0.98), (0.10, 0.98), (0.32, 0.5)); return m.poly((1.32, 0.02), (1.08, 0.02), (0.86, 0.5), (1.08, 0.98), (1.32, 0.98), (1.10, 0.5))
def mview():       # os dois mostradores abertos
    m = M(); m.ring(0.52, 0.5, 0.42, 0.11, 190, 372); m.ring(0.90, 0.5, 0.42, 0.11, -12, 170); return m.poly((0.52, 0.56), (0.28, 0.30), (0.58, 0.50)).poly((0.90, 0.56), (1.14, 0.30), (0.84, 0.50))
def vector():      # anel em segmentos
    m = M(); [m.ring(0.71, 0.5, 0.41, 0.15, a + 3, a + 27) for a in range(-135, 105, 30)]; return m.ring(0.71, 0.5, 0.24, 0.045, 0, 360)
def sport():       # a estrada dentro do hexágono
    m = M(); m.line([(0.42, 0.06), (0.06, 0.5), (0.42, 0.94), (1.00, 0.94), (1.36, 0.5), (1.00, 0.06)], 0.11); m.poly((0.64, 0.34), (0.78, 0.34), (1.00, 0.80), (0.42, 0.80)); return m.poly((0.695, 0.34), (0.725, 0.34), (0.75, 0.80), (0.67, 0.80), c=0)
def retro():       # um oito de sete segmentos
    m = M(0.10); h = lambda y: m.poly((0.42, y), (0.49, y - 0.07), (0.85, y - 0.07), (0.92, y), (0.85, y + 0.07), (0.49, y + 0.07)); v = lambda x, y: m.poly((x, y), (x + 0.07, y + 0.07), (x + 0.07, y + 0.31), (x, y + 0.38), (x - 0.07, y + 0.31), (x - 0.07, y + 0.07)); [h(y) for y in (0.08, 0.5, 0.92)]; [v(x, y) for x in (0.40, 0.94) for y in (0.10, 0.52)]; return m
def apex():        # a corda da curva
    m = M(); m.poly((0.71, 0.0), (1.36, 1.0), (1.06, 1.0), (0.71, 0.46), (0.36, 1.0), (0.06, 1.0)); return m.poly((0.71, 0.66), (0.93, 1.0), (0.49, 1.0))
def gt(): return M().ring(0.42, 0.5, 0.36, 0.10, 0, 359.9).ring(1.00, 0.5, 0.36, 0.10, 0, 359.9).poly((0.46, 0.55), (0.55, 0.22), (0.39, 0.48)).poly((1.04, 0.55), (1.22, 0.28), (0.97, 0.48))
def telemetria(): return M().line([(0.0, 0.62), (0.26, 0.62), (0.40, 0.20), (0.62, 0.92), (0.82, 0.08), (0.98, 0.62), (1.42, 0.62)], 0.11)
def pista():       # as bermas a fugir
    m = M(); [m.poly((a, 0.98), (b, 0.98), (d, 0.02), (c, 0.02)) for a, b, c, d in ((0.02, 0.34, 0.50, 0.58), (1.40, 1.08, 0.92, 0.84))]
    for y in (0.20, 0.42, 0.70): m.poly((0.0, y), (1.42, y), (1.42, y + 0.05 + 0.04 * y), (0.0, y + 0.05 + 0.04 * y), c=0)
    return m.poly((0.68, 0.10), (0.74, 0.10), (0.78, 0.90), (0.64, 0.90))
def carbono():     # a trama
    m = M(); z = 0.235
    for i in range(6):
        for j in range(4):
            x, y = 0.02 + i * z, 0.03 + j * z
            if (i + j) % 2: m.poly((x, y + 0.03), (x + z - 0.03, y + 0.03), (x + z - 0.03, y + z * 0.44), (x, y + z * 0.44)).poly((x, y + z * 0.58), (x + z - 0.03, y + z * 0.58), (x + z - 0.03, y + z - 0.02), (x, y + z - 0.02))
            else: m.poly((x, y), (x + z * 0.40, y), (x + z * 0.40, y + z - 0.03), (x, y + z - 0.03)).poly((x + z * 0.54, y), (x + z - 0.04, y), (x + z - 0.04, y + z - 0.03), (x + z * 0.54, y + z - 0.03))
    return m
def hibrido():     # raio de um lado, gota do outro
    m = M(); m.poly((0.42, 0.0), (0.06, 0.58), (0.30, 0.58), (0.18, 1.0), (0.62, 0.40), (0.36, 0.40), (0.56, 0.0)); m.disc(1.02, 0.66, 0.31); m.poly((1.02, 0.02), (1.285, 0.50), (0.755, 0.50)); return m.disc(1.02, 0.66, 0.17, c=0)
def stealth(): return M().poly((0.71, 0.06), (1.42, 0.86), (1.16, 0.86), (0.98, 0.68), (0.85, 0.86), (0.71, 0.70), (0.57, 0.86), (0.44, 0.68), (0.26, 0.86), (0.0, 0.86))
def blade():       # lâminas que crescem
    m = M(); [m.poly((i * 0.19, 1.0), (i * 0.19 + 0.115, 1.0), (i * 0.19 + 0.115 + K * h, 1 - h), (i * 0.19 + K * h, 1 - h)) for i, h in enumerate((0.20, 0.30, 0.44, 0.62, 0.82, 1.0))]; return m
def turbina():
    m = M(); c, e = 0.71, 0.5
    for i in range(12):
        a = i * math.pi / 6; f = lambda r, o: (c + r * math.sin(a + o), e - r * math.cos(a + o)); m.poly(*([f(r, r * 1.5) for r in np.linspace(0.19, 0.48, 9)] + [f(r, r * 1.5 + 0.30) for r in np.linspace(0.48, 0.19, 9)]))
    return m.disc(c, e, 0.12)
def mare():        # três ondas
    m = M()
    for j, (y, w, k) in enumerate(((0.22, 0.10, 0.10), (0.50, 0.13, 0.13), (0.79, 0.10, 0.10))): m.line([(0.02 + 1.38 * i / 60, y + k * math.sin(i / 60 * 9.4 + j * 0.7)) for i in range(61)], w)
    return m
def rota():        # o percurso e o ponto de chegada
    m = M(); m.line([(0.05, 0.94), (0.40, 0.94), (0.52, 0.86), (0.52, 0.66), (0.64, 0.56), (0.98, 0.56)], 0.10); m.disc(1.02, 0.30, 0.28); m.poly((0.79, 0.44), (1.25, 0.44), (1.02, 0.86)); return m.disc(1.02, 0.30, 0.12, c=0)
ALL = dict(b_msport=msport, b_mroad=mroad, b_id7=id7, b_neon=neon, b_pocket=pocket, costa=costa, c_m=m_, c_mview=mview, c_vector=vector, c_sport=sport, c_retro=retro, apex=apex, gt=gt, telemetria=telemetria, pista=pista, carbono=carbono, hibrido=hibrido, stealth=stealth, blade=blade, turbina=turbina, rota=rota, mare=mare)
R = 0.12 * U       # 0,24 da altura de ponta a ponta do campo
o, sheet = [], Image.new('L', (7 * 200, 4 * 150))
for n, (k, f) in enumerate(ALL.items()):
    a = np.array(f().im) > 127; sd = edt(a) - edt(~a); px = np.clip(0.5 + sd / (2 * R), 0, 1); im = Image.fromarray((px * 255).astype(np.uint8)).resize((W, H), Image.BOX)
    o.append("    %s: '%s',\n" % (k, base64.b64encode(zlib.compress(im.tobytes(), 9)).decode())); sheet.paste(im.point(lambda v: 255 if v > 127 else 0), (n % 7 * 200 + 4, n // 7 * 150 + 3))
open(OUT, 'w', newline='\n').write("'use strict';\n// Feito por tools/bake_marks.py: as marcas do filme de arranque, desenhadas por nós.\nconst zlib = require('zlib');\nconst P = {\n" + ''.join(o) + '};\nmodule.exports = { W: %d, H: %d, NAMES: Object.keys(P), pixels: (k) => zlib.inflateSync(Buffer.from(P[k], \'base64\')) };\n' % (W, H))
if len(sys.argv) > 1: sheet.save(sys.argv[1])
print(len(o), os.path.getsize(OUT))
