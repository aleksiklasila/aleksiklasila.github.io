# home.py : the straight 768 px pictures (as prep.py makes) out of the wide ones, for the close-ups: rect/w/*.jpg, rect/w.jsonl
import json,cv2,numpy as np,os
W=__import__('os').environ['DARTS_WORK']+'/'; K=.4*768/172; os.makedirs(W+'rect/w',exist_ok=True); o=[]; L=[json.loads(l) for l in open(W+'wide.jsonl')]; keep=[]
for e in L:
    n=os.path.basename(e['f']); 
    if n in('a-0-1.jpg','a-0-3.jpg'): continue
    keep.append(e)
    if e['set'] not in('bull','a','b') or e['split']!='train': continue
    im=cv2.imread(W+e['f']); k=K/1.5; q=cv2.warpAffine(im,np.float64([[k,0,384-570*k],[0,k,384-570*k]]),(768,768),flags=cv2.INTER_CUBIC); cv2.imwrite(W+'rect/w/'+n,q,[1,94]); o.append(dict(f='w/'+n,set=e['set'],ses=e['set'],cam=0,tips=e['tips'],mm=1))
open(W+'rect/w.jsonl','w').write('\n'.join(map(json.dumps,o))); open(W+'wide.jsonl','w').write('\n'.join(map(json.dumps,keep))); print(len(o),len(keep))
