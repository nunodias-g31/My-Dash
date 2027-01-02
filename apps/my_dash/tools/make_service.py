#!/usr/bin/env python3
"""O pacote my-dash-d para a Store (packages/my-dash-d), tirado dos ficheiros da app: o motor e o que ele pede, seguindo os require().
  python3 tools/make_service.py            escreve-o       --check   diz se está em dia (tools/test_service.js)"""
import hashlib, json, os, re, shutil, sys
APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); ROOT = os.path.dirname(os.path.dirname(APP)); KIT = os.path.join(ROOT, 'kit'); OUT = os.path.join(ROOT, 'packages', 'my-dash-d')
VERSION = json.load(open(os.path.join(APP, 'app.json'), encoding='utf-8'))['version']
def needed():
    seen, todo = {}, ['engine.js', 'wire.js', 'service/signals.js', 'bcs_someip_schema.js', 'motores.js', 'app.json', 'NOTICE', 'kit/signals.js']
    while todo:
        n = todo.pop()
        if n in seen: continue
        src = os.path.join(KIT, 'runtime', n[4:]) if n.startswith('kit/') else os.path.join(APP, n)
        if not os.path.isfile(src): sys.exit('make_service.py: falta ' + n)
        seen[n] = src
        if not n.endswith('.js'): continue
        s = open(src, encoding='utf-8').read(); base = 'kit/' if n.startswith('kit/') else ''
        for m in re.findall(r"""['"`]\./((?:kit/)?[A-Za-z0-9_-]+)(?:\.js)?['"`]""", s):
            k = base + m + '.js'
            if os.path.isfile(os.path.join(KIT, 'runtime', k[4:]) if k.startswith('kit/') else os.path.join(APP, k)): todo.append(k)
        # as letras dos nossos painéis: require('./font_' + nome)
        if "'./font_' +" in s: todo += [f for f in os.listdir(APP) if re.match(r'font_\w+\.js$', f)]
        for p in re.findall(r"'([a-z_]+\.pack)'", s): todo += [p] if os.path.isfile(os.path.join(APP, p)) else []
        if 'hud_data' in n: todo.append('ct_hud.pack')
        if n == 'kit/i18n.js': todo += ['kit/' + f for f in ('locale.json',) if os.path.isfile(os.path.join(KIT, 'runtime', f))]
        if n == 'kit/fonts.js':
            for f in sorted(os.listdir(os.path.join(KIT, 'runtime', 'fonts'))):
                if f in ('cjk.json', 'OFL-NotoSansSC.txt'): continue
                pt = os.path.join(KIT, 'localization', 'fonts', 'pt', f); seen['kit/fonts/' + f] = pt if os.path.isfile(pt) else os.path.join(KIT, 'runtime', 'fonts', f)
    seen.pop('menu.js', None); return seen
def build():
    files = {'dashd.js': (os.path.join(APP, 'service', 'dashd.js'), '0644'), 'check.sh': (os.path.join(APP, 'service', 'check.sh'), '0755'), 'LICENSE': (os.path.join(APP, 'LICENSE'), '0644')}
    for k, v in needed().items(): files['app/' + k] = (v, '0644')
    out = {'files/' + k: open(v[0], 'rb').read() for k, v in files.items()}; out['units/my-dash-d.service'] = open(os.path.join(APP, 'service', 'my-dash-d.service'), 'rb').read()
    c = {'id': 'my-dash-d', 'kind': 'tool', 'version': VERSION, 'license': 'GPL-3.0-or-later', 'title': 'My Dash service',
         'description': 'The car side of My Dash: its dashboards and HUD skins drawn by a service of the head unit, so they do not slow down or stop when the app is left. Listens to the car only, draws through cluster-render, controlled by the My Dash app over /run/my-dash-d/ctl.sock',
         'files': [{'path': k, 'mode': files[k][1], 'sha256': hashlib.sha256(out['files/' + k]).hexdigest(), 'from': 'files/' + k} for k in sorted(files)],
         'units': [{'name': 'my-dash-d.service', 'from': 'units/my-dash-d.service'}], 'enable': [{'unit': 'my-dash-d.service', 'target': 'multi-user.target'}], 'restart': ['my-dash-d.service'], 'check': ['check.sh'],
         'mguHmi': ['ID7'], 'requires': {'mgu-deploy': '0.7.0', 'cluster-render': '0.11.8'}, 'uninstallable': True}
    out['component.json'] = (json.dumps(c, indent=2, ensure_ascii=False) + '\n').encode(); return out
if __name__ == '__main__':
    w = build(); have = {os.path.relpath(os.path.join(d, f), OUT).replace(os.sep, '/') for d, _, fs in os.walk(OUT) for f in fs}
    if '--check' in sys.argv:
        bad = sorted((have ^ set(w)) | {k for k in have & set(w) if open(os.path.join(OUT, k), 'rb').read() != w[k]})
        if bad: sys.exit('packages/my-dash-d não está em dia (%s): python3 tools/make_service.py' % ', '.join(bad[:5]))
        print('packages/my-dash-d em dia, %d ficheiros' % len(w))
    else:
        shutil.rmtree(OUT, ignore_errors=True)
        for k, v in w.items():
            p = os.path.join(OUT, k); os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'wb').write(v)
            if k.endswith('.sh'): os.chmod(p, 0o755)
        print('my-dash-d %s: %d ficheiros, %.1f MB' % (VERSION, len(w), sum(map(len, w.values())) / 1048576))
