# madeup.py <tag> [...] : darts that the app put in where no real one had landed within 12 mm. stood = still there when the round ended, passing = put right by itself
import sys,json,glob,os,math; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import numpy as np
from itertools import permutations
from board import field
W=__import__('os').environ['DARTS_WORK']+'/'
g=np.arange(-240,241,2.5); P=[(x,y) for x in g for y in g if x*x+y*y<240*240]; F={}
for p in P: F.setdefault(str(field(np.array(p))),[]).append(p)
F={k:np.array(v) for k,v in F.items()}
norm=lambda n:'0' if str(n).lower() in('0','-','miss','ohi','out') else str(n)
def pts(names): return np.concatenate([F[n] for n in names.split('|') if n in F])
from functools import lru_cache
def far(name,real): return near(name,real if isinstance(real,str) else tuple(real))
@lru_cache(None)
def near(name,real): # from a real dart (its place, or the field it is in) to the field that was put in
    a=F.get(name)
    if a is None: return 0
    if not isinstance(real,str): return float(np.hypot(*(a-np.array(real)).T).min())
    if name in real.split('|'): return 0
    if real=='0' and not name.startswith('D'): return 30 # a miss whose place is not known: only a double is next to it
    b=pts(real); return float(np.sqrt(((a[:,None]-b[None])**2).sum(2)).min()) if len(b) else 99
def run(f,tag):
    n=os.path.basename(f)[:-5]; ev=json.load(open(f)); base=n.split('-')[0]
    if base in('a','b'): T=[(t,k) for r in json.load(open(W+'video/truth.json'))[base] for t,k,_ in r]
    else: T=[(x[0],x[1]) for x in json.load(open(W+f'clips/{base}.pos'))['pos']]
    if n.startswith('j') or not T: return [],0
    slack=4 if base in('a','b') else .3; t0=T[0][0]-3; out=[]; cur={}; last=t0; total=0
    def close(at,final):
        nonlocal out
        for how in('first','name'):
            B=[d for d in cur.values() if norm(d[how])!='0']
            B.sort(key=lambda d:d['at'] if how=='name' and 'at' in d else d['t'])
            for d in B: d.setdefault('bad',{})[how]=0
            if not B: continue
            R=[r for r in T if last-2.5<r[0]<at]
            best=min(permutations(range(-len(B),len(R)),len(B)),key=lambda q:sum(30 if k<0 or R[k][0]>(d['at'] if how=='name' and 'at' in d else d['t'])+slack else min(30,far(norm(d[how]),R[k][1]))+4*min(6,abs(d['t']-R[k][0]-.8)) for d,k in zip(B,q))+(0 if any(w==sorted(w) for w in ([k for d,k in sorted(zip(B,q),key=by) if k>=0] for by in (lambda c:c[0]['t'],lambda c:c[0].get('at',c[0]['t'])))) else 12)) if len(R)<7 else None
            if best is None: continue
            for d,k in zip(B,best): d['bad'][how]=30 if k<0 or R[k][0]>(d['at'] if how=='name' and 'at' in d else d['t'])+slack else min(30,far(norm(d[how]),R[k][1]))
        for d in cur.values():
            b=d.get('bad',{}); a,z=b.get('first',0)>12,(b.get('name',0)>12 and not d.get('gone'))
            if a or z: out.append((n,round(d['t'],1),d['first'],d['name'],'stood' if z else 'passing'))
    for e in ev:
        t=e['t']/1000
        if e['what']=='dart':
            if t>t0: cur[e['slot']]=dict(t=t,first=e['name'],name=e['name']); total+=1
        elif e['what']=='fix' and e.get('slot') in cur: cur[e['slot']].update(name=e['name'],at=t)
        elif e['what']=='gone' and e.get('slot') in cur: cur[e['slot']]['gone']=True
        elif e['what'] in('next','end'): close(t,e['round']); cur={}; last=t
    return out,total
for tag in sys.argv[1:]:
    A=[];N=0
    for f in sorted(glob.glob(W+f'out/{tag}/*.json')):
        if os.path.getsize(f)==0: continue
        try: o,n=run(f,tag)
        except FileNotFoundError: continue
        A+=o;N+=n
    print(f'{tag}: {N} put in, made up and stood {sum(x[4]=="stood" for x in A)}, passing {sum(x[4]!="stood" for x in A)}'); [print('   ',*x) for x in A]
