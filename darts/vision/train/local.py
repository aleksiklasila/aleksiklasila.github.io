# local.py <tag> : around each dart, where the fields really are in the clean board picture (local fit), against what the app took them for
import sys,json,re,glob,os,numpy as np,cv2; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lay import *; from scipy.ndimage import map_coordinates
sys.argv=['err.py',sys.argv[1]]; import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open(W+'code/err.py').read())
C={}
def local(g,q): # q: place by lay (mm); gives the shift (mm) to add to get the local truth
    if g not in C: C[g]=(np.sqrt(cv2.GaussianBlur(cv2.imread(W+f'clips/{g}-board.png'),(0,0),.8).astype(np.float32)/255),json.load(open(W+f'clips/{g}.pos')))
    im,j=C[g]; yy,xx=np.mgrid[0:im.shape[0],0:im.shape[1]]; x=xx/j['ppm']+j['org'][0]; y=yy/j['ppm']+j['org'][1]; w=1.; 
    if g+'xy' not in C: M=move(j['lay'],np.stack([x.ravel(),y.ravel()],1)).reshape(*x.shape,2); C[g+'xy']=M
    M=C[g+'xy']; m=(np.hypot(M[...,0]-q[0],M[...,1]-q[1])<38)&(np.hypot(M[...,0],M[...,1])<181); I=im[m][::2].reshape(-1,1,3); X=M[...,0][m][::2]; Y=M[...,1][m][::2]
    if len(X)<1500: return np.zeros(2)
    f=lambda s:cost(I,X+s[0],Y+s[1]); best=min((minimize(f,np.array(s0),method='Nelder-Mead',options=dict(initial_simplex=np.array(s0)+np.array([[0,0],[.7,0],[0,.7]]),xatol=.02,fatol=1e-7)) for s0 in([0.,0.],[.8,.8],[-.8,-.8],[.8,-.8],[-.8,.8])),key=lambda z:z.fun); s=best.x
    return s if np.hypot(*s)<2.5 else np.zeros(2)
sys.path.insert(0,W+'code'); from board import field
E={}; F=dict(raw=[],off=[])
for g,v,z in ok:
    P,t,b,c=z; q=P+t; s=local(g,q); E.setdefault(g,[]).append([np.hypot(*s),np.hypot(*(b-s)),np.hypot(*(c-s)),np.hypot(*(t+b-s)),np.hypot(*(t+c-s))]); T=field(P+s); F['raw'].append(field(P+t+b)==T); F['off'].append(field(P+t+c)==T)
A=np.concatenate([np.array(e) for e in E.values()])
for g,e in E.items(): print(g,len(e),'local shift %.2f | board: as is %.2f, offAt %.2f | dart: as is %.2f, offAt %.2f'%tuple(np.median(e,0)))
print('all','local shift %.2f | board: as is %.2f, offAt %.2f | dart: as is %.2f, offAt %.2f'%tuple(np.median(A,0)),'| 90%%: %.2f %.2f'%tuple(np.quantile(A[:,1:3],.9,0)),'| field right: as is %d, offAt %d of %d'%(sum(F['raw']),sum(F['off']),len(F['raw'])))
from board import wire
def names(p):
    o=[]
    for a in [(0,0)]+[(.8*np.cos(v),.8*np.sin(v)) for v in np.arange(0,6.28,.785)]:
        q=field(p+np.array(a)); o.append(q) if q not in o else 0
    return o
print('wrong ones (game, field, got, mm to wire, tip error, board error as is / offAt):')
for g,v,z in ok:
    P,t,b,c=z; s=local(g,P+t); T=P+s; G=field(P+t+c)
    if G not in names(T): print(' ',g,field(T),'->',G,'wire %.1f'%wire(T),'tip %.1f'%np.hypot(*t),'board %.1f / %.1f'%(np.hypot(*(b-s)),np.hypot(*(c-s))),'looks %d sure %.2f'%(v[1],v[8]))
