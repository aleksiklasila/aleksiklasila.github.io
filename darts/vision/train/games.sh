# games.sh <dartsdir> <tag> [games...] : plays drawn games (and a, b) to the app's code and adds up the score. env MODEL, CLOSE, MS
W=$DARTS_WORK; cd $W; echo 0 > /proc/self/autogroup; D=$1; T=$2; shift 2; G=${@:-$(ls clips/*.json | sed 's#.*/##; s#.json##' | sort -n) a b}; mkdir -p out/$T; : > out/$T/score.txt
for g in $G; do case $g in a|b) v=video/$g.mp4; t=$g;; *) v=clips/$g.mp4; t=clips/$g.json;; esac
THREADS=1 timeout 900 node node/sim.js $D $v ${MS:-110} out/$T/$g.json > out/$T/$g.log 2>&1; ./venv/bin/python code/score.py out/$T/$g.json $t -v >> out/$T/score.txt 2>&1; done
./venv/bin/python - out/$T/score.txt $T <<'P'
import re,sys
t=open(sys.argv[1]).read(); s={'drawn':{},'real':{}}
for l in re.findall(r'^\S+: board darts.*$',t,re.M):
    o=s['real' if l[0] in 'ab' and l[1]==':' else 'drawn']
    for k,p in dict(board=r'board darts (\d+)/(\d+)',dark=r'dark (\d+)/(\d+)',wire=r'wire (\d+)/(\d+)',misses=r'misses seen (\d+)/(\d+)',rounds=r'rounds (\d+)/(\d+)').items():
        m=re.search(p,l)
        if m: a=o.setdefault(k,[0,0]); a[0]+=int(m[1]); a[1]+=int(m[2])
    for k,p in dict(unseen=r'not seen (\d+)',extra=r'extra (\d+)').items(): m=re.search(p,l); o[k]=o.get(k,0)+(int(m[1]) if m else 0)
for k,o in s.items(): print(sys.argv[2],k,' '.join(f'{a} {v[0]}/{v[1]}' if isinstance(v,list) else f'{a} {v}' for a,v in o.items()))
P
