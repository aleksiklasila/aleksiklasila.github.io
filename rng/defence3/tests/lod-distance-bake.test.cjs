'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const c=vm.createContext({self:{},console:{warn(){}},importScripts(){},Defence3Renderer3D:function(){},
    OffscreenCanvas:class {getContext(){return null;}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/audio_visual/renderer3d-lod-worker.js'),'utf8'),c);
const Baker=vm.runInContext('GpuSnapshots',c),b=Object.create(Baker.prototype);
// Each mip is rendered at its own size: its pixels are the resolved RGBA8
// framebuffer's as they are (MSAA has already weighted colour by coverage),
// rows flipped (the read back is bottom-up).
Object.assign(b,{sizes:[2,1],sheetWidth:3,pixels:new Uint8Array(3*2*4)});
b.pixels.set([10,20,30,40, 50,60,70,80, 1,2,3,4],0);          // bottom row: level 0 (two pixels), level 1
b.pixels.set([100,50,25,128, 200,100,50,255, 9,9,9,9],12);     // top row
const {levels,meta}=b.unpack([1,0,0,1],0,0);
assert.deepEqual(meta,[1,0,0,1]);
assert.deepEqual([...levels[0].color],[100,50,25,128,200,100,50,255,10,20,30,40,50,60,70,80],'rows flipped, bytes unchanged (no second premultiply)');
assert.equal(levels[0].size,2);
// Level 1, drawn at its own size, is scaled to level 0's mean colour and coverage (premultiplied: the small levels
// had their own brightness, a step at each switch of level): its pixel here is level 0's mean.
assert.deepEqual([...levels[1].color],[90,58,44,126]);
// Level 1 is the 1x1 square right of level 0 (its own rows from the sheet's first): a level already at level 0's
// mean is unchanged.
b.pixels.set([40,30,20,80, 40,30,20,80, 40,30,20,80],0);b.pixels.set([40,30,20,80, 40,30,20,80, 9,9,9,9],12);
assert.deepEqual([...b.unpack([1,0,0,1],0,0).levels[1].color],[40,30,20,80]);
// A level drawn empty (too small for any part) gets the mean colour.
b.pixels.set([0,0,0,0],8);
assert.deepEqual([...b.unpack([1,0,0,1],0,0).levels[1].color],[40,30,20,80]);
b.pixels.fill(0);
assert.deepEqual([...b.unpack([1,0,0,1],0,0).levels[0].color],new Array(16).fill(0),'transparent stays transparent');
assert.equal('mask' in b.unpack([1,0,0,1],0,0).levels[0],false);
// The frame is identical across LODs (one bounds a view), but perspective
// convergence changes with target size; each mip must represent its own
// camera distance.
Object.assign(b,{sx:1,sy:1,data:{positions:[-1,0,-1,1,2,1],details:new Float32Array(8),normals:new Float32Array(6)}});
const bounds=b.bounds(.2,.65),near=b.projection(bounds,32,1200),far=b.projection(bounds,4,1200);
assert.deepEqual([near[12],near[13]],[far[12],far[13]],'the same frame at every mip');
assert.ok(Math.abs(near[7]/far[7]-8)<1e-5);
assert.ok(near[7]<0,'capture has perspective depth, not an orthographic camera');
console.log('PASS: captures keep the rendered pixels (rows flipped) and sample each LOD at its target distance.');
