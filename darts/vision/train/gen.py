# Makes training crops for the close-up net: before and now, 200 px at 1.786 px/mm around a guess, and where the new tip is (or none).
# gen.py <out> <count> <seed> [real share] [none share] [split]
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from dart3d import *; import json,pickle,os,collections
from board import field,wire,NUM
W=__import__('os').environ['DARTS_WORK']+'/rect/'; K=.4*768/172; Z=200; cv2.setNumThreads(1)
TEST={'deep1':{'d1_02_06_2020','d1_02_16_2020','d1_02_22_2020','d1_03_03_2020','d1_03_19_2020','d1_03_23_2020','d1_03_27_2020','d1_03_28_2020','d1_03_30_2020','d1_03_31_2020'},'deep2':{'d2_02_03_2021','d2_02_05_2021','d2_03_03_2020','d2_02_10_2021','d2_02_03_2021_2'}}
def load(split='train'):
    L=[json.loads(l) for k in os.environ.get('SETS','sd') for l in open(W+k+'.jsonl')]; ses=sorted({e['ses'] for e in L if e['set'].startswith('scribe')}); test=set(ses[::5]); out=[]
    for e in L:
        t=e['ses'] in test or e['ses'] in TEST.get(e['set'],()); e['test']=t
        if t==(split=='test'): out.append(e)
    return out
def px(p): return np.asarray(p,float)*K+384
PX_=px
def crop(im,c): # Z px around c (picture px), black outside
    A=np.float32([[1,0,Z/2-c[0]],[0,1,Z/2-c[1]]]); return cv2.warpAffine(im,A,(Z,Z),flags=cv2.INTER_LINEAR)
_c=collections.OrderedDict()
def img(f):
    if f in _c: _c.move_to_end(f); return _c[f]
    im=cv2.imread(W+f); _c[f]=im
    if len(_c)>60: _c.popitem(last=False)
    return im
class Lens: # the same loss of sharpness for both pictures: fewer pixels one way (low camera), blur, noise, compression
    def __init__(s,r,mm=(1.7,1.7),hard=1.):
        s.r=r; a=min(3.2,np.exp(r.normal(.42*hard,.38))); b=min(4.5,a*np.exp(abs(r.normal(0,.42)))); s.f=(max(1.,a),max(1.,b)); s.t=r.uniform(0,np.pi); s.n=r.uniform(0,7)*(r.random()<.8); s.q=int(r.uniform(35,96)); s.bl=r.uniform(.35,1.1); s.sharp=r.uniform(0,1.2) if r.random()<.35 else 0
        s.g=np.exp(r.normal(.12,.32)); s.gain=np.exp(r.normal(0,.22)); s.wb=np.exp(r.normal(0,.07,3)); s.low=r.uniform(0,18) if r.random()<.3 else 0; s.sat=np.clip(r.normal(1,.25),.3,1.6)
    def __call__(s,im,shift=(0,0),gain=1.):
        r=s.r; Z=im.shape[0]; w,h=int(np.ceil(1.45*Z/s.f[0])),int(np.ceil(1.45*Z/s.f[1])); c,d=np.cos(s.t),np.sin(s.t); M=np.array([[c/s.f[0],d/s.f[0],0],[-d/s.f[1],c/s.f[1],0]]); M[:,2]=[w/2,h/2]-M[:,:2]@(np.array([Z/2,Z/2])+shift)
        x=im.astype(np.float32); 
        sm=cv2.warpAffine(x,M,(w,h),flags=cv2.INTER_LINEAR if max(s.f)<1.4 else cv2.INTER_AREA,borderMode=cv2.BORDER_REPLICATE)
        if max(s.f)>1.4: # warpAffine does not shrink softly: blur first
            sg=[.45*(q-1) for q in s.f]; X=cv2.warpAffine(x,np.float64([[c,d,(Z*.725)-(c*(Z/2+shift[0])+d*(Z/2+shift[1]))],[-d,c,(Z*.725)-(-d*(Z/2+shift[0])+c*(Z/2+shift[1]))]]),(int(1.45*Z),int(1.45*Z)),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); X=cv2.GaussianBlur(X,(0,0),sigmaX=max(.3,sg[0]),sigmaY=max(.3,sg[1])); sm=cv2.resize(X,(w,h),interpolation=cv2.INTER_LINEAR); N=np.array([[1/s.f[0],0],[0,1/s.f[1]]])@np.array([[c,d],[-d,c]]); M=np.hstack([N,(np.array([w/2,h/2])-N@(np.array([Z/2,Z/2])+shift))[:,None]])
        sm=cv2.GaussianBlur(sm,(0,0),s.bl*.6)
        if s.sharp: sm=sm+s.sharp*(sm-cv2.GaussianBlur(sm,(0,0),1.3))
        g=sm.mean(2,keepdims=True); sm=g+(sm-g)*s.sat; sm=255*(np.clip(sm*s.gain*gain*s.wb.astype(np.float32),0,255)/255)**s.g+s.low
        if s.n: sm+=r.normal(0,s.n,sm.shape[:2])[...,None]+r.normal(0,s.n*.6,sm.shape)
        sm=np.clip(sm,0,255).astype(np.uint8); sm=cv2.imdecode(cv2.imencode('.jpg',sm,[cv2.IMWRITE_JPEG_QUALITY,s.q])[1],1)
        return cv2.warpAffine(sm,cv2.invertAffineTransform(M)-np.array([[0,0,shift[0]],[0,0,shift[1]]])*0,(Z,Z),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def spot(r): # where a dart lands: often a dark field beside a wire, a ring, or outside
    q=r.random()
    if q<.05: R=abs(r.normal(0,11)); a=r.uniform(0,360) # the bull
    elif q<.27: R=172*np.sqrt(r.random()); a=r.uniform(0,360)
    elif q<.62: # beside a wire, as often in the black field as in the white one: else the net leans over it
        s=2*r.integers(0,10); a=s*18+(9+min(8.6,abs(r.normal(0,1.))*r.choice([1.2,3]))*r.choice([-1,1]))*r.choice([-1,1]); R=r.choice([r.uniform(18,98),r.uniform(110,161)])
    elif q<.8: R=r.choice([6.4,16,99,109,162,172])+r.normal(0,3.2); a=r.uniform(0,360)
    elif q<.9: s=r.integers(0,20); a=s*18+r.uniform(-9,9); R=r.choice([r.uniform(18,98),r.uniform(110,161)])
    else: R=r.uniform(173,232); a=r.uniform(0,360)
    a=np.radians(a); return np.array([R*np.sin(a),-R*np.cos(a)])
_w={}
def wide(e): # a board with its wall, at the close-ups' scale; the middle of the board is the middle of the picture
    if e['f'] not in _w:
        if len(_w)>24: _w.pop(next(iter(_w)))
        im=cv2.imread(W+'../'+e['f']); m=cv2.imread(W+'../'+e['m'],0); n=int(round(1140*K/1.5/2))*2; k=K/1.5; M=np.float64([[k,0,n/2-570*k],[0,k,n/2-570*k]]); _w[e['f']]=(cv2.warpAffine(im,M,(n,n),flags=cv2.INTER_CUBIC),cv2.erode(cv2.resize(m,(n,n)),np.ones((9,9),np.uint8))>250)
    return _w[e['f']]
def beside(r): R=r.uniform(172,470) if r.random()<.7 else r.uniform(172,240); a=r.uniform(0,2*np.pi); return np.array([R*np.sin(a),-R*np.cos(a)])
def light(r,im): # a soft shadow or patch of light over a part
    a=r.uniform(0,2*np.pi); y,x=np.mgrid[0:Z,0:Z]/Z-.5; m=1/(1+np.exp(-((x*np.cos(a)+y*np.sin(a))-r.uniform(-.5,.5))/r.uniform(.02,.25))); return np.clip(im*(1-m*r.uniform(-.25,.45))[...,None],0,255).astype(np.uint8)
def guess(r,d=None): # how far the first net's guess is from the tip, mostly along the dart
    if r.random()<.33: return r.normal(0,3.5,2)
    if r.random()<.45: return r.uniform(-26,26,2)
    g=r.uniform(-16,36)*(d if d is not None else np.array([np.cos(t:=r.uniform(0,6.28)),np.sin(t)])); return g+r.normal(0,2.5,2)
SHADOW=float(os.environ.get('SHADOW','0')) # share of the drawn ones where the guess is on the shadow or the flight of the new dart, not on its tip
HIDE=float(os.environ.get('HIDE','0')) # share of the drawn ones where an earlier dart is in front of the new one's tip
def make(r,D,share,none):
    px=PX_
    """D: dict of lists. gives (before, now, tip px or None, kind)"""
    q=r.random(); mis=r.normal(0,.55,2)*(r.random()<.8)
    if q<share: # real pair
        k=r.choice(['deep1','deep2','scribe-cam','scribe-phone'],p=[.2,.27,.27,.26]); e=D['pair',k][r.integers(len(D['pair',k]))]; a,b=img(e['prev']),img(e['f']); t=px(e['tips'][-1])
        if r.random()<none: # nothing new here, or a dart that has been taken away
            if r.random()<.4: a,b=b,a; c=t+guess(r)*K
            else: 
                c=px(spot(r)) if r.random()<.5 or len(e['tips'])<2 else px(e['tips'][r.integers(len(e['tips'])-1)])+guess(r)*K
            T=None if a is not img(e['prev']) or np.abs(t-c).max()>Z/2+6 else t-c+Z/2
        else: c=t+guess(r)*K; T=t-c+Z/2
        A,B=crop(a,c),crop(b,c); kind='real-'+k; hard=.35
    else:
        out=bool(D.get('wide')) and r.random()<.24; cc=384; tip=spot(r)
        if out:
            for _ in range(20): # somewhere that the photo shows
                e=D['wide'][r.integers(len(D['wide']))]; b,ok=wide(e); cc=b.shape[0]/2; tip=beside(r); q=np.int32(tip*K+cc)
                if (q>=0).all() and (q<b.shape[0]).all() and ok[q[1],q[0]]: break
            L_=[x for x in D['wide'] if x['set']==e['set']]; a=wide(L_[r.integers(len(L_))])[0] if e['set'] in 'ab' and r.random()<.5 else b; o=None; mis=r.normal(0,1.1,2)*(r.random()<.8)
        else: e=back(r,D); b=img(e['f']); a=b; o=D['same'].get((e['ses'],e.get('cam'),0)) if not e['tips'] and 'cam' in e and 'phone' not in e['set'] else None
        if o and r.random()<.7: a=img(o[r.integers(len(o))])
        C=camera(r); st=style(r); px=lambda p:np.asarray(p,float)*K+cc; new=Dart(r,tip,st if r.random()<.85 else None); ground=flat(new.at(60)[None],C)[0]-tip; n=np.linalg.norm(ground)+1e-6; c=px(tip+guess(r,ground/n if r.random()<.8 else -ground/n)); old=[]
        for _ in range(r.choice([0,1,2],p=[.55,.3,.15])): old.append(Dart(r,tip+(r.normal(0,16,2) if r.random()<.6 else r.uniform(-60,60,2)),st))
        L=lamps(r); sh=r.uniform(.12,.7)*(r.random()<.85); back_=False
        if r.random()<SHADOW:
            g=flat(new.at(new.len*(r.uniform(.8,1.02) if r.random()<.75 else r.uniform(.3,.9)))[None],C if r.random()<.25 else L[r.integers(len(L))][0])[0]+r.normal(0,5,2)
            if np.hypot(*g)<185 or out: c=px(g); sh=r.uniform(.2,.75); back_=True
        if r.random()<HIDE: # its barrel, or a part of its tip or shaft, right over the new tip or a little up the new dart, as the phone sees it
            h=Dart(r,tip,st); over=flat(new.at(new.len*max(0,r.normal(0,.12)))[None],C)[0]; h.tip[:2]+=over-flat(h.at(h.len*r.uniform(.08,.6))[None],C)[0]+r.normal(0,1.2,2); old=[h]+old[:1]; back_=True
        A,B=crop(a,c),crop(b,c); org=(c-Z/2-cc)/K; seed=int(r.integers(1<<30)); res=(r.uniform(.3,.9),)*2+(0,)
        if old: A=add(A,old,C,org,K,np.random.default_rng(seed),L,sh,res,2)
        x=1. if back_ else r.random()
        if x<none*.75: # nothing new, or taken away, or only the back of a new dart in view
            if x<none*.3 and old: B=add(B,old[1:],C,org,K,np.random.default_rng(seed),L,sh,res,2) if len(old)>1 else B
            elif x<none*.55 and old: B=add(B,old,C,org,K,np.random.default_rng(seed),L,sh,res,2)
            elif x>=none*.55:
                far=c+ground/n*r.uniform(Z*.62,Z*1.15); A,B=crop(a,far),crop(b,far); org=(far-Z/2-cc)/K; t=(px(tip)-far)+Z/2
                if old: A=add(A,old,C,org,K,np.random.default_rng(seed),L,sh,res,2)
                B=add(B,old+[new],C,org,K,np.random.default_rng(seed),L,sh,res,2)
                if (t>2).all() and (t<Z-2).all(): A=B
            T=None
        else: B=add(B,old+[new],C,org,K,np.random.default_rng(seed),L,sh,res,2); T=px(tip)-c+Z/2
        kind='wall' if out else 'synth'; hard=1.
    if r.random()<.25: A=light(r,A)
    if r.random()<.25: B=light(r,B)
    l=Lens(r,hard=hard); l.gain*=min(1.,r.uniform(85,190)/max(B.mean(),1)); s1=r.uniform(-.5,.5,2); A=l(A,s1,np.exp(r.normal(0,.05))); B=l(np.roll(B,0,0),s1+0,np.exp(r.normal(0,.05)))
    if np.abs(mis).sum()>.05: A=cv2.warpAffine(A,np.float32([[1,0,mis[0]],[0,1,mis[1]]]),(Z,Z),borderMode=cv2.BORDER_REPLICATE)
    if T is not None and ((T<0).any() or (T>Z).any()): T=None
    return A,B,T,kind,((c-384)/K).tolist()
def index(split):
    L=load(split); D={'back':[],'same':collections.defaultdict(list)}
    for e in L:
        if e.get('prev') and len(e['tips']): D.setdefault(('pair',e['set']),[]).append(e)
        if e['set'] in('scribe-cam','scribe-phone') or r_keep(e): D['back'].append(e)
        if not e['tips'] and 'cam' in e: D['same'][e['ses'],e['cam'],0].append(e['f'])
    D['wide']=[e for e in map(json.loads,open(W+'../wide.jsonl')) if e['split']==split and (e['set']!='bull' or not e['tips'] or True)]
    if split=='train' and os.path.exists(W+'w.jsonl'): # the player's own board without darts, and photos of a third set
        H=[json.loads(l) for l in open(W+'w.jsonl')]; D['home']=[e for e in H if e['set'] in 'ab']*2+[e for e in H if e['set']=='bull'][::2]
        for e in H:
            if not e['tips']: D['same'][e['ses'],0,0].append(e['f'])
    return D
def back(r,D): return D['home'][r.integers(len(D['home']))] if D.get('home') and r.random()<.2 else D['back'][r.integers(len(D['back']))]
def r_keep(e): return hash(e['f'])%3==0
def enc(a): return cv2.imencode('.jpg',a,[cv2.IMWRITE_JPEG_QUALITY,95,cv2.IMWRITE_JPEG_SAMPLING_FACTOR,cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])[1].tobytes()
if __name__=='__main__':
    out,n,seed=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); share=float(sys.argv[4]) if len(sys.argv)>4 else .4; none=float(sys.argv[5]) if len(sys.argv)>5 else .22; split=sys.argv[6] if len(sys.argv)>6 else 'train'
    r=np.random.default_rng(seed); D=index(split); S=[]; bad=0
    while len(S)<n:
        # a few from the same photos in a row are cheap: the photos are kept in memory
        try: A,B,T,k,c=make(r,D,share,none)
        except (cv2.error,ValueError,FloatingPointError) as e: bad+=1; continue
        S.append((enc(A),enc(B),None if T is None else [float(T[0]),float(T[1])],k,c,1))
    pickle.dump(S,open(out+'.tmp','wb')); os.rename(out+'.tmp',out); print(out,len(S),'bad',bad)
