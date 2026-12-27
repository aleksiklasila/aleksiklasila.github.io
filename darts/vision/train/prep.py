# Straightens every photo onto one 768 px picture of the board (1.786 px per mm, middle at 384) and lists darts and pictures before.
import cv2,numpy as np,json,os,sys,yaml,zipfile,re,collections
from multiprocessing import Pool
W=__import__('os').environ['DARTS_WORK']+'/'; S=768; PX=.4*S/172; O=W+'rect/'
CAL=np.float32([[np.sin(np.radians(a))*172,-np.cos(np.radians(a))*172] for a in (-9,81,171,261)])
topx=lambda p: np.asarray(p,float)*PX+S/2
NUM=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]
def save(img,H,out): # H: photo -> mm
    A=np.array([[PX,0,S/2],[0,PX,S/2],[0,0,1]],float)@H
    # shrink softly where the photo is finer than the straightened picture
    im=cv2.warpPerspective(img,A,(S,S),flags=cv2.INTER_AREA if False else cv2.INTER_CUBIC); cv2.imwrite(out,im,[cv2.IMWRITE_JPEG_QUALITY,93])
def cam(H): # rough camera foot (mm) and scale: size of one mm in the photo at four sides
    G=np.linalg.inv(H); f=lambda p:cv2.perspectiveTransform(np.float64([[p]]),G)[0,0]
    return [round(float(np.linalg.norm(f((x+5,y))-f((x-5,y)))/10),3) for x,y in((0,0),)]+[round(float(np.linalg.norm(f((x,y+5))-f((x,y-5)))/10),3) for x,y in((0,0),)]
def scribe(d):
    out=[]; sess,grp=d.split('/')[-2:]
    try: Y=yaml.load(open(d+'/data.yaml'),Loader=getattr(yaml,'CSafeLoader',yaml.SafeLoader))
    except Exception as e: return []
    r2=170.; radii={'DoubleOuter':170,'DoubleInner':160,'TrebleOuter':107,'TrebleInner':97,'BullOuter':17,'BullInner':7}
    T=[]
    for t in Y.get('dart_throws') or []:
        p=(t.get('hit') or {}).get('board_position'); T.append(None if not p else [p['x']*172,-p['y']*172,t.get('source','')])
    for c in Y['cameras']:
        a,b=[],[]
        for q in c['board_points']['crossings']:
            m=re.match(r'Between(\d+)And(\d+)',q['radial_wire']); i=NUM.index(int(m[1])); r=radii.get(q['ring_wire'])
            if r is None: continue
            an=np.radians(9+18*i); r=r*172/170; a.append([q['position']['x'],q['position']['y']]); b.append([np.sin(an)*r,-np.cos(an)*r])
        if len(a)<8: continue
        H,_=cv2.findHomography(np.float64(a),np.float64(b),cv2.RANSAC,4.); 
        if H is None: continue
        res=np.linalg.norm(cv2.perspectiveTransform(np.float64(a)[None],H)[0]-np.float64(b),axis=1); nm=c['name']; last=None
        for n in range(len(T)+1):
            f=f'{d}/throw-{n}-{nm}.jpg'
            if not os.path.exists(f): last=None; continue
            tips=T[:n]
            if any(t is None for t in tips): break
            o=f's/{sess[:8]}_{grp}_{nm}_{n}.jpg'; im=cv2.imread(f)
            if im is None: continue
            save(im,H,O+o); out.append(dict(f=o,set='scribe-phone' if 'iphone' in nm else 'scribe-cam',ses=sess,cam=nm,tips=[t[:2] for t in tips],src=[t[2] for t in tips],prev=last,res=round(float(np.median(res)),2),mm=cam(H),size=im.shape[:2])); last=o
    return out
def deep(a):
    es=a; out=[]; prev=None
    for e in es:
        f=W+'data/deepdarts/images/'+e['f']
        if not os.path.exists(f): prev=None; continue
        im=cv2.imread(f); 
        if im is None: prev=None; continue
        h,w=im.shape[:2]; xy=np.float64(e['xy'])*[w,h]; q=xy[[0,3,1,2]]; tips=xy[4:]
        H=cv2.getPerspectiveTransform(np.float32(q),CAL); o='d/'+e['f'].replace('/','_'); save(im,H,O+o)
        t=cv2.perspectiveTransform(tips[None],H)[0].tolist() if len(tips) else []
        me=dict(f=o,set='deep1' if e['f'].startswith('d1') else 'deep2',ses=e['f'].split('/')[0],tips=t,prev=None,mm=cam(H),size=[h,w])
        if prev and prev['b']==e['bbox'] and len(t)==len(prev['me']['tips'])+1 and np.abs(prev['q']-q).max()<4: # the older darts stay where they were
            d=np.linalg.norm(np.float64(t)[:,None]-np.float64(prev['me']['tips'])[None],axis=2) if prev['me']['tips'] else np.zeros((len(t),0))
            if not prev['me']['tips'] or d.min(0).max()<4:
                new=int(np.argmax(d.min(1))) if prev['me']['tips'] else 0
                t.append(t.pop(new)); me['prev']=prev['me']['f']
        out.append(me); prev=dict(b=e['bbox'],q=q,me=me)
    return out
def bull(a):
    z=zipfile.ZipFile(W+'data/bullseyebot/data.zip'); out=[]
    for f,l in a:
        im=cv2.imdecode(np.frombuffer(z.read(f),np.uint8),1)
        if im is None: continue
        h,w=im.shape[:2]; L=[list(map(float,x.split())) for x in z.read(l).decode().splitlines() if x.strip()]; c=collections.defaultdict(list)
        for x in L: c[int(x[0])].append(x[1:])
        if any(len(c[k])!=1 for k in range(4)): continue
        out.append((f,{k:v for k,v in c.items()},(h,w)))
    return out
if __name__=='__main__':
    os.makedirs(O+'s',exist_ok=True); os.makedirs(O+'d',exist_ok=True); cv2.setNumThreads(1); which=sys.argv[1]; n=int(sys.argv[2]) if len(sys.argv)>2 else 3
    if which=='s':
        B=W+'data/dartscribe/throws/'; jobs=[B+s+'/'+g for s in sorted(os.listdir(B)) for g in sorted(os.listdir(B+s))]; fn=scribe
    else:
        L=json.load(open(W+'data/deepdarts_labels.json')); by=collections.defaultdict(list)
        L.sort(key=lambda e:(e['f'],int(re.findall(r'(\d+)\.',e['n'])[0])))
        for e in L: e['f']=e['f']+'/'+e['n']; by[e['f'].split('/')[0]].append(e)
        jobs=[v[i:i+90] for v in by.values() for i in range(0,len(v),90)]; fn=deep
    with Pool(n) as p, open(W+f'rect/{which}.jsonl','w') as fo:
        k=0
        for r in p.imap(fn,jobs,chunksize=2):
            for e in r: fo.write(json.dumps(e)+'\n'); k+=1
    print(which,k)
