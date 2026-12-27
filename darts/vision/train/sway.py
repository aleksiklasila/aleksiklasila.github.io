# sway.py <in.mp4> <out.mp4> <px> <seed> : the same video from a phone that is held in a hand or leans on something: slides, turns and shakes, now and then a push
import cv2,numpy as np,subprocess,sys
a,b,px,seed=sys.argv[1],sys.argv[2],float(sys.argv[3]),int(sys.argv[4]); r=np.random.default_rng(seed); c=cv2.VideoCapture(a); F=c.get(5); W,H=int(c.get(3)),int(c.get(4)); n=int(c.get(7)); ph=r.uniform(0,6.28,12); f=r.uniform(.6,1.6,12)
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H}','-r',str(F),'-i','-','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',b],stdin=subprocess.PIPE); push=np.cumsum((r.random(n)<1/(F*25))[:,None]*r.normal(0,px*.8,(n,2)),0); push=cv2.GaussianBlur(push,(1,0),sigmaX=.1,sigmaY=F*.12) if n>9 else push
for i in range(n):
    ok,im=c.read()
    if not ok: break
    t=i/F; s=lambda k:np.sin(t*f[k]*.6+ph[k])+.5*np.sin(t*f[k]*1.7+ph[k+1]); d=np.array([s(0),s(2)])*px+push[i]; z=1+.012*s(4)*px/12; th=np.radians(.5*s(6)*px/12); g=np.array([s(8),s(10)])*1.5e-5*px/12; C=np.array([[1,0,W/2],[0,1,H/2],[0,0,1.]]); M=C@np.array([[z*np.cos(th),-z*np.sin(th),d[0]],[z*np.sin(th),z*np.cos(th),d[1]],[g[0],g[1],1]])@np.linalg.inv(C)
    ff.stdin.write(cv2.warpPerspective(im,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).tobytes())
ff.stdin.close(); ff.wait()
