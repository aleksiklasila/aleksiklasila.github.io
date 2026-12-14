'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const c=vm.createContext({window:{},console,AREA_UNIT_TILE_EQUIVALENT:5});
vm.runInContext(read('src/audio_visual/renderer3d.js').replace('window.figureLodLevel = figureLodLevel','window.figureLodLevel = figureLodLevel; window.figureData = createFigureData'),c);
// The atlas must follow the actual model, including attached units. A change
// to the unit must propagate without a second version of its geometry.
const bake = c.window.Defence3Renderer3D.columnBakeData;
const roadster = c.window.figureData('serpent:engine',0);
assert.deepEqual(bake({modelKey:'unit_snake'}).positions,roadster.positions);
const yardStyle = {modelKey:'spawner_spawner'};
const unoccupied = bake(yardStyle);
const crew = c.window.figureData('crew:timber',0);
const yardMesh = bake({...yardStyle,miniature:{parent:yardStyle.modelKey,parentWidth:.95,parentHeight:.62,
    modelKey:'unit_collector',weaponType:'yard_timber',scaleX:.19,scaleY:.25,scaleZ:.19}});
assert.equal(yardMesh.positions.length,unoccupied.positions.length+crew.positions.length);
assert.ok(yardMesh.positions.every(Number.isFinite));
assert.ok(yardMesh.indices.every(i=>i<yardMesh.positions.length/3));
// The reduced wheels use fewer rim samples but retain all four tires and hubs.
const car=c.window.figureData('serpent:engine',2);
for(const side of [-1,1]) for(const end of [-1,1]) {
    const surfaces=new Set();
    for(const i of car.indices) if(car.positions[i*3]*side>.40 &&
        car.positions[i*3+2]*end>.16 && car.positions[i*3+1]<.45) surfaces.add(car.details[4*i]);
    assert.ok(surfaces.has(1) && surfaces.has(8),'tire and gold hub in each quadrant');
}
assert.ok(car.indices.length < roadster.indices.length*.8);
for(const kind of ['crew:timber','worker:hammer','figure:sword','mage:fire_staff']) {
    const corners = level => {
        const mesh=c.window.figureData(kind,level), set=new Set();
        for(const i of mesh.indices) set.add(mesh.positions.slice(i*3,i*3+3).join(',')+'/'+mesh.details[4*i]);
        return set;
    };
    assert.deepEqual(corners(2),corners(0),kind+' keeps all part corners and materials');
}
for(const kind of ['figure:sword','worker:hammer','mage:fire_staff','mage:water_staff','mage:ice_staff','mage:poison_staff','mage:laser_staff','tower','tower:fire','tower:sniper','tower:watch','tower:elements','portal','item:house','item','barrack:castle','barrack:arcane','workshop:builder_spawner','workshop:research']) {
    const full=c.window.figureData(kind,0);
    const height=data=>Math.max(...Array.from(data.positions).filter((_,i)=>i%3===1));
    for(const level of [1,2]) {
        const reduced=c.window.figureData(kind,level);
        assert.equal(height(reduced),height(full),`${kind} keeps its skyline at level ${level}`);
        for(const surface of [1,3,7,12,14]) {
            // Count distinct referenced corners, independent of UV seam duplication.
            const vertices=data=>{
                const points=new Set();
                for(const i of data.indices) if(data.details[4*i]===surface)
                    points.add(data.positions.slice(3*i,3*i+3).join(','));
                return points.size;
            };
            // Cylindrical openings retain their surface with fewer segments.
            assert.ok(vertices(reduced)>=vertices(full)*.60,`${kind} retains eyes/dark openings at level ${level}`);
        }
    }
    if(kind.startsWith('mage:')) {
        for(const level of [0,1,2]) {
            const mesh=c.window.figureData(kind,level);
            let shaftTop=0, headBase=Infinity, headTop=0;
            for(let i=0;i<mesh.positions.length/3;i++) {
                if(mesh.details[i*4+1]!==-1) continue;
                const y=mesh.positions[i*3+1], material=mesh.details[i*4];
                if(material===5) shaftTop=Math.max(shaftTop,y);
                if(material===7 || (material===2 && y>.9)) {
                    headBase=Math.min(headBase,y);
                    headTop=Math.max(headTop,y);
                    assert.ok(Math.abs(mesh.details[i*4+2]-.65)<1e-5,'staff head shares the casting pivot');
                }
            }
            assert.ok(headBase<=shaftTop && headTop>1,kind+' retains an attached staff head at level '+level);
        }
    }
}
const turretKinds=['tower','tower:twin','tower:sniper','tower:fire','tower:water','tower:ice','tower:poison','tower:laser','tower:watch','tower:sand','tower:elements'];
for (const kind of turretKinds) for (const lod of [0,1,2]) {
    const mesh=c.window.figureData(kind,lod);
    const top=[];
    const sockets=new Set();
    let reach=0, highestPart=0;
    for (let i=0;i<mesh.positions.length/3;i++) {
        const y=mesh.positions[i*3+1];
        if(mesh.details[i*4]===4) {
            assert.equal(mesh.details[i*4+3],1,'map image remains world-aligned');
            top.push(y);
            continue;
        }
        if(y<.54) assert.equal(mesh.details[i*4+1],11,kind+' pedestal is stationary');
        if(kind==='tower:laser' && mesh.details[i*4]===7) {
            for(const axis of [0,2]) {
                const value=mesh.positions[i*3+axis];
                if(Math.abs(value)>.47) sockets.add(axis+':'+Math.sign(value));
            }
        }
        highestPart=Math.max(highestPart,y);
        if(y>.7) reach=Math.max(reach,mesh.positions[i*3+2]);
    }
    if(kind==='tower:laser') assert.equal(sockets.size,4,'laser has four cardinal emitters');
    assert.equal(top.length,4,kind+' has one top panel');
    assert.ok(top.every(y=>y===top[0] && y>highestPart),kind+' keeps its entire icon above the rotating geometry');
    if(kind==='tower:elements') {
        const rings=new Set();
        for(let i=0;i<mesh.positions.length/3;i++) {
            const y=mesh.positions[3*i+1];
            if(y>.63 && y<1.04) rings.add(mesh.details[i*4]);
        }
        assert.deepEqual([...rings].filter(id=>id!==1),[9,8,11,3],'four colored bands');
        assert.ok(mesh.indices.length/3<220,'drum stays below the turret geometry budget');
    } else if(kind==='tower:watch') {
        assert.ok(mesh.details.some((v,i)=>i%4===1 && v===12),'lighthouse has a rotating lantern');
        assert.ok(!mesh.details.some((v,i)=>i%4===0 && v===3),'no cyan radar receiver');
    } else assert.ok(reach>.35,kind+' retains a forward-facing turret above the deck');
}
for(const yard of ['spawner','astar_spawner','builder_spawner','healer_spawner','research','salvager']){
    const kind='workshop:'+yard;
    const points=level=>{
        const m=c.window.figureData(kind,level),set=new Set();
        for(let i=0;i<m.positions.length;i+=3)set.add(m.positions.slice(i,i+3).join(',')+':'+m.details[i/3*4]);
        return set;
    };
    assert.deepEqual(points(2),points(0),kind+' keeps all visible workbench corners and materials');
}
const Renderer=c.window.Defence3Renderer3D;
for (const [yard,type] of [['spawner','collector'],['astar_spawner','astar_collector'],['salvager','salvager_unit'],['research','researcher_unit']]) {
    const stand=Renderer.workshopMiniature('spawner_'+yard);
    const style={modelKey:'unit_'+type,weaponType:stand.job};
    const mesh=Renderer.columnBakeData(style);
    let min=Infinity,max=-Infinity;
    for(let i=0;i<24;i++) {
        const p=Renderer.columnPose(style,mesh,i*Math.PI/6,0,0,0);
        for(let j=1;j<p.length;j+=3) {
            assert.ok(stand.y*.62+p[j]*.25 < .655*.62,yard+' clears the sign throughout its work cycle');
            if(mesh.details[(j-1)/3*4+1]>=9) {
                min=Math.min(min,p[j]);max=Math.max(max,p[j]);
            }
        }
    }
    assert.ok(max-min>.12,yard+' has moving tools');
}
const R=Object.create(c.window.Defence3Renderer3D.prototype),draws=[];
R.gl={};R.getFigureMesh=()=>({});R.getFlatAtlas=()=>({layerFor:()=>0});
R.drawTexturedInstanceRange=d=>draws.push(d);
c.window.Defence3Renderer3D.PersistentInstances.prototype.upload=function(){return {};};
c._detailViewKey=()=>String(c.view||0);c._detailScore=()=>10;c._detailPick=(scores)=>Array.from(scores,(_,i)=>i).filter(i=>scores[i]>0);
c._structureDetailCandidates=()=>[];
vm.runInContext(read('src/audio_visual/renderer.js').match(/function _cmBaseHeight[\s\S]*?\r?\n}\r?\n/)[0],c);
// (A remembered unit near the camera: its live detail; none here.)
vm.runInContext('function _cmRememberedNear() { return false; }', c);
const n=7,F={n,cap:n};
for(const key of ['x','y','px','py','r','id','energy','flags','type','owner','facing','mode','vision','prate','amount','phase'])F[key]=new Float32Array(n);
F.x.fill(16000);F.y.fill(16000);F.px.fill(15996);F.py.fill(16000);F.r.fill(8);F.energy.fill(100);F.type.fill(1);F.vision.fill(3);F.amount.fill(1);
F.id.set([0,1,2,3,4,5,6]);F.energy[2]=0;F.flags[3]=65536;F.flags[4]=1024;
const lookup=new Float32Array(64);lookup[60]=1;
const A={catalog:{width:2,lookup,styles:[{modelKey:'unit_norm',weaponType:'sword',scaleX:1,scaleY:1.45,bakeHeight:3,color:'#fff'}]},panels:[{}]};
const C={units:F,unitCandidates:Array.from({length:n},(_,s)=>({_s:s})),detailMask:new Uint8Array(n),detailMaskVersion:1,colors:Array(9).fill('#08f'),fullVisibility:true,tile:32,alpha:.25};
C.detailMask[0]=255;
const S=R.drawColumnModels(C,{worldWidth:1000},A);
// (A remembered unit (flags 65536) is a frozen picture of its columns: the middle models draw it too.)
assert.equal(S.count,4,'unselected, live units, visible or remembered, enter the middle layer');
assert.deepEqual(Array.from(S.masks[1]),[255,255,0,255,0,255,255]);
const record=draws[0],data=Array.from(S.groups.values())[0].storage.data;
assert.equal(record.count,4);
// (The size follows the footprint: (2r - 1) * 1.4 / tile, r = 8.)
assert.ok(Math.abs(data[5]-(15*1.4/32)*1.45*3)<1e-6,'height matches the close model, including its baked sight scale');
assert.equal(data[3],-4/32,'GPU retains interpolation offset');
assert.equal(data[19],1,'middle models are opaque');
const version=S.version;R.drawColumnModels(C,{worldWidth:1000},A);assert.equal(S.version,version,'camera-only stable frames reuse instance storage');
C.detailMask[1]=255;C.detailMaskVersion++;R.drawColumnModels(C,{worldWidth:1000},A);
assert.equal(S.count,3,'promotion to full detail removes exactly one middle instance');
assert.equal(S.masks[1][1],255,'promotion never opens a hole in the far mask');
F.energy[5]=0;c.view=1;R.drawColumnModels(C,{worldWidth:1000},A);assert.equal(S.count,2,'retirement cannot retain a stale middle model');
// Sparse groups keep a ten-pixel unit as a mesh. At eight pixels the
// king's crown still warrants geometry after ordinary units switch.
const originalScore=c._detailScore;
let footprint=10;
c._detailScore=(x,z,size,flat,retained,minimum)=>footprint>=minimum?10:0;
c.view++;R.drawColumnModels(C,{worldWidth:1000},A);
assert.equal(S.count,2);
footprint=8;
c.view++;R.drawColumnModels(C,{worldWidth:1000},A);
assert.equal(S.count,0);
A.catalog.kingCode=1;
c.view++;R.drawColumnModels(C,{worldWidth:1000},A);
assert.equal(S.count,2);
c._detailScore=originalScore;
// Workshops keep their fixed height and the actual timber sign in the middle
// pass. Losing either makes a whole row flash to short player-colored boards.
const B={n:1,cap:1};
for(const key of ['x','y','gx','gy','alive','energy','kind','type','utype','vision','flags','owner','amount','angle'])B[key]=new Float32Array(1);
B.x[0]=B.y[0]=32;B.kind[0]=2;B.alive[0]=1;B.energy[0]=100;B.vision[0]=.6;
const sign={timber:true};R.getFlatAtlas=()=>({layerFor:canvas=>canvas===sign?7:0});
c._structureDetailCandidates=()=>[0];
const lookupB=new Float32Array(32);lookupB[8]=1;
const AB={catalog:{width:1,stride:25,lookup:lookupB,styles:[{modelKey:'spawner_builder_spawner',color:'#354',scaleX:.95/.94,scaleY:.62/.94,preserveModelHeight:true,statusTextureCanvas:sign}]},panels:[{}]};
const CB={structures:B,detailMaskS:new Uint8Array(1),detailMaskVersionS:1,colors:Array(9).fill('#08f'),fullVisibility:true,tile:32,alpha:1};
const SB=R.drawColumnModels(CB,{worldWidth:100},AB),db=Array.from(SB.groups.values())[0].storage.data;
assert.ok(Math.abs(db[5]-.62)<1e-6,'workshop height does not shrink with vision');
assert.equal(db[27],7,'middle workshop displays the timber sign instead of bare owner color');
console.log('PASS: dark landmarks, opaque middle models, matching scale, disjoint masks, interpolation and buffer reuse.');
