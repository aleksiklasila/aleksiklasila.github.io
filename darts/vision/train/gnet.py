import torch,torch.nn as nn,torch.nn.functional as F,onnx,numpy as np
from onnx import numpy_helper as nh
class R(nn.Module):
    def __init__(s,c): super().__init__(); s.c=nn.Conv2d(c,c,3,1,1)
    def forward(s,x): return x+F.relu(s.c(x))
class GNet(nn.Module): # the first net, as in darts.onnx
    def __init__(s,w=(16,32,64,96,128),n=(1,2,2,2),u=48):
        super().__init__(); s.mean=nn.Parameter(torch.tensor(0.),False); s.scale=nn.Parameter(torch.tensor(1.),False); s.A=nn.Conv2d(3,w[0],3,2,1); s.B=nn.Conv2d(3,w[0],3,2,1,bias=False)
        s.d=nn.ModuleList([nn.ModuleList([nn.Conv2d(w[i],w[i+1],3,2,1)]+[R(w[i+1]) for _ in range(n[i])]) for i in range(4)]); s.l=nn.ModuleList([nn.Conv2d(w[i+1],u,1) for i in range(4)]); s.u=nn.ModuleList([R(u) for _ in range(3)]); s.h=R(u); s.o=nn.Conv2d(u,6,1)
    def forward(s,x):
        x=(x-s.mean)*s.scale; y=F.relu(s.A(x[:,:3])+s.B(x[:,3:])); f=[]
        for d in s.d:
            y=F.relu(d[0](y))
            for m in d[1:]: y=m(y)
            f.append(y)
        y=s.l[3](f[3])
        for i in(2,1,0): y=s.u[i](F.interpolate(y,scale_factor=2,mode='nearest')+s.l[i](f[i]))
        return s.o(s.h(y)) # logits
def load(path):
    g=onnx.load(path).graph; I={i.name:torch.from_numpy(nh.to_array(i).copy()) for i in g.initializer}; n=GNet(); P={}
    c={k:v for k,v in I.items() if k.startswith('n/Constant')}; ks=sorted(c); n.mean.data=c[ks[0]].float().reshape(()) if 'n/Constant.value' in c else n.mean; n.mean.data=c['n/Constant.value'].float().reshape(()); n.scale.data=c['n/Constant_1.value'].float().reshape(())
    P['A.weight']=I['WA']; P['A.bias']=I['n/stem/f/f/0/Conv.bias']; P['B.weight']=I['WB']
    for i in range(4):
        for j in range(len(n.d[i])):
            q=f'n/d/{i}/d/{i}/{j}/f/f/0/Conv.'; t=f'd.{i}.{j}.' if j==0 else f'd.{i}.{j}.c.'; P[t+'weight']=I[q+'weight']; P[t+'bias']=I[q+'bias']
        P[f'l.{i}.weight']=I[f'n/l/{i}/Conv.weight']; P[f'l.{i}.bias']=I[f'n/l/{i}/Conv.bias']
    for i in range(3): P[f'u.{i}.c.weight']=I[f'n/u/{i}/f/f/0/Conv.weight']; P[f'u.{i}.c.bias']=I[f'n/u/{i}/f/f/0/Conv.bias']
    P['h.c.weight']=I['n/h/h/0/f/f/0/Conv.weight']; P['h.c.bias']=I['n/h/h/0/f/f/0/Conv.bias']; P['o.weight']=I['n/h/h/1/Conv.weight']; P['o.bias']=I['n/h/h/1/Conv.bias']; m=n.load_state_dict(P,strict=False); assert set(m.missing_keys)=={'mean','scale'},m; return n
class Out(nn.Module):
    def __init__(s,n): super().__init__(); s.n=n
    def forward(s,x): return torch.sigmoid(s.n(x))
def export(net,path): torch.onnx.export(Out(net).eval(),torch.zeros(1,6,384,384),path,input_names=['image'],output_names=['maps'],opset_version=17,dynamo=False)
if __name__=='__main__':
    import onnxruntime as ort; p=__import__('os').environ['DARTS_WORK']+'/base/vision/darts.onnx'; n=load(p); x=np.random.rand(1,6,384,384).astype(np.float32); a=ort.InferenceSession(p).run(None,{'image':x})[0]
    with torch.no_grad(): b=torch.sigmoid(n(torch.from_numpy(x))).numpy()
    print('mean',float(n.mean),float(n.scale),'max diff',np.abs(a-b).max())
