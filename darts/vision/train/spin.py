# spin.py <a|b> <k> [from] [seconds] : the recording with the inside of the board turned by 2k fields: real darts in fields where they never landed. For testing only, never published.
# Cut in the black between the wires and the numbers, 185 to 194 mm from the middle. The numbers and the wall stay; what a dart covers of them is turned along with it.
import sys,cv2,json,subprocess,numpy as np; cv2.setNumThreads(1)
W=__import__('os').environ['DARTS_WORK']+'/'; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from board import CAL
v,k=sys.argv[1],int(sys.argv[2]); t0=float(sys.argv[3]) if len(sys.argv)>3 else 0; dur=float(sys.argv[4]) if len(sys.argv)>4 else 1e9; test=len(sys.argv)>4
Hs=json.load(open(W+f'video/{v}-H.json')); cal=[json.loads(l)['cal'] for l in open(W+'video/cal.jsonl')]['ab'.index(v)]; H0=cv2.getPerspectiveTransform(np.float32(CAL),np.float32(cal)); ref=cv2.imread(W+f'video/{v}-ref.png')
have=[i for i,h in enumerate(Hs) if h is not None]; near=[min(have,key=lambda j:abs(j-i)) for i in range(len(Hs))]
O=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5]
def name(n):
    p=n[0] if n[0] in 'TD' and n[1:].isdigit() else ''; q=n[len(p):]; return p+str(O[(O.index(int(q))+2*k)%20]) if q.isdigit() and int(q) in O and q not in('0','25') else n
T=[[[t,'|'.join(name(x) for x in n.split('|')),c] for t,n,c in r] for r in json.load(open(W+'video/truth.json'))[v]]; out=W+f'video/s-{v}{k:+d}'
json.dump(dict(truth=T),open(out+'.json','w'))
cap=cv2.VideoCapture(W+f'video/{v}.mp4'); fps=cap.get(cv2.CAP_PROP_FPS); a=k*np.pi/5; R=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1.]]); yy,xx=np.mgrid[0:1280,0:720].astype(np.float32); S=(720,1280)
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280','-r','15','-i','-','-c:v','libx264','-threads','1','-preset','veryfast','-crf','20',out+('-test' if test else '')+'.mp4'],stdin=subprocess.PIPE)
n=0; made=0; keep=(-1,None)
while True:
    ok=cap.grab()
    if not ok: break
    t=n/fps; n+=1
    if t<t0 or t<made/15+t0: continue
    if t>t0+dur: break
    ok,f=cap.retrieve(); made+=1
    if f.shape[0]!=1280: f=cv2.rotate(f,cv2.ROTATE_90_CLOCKWISE)
    j=near[min(len(near)-1,int(round(t*10)))]
    if keep[0]!=j:
        H=np.array(Hs[j]); B=np.linalg.inv(H0)@H; M=np.linalg.inv(B)@R@B; w=B[2,0]*xx+B[2,1]*yy+B[2,2]; r=np.hypot((B[0,0]*xx+B[0,1]*yy+B[0,2])/w,(B[1,0]*xx+B[1,1]*yy+B[1,2])/w); r[w<=0]=999 if (w>0).any() else r[w<=0]
        E=cv2.warpPerspective(ref,np.linalg.inv(H),S,flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); ys,xs=np.where(r<360); X0,X1,Y0,Y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; box=(slice(Y0,Y1),slice(X0,X1)); r=r[box]; E=E[box]; sh=np.array([[1,0,X0],[0,1,Y0],[0,0,1.]]); M=np.linalg.inv(sh)@M@sh; IN=np.clip((190-r)/1.0,0,1)[...,None]; RING=(r>=189)&(r<330); BD=r<325; NEAR=r<230; keep=(j,None)
    full=f; f=f[box]; Z=(X1-X0,Y1-Y0)
    g=np.array([np.median(f[...,c][NEAR][::37].astype(float)+1)/np.median(E[...,c][NEAR][::37].astype(float)+1) for c in range(3)]); e=np.clip(E*g,0,255)
    # what is neither brighter nor darker than anything within three pixels of it on the empty board: the picture is not laid on it exactly
    e8=e.astype(np.float32); fb=cv2.blur(f.astype(np.float32),(3,3)); K=np.ones((7,7),np.uint8); d=np.maximum(0,np.maximum(fb-cv2.dilate(e8,K),cv2.erode(e8,K)-fb)).sum(2); m=(d>24)&NEAR
    # a red flight on a white number is neither: its colour tells it, and further out on the wall only that
    ch=lambda q:np.stack([q[...,2]-q[...,1],q[...,0]-q[...,1]],2); ce,cf=ch(cv2.blur(e8,(3,3))),ch(fb); dc=np.maximum(0,np.maximum(cf-cv2.dilate(ce,K),cv2.erode(ce,K)-cf)).sum(2); m=(m|((dc>16)&NEAR)|((dc>45)&BD)).astype(np.uint8)
    n_,lab,st,_=cv2.connectedComponentsWithStats(cv2.dilate(m,np.ones((5,5),np.uint8)),connectivity=8); big=np.zeros(n_,np.uint8); big[1:]=st[1:,4]>120; m=m&big[lab]; m=cv2.dilate(m,np.ones((3,3),np.uint8)); share=m[NEAR].mean()
    turned=cv2.warpPerspective(f,M,Z,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    o=f.astype(np.float32)
    if share<.13: # nobody in front
        L=cv2.GaussianBlur(cv2.dilate(m,np.ones((7,7),np.uint8)).astype(np.float32),(0,0),1.5)[...,None]; mt=cv2.warpPerspective(m,M,Z,flags=cv2.INTER_LINEAR); LT=cv2.GaussianBlur(cv2.dilate(mt,np.ones((5,5),np.uint8)).astype(np.float32),(0,0),1.2)[...,None]; q=RING[...,None]
        o=np.where(q,o*(1-L)+e.astype(np.float32)*L,o); o=np.where(q,o*(1-LT)+turned*LT,o)
    o=o*(1-IN)+turned*IN
    full=full.copy(); full[box]=np.clip(o,0,255).astype(np.uint8); ff.stdin.write(full.tobytes())
ff.stdin.close(); ff.wait(); print(out,made,'frames',T[0],flush=True)
