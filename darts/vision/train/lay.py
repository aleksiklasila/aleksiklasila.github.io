# lay.py : how far the fields in the drawn games' board pictures are from where they should be, by colour (8 numbers: a homography, and what is left locally)
import cv2,numpy as np,json,sys
from scipy.optimize import minimize
W=__import__('os').environ['DARTS_WORK']+'/'
def kinds(X,Y):
    r=np.hypot(X,Y); k=(np.floor((np.degrees(np.arctan2(X,-Y))+369)%360/18).astype(int))&1; o=np.where(r>172,4,np.where(r<6.4,2,np.where(r<16,3,np.where(((r>99)&(r<109))|((r>162)&(r<172)),2+k,k)))); o[(r>205)]=-1; o[(r>172)&(r<176)]=0; o[r>180]=-1; o[o==4]=0; return o
def cost(im,X,Y):
    k=kinds(X,Y).ravel(); v=im.reshape(-1,3); t=0; n=0
    for c in range(4):
        z=v[k==c]
        if len(z)>30: t+=((z-z.mean(0))**2).sum(); n+=len(z)
    return t/max(n,1)
def fitboard(im,ppm,org):
    im=np.sqrt(cv2.GaussianBlur(im,(0,0),.8).astype(np.float32)/255); yy,xx=np.mgrid[0:im.shape[0],0:im.shape[1]]; x=xx/ppm+org[0]; y=yy/ppm+org[1]; m=np.hypot(x,y)<182; I=im[m].reshape(-1,1,3); x=x[m]; y=y[m]
    def f(p,s=slice(None,None,3)):
        a,b,tx,ty,c,d,g,h=p; X=x[s]; Y=y[s]; w=1+(g*X+h*Y)*1e-5; return cost(I[s],(X*(1+a/170)+b/170*Y+tx)/w,(Y*(1+c/170)+d/170*X+ty)/w)
    best=None
    for st in (np.zeros(8),np.array([0,1.,0,0,0,-1,0,0]),np.array([0,-1.,0,0,0,1,0,0])):
        S=np.vstack([st,st+np.diag([1,1,1,1,1,1,3,3])*1.2]); q=minimize(f,st,method='Nelder-Mead',options=dict(initial_simplex=S,maxiter=900,xatol=.01,fatol=1e-8)); best=q if best is None or q.fun<best.fun else best
    return best.x,f(np.zeros(8)),best.fun
def move(p,P):
    a,b,tx,ty,c,d,g,h=p; X,Y=np.array(P,float).T; w=1+(g*X+h*Y)*1e-5; return np.stack([(X*(1+a/170)+b/170*Y+tx)/w,(Y*(1+c/170)+d/170*X+ty)/w],1)
if __name__=='__main__':
    for g in sys.argv[1:]:
        j=json.load(open(W+f'clips/{g}.pos')); im=cv2.imread(W+f'clips/{g}-board.png'); p,a,b=fitboard(im,j['ppm'],j['org']); an=np.radians(np.arange(0,360,30)); D=[np.hypot(*(move(p,np.stack([R*np.cos(an),R*np.sin(an)],1))-np.stack([R*np.cos(an),R*np.sin(an)],1)).T).mean() for R in (1,50,104,167)]
        j['lay']=p.tolist(); json.dump(j,open(W+f'clips/{g}.pos','w')); print(g,'cost %.5f -> %.5f'%(a,b),'moved at 0/50/104/167 mm:',np.round(D,2),flush=True)
