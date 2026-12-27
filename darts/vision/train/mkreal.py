# mkreal.py : the darts of the two real games as pairs of straight pictures -> bench/../real.pkl (never for training)
import sys,json,pickle; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import numpy as np,cv2; W=__import__('os').environ['DARTS_WORK']+'/video/'
CALP=np.float32([[np.sin(np.radians(a))*172,-np.cos(np.radians(a))*172] for a in(-9,81,171,261)]); K=.4*768/172; A=np.array([[K,0,384],[0,K,384],[0,0,1.]]); T=json.load(open(W+'truth.json')); O=[]; S=[]
for v,c in zip('ab',[json.loads(l)['cal'] for l in open(W+'cal.jsonl')]):
    Hs=json.load(open(W+f'{v}-H.json')); H0=cv2.getPerspectiveTransform(CALP,np.float32(c)); cap=cv2.VideoCapture(W+f'{v}.mp4')
    def at(t):
        i=int(round(t*10)); j=next((i+d for d in(0,1,-1,2,-2) if 0<=i+d<len(Hs) and Hs[i+d] is not None),None)
        if j is None: return None
        cap.set(cv2.CAP_PROP_POS_MSEC,j*100); ok,f=cap.read()
        if not ok: return None
        if f.shape[0]!=1280: f=cv2.rotate(f,cv2.ROTATE_90_CLOCKWISE)
        return cv2.warpPerspective(f,A@np.linalg.inv(H0)@np.array(Hs[j]),(768,768),flags=cv2.INTER_LINEAR)
    for r,R in enumerate(T[v]):
        for k,(t,n,kind) in enumerate(R):
            if 'm' in kind: continue
            a=at(t-1.7); bs=[b for d in(.1,.5,.9) if (b:=at(t+d)) is not None]
            if a is None or not bs: print('no picture',v,t); continue
            O.append(dict(id=f'{v}{t}',names=n.split('|'),kind=kind,a=a,b=bs))
pickle.dump(O,open(W+'../real.pkl','wb')); print(len(O))
