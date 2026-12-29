# Training pairs for the close-up net where "before" is the same picture of the board turned by an even number of fields: a board looks the same then.
# So every photo with darts gives pairs, also those without a photo from before the throw.
# genturn.py <out> <count> <seed> [real share] [none share] [split]
from gen import *
def turn(k,p): # where the turned picture takes what it shows at p (picture px)
    a=np.radians(36*k); c,s=np.cos(a),np.sin(a); d=np.asarray(p,float)-384; return np.array([c*d[0]-s*d[1],s*d[0]+c*d[1]])+384
def source(im,p,n): A=np.float32([[1,0,n/2-p[0]],[0,1,n/2-p[1]]]); return cv2.warpAffine(im,A,(n,n),flags=cv2.INTER_LINEAR)
def back_turned(x,k,mis): # a wider piece around the source, turned into place
    n=x.shape[0]; a=np.radians(36*k); c,s=np.cos(a),np.sin(a); M=np.array([[c,s,0],[-s,c,0]]); M[:,2]=np.array([Z/2,Z/2])+mis*K-M[:,:2]@np.array([n/2,n/2]); return cv2.warpAffine(x,M.astype(np.float32),(Z,Z),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def choose(r,p,darts): # a turn that brings no dart near the place, as the app does; now and then another one
    q=[]
    for k in (1,-1,2,-2,3,-3,4,-4,5): s=turn(k,p); q.append((min([60*K]+[float(np.hypot(*(s-d))) for d in darts]),r.random(),k))
    q.sort(reverse=True); return q[int(r.integers(4)) if r.random()<.85 else int(r.integers(9))]
def make_turned(r,D,share,none):
    ZB=300; nothing=r.random()<none
    if r.random()<share:
        for _ in range(60):
            q=r.random(); L=D['tips']['scribe-phone' if q<.2 else 'scribe-cam' if q<.62 else 'deep2' if q<.72 else 'deep1']; e=L[r.integers(len(L))]; T=[px(t) for t in e['tips']]; i=int(r.integers(len(T))); t=T[i]; c=t+guess(r)*K
            if nothing: c=px(spot(r)) if r.random()<.4 else t+r.uniform(-1,1,2)/1.*Z*r.uniform(.5,1.1)
            near=[j for j,o in enumerate(T) if np.abs(o-c).max()<Z/2+8]
            if nothing and not near: break
            if not nothing and near==[i]: break
        else: raise ValueError
        b=img(e['f']); d,_,k=choose(r,c,T)
        if d<20*K and r.random()<.8: raise ValueError
        A,B=source(b,turn(k,c),ZB),crop(b,c); T=None if nothing else t-c+Z/2; kind='real-turn-'+e['set']; hard=.35
    else:
        for _ in range(20):
            e=back(r,D); T=[px(t) for t in e['tips']]; tip=spot(r); C=camera(r); st=style(r); new=Dart(r,tip,st if r.random()<.85 else None); ground=flat(new.at(60)[None],C)[0]-tip; n=np.linalg.norm(ground)+1e-6; c=px(tip+guess(r,ground/n if r.random()<.8 else -ground/n))
            if not any(np.abs(o-c).max()<Z/2+8 for o in T): break
        else: raise ValueError
        b=img(e['f']); d,_,k=choose(r,c,T+[px(tip)]); s=turn(k,c); A,B=source(b,s,ZB),crop(b,c); L=lamps(r); sh=r.uniform(.12,.7)*(r.random()<.85); res=(r.uniform(.3,.9),)*2+(0,); org=(c-Z/2-384)/K; seed=int(r.integers(1<<30)); mine=[new]
        if nothing:
            if r.random()<.5: mine=[] # only the board, one field against the other
            else: # a dart whose tip is not in view: its shaft or its flight only
                far=c+ground/n*r.uniform(Z*.62,Z*1.15); c=far; org=(c-Z/2-384)/K; t=px(tip)-c+Z/2
                if (t>-4).all() and (t<Z+4).all(): raise ValueError
                A,B=source(b,turn(k,c),ZB),crop(b,c)
        if mine: B=add(B,mine,C,org,K,np.random.default_rng(seed),L,sh,res,2)
        if r.random()<.2: # another dart, where the turned picture is taken from
            s=turn(k,c); A=add(A,[Dart(r,(s-384)/K+r.uniform(-75,75,2),st)],C,(s-ZB/2-384)/K,K,np.random.default_rng(seed),L,sh,res,2)
        T=None if nothing else px(tip)-c+Z/2; kind='turn'; hard=1.
    if r.random()<.2: B=light(r,B)
    # the same camera saw both: what it does to the picture is done before the turn
    l=Lens(r,hard=hard); l.gain*=min(1.,r.uniform(85,190)/max(B.mean(),1)); A=l(A,(0,0),np.exp(r.normal(0,.04))); B=l(B,r.uniform(-.5,.5,2)*0)
    A=back_turned(A,k,r.normal(0,.7,2)*(r.random()<.85))
    if T is not None and ((T<0).any() or (T>Z).any()): T=None
    return A,B,T,kind,((c-384)/K).tolist()
if __name__=='__main__':
    out,n,seed=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); share=float(sys.argv[4]) if len(sys.argv)>4 else .6; none=float(sys.argv[5]) if len(sys.argv)>5 else .22; split=sys.argv[6] if len(sys.argv)>6 else 'train'
    r=np.random.default_rng(seed); D=index(split); D['tips']=collections.defaultdict(list); S=[]; bad=0
    for e in load(split):
        if e['tips']: D['tips'][e['set']].append(e)
    while len(S)<n:
        try: A,B,T,k,c=make_turned(r,D,share,none)
        except (cv2.error,ValueError,FloatingPointError): bad+=1; continue
        S.append((enc(A),enc(B),None if T is None else [float(T[0]),float(T[1])],k,c,1))
    pickle.dump(S,open(out+'.tmp','wb')); os.rename(out+'.tmp',out); print(out,len(S),'bad',bad,'with a tip',sum(s[2] is not None for s in S),collections.Counter(s[3] for s in S))
