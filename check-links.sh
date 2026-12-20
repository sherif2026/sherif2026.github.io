#!/bin/sh
# Every href/src/start_url in every html/manifest in the repo, resolved and requested
# against the live site. Run after every deploy: any non-200 means the deploy is not done.
cd "$(dirname "$0")" || exit 1
python3 - <<'PY' > /tmp/refs.txt
import re,glob,os,posixpath
seen=set()
for f in glob.glob('**/*.html',recursive=True)+glob.glob('**/manifest.json',recursive=True):
    base=os.path.dirname(f)
    try: h=open(f,encoding='utf-8',errors='ignore').read()
    except: continue
    refs=re.findall(r'(?:href|src)="([^"]+)"',h)+re.findall(r'"start_url"\s*:\s*"([^"]+)"',h)
    for r in refs:
        if r.startswith(('http','data:','mailto:','tel:','javascript:','#')): continue
        if '${' in r or "'+" in r: continue
        p=posixpath.normpath(posixpath.join(base,r)).lstrip('./')
        if p in seen: continue
        seen.add(p); print('https://sherif2026.github.io/'+p)
PY
bad=0
while read -r u; do
  c=$(curl -s -o /dev/null -w '%{http_code}' "$u")
  if [ "$c" != "200" ] && [ "$c" != "301" ]; then echo "BROKEN $c $u"; bad=$((bad+1)); fi
done < /tmp/refs.txt
echo "checked $(wc -l < /tmp/refs.txt) references, broken: $bad"
