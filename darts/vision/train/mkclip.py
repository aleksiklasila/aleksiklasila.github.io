# mkclip.py <seed> [turns] : a drawn game as a video, on a real board kept out of training. clips/<seed>.mp4 and the truth beside it.
import sys; _s=int(sys.argv[1]); _t=int(sys.argv[2]) if len(sys.argv)>2 else 8; exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'gen.py')).read().split("if __name__=='__main__'")[0])
import subprocess
r=np.random.default_rng(_s); P=[e for e in load('test') if (e['set'].startswith('scribe') and not e['tips']) or e['set'].startswith('deep')]; deep=r.random()<.6; P=[e for e in P if e['set'].startswith('deep')==deep]; F=15; WW,HH=(960,1280) if r.random()<.6 else (1280,960)
def clean(e): # a board without darts: the middle of several photos of the same day, or an empty one
    if not e['set'].startswith('deep'): return cv2.imread(W+e['f'])
    S=[q for q in P if q['ses']==e['ses']]; i=S.index(e); S=S[max(0,i-14):i+15]; return np.median([cv2.imread(W+q['f']) for q in S[::2]],0).astype(np.uint8)
base=clean(P[r.integers(len(P))]); wall=np.float32(r.choice([[190,195,200],[120,130,140],[200,190,170],[70,75,85],[150,170,190]]))*r.uniform(.6,1.1)
# where the phone is: from below, left or right, sometimes nearly straight
d=r.uniform(700,2100); el=np.radians(r.uniform(24,75)); az=np.radians(r.uniform(25,155)) if r.random()<.85 else r.uniform(0,6.28); C=np.array([d*np.cos(el)*np.cos(az),d*np.cos(el)*np.sin(az),d*np.sin(el)]); aim=np.array([r.normal(0,25),r.normal(0,25),0.]); size=r.uniform(270,620) # px over the doubles
z=aim-C; z/=np.linalg.norm(z); down=np.array([0,1,0.]); roll=np.radians(r.normal(0,5)); x_=np.cross(z,down); x_/=np.linalg.norm(x_); y_=np.cross(x_,z); # z points out of the board, so the axes are left-handed
x_,y_=x_*np.cos(roll)+y_*np.sin(roll),y_*np.cos(roll)-x_*np.sin(roll); f=size/344*d
R3=np.stack([x_,y_,z]); t3=-R3@C; Kc=np.array([[f,0,WW/2+r.normal(0,.05)*WW],[0,f,HH/2+r.normal(0,.05)*HH],[0,0,1]]); Hm=Kc@np.stack([R3[:,0],R3[:,1],t3],1) # board mm -> photo
B2=1100; ppm=B2/760.; org=np.array([-380.,-380.]); big=np.ones((B2,B2,3),np.float32)*wall; big+=cv2.GaussianBlur(r.normal(0,60,(B2,B2,1)).astype(np.float32),(0,0),6)[...,None]*2; big+=r.normal(0,5,(B2,B2,1)); rr=cv2.warpAffine(base,np.float64([[ppm/K,0,(-384/K-org[0])*ppm],[0,ppm/K,(-384/K-org[1])*ppm]]),(B2,B2),flags=cv2.INTER_LINEAR); yy,xx=np.mgrid[0:B2,0:B2]/ppm-380.; m=np.clip((228-np.hypot(xx,yy))/2,0,1)*(np.maximum(abs(xx),abs(yy))<214); big=np.where(m[...,None]>0,rr*m[...,None]+big*(1-m[...,None]),big); ring=(np.hypot(xx,yy)<228)&(m<.5); big[ring]=(18,18,18); big=np.clip(big,0,255).astype(np.uint8)
# the board is drawn finer than this: twice
ss=1.6; big=cv2.resize(big,None,fx=ss,fy=ss,interpolation=cv2.INTER_LINEAR); ppm*=ss
# laid at the board's own sharpness
fine=cv2.warpAffine(base,np.float64([[ppm/K,0,(-384/K-org[0])*ppm],[0,ppm/K,(-384/K-org[1])*ppm]]),big.shape[1::-1],flags=cv2.INTER_CUBIC); mm=cv2.resize(m.astype(np.float32),big.shape[1::-1]); big=np.where(mm[...,None]>.99,fine,big)
L=lamps(r); sh=r.uniform(.15,.6); seed=int(r.integers(1<<30)); st=[style(r),style(r)]; toph=Hm@np.array([[1/ppm,0,org[0]],[0,1/ppm,org[1]],[0,0,1]])
def board(D): return add(big,D,C,org,ppm,np.random.default_rng(seed),L,sh,None,2) if D else big
g0=np.exp(r.normal(.15,.3)); gain=min(1.1,r.uniform(80,170)/max(1,base.mean())); wb=np.exp(r.normal(0,.05,3)); ns=r.uniform(1,6); sway=r.choice([0,.5,1.6],p=[.35,.45,.2]); ph=r.uniform(0,6.28,4)
crf=int(r.integers(18,29)); out=W+f'../clips/{_s}'; ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{WW}x{HH}','-r',str(F),'-i','-','-c:v','libx264','-preset','veryfast','-crf',str(crf),'-pix_fmt','yuv420p',out+'.mp4'],stdin=subprocess.PIPE); fr=0; truth=[]; still={}
nb=[r.normal(0,ns,(HH//2,WW//2,1)).astype(np.float32) for _ in range(6)]; nb=[cv2.resize(n,(WW,HH))[...,None] for n in nb]
def emit(pic,key,n,arm=None,shake=0.):
    global fr
    for i in range(n):
        t=fr/F; s=np.array([np.sin(t*.7+ph[0])+.5*np.sin(t*2.3+ph[1]),np.cos(t*.5+ph[2])+.5*np.sin(t*1.9+ph[3])])*sway+(r.normal(0,shake,2) if shake and i<4 else 0); T=np.array([[1,0,s[0]],[0,1,s[1]],[0,0,1]]); im=cv2.warpPerspective(pic,T@toph,(WW,HH),flags=cv2.INTER_AREA if False else cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        if size/344/ppm<.7: im=cv2.GaussianBlur(im,(0,0),.35*ppm/(size/344)*.5)
        if arm is not None:
            u=(i+.5)/n; q=cv2.perspectiveTransform(np.float64([[arm[0]]]),Hm)[0,0]; a=np.array([WW*.5+arm[1]*WW,HH*1.15]); reach=min(1,1.6*np.sin(np.pi*u)); e=a+(q-a)*reach; w=size*.16; cv2.line(im,tuple(np.int32(a)),tuple(np.int32(e)),(45,40,38),int(w*1.5),cv2.LINE_AA); cv2.circle(im,tuple(np.int32(e)),int(w*.75),(120,150,205),-1,cv2.LINE_AA)
            if arm[2]: b=np.array([WW*(1.1-1.2*abs(1-2*u)) if arm[1]>0 else WW*(-.1+1.2*abs(1-2*u)),HH*.75]); cv2.ellipse(im,tuple(np.int32(b)),(int(size*.45),int(size*.8)),0,0,360,(50,45,60),-1,cv2.LINE_AA)
        im=255*(np.clip(im*gain*wb,0,255)/255)**g0+nb[r.integers(6)]; ff.stdin.write(np.clip(im,0,255).astype(np.uint8).tobytes()); fr+=1
def names(p): # beside a wire both count
    o=[]
    for a in [(0,0)]+[(.8*np.cos(v),.8*np.sin(v)) for v in np.arange(0,6.28,.785)]:
        q=field(p+np.array(a)); o.append(q) if q not in o else 0
    return '|'.join(o)
emit(big,'e',int(F*r.uniform(3,5)))
for turn in range(_t):
    D=[]; T=[]; s0=st[turn%2]; aimed=spot(r)
    for k in range(3):
        p=spot(r) if r.random()<.7 else aimed+r.normal(0,16,2); D.append(Dart(r,p,s0)); pic=board(D); T.append([round(fr/F,2),names(p),('m' if field(p)=='0' else '')+('w' if wire(p)<3 else '')+('d' if NUM.index(int(field(p).strip('TD')))%2==0 else '') if field(p) not in('0','25','Bull') else ('m' if field(p)=='0' else 'w' if wire(p)<3 else '')]); emit(pic,k,int(F*r.uniform(1.6,4)),shake=.8)
    truth.append(T); emit(pic,'w',int(F*r.uniform(.5,2)))
    n=int(F*r.uniform(1.6,3.2)); arm=(np.mean([d.tip[:2] for d in D],0),r.uniform(-.5,.5),r.random()<.7); emit(pic,'arm',n//2,(arm[0],arm[1],arm[2])) if False else None
    # the darts go while the hand is there
    global_fr=fr; half=n//2
    class _: pass
    def seg(pic,a,b):
        global fr
        for i in range(a,b): one_arm(pic,i,n,arm)
    def one_arm(pic,i,n,arm):
        global fr
        t=fr/F; s=np.array([np.sin(t*.7+ph[0])+.5*np.sin(t*2.3+ph[1]),np.cos(t*.5+ph[2])+.5*np.sin(t*1.9+ph[3])])*sway; T_=np.array([[1,0,s[0]],[0,1,s[1]],[0,0,1]]); im=cv2.warpPerspective(pic,T_@toph,(WW,HH),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32); u=(i+.5)/n; q=cv2.perspectiveTransform(np.float64([[arm[0]]]),Hm)[0,0]; a=np.array([WW*.5+arm[1]*WW,HH*1.15]); reach=min(1,1.7*np.sin(np.pi*u)); e=a+(q-a)*reach; w=size*.16
        if arm[2]: b=np.array([WW*(1.25-1.1*np.sin(np.pi*u)) if arm[1]>0 else WW*(-.25+1.1*np.sin(np.pi*u)),HH*.8]); cv2.ellipse(im,tuple(np.int32(b)),(int(size*.45),int(size*.8)),0,0,360,(50,45,60),-1,cv2.LINE_AA)
        cv2.line(im,tuple(np.int32(a)),tuple(np.int32(e)),(45,40,38),int(w*1.5),cv2.LINE_AA); cv2.circle(im,tuple(np.int32(e)),int(w*.75),(120,150,205),-1,cv2.LINE_AA); im=255*(np.clip(im*gain*wb,0,255)/255)**g0+nb[r.integers(6)]; ff.stdin.write(np.clip(im,0,255).astype(np.uint8).tobytes()); fr+=1
    seg(pic,0,half); seg(big,half,n); emit(big,'e',int(F*r.uniform(2,5)))
ff.stdin.close(); ff.wait(); json.dump(dict(truth=truth,info=dict(set=P[0]['set'],el=round(float(np.degrees(el))),az=round(float(np.degrees(az))),size=round(size),gain=round(float(gain),2),g=round(float(g0),2),sway=float(sway),crf=crf,wh=[WW,HH])),open(out+'.json','w')); print(out,fr/F,'s',json.load(open(out+'.json'))['info'])
