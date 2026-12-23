# Busca textos de la app que siguen en español al cambiar de idioma.
# Uso: python3 herramientas/revisa-idiomas.py en   (o fr, it)
# Imita la función tr() de index.html (texto exacto, "_re" y "_sub") y lista los trozos de texto
# de index.html y juego.js que no se traducen. Los valores que se rellenan con datos salen como "7".
# Da falsos avisos (nombres de sitios, especies en latín, cosas de administrador): revisar a mano.
import re,json,sys,html,os
RAIZ=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(L):
    D=json.load(open(f'{RAIZ}/i18n/{L}.json',encoding='utf-8'))
    RX=[(re.compile('^(?:'+p+')$',re.S),b) for p,b in D.get('_re',[])]
    SUB=sorted(D.get('_sub',[]),key=lambda x:-len(x[0]))
    def trRe(k):
        for r,b in RX:
            m=r.match(k)
            if m: return re.sub(r'\$(t?)(\d)',lambda x: tr(m.group(int(x.group(2))) or '') if x.group(1) else (m.group(int(x.group(2))) or ''),b)
    def trT(k):
        if not k: return None
        if isinstance(D.get(k),str) and k[0]!='_': return D[k]
        r=trRe(k)
        if r is not None and r!=k: return r
        v=' '+k+' '
        for a,b in SUB:
            if a in v: v=v.replace(a,b)
        v=v[1:-1]
        return v if v!=k else None
    def tr(s): return trT(s) or s
    return tr,D
L=sys.argv[1] if len(sys.argv)>1 else 'en'
tr,D=load(L)
for fich in ['index.html','juego.js']:
    s=open(os.path.join(RAIZ,fich),encoding='utf-8').read()
    print('=====',fich)
    CODE=re.compile(r'=>|[{};=<>\[\]]|\$\(|https?:|\.(js|json|html|png|jpg|css)\b|^[\w.-]+$|\w\(|\bpx\b|var\(--|#[0-9a-f]{3,6}\b|^[\w-]+:|\\u|^\W*$|[a-z][A-Z]|rgba?|^--|\|\||&&|^[a-z]+ [a-z]+-[a-z]+$')
    out={}
    for ln,line in enumerate(s.split('\n')):
        if re.search(r'\b(mod[A-Z]\w*|adm-|ADMIN|console\.)',line): continue
        for m in re.finditer(r'"((?:[^"\\\n]|\\.){2,800})"|\'((?:[^\'\\\n]|\\.){2,800})\'|`((?:[^`\\]|\\.){2,3000})`',line):
            t=m.group(1) or m.group(2) or m.group(3)
            t=re.sub(r'\$\{[^{}]*(\{[^{}]*\}[^{}]*)*\}','7',t)
            for frag in re.split(r'<[^>]*>',t):
                f=html.unescape(frag).replace('\\n','\n').strip()
                if not re.search(r'[A-Za-zÁÉÍÓÚáéíóúñÑ]{3,}',f): continue
                if CODE.search(f): continue
                if not re.search(r'[a-záéíóúñ]{2,}',f): 
                    if not re.search(r'[ÁÉÍÓÚÑ¡¿]|\b[A-Z]{4,}\b',f): continue
                if tr(f)!=f: continue
                out.setdefault(f,ln+1)
    # textos sueltos del HTML (fuera de <script> y <style>)
    if fich.endswith('.html'):
        sin=re.sub(r'<(script|style)\b.*?</\1>',lambda m:re.sub(r'[^\n]','',m.group(0)),s,flags=re.S)
        for m in re.finditer(r'>([^<>]+)<',sin):
            f=html.unescape(m.group(1)).strip()
            if not re.search(r'[a-záéíóúñ]{3,}',f) or tr(f)!=f: continue
            out.setdefault(f,sin.count('\n',0,m.start())+1)
    for k,v in sorted(out.items(),key=lambda x:x[1]): print(v,'|',k.replace('\n','\\n')[:170])
    print(len(out),'textos')
