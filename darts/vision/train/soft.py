# soft.py global.onnx net.pt [net.pt ...]; a+b = both nets' logs averaged, a~b = weights averaged. Real darts (never trained on) and the benchmark: right, and how much likelihood the right field gets
import sys,pickle,glob; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); A=sys.argv[1:]; sys.argv=['x']; from bench import *; from nets import Close
G=Global(A[0]); cx,cy=np.meshgrid(np.arange(72)*2+.5-71.5,np.arange(72)*2+.5-71.5); P=np.stack([cx.ravel(),cy.ravel()],1)
def load(f):
    D=[torch.load(x,weights_only=True) for x in f.split('~')]; n=Close(D[0]['kind'],**D[0].get('kw',{})); e={k:sum(d['ema'][k].float() for d in D)/len(D) if D[0]['ema'][k].is_floating_point() else D[0]['ema'][k] for k in D[0]['ema']}; n.load_state_dict(e); n.eval(); return n
N={f:[load(x) for x in f.split('+')] for f in A[1:]}
def run(ns,x): return sum(torch.log_softmax(n(x).float().ravel(),0) for n in ns).numpy()/len(ns)
def pic(a,b,q): M=np.float64([[1,0,71.5-q[0]],[0,1,71.5-q[1]]]); return torch.from_numpy(np.sqrt(np.concatenate([cv2.warpAffine(z,M,(144,144),borderMode=cv2.BORDER_REPLICATE) for z in(a,b)],2).astype(np.float32)/255).transpose(2,0,1)[None])
def places(a,B):
    lit=lambda z:cv2.resize(z,(96,96),interpolation=cv2.INTER_AREA).astype(np.float32); a1=cv2.resize(a,(S,S),interpolation=cv2.INTER_AREA); m=np.mean([G.maps(cv2.resize(b,(S,S),interpolation=cv2.INTER_AREA),a1)[4] for b in B],0)
    e=abs(cv2.absdiff(lit(a),lit(B[-1]))).max(2); m=m*(cv2.dilate((e>22).astype(np.uint8),np.ones((19,19)))>0); Q=[]; h=m.copy()
    for _ in range(3):
        q,v=peak(h)
        if v<.1: break
        Q.append(2*np.array(q)+.5); y,x=int(q[1]/4),int(q[0]/4); h[max(0,y-4):y+5,max(0,x-4):x+5]=0
    yy,xx=np.nonzero(e>22)
    if len(xx)>4: P2=np.stack([xx,yy],1).astype(float); c=P2.mean(0); u=np.linalg.svd(P2-c,full_matrices=False)[2][0]; k=np.argsort((P2-c)@u); Q+=[P2[k[int(len(k)*z)]]*8+3.5 for z in(.05,.95,.5)]
    return Q
def look(ns,a,B,q):
    for it in range(2):
        L=sum(run(ns,pic(a,b,q)) for b in B); L=L/len(B)*(1+.6*(len(B)-1)); best=P[L[:-1].argmax()]
        if np.hypot(*best)<14: break
        if it<1: q=q+best
    p=np.exp(L-L.max()); p/=p.sum(); f={}
    for e,w in zip((q+P-383.5)/K2,p[:-1]):
        if w>1e-5: k=field(e); f[k]=f.get(k,0)+w
    return 1-p[-1],f
def judge(ns,a,B,Q,names):
    s,f=0.,{}
    for i,q in enumerate(Q):
        z,k=look(ns,a,B,q)
        if z>s+(.05 if i else 0): s,f=z,k
    t=sum(f.values()) or 1; top=max(f,key=f.get) if f else None; return top in names,np.log(max(1e-4,sum(f.get(n,0) for n in names)/t)),s>.5
with torch.no_grad():
    R={k:[] for k in N}
    for o in pickle.load(open(W+'real.pkl','rb')):
        if o['id'] in('a12.5','b5'): continue
        Q=places(o['a'],o['b'])
        for k in N: R[k].append(judge(N[k],o['a'],o['b'],Q,o['names']))
    for k in N: r=np.array(R[k],float); print('real ',k,f'right {int(r[:,0].sum())}/{len(r)} log {r[:,1].mean():.3f} seen {r[:,2].mean():.3f}',flush=True)
    R={k:[] for k in N}
    for f in sorted(glob.glob(W+'bench/*.pkl')):
        for a,b,t,old,info in pickle.load(open(f,'rb'))[:60]:
            a,b=[cv2.imdecode(np.frombuffer(z,np.uint8),1) for z in(a,b)]; t=np.array(t); F={field(t)}|({field(t+d) for d in np.random.default_rng(0).normal(0,.5,(12,2))} if wire(t)<.7 else set()); Q=places(a,[b])
            for k in N: R[k].append(judge(N[k],a,[b],Q,F))
    for k in N: r=np.array(R[k],float); print('bench',k,f'right {r[:,0].mean():.3f} log {r[:,1].mean():.3f} seen {r[:,2].mean():.3f}',flush=True)
