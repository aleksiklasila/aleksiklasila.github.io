# wide.py : boards with the wall around them, laid straight: 1140 px over 760 mm. wide/<set>-<n>.jpg and wide.jsonl {f,set,split,tips,known}
import sys,os,json,zipfile; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import numpy as np,cv2; sys.argv=['x']; exec(open(__import__('os').environ['DARTS_WORK']+'/code/genfull.py').read().split("if __name__=='__main__':\n    out,n")[0])
D0=__import__('os').environ['DARTS_WORK']+'/'; os.makedirs(D0+'wide',exist_ok=True); PX=1.5; WS=1140; A=np.array([[PX,0,WS/2],[0,PX,WS/2],[0,0,1.]]); O=[]
def lay(im,H,name,st,split,tips): # H: board mm -> photo
    J=np.array([[1,0,1],[0,1,0],[0,0,1.]]); s=float(np.sqrt(abs(np.linalg.det((H/H[2,2])[:2,:2])))); k=s/PX # how much smaller it gets
    if k>1.3: im=cv2.GaussianBlur(im,(0,0),.4*k)
    M=A@np.linalg.inv(H); q=cv2.warpPerspective(im,M,(WS,WS),flags=cv2.INTER_LINEAR); m=cv2.warpPerspective(np.full(im.shape[:2],255,np.uint8),M,(WS,WS)); f=f'wide/{name}.jpg'; cv2.imwrite(D0+f,q,[1,90]); cv2.imwrite(D0+f'wide/{name}-m.png',cv2.resize(m,(285,285),interpolation=cv2.INTER_AREA)); O.append(dict(f=f,m=f'wide/{name}-m.png',set=st,split=split,tips=[[float(x) for x in t] for t in tips],known=round(float((m>128).mean()),2)))
z=zipfile.ZipFile(D0+'data/bullseyebot/data.zip')
for n in sorted(x for x in z.namelist() if x.endswith('.txt') and '/labels/' in x):
    L=[l.split() for l in z.read(n).decode().splitlines() if l.strip()]; im=cv2.imdecode(np.frombuffer(z.read(n.replace('labels','images').replace('.txt','.jpg')),np.uint8),1)
    if im is None: continue
    h,w=im.shape[:2]; c={int(l[0]):(float(l[1])*w,float(l[2])*h) for l in L if l[0]!='5'}; 
    if not all(k in c for k in(0,1,2,3)): continue
    H=cv2.getPerspectiveTransform(np.float32(CALP),np.float32([c[0],c[2],c[1],c[3]])); t=[cv2.perspectiveTransform(np.float64([[[float(l[1])*w,float(l[2])*h]]]),np.linalg.inv(H))[0,0] for l in L if l[0]=='5']; i=int(os.path.basename(n)[:-4]); lay(im,H,f'bull-{i}','bull','test' if i%5==0 else 'train',t)
T=json.load(open(D0+'video/truth.json'))
for v,c in zip('ab',[json.loads(l)['cal'] for l in open(D0+'video/cal.jsonl')]):
    Hs=json.load(open(D0+f'video/{v}-H.json')); H0=cv2.getPerspectiveTransform(np.float32(CALP),np.float32(c)); cap=cv2.VideoCapture(D0+f'video/{v}.mp4')
    for r,R in enumerate(T[v]):
        for dt in (1.6,3.):
            i=int(round((R[0][0]-dt)*10)); 
            if i<0 or i>=len(Hs) or Hs[i] is None: continue
            cap.set(cv2.CAP_PROP_POS_MSEC,i*100); ok,f=cap.read()
            if not ok: continue
            if f.shape[0]!=1280: f=cv2.rotate(f,cv2.ROTATE_90_CLOCKWISE)
            lay(f,np.linalg.inv(np.array(Hs[i]))@H0,f'{v}-{r}-{int(dt)}',v,'train',[])
r=np.random.default_rng(3)
for split,n in (('train',260),('test',40)):
    E=[e for e in load(split) if e['set'].startswith('scribe') and not e['tips']]; seen={}
    for j in r.permutation(len(E)):
        e=E[j]; m=re.match(r's/(.{8})_(.+?)_((?:device|iphone).*)_(\d)\.jpg',e['f']); k=(e['ses'],m[3]); seen[k]=seen.get(k,0)+1
        if seen[k]>8 or sum(o['set']=='scribe' and o['split']==split for o in O)>=n: continue
        f=f"{SC}{e['ses']}/{m[2]}/throw-{m[4]}-{m[3]}.jpg"; im=cv2.imread(f)
        if im is None: continue
        y=yaml.load(open(f"{SC}{e['ses']}/{m[2]}/data.yaml"),Loader=getattr(yaml,'CSafeLoader',yaml.SafeLoader)); a,b=[],[]
        for c in y['cameras']:
            if c['name']!=m[3]: continue
            for q in c['board_points']['crossings']:
                g=re.match(r'Between(\d+)And(\d+)',q['radial_wire']); R=dict(DoubleOuter=170,DoubleInner=160,TrebleOuter=107,TrebleInner=97).get(q['ring_wire'])
                if R: an=np.radians(9+18*NUM.index(int(g[1]))); a.append([np.sin(an)*R*172/170,-np.cos(an)*R*172/170]); b.append([q['position']['x'],q['position']['y']])
        if len(a)<8: continue
        H,_=cv2.findHomography(np.float64(a),np.float64(b),cv2.RANSAC,4.); lay(im,H,f'scribe-{split}-{len(O)}','scribe',split,[])
open(D0+'wide.jsonl','w').write('\n'.join(json.dumps(o) for o in O)); print({(s,p):sum(o['set']==s and o['split']==p for o in O) for s in('bull','a','b','scribe') for p in('train','test')})
P=[next(o for o in O[::-1] if o['set']==s) for s in('bull','scribe')]+[o for o in O if o['set']=='bull'][:3]+[o for o in O if o['set'] in 'ab']; I=[]
for o in P:
    q=cv2.imread(D0+o['f'])
    for t in o['tips']: cv2.circle(q,(int(t[0]*PX+WS/2),int(t[1]*PX+WS/2)),12,(255,255,0),2)
    I.append(cv2.resize(q,(230,230),interpolation=cv2.INTER_AREA))
while len(I)%8: I.append(I[0]*0)
cv2.imwrite(D0+'g.jpg',np.vstack([np.hstack(I[i:i+8]) for i in range(0,len(I),8)]))
