# Whole-board test pairs from sessions kept out of training: real ones, and drawn darts on real boards. bench/<set>.pkl: (before, now, tip mm, older tips, info)
import sys; seed=77; exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'gen.py')).read().split("if __name__=='__main__'")[0])
r=np.random.default_rng(seed); D=index('test'); B=W+'../bench/'; os.makedirs(B,exist_ok=True)
for k,n in(('scribe-phone',220),('scribe-cam',260),('deep2',160),('deep1',160)):
    P=D['pair',k]; o=[]
    for i in r.permutation(len(P))[:n]: e=P[i]; o.append((open(W+e['prev'],'rb').read(),open(W+e['f'],'rb').read(),e['tips'][-1],e['tips'][:-1],dict(f=e['f'],src=(e.get('src') or [''])[-1],mm=e['mm'])))
    pickle.dump(o,open(B+k+'.pkl','wb')); print(k,len(P),len(o),flush=True)
def full(r,D,pool,low):
    e=pool[r.integers(len(pool))]; b=img(e['f']); a=b; s=D['same'].get((e['ses'],e.get('cam'),0)) if not e['tips'] and 'cam' in e and 'phone' not in e['set'] else None
    if s: a=img(s[r.integers(len(s))])
    C=camera(r,low); st=style(r); tip=spot(r); org=np.array([-384.,-384.])/K; L=lamps(r); sh=r.uniform(.12,.6); seed=int(r.integers(1<<30)); res=(r.uniform(.3,.9),)*2+(0,); old=[Dart(r,spot(r) if r.random()<.6 else tip+r.normal(0,18,2),st) for _ in range(r.choice([0,1,2]))]; new=Dart(r,tip,st)
    A=add(a,old,C,org,K,np.random.default_rng(seed),L,sh,res,2) if old else a; Bb=add(b,old+[new],C,org,K,np.random.default_rng(seed),L,sh,res,2); l=Lens(r,hard=1.); l.gain*=min(1.,r.uniform(85,190)/max(Bb.mean(),1)); s1=r.uniform(-.5,.5,2)
    A=l(A,s1,np.exp(r.normal(0,.05))); Bb=l(Bb,s1,np.exp(r.normal(0,.05))); m=r.normal(0,.5,2); A=cv2.warpAffine(A,np.float32([[1,0,m[0]],[0,1,m[1]]]),(768,768),borderMode=cv2.BORDER_REPLICATE); g=flat(new.at(60)[None],C)[0]-tip
    return enc(A),enc(Bb),tip.tolist(),[d.tip[:2].tolist() for d in old],dict(f=e['f'],way=g.tolist(),cam=C.tolist())
for k,sets,n in(('synth-deep',('deep1','deep2'),240),('synth-scribe',('scribe-cam','scribe-phone'),200)):
    pool=[e for e in load('test') if e['set'] in sets]; pickle.dump([full(r,D,pool,.7) for _ in range(n)],open(B+k+'.pkl','wb')); print(k,n,flush=True)
