// Checks what is made of the words, without any sound: node darts/speech/test.js [mistakes to show of each kind]
// First every score and thousands of rounds put into words by rule, then free talk written by hand.
const I = require('../speech-intent.js'), SHOW = Number(process.argv[2] || 0);
const pick=(r,a)=>a[Math.floor(r()*a.length)];
const rng=(s)=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const E1=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const ET=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
const en=(n,st=0)=>n<20?E1[n]:n<100?ET[n/10|0]+(n%10?' '+E1[n%10]:''):st===1?(n===100?'one hundred':'one hundred '+en(n-100)):st===2&&n>=110?'one '+en(n-100):st===3?(n===100?'a hundred':'a hundred and '+en(n-100)):n===100?'one hundred':'one hundred and '+en(n-100);
const F1=['nolla','yksi','kaksi','kolme','neljä','viisi','kuusi','seitsemän','kahdeksan','yhdeksän','kymmenen'];
const FC=['nolla','yks','kaks','kolme','neljä','viis','kuus','seittemän','kaheksan','yheksän','kymmenen'];
const FT=['','','kaks','kol','nel','viis','kuus','seit','kaheksan','yheksän'];
const fi=(n,c=0)=>{const O=c?FC:F1;if(n<=10)return O[n];if(n<20)return O[n-10]+(c?'toist':'toista');if(n<100)return (c?FT[n/10|0]+'kyt':F1[n/10|0]+'kymmentä')+(n%10?O[n%10]:'');return 'sata'+(n>100?(c===2?' ':'')+fi(n-100,c):'')};
const FN=[null,'ykkönen','kakkonen','kolmonen','nelonen','vitonen','kutonen','seiska','kasi','ysi','kymppi'];
const FA=[null,'ykkösen','kakkosen','kolmosen','nelosen','vitosen','kutosen','seiskan','kasin','ysin','kympin'];
const bad=[163,166,169,172,173,175,176,178,179];

const base={sums:true,x01:true,score:501,typed:false,parts:null,thrown:0};
const sum=ds=>ds.reduce((a,d)=>a+d[0]*d[1],0);
const res={};
function t(cat,text,want,ctx=base){const r=I.understand([{text,p:1}],ctx),b=r[0];let ok=false;const got=b?JSON.stringify(b.action):'-';
 if(b){const a=b.action;if(want.total!==undefined)ok=(a.do==='total'?a.total:a.do==='darts'?a.darts.reduce((s,d)=>s+d.val*d.mult,0):null)===want.total;
 else if(want.darts)ok=a.do==='darts'&&JSON.stringify(a.darts.map(d=>[d.val,d.mult]))===JSON.stringify(want.darts);else ok=a.do===want.do;}
 const sure=b&&b.p>=0.6&&b.heard>=0.4;const R=res[cat]=res[cat]||{n:0,ok:0,sure:0,wrong:0,bad:[]};R.n++;if(ok)R.ok++;if(ok&&sure)R.sure++;if(!ok&&sure)R.wrong++;if(!ok||!sure)R.bad.push(`${ok?'~':'X'}${sure?'!':''} ${text} → ${got} ${b?b.p.toFixed(2):''}`);}
for(let n=0;n<=180;n++){if(bad.includes(n))continue;for(const s of [0,1,2,3])t('en total s'+s,en(n,s),{total:n});t('en digits',''+n,{total:n});t('en scored','I scored '+en(n)+'.',{total:n});
 for(const c of [0,1,2])t('fi total c'+c,fi(n,c),{total:n});t('fi digits','Sain '+n+'.',{total:n});t('fi yht','yhteensä '+fi(n,1),{total:n});}
const r=rng(7);
const F=()=>{const v=1+Math.floor(r()*20);return [v,pick(r,[1,1,1,1,2,3,3])]};
const enD=(d)=>d[0]===0?pick(r,['miss','a miss','missed']):d[0]===50?'bullseye':d[0]===25?pick(r,['outer bull','twenty five','single bull']):d[1]===1?pick(r,['','','single ','a '])+en(d[0]):pick(r,d[1]===3?['triple ','treble ']:['double '])+en(d[0]);
const fiD=(d,k)=>d[0]===0?pick(r,['huti','ohi']):d[0]===50?pick(r,['bulli','napakymppi','bullseye']):d[0]===25?pick(r,['ulkobulli']):(d[1]===3?'tripla ':d[1]===2?'tupla ':'')+(d[0]<=10&&r()<.4?FN[d[0]]:fi(d[0],k));
for(let i=0;i<1500;i++){const D=[F(),F(),F()];for(let k=0;k<3;k++){const x=r();if(x<.08)D[k]=[0,1];else if(x<.11)D[k]=[50,1];else if(x<.14)D[k]=[25,1];}
 const w={total:sum(D)},j=(a,s,l)=>a.slice(0,-1).join(s)+l+a[a.length-1];
 t('en darts ,',j(D.map(enD),', ',', '),w);t('en darts and',j(D.map(enD),', ',' and '),w);t('en darts then',j(D.map(enD),' then ',' and then '),w);t('en darts bare',j(D.map(enD),' ',' '),w);
 const c=r()<.5?0:1;t('fi darts ,',j(D.map(d=>fiD(d,c)),', ',', '),w);t('fi darts ja',j(D.map(d=>fiD(d,c)),', ',' ja '),w);t('fi darts sit',j(D.map(d=>fiD(d,c)),' sit ',' ja sit '),w);t('fi darts bare',j(D.map(d=>fiD(d,c)),' ',' '),w);
 const dg=(d)=>d[1]===1&&d[0]?''+d[0]:d[0]===0?'miss':d[0]===50?'bullseye':(d[1]===3?'triple ':'double ')+d[0];t('digits ,',D.map(dg).join(', '),w);t('digits bare',D.map(dg).join(' '),w);}
let N=0,O=0,W=0,SU=0;for(const [c,R] of Object.entries(res)){N+=R.n;O+=R.ok;W+=R.wrong;SU+=R.sure;console.log(c.padEnd(15),`ok ${(100*R.ok/R.n).toFixed(1)}% sure ${(100*R.sure/R.n).toFixed(1)}% surely-wrong ${R.wrong}/${R.n}`);if(SHOW){R.bad.sort((a,b)=>a[0]<b[0]?-1:1);R.bad.slice(0,+SHOW).forEach(b=>console.log('     ',b));}}
console.log('ALL',N,(100*O/N).toFixed(2),'sure',(100*SU/N).toFixed(2),'wrong',W);

const B={sums:true,x01:true,score:501,typed:false,parts:null,thrown:0};
const m=(o)=>({...B,...o}),clock=(t)=>m({sums:false,x01:false,target:t,clock:true}),cr=m({sums:false,x01:false,mode:'cricket'}),sh=(t)=>m({sums:false,x01:false,target:t,mode:'shanghai'});
const L=[
['one hundred and eighty!',180],['maximum',180],['maksimi',180],['max',180],['ton eighty',180],['ton plus forty',140],['a ton',100],['ton',100],
['bed and breakfast',26],['breakfast',26],['the big fish',170],['checked out',40,m({score:40})],['game shot',40,m({score:40})],['I finished it',32,m({score:32})],['mä voitin',32,m({score:32})],['se oli siinä, tupla kuustoista ja peli',32,m({score:32})],['sain sen pois',50,m({score:50})],['peli poikki',36,m({score:36})],['checkout',36,m({score:36})],['kiinni meni',36,m({score:36})],
['three treble twenties',180],['all three in the treble twenty',180],['kaikki tripla kakskyt',180],['all twenties',60],['kaikki kolme ykkösiin',3],['kaikki ykköseen',3],
['kaks kertaa tripla ysitoist ja viis',119],['tuplakymppi, ykkönen ja nelonen',25],['ykkösen tuplaan, kakskyt ja huti',22],['kakskyt triplana, viis ja yks',66],['kakskympin tripla, vitonen, ykkönen',66],['seiskan tupla',14],['twenty treble',60],['sixteen doubled',32],
['yks, kaks, kolme',6],['Eikä meni ohi toca ja vika 20',40],['Se tekin olla',0],['Se teki 90-luus',96],['Sain 40 beats',45],['70 hexan',78],['sata eksän',109],['kuuskyt neli',64],['30 pistettä',30],['yhdeksän kyttuus',96],['Se teki saa',100],['seitsemänkymmentäksi',71],['Kaspistettä',2],['Seistasit kolmonen ja sitten seitsemän',17],['Vitonen illa 18 ohi',59],['sain nollaan',0],['Kutisi tupla 13 ja sitten tripla ykkönen',29],['Neljä tossi tripla ykkönen ja huti',17],['Viisi siitulaa kahdeksan ja kahdeksantoista',47],['14 tulkopullia, sitten ripa 19',96],['Tripla vitonen, sit tripla kakkonen ja sitten kolme toinen',34],['kaikki 3.19',57],['Sain sata eksän',109],['1,22 vitosta',30],['Tripla 7atoista ja tupla 17 vikahuti',85],['Ulkoulisi tupla 18 ja sitten tripla 11',94],['Ohi ympiä tupla 20',50],['Ykkönen si tohi tupla 18',37],['Kaksi tuplatymppiä ja yksi lohi',40],['Häränsilmä ja kaks ohi',50],['Ulpo pulli, ulto pulli ja sitten huti',50],['ulkopulli yksin ja ohi',26],['Se teki 70 hexan',78],['tuplaisi',18],['tripla 18 sitsi vitonen',68],['napakymppi 220',90],['kahdeksan 82',82],['sataaksi',101],['yks, ohi ja tripla kakkonen',[[1,1],[0,1],[2,3]]],['yks ohi ja tupla kymppi',[[1,1],[0,1],[10,2]]],['osuin tripla kakskymppiin ja kahesti ykköseen',62],['pelkkiä huteja',0],['ykkönen kymppi kaksitoista',23],['kasi kymmenen vitonen',23],['20 tripla 2019',99],['triple twenty twice, one',121],['Pulsae, tupla neljä ja huti',58],['20, 13 ja sitten pipa 20',93],['kaks ekaa meni ykköseen ja vika tripla kakskyt',62],['ensimmäinen meni tupla viiteen, toinen ja kolmas viiteen',20],['tripla kakskyt kaks kertaa ja ykkönen',121],['tripla seittemäntoista, kaks viimeistä ohi',51],['tupla kymppisit kaksitoista ja ohi',32],['tripla kolmonen, 2014, 2020',77],['2019, tripla 14',81],['99, tripla 18, tripla 99',130],['kuusi kultia sitten triplaa 20',66],['Ritula blaablaa tupla 18 sitten kymmenen',null],['eka kakskyt, loput ykköseen',22],['tripla 20, muut meni ohi',[[20,3],[0,1],[0,1]]],['triple twenty and the rest missed',[[20,3],[0,1],[0,1]]],['tripla kasi ja loput tupla viiteen',44],['a twenty and the others in the five',30],['one two three',6],['eka kakskyt, toka ohi ja vika vitoseen',25],['eka ja toka ohi, vika kakskyt',20],['first two missed and the last one was a twenty',20],['ensimmäiset kaks ohi ja sitten tupla kasi',16],
['tossa on kuuskyt pistettä',60],['laita sata',100],['put me down for sixty',60],['pistä kuuskytviis',65],['merkkaa neljäkytviis',45],['kirjaa kaheksankyt',80],['it was sixty, no, eighty',80],['kuuskyt, ei kun kaheksankyt',80],['satakuus',106],['sata ja kuus',106],['sadan kierros',100],
['only a five',5],['pelkkä viis',5],['vitonen vaan',5],['nolla pistettä',0],['zero points',0],['kolme hutia',0],['three misses',0],['bounced out, twenty, five',25],['yks kimpos, sit kakskyt ja viis',25],['the first one bounced out then twenty and five',25],['dropped out, twenty and one',21],['yks tippu, kakskyt ja vitonen',25],
['bust',-1],['meni yli',-1],['bustasin',-1],['I busted',-1],['yli',-1],['nyt meni yli',-1],
['kolmonen, ykkönen ja tupla nelonen',12],['kolme, yks, tupla neljä',12],['kahdeksan, kaksikymmentä, kaksikymmentä',48],['kaksikymmentä, yksi ja kaksikymmentä',41],['kaksikymmentä yksi viisi',26],['twenty one five',26],['twenty, twenty, one',41],['twenty twenty one',41],
['yhdeksäntoista, seitsemäntoista, kolme',39],['kakstoist, viis ja kakskyt',37],['neljätoista, yhdeksän ja kaksitoista',35],['viistoista, kaksi ja kymmenen',27],
['undo','undo'],['kumoa','undo'],['scratch that','undo'],['väärin','undo'],['ei se noin mennyt',null],['next','next'],['seuraava','next'],['ok next','next'],['valmis','next'],
['sixty next',60],['kuuskyt, seuraava',60],
['forty left',101,m({score:141})],['jäi neljäkyt',101,m({score:141})],['i need forty',101,m({score:141})],['mulla on enää neljäkyt',101,m({score:141})],['leaves me thirty two',109,m({score:141})],
['toinen oli tupla kuus',{2:[6,2]},m({thrown:3})],['the last was a twenty',{3:[20,1]},m({thrown:3})],['muuta eka kakskytviis',{1:[25,1]},m({thrown:3})],['the second dart should be a five',{2:[5,1]},m({thrown:3})],['tokan piti olla vitonen',{2:[5,1]},m({thrown:3})],
['hit, miss, hit',[[7,1],[0,1],[8,1]],clock(7)],['osui, ohi, osui',[[7,1],[0,1],[8,1]],clock(7)],['two hits',[[7,1],[8,1]],clock(7)],['kaks osumaa',[[7,1],[8,1]],clock(7)],['all three hit',[[7,1],[8,1],[9,1]],clock(7)],['kaikki osui',[[7,1],[8,1],[9,1]],clock(7)],['kolme osumaa',[[7,1],[8,1],[9,1]],clock(7)],['got one',[[7,1]],clock(7)],['yks osuma',[[7,1]],clock(7)],['hit',[[7,1]],clock(7)],['osui',[[7,1]],clock(7)],['missed all',[[0,1],[0,1],[0,1]],clock(7)],['two hits',[[20,1],[25,1]],clock(20)],['seiska, kasi ja ysi',[[7,1],[8,1],[9,1]],clock(7)],['one missed, two hits',[[0,1],[7,1],[8,1]],clock(7)],
['ei osunut yhtään',[[0,1],[0,1],[0,1]],clock(7)],['first missed, then a hit',[[0,1],[7,1]],clock(7)],['eka ohi, toka osui',[[0,1],[7,1]],clock(7)],
['single, double, triple',[[4,1],[4,2],[4,3]],sh(4)],['tripla, ohi, sinkku',[[4,3],[0,1],[4,1]],sh(4)],['a double and a miss',[[4,2],[0,1]],sh(4)],['two singles',[[4,1],[4,1]],sh(4)],['two hits and a double',[[4,1],[4,1],[4,2]],sh(4)],['triple four',[[4,3]],sh(4)],['kaks sinkkua ja tupla',[[4,1],[4,1],[4,2]],sh(4)],['shanghai',[[4,1],[4,2],[4,3]],sh(4)],
['triple twenty, miss, nineteen',[[20,3],[0,1],[19,1]],cr],['kaks bullia',[[50,1],[50,1]],cr],['kolme seiskatoista',[[17,1],[17,1],[17,1]],cr],['three seventeens',[[17,1],[17,1],[17,1]],cr],['two bulls and a twenty',[[50,1],[50,1],[20,1]],cr],['fifteen, sixteen, bull',[[15,1],[16,1],[50,1]],cr],['green bull',[[25,1]],cr],['red bull',[[50,1]],cr],['vihreä',[[25,1]],cr],
// What the network really wrote for these
['Ritola 18 sit 12 ja sitten kakkonen.',68],['Tutua ykkönen, riitua kaksi ja sitten ohi.',8],['18, 3018, 3017.',123],['Viisi, kuti ja sitten trikla ykkönen.',8],['kaksi nutia ja tupla kympti',20],['Kaksi hutia ja tupla kyntti.',20],
['Tutua 18 ohjaa sitten yksi.',37],['Tripla 12, tupla kahdeksan ja sitten tripla kutoin.',70],['Ulkopuli, ulkopuoli, tupla seiska.',64],['Vitoinen pulli, ulkopulli.',80],['Sain sataaksi.',101],['Kahdeksan viisi.',85],['Kaksi kuus.',26],['1040',140],
['Turbo nineteen, one, and then both side.',108],['Bolsite Bullsight in a twenty five.',125],['Double sixty, single one and the last one missed.',33],['Triple A twenty and one.',45],['Both sides single seven and eight.',65],['triple nine teens',57],
['good evening everyone',null],['The dog wants to go outside.',null],['Tuo tikka tippui lattialle, voitko nostaa sen?',null],['I have two of those at home too',null],['it was only a five I think',5],['meni ihan seinään',0],['kenen vuoro',null],['whose turn is it',null],['hyvin heitetty',null],['where did my beer go',null],['mitä sä teet',null],['I think we should go home',null],['can you pass me the chalk please',null],['mennään kohta kotiin',null],['mikä sun pisteet on',null],['odota hetki',null],['is that a new shirt',null]];
let good=0;
for(const [text,want,c] of L){const x=I.understand([{text,p:1}],c||B),b=x[0],sure=b&&b.p>=.6&&b.heard>=.4,a=b&&b.action;let g=false;
 if(want===null)g=!sure;else if(!a)g=false;else if(typeof want==='number')g=a.do==='total'?a.total===want:(a.do==='darts'&&a.darts.reduce((s,d)=>s+d.val*d.mult,0)===want);
 else if(typeof want==='string')g=a.do===want;else if(Array.isArray(want))g=a.do==='darts'&&JSON.stringify(a.darts.map(d=>[d.val,d.mult]))===JSON.stringify(want);
 else g=a.do==='set'&&JSON.stringify(Object.fromEntries(Object.entries(a.darts).map(([k,d])=>[k,[d.val,d.mult]])))===JSON.stringify(want);
 if(g&&want!==null&&!sure)g='~';if(g===true)good++;else console.log(g||'X',sure?'!':' ',text,'| want',JSON.stringify(want),'| got',a?JSON.stringify(a.darts||a.total||a.do)+' '+b.p.toFixed(2):'-');}
console.log('Talk', good, '/', L.length);
process.exitCode = good === L.length && O / N > 0.99 && W < 45 ? 0 : 1;

// Every number the way it is said in different parts of Finland
{
const c=base;
const O=[null,['yksi','yks'],['kaksi','kaks'],['kolme','kolome'],['neljä','neliä'],['viisi','viis'],['kuusi','kuus'],['seitsemän','seittemän','seittemä','seitsemä'],['kahdeksan','kaheksan','kaheksa','kahreksan'],['yhdeksän','yheksän','yheksä','yhreksän']];
const TS=['toista','toist','toistä'],K=['kymmentä','kyt','kytä','kymment','kymppi'],Ks=['kaks','kol','nel','viis','kuus','seit','kaheksan','yheksän'];
const f={};for(let n=1;n<=180;n++){if(bad.includes(n))continue;const F=[];const sub=n%100;const below=[];
 if(sub===0)below.push('');else if(sub<10)below.push(...O[sub]);else if(sub===10)below.push('kymmenen','kymppi','kymmene');else if(sub<20)for(const o of O[sub-10])for(const t of TS.slice(0,2))below.push(o+t,o+' '+t);
 else{const T=sub/10|0,u=sub%10,tens=[...O[T].map(o=>o+'kymmentä'),Ks[T-2]+'kyt',Ks[T-2]+'kytä',O[T][1]+'kyt'].filter((x,i,a)=>a.indexOf(x)===i);for(const t of tens)for(const x of u?O[u]:[''])below.push(t+x,...(u?[t+' '+x]:[]));}
 for(const b of below)F.push(...(n>=100?['sata'+b,'sata '+b]:[b]));f[n]=F;}
let N=0,ok=0,b={};for(const n in f)for(const w of f[n]){N++;const x=I.understand([{text:w,p:1}],c)[0];const v=x&&(x.p>=.6||(x.p>.5&&[8,9].includes(x.action.total)))&&x.heard>=.4?(x.action.total??x.action.darts?.reduce((s,d)=>s+d.val*d.mult,0)):null;if(v==n)ok++;else (b[w]=[n,v]);}
console.log('Spoken numbers',ok,'/',N);if(ok<N){process.exitCode=1;console.log(Object.entries(b).slice(0,70).map(([w,[n,v]])=>w+'='+v).join('; '));}
}

// "osui kuuteen", "tripla seittemääntoist"
{
const c=base;
const G={1:'yhden yhtä ykkönen ykkösen ykköstä ykköseen ykköselle ykkösellä',2:'kahden kahen kahta kahteen kakkonen kakkosen kakkosta kakkoseen',3:'kolmen kolmea kolmeen kolmonen kolmosen kolmosta kolmoseen',4:'neljän neljää neljään nelonen nelosen nelosta neloseen',5:'viiden viien viittä viiteen vitonen vitosen vitosta vitoseen',6:'kuuden kuuen kuutta kuuteen kutonen kutosen kutosta kutoseen',7:'seitsemän seitsemää seitsemään seittemää seittemään seiska seiskan seiskaa seiskaan',8:'kahdeksan kaheksaa kahdeksaan kaheksaan kasi kasin kasia kasiin',9:'yhdeksän yheksää yhdeksään yheksään ysi ysin ysiä ysiin',10:'kymmenen kymmentä kymmeneen kymppi kympin kymppiä kymppiin',
11:'yhdentoista yhtätoista yhteentoista ykstoista yksitoist ykstoist ykstoistii',12:'kahdentoista kahtatoista kahteentoista kakstoist',13:'kolmentoista kolmeatoista kolmeentoista kolmetoist kolmoistoista',14:'neljäntoista neljäätoista neljääntoista neljätoist',15:'viidentoista viittätoista viiteentoista viistoist viistoista',16:'kuudentoista kuuttatoista kuuteentoista kuustoist kuustoista',17:'seitsemäntoista seitsemäätoista seitsemääntoista seittemäntoist seittemääntoist seiskatoista seiskatoist',18:'kahdeksantoista kahdeksaatoista kahdeksaantoista kaheksantoist kaheksaantoist kasitoista kasitoist',19:'yhdeksäntoista yhdeksäätoista yhdeksääntoista yheksäntoist yheksääntoist ysitoista ysitoist',20:'kahdenkymmenen kahtakymmentä kahteenkymmeneen kakskymppi kakskympin kakskymppiä kakskymppiin kakskymppinen kakskymppisen kakskymppistä kakskymppiseen kakskyt kakskytä kakskytät kakskyttiin kahteenkymppiin kaksikymppiä',25:'kakskytviis kaksviitonen kakskytviiteen kahteenkymmeneenviiteen kakskytvitonen',50:'viiskyt viisikymmentä viiskymppiä viiskymppinen bulli bullin bullia bulliin napakymppi napakympin napakymppiin'};
let N=0,ok=0,b=[];const v=(t)=>{const x=I.understand([{text:t,p:1}],c)[0];return x&&(x.p>=.6||(x.p>.5&&[8,9].includes(x.action.total)))&&x.heard>=.4&&x.action.do!=='set'?(x.action.total??x.action.darts?.reduce((s,d)=>s+d.val*d.mult,0)):null;};
for(const n in G)for(const w of G[n].split(' ')){const T=[[w,+n],['heitin '+w+', ykkösen ja kolmosen',+n+4],['eka meni '+w+' ja toka ohi',+n]];if(n<=20)T.push(['tripla '+w,3*n],['ohi, tupla '+w+', kakskyt',2*n+20],[w+' tupla',2*n]);for(const [t,want] of T){N++;const g=v(t);if(g===want)ok++;else b.push(t+'='+g);}}
console.log('Case endings',ok,'/',N);if(ok<N){process.exitCode=1;console.log(b.slice(0,120).join('; '));}
}

// More ways Finns tell a round, and talk that is no score
{
const L=[["yksi tripla kakskyt ja kaks ykköstä",62],["osuin kerran kakskymppiin, muuten ohi",20],["kerran tripla ysitoista ja kaksi kertaa ohi",57],["sain kolme kertaa ykkösen",3],["tuli yks tripla ja kaks sinkkua kakskyt",100],["kaikki kolme tripla kakskyt",180],
["satakaheksankyt!",180],["maksimit",180],["maksimi",180],["täydet",180],["täysi satanen",100],["puolitoistasataa",150],["puolisataa",50],["pyöreä nolla",0],["nolla pistettä",0],["nollille meni",0],["ei tullu mitään",0],["ei tullut yhtään pistettä",0],["ei mitään",0],["huono kierros, vaan kolme pistettä",3],
["ekalla tripla kakskyt, sitten kaks ohi",60],["tripla kakskyt ja siihen vielä ykkönen ja vitonen",66],["tupla kakskyt tupla kakskyt tupla kakskyt",120],["kakskyt kakskyt kakskyt",60],["kakskyt, kakskyt ja ykkönen",41],["yks, viis, yks",7],["viitonen, ykkönen, viitonen",11],["viidestoista ja kaks hutia",15],
["kymppi kymppi kymppi",30],["tupla kasi kaksi kertaa",32],["tupla kaheksan ja kasi",24],["seittemäntoista tripla ja kaks ykköstä",53],["ysin tripla ja kaks ohi",27],["yheksäntoista tripla, seiska ja kolmonen",67],["kaks kakskymppistä ja yks ykkönen",41],["kaks kakskymppiä yks vitonen",45],["kaks seiskaa ja huti",14],
["yks huti ja kaks kakskymppiä",40],["yks osu kakskymppiin ja kaks ohi",20],["vaan yks osu, kakskymppi",20],["vain eka osui, kakskyt",20],["kaks ohi ja yks seinään",0],["kaikki seinään",0],["tikka putos, kaks muuta kakskymppiin",40],["ensin ohi, sitten kakskyt ja lopuksi tripla kakskyt",80],["lopuksi tupla kasi",16],
["alkuun kakskyt, sitten viis ja viimesenä ykkönen",26],["ekaks kakskyt, tokaks viis, kolmanneks yks",26],["ykkönen, kakkonen ja kolmonen",6],["nelonen, kutonen, kasi",18],["bulli ja kaks ohi",50],["punainen bulli, kakskyt, ohi",70],["vihreä bulli, viis, ohi",30],["tuplabulli",50],["sisäbulli",50],["ulompi bulli",25],["puolikas bulli",25],["bullin reuna",25],["iso bulli",50],["pikkubulli",25],
["kakskytviis pistettä",25],["kuuskymppiä",60],["satakakskymmentä",120],["satakaks kymmentä",120],["satavitonen",105],["satakutonen",106],["kuuskytseiska",67],["kasikytkasi",88],["ysikymppiä",90],["seiskakymppiä",70],["nelikytviis",45],["neljäviis",45],["kaheksanviis",85],["satakaksviis",125],["satanelikyt",140],["sata ja viiskyt",150],["sata plus kakskyt",120],
["kakskyt plus viis plus yks",26],["kakskyt plus kakskyt plus kakskyt on kuuskyt",60],["yhteensä neljäkytviis pistettä kiitos",45],["laitappa kuuskyt",60],["laita sinne neljäkytyks",41],["merkkaapa mulle satanen",100],["kirjaa kakskytkuus",26],["pistä neljäkytviis",45],["mulla oli neljäkytkolme",43],["se on kuuskyt",60],["tulos kuuskyt",60],["pisteet kuuskyt",60],
["jäljellä neljäkymmentä",null],["mulla on jäljellä satakakskyt",null],["tupla kakskyt sisään",40],["tupla kasi peli ohi",16],["yli meni",'bust'],["meni pommiks",'bust'],["bustasin",'bust'],["peru",'undo'],["peruuta viimenen",'undo'],["väärin, peru se",'undo'],["seuraava pelaaja",'next'],["seuraavan vuoro",'next'],["valmis",'next'],
["ei kun viiskyt",50],["kuuskyt, eiku viiskyt",50],["kakskyt, ohi, eiku kakskyt, viis, ohi",25],["tripla kakskyt, tupla viis, ei kun tupla viistoista, ja ohi",90],["sanoin kuuskyt",60],["siis kuuskyt",60],["kuuskyt siis",60],["öö kuuskyt",60],["no öö tripla kakskyt ja tota viis",65],["tota noin kakskyt, viis ja sitte se ykkönen",26],
["mitä kello on",null],["heitä jo",null],["mun vuoro",null],["hyvä heitto",null],["kenen vuoro nyt on",null],["paljonko mulla on",null],["otetaanko toinen peli",null],["mä haen kaks kaljaa",null],["tuutko sä huomenna viideltä",null],["kello on kaheksan",null],["nähdään seittemältä",null],["yks kalja vielä",null],["mitä tarviin tuplaks",null],["oot toka",null],["oliko se kakskyt",null],["se maksoi viis euroo",null]];
let ok=0;for(const [t,w] of L){const b=I.understand([{text:t,p:1}],base)[0],sure=b&&b.p>=.6&&b.heard>=.4,a=b&&b.action,v=a&&(a.total===I.BUST?'bust':a.do==='total'?a.total:Array.isArray(a.darts)?a.darts.reduce((s,d)=>s+d.val*d.mult,0):a.do);
 if(w===null?!sure:sure&&v===w)ok++;else console.log(sure?'WRONG':'unsure',t,'| want',w,'| got',v);}
console.log('Finnish sentences',ok,'/',L.length);if(ok<L.length)process.exitCode=1;
}

// Whether more is coming
for(const [t,want] of [['tripla kakskyt ja',1],['tupla',1],['eka oli viis',1],['kakskyt sitten',1],['first a twenty',1],['eka viis, toka ohi',1],['kuuskyt',0],['tripla kakskyt',0],['eka viis, vika ohi',0],['kakskyt, viis ja yks',0],['',0],['kakskyt tupla kasi ja ohi',0]])
 if(I.open(t,base)!==!!want){console.log('Open',t,'should be',!!want);process.exitCode=1;}

// Finnish in around the clock, shanghai and cricket
{
const ck={sums:false,x01:false,target:7,clock:true,live:7,thrown:0,typed:false,parts:null},sh={...ck,clock:false,target:4,live:4},cr={sums:false,x01:false,thrown:0,typed:false,parts:null};
const L=[
[ck,'osuma, huti, osuma','7 0 8'],[ck,'eka osui, muut ohi','7 0 0'],[ck,'kaikki kolme osui','7 8 9'],[ck,'kaikki ohi','0 0 0'],[ck,'ohi ohi osui','0 0 7'],[ck,'kaks ekaa osui ja vika ohi','7 8 0'],[ck,'vain vika osui','0 0 7'],[ck,'vika osui','set{"3":"7"}'],[ck,'seiska ja kasi','7 8'],[ck,'seiska, kasi, ohi','7 8 0'],[ck,'seiska osui ekalla','7'],
[ck,'ei osunut mikään','0 0 0'],[ck,'yks osuma','7'],[ck,'kaks osumaa ja huti','7 8 0'],[ck,'kolme osumaa','7 8 9'],[ck,'huti, osuma, huti','0 7 0'],[ck,'toka osui','set{"2":"7"}'],[ck,'eka ja vika osui','set{"1":"7","3":"8"}'],[ck,'eka huti ja sitten kaks osumaa','0 7 8'],[ck,'kolme hutia','0 0 0'],[ck,'tupla seiska','2x7'],[ck,'meni seiskaan','7'],
[sh,'sinkku, tupla, tripla','1x4 2x4 3x4'],[sh,'tripla ja kaks hutia','3x4 0 0'],[sh,'shanghai','1x4 2x4 3x4'],[sh,'tupla nelonen, ohi, ohi','2x4 0 0'],[sh,'kaks sinkkua ja tupla','1x4 1x4 2x4'],[sh,'eka tripla, muut ohi','3x4 0 0'],[sh,'nelonen, tupla nelonen','1x4 2x4'],[sh,'osuma, tupla, huti','1x4 2x4 0'],[sh,'ohi, tripla, sinkku','0 3x4 1x4'],[sh,'kaks triplaa','3x4 3x4'],
[cr,'tripla kakskyt, ysitoista ja huti','3x20 1x19 0'],[cr,'kolme kakskymppiä','1x20 1x20 1x20'],[cr,'tupla bulli ja kaks ohi','1x50 0 0'],[cr,'seiskatoista','1x17'],[cr,'tripla seiskatoista','3x17'],[cr,'kaks kasitoista','1x18 1x18'],[cr,'kaks kasitoistaa ja huti','1x18 1x18 0'],[cr,'viistoista, kuustoista, seiskatoista','1x15 1x16 1x17'],[cr,'kaikki huteja','0 0 0'],[cr,'kakskyt kakskyt tripla ysitoista','1x20 1x20 3x19'],[cr,'bulli','1x50'],[cr,'ulkobulli ja bulli','1x25 1x50'],[cr,'eka kakskyt, muut huti','1x20 0 0'],[cr,'tripla kakskyt kaks kertaa','3x20 3x20'],[cr,'kaheksantoista ja yheksäntoista','1x18 1x19'],[cr,'yks osuma kakskymppiin','1x20'],[cr,'tupla kuustoista ja kaks viistoista','2x16 1x15 1x15'],[cr,'kolme tripla kakskymppiä','3x20 3x20 3x20'],
[ck,'mun vuoro',null],[ck,'heitä jo',null],[ck,'mä haen kaks kaljaa',null],[cr,'kello on kaheksan',null],[sh,'mitä pitää heittää',null],[ck,'seuraava','next'],[cr,'peru','undo']];
let ok=0;for(const [c,t,w] of L){const x=I.understand([{text:t,p:1}],c),b=x[0],sure=b&&b.p>=.6&&b.heard>=.4,a=b&&b.action;const f=d=>d.val===0?'0':c===ck&&d.mult===1?''+d.val:d.mult+'x'+d.val;const v=a&&(Array.isArray(a.darts)?a.darts.map(f).join(' '):a.darts?a.do+JSON.stringify(Object.fromEntries(Object.entries(a.darts).map(([k,d])=>[k,f(d)]))):a.do);if(w===null?!sure:sure&&v===w)ok++;else console.log(sure?'WRONG ':'unsure',c===ck?'clock':c===sh?'shang':'crick',t,'| want',w,'| got',v,b?b.p.toFixed(2)+'/'+b.heard.toFixed(2):'');}console.log('Finnish in other games',ok,'/',L.length);if(ok<L.length)process.exitCode=1;
}

// What the game knows only decides between readings
{
    const c = { sums: true, x01: true, double: true, score: 501, typed: false, parts: null, thrown: 0 }, two = [{ text: 'kuuskyt', p: 0.5 }, { text: 'kuustoista', p: 0.5 }];
    const top = (texts, ctx) => I.understand(texts, { ...c, ...ctx })[0];
    const sure = (x) => x.p >= 0.6 && x.heard >= 0.4;
    const ok = [top(two, { score: 40 }).action.total === 16, top(two, {}).action.total === 60,
        sure(top([{ text: '60', p: 1 }], { score: 40 })) && top([{ text: '60', p: 1 }], { score: 40 }).action.total === 60, // a bust said as a number
        !sure(top([{ text: '60', p: 0.7 }, { text: '16', p: 0.3 }], { score: 40 })),
        top([{ text: '169', p: 0.5 }, { text: '119', p: 0.5 }], { score: 169 }).action.total === 119,
        top([{ text: 'kaks', p: 0.5 }, { text: 'kakskyt', p: 0.5 }], { sums: false, x01: false }).action.darts[0].val === 20];
    const see = (...l) => l.map(([text, p]) => ({ text, p })), yes = (a, b) => I.agree(a, b, c, sure);
    ok.push(yes(see(['kuuskyt', 0.55], ['kuustoista', 0.45]), see(['60', 0.9], ['16', 0.1])), !yes(see(['kuuskyt', 0.55], ['kuustoista', 0.45]), see(['16', 1])),
        !yes(see(['kuuskyt', 0.55], ['kuustoista', 0.45]), []), !yes(see(['kuuskyt', 0.5], ['kuustoista', 0.45]), see(['60', 0.52], ['16', 0.48])));
    console.log('Game', ok.filter(x => x).length, '/', ok.length);
    if(ok.includes(false)) { console.log(ok); process.exitCode = 1; }
}

// Putting right what the camera put in
{
const D=(...a)=>a.map(x=>{const m=/^([DT]?)(\d+)$/.exec(x);return{val:+m[2],mult:m[1]==='T'?3:m[1]==='D'?2:1};});
const L=[['20 T5 1','tupla viis','2:D5'],['20 T5 1','se oli tupla viis','2:D5'],['20 T5 1','ei vaan tupla viis','2:D5'],['20 T5 1','toka oli tupla viis','2:D5'],['20 T5 1','vika oli ohi','3:0'],['20 T5 1','kuuskyt','=60'],['20 T5 1','ei se ollut tripla viis, se oli tupla viis','2:D5'],['20 5 1','se ei ollut 5. se oli tripla 5.','2:T5'],['20 5 1','korjaa eikä tripla seiska','1:T7'],['20 5 1','korjaa 3. tupla 18.','3:D18'],['20 5 1','heikka oli kyllä ykkönen','1:1'],['20 5 1','siis toka oli tupla viis','2:D5'],['20 T5 1','ei se ollu tripla vaan sinkku','2:5'],['20 T5 1','toka oli sinkku','2:5'],['20 T5 1','kakskyt, tupla viis, ykkönen','[20 D5 1]'],
['20 T5 1','toinen on tupla viisi eikä tripla viisi','2:D5'],['20 T5 1','ei ollu ykkönen vaan kakskyt','3:20'],['20 T5 1','tupla vitonen eikä tripla','2:D5'],['20 T5 1','tupla viis eikä tripla viis','2:D5'],['T20 20 1','eka oli sinkku','1:20'],['T20 5 1','sinkku kakskyt','1:20'],['T20 5 1','ei tripla vaan sinkku','1:20'],['20 5 1','eka oli tripla','1:T20'],
['20 5 1','tripla kakskyt','1:T20'],['20 5 1','ei ykkönen vaan kaheksantoista','3:18'],['20 5 1','kaheksantoista eikä ykkönen','3:18'],['20 5 0','kolmas oli tupla kakskyt','3:D20'],['20 5 1','viimeinen oli kakskyt','3:20'],['20 5 25','viimeinen oli bulli','3:50'],['20 5 25','bulli','3:50'],['20 5 1','kakskyt viis yhteensä','=25'],['20 5 1','toka oli ohi','2:0'],
['20 5 1','the second was a double five','2:D5'],['20 5 1','not a one but a twenty','3:20'],['20 5 1','double five not single five','2:D5'],['20 5 1','sataneljäkymmentä','=140'],['20 5 1','peru','undo'],['20 5 1','eka ja toka oli kakskyt','1:20 2:20'],['20 5 1','ei ollu ohi vaan kakskyt',null],['20 0 1','ei ollu ohi vaan kakskyt','2:20'],['20 0 1','toka ei ollu ohi vaan tupla kakskyt','2:D20'],
['20 5 1','hyvä heitto',null],['20 5 1','ei mennyt kovin hyvin',null],['20 5 1','mennään kaljalle',null],['20 5 1','ei se nyt niin huono ollut',null],['20 5 1','okei seuraava',"next"],['20 5 1','sinä et ole kovin hyvä vaan minä',null]];
const n=d=>d.val?['','','D','T'][d.mult]+d.val:'0';const f=a=>!a?null:a.do==='total'?'='+a.total:a.do==='set'?Object.entries(a.darts).map(([k,d])=>k+':'+n(d)).join(' '):a.darts?'['+a.darts.map(n).join(' ')+']':a.do;let ok=0;
for(const [d,t,w] of L){const c={sums:true,x01:true,double:true,score:301,typed:false,parts:D(...d.split(' ')),thrown:3,fix:true},x=I.understand([{text:t,p:1}],c),b=x[0],sure=b&&b.p>=.6&&b.heard>=.4,g=sure?f(b.action):null;if(g===w)ok++;else console.log('BAD',d,'|',t,'| want',w,'| got',x.slice(0,3).map(y=>f(y.action)+' '+y.p.toFixed(2)+'/'+y.heard.toFixed(2)).join(', '));}console.log('Corrections',ok,'/',L.length);if(ok<L.length)process.exitCode=1;
}

// Questions to the caller
{
const W = [['Paljonko on jäljellä?', 'left'], ['Paljonko mulla on vielä', 'left'], ['Mitä jäljellä?', 'left'], ['Mitä mun pitää heittää?', 'aim'], ['Mihin kannattaa heittää', 'aim'], ['Mitä heitän?', 'aim'], ['Kenen vuoro?', 'who'], ['Kenen vuoro on nyt', 'who'], ['Kuka heittää?', 'who'],
    ['Mikä on tilanne?', 'score'], ['Mikä tilanne', 'score'], ['Tilanne.', 'score'], ['Uusi peli', 'again'], ['Otetaan revanssi!', 'again'], ['Uusintaottelu.', 'again'], ['How much is left?', 'left'], ['What do I need?', 'aim'], ["What's the score?", 'score'], ['Rematch', 'again'],
    ['tripla kakskyt', null], ['kuuskyt', null], ['toka oli ohi', null], ['uusi peli alkaa kohta kun kaikki on tulleet takaisin', null], ['mitä sä teet huomenna', null], ['uudestaan toi heitto', null], ['toinen oli viis', null], ['seuraava', null], ['peru', null]];
const bad = W.filter(([t, w]) => (I.wish(t) || null) !== w);
bad.forEach(([t, w]) => console.log('BAD wish', t, '| want', w, '| got', I.wish(t)));
console.log('Questions', W.length - bad.length, '/', W.length);

// As they were heard, a little wrong
const H = [['Uusin tarttelu.', 'again'], ['Odetaan levanssi.', 'again'], ['Miko on tilanne?', 'score'], ['Paljonko mulla on viele?', 'left'], ['Tripla kakskyt.', null], ['Kaheksantoista.', null], ['Tänään on kiva ilma.', null]];
const ctx = (...parts) => ({ sums: true, x01: true, double: true, score: 501, typed: false, parts, thrown: parts.length, fix: true, auto: true }), d = (val, mult = 1) => ({ val, mult });
const M = [['Ei ollut 9, vaan kolme.', ctx(d(7), d(19)), { 2: d(3) }], ['Viimeinen oli tupla seiska, hei seiska.', ctx(d(7, 2), d(20, 2), d(7)), { 3: d(7, 2) }], ['Toinen oli yksi kahdeksantoista.', ctx(d(12), d(18)), { 2: d(1) }], ['Toinen oli 1,18.', ctx(d(12), d(18)), { 2: d(1) }], ['Oi meni.', ctx(d(12)), { 2: d(0) }], ['Ei vaan bitone.', ctx(d(12)), { 1: d(5) }], ['Saanko yhden oluen?', ctx(d(12)), null]];
const G = (t, w, c) => [t, { sums: false, x01: false, thrown: 0, typed: false, parts: null, target: 7, clock: true, live: 7, ...c }, w];
M.push(G('Eka ohi muut osui.', [d(0), d(7), d(8)]), G('Seiska tohi kasi.', [d(7), d(0), d(8)]), G('Osui, oi, oi.', [d(7), d(0), d(0)]), G('Mikä osui sinuun?', null), G('Oi, hyvä heitto!', null), G('Nevonen, kuti, simppu.', [d(4), d(0), d(4)], { target: 4, clock: false, live: 4 }));
const bad2 = [...H.filter(([t, w]) => I.wished([{ text: t, p: 1 }]) !== w), ...M.filter(([t, c, w]) => { const b = I.understand([{ text: t, p: 1 }], c)[0], got = b && b.p >= 0.6 && b.heard >= 0.4 && !I.chatter(t, c) ? b.action.darts : null; return JSON.stringify(got) !== JSON.stringify(w); })];
bad2.forEach(([t]) => console.log('BAD heard', t));
console.log('Heard a little wrong', H.length + M.length - bad2.length, '/', H.length + M.length);
if(bad.length || bad2.length) process.exitCode = 1;
}

// A room full of people: only what is said about the game counts, and only that part of it.
{
const parts = [{ val: 20, mult: 1, near: { '20x1': 0, '20x3': 4 } }, { val: 5, mult: 1, near: { '5x1': 0, '5x2': 4 } }];
const c = { sums: true, x01: true, double: true, score: 301, typed: false, parts, thrown: 2, fix: true, auto: true };
const L = [['Olin kaupassa. Toka oli tupla viis. Ja sitten kotiin.', '2:2x5'], ['Se oli 5.18.', null], ['Vuodesta 2008.', null], ['Se makso 20 euroa.', null], ['Mä otan vielä yhden.', null],
    ['Lopputulos oli yhden pisteen voitto 21-20.', null], ['Seuraava bussi tulee pian.', null], ['12. mennään nukkumaan.', null], ['Toka oli 20.', '2:1x20'], ['Eihän se vitonen ollut vaan tupla vitonen.', '2:2x5'], ['Kyl se tupla vitonen oli.', '2:2x5'], ['Toka oli tupla viis.', '2:2x5']];
let ok = 0;
for(const [t, want] of L) {
    const texts = I.ours([{ text: t, p: 1 }], c), b = I.understand(texts, c)[0];
    const got = b && b.p >= 0.6 && b.heard >= 0.4 && !I.chatter(texts[0].text, c) ? Object.entries(b.action.darts || {}).map(([k, d]) => `${k}:${d.mult}x${d.val}`).join(' ') : null;
    if(got === want || (t.includes('5.18') && texts.length === 2)) ok++; else { console.log('BAD room', t, got); process.exitCode = 1; }
}
console.log('In a room', ok, '/', L.length);
}

// The round before this one, put right by saying so.
{
const parts = [[20, 3], [5, 1], [1, 1]].map(([val, mult]) => ({ val, mult, near: { [`${val}x1`]: 3, [`${val}x2`]: 3, [`${val}x3`]: 3, [`${val}x${mult}`]: 0 } }));
const c = { sums: true, x01: true, double: true, score: 501, typed: false, parts, thrown: 3, fix: true };
const L = [['Edellinen kierros oli kuuskyt.', false, 't60'], ['Äskeisen kierroksen toinen oli tupla seiska.', true, '2:2x7'], ['Viime kiedroksen eka oli tupla seitsemän.', true, '1:2x7'], ['Viimekierroksella tuli 85.', true, 't85'], ['Äskeinen oli satanelkyt.', false, 't140'], ['Edellinen oli viis.', true, null], ['Viimeinen heitto oli viis.', false, null],
    ['Viime kierroksen toka oli tripla viis.', true, '2:3x5'], ['Edellisen kierroksen eka oli sinkku.', true, '1:1x20'], ['Ei, edellinen kierros oli 45.', true, 't45'], ['Viimeinen meni ohi.', false, null], ['Tripla kakskyt.', false, null]];
let ok = 0;
for(const [t, begun, want] of L) {
    const about = I.previous(I.ours([{ text: t, p: 1 }], c)[0].text, begun), b = about && I.understand([{ text: about, p: 1 }], c)[0], a = b && b.p >= 0.6 && b.action;
    const got = !a ? null : a.do === 'total' ? `t${a.total}` : Object.entries(a.darts).map(([k, d]) => `${k}:${d.mult}x${d.val}`).join(' ');
    if(got === want) ok++; else { console.log('BAD before', t, got); process.exitCode = 1; }
}
console.log('The round before', ok, '/', L.length);
}

// A sum that is told apart from another one, and whole rounds of Around the Clock.
{
const sum = { sums: true, x01: true, double: true, score: 501, typed: false, parts: null, thrown: 0 }, clock = { ...sum, sums: false, x01: false, score: 0, clock: true, target: 7, live: 7 };
const L = [['Se oli 60, ei 80.', 60], ['Ei 80 vaan 60.', 60], ['Kuuskyt eikä viiskyt.', 60], ['Ei se ollu satanelkyt, vaan sata.', 100], ['80, eiku 60.', 60], ['Se ei ollu 80.', null], ['Vaan 60.', 60],
    ['Ei 60, vaan 1.', null], ['60. Ei kuusata.', 100], ['Vääri piti olla 140.', 140],
    ['Toka osui, muut ohi.', '0 7 0'], ['Eka ohi, muut osui.', '0 7 8'], ['Ei osumia.', '0 0 0'], ['Ei yhtään osumaa.', '0 0 0'], ['Seiska osu, kasi ohi.', '7 0'], ['79.', '7 8 9'], ['Seiska, kasi, ysi.', '7 8 9'], ['Kaks osumaa ja huti.', '7 8 0'], ['Kaikki ohi.', '0 0 0']];
let ok = 0;
for(const [t, want] of L) {
    const b = I.understand([{ text: t, p: 1 }], typeof want === 'string' ? clock : sum)[0], a = b && b.p >= 0.6 && b.action;
    const got = !a ? null : a.do === 'total' ? a.total : Object.values(a.darts || {}).map(d => d.val).join(' ');
    if(got === want) ok++; else { console.log('BAD told', t, got); process.exitCode = 1; }
}
// However it is put, it is the same correction.
const parts = [{ val: 20, mult: 1, near: { '20x1': 0, '20x3': 4 } }, { val: 5, mult: 1, near: { '5x1': 0, '5x2': 4 } }], cam = { ...sum, parts, thrown: 2, fix: true, auto: true };
for(const w of ['se', 'toi', 'sen', 'siinä', 'mun tikka', 'toka', 'toisen', 'hei toi toka']) for(const v of ['oli', 'on', 'meni', 'pitäis olla', 'pitäisi olla', 'piti olla', 'olikin']) for(const a of ['', 'kyllä', 'muuten', 'oikeesti']) {
    const t = `${w} ${v} ${a} tupla viis`.replace(/ +/g, ' '), b = I.understand([{ text: t, p: 1 }], cam)[0], a2 = b && b.p >= 0.6 && b.action;
    L.push(t);
    if(a2 && a2.do === 'set' && a2.darts[2] && a2.darts[2].val === 5 && a2.darts[2].mult === 2) ok++; else { console.log('BAD put', t); process.exitCode = 1; }
}
// Two darts at once, and the little words that stick to each other.
const three = [[20, 1], [1, 1], [18, 3]].map(([val, mult]) => ({ val, mult, near: { [`${val}x${mult}`]: 0 } })), full = { ...cam, parts: three, thrown: 3 };
for(const [t, want] of [['Tripla oli sinkku.', '3:1x18'], ['Ei se ollu tripla.', '3:1x18'], ['Eka oli tripla ja toka ohi.', '1:3x20 2:1x0'], ['Laita tokaks kakstoista.', '2:1x12'], ['Tikka kaksi oli kakstoista.', '2:1x12'], ['Kakskyt pitäis olla ykkönen.', '1:1x1'], ['Merkkaa toka hudiks.', '2:1x0'], ['Vika lensi metsään.', '3:1x0'], ['Eiku peru.', 'undo'], ['Voitko kumota sen.', 'undo'], ['Siirrytään seuraavaan.', 'next'], ['Eikä tippumaahan.', '1:1x0'],
    ['Vika meni laidan yli.', '3:1x0'], ['Vikana tuli ykkönen.', '3:1x1'], ['Muuta eka ykköseks.', '1:1x1'], ['Vaihda vika kakskytks.', '3:1x20'], ['Eka oli kyllä ihan selvä tripla.', '1:3x20'], ['Ykkönen oli muuten kakstoista.', '2:1x12'], ['Ykkönen meni ohi.', '2:1x0'], ['Tuplavitonen se toka on.', '2:2x5'], ['Mun vuoro ohi, seuraava.', 'next'],
    ['Kaks ekaa oli kyllä viitosia.', '1:1x5 2:1x5'], ['Toka ja vika oli ohi.', '2:1x0 3:1x0'], ['Kuuleka on oikeasti tupla 19 ja vika 20.', '1:2x19 3:1x20'], ['Heitoka pitäisi olla kolme eikä yksi.', '2:1x3'],
    ['Okei, eikä pitäisi olla tupla seiska ja vika tripla vitonen.', '1:2x7 3:3x5'], ['Viika pitäisi olla 19.', '3:1x19'], ['oli 14 ja kolmas oli 18.', '2:1x14 3:1x18'], ['No niin, perus se.', 'undo'], ['Kumoo.', 'undo'], ['Vuoro vaihtuu.', 'next'], ['Vaihda pelaajaa.', 'next'], ['Kumotaan toi.', 'undo'], ['Seuraavan vuoro.', 'next'], ['ykkönen vaan kakstoista', '2:1x12'], ['se ollut ykkönen, se oli kakstoista', '2:1x12'], ['Kumoa viime heitto.', 'undo'], ['Kolmonen se vika oli.', '3:1x3'], ['Eka huti, muut oikein.', '1:1x0'], ['Kakkostikka oli kakstoista.', '2:1x12'], ['Eka tikka on ykkösessä.', '1:1x1'], ['Kolmas ei ollu tripla.', '3:1x18'], ['Ei vika ei ollu tripla vaan sinkku.', '3:1x18'],
    ['Ykkönen onkin kakstoista.', '2:1x12'], ['Vaihda ykkönen kahteentoista.', '2:1x12'], ['Ei se eka mikään sinkku ollu vaan tripla.', '1:3x20'], ['Toi keskimmäinen on tupla ykkönen.', '2:2x1'], ['Vika tippu pois.', '3:1x0'], ['Korjaa eikä tripla seiska.', '1:3x7']]) {
    const b = I.understand([{ text: t, p: 1 }], full)[0], a = b && b.p >= 0.6 && b.action, got = !a ? null : a.darts ? Object.entries(a.darts).map(([k, d]) => `${k}:${d.mult}x${d.val}`).join(' ') : a.do;
    L.push(t);
    if(got === want) ok++; else { console.log('BAD two', t, got); process.exitCode = 1; }
}
// Which dart was meant, when what it is was lost; and a field alone for a dart that is picked.
for(const [t, want] of [['Toka tikka meni tutuaan.', 1], ['Eka oli kyllä', 0], ['Viimeinen oli elosen ripua.', 2], ['Toka kierros on aina vaikein.', -1], ['Se toinen baari oli parempi.', -1], ['Kolmas kerta toden sanoo.', -1]]) {
    L.push(t);
    if(I.pointed(t, 3) === want) ok++; else { console.log('BAD pointed', t); process.exitCode = 1; }
}
for(const [t, want] of [['Kakstoista.', 'toka oli kakstoista'], ['Se oli tripla.', 'toka oli tripla'], ['Mitä kello on?', 'Mitä kello on?']]) {
    L.push(t);
    if(I.placed(t, 1) === want) ok++; else { console.log('BAD placed', t); process.exitCode = 1; }
}
for(const [t, want] of [['Uus peli.', 'again'], ['Millä mä pääsen ulos?', 'aim'], ['Kerro tilanne.', 'score'], ['Sano uudestaan.', 'repeat'], ['Mitä sä sanoit?', 'repeat'], ['Mistä ovi kiinni?', null]]) {
    L.push(t);
    if(I.wish(t) === want) ok++; else { console.log('BAD wish', t); process.exitCode = 1; }
}
// Digits that stand for two things: the likelier one goes in, the other one is offered.
for(const [t, first, second] of [['3, 20.', 60, 23], ['23.', 23, 60], ['2 ja 2 vitosta.', 30, 12]]) {
    L.push(t);
    const got = I.understand([{ text: t, p: 1 }], { sums: true, x01: true, double: true, score: 501, parts: null, thrown: 0 }).map(f => f.action.total || f.action.darts.reduce((a, d) => a + d.val * d.mult, 0));
    if(got[0] === first && got[1] === second) ok++; else { console.log('BAD twin', t, got); process.exitCode = 1; }
}
// Nothing more to wait for, and what may still go on.
for(const [t, want] of [['kuuskyt', true], ['kakskytkuus', true], ['nelkyt.', true], ['26', true], ['kolme kertaa viis', true], ['kakskyt', false], ['kakskyt kuus', false], ['kakskyt ja yks', false], ['tripla kakskyt', false], ['viiskyt', false], ['kakskyt, viis', false]]) {
    L.push(t);
    if(I.whole(t, { sums: true, x01: true, double: true, score: 501, typed: false, parts: null, thrown: 0 }) === want) ok++; else { console.log('BAD whole', t); process.exitCode = 1; }
}
// About darts, but not a score.
for(const t of ['Eka on väärin.', 'Tarvin tripla kakskyt.', 'Nyt tripla kakskyt.', 'Se oli siinä.', 'Kuka seuraavaks?', 'Vielä yks.', 'Hyvä vitonen.', 'Oliko se tripla?', 'Oisko tupla viis?', 'Peli on ohi.', 'Mä voitin viimeks kolme neljä.', 'Ota pois se takki.', 'Heitä kakskyt.', 'Mä yritän tupla kasia.']) {
    L.push(t);
    if(I.idle(t) && I.chatter(t, full)) ok++; else { console.log('BAD idle', t); process.exitCode = 1; }
}
for(const t of ['Mä sain kuuskyt.', 'Tasan sata.', 'Laita mulle kuuskytviis.']) {
    L.push(t);
    if(!I.chatter(t, { ...cam, auto: true, fix: false, parts: null, thrown: 0 })) ok++; else { console.log('BAD not chatter', t); process.exitCode = 1; }
}
for(const t of ['Tripla kakskyt.', 'Toka oli viis.', 'Nyt tuli tripla kakskyt.', 'Seuraava.', 'Se oli tripla.', 'Ota pois se.', 'Se on ohi.', 'Tripla kakskyt, vitonen ja vielä ykkönen.', 'Heitin kakskyt.']) {
    L.push(t);
    if(!I.idle(t)) ok++; else { console.log('BAD not idle', t); process.exitCode = 1; }
}
console.log('Sums, clock and corrections put differently', ok, '/', L.length);
}
// --- ORDERS AND THE OPEN MICROPHONE ---
{
const names = ['Aleksi', 'Anselmi']; let ok = 0, n = 0;
const check = (kind, what, got, want) => { n++; if(got === want) ok++; else { console.log('BAD', kind, what, '->', got, 'not', want); process.exitCode = 1; } };
const ORDERS = {
    undo: ['Kumoa.', 'Peru', 'peruuta', 'hups, kumoa', 'ota se pois', 'ota pois', 'poista viimeinen tikka', 'peru peru', 'undo', 'ei kumoa toi'], redo: ['palauta', 'tee uudelleen', 'peru kumous', 'laita se takaisin'],
    clear: ['tyhjennä', 'tyhjennä kierros', 'nollaa kierros', 'kumoa kierros', 'ei ollut', 'ei ollut mitään'], pause: ['tauko', 'pidetään tauko'], resume: ['jatketaan', 'peli jatkuu', 'jatka peliä'],
    next: ['seuraava', 'Seuraava pelaaja.', 'vaihto', 'valmis', 'no niin seuraava', 'vuoro vaihtuu'], 'next 0': ['seuraava pelaaja Aleksi', 'Aleksin vuoro', 'seuraava leksi'], 'next 1': ['seuraava pelaaja nselmi', 'Anselmi heittää'],
    '': ['Seuraava bussi tulee pian', 'Kuka on seuraava', 'peruna', 'perus juttu', 'ei ollut viis', 'ota pois se takki', 'Seuraava, tripla kakskyt', 'se peli on ohi', 'mä jatkan huomenna', 'vaihto-oppilas tuli meille']
};
for(const [want, list] of Object.entries(ORDERS)) for(const t of list) { const o = I.order(t, names); check('order', t, o ? `${o.do}${o.who >= 0 ? ` ${o.who}` : ''}` : '', want); }
for(const [t, owed, want] of [['yhdeksäntoista seuraava pelaaja Aleksi ohi', 0, 'yhdeksäntoista|seuraava pelaaja Aleksi|ohi'], ['seitsemän yheksäntoista', 0, 'seitsemän|yheksäntoista'], ['kaksikymmentä viisi', 0, 'kaksikymmentä viisi'], ['kaksikymmentä viisi', 2, 'kaksikymmentä|viisi'], ['tripla kakskyt', 0, 'tripla kakskyt']])
    check('apart', t, I.apart([{ text: t, p: 1 }], names, owed).map(x => x[0].text).join('|').toLowerCase(), want.toLowerCase());

// What comes of a word next to what the camera has seen. in: the darts, seen by the camera unless there is none; now: see decide.
const dart = ([val, mult = 1, near = {}], camera) => ({ val, mult, ...(camera ? { near: { [`${val}x${mult}`]: 0, ...near } } : {}) });
const plan = (text, darts, now, o = {}) => {
    const camera = !(now && now.camera === false), parts = darts.map(d => dart(d, camera)), p = I.decide([{ text, p: 1 }], { sums: true, x01: true, double: true, score: 301, typed: false, parts, thrown: parts.length, fix: true, auto: true, now: { landed: 1, put: 5, turned: 20, owed: 0, names, ...now }, ...o });
    const a = p.action; return p.do === 'order' ? p.order : `${p.do}${!a ? '' : ` ${a.do === 'total' ? a.total : Object.entries(a.darts).map(([k, d]) => `${a.do === 'set' ? k : +k + 1}:${d.mult}x${d.val}`).join(' ')}`}`;
};
const quiet = { landed: 99 }, just = { landed: 2, put: 1 }, blind = { camera: false, landed: 99 };
for(const [t, darts, now, want, o] of [
    ['kumoa', [[5]], quiet, 'undo'], ['kumoa', [[5]], { clear: 0.2 }, 'none'], ['kumoa', [[5]], { clear: 0.2, half: { what: 'undo', ago: 3 } }, 'undo'], ['seuraava pelaaja', [[5], [20]], quiet, 'next'],
    ['kolmetoista', [[5]], {}, 'enter 2:1x13'], ['kolmetoista', [], quiet, 'none'], ['kolmetoista', [[5]], quiet, 'offer 1:1x13'], ['viisi', [[5]], just, 'agree'], // something landed, or not; the camera was first
    ['tripla kakskyt', [[20, 1, { '20x3': 4 }]], just, 'enter 1:3x20'], ['seitsemän', [[20]], just, 'offer 1:1x7'], ['seitsemän', [[20]], { ...just, half: { what: '7x1', ago: 3 } }, 'enter 1:1x7'], // right beside it, far from it, and said again
    ['kolmetoista', [[5]], { clear: 0.3 }, 'none'], ['ohi', [[5]], { clear: 0.3 }, 'none'], ['ohi', [[5]], {}, 'enter 2:1x0'],
    ['seitsemän', [], blind, 'enter 1:1x7'], ['viisi', [[7]], blind, 'enter 2:1x5'], ['viisi', [[5]], { ...blind, put: 1 }, 'agree'],
    ['toka oli tripla kakskyt', [[5], [1], [7]], quiet, 'enter 2:3x20'], ['ei kun kaheksantoista', [[5], [20], [1]], quiet, 'enter 3:1x18'], ['korjaus kuusi', [[5], [20], [9]], quiet, 'enter 3:1x6'],
    ['yhdeksän kuus', [[11, 3], [20], [9]], {}, 'offer 96'], ['sata kahdeksankymmentä', [], quiet, 'enter 180'], ['jäljellä neljäsataa', [], quiet, 'none'], ['mennään huomenna kaupunkiin', [[5]], {}, 'none'],
    ['kstikymmentä', [], {}, 'none'], ['stikymmentä', [], {}, 'offer 70'], ['kolmekymmentä', [], {}, 'enter 30'], ['satanelkyt', [], {}, 'enter 140'],
    ['ohi meni', [], {}, 'enter 1:1x0'], ['se meni ohi', [[5]], { owed: 1 }, 'enter 2:1x0'], ['meni ohi', [[5]], { clear: 0.2 }, 'none'], ['kaikki meni ohi', [], {}, 'enter 1:1x0 2:1x0 3:1x0'], ['tyhjänä kierros', [[5]], quiet, 'clear'],
    ['viisi', [[7], [19], [5]], { turned: 1, landed: 99 }, 'none', { back: true }],
    ['hei kumoa toista', [[5]], quiet, 'undo'], ['yks', [], { clear: 0.64 }, 'none'], ['yks', [], { clear: 0.9 }, 'enter 1:1x1'], ['ykkönen', [], { clear: 0.64 }, 'enter 1:1x1'], ['yks', [], { clear: 0.64, half: { what: '1x1', ago: 3 } }, 'enter 1:1x1'], ['yksi', [[5]], blind, 'enter 2:1x1'], ['viis', [], { clear: 0.64 }, 'enter 1:1x5']
]) check('decide', `${t} (${darts.map(d => d[0])})`, plan(t, darts, now, o), want);

// The same order in two hearings is as clear as the better one.
const twice = (a, b) => I.decide(I.ours([{ text: 'tyhjennä kierros', p: 0.5, clear: a }, { text: 'tyhjänä kierros', p: 0.5, clear: b }], { fix: true }), { sums: true, x01: true, score: 301, parts: [], thrown: 1, auto: true, now: { clear: a, names } }).do;
check('heard twice', 'one clear', twice(0.12, 0.96), 'order'); check('heard twice', 'none clear', twice(0.12, 0.2), 'none');

// A dart that hits the board is no word, and a word is no dart.
const { speechMeter } = require('./meter.js'), RATE = 16000, r = rng(5), sound = new Float32Array(4 * RATE).map(() => (r() - 0.5) * 0.002);
for(let i = 0; i < 0.25 * RATE; i++) sound[RATE + i] += (r() - 0.5) * 0.6 * Math.exp(-i / 700); // a thud at 1 s
for(let i = 0; i < 0.5 * RATE; i++) sound[2.4 * RATE + i] += 0.06 * Math.sin(Math.PI * i / (0.5 * RATE)) * [1, 2, 3, 4].reduce((a, k) => a + Math.sin(2 * Math.PI * 130 * k * i / RATE) / k, 0); // a voice at 2.4 s
const m = speechMeter(); let early = false;
for(let i = 0; i + 1024 <= sound.length; i += 1024) { m.add(sound.subarray(i, i + 1024)); if(i < 2.2 * RATE && m.speech) early = true; }
check('meter', 'thuds', m.thuds.length, 1); check('meter', 'no speech in a thud', early, false); check('meter', 'speech', m.speech && Math.abs(m.from / RATE - 2.45) < 0.12, true);
m.next(); check('meter', 'done with', m.speech, false);
// "Kaks-kyt": a burst without a pitch right after a voice, no louder than it, belongs to the word. A dart that lands while someone talks is louder.
const during = (loud) => {
    const r = rng(6), word = new Float32Array(2 * RATE).map(() => (r() - 0.5) * 0.002), w = speechMeter();
    for(let i = 0; i < 0.3 * RATE; i++) word[0.5 * RATE + i] += 0.06 * Math.sin(Math.PI * i / (0.3 * RATE)) * [1, 2, 3, 4].reduce((a, k) => a + Math.sin(2 * Math.PI * 130 * k * i / RATE) / k, 0);
    for(let i = 0; i < 0.2 * RATE; i++) word[0.88 * RATE + i] += (r() - 0.5) * loud * Math.exp(-i / 700);
    for(let i = 0; i + 1024 <= word.length; i += 1024) w.add(word.subarray(i, i + 1024));
    return w.thuds.length;
};
check('meter', 'the end of a word is no thud', during(0.1), 0); check('meter', 'a dart during talk', during(0.5), 1);
// The players' names are known: they are easily heard as numbers.
const G = require('./grammar.js'), end = (t, ...a) => { const x = G.sayings(...a).next(t.replace(/ /g, '')); return !!(x && x.end); };
for(const t of ['kumoa', 'ota se pois', 'tyhjennä kierros', 'palauta', 'seuraava pelaaja aleksi', 'anselmin vuoro', 'korjaus kuusi', 'kaks ohi', 'meni ohi']) check('grammar', t, end(t, false, names), true);
check('grammar', 'aleksi', end('aleksi', false, []), false);
// The small net of the orders next to the large one: 0 none, 1 undo, 2 redo, 3 next, 4 miss, 5 three misses, 6 clear, 7 pause, 8 go on.
const L = require('./letters.js'), small = (k, q) => Array.from({ length: 9 }, (_, i) => i === k ? q : i ? 0 : 1 - q);
for(const [t, p, clear, k, q, sec, want] of [
    ['tyhjin', 0.8, 0, 6, 0.8, 1.3, 'tyhjennä kierros'], ['tyhjin', 0.8, 0, 6, 0.6, 1.3, 'tyhjin'], ['oo', 0.8, 0, 6, 0.8, 1, 'oo'], ['oo', 0.8, 0, 6, 0.95, 1, 'tyhjennä kierros'],
    ['oo', 0.8, 0, 1, 0.95, 2, 'kumoa'], ['oo', 0.8, 0, 1, 0.8, 1, 'kumoa'], ['oo', 0.8, 0, 1, 0.8, 2, 'oo'], ['oo', 0.8, 0, 5, 0.8, 1, 'oo'], ['tunoa', 0.4, 0.3, 1, 0.6, 1, 'kumoa'], ['kumoa', 0.6, 0.1, 1, 0.6, 1, 'kumoa'],
    ['kakskyt', 0.9, 0.9, 1, 0.95, 1, 'kakskyt'], ['kuuskyt', 1, 0, 4, 0.95, 1, 'kuuskyt'], ['peru', 1, 0, 3, 0.8, 1, 'peru'], ['ohi', 1, 0.6, 5, 0.95, 1, 'kolme ohi'], ['toka meni ohi', 1, 0.6, 4, 0.95, 1.5, 'toka meni ohi'], ['tunua', 0.8, 0.6, 1, 0.1, 1, 'kumoa'], ['hei tonoa', 0.8, 0.6, 1, 0.1, 1, 'kumoa'], ['tunua', 0.8, 0.6, 1, 0.01, 1, 'tunua'], ['tunua', 0.8, 0.2, 1, 0.2, 1, 'tunua'], ['kuuma', 0.9, 0.7, 1, 0.3, 1, 'kuuma'], ['tuttua', 0.9, 0.7, 1, 0.3, 1, 'tuttua'], ['peruna', 1, 0.7, 3, 0.7, 1, 'peruna'], ['hieno heitto', 0.9, 0.9, 0, 0.9, 1, 'hieno heitto']
]) check('small net', `${t} ${k} ${q}`, L.withOrder([{ text: t, p, clear }], small(k, q), sec)[0].text, want);
// Talk that sounds a little like "nollaa" is at most half heard: it has to be said again.
for(const q of [0.65, 0.8]) check('small net', `mä nosta 6 ${q}`, L.withOrder([{ text: 'mä nosta', p: 0.34, clear: 0 }], small(6, q), 1.9)[0].p < 0.5, true);
console.log('Orders and the open microphone', ok, '/', n);
}
