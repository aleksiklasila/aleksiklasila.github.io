# err.py <tag> : how far each dart's last look is from the truth: the tip in the picture, and the board under it
import json,re,sys,glob,os,numpy as np,cv2; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lay import move
W=__import__('os').environ['DARTS_WORK']+'/'; tag=sys.argv[1]; rows=[]; first=[]
for f in sorted(glob.glob(W+f'out/{tag}/*.log')):
    g=os.path.basename(f)[:-4]
    if not os.path.exists(W+f'clips/{g}.pos'): continue
    j=json.load(open(W+f'clips/{g}.pos')); Hi=np.linalg.inv(np.array(j['H'])); P=move(j['lay'],[p for _,p in j['pos']]); box=None; last={}
    def close(v):
        q=Hi@np.array([v[2],v[3],1]); q=move(j['lay'],[q[:2]/q[2]])[0]; d=np.hypot(*(P-q).T); i=d.argmin(); rows.append((g,v,(P[i],q-P[i],np.array(v[4:6])-q,np.array(v[6:8])-q) if d[i]<12 else None))
    for l in open(f):
        m=re.search(r'@B (\S+) (\S+) (\S+) (\S+)',l)
        if m: box=list(map(float,m.groups())); continue
        m=re.search(r'@@ '+' '.join([r'(\S+)']*9),l)
        if m:
            v=list(map(float,m.groups())); v[2]=v[2]/box[2]+box[0]; v[3]=v[3]/box[3]+box[1]; k=int(v[0])
            if k in last and last[k][1]>=v[1]: close(last.pop(k))
            last[k]=v
    for v in last.values(): close(v)
ok=[r for r in rows if r[2] is not None]; print(tag,'darts',len(ok),'nowhere near a dart',len(rows)-len(ok))
for g in sorted({r[0] for r in ok}):
    o=[r[2] for r in ok if r[0]==g]; t=np.array([x[1] for x in o]); b=np.array([x[2] for x in o]); c=np.array([x[3] for x in o]); h=lambda z:np.median(np.hypot(*z.T))
    print(g,len(o),'tip off %.2f (mean %.2f %.2f)'%(h(t),*t.mean(0)),'board off %.2f (mean %.2f %.2f)'%(h(b),*b.mean(0)),'after offAt %.2f'%h(c),'all: %.2f -> %.2f'%(h(t+b),h(t+c)))
t=np.array([x[2][1] for x in ok]); b=np.array([x[2][2] for x in ok]); c=np.array([x[2][3] for x in ok])
for n,z in(('tip',t),('board',b),('board after offAt',c),('all',t+b),('all after offAt',t+c)): d=np.hypot(*z.T); print('%-18s median %.2f  90%% %.2f  over 2 mm %.0f%%'%(n,np.median(d),np.quantile(d,.9),100*(d>2).mean()))
