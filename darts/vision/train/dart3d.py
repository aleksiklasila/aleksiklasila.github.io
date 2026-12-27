# Draws darts in 3D onto a straightened picture of a board. Everything is in millimetres on the board (y down), z towards the thrower.
# A point at height z seen from C lands on the board plane at C + (p - C) * Cz / (Cz - z); a shadow is the same seen from the lamp.
import numpy as np, cv2
def flat(P,C):
    P=np.asarray(P,float); k=C[2]/np.maximum(C[2]-P[...,2],40); return C[:2]+(P[...,:2]-C[:2])*k[...,None]
def hsv(h,s,v): return cv2.cvtColor(np.uint8([[[h%180,np.clip(s,0,255),np.clip(v,0,255)]]]),cv2.COLOR_HSV2BGR)[0,0].astype(float)
def camera(r,low=.6): # where the phone is: distance and height above the board plane
    d=r.uniform(500,2600); e=np.radians(r.uniform(18,62) if r.random()<low else r.uniform(50,89)); a=r.uniform(0,2*np.pi) if r.random()<.35 else np.radians(r.uniform(20,160)) # mostly from below
    return np.array([d*np.cos(e)*np.cos(a),d*np.cos(e)*np.sin(a),max(230,d*np.sin(e))])
def style(r):
    b=r.random(); metal=r.uniform(70,200)
    barrel=np.array([metal*r.uniform(.8,1.1),metal,metal*r.uniform(.9,1.15)]) if b<.62 else (np.array([25,25,28.])*r.uniform(.5,2.2) if b<.82 else hsv(r.integers(15,28),r.uniform(80,170),r.uniform(110,210)))
    shaft=[hsv(r.integers(0,180),r.uniform(120,255),r.uniform(60,230)),np.full(3,r.uniform(10,60)),np.full(3,r.uniform(120,230))][r.choice(3,p=[.5,.35,.15])]
    f=[hsv(r.integers(0,180),r.uniform(130,255),r.uniform(80,250)),np.full(3,r.uniform(8,50)),np.full(3,r.uniform(170,250)),hsv(r.integers(-8,8),r.uniform(170,250),r.uniform(130,240))][r.choice(4,p=[.45,.18,.12,.25])]
    return dict(tip=np.full(3,r.uniform(90,215)) if r.random()<.75 else np.full(3,r.uniform(15,60)),barrel=barrel,shaft=shaft,flight=f,flight2=f*r.uniform(.3,1.2) if r.random()<.4 else None,gloss=r.uniform(.2,1.4),
      out=r.uniform(17,33),**{'in':r.uniform(.4,.95)},rt=r.uniform(.8,1.3),lb=r.uniform(38,56),rb=r.uniform(2.8,4),ls=r.uniform(22,52),rs=r.uniform(1.7,3),lf=r.uniform(28,46),wf=r.uniform(9,21),kind=r.integers(0,4),see=r.uniform(.55,1) if r.random()<.6 else 1.,rings=r.integers(0,14),taper=r.uniform(3,9),grip=r.uniform(.45,.95))
def pose(r): # leans a little: tail mostly up or down, less to the sides
    up=np.radians(r.normal(6,9)); side=np.radians(r.normal(0,8)); a=np.array([np.sin(side),-np.sin(up),1.]); return a/np.linalg.norm(a)
def body(tip,ax,s): # list of (z along the axis, radius, colour) stations
    t=s['out']; L=[(0,s['rt']*s['in'],s['tip'],0),(5,s['rt']*(.4+.6*s['in']),s['tip'],0),(t*.5,s['rt'],s['tip'],0),(t,s['rt']*1.05,s['tip'],0)]
    a=t; L+=[(a,s['rt']*1.3,s['barrel'],1),(a+s['taper'],s['rb'],s['barrel'],1)]
    n=int(s['rings']); 
    for i in range(n): z=a+s['taper']+(s['lb']-s['taper']-3)*(i+.5)/n; h=(s['lb']-s['taper'])/n*.22; L+=[(z-h,s['rb'],s['barrel'],1),(z-h*.9,s['rb']*.9,s['barrel']*s['grip'],1),(z+h*.9,s['rb']*.9,s['barrel']*s['grip'],1),(z+h,s['rb'],s['barrel'],1)]
    b=a+s['lb']; L+=[(b,s['rb']*.9,s['barrel'],1),(b,s['rs']*1.15,s['shaft'],2),(b+5,s['rs'],s['shaft'],2),(b+s['ls'],s['rs']*.85,s['shaft'],2),(b+s['ls']+s['lf']*.5,s['rs']*.6,s['shaft'],2)]
    return L
def vanes(s,roll):
    a=s['out']+s['lb']+s['ls']-4; L,Wd=s['lf'],s['wf']; k=s['kind']
    out=[(a,0),(a+L*.28,Wd),(a+L*.88,Wd),(a+L,Wd*.55),(a+L*.96,0)] if k==0 else [(a,0),(a+L*.45,Wd*.9),(a+L,Wd*.35),(a+L,0)] if k==1 else [(a,0),(a+L*.35,Wd*.75),(a+L*.95,Wd*.8),(a+L*.9,0)] if k==2 else [(a,0),(a+L*.2,Wd*.95),(a+L*.75,Wd*1.05),(a+L*.98,Wd*.8),(a+L*.86,Wd*.25),(a+L*.9,0)]
    return [(roll+i*np.pi/2,out) for i in range(4)]
def basis(ax):
    u=np.cross(ax,[0,1,.1]); u/=np.linalg.norm(u); return u,np.cross(ax,u)
def poly(img,pts,col,SH=5): cv2.fillPoly(img,[np.int32(np.round(pts*(1<<SH)))],col,cv2.LINE_AA,SH)
class Dart:
    def __init__(s,r,tip,st=None,ax=None): s.r=r; s.tip=np.array([tip[0],tip[1],0.]); s.st=st or style(r); s.ax=pose(r) if ax is None else ax; s.roll=r.uniform(0,np.pi/2); s.u,s.v=basis(s.ax); s.len=s.st['out']+s.st['lb']+s.st['ls']+s.st['lf']
    def at(s,z,rad=0,phi=0): return s.tip+s.ax*z+(s.u*np.cos(phi)+s.v*np.sin(phi))*rad
    def mask(s,shape,to,C): # silhouette seen from C
        m=np.zeros(shape,np.uint8); L=body(s.tip,s.ax,s.st); z=np.array([l[0] for l in L]); r_=np.array([l[1] for l in L]); P=s.tip+s.ax*z[:,None]; c=flat(P,C); k=C[2]/np.maximum(40,C[2]-P[:,2])
        d=np.diff(c,axis=0); n=np.linalg.norm(d,axis=1); ok=n>1e-6; q=np.stack([-d[:,1],d[:,0]],1)/np.maximum(n,1e-9)[:,None]; r0=(r_*k)[:-1,None]; r1=(r_*k)[1:,None]
        Q=to(np.stack([c[:-1]+q*r0,c[1:]+q*r1,c[1:]-q*r1,c[:-1]-q*r0],1)); Q=np.int32(np.round(Q*32))
        for i in np.flatnonzero(ok): cv2.fillPoly(m,[Q[i]],255,cv2.LINE_AA,5)
        for phi,out in vanes(s.st,s.roll): poly(m,to(flat(np.array([s.at(z,w,phi) for z,w in out]),C)),255)
        return m
    def draw(s,img,al,to,C,lamps,amb): # img float BGR premultiplied over al
        st=s.st; L=body(s.tip,s.ax,st); eye=C-s.at(s.len/2); eye/=np.linalg.norm(eye); parts=[]
        l=[(p-s.at(60))/np.linalg.norm(p-s.at(60)) for p,_ in lamps]; w=[q for _,q in lamps]
        across=np.cross(s.ax,eye); across/=np.linalg.norm(across)+1e-9; front=np.cross(across,s.ax); front*=np.sign(front@eye) or 1
        def shade(n,gl,vane=False): # brightness and shine for a surface with normal n
            d=amb+sum(wi*(abs(n@li) if vane else max(0,n@li)) for li,wi in zip(l,w)); h=sum(wi*max(0,n@((li+eye)/np.linalg.norm(li+eye)))**(18 if not vane else 8) for li,wi in zip(l,w)); return d,h*gl
        def tube():
            K=7; t=-1+2*np.arange(K+1)/K; z=np.array([l[0] for l in L]); r_=np.array([l[1] for l in L]); sh=[]
            for j in range(K): tm=(t[j]+t[j+1])/2; sh.append(shade(across*tm+front*np.sqrt(max(0,1-tm*tm)),1.))
            P=s.tip+s.ax*z[:,None,None]+across*(r_[:,None]*t[None])[...,None]; F=to(flat(P,C)); Q=np.int32(np.round(np.stack([F[:-1,:-1],F[1:,:-1],F[1:,1:],F[:-1,1:]],2)*32))
            for i in range(len(L)-1):
                if z[i+1]-z[i]<1e-6: continue
                k0,k1=L[i][3],L[i+1][3]; col=L[i+1][2] if k1==k0 else L[i][2]; g=st['gloss'] if k0<2 else st['gloss']*.5
                for j in range(K): cv2.fillPoly(img,[Q[i,j]],np.clip(col*sh[j][0]+230*sh[j][1]*g,0,255).tolist(),cv2.LINE_AA,5)
                cv2.fillPoly(al,[np.concatenate([Q[i,0,:2],Q[i,-1,2:]])],1.,cv2.LINE_AA,5)
        def vane(phi,out):
            P=np.array([s.at(z,w_,phi) for z,w_ in out]); rad=s.u*np.cos(phi)+s.v*np.sin(phi); n=np.cross(s.ax,rad); d,h=shade(n if n@eye>0 else -n,.35,True); col=st['flight'] if st['flight2'] is None or int(round(phi/(np.pi/2)))%2==0 else st['flight2']; cc=np.clip(col*(d*.9+.1)+200*h*st['gloss'],0,255); p=to(flat(P,C))
            if st['see']<1:
                a,b=np.floor(p.min(0)).astype(int)-1,np.ceil(p.max(0)).astype(int)+2; a=np.maximum(a,0); b=np.minimum(b,[img.shape[1],img.shape[0]])
                if (b<=a).any(): return
                m=np.zeros((b[1]-a[1],b[0]-a[0]),np.float32); poly(m,p-a,1.); m*=st['see']; I=img[a[1]:b[1],a[0]:b[0]]; A=al[a[1]:b[1],a[0]:b[0]]; I*=(1-m)[...,None]; I+=m[...,None]*np.float32(cc); A*=1-m; A+=m
            else: poly(img,p,cc.tolist()); poly(al,p,1.)
        V=vanes(st,s.roll); dep=[((s.u*np.cos(p)+s.v*np.sin(p))@eye,p,o) for p,o in V]; dep.sort(key=lambda t:t[0])
        for q,p,o in dep: 
            if q<0: vane(p,o)
        tube()
        for q,p,o in dep:
            if q>=0: vane(p,o)
def lamps(r):
    n=r.choice([1,2,3],p=[.5,.35,.15]); return [(np.array([r.uniform(-1200,1200),r.uniform(-1800,300),r.uniform(500,2200)]),r.uniform(.4,1.1)/np.sqrt(n)) for _ in range(n)]
def add(back,darts,C,origin,ppm,r,lights=None,shade=None,res=None,ss=3):
    """back: uint8 crop whose pixel (0,0) is at origin (mm) with ppm px per mm. Returns the crop with the darts and their shadows; res = blur (sigma x, sigma y, angle) of the camera."""
    h,w=back.shape[:2]; lights=lights or lamps(r); amb=r.uniform(.28,.8); to=lambda p:(np.asarray(p)-origin)*ppm*ss+(ss-1)/2
    img=np.zeros((h*ss,w*ss,3),np.float32); al=np.zeros((h*ss,w*ss),np.float32); light=np.ones((h,w),np.float32); shade=r.uniform(.15,.65) if shade is None else shade; to1=lambda p:(np.asarray(p)-origin)*ppm
    for p,q in lights:
        m=np.zeros((h,w),np.uint8)
        for d in darts: m=np.maximum(m,d.mask((h,w),to1,p))
        sig=r.uniform(.4,2.2)*ppm; m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),sig); light*=1-m*shade*q/ sum(b for _,b in lights)
    for d in sorted(darts,key=lambda d:(C-d.at(d.len/2))@(C-d.at(d.len/2)),reverse=True): d.draw(img,al,to,C,lights,amb)
    img=cv2.resize(img,(w,h),interpolation=cv2.INTER_AREA); al=cv2.resize(al,(w,h),interpolation=cv2.INTER_AREA)
    mean=back.reshape(-1,3).mean(); expo=np.clip(mean/95,.45,1.5)*r.uniform(.75,1.25); img*=expo # as bright as the photo is
    if res is not None:
        k=np.zeros((21,21),np.float32); c,s_=np.cos(res[2]),np.sin(res[2]); yy,xx=np.mgrid[-10:11,-10:11]; u=xx*c+yy*s_; v=-xx*s_+yy*c; k=np.exp(-.5*((u/max(res[0],.25))**2+(v/max(res[1],.25))**2)).astype(np.float32); k/=k.sum(); img=cv2.filter2D(img,-1,k); al=cv2.filter2D(al,-1,k)
    return np.clip(back.astype(np.float32)*light[...,None]*(1-al[...,None])+img,0,255).astype(np.uint8)
