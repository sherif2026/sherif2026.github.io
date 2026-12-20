#!/bin/sh
# Link check for the whole site. Run after EVERY deploy; any BROKEN line means the deploy is not done.
# 1) every href/src/start_url in the local html/manifest files, resolved and requested live
# 2) the LIVE html of every page is fetched and its hrefs checked, so a page that has not
#    propagated yet (still serving an old APK name) is caught instead of passing silently
cd "$(dirname "$0")" || exit 1
exec python3 - "$@" <<'PY'
import re,glob,os,posixpath,sys,urllib.request,concurrent.futures
SITE='https://sherif2026.github.io/'
def status(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'Cache-Control':'no-cache'}),timeout=20)
        return r.status, u
    except urllib.error.HTTPError as e:
        return e.code, u
    except Exception as e:
        return 0, u
def refs_of(html):
    out=[]
    for r in re.findall(r'(?:href|src)="([^"]+)"',html)+re.findall(r'"start_url"\s*:\s*"([^"]+)"',html):
        if r.startswith(('http','data:','mailto:','tel:','javascript:','#')): continue
        if '${' in r or "'+" in r: continue
        out.append(r)
    return out
local=[]
for f in glob.glob('**/*.html',recursive=True)+glob.glob('**/manifest.json',recursive=True):
    base=os.path.dirname(f)
    try: h=open(f,encoding='utf-8',errors='ignore').read()
    except: continue
    for r in refs_of(h):
        p=posixpath.normpath(posixpath.join(base,r)).lstrip('./')
        local.append(SITE+p)
local=sorted(set(local))
bad=[]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    for code,u in ex.map(status,local):
        if code not in (200,301): bad.append(('local ref',code,u))
pages=[SITE+f for f in glob.glob('**/*.html',recursive=True)]
live=set()
for page in pages:
    try:
        html=urllib.request.urlopen(urllib.request.Request(page,headers={'Cache-Control':'no-cache'}),timeout=20).read().decode('utf-8','ignore')
    except Exception:
        continue
    d=page.rsplit('/',1)[0]
    for r in refs_of(html):
        live.add((SITE+r.lstrip('/')) if r.startswith('/') else d+'/'+r)
live=sorted(live)
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
    for code,u in ex.map(status,live):
        if code not in (200,301): bad.append(('live page',code,u))
for kind,code,u in bad: print(f'BROKEN ({kind}) {code} {u}')
print(f'checked {len(local)} local refs and {len(live)} refs served by the live pages; broken: {len(bad)}')
sys.exit(1 if bad else 0)
PY
