# centre.py global net...: how much the answer hangs on where the close-up is centred: benchmark darts with the centre put d mm off in 8 directions
import sys,pickle,glob; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); A=sys.argv[1:]; sys.argv=['x']; from bench import *; from nets import Close
cx,cy=np.meshgrid(np.arange(72)*2+.5-71.5,np.arange(72)*2+.5-71.5); P=np.stack([cx.ravel(),cy.ravel()],1)
for f in A:
    d=torch.load(f,weights_only=True); net=Close(d['kind'],**d.get('kw',{})); net.load_state_dict(d['ema']); net.eval(); R={}
    for g in sorted(glob.glob(W+'bench/*.pkl')):
        for i,(a,b,t,old,info) in enumerate(pickle.load(open(g,'rb'))[:40]):
            a,b=[cv2.imdecode(np.frombuffer(z,np.uint8),1) for z in(a,b)]; t=np.array(t); X=[]; C=[]
            for D in(0,6,12,18,24):
                for w in((i*.7+np.arange(3)*2.094) if D else [0]): c=t+D*np.array([np.cos(w),np.sin(w)]); q=c*K2+383.5; M=np.float64([[1,0,71.5-q[0]],[0,1,71.5-q[1]]]); X.append(np.sqrt(np.concatenate([cv2.warpAffine(z,M,(144,144),borderMode=cv2.BORDER_REPLICATE) for z in(a,b)],2).astype(np.float32)/255).transpose(2,0,1)); C.append((D,c))
            with torch.no_grad(): L=net(torch.from_numpy(np.stack(X))).float().flatten(1).numpy()
            for (D,c),l in zip(C,L): e=c+P[l[:-1].argmax()]/K2; R.setdefault(D,[]).append((field(e)==field(t) or wire(t)<.7 and np.linalg.norm(e-t)<2.5,np.linalg.norm(e-t),np.exp(l[-1]-np.logaddexp.reduce(l))))
    print(f,' '.join(f'{D}mm: {np.mean([x[0] for x in v])*100:.0f}% med {np.median([x[1] for x in v]):.1f} >8mm {np.mean([x[1]>8 for x in v])*100:.0f}% none {np.mean([x[2]>.5 for x in v])*100:.0f}%' for D,v in R.items()),flush=True)
