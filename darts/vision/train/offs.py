# offs.py <tags> : how far from its true place each drawn dart was put, along the line of sight and across it; distance to the nearest wire for the wrong ones
import sys,glob,re,json,os,math
import numpy as np
W=__import__('os').environ['DARTS_WORK']+'/'; rows=[]
def lay(k,P):
    f=W+f'clips/{k}.pos'; j=json.load(open(f)) if os.path.exists(f) else {}
    if 'lay' not in j: return P
    a,b,tx,ty,c,d,g,h=j['lay']; X,Y=np.array(P,float).T; w=1+(g*X+h*Y)*1e-5; return np.stack([(X*(1+a/170)+b/170*Y+tx)/w,(Y*(1+c/170)+d/170*X+ty)/w],1).tolist()
for tag in sys.argv[1:]:
    for f in sorted(glob.glob(W+f'out/{tag}/*.log')):
        k=os.path.basename(f)[:-4]; tf=W+f'clips/{k}.tips.json'
        if not os.path.exists(tf): continue
        J=json.load(open(W+f'clips/{k}.json')); T=[x for q in J['truth'] for x in q]; tips=lay(k,json.load(open(tf))); az=math.radians(J['info']['az']); el=J['info']['el']
        last={}; first={}; t=0
        for l in open(f,errors='ignore'):
            m=re.match(r'\s+([0-9.]+) (ok|unsure|blocked) ',l)
            if m: t=float(m[1]); continue
            if l.startswith('  T '):
                for i,x,y in re.findall(r'(\d+)@(-?\d+),(-?\d+)',l): last[i]=(int(x),int(y)); first.setdefault(i,t)
        used=set()
        for i in last:
            c=[(math.dist(last[i],tips[j]),j) for j in range(len(T)) if -1.5<first[i]-T[j][0]<9 and j not in used]
            if not c: continue
            d,j=min(c)
            if d>25: continue
            used.add(j); e=np.array(last[i])-np.array(tips[j]); u=np.array([math.cos(az),math.sin(az)]); rows.append((k,j,T[j][1],T[j][2],d,float(e@u),float(e@np.array([-u[1],u[0]])),el,J['info']['size'],tips[j]))
        miss=[j for j in range(len(T)) if j not in used]
        if miss: print(k,'not matched:',[(T[j][0],T[j][1],[round(v) for v in tips[j]]) for j in miss])
d=np.array([r[4] for r in rows]); a=np.array([r[5] for r in rows]); b=np.array([r[6] for r in rows])
print(len(rows),'darts; distance: half within %.1f mm, 80%% %.1f, 90%% %.1f, 95%% %.1f'%tuple(np.percentile(d,[50,80,90,95])),'| towards the camera: mean %.2f, spread %.2f'%(np.median(a),np.median(abs(a-np.median(a)))),'| across: mean %.2f, spread %.2f'%(np.median(b),np.median(abs(b-np.median(b)))))
for lo,hi in((0,35),(35,50),(50,90)):
    q=[r for r in rows if lo<=r[7]<hi]
    if q: print('  camera',lo,'-',hi,'degrees above the board:',len(q),'half %.1f, 90%% %.1f, towards the camera %.2f'%(np.median([r[4] for r in q]),np.percentile([r[4] for r in q],90),np.median([r[5] for r in q])))
print('far off:'); [print('  ',r[0],r[2],r[3],'%.1f mm (%.1f towards the camera, %.1f across)'%(r[4],r[5],r[6])) for r in sorted(rows,key=lambda r:-r[4])[:16]]
# the board's share: what all darts of one game have in common
import collections
G=collections.defaultdict(list)
for r in rows:
    if r[4]<8: G[r[0]].append(r)
within=[];between=[]
print('game: darts, common shift, what is left')
for k,q in sorted(G.items(),key=lambda x:int(x[0])):
    e=np.array([[r[5],r[6]] for r in q]); m=np.median(e,0); within+=list(np.hypot(*(e-m).T)); between.append(np.hypot(*m)); 
    # turned or stretched as well: a straight-line fit of the error on the place
    P=np.array([[r[9][0]/170,r[9][1]/170,1] for r in q]); az=math.radians(json.load(open(W+f'clips/{k}.json'))['info']['az']); u=np.array([[math.cos(az),math.sin(az)],[-math.sin(az),math.cos(az)]]); xy=e@u
    c,res,_,_=np.linalg.lstsq(P,xy,rcond=None); left=xy-P@c
    print('  ',k,len(q),'%.2f mm'%between[-1],'median left %.2f (was %.2f), after a fit %.2f'%(np.median(np.hypot(*(e-m).T)),np.median([r[4] for r in q]),np.median(np.hypot(*left.T))*math.sqrt(len(q)/max(1,len(q)-3))))
print('all: median error %.2f, common shift median %.2f, left after taking it away %.2f'%(np.median([r[4] for r in rows]),np.median(between),np.median(within)))
