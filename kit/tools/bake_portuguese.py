#!/usr/bin/env python3
"""As letras portuguesas para o ecrã central e o HUD do My Dash: kit/localization/fonts/pt.   python3 kit/tools/bake_portuguese.py UbuntuSans[wdth,wght].ttf
As fontes do kit não têm acentos. Estas são da Ubuntu Sans (Ubuntu Font Licence), com as mesmas famílias e tamanhos e uma
cacheKey própria, para não se misturarem com as das outras apps. A build copia-as só para o my_dash."""
import hashlib, importlib.util, json, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent; OUT = HERE.parent / 'localization/fonts/pt'; font = Path(sys.argv[1]).resolve()
spec = importlib.util.spec_from_file_location('bake_fonts', HERE / 'bake_fonts.py'); b = importlib.util.module_from_spec(spec); spec.loader.exec_module(b)
b.FONTDIR = str(font.parent); PT = 'ÁÂÃÀÇÉÊÍÓÔÕÚÜÑáâãàçéêíóôõúüñºª€«»'
OUT.mkdir(parents=True, exist_ok=True)
for fam in ('label', 'bold', 'light', 'num'):
    _, var, sizes = b.FAMILIES[fam]
    baked = [b.bake(font.name, var, s, ''.join(dict.fromkeys(c + PT)) if c == b.TEXT else c) for s, c in sizes]
    assert all(a['atlasH'] <= 1024 for a in baked), fam
    key = hashlib.sha256(json.dumps(baked, separators=(',', ':')).encode()).hexdigest()[:16]
    (OUT / (fam + '.json')).write_text(json.dumps({'family': fam, 'source': 'UbuntuSans[wdth,wght].ttf', 'cacheKey': key, 'sizes': baked}, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf8'); print(fam)
