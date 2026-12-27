# Whole-board training pictures for the first net: before, now (384 px), the four board points, new tips, all tips.
# genfull.py <out> <count> <seed> [train|test]
import sys; _a=sys.argv; exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'gen.py')).read().split("if __name__=='__main__'")[0])
import yaml,re
S=384; K1=.4*S/172; CALP=np.float64([[np.sin(np.radians(a))*172,-np.cos(np.radians(a))*172] for a in (-9,81,171,261)]); SC=W+'../data/dartscribe/throws/'
def half(f): return cv2.resize(img(f),(S,S),interpolation=cv2.INTER_AREA)
def jitter(r,raw=False): # the board is never laid quite straight; sometimes far off, as when it is first looked for
    q=CALP*K1+S/2; s=r.choice([1.2,4,12],p=[.6,.3,.1]); d=q+r.normal(0,s,(4,2))
    if r.random()<.12: a=r.uniform(-.5,.5); k=np.exp(r.normal(0,.2)); R=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])*k; d=(q-S/2)@R.T+S/2+r.normal(0,14,2)+r.normal(0,8,(4,2))
    return cv2.getPerspectiveTransform(np.float32(q),np.float32(d))
def one(r,D):
    q=r.random(); older=[]; mm=lambda p:np.asarray(p,float)*K1+S/2-.25
    if q<.36:
        k=r.choice(['deep1','deep2','scribe-cam','scribe-phone'],p=[.25,.22,.33,.2]); e=D['pair',k][r.integers(len(D['pair',k]))]; A,B=half(e['prev']).copy(),half(e['f']).copy(); new=[e['tips'][-1]]; older=e['tips'][:-1]; kind='real-'+k; hard=.35
        if r.random()<.12: A,B=B,A; older=older; new=[]
    else:
        e=D['back'][r.integers(len(D['back']))]; b=half(e['f']); a=b; o=D['same'].get((e['ses'],e.get('cam'),0)) if not e['tips'] and 'cam' in e and 'phone' not in e['set'] else None
        if o and r.random()<.7: a=half(o[r.integers(len(o))])
        C=camera(r); st=style(r); L=lamps(r); sh=r.uniform(.12,.7)*(r.random()<.85); seed=int(r.integers(1<<30)); res=(r.uniform(.2,.6),)*2+(0,); org=np.array([-S/2,-S/2])/K1; room=max(0,3-len(e['tips']))
        n=int(r.choice([0,1,2],p=[.12,.76,.12])); t0=spot(r); old=[Dart(r,spot(r) if r.random()<.6 else t0+r.normal(0,20,2),st) for _ in range(r.integers(0,min(2,room)+1))]; add_=[Dart(r,t0 if i==0 else spot(r),st) for i in range(n)]
        A=add(a,old,C,org,K1,np.random.default_rng(seed),L,sh,res,3) if old else a.copy(); B=add(b,old+add_,C,org,K1,np.random.default_rng(seed),L,sh,res,3) if old or add_ else b.copy(); new=[d.tip[:2].tolist() for d in add_]; older=[d.tip[:2].tolist() for d in old]+list(e['tips']); kind='synth'; hard=1.
    if r.random()<.3: # an arm, a head or a big shadow in front of one of them
        T=B if r.random()<.6 else A; 
        if r.random()<.35 and kind=='synth' or r.random()<.1:
            p=r.uniform(0,S,2); w=r.uniform(15,70); a=r.uniform(0,6.28); z=p+np.array([np.cos(a),np.sin(a)])*S*1.5; m=np.zeros((S,S),np.uint8); cv2.line(m,tuple(np.int32(p)),tuple(np.int32(z)),255,int(w),cv2.LINE_AA); m=cv2.GaussianBlur(m,(0,0),r.uniform(.6,4))[...,None]/255.; col=np.float32(r.choice([[60,60,60],[40,30,30],[120,150,200],[200,200,200],[110,60,40]]))*r.uniform(.4,1.2); T[:]=np.clip(T*(1-m)+m*(col+r.normal(0,6,(S,S,1))),0,255)
            if T is B: new=[t for t in new if m[tuple(np.int32(np.clip(mm(t),0,S-1))[::-1])][0]<.3]; older=[t for t in older if m[tuple(np.int32(np.clip(mm(t),0,S-1))[::-1])][0]<.3]
    global Z; z0=Z; Z=S
    if r.random()<.25: A=light(r,A)
    if r.random()<.25: B=light(r,B)
    Z=z0
    l=Lens(r,hard=hard); l.f=tuple(max(1.,f*.55) for f in l.f); l.bl*=.7; l.gain*=min(1.,r.uniform(85,190)/max(B.mean(),1)); s1=r.uniform(-.5,.5,2); A=l(A,s1,np.exp(r.normal(0,.05))); B=l(B,s1,np.exp(r.normal(0,.05)))
    J=jitter(r); m=r.normal(0,.4,2)*(r.random()<.8); JA=np.array([[1,0,m[0]],[0,1,m[1]],[0,0,1.]])@J; A=cv2.warpPerspective(A,JA,(S,S)); B=cv2.warpPerspective(B,J,(S,S)); tr=lambda P:cv2.perspectiveTransform(np.float64(P).reshape(-1,1,2),J).reshape(-1,2).tolist() if len(P) else []
    if np.random.default_rng(int(r.integers(1<<30))).random()<.16: A=None; new=new+older if kind=='synth' or new else older
    return A,B,tr(CALP*K1+S/2-.25),tr([mm(t) for t in new]),kind
_y={}
def raws(r,LS): # a window of a whole dartscribe photo, for finding the board: points by the straightening
    e=LS[r.integers(len(LS))]; ses,grp,nm,n=e['raw']; f=f'{SC}{ses}/{grp}/throw-{n}-{nm}.jpg'; im=cv2.imread(f); h,w=im.shape[:2]; y=ses+grp
    if y not in _y: _y.clear(); _y[y]=yaml.load(open(f'{SC}{ses}/{grp}/data.yaml'),Loader=getattr(yaml,'CSafeLoader',yaml.SafeLoader))
    a,b=[],[]
    for c in _y[y]['cameras']:
        if c['name']!=nm: continue
        for q in c['board_points']['crossings']:
            m=re.match(r'Between(\d+)And(\d+)',q['radial_wire']); R=dict(DoubleOuter=170,DoubleInner=160,TrebleOuter=107,TrebleInner=97).get(q['ring_wire'])
            if R: an=np.radians(9+18*NUM.index(int(m[1]))); a.append([np.sin(an)*R*172/170,-np.cos(an)*R*172/170]); b.append([q['position']['x'],q['position']['y']])
    H,_=cv2.findHomography(np.float64(a),np.float64(b),cv2.RANSAC,4.); tr=lambda P:cv2.perspectiveTransform(np.float64(P).reshape(-1,1,2),H).reshape(-1,2); q=tr(CALP); cx,cy=q.mean(0); size=np.ptp(q,0).max()*r.uniform(1.05,3.2); cx+=r.normal(0,.12)*size; cy+=r.normal(0,.12)*size; t=np.radians(r.normal(0,14)); k=S/size; c,s=k*np.cos(t),k*np.sin(t); M=np.array([[c,-s,0],[s,c,0]]); M[:,2]=S/2-M[:,:2]@[cx,cy]
    if k<1: im=cv2.GaussianBlur(im,(0,0),.42/k)
    B=cv2.warpAffine(im,M,(S,S)); l=Lens(r,hard=.2); l.f=(max(1.,l.f[0]*.5),)*2; B=l(B); go=lambda P:(np.asarray(P)@M[:,:2].T+M[:,2]).tolist() if len(P) else []; tips=[p for p in go(tr(e['tips'])) ] if e['tips'] else []
    return None,B,go(q),tips,'raw'
if __name__=='__main__':
    out,n,seed=_a[1],int(_a[2]),int(_a[3]); split=_a[4] if len(_a)>4 else 'train'; r=np.random.default_rng(seed); D=index(split); LS=[]
    for e in load(split):
        if e['set'].startswith('scribe'): m=re.match(r's/(.{8})_(.+?)_((?:device|iphone).*)_(\d)\.jpg',e['f']); LS.append(dict(raw=(e['ses'],m[2],m[3],m[4]),tips=e['tips']))
    O=[]; bad=0
    while len(O)<n:
        try: A,B,c,t,k=raws(r,LS) if r.random()<.14 else one(r,D)
        except (cv2.error,ValueError,FileNotFoundError,AttributeError) as e: bad+=1; print(repr(e)) if bad<4 else 0; continue
        O.append((None if A is None else enc(A),enc(B),c,t,k))
    pickle.dump(O,open(out+'.tmp','wb')); os.rename(out+'.tmp',out); print(out,len(O),'bad',bad)
