# score.py out.json a|b [-v]: compares the simulator's darts with the hand-read ones
import json,sys
ev=json.load(open(sys.argv[1])); T=json.load(open(sys.argv[2]))['truth'] if sys.argv[2].endswith('.json') else json.load(open(__import__('os').environ['DARTS_WORK']+'/video/truth.json'))[sys.argv[2]]; loud='-v' in sys.argv
darts=[]; cur={}
for e in ev:
    t=e['t']/1000
    if e['what']=='dart': cur[e['slot']]=d=dict(t=t,first=e['name'],name=e['name']); darts.append(d)
    elif e['what']=='fix' and e.get('slot') in cur: cur[e['slot']]['name']=e['name']; cur[e['slot']]['fixed']=t
    elif e['what']=='gone' and e.get('slot') in cur: darts.remove(cur.pop(e['slot']))
    elif e['what']=='next': cur={}
start=T[0][0][0]-3; darts=[d for d in darts if d['t']>start]; nx=[e['t']/1000 for e in ev if e['what']=='next']
norm=lambda n:'0' if str(n).lower() in('0','-','miss','ohi','out') else str(n)
flat=[(t,f.split('|'),k,i) for i,r in enumerate(T) for t,f,k in r]
# best alignment in time order: right 0, wrong 1, not seen 1.2, extra 1.2, a little for the time between
n,m_=len(flat),len(darts); D=[[(1e9,None)]*(m_+1) for _ in range(n+1)]; D[0][0]=(0,None)
for i in range(n+1):
    for j in range(m_+1):
        c,_=D[i][j]
        if c>1e8: continue
        if i<n and c+1.2<D[i+1][j][0]: D[i+1][j]=(c+1.2,(i,j,'none'))
        if j<m_ and c+1.2<D[i][j+1][0]: D[i][j+1]=(c+1.2,(i,j,'extra'))
        if i<n and j<m_ and -2.5<=darts[j]['t']-flat[i][0]<=9:
            v=c+(0 if norm(darts[j]['name']) in flat[i][1] else 1)+.04*abs(darts[j]['t']-flat[i][0]-.5)
            if v<D[i+1][j+1][0]: D[i+1][j+1]=(v,(i,j,'pair'))
i,j=n,m_; pair={}; used=set()
while (i,j)!=(0,0):
    p,q,w=D[i][j][1]
    if w=='pair': pair[p]=q; used.add(q)
    i,j=p,q
res=[]
for i,(t,f,k,r) in enumerate(flat):
    if i in pair: d=darts[pair[i]]; res.append((norm(d['name']) in f,norm(d['first']) in f,d['t']-t,d['name'],k,r))
    else: res.append((None,None,0,'(none)',k,r))
    if loud: print(f'{t:6.1f} {"|".join(f):8}{k:3} -> {res[-1][3]:7} first {res[-1][1]} {"" if res[-1][0] else "  <-- WRONG"} {res[-1][2]:+.1f}s')
on=[x for x in res if 'm' not in x[4]]; m=[x for x in res if 'm' in x[4]]; ok=lambda L:sum(x[0] is True for x in L)
extra=[d for j,d in enumerate(darts) if j not in used]
g=lambda c:[x for x in on if c in x[4]]
delay=sorted(x[2] for x in res if x[0] is not None)
rounds=sum(all(x[0] for x in res if x[5]==i) for i in range(len(T)))
# what stands when a round ends, whatever the order: darts right in the total, and rounds with nothing to put right
from itertools import permutations
R=[(e['t']/1000,[norm(x) for x in e['round']]) for e in ev if e['what'] in('next','end') and any(x!='-' for x in e['round'])]; both=lambda r,t:max(sum(p[k] in f[1].split('|') for k,f in enumerate(t)) for p in permutations((r[1]+['?']*3)[:3],min(3,len(t)))) if r else 0; tot=full=0; left=list(R); bad=[]
for i,t in enumerate(T):
    end=T[i+1][0][0] if i+1<len(T) else 1e9; c=[r for r in left if t[0][0]-1<r[0]<=end+1.5]; b=max(c,key=lambda r:both(r,t),default=None); k=both(b,t); tot+=k; full+=k==len(t)
    if b: left.remove(b)
    if k<len(t): bad.append((t[0][0],[f[1] for f in t],b and b[1]))
print(f'final: {tot}/{sum(map(len,T))} darts, {full}/{len(T)} rounds, rounds too many {sum(1 for r in left if r[0]>start)}'); 
if loud: print('  to put right:',*[f'{a}: {"/".join(b)} -> {"/".join(c) if c else None}' for a,b,c in bad],sep='\n    ')
print(f'{sys.argv[2].split(chr(47))[-1]}: board darts {ok(on)}/{len(on)} (dark {ok(g("d"))}/{len(g("d"))}, wire {ok(g("w"))}/{len(g("w"))}), misses seen {ok(m)}/{len(m)}, not seen {sum(x[0] is None for x in on)}, extra {len(extra)} {[ (round(d["t"],1),d["name"]) for d in extra]}, rounds {rounds}/{len(T)}, next {len(nx)}, delay median {delay[len(delay)//2]:.1f}s max {delay[-1]:.1f}s')
