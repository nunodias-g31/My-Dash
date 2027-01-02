"""As imagens grandes do menu (previews.pack).   python3 make_previews.py <pasta>
A pasta tem p_<painel>.png (1920x720) e h_<hud>.png (800x480), tiradas no simulador sem os ícones dos assistentes; os ícones desenham-se aqui com o shader de assist_draw.js (precisa de node e playwright).
  p_<skin>, f_<hud> (o vidro inteiro), h_<hud> (só o mostrador): paleta de 128 cores e índices     i_<estilo>: os ícones, em opacidade / cor / detalhe"""
import base64, glob, io, json, os, subprocess, sys, tempfile, zlib
from PIL import Image
from playwright.sync_api import sync_playwright
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); sys.path.insert(0, os.path.join(D, '..', '..', 'kit', 'tools'))
import pack_data
N = 64
NODE = r"""
const M=require('module'),P0=require('path'),R0=M._resolveFilename;M._resolveFilename=function(q,...a){const i=q.indexOf('./kit/');return R0.call(this,i===0?P0.join(process.argv[1],'..','..','kit','runtime',q.slice(6)):q,...a)};const A=require(process.argv[1]+'/assist_draw'),o={fs:require(process.argv[1]+'/tools/icon_fs'),rows:{}};
const V=[['limit',{}],['pass',{}],['drive_acc',{kind:'acc'}],['drive_cc',{kind:'cc'}],['drive_lim',{kind:'lim'}],['dist',{bars:3,car:true}],['steer',{}],['lane',{}],['crash',{}],['hands',{}],['check',{}],['blindL',{}],['blindR',{}]];
Object.keys(A.STYLE).forEach((k)=>{const s=A.STYLE[k];o.rows[k]=V.map(([n,x])=>{const id=n.split('_')[0],g=A.glyph(id,s,x),a=[],b=[];for(let i=0;i<18;i++){const q=g[i]||[0,0,0,0,0,0,0,0];a.push(q[0],q[1],q[2],q[3]);b.push(q[4],q[5],q[6],q[7]);}
const sign=id==='limit'||id==='pass',f=sign?0:s.f;return{n,a,b,st:[f,sign?Math.max(1.8,s.w):s.w,sign&&s.t!==3&&s.t!==2?0:s.t,sign?0:s.s],m:[64,sign?1.12:A.INSIDE[f]*(f?1.08:1.05),1,1],c:[1,0,0],d:[0,1,0],bg:[0,0,1,f?0.7:0]};});});
process.stdout.write(JSON.stringify(o));"""
PAGE = """<canvas id=c width=64 height=64></canvas><script>const c=document.getElementById('c'),g=c.getContext('webgl',{preserveDrawingBuffer:true,premultipliedAlpha:false});const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),g.STATIC_DRAW);let P;
window.load=fs=>{const s=(t,x)=>{const o=g.createShader(t);g.shaderSource(o,x);g.compileShader(o);if(!g.getShaderParameter(o,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(o));return o};P=g.createProgram();g.attachShader(P,s(g.VERTEX_SHADER,'attribute vec2 a;varying vec2 v_uv;void main(){v_uv=vec2(a.x*.5+.5,a.y*.5+.5);gl_Position=vec4(a,0.,1.);}'));g.attachShader(P,s(g.FRAGMENT_SHADER,fs));g.linkProgram(P);g.useProgram(P);const l=g.getAttribLocation(P,'a');g.enableVertexAttribArray(l);g.vertexAttribPointer(l,2,g.FLOAT,false,0,0)};
window.ic=i=>{const L=n=>g.getUniformLocation(P,n);g.uniform4fv(L('u_a'),i.a);g.uniform4fv(L('u_b'),i.b);g.uniform4fv(L('u_st'),i.st);g.uniform4fv(L('u_m'),i.m);g.uniform3fv(L('u_c'),i.c);g.uniform3fv(L('u_d'),i.d);g.uniform4fv(L('u_bg'),i.bg);g.clearColor(0,0,0,0);g.clear(16384);g.drawArrays(5,0,4);const p=new Uint8Array(16384);g.readPixels(0,0,64,64,g.RGBA,g.UNSIGNED_BYTE,p);return Array.from(p)}</script>"""
b64 = lambda b: base64.b64encode(b).decode()
def picture(im, n=128):
    q = im.convert('RGB').quantize(n, dither=0); pal = bytes(q.getpalette()[:n * 3]).ljust(n * 3, b'\0'); return {'w': q.width, 'h': q.height, 'pal': b64(pal), 'px': b64(q.tobytes())}
def raw(b): c = zlib.compressobj(9, zlib.DEFLATED, -15); return c.compress(b) + c.flush()
with tempfile.TemporaryDirectory() as t:
    def put(k, o): json.dump(o, open(os.path.join(t, k + '.json'), 'w'), separators=(',', ':'))
    for f in sorted(glob.glob(os.path.join(sys.argv[1], '[ph]_*.png'))):
        k = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB')
        if k[0] == 'p': put(k, picture(im.resize((880, 330), Image.LANCZOS)))
        else: put('h_' + k[2:], picture(im.crop((118, 136, 682, 326) if k[2:6] == 'bcs_' else (118, 90, 700, 268)))); put('f_' + k[2:], picture(im.resize((552, 331), Image.LANCZOS), 64))
    o = json.loads(subprocess.run(['node', '-e', NODE, os.path.abspath(D)], stdout=subprocess.PIPE, check=True).stdout)
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader']); g = br.new_page(); g.set_content(PAGE); g.evaluate('f=>load(f)', o['fs'])
        for k, l in o['rows'].items():
            e = {'size': N}
            for i in l:
                px = g.evaluate('i=>ic(i)', i); q = lambda v: min(255, int(round(v / 17.0)) * 17); e[i['n']] = b64(raw(bytes(q(v) for v in px[3::4]) + bytes(q(v) for v in px[0::4]) + bytes(q(v) for v in px[1::4])))
            put('i_' + k, e)
        br.close()
    print(pack_data.pack(t, os.path.join(D, 'previews.pack')))
