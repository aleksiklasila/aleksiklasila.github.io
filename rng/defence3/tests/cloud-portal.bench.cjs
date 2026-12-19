// Cloud portals under the most load they can get: a repeatable benchmark. Real simulation thread and helpers, no
// rendering or transport. Run serially, nothing else running.
//
//   Units: max-level, max-research armies packed round their portals at one end of a big map, the partners at the
//   other end, rallied within 50 tiles of them. Prints crossings a second.
//     node --max-old-space-size=8192 tests/cloud-portal.bench.cjs --mode=units --units=500000
//   Structures: each player's building limit filled with max-level, max-research structures in five blocks chained into
//   one group by all four pairs; a portal destroyed, then built again, over and over. Prints how many ticks the
//   group's new size took to apply.
//     node --max-old-space-size=8192 tests/cloud-portal.bench.cjs --mode=structures
//
// The cost of clouds: the same with --clouds=0 (no portals; the structures' cycle takes away a plain one instead).
// What of it is the crowd's own: --clouds=0 --near, the same armies pressing on the places the portals would stand.
// --profile: the helpers' time by function (names: the diagnostic binary of CHAOS_SPIKES_BENCHMARK.md).
// Options: --units=N (both teams) --pairs=1..4 (units: pairs a player) --two-way (half start at the far end) --ticks=N
// --warmup=N --cycle=N (ticks between a portal's loss and its return; units: 0 none) --dk=N --helpers=N --map=N
// --pace=ms (a base tick, 50) --structures=N (a player, 0 the limit) --out=file.json --against=file.json (prints both) --seed=N
'use strict';
const fs = require('node:fs'), path = require('node:path'), { performance } = require('node:perf_hooks');
const arg = (k, v) => process.argv.find(a => a.startsWith('--' + k + '='))?.slice(k.length + 3) ?? v, num = (k, v) => Number(arg(k, v));
const mode = arg('mode', 'units'), units = num('units', mode === 'units' ? 500000 : 20000), pairs = num('pairs', 4), clouds = num('clouds', 1) !== 0;
const ticks = num('ticks', 400), warmup = num('warmup', 40), dk = num('dk', 1), helpers = num('helpers', 8), cycle = num('cycle', mode === 'units' ? 0 : 40);
const pace = num('pace', 50), near = process.argv.includes('--near');
const twoWay = process.argv.includes('--two-way'), out = path.resolve(arg('out', `tests/test-runs/cloud-portal/${mode}${clouds ? '' : '-none'}.json`));
if (!['units', 'structures'].includes(mode)) throw new Error('--mode=units or structures');
if (helpers) globalThis.self = { crossOriginIsolated: true };
const H = require('./net-harness.cjs');
const controls = require('./menu-limits.cjs').controls({ ...H.SMALL_MATCH_CONTROLS, 'cfg-mapsize': String(num('map', 1024)), 'cfg-map-type': 'arena', 'cfg-full-vis': 'full',
    'cfg-max-pop': String(Math.ceil(units / 2) + 64), 'cfg-starting-energy': '1000000000000000', 'cfg-starting-astar': '1000000000000000' });
const inst = new H.World({ controls }).spawn('cloudbench', { controls, simWorker: false });
inst.scratch.now = () => performance.now();
if (helpers) { inst.scratch.Worker = require('./real-sim-helper.cjs'); inst.eval(`Worker=__scratch.Worker;navigator.hardwareConcurrency=32;simParallelInit('',${helpers});`); }
inst.eval(`MAX_THING_LEVEL=20;MAX_RESEARCH_LEVEL=10;applyMainMenuControlsToRuntimeState();
(()=>{const R={};for(const id of ['unit:norm','unit:tank','unit:fast','building:house','building:pistol','building:farm','building:barrack_norm']){const p=parseStartingThingId(id),th=p&&getResearchThing(p.kind,p.key);if(!th||!th.stats)continue;R[id]={};for(const s of th.stats)R[id][s.statKey]=MAX_RESEARCH_LEVEL;}
 const n=${units}/2-1,f=Math.floor;startingResourcesConfig=normalizeStartingResourcesConfig({spawnCounts:{'unit:king':{1:1},'building:house':{1:1},'unit:norm':{20:f(n*.6)},'unit:fast':{20:f(n*.25)},'unit:tank':{20:f(n*.15)}},researchLevels:R});})();
startSoloGame();`);
const setup = JSON.parse(inst.eval(`JSON.stringify((()=>{
 const W=GRID_W,HH=GRID_H,B=__scratch.B={pairs:[],seen:null,t:0,lost:null,log:[]},far=W-70;
 const floor=(x,y)=>{if(x<2||y<2||x>=W-2||y>=HH-2)return false;const c=grid[y][x];return !getTileEntityRef(x,y)&&!cellItemGet(c)&&!getGoldMineAt(x,y);};
 const open=(x,y)=>{if(!floor(x,y))return false;const c=grid[y][x];if(cellType[c-1]!==TYPE_FLOOR){cellType[c-1]=TYPE_FLOOR;simMoveTileTypeChanged(x,y);}return true;};
 B.finish=(e)=>{e.energy=e.maxEnergy;markConstructionComplete(e);};
 B.put=(key,x,y,o,lvl)=>{if(!open(x,y)||!placeBuilding(x,y,key,o,{ignorePlacementRules:true,silent:true}))return null;const e=getTileEntityRef(x,y)||cellItemGet(grid[y][x]);
  if(lvl>1){const s=getRequiredStacksForLevel(lvl);e.stacks=e.effectiveStacks=s;e.level=e.effectiveLevel=e.potentialEffectiveLevel=lvl;upkeepThingDirty(e);const t=calculateItemStats(key,lvl,o);if(t&&Number.isFinite(t.maxEnergy))e.maxEnergy=Math.max(1,Math.floor(t.maxEnergy));if(e.updateStats)e.updateStats();}
  B.finish(e);return e;};
 const out={map:W,limit:getPlayerStructureLimit(),pop:getConfiguredMaxPop(),structures:[0,0]};
 if(${mode === 'units'}){
  // Each team in its half: its portals by their pairs down the west side, the partners in the east.
  for(let o=0;o<2;o++)for(let p=0;p<${pairs};p++){
   const y=Math.floor(HH/2*(o+(p+.5)/${pairs})),A=[70,y],Z=[far,y];
   for(const [x,yy]of [A,Z])for(let b=-2;b<=2;b++)for(let a=-2;a<=2;a++)open(x+a,yy+b);
   const P={o,p,A,Z,e:[null,null]};
   // (Without clouds: a plain tower in each one's place.)
   P.keys=${clouds}?['cloud_'+p+'a','cloud_'+p+'b']:['sniper','sniper'];P.e[0]=B.put(P.keys[0],...A,o,1);P.e[1]=B.put(P.keys[1],...Z,o,1);if(!P.e[0]||!P.e[1])throw Error('portal '+o+' '+p);
   B.pairs.push(P);
  }
  // The armies, 16 px apart, in squares round their portals (two ways: every second one round the partner).
  const own=[[],[]];for(const u of units)if(!u.isKing&&u.owner<2)own[u.owner].push(u);
  B.groups=[];
  for(let o=0;o<2;o++){const Ps=B.pairs.filter(P=>P.o===o),per=Math.ceil(own[o].length/(Ps.length*${twoWay ? 2 : 1}));let k=0;
   for(const P of Ps)for(let w=0;w<${twoWay ? 2 : 1};w++){
    const us=own[o].slice(k,k+per);k+=per;const [cx,cy]=w?P.Z:P.A,hh=Math.min(Math.floor(HH/2/${pairs})-4,Math.ceil(Math.sqrt(us.length)/2)),ww=Math.ceil(us.length/(hh*2));
    let x0=Math.max(4,Math.min(W-6-Math.ceil(ww/2),cx-Math.floor(ww/4))),y0=cy-Math.floor(hh/2);let i=0;
    for(let r=0;i<us.length&&r<4000;r++)for(let c=0;c<hh*2&&i<us.length;c++){const x=x0*TILE+8+r*16,y=y0*TILE+8+c*16,gx=Math.floor(x/TILE),gy=Math.floor(y/TILE);if(gx>=W-3||cellType[grid[gy][gx]-1]!==TYPE_FLOOR||getTileEntityRef(gx,gy))continue;const u=us[i++];u.x=u.prevX=x;u.y=u.prevY=y;updateUnitSpatial(u);}
    B.groups.push({o,ids:us.map(u=>u.id),to:w?P.A:P.Z,at:w?P.Z:P.A});
   }}
  out.units=units.length;out.groups=B.groups.length;
 }else{
  const cap=Math.min(${num('structures', 0)}||1e9,out.limit-16);
  for(let o=0;o<2;o++){
   const per=Math.floor(cap/5),side=Math.ceil(Math.sqrt(per)),blocks=[];let n=0;
   const kinds=['house'];
   for(let b=0;b<5;b++){const x0=20+(b%3)*(side+30),y0=20+o*Math.floor(HH/2)+(b/3|0)*(side+30);const E=[];
    for(let i=0;i<per&&n<cap;i++){const x=x0+i%side,y=y0+(i/side|0);const e=B.put('house',x,y,o,20);if(e){n++;E.push(e);}}
    blocks.push({x0,y0,E});}
   out.structures[o]=n;
   // (Each pair: at the middle of a block's east side and of the next one's west side.)
   const P=[];for(let p=0;p<4;p++){const a=blocks[p],b=blocks[p+1],m=Math.floor(side/2);const A=[a.x0+side,a.y0+m],Z=[b.x0-1,b.y0+m];
    const q={o,p,A,Z,keys:${clouds}?['cloud_'+p+'a','cloud_'+p+'b']:['pistol','pistol'],e:[null,null]};q.e[0]=B.put(q.keys[0],...A,o,1);q.e[1]=B.put(q.keys[1],...Z,o,1);if(!q.e[0]||!q.e[1])throw Error('portal '+p);P.push(q);}
   B.pairs.push(...P);(B.probe||=[]).push({first:blocks[0].E[0],last:blocks[4].E[0]});
  }
 }
 recalculateAdjacency(true);simDk=${dk};simMatchPrepare();
 return out;})())`));
console.log('setup', JSON.stringify(setup));
// Coarse phases: what a slow tick's time went to.
inst.eval(`(()=>{const S=__scratch;S.ph={};S.stack=[];S.on=false;for(const name of ['navTick','processActions','simMoveRun','combatScanRun','statusPrepassRun','towersTick','occupancyPrepareMovement','recalculateAdjacency','runUnitSeparationPass','updateAllPlayerVisibility','simParallelRun','simParallelBackgroundWait','simUnitStateCollect','unitEventsRun','pendingPathsTick','structCompleteHooks','structDestroyTiles','placeBuilding','navPublish','runQueuedOrders','simRustDirect']){
 let f;try{f=eval(name);}catch(e){continue;}if(typeof f!=='function')continue;
 const w=function(){if(!S.on)return f.apply(this,arguments);const fr={c:0},t=S.now();S.stack.push(fr);try{return f.apply(this,arguments);}finally{const d=S.now()-t;S.stack.pop();const l=name==='simParallelRun'||name==='simRustDirect'||name==='simParallelBackgroundWait'?name+':'+arguments[0]:name;S.ph[l]=(S.ph[l]||0)+d-fr.c;if(S.stack.length)S.stack[S.stack.length-1].c+=d;}};eval(name+'=w');}
 const B=__scratch.B;B.order=()=>{const A=[];for(const g of B.groups||[]){const r=n=>((B.sd=(B.sd||${num('seed', 7)})*16807%2147483647)%(2*n+1))-n;const to=${near}?g.at:g.to,d=${near}?3:50,gx=Math.max(4,Math.min(GRID_W-5,to[0]+r(d))),gy=Math.max(4,Math.min(GRID_H-5,to[1]+r(d)));const t=findNearestWalkable(gx,gy);A.push({o:g.o,a:{action:'move',unitIds:g.ids,targetX:t.x*TILE+16,targetY:t.y*TILE+16}});}return A;};
 // The units that came out of a portal in the last step (unit.mvReady: cld.rs came_out).
 B.crossed=()=>{const C=_simUnitState.columns.mvReady,n=_simUnitState.cap;let k=0;for(let i=0;i<n;i++)if(C[i]<0&&(~C[i]>>4)===2)k++;return k;};
 // (Those beside their portal it had no room for on the other side: unit.mvOut 8.)
 B.waiting=()=>{const O=_simUnitState.columns.mvOut,n=_simUnitState.cap;let k=0;for(let i=0;i<n;i++)if(O[i]===8)k++;return k;};
 B.by=()=>{const C=_simUnitState.columns.mvReady,n=_simUnitState.cap;let k=0;for(let i=0;i<n;i++)if(C[i]<0&&(~C[i]&15)<8)k++;return k;};
 B.group=()=>B.probe.map(p=>p.first.effectiveGroupSize+'/'+p.last.effectiveGroupSize);
 B.event=(i,loss)=>{const P=B.pairs[i%B.pairs.length],[x,y]=P.Z;if(loss){structDestroyTiles([y*GRID_W+x],1);return;}const key=P.keys?P.keys[1]:'cloud_'+P.p+'b';if(!B.put(key,x,y,P.o,1))throw Error('rebuild '+i);};
})()`);
const rows = [], events = [];
let orders = mode === 'units' ? inst.eval('(__scratch.orders=__scratch.B.order(),__scratch.orders.length)') : 0, pending = null, prevGroup = '';
let cpu0 = process.cpuUsage();
(async () => {
const t0 = warmup, total = warmup + ticks;
const helperPool = process.argv.includes('--profile') ? require('./real-sim-helper.cjs').instances || [] : [];
for (let t = 0; t < total; t++) {
    if (t === t0) await Promise.all(helperPool.map(w => w.benchProfile('start', 1000)));
    let ev = '', pre = '';
    if (orders && t === 4) { pre = 'for(const q of __scratch.orders)processAction(q.a,q.o);'; ev = 'order'; }
    if (cycle && t >= t0 && (t - t0) % cycle === 0) { const k = (t - t0) / cycle, loss = k % 2 === 0; { pre += `__scratch.B.event(${k >> 1},${loss});`; ev = loss ? 'lost' : 'built'; pending = { t, ev, at: -1 }; events.push(pending); } }
    const c0 = process.cpuUsage(), a = performance.now();
    inst.eval(`__scratch.ph={};__scratch.on=true;${pre}gameTick();currentTick++;__scratch.on=false`);
    const ms = performance.now() - a, c = process.cpuUsage(c0);
    const row = { t, ms, cpu: (c.user + c.system) / 1000, ev, ph: JSON.parse(inst.eval('JSON.stringify(__scratch.ph)')) };
    if (mode === 'units') { row.crossed = inst.eval('__scratch.B.crossed()'); row.waiting = inst.eval('__scratch.B.waiting()'); }
    else { const g = JSON.stringify(inst.eval('__scratch.B.group()')); if (g !== prevGroup) { if (pending && pending.at < 0) pending.at = t; prevGroup = g; row.group = g; } }
    if (mode === 'units' && t % 50 === 0) row.by = inst.eval('__scratch.B.by()');
    rows.push(row);
    // (As in a match: steps start 50 ms apart (the helpers' time for background work), a late one at once. --pace=0: back to back.)
    const left = pace * dk - (performance.now() - a);
    await new Promise(r => left > 1 ? setTimeout(r, left) : setImmediate(r));
}
if (helperPool.length) {
    const by = new Map(); let all = 0;
    for (const { profile: p } of await Promise.all(helperPool.map(w => w.benchProfile('stop')))) {
        const at = new Map(p.nodes.map(n => [n.id, n.callFrame]));
        p.samples.forEach((id, i) => { const f = at.get(id), d = p.timeDeltas[i] / 1000; if (/^\((idle|program|root)/.test(f.functionName)) return; all += d; by.set(f.functionName, (by.get(f.functionName) || 0) + d); });
    }
    console.log('helpers', (all / ticks).toFixed(1), 'ms a tick:', [...by].sort((a, b) => b[1] - a[1]).slice(0, num('top', 40)).map(([k, v]) => k + ' ' + (v / ticks).toFixed(2)).join('\n  '));
}
if (inst.eval('!!gameOver')) throw new Error('the match ended: nothing measured');
const steady = rows.slice(t0), sorted = steady.map(r => r.ms).sort((a, b) => a - b), q = p => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const med = q(.5), sum = (a, f) => a.reduce((n, r) => n + f(r), 0), r2 = x => Math.round(x * 100) / 100;
const slow = steady.map((r, i) => [r, i + t0]).filter(([r]) => r.ms > med * 1.35 + 1);
const result = { mode, clouds, units, pairs, twoWay, dk, helpers, cycle, ticks, setup,
    tick: { mean: r2(sum(steady, r => r.ms) / steady.length), p50: r2(med), p95: r2(q(.95)), p99: r2(q(.99)), max: r2(q(1)), slow: slow.length }, cpuMsPerTick: r2(sum(steady, r => r.cpu) / steady.length),
    orderTick: rows.find(r => r.ev === 'order') ? r2(rows.find(r => r.ev === 'order').ms) : undefined };
if (mode === 'units') { const per = steady.map(r => r.crossed); result.crossings = { total: sum(rows, r => r.crossed), perSecond: r2(sum(steady, r => r.crossed) / (steady.length * dk / 20)), peakTick: Math.max(...per), noRoomPerTick: r2(sum(steady, r => r.waiting) / steady.length) }; result.byPortalAtEnd = inst.eval('__scratch.B.by()'); }
else result.applied = { events: events.length, missed: events.filter(e => e.at < 0).length, ticks: events.filter(e => e.at >= 0).map(e => e.at - e.t), groups: inst.eval('__scratch.B.group()') };
const A = inst.eval('JSON.stringify(occupancyAudit()||null)'); result.occupancyOk = A === 'null' ? true : JSON.parse(A).ok;
result.slowest = steady.map((r, i) => i + t0).sort((a, b) => rows[b].ms - rows[a].ms).slice(0, 5).map(t => ({ t, ev: rows[t].ev, around: [t - 1, t, t + 1].map(x => rows[x] ? r2(rows[x].ms) : null),
    grew: Object.entries(rows[t].ph).map(([k, v]) => [k, r2(v - ((rows[t - 1]?.ph[k] || 0) + (rows[t + 1]?.ph[k] || 0)) / (rows[t + 1] ? 2 : 1)), r2(v)]).sort((a, b) => b[1] - a[1]).slice(0, 4) }));
result.phases = Object.fromEntries(Object.entries(steady.reduce((o, r) => { for (const k in r.ph) o[k] = (o[k] || 0) + r.ph[k] / steady.length; return o; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => [k, r2(v)]));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ ...result, rows }));
const line = r => JSON.stringify({ clouds: r.clouds, tick: r.tick, cpuMsPerTick: r.cpuMsPerTick, orderTick: r.orderTick, crossings: r.crossings, applied: r.applied && { ...r.applied, ticks: r.applied.ticks.join(',') } });
console.log('result', line(result), 'occupancy', result.occupancyOk);
console.log('phases', JSON.stringify(result.phases));
for (const s of result.slowest) console.log('slow', JSON.stringify(s));
if (arg('against')) console.log('against', line(JSON.parse(fs.readFileSync(arg('against'), 'utf8'))));
process.exit(result.occupancyOk ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
