# train.py <name> <kind> <minutes> [lr] [init] : the close-up net, from all shards in shards/ (new ones are taken in as they come)
import sys,glob,pickle,time,math,os,json; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
import torch,numpy as np,cv2,torch.nn.functional as F; from nets import *
W=__import__('os').environ['DARTS_WORK']+'/'; name,kind,mins=sys.argv[1],sys.argv[2],float(sys.argv[3]); lr=float(sys.argv[4]) if len(sys.argv)>4 else 2e-3; init=sys.argv[5] if len(sys.argv)>5 else ''
TH=int(os.environ.get('TH','2')); torch.set_num_threads(TH); cv2.setNumThreads(1); N=144; G=72; BS=48; pat=os.environ.get('SH','shards/tr-*.pkl').split(','); rng=np.random.default_rng(int(os.environ.get('SEED','0')))
class Shards(torch.utils.data.IterableDataset):
    def __iter__(s):
        i=torch.utils.data.get_worker_info().id; r=np.random.default_rng(int(time.time()*1000)%2**31+i*977); cv2.setNumThreads(1)
        while True:
            G=[glob.glob(W+g) for g in os.environ.get('SH','shards/tr-*.pkl').split(';')]; G=[g for g in G if g]; pick=[pickle.load(open(g[r.integers(len(g))],'rb')) for g in (G*3)[:max(3,len(G))]]; pool=[x for p in pick for x in p]
            for j in r.permutation(len(pool)):
                if r.random()<.65 and inblack(pool[j]): continue
                yield one(pool[j],r)
def inblack(s): # drawn, and just inside a black field: the older shards have six of these for each one just outside, so most are left out
    if s[2] is None or s[3]!='synth' or len(s)>5: return False
    x,y=np.array(s[4])+(np.array(s[2])-99.5)/1.786; r=np.hypot(x,y); u=(np.degrees(np.arctan2(x,-y))+9)%360; k=u//18; u=u%18; return 20<r<159 and k%2==0 and r*np.sin(np.radians(min(u,18-u)))<4
def smear(z,r): # as a video looks right after somebody has stood in front: few details, square bits
    h,w=z.shape[:2]; k=r.uniform(.25,.75); y=cv2.resize(z,(max(8,int(w*k)),max(8,int(h*k))),interpolation=cv2.INTER_AREA)
    if r.random()<.3: n=int(r.integers(2,6)); y=cv2.blur(y,(n,1) if r.random()<.5 else (1,n))
    return cv2.resize(cv2.imdecode(cv2.imencode('.jpg',y,[cv2.IMWRITE_JPEG_QUALITY,int(r.integers(6,40))])[1],1),(w,h),interpolation=cv2.INTER_LINEAR if r.random()<.6 else cv2.INTER_CUBIC)
LOOK=float(os.environ.get('LOOK','0')) # share of pairs as another camera or another room would show them: darker, greyer, warmer, out of focus, grainy
def look(A,B,r):
    q=r.random(4); g=np.exp(r.normal(.25,.35)) if q[0]<.7 else 1; k=r.uniform(.35,1.1) if q[0]<.7 else 1; c=r.uniform(.6,1.1) if q[1]<.5 else 1; t=np.exp(r.normal(0,.14,3)) if q[1]<.5 else np.ones(3); s=r.uniform(.4,1.9) if q[2]<.55 else 0; e=r.uniform(.004,.035) if q[3]<.6 else 0; J=int(r.integers(25,85)) if r.random()<.5 else 0; out=[]
    M=(A.astype(np.float32)/255).mean(); g=1+(g-1)*min(1,M/.3); k=max(k,min(1,.1/M)) # what is dark already stays visible
    D=[(1,0),(np.exp(r.normal(0,.05)),r.normal(0,.012)) if r.random()<.4 else (1,0)] # the camera's exposure is not quite the same in both
    for z,(dk,do) in zip((A,B),D):
        y=z.astype(np.float32)/255; y=np.maximum(0,k*y**g*np.float32(dk)+np.float32(do)*min(1,M/.2)); m=y.mean(2,keepdims=True); y=(m+(y-m)*c)*t.astype(np.float32)
        if s: y=cv2.GaussianBlur(y,(0,0),s)
        if e: # each picture has its own grain, coarser than a pixel after the video has been packed
            n=r.standard_normal(y.shape,dtype=np.float32); n=cv2.GaussianBlur(n,(0,0),.7)*2 if r.random()<.6 else n; y=y+n*np.float32(e)
        y=np.clip(y*255,0,255).astype(np.uint8); out.append(cv2.imdecode(cv2.imencode('.jpg',y,[cv2.IMWRITE_JPEG_QUALITY,J])[1],1) if J else y)
    return out
SMEAR=float(os.environ.get('SMEAR','0')) # share where the picture of now is smeared, and a third as often the one before
def one(s,r,aug=True):
    A,B=[cv2.imdecode(np.frombuffer(z,np.uint8),1) for z in s[:2]]; T=s[2]; Z=A.shape[0]
    if LOOK and r.random()<LOOK: A,B=look(A,B,r)
    if SMEAR and r.random()<SMEAR: B=smear(B,r)
    if SMEAR and aug and r.random()<SMEAR/3: A=smear(A,r)
    a=r.uniform(0,2*np.pi) if aug else 0; k=np.exp(r.normal(0,.12)) if aug else 1; f=-1 if aug and r.random()<.5 else 1; sh=r.uniform(-7,7,2) if aug else np.zeros(2); c,d=k*np.cos(a),k*np.sin(a)
    M=np.array([[c*f,-d,0],[d*f,c,0]]); M[:,2]=[(N-1)/2,(N-1)/2]-M[:,:2]@(np.array([Z/2,Z/2])+sh); X=[cv2.warpAffine(z,M,(N,N),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE) for z in(A,B)]
    if aug and r.random()<.04: X[0][:]=0
    x=np.sqrt(np.concatenate(X,2).astype(np.float32)/255)
    if aug: x*=np.float32(np.exp(r.normal(0,.1))); x[...,3:]+=np.float32(r.normal(0,.012)); x+=np.float32(r.normal(0,.004*r.integers(0,3)))*r.standard_normal(x.shape,dtype=np.float32)
    t=M@np.array([*T,1.]) if T is not None else np.array([-99.,-99.]); ok=T is not None and (t>1).all() and (t<N-2).all()
    if T is not None and not ok: t=np.array([-99.,-99.])
    w=1. if s[3]!='real-scribe-cam' else .6
    return torch.from_numpy(x.transpose(2,0,1).copy()),torch.tensor(t,dtype=torch.float32),torch.tensor(w,dtype=torch.float32),torch.tensor({'real-scribe-cam':1.6}.get(s[3],.9),dtype=torch.float32)
yy,xx=torch.meshgrid(torch.arange(G),torch.arange(G),indexing='ij'); gx=(xx.flatten()*2+.5).float(); gy=(yy.flatten()*2+.5).float()
def loss_fn(o,t,w,sg): # soft target: a small spot around the tip, or none
    has=t[:,0]>=0; d=(gx[None]-t[:,:1])**2+(gy[None]-t[:,1:])**2; s=(sg*2)[:,None]; q=torch.exp(-d/(2*s*s))*has[:,None]; q=q/q.sum(1,keepdim=True).clamp(min=1e-6); y=torch.cat([q*has[:,None],(~has)[:,None].float()],1); lp=F.log_softmax(o,1); return -((y*lp).sum(1)*w).sum()/w.sum()
def peak(o): # best place: mean around the strongest spot, in px; and how sure it is that there is one
    p=o.softmax(1); h=p[:,:-1].reshape(-1,1,G,G); g=F.avg_pool2d(h,3,1,1).flatten(1); i=g.argmax(1); m=((gx[None]-gx[i][:,None]).abs()<=4)&((gy[None]-gy[i][:,None]).abs()<=4); q=p[:,:-1]*m; q=q/q.sum(1,keepdim=True).clamp(min=1e-9); return torch.stack([(q*gx).sum(1),(q*gy).sum(1)],1),1-p[:,-1]
def evaluate(net,files,n=100000):
    net.eval(); out={}; r=np.random.default_rng(1)
    with torch.no_grad():
        for f in files:
            S=pickle.load(open(f,'rb'))[:n]
            for i in range(0,len(S),64):
                b=S[i:i+64]; z=[one(s,r,False) for s in b]; o=net(torch.stack([q[0] for q in z])).float(); p,s=peak(o)
                for q,pp,ss,a in zip(z,p,s,b): out.setdefault(a[3],[]).append((float(q[1][0])>=0,float(torch.dist(pp,q[1])) if q[1][0]>=0 else 0,float(ss)))
    net.train(); res={}
    for k,v in out.items(): d=np.array([x[1] for x in v if x[0]])/1.786; s=np.array([x[2] for x in v if x[0]]); z=np.array([x[2] for x in v if not x[0]]); res[k]=dict(n=len(d),med=round(float(np.median(d)),2),in2=round(float((d<2).mean()),3),in4=round(float((d<4).mean()),3),seen=round(float((s>.5).mean()),3),false=round(float((z>.5).mean()),3) if len(z) else None)
    return res
if __name__=='__main__':
    KW=json.loads(os.environ.get('KW','{}')); net=Close(kind,**KW)
    if init: net.load_state_dict(torch.load(init,weights_only=True)['ema'],strict=False)
    print(name,kind,sum(p.numel() for p in net.parameters())//1000,'k',flush=True); net=net.to(memory_format=torch.channels_last); ema={k:v.clone() for k,v in net.state_dict().items()}
    opt=torch.optim.AdamW(net.parameters(),lr=lr,weight_decay=2e-2); dl=iter(torch.utils.data.DataLoader(Shards(),batch_size=BS,num_workers=int(os.environ.get('WK','1')),prefetch_factor=4)); t0=time.time(); it=0; L=[]; last=t0; ST=W+f'nets/{name}.state'
    if os.path.exists(ST): # stopped in the middle: on from there
        z=torch.load(ST,weights_only=True); net.load_state_dict(z['net']); opt.load_state_dict(z['opt']); ema=z['ema']; it=z['it']; t0-=z['gone']; print('on from',it,flush=True)
    while time.time()-t0<mins*60:
        f=(time.time()-t0)/(mins*60); 
        for g in opt.param_groups: g['lr']=lr*min(1,(it+1)/150)*(.5+.5*math.cos(math.pi*f)+.01)
        x,t,w,sg=next(dl); x=x.to(memory_format=torch.channels_last)
        with torch.autocast('cpu',dtype=torch.bfloat16): o=net(x)
        l=loss_fn(o.float(),t,w,sg); opt.zero_grad(set_to_none=True); l.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(),5.); opt.step(); it+=1; L.append(l.item()); m=min(.999,(it+1)/(it+20))
        with torch.no_grad():
            for k,v in net.state_dict().items(): ema[k].lerp_(v,1-m) if v.dtype.is_floating_point else ema[k].copy_(v)
        if time.time()-last>120 or it==40: last=time.time(); print(it,f'{time.time()-t0:.0f}s loss {np.mean(L[-100:]):.3f}',flush=True); torch.save(dict(kind=kind,kw=KW,ema=ema),W+f'nets/{name}.pt'); torch.save(dict(net=net.state_dict(),opt=opt.state_dict(),ema=ema,it=it,gone=time.time()-t0),ST+'.t'); os.rename(ST+'.t',ST)
    net.load_state_dict(ema); torch.save(dict(kind=kind,kw=KW,ema=ema),W+f'nets/{name}.pt'); print(it,f'loss {np.mean(L[-200:]):.3f}'); print(json.dumps(evaluate(net,sorted(glob.glob(W+'shards/te-*.pkl')))))
