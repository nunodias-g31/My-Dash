"""Miniaturas da página (thumbs.js) a partir de imagens do simulador.   python3 make_thumbs.py <pasta com p_<painel>.png (1920x720) e h_<hud>.png (800x480)>"""
import base64, glob, os, sys, zlib
from PIL import Image, ImageEnhance
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'thumbs.js'); o = {}
for f in sorted(glob.glob(os.path.join(sys.argv[1], '[ph]_*.png'))):
    k = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB')
    im = im.crop((60, 60, 1860, 720)).resize((200, 73), Image.LANCZOS) if k[0] == 'p' else im.crop((118, 136, 682, 326) if k[2:6] == 'bcs_' else (120, 90, 690, 262)).resize((208, 63), Image.LANCZOS)
    im = ImageEnhance.Brightness(im).enhance(1.25).quantize(96, dither=0).convert('RGBA'); o[k] = (im.width, im.height, base64.b64encode(zlib.compress(im.tobytes(), 9)).decode())
open(OUT, 'w', newline='\n').write("'use strict';\n// Feito por tools/make_thumbs.py: as miniaturas da página (largura, altura, RGBA comprimido).\nmodule.exports = {\n" + ''.join("    %s: [%d, %d, '%s'],\n" % ((k,) + v) for k, v in o.items()) + '};\n')
print(len(o), os.path.getsize(OUT))
