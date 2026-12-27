# rekey.py : the drawn games' answers again, from where the fields really are in the pictures (lay.py). The old ones stay as .json.old
import sys; exec(open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'gen.py')).read().split("if __name__=='__main__'")[0])
import json,os,shutil; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lay import move
B=W+'../clips/'
def names(p):
    o=[]
    for a in [(0,0)]+[(.8*np.cos(v),.8*np.sin(v)) for v in np.arange(0,6.28,.785)]:
        q=field(p+np.array(a)); o.append(q) if q not in o else 0
    return '|'.join(o)
def tags(p): f=field(p); return ('m' if f=='0' else 'w' if wire(p)<3 else '') if f in('0','25','Bull') else ('w' if wire(p)<3 else '')+('d' if NUM.index(int(f.strip('TD')))%2==0 else '')
for g in map(int,sys.argv[1:]) if len(sys.argv)>1 else range(2,13):
    if not os.path.exists(B+f'{g}.json.old'): shutil.copy(B+f'{g}.json',B+f'{g}.json.old')
    j=json.load(open(B+f'{g}.json.old')); k=json.load(open(B+f'{g}.pos')); n=0; i=0
    for T in j['truth']:
        for d in T:
            t,p=k['pos'][i]; i+=1; assert abs(t-d[0])<.02; q=move(k['lay'],[p])[0]; a=names(q)
            if a.split('|')[0]!=d[1].split('|')[0]: print(g,t,d[1],'->',a); n+=1
            d[1]=a; d[2]=tags(q)
    json.dump(j,open(B+f'{g}.json','w')); print(g,'changed',n,'of',i)
