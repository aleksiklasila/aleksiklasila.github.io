'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../src/sim/sim_client.js'),'utf8');
let freezes=0,touches=0;
class View {
    constructor(id,s){this.id=id;this._s=s;this.dead=false;}
    _freeze(){freezes++;this.lastX=c._pageFrame.x[this._s];this._s=-1;}
}
const c=vm.createContext({ perMatch: f => f(),PageUnit:View,_pageSlotViews:[],_pageUnitsById:new Map(),
    // (Dead views frozen together, sim_frame.js pageUnitsFreeze: here each its own.)
    pageUnitsFreeze:(views,slots,n)=>{for(let j=0;j<n;j++)views[j]._freeze();}});
vm.runInContext(source.slice(source.indexOf('function _simClientUpdateStableSlots('),source.indexOf('function _simClientApplyFrame(')),c);
// (Views made when first read: sim_client.js pageSlotView; each id's slot: sim_frame.js _pageIdSlot.)
vm.runInContext(source.slice(source.indexOf('// (A view written at slot s'),source.indexOf('let _pageViewStamp')),c);
const frameSrc=fs.readFileSync(path.join(__dirname,'../src/sim/sim_frame.js'),'utf8');
vm.runInContext(frameSrc.slice(frameSrc.indexOf('let _pageIdSlot'),frameSrc.indexOf('function _pageResolveDetailRef(')),c);
const n=100000,old={n,id:Int32Array.from({length:n},(_,i)=>i),x:Float32Array.from({length:n},(_,i)=>i*3)};
for(let s=0;s<n;s++){const v=new View(s,s);Object.defineProperty(v,'_stamp',{set(){touches++;}});c._pageSlotViews[s]=v;c._pageUnitsById.set(s,v);}
c._pageFrame=old;
vm.runInContext('pageIdSlotEnsure('+n+');for(let s=0;s<'+n+';s++)_pageIdSlot[s]=s;',c);
const retained=c._pageSlotViews[50],retired=c._pageSlotViews[7];
const next={n,count:n-1,id:old.id.slice(),order:Int32Array.from({length:n-1},(_,i)=>i<7?i:i+1)};next.id[7]=-1;
assert.equal(c._simClientUpdateStableSlots(next,old),true);
c._pageFrame=next;c._simPageUnitListFill();
const result=vm.runInContext('_simPageUnitList',c);
assert.equal(result.length,n-1);assert.equal(result[49],retained);
assert.equal(retired.dead,true);assert.equal(retired.lastX,21);assert.equal(freezes,1);assert.equal(touches,0);
assert.equal(c._pageUnitsById.has(7),false);
c._pageFrame={...next,x:old.x};
const reuse={n,count:n,id:next.id.slice(),order:Int32Array.from({length:n},(_,i)=>n-1-i)};reuse.id[7]=n+1;
assert.equal(c._simClientUpdateStableSlots(reuse,next),true);
c._pageFrame=reuse;c._simPageUnitListFill();
const reused=vm.runInContext('_simPageUnitList',c);
assert.equal(reused[n-8].id,n+1);assert.equal(c._pageUnitsById.get(50),retained);
const remap={...reuse,id:reuse.id.slice()};[remap.id[49],remap.id[50]]=[remap.id[50],remap.id[49]];
// (Units moved between slots (the relayout, a restore) keep their views in place: no freeze, identity kept, the new slots.)
const frozeBefore=freezes, at49=c._pageSlotViews[49];
assert.equal(c._simClientUpdateStableSlots(remap,reuse),true,'slot moves stay on the stable path');
assert.equal(freezes,frozeBefore,'moved units are not frozen');
assert.equal(c._pageSlotViews[49],retained);assert.equal(retained._s,49);assert.equal(c._pageSlotViews[50],at49);assert.equal(at49._s,50);
assert.equal(retained.dead,false,'fallback detection mutates nothing');
const previous={n:3,id:new Int32Array([1,2,3]),x:new Float32Array([100,200,300]),y:new Float32Array([30,40,50]),px:new Float32Array([0,100,200]),py:new Float32Array([10,20,30])};
const rebased={n:3,id:new Int32Array([1,9,-1]),x:new Float32Array([150,900,0]),y:new Float32Array([30,0,0]),px:new Float32Array([100,900,0]),py:new Float32Array([30,0,0]),renderBuckets:{}};
c._simClientRebaseFrame(rebased,previous,.5);
assert.deepEqual(Array.from(rebased.px),[50,900,0],'only matching live identities are rebased');
assert.equal(rebased.py[0],20);
assert.equal(rebased.renderMotionPad,100,'worker culling includes the entire rebased path');
console.log('PASS 100k-slot death, frozen final position, slot reuse, ordering and restore fallback without survivor writes');
