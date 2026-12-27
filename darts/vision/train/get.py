# Fetches files of the open datasets one by one, the most useful first; can be run again.
import json, os, random, sys, threading, time, queue, collections
import requests
W=__import__('os').environ['DARTS_WORK']+'/data/'
def listing(repo):
    p=W+repo.replace('/','_')+'.json'
    if not os.path.exists(p):
        r=requests.get(f'https://huggingface.co/api/datasets/{repo}',timeout=60); r.raise_for_status(); open(p,'w').write(r.text)
    return [s['rfilename'] for s in json.load(open(p))['siblings']]
jobs=[('newt0nDE/bullseyebot','data.zip')]
ds=listing('geforcefan/dartscribe'); th=[f for f in ds if f.startswith('throws/')]; bo=[f for f in ds if f.startswith('boards/')]
g=collections.defaultdict(list)
for f in th: g['/'.join(f.split('/')[:3])].append(f)
keys=sorted(g); random.Random(1).shuffle(keys)
dd=[f for f in listing('bhabha-kapil/Dartboard-Detection-Dataset') if f.startswith('images/')]
d2=[f for f in dd if '/d2_' in f]; d1=[f for f in dd if '/d1_' in f]
n1=int(sys.argv[1]) if len(sys.argv)>1 else 3000
by=collections.defaultdict(list)
for f in sorted(d1): by[f.split('/')[-2]].append(f)
# runs of 12 photos in a row, so that a dart has its picture from before
pick=[]; rnd=random.Random(2)
runs=[(k,i) for k,v in by.items() for i in range(0,len(v),12)]; rnd.shuffle(runs)
for k,i in runs: pick+=by[k][i:i+12]
jobs+= [('geforcefan/dartscribe',f) for k in keys for f in g[k]]+[('bhabha-kapil/Dartboard-Detection-Dataset',f) for f in d2]+[('geforcefan/dartscribe',f) for f in bo]+[('bhabha-kapil/Dartboard-Detection-Dataset',f) for f in pick[:n1]]
dirs={'newt0nDE/bullseyebot':'bullseyebot','geforcefan/dartscribe':'dartscribe','bhabha-kapil/Dartboard-Detection-Dataset':'deepdarts'}
q=queue.Queue(); [q.put(j) for j in jobs]; done=[0,0,0]; stop=[0]
def work():
    s=requests.Session()
    while True:
        try: repo,f=q.get_nowait()
        except queue.Empty: return
        out=W+dirs[repo]+'/'+f
        if os.path.exists(out): done[0]+=1; continue
        for t in range(40):
            if stop[0]>time.time(): time.sleep(stop[0]-time.time()+random.random()*3)
            try:
                r=s.get(f'https://huggingface.co/datasets/{repo}/resolve/main/{f}',timeout=90)
                if r.status_code==429 or r.status_code>=500: stop[0]=time.time()+30; done[2]+=1; continue
                r.raise_for_status(); os.makedirs(os.path.dirname(out),exist_ok=True); open(out+'.part','wb').write(r.content); os.rename(out+'.part',out); done[0]+=1; done[1]+=len(r.content); break
            except Exception as e: print(type(e).__name__,str(e)[:120],f,flush=True); time.sleep(5)
ts=[threading.Thread(target=work) for _ in range(12)]; [t.start() for t in ts]
while any(t.is_alive() for t in ts): time.sleep(20); print(time.strftime('%H:%M:%S'),done,len(jobs),flush=True)
