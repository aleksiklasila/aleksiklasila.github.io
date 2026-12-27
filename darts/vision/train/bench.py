# bench.py [net.pt|-] [global.onnx] [n]: right field in one look, for the app's way (global net + closer looks) and with the close-up net after it
import sys,os; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); import numpy as np,cv2,pickle,glob,onnxruntime as ort,torch
from board import field,wire,NUM; W=__import__('os').environ['DARTS_WORK']+'/'; S=384; K1=.4*S/172; K2=2*K1; cv2.setNumThreads(1); torch.set_num_threads(2)
def rel(o,t): return np.array(o)
class Global:
    def __init__(s,f): o=ort.SessionOptions(); o.intra_op_num_threads=2; o.log_severity_level=3; s.s=ort.InferenceSession(f,o)
    def maps(s,now,before): x=np.concatenate([now,before],2)[...,[2,1,0,5,4,3]].astype(np.float32).transpose(2,0,1)[None]/255; return s.s.run(None,{'image':x})[0][0]
def peak(m):
    y,x=np.unravel_index(m.argmax(),m.shape); v=lambda a,b:np.log(max(1e-6,m[min(95,max(0,b)),min(95,max(0,a))])); f=lambda a,b,c:0 if a+c-2*b>-1e-9 else np.clip(.5*(a-c)/(a-2*b+c),-.5,.5); return np.array([(x+f(v(x-1,y),v(x,y),v(x+1,y)))*4+1.5,(y+f(v(x,y-1),v(x,y),v(x,y+1)))*4+1.5]),float(m[y,x])
def closer(G,now2,bef,t,k): # as in the worker: enlarged; the picture before only as fine as it is kept (384)
    c=(S-1)/2; n=cv2.warpAffine(now2,np.float64([[k/2*1.,0,c-(2*t[0]+.5)*k/2],[0,k/2*1.,c-(2*t[1]+.5)*k/2]]),(S,S)); b=cv2.warpAffine(bef,np.float64([[k,0,c-t[0]*k],[0,k,c-t[1]*k]]),(S,S)); m=G.maps(n,b)[4]; r=int(np.ceil(2*k))+1; q=np.zeros_like(m); q[48-r:48+r,48-r:48+r]=m[48-r:48+r,48-r:48+r]; p,v=peak(q); return None if v<.3 else (p-c)/k+t
def main():
    netf=sys.argv[1] if len(sys.argv)>1 else '-'; gf=sys.argv[2] if len(sys.argv)>2 else W+'base/vision/darts.onnx'; N=int(sys.argv[3]) if len(sys.argv)>3 else 10**6; G=Global(gf); net=None
    if netf!='-':
        sys.argv=['x','b','mix','0']; import train as T; from nets import Close; d=torch.load(netf,weights_only=True); net=Close(d['kind'],**d.get('kw',{})); net.load_state_dict(d['ema']); net.eval()
    tot=[]
    for f in sorted(glob.glob(W+'bench/*.pkl')):
        R=[]
        for a,b,t,old,info in pickle.load(open(f,'rb'))[:N]:
            A,B=[cv2.imdecode(np.frombuffer(z,np.uint8),1) for z in(a,b)]; a1,b1=[cv2.resize(z,(S,S),interpolation=cv2.INTER_AREA) for z in(A,B)]; m=G.maps(b1,a1)[4]; p,s=peak(m); looks=[p]+[q for k in(1.,1.3,1.6) if (q:=closer(G,B,a1,p,k)) is not None]; c=np.median(looks,0); mm=lambda q:(np.asarray(q)-191.75)/K1
            t=np.array(t); F=field(t); w=wire(t); near=lambda q:field(q)==F or w<.7 and np.linalg.norm(q-t)<2.5; row=dict(w=w,seen=s>.5,g=near(mm(p)),c=near(mm(c)),dg=np.linalg.norm(mm(p)-t),dc=np.linalg.norm(mm(c)-t),out=F=='0'); dark=F not in('0','25','Bull') and F[0] not in 'TD' and NUM.index(int(F))%2==0
            row['dark']=dark
            if net is not None:
                q=2*c+.5; pr=None; done=[]
                for it in range(2): # around the guess, then once more around what it found
                    M=np.float64([[1,0,71.5-q[0]],[0,1,71.5-q[1]]]); x=np.sqrt(np.concatenate([cv2.warpAffine(z,M,(144,144),borderMode=cv2.BORDER_REPLICATE) for z in(A,B)],2).astype(np.float32)/255)
                    with torch.no_grad(): o=net(torch.from_numpy(x.transpose(2,0,1)[None])).float()
                    z,sn=T.peak(o); q=z[0].numpy()-71.5+q; 
                e=(q-384)/K2; row.update(n=near(e),dn=np.linalg.norm(e-t),ns=float(sn))
            R.append(row)
        k=os.path.basename(f)[:-4]; show(k,R); tot+=[dict(r,k=k) for r in R]
    show('ALL',tot); show('  dark field',[r for r in tot if r['dark']]); show('  dark, wire<4',[r for r in tot if r['dark'] and r['w']<4]); show('  wire<3',[r for r in tot if r['w']<3]); show('  outside',[r for r in tot if r['out']]); return tot
def show(k,R):
    if not R: return
    f=lambda q:np.mean([r[q] for r in R])*100; s=f"{k:16} n {len(R):4} global {f('g'):5.1f}% (med {np.median([r['dg'] for r in R]):.1f} mm) app {f('c'):5.1f}% (med {np.median([r['dc'] for r in R]):.1f} mm, >12 mm {np.mean([r['dc']>12 for r in R])*100:.0f}%)"
    if 'n' in R[0]: s+=f" NEW {f('n'):5.1f}% (med {np.median([r['dn'] for r in R]):.1f} mm, >12 mm {np.mean([r['dn']>12 for r in R])*100:.0f}%)"
    print(s,flush=True)
if __name__=='__main__': main()
