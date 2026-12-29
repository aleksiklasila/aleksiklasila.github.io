# evturn.py <shard> <net.pt>... : by kind of pair: tips found within 4 mm and sure, tips far off, tips seen where there is none
import sys,pickle,collections; sys.argv,A=[sys.argv[0],'x','mix','0'],sys.argv[1:]
import os; os.environ.setdefault('TH','1')
import torch,numpy as np
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'train.py')).read(); cut=src.index("def evaluate("); exec(src[:cut])
S=pickle.load(open(W+A[0],'rb')); r=np.random.default_rng(1); MM=1/1.786
for f in A[1:]:
    q=torch.load(W+f,map_location='cpu',weights_only=True); net=Close(q['kind'],**q.get('kw',{})); net.load_state_dict(q['ema'])
    net.eval(); out=collections.defaultdict(list)
    with torch.no_grad():
        for i in range(0,len(S),32):
            b=S[i:i+32]; z=[one(s,r,False) for s in b]; o=net(torch.stack([q[0] for q in z])).float(); p,s=peak(o)
            for q,pp,ss,a in zip(z,p,s,b): out[a[3].replace('real-turn','photo')].append((float(q[1][0])>=0,float(torch.dist(pp,q[1]))*MM if q[1][0]>=0 else 0,float(ss)))
    print(f)
    for k,v in [*sorted(out.items()),('all',sum(out.values(),[]))]:
        tt=[x for x in v if x[0]]; nn=[x for x in v if not x[0]]; print('  %-20s %5d tips: sure and within 4 mm %.1f%%, within 4 mm %.1f%%, far off and sure %.1f%% | none %4d: a tip seen %.1f%%'%(k,len(tt),100*np.mean([x[1]<4 and x[2]>.9 for x in tt]),100*np.mean([x[1]<4 for x in tt]),100*np.mean([x[1]>=6 and x[2]>.9 for x in tt]),len(nn),100*np.mean([x[2]>.5 for x in nn]) if nn else 0))
