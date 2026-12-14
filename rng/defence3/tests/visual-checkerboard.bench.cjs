// Run from defence3 with NODE_PATH pointing to playwright. No simulation or networking.
// CASES=tower_fire,unit_snake FRAMES=90 node tests/visual-checkerboard.bench.cjs
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=process.cwd(), output=path.resolve(process.env.OUT||'visual-checkerboard.json');
const server=http.createServer((req,res)=>{
    const rel='.'+new URL(req.url,'http://localhost').pathname;
    const file=path.resolve(root,rel);
    if(!file.startsWith(root+path.sep))return res.writeHead(403).end();
    fs.readFile(file,(err,b)=>{
        if(err)return res.writeHead(404).end();
        res.writeHead(200,{'Content-Type':({'.js':'text/javascript','.html':'text/html','.css':'text/css','.wasm':'application/wasm'})[path.extname(file)]||'application/octet-stream'}).end(b);
    });
});
let browser;
(async()=>{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',headless:true});
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',err=>console.error(err.message.slice(0,200)));
    await page.goto('http://127.0.0.1:'+server.address().port+'/index.html');
    const info=await page.evaluate(async()=>{
        const R=ensure3DRendererInitialized();
        document.body.replaceChildren(R.canvas);
        viewW=1280;viewH=720;R.resize(viewW,viewH);R.setEnabled(true);
        R.layerAlpha=1;R.layerFlyTime=0;R.orbitPitch=1.48;R.orbitYaw=0;
        fullVisibility=true;renderDimensionMode='3d';
        _pageFrameStrings.push(...new Set([...Object.keys(BASE_UNIT_STATS),...Object.keys(BASE_CARD_TYPES)]));
        const A=R.prepareColumnAtlas();
        while(A.prepare){R.advanceColumnAtlas(A);await new Promise(r=>setTimeout(r,0));}
        if(A.workerFailed)throw Error('bake failed');
        const ext=R.gl.getExtension('WEBGL_debug_renderer_info');
        const roster=A.catalog.styles.filter(s=>s.unit||s.towerCap).map(s=>s.modelKey);
        return {gpu:ext?R.gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',roster};
    });
    const report={gpu:info.gpu,viewport:[1280,720],warmupFrames:30,mode:'3D static checkerboard, cyclic cross-team attacks, render only',results:[]};
    const cases=process.env.CASES?process.env.CASES.split(','):info.roster;
    for(const key of cases){
        if(!info.roster.includes(key))throw Error('Unknown checkerboard model '+key);
        const result=await page.evaluate(async({key,frames,views})=>{
            const R=renderer3dInstance, gl=R.gl, unit=key.startsWith('unit_'),type=key.slice(key.indexOf('_')+1);
            const n=unit?600000:60000, w=unit?1000:300, step=unit ? .32 : 1;
            const F={n,cap:n},code=_pageFrameStrings.indexOf(type);
            const A=R.prepareColumnAtlas(), s=A.catalog.styles.find(s=>s.modelKey===key);
            if(code<0 || !s)throw Error(key);
            for(const name of 'x y px py r id energy flags type owner facing mode vision prate amount phase alive kind utype angle gx gy'.split(' '))F[name]=new Float32Array(n);
            const C={units:unit?F:null,structures:unit?null:F,unitCandidates:[],colors:['#448aff','#ff4848',...Array(7).fill('#fff')],fullVisibility:true,tile:32,alpha:1,lightNorm:1,visibilityVersion:1};
            _fx.tickScale=1;_fx.full=true;_fx.minX=_fx.minZ=0;_fx.maxX=_fx.maxZ=400;
            const cap=Math.min(n,COMBAT_FX_CAPACITY), data=new Float32Array(8*cap), ids=new Int32Array(2*cap);
            const style=COMBAT_FX_STYLE[type]||0, kind=unit?(type==='snake'?8:COMBAT_FX.SLASH):type==='laser'?5:10;
            const vision=(unit?BASE_UNIT_STATS[type]:BASE_CARD_TYPES[type])?.visionRange||0;
            for(let i=0;i<n;i++){
                const row=Math.floor(i/w),col=i%w,x=10+(col+.5)*step,z=10+(row+.5)*step,owner=(col+row)&1;
                F.x[i]=F.px[i]=32*x; F.y[i]=F.py[i]=32*z;F.gx[i]=Math.floor(x);F.gy[i]=Math.floor(z);
                F.id[i]=i+1;F.owner[i]=owner;F.alive[i]=1;F.kind[i]=unit?7:0;
                F.energy[i]=100;F.vision[i]=vision;F.type[i]=F.utype[i]=code;F.r[i]=unit?8:14;
                F.angle[i]=F.facing[i]=col%2?Math.PI:0;
                if(Math.floor((i+1)*cap/n)>Math.floor(i*cap/n)){
                    const index=Math.floor(i*cap/n),j=index*8;
                    data[j]=kind;data[j+1]=x*32;data[j+2]=z*32;
                    data[j+3]=(x+(col%2?-1:1)*step)*32;data[j+4]=z*32;
                    data[j+5]=(i*37%100)/100*2;data[j+6]=style;
                    if(kind===10)ids[index*2]=-1;
                }
            }
            const far={data,ids,cap,head:0,serial:cap,clears:window.benchVersion=(window.benchVersion||0)+1,now:2,ts:1,volleys:true,flat:false,rest:1,ppt:3,full:true,minX:0,maxX:400,minZ:0,maxZ:400,tile:32};
            const snapshot={worldWidth:400,worldHeight:400,viewportWidth:1280,viewportHeight:720,flat2d:false,objects:[],columnLayers:C,
                fx:{total:0,far},camera:{centerX:10+w*step/2,centerZ:10+n/w*step/2,visibleWidth:400,visibleHeight:225}};
            const results=[], cx=snapshot.camera.centerX,cz=snapshot.camera.centerZ;
            const size=unit ? .55 : .94, mask=new Uint8Array(n),cache=new Map();
            const middle=[],visible=[],scores=new Float32Array(40000);
            const near={data:new Float32Array(8192*8),n:0,rest:1,detail:true,cycle:0,rows:8,perspective:true};
            const getMesh=R.getFigureMeshKey;
            const previousCandidates=_structureDetailCandidates;
            _structureDetailCandidates=()=>middle;
            const objectAt=i=>{
                let o=cache.get(i);if(o)return o;
                const tint=C.colors[F.owner[i]];
                o={modelKey:key,weaponType:s.weaponType,isFlying:s.isFlying,isWorker:s.isWorker,x:F.x[i]/32,z:F.y[i]/32,y:s.isFlying?.3:0,
                    scaleX:size*s.scaleX,scaleZ:size*s.scaleX,scaleY:size*s.scaleY,rotationY:s.fixedHeading?0:Math.PI/2-F.angle[i],
                    baseTint:tint,tint,baseSideTint:s.color,sideTint:s.color,moveAmount:0,walkPhase:0,lightLevel:1,alpha:1,
                    topTextureKey:key,topTextureCanvas:A.panels[A.catalog.styles.indexOf(s)],statusTextureCanvas:s.statusTextureCanvas};
                cache.set(i,o);return o;
            };
            const version=unit?'detailMaskVersion':'detailMaskVersionS';
            C[unit?'detailMask':'detailMaskS']=mask;
            C[version]=0;
            const cases=views.split(',');
            // The camera cases draw the full field through the column renderer.
            // Each forced case draws only the central patch, without attacks,
            // so changing a mesh cannot accidentally change the population.
            for(const view of cases){
                const forced=['full','lod','lod2'].includes(view), moving=view==='sweep';
                if(forced)R.getFigureMeshKey=function(o){
                    const k=getMesh.call(this,o);
                    return k?k.replace(/:lod2?$/,'')+(view==='full'?'':':'+view):k;
                };
                const times=[],samples=[];
                let last;
                // Evaluate the dense central window with the same pixel score and close-model budget.
                // Far columns still contain the whole field. Forced comparisons isolate one 16x16 patch.
                function setup(t){
                    const span=forced?step*29:view==='far'?400:view==='close'?13:view==='tilt'?52:13*Math.pow(6, .5-.5*Math.cos(t*2*Math.PI));
                    R.orbitPitch=forced ? .82 : view==='far'?1.48:view==='close' ? .68 : view==='tilt' ? .44 : .82+.28*Math.sin(t*2*Math.PI);
                    R.orbitYaw=moving ? .45*Math.sin(t*2*Math.PI):0;
                    Object.assign(snapshot.camera,{visibleWidth:span,visibleHeight:span*9/16,centerX:cx+(moving?12*Math.sin(t*2*Math.PI):0)});
                    R.buildViewProjection(snapshot);
                    mask.fill(0);C[version]++;snapshot.objects=[];visible.length=0;middle.length=0;C.unitCandidates=[];
                    snapshot.columnLayers=forced?null:C;
                    snapshot.fx=forced?null:{total:0,far,near};
                    if(view==='far')return;
                    const half=forced?8:Math.min(100,Math.ceil(span*1.6/step));
                    const col=Math.round((snapshot.camera.centerX-10)/step);
                    for(let y=n/w/2-half;y<n/w/2+half;y++)for(let x=col-half;x<col+half;x++){
                        const i=y*w+x;
                        if(forced){snapshot.objects.push(objectAt(i));continue;}
                        const px=_detailScore(F.x[i]/32,F.y[i]/32,size,false,false,6,1,Infinity);
                        if(!(px>0))continue;
                        scores[visible.length]=px>=(unit?24:18)?px:0;
                        visible.push(i);
                        if(unit)C.unitCandidates.push({_s:i});else middle.push(i);
                    }
                    for(const j of _detailPick(scores.subarray(0,visible.length),600)){
                        const i=visible[j];mask[i]=255;snapshot.objects.push(objectAt(i));
                    }
                }
                for(let i=-30;i<=frames;i++){
                    await new Promise(requestAnimationFrame);
                    if(i===-16||moving)setup(Math.max(i,0)/frames);
                    far.now=2+(i+36)%12*.16;
                    near.n=0;
                    for(let j=0;j<visible.length && near.n<8190;j++){
                        const slot=visible[j],x=F.x[slot]/32,z=F.y[slot]/32,tx=x+((slot%w)%2?-step:step);
                        if(Math.floor((slot+1)*cap/n)===Math.floor(slot*cap/n)||R.pixelsPerWorldAt(x,.3,z)<6)continue;
                        const age=far.now-data[8*Math.floor(slot*cap/n)+5];
                        if(kind===10)_fxNearVolley(near,1,x,z,tx,z,style,slot,age);
                        else _fxNearPut(near,kind,x,z,tx,z,style,slot,age/_FX_DURATION[kind]);
                    }
                    R.render(snapshot);
                    if(i>=0 && (!i||moving && i%10===0)){
                        const h={};
                        for(const o of snapshot.objects){const k=R.getFigureMeshKey(o);h[k]=(h[k]||0)+1;}
                        samples.push({frame:i,span:snapshot.camera.visibleWidth,centerPx:R.pixelsPerWorldAt(cx,0,cz),closeMeshes:h,nearRecords:near.n,middleCpu:forced?0:R.columnModels?.count,gpuStructures:!forced&&!!R.structGpuOn});
                    }

                    const now=performance.now();
                    if(i>0)times.push(now-last);
                    last=now;
                }
                const err=gl.getError();if(err)throw Error('WebGL '+err);
                times.sort((a,b)=>a-b);
                results.push({key,view,perTeam:forced?128:n/2,records:forced?0:cap,samples,frames,fps:1000*frames/times.reduce((a,b)=>a+b),p50ms:times[Math.floor(frames*.5)],p95ms:times[Math.floor(frames*.95)],maxMs:times.at(-1)});
                R.getFigureMeshKey=getMesh;
            }
            _structureDetailCandidates=previousCandidates;return results;
        },{key,views:process.env.VIEWS||'far,tilt,close,sweep,full,lod,lod2',frames:+process.env.FRAMES||90});
        console.log(key,result.map(r=>r.view+' '+r.fps.toFixed(1)).join(' '));
        report.results.push(...result);
        fs.writeFileSync(output,JSON.stringify(report,null,2));
    }
})().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{await browser?.close();server.close()});
