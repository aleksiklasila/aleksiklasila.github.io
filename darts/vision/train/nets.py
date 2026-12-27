import torch,torch.nn as nn,torch.nn.functional as F
def cb(i,o,s=1,d=1,g=1): return nn.Sequential(nn.Conv2d(i,o,3,s,d,d,g,bias=False),nn.BatchNorm2d(o),nn.ReLU(inplace=True))
class Res(nn.Module):
    def __init__(s,c,d=1): super().__init__(); s.f=cb(c,c,1,d)
    def forward(s,x): return x+s.f(x)
class IR(nn.Module): # thin - wide - thin, cheap on phones
    def __init__(s,c,e=3,d=1): super().__init__(); s.f=nn.Sequential(nn.Conv2d(c,c*e,1,bias=False),nn.BatchNorm2d(c*e),nn.ReLU(inplace=True),nn.Conv2d(c*e,c*e,5,1,2*d,d,c*e,bias=False),nn.BatchNorm2d(c*e),nn.ReLU(inplace=True),nn.Conv2d(c*e,c,1,bias=False),nn.BatchNorm2d(c))
    def forward(s,x): return x+s.f(x)
class Att(nn.Module): # every place looks at every other one (at the lowest size)
    def __init__(s,c,h=4,n=9): super().__init__(); s.n=nn.LayerNorm(c); s.q=nn.Linear(c,3*c); s.o=nn.Linear(c,c); s.h=h; s.m=nn.Sequential(nn.LayerNorm(c),nn.Linear(c,2*c),nn.GELU(),nn.Linear(2*c,c)); s.p=nn.Parameter(torch.zeros(1,n*n,c))
    def forward(s,x):
        b,c,h,w=x.shape; y=x.flatten(2).transpose(1,2)+s.p; z=s.n(y); q,k,v=s.q(z).reshape(b,h*w,3,s.h,c//s.h).permute(2,0,3,1,4); a=(q@k.transpose(-1,-2)*(c//s.h)**-.5).softmax(-1); y=y+s.o((a@v).transpose(1,2).reshape(b,h*w,c)); y=y+s.m(y); return y.transpose(1,2).reshape(b,c,h,w)
class Close(nn.Module):
    """144 px, before and now -> 72x72 places + 'none'. kind: conv | mix (attention at 9x9) | light (inverted blocks) | twin (same first layers for both pictures)"""
    def __init__(s,kind='conv',w=(20,32,56,80,96),diff=True):
        super().__init__(); s.kind=kind; s.diff=diff; a,b,c,d,e=w; i=9 if diff else 6
        if kind=='twin': s.stem=cb(3,a,2); s.t2=cb(a,b,2); s.j1=nn.Conv2d(3*a,a,1); s.j2=nn.Conv2d(3*b,b,1)
        else: s.stem=cb(i,a,2); s.t2=cb(a,b,2)
        R=IR if kind=='light' else Res
        s.r1=nn.Sequential(Res(a)); s.r2=nn.Sequential(R(b),R(b)); s.d3=nn.Sequential(cb(b,c,2),R(c),R(c)); s.d4=nn.Sequential(cb(c,d,2),R(d),R(d)); s.d5=nn.Sequential(nn.Conv2d(d,e,1),Att(e),Att(e)) if kind=='mix' else nn.Sequential(cb(d,e,1),Res(e,2),Res(e,3))
        u=40; s.l=nn.ModuleList([nn.Conv2d(q,u,1) for q in(a,b,c,e)]); s.u=nn.ModuleList([Res(u) for _ in range(3)]); s.h=nn.Sequential(cb(u,32),nn.Conv2d(32,1,1)); s.none=nn.Sequential(nn.Linear(e+u,48),nn.ReLU(),nn.Linear(48,1))
    def forward(s,x): # x: before, now, 0..1 each (square root of light)
        A,B=x[:,:3],x[:,3:]; m=x.mean((1,2,3),keepdim=True); q=((x-m)**2).mean((1,2,3),keepdim=True).add(1e-3).sqrt()
        if s.kind=='twin':
            p,n=s.stem((A-m)/q),s.stem((B-m)/q); x1=s.j1(torch.cat([p,n,(n-p).abs()],1)); p,n=s.t2(p),s.t2(n); x1=s.r1(x1); x2=s.r2(s.j2(torch.cat([p,n,(n-p).abs()],1)))
        else:
            z=torch.cat([(x-m)/q,(B-A)*4],1) if s.diff else (x-m)/q; x1=s.r1(s.stem(z)); x2=s.r2(s.t2(x1))
        x3=s.d3(x2); x4=s.d5(s.d4(x3)); y=s.l[3](x4)
        for k,v in((2,x3),(1,x2),(0,x1)): y=s.u[k](F.interpolate(y,scale_factor=2,mode='nearest')+s.l[k](v))
        h=s.h(y).flatten(1); return torch.cat([h,s.none(torch.cat([x4.mean((2,3)),y.amax((2,3))],1))],1)
