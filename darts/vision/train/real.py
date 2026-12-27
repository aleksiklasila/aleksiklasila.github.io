# real.py <net.pt> <global.onnx> [-v] : fields of the real darts by the nets alone, three looks added up
import sys,pickle; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import bench; from bench import *; from nets import Close
O=pickle.load(open(W+'real.pkl','rb')); d=torch.load(sys.argv[1],weights_only=True); net=Close(d['kind'],**d.get('kw',{})); net.load_state_dict(d['ema']); net.eval(); G=Global(sys.argv[2]); loud='-v' in sys.argv; n=[0,0,0,0]; low=0
cx,cy=np.meshgrid(np.arange(72)*2+.5-71.5,np.arange(72)*2+.5-71.5); P=np.stack([cx.ravel(),cy.ravel()],1)
def fields(q,l): # odds of each field
    p=np.exp(l-l.max()); p/=p.sum(); mm=(q+P-383.5)/K2; f={}
    for e,w in zip(mm,p[:-1]):
        if w>1e-4: k=field(e); f[k]=f.get(k,0)+w
    return sorted(f.items(),key=lambda x:-x[1]),1-p[-1]
for o in O:
    if o['id'] in ('a12.5','b5'): continue # the picture before has the dart already
    lit=lambda z:cv2.resize(z,(96,96),interpolation=cv2.INTER_AREA).astype(np.float32); a1=cv2.resize(o['a'],(S,S),interpolation=cv2.INTER_AREA); m=np.mean([G.maps(cv2.resize(b,(S,S),interpolation=cv2.INTER_AREA),a1)[4] for b in o['b'][:2]],0)
    e=abs(cv2.absdiff(lit(o['a']),lit(o['b'][-1]))).max(2); near=cv2.dilate((e>22).astype(np.uint8),np.ones((19,19)))>0; m=m*near; p,s=peak(m); g=field((p-191.75)/K1); Q=[]; h=m.copy()
    for _ in range(3): # the strongest places of the first net
        q,v=peak(h)
        if v<.1: break
        Q.append(2*q+.5); y,x=int(q[1]/4),int(q[0]/4); h[max(0,y-4):y+5,max(0,x-4):x+5]=0
    yy,xx=np.nonzero(e>22)
    if len(xx)>4: # and both ends and the middle of what has changed
        P2=np.stack([xx,yy],1).astype(float); c=P2.mean(0); u=np.linalg.svd(P2-c,full_matrices=False)[2][0]; k=np.argsort((P2-c)@u); Q+=[P2[k[int(len(k)*z)]]*8+3.5 for z in(.05,.95,.5)]
    def look(q):
        for it in range(2):
            L=0; M=np.float64([[1,0,71.5-q[0]],[0,1,71.5-q[1]]])
            for b in o['b']:
                x=np.sqrt(np.concatenate([cv2.warpAffine(z,M,(144,144),borderMode=cv2.BORDER_REPLICATE) for z in(o['a'],b)],2).astype(np.float32)/255)
                with torch.no_grad(): L=L+torch.log_softmax(net(torch.from_numpy(x.transpose(2,0,1)[None])).float().ravel(),0).numpy()
            L=L/len(o['b'])*(1+.6*(len(o['b'])-1)); f,sure=fields(q,L); best=P[L[:-1].argmax()]
            if np.hypot(*best)<14: break
            q=q+best
        return sure,f
    f,sure=[],0.
    for i,q in enumerate(Q):
        z,k=look(q)
        if z>sure+(.05 if i else 0): sure,f=z,k
    ok=f and f[0][0] in o['names']; n[0]+=bool(ok); n[1]+=g in o['names']; n[2]+=1; n[3]+=s>.5; low+=sure<.6
    if loud and not ok: print(o['id'],'|'.join(o['names']),o['kind'],'-> first net',g,round(s,2),'| close-up',' '.join(f'{k}:{w:.2f}' for k,w in f[:3]),'sure',round(sure,2))
print(sys.argv[1],sys.argv[2],f'close-up {n[0]}/{n[2]}, first net {n[1]}/{n[2]}, first net sure in {n[3]}, close-up unsure in {low}')
