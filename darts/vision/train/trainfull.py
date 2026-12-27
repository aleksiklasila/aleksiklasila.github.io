# trainfull.py <name> <minutes> [lr] [init.pt] : trains the first net on, from the weights in the app
import sys,glob,pickle,time,math,os,json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import torch,numpy as np,cv2,torch.nn.functional as F,gnet
W=__import__('os').environ['DARTS_WORK']+'/'; S=384; N=96; SG=1.1; BS=8
def sample(s,r,aug=True):
    A,B,c,t,k=s; dec=lambda z:np.zeros((S,S,3),np.uint8) if z is None else cv2.imdecode(np.frombuffer(z,np.uint8),1); X=[dec(B),dec(A)]; c=np.array(c,float); t=np.array(t,float).reshape(-1,2); cal=1.
    if aug and r.random()<.4: # turned or mirrored: only the tips count then
        cal=0.; q=r.integers(4); f=r.random()<.5; X=[np.rot90(z,q) for z in X]
        for _ in range(q): t=np.stack([t[:,1],S-1-t[:,0]],1)
        if f: X=[z[:,::-1] for z in X]; t=t*[-1,1]+[S-1,0]
    x=np.concatenate(X,2)[...,[2,1,0,5,4,3]].astype(np.float32)/255
    if aug: x*=np.float32(np.exp(r.normal(0,.08)))
    y=np.zeros((5,N,N),np.float32); gx=np.arange(N)
    def put(m,p):
        u,v=(p[0]-1.5)/4,(p[1]-1.5)/4
        if -1<u<N and -1<v<N: np.maximum(m,np.exp(-((gx-u)**2)/(2*SG*SG))[None]*np.exp(-((gx-v)**2)/(2*SG*SG))[:,None],out=m)
    for i in range(4): put(y[i],c[i])
    for p in t: put(y[4],p)
    return torch.from_numpy(x.transpose(2,0,1).copy()),torch.from_numpy(y),torch.tensor([cal]*4+[1.6 if k!='raw' else .8],dtype=torch.float32)
class Set(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=torch.utils.data.get_worker_info().id; r=np.random.default_rng(int(time.time()*1000)%2**31+i); cv2.setNumThreads(1)
        while True:
            G=[glob.glob(W+g) for g in os.environ.get('SH','full/tr-*.pkl').split(';')]; G=[g for g in G if g]; pool=[x for g in (G*2)[:max(2,len(G))] for x in pickle.load(open(g[r.integers(len(g))],'rb'))]
            for j in r.permutation(len(pool)): yield sample(pool[j],r)
def focal(o,y,w): # as in CenterNet: near a spot a little is allowed
    p=torch.sigmoid(o); top=y>.93; l=torch.where(top,(1-p)**2*F.softplus(-o)*(y),(1-y)**4*p**2*F.softplus(o)); n=(top.sum((2,3))).clamp(min=1); soft=((p-y)**2*(y>.05)).sum((2,3)); return ((l.sum((2,3))/n+.25*soft/n)*w).mean()
def evaluate(net,f=W+'full/te.pkl',n=10**6):
    net.eval(); out={}
    with torch.no_grad():
        P=pickle.load(open(f,'rb'))[:n]
        for i in range(0,len(P),8):
            b=P[i:i+8]; z=[sample(s,None,False) for s in b]; m=torch.sigmoid(net(torch.stack([q[0] for q in z]))).numpy()
            for s,q in zip(b,m):
                k=s[4]+(' alone' if s[0] is None and s[4]!='raw' else ''); h=q[4]; pk=(cv2.dilate(h,np.ones((3,3)))==h)&(h>.3); yy,xx=np.nonzero(pk); P2=np.stack([xx*4+1.5,yy*4+1.5],1) if len(xx) else np.zeros((0,2)); T=np.array(s[3],float).reshape(-1,2); T=T[((T>4)&(T<S-4)).all(1)]
                D=np.linalg.norm(P2[:,None]-T[None],axis=2) if len(T) and len(P2) else np.full((len(P2),max(1,len(T))),99.); hit=int((D.min(0)<6).sum()) if len(P2) and len(T) else 0; o=out.setdefault(k,[0,0,0,[]]); o[0]+=len(T); o[1]+=hit; o[2]+=int((D.min(1)>9).sum()) if len(P2) else 0
                cq=[np.unravel_index(q[c].argmax(),(N,N)) for c in range(4)]; o[3]+=[float(np.hypot(x*4+1.5-s[2][c][0],y*4+1.5-s[2][c][1])) for c,(y,x) in enumerate(cq) if 0<s[2][c][0]<S and 0<s[2][c][1]<S]
    net.train(); return {k:f'{v[1]}/{v[0]} found, {v[2]} extra, points {np.mean(np.array(v[3])<7)*100:.0f}%' for k,v in sorted(out.items())}
if __name__=='__main__':
    name,mins=sys.argv[1],float(sys.argv[2]); lr=float(sys.argv[3]) if len(sys.argv)>3 else 3e-4; torch.set_num_threads(int(os.environ.get('TH','2'))); cv2.setNumThreads(1); net=gnet.load(W+'base/vision/darts.onnx')
    if os.path.exists(W+f'nets/{name}.state'): pass
    elif len(sys.argv)>4: net.load_state_dict(torch.load(sys.argv[4],weights_only=True))
    else: print('before',json.dumps(evaluate(net),indent=0),flush=True)
    net=net.to(memory_format=torch.channels_last); ema={k:v.clone() for k,v in net.state_dict().items()}; opt=torch.optim.AdamW([p for p in net.parameters() if p.requires_grad],lr=lr,weight_decay=1e-3); dl=iter(torch.utils.data.DataLoader(Set(),batch_size=BS,num_workers=1,prefetch_factor=6)); t0=time.time(); it=0; L=[]; last=t0; ST=W+f'nets/{name}.state'
    if os.path.exists(ST): # stopped in the middle: on from there
        z=torch.load(ST,weights_only=True); net.load_state_dict(z['net']); opt.load_state_dict(z['opt']); ema=z['ema']; it=z['it']; t0-=z['gone']; print('on from',it,flush=True)
    while time.time()-t0<mins*60:
        f=(time.time()-t0)/(mins*60)
        for g in opt.param_groups: g['lr']=lr*min(1,(it+1)/100)*(.5+.5*math.cos(math.pi*f)+.02)
        x,y,w=next(dl); x=x.to(memory_format=torch.channels_last)
        with torch.autocast('cpu',dtype=torch.bfloat16): o=net(x)
        l=focal(o[:,:5].float(),y,w); opt.zero_grad(set_to_none=True); l.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),2.); opt.step(); it+=1; L.append(l.item()); m=min(.998,(it+1)/(it+20))
        with torch.no_grad():
            for k,v in net.state_dict().items(): ema[k].lerp_(v,1-m)
        if time.time()-last>240 or it==30: last=time.time(); print(it,f'{time.time()-t0:.0f}s loss {np.mean(L[-150:]):.3f}',flush=True); torch.save(ema,W+f'nets/{name}.pt'); torch.save(dict(net=net.state_dict(),opt=opt.state_dict(),ema=ema,it=it,gone=time.time()-t0),ST+'.t'); os.rename(ST+'.t',ST)
    net.load_state_dict(ema); torch.save(ema,W+f'nets/{name}.pt'); gnet.export(net,W+f'nets/{name}.onnx'); print('after',it,json.dumps(evaluate(net),indent=0),flush=True)
