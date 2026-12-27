# export.py <net.pt> <out.onnx> : the close-up net for the app: RGB 0..1 in, logits out
import sys,torch,numpy as np; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from nets import Close; import onnxruntime as ort
class App(torch.nn.Module):
    def __init__(s,n): super().__init__(); s.n=n
    def forward(s,x): return s.n(torch.sqrt(x[:,[2,1,0,5,4,3]].clamp(min=0)))
d=torch.load(sys.argv[1],weights_only=True); n=Close(d['kind'],**d.get('kw',{})); n.load_state_dict(d['ema']); m=App(n).eval(); x=torch.rand(1,6,144,144)
torch.onnx.export(m,x,sys.argv[2],input_names=['pair'],output_names=['logits'],opset_version=17,dynamo=False); a=ort.InferenceSession(sys.argv[2]).run(None,{'pair':x.numpy()})[0]
with torch.no_grad(): print('max diff',np.abs(a-m(x).numpy()).max())
import time,os; o=ort.SessionOptions(); o.intra_op_num_threads=1; s=ort.InferenceSession(sys.argv[2],o); t=time.time(); [s.run(None,{'pair':x.numpy()}) for _ in range(20)]; print('ms',(time.time()-t)*50,os.path.getsize(sys.argv[2])//1024,'kB')
