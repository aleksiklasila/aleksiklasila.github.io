// Bake shared model views once on an offscreen WebGL context. The live renderer
// owns the final atlas; camera motion only samples its resident textures.
self.window=self;
self.document={createElement:()=>new OffscreenCanvas(64,64)};
importScripts('renderer3d.js?v=20261213-ln');
const renderer=Object.create(Defence3Renderer3D.prototype);
const color=new OffscreenCanvas(64,64);
const g=color.getContext('2d',{willReadFrequently:true});
const canvasFrom=bitmap=>{
    if(!bitmap)return null;
    const canvas=new OffscreenCanvas(bitmap.width,bitmap.height);
    canvas.getContext('2d').drawImage(bitmap,0,0);bitmap.close();return canvas;
};

class GpuSnapshots {
    constructor() {
        const gl=this.gl=new OffscreenCanvas(64,32).getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:false});
        if(!gl)throw Error('Offscreen WebGL2 unavailable');
        renderer.gl=gl;renderer.createFigureProgram();
        this.program=renderer.figureProgram;this.u=renderer.figureUniforms;
        this.samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
        this.ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms);
        this.color=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.color);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.RGBA8,1024,160);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,this.color);
        this.depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.DEPTH_COMPONENT24,1024,160);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,this.depth);
        this.resolve=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.resolve);
        this.output=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.output);
        gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1024,160);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.output,0);
        this.side=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.side);
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY,7,gl.RGBA8,96,96,1);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        this.texture=gl.createTexture();
        this.pixels=new Uint8Array(1024*160*4);
    }
    prepare(data,style,panel) {
        const gl=this.gl;
        if(this.vao)gl.deleteVertexArray(this.vao);
        for(const buffer of this.buffers||[])gl.deleteBuffer(buffer);
        this.buffers=[];this.vao=gl.createVertexArray();gl.bindVertexArray(this.vao);
        const buffer=(target,array)=>{const b=gl.createBuffer();this.buffers.push(b);gl.bindBuffer(target,b);gl.bufferData(target,ArrayBuffer.isView(array)?array:new Float32Array(array),gl.STATIC_DRAW);};
        for(const [index,size,array] of [[0,3,data.positions],[1,3,data.normals],[2,2,data.uvs],[13,4,data.details]]) {
            buffer(gl.ARRAY_BUFFER,array);gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,0,0);
        }
        buffer(gl.ELEMENT_ARRAY_BUFFER,data.indices);this.count=data.indices.length;
        this.sx=style.scaleX;this.sy=style.scaleY*(style.bakeHeight||1);this.data=data;
        gl.vertexAttrib4f(3,this.sx,0,0,0);gl.vertexAttrib4f(4,0,this.sy,0,0);
        gl.vertexAttrib4f(5,0,0,this.sx,0);gl.vertexAttrib4f(6,0,0,0,1);
        gl.vertexAttrib1f(8,1);gl.vertexAttrib1f(9,0);gl.vertexAttrib1f(10,0);
        const hex=(style.color||'#aaaaaa').replace('#','');
        const rgb=hex.length===3?hex.split('').map(x=>parseInt(x+x,16)/255):[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)/255);
        gl.vertexAttrib3f(11,...rgb);gl.vertexAttrib1f(12,1);gl.vertexAttrib1f(14,0);gl.vertexAttrib1f(15,style.statusTextureCanvas?0:-1);
        gl.useProgram(this.program);const u=this.u;
        gl.uniform1f(u.layerAlpha,1);gl.uniform1f(u.isUnit,style.unit?1:0);
        gl.uniform1f(u.isFlying,Defence3Renderer3D.columnFlying(style)?1:0);
        gl.uniform1f(u.useAtlas,0);gl.uniform1i(u.topTexture,0);gl.uniform1i(u.sideTexture,1);gl.uniform1i(u.atlas,2);gl.uniform1i(u.walkSurface,3);
        // Capture the final owner color, including the native colored panel.
        const owner=(style.ownerColor||'#c8ced8').slice(1);
        gl.vertexAttrib3f(7,...[0,2,4].map(i=>parseInt(owner.slice(i,i+2),16)/255));
        // Premultiplied, as the live atlas: the bakes draw panels as the live models do (cut at half
        // coverage, coarsest mip 3). The straight-alpha mix toward dark of partly covered texels made the far pictures
        // ~15% darker than the middle models they replace (fields of mines: a visible change of colour at the switch).
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,panel);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.generateMipmap(gl.TEXTURE_2D);
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D_ARRAY,this.side);
        if(style.statusTextureCanvas) {
            gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,0,96,96,1,gl.RGBA,gl.UNSIGNED_BYTE,style.statusTextureCanvas);
        }
        gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    // A view's screen bounds (the same at every mip size: each smaller mip is
    // the same frame seen from further away).
    bounds(yaw,pitch) {
        const c=Math.cos(yaw),s=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch),P=this.data.positions;
        const D=this.data.details,N=this.data.normals,lift=.02*(1-Math.min(1,this.sy));
        let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,maxDepth=1;
        for(let i=0;i<P.length;i+=3) {
            const x=P[i]*this.sx,z=P[i+2]*this.sx;
            let y=P[i+1]*this.sy;
            if(D[i/3*4]===4&&N[i+1]>.5)y+=lift;
            const px=c*x-s*z,py=cp*y-sp*(s*x+c*z),depth=Math.abs(sp*y+cp*(s*x+c*z))+1;
            if(px<minX)minX=px;if(px>maxX)maxX=px;if(py<minY)minY=py;if(py>maxY)maxY=py;if(depth>maxDepth)maxDepth=depth;
        }
        return {c,s,sp,cp,size:Math.max(maxX-minX,maxY-minY)*1.12,cx:(minX+maxX)/2,cy:(minY+maxY)/2,maxDepth};
    }
    projection(b,pixels=32,focalPixels=1238) {
        const {c,s,sp,cp,size,cx,cy,maxDepth}=b,k=2/size;
        // Place the camera at the distance that projects this frame to the
        // target mip's pixel size. Each smaller mip is a new, more distant view.
        const inverseDistance=pixels/(focalPixels*size),dx=cp*s,dy=sp,dz=cp*c;
        return new Float32Array([k*(c+cx*dx*inverseDistance),k*(-sp*s+cy*dx*inverseDistance),-dx/maxDepth,-dx*inverseDistance,
            k*cx*dy*inverseDistance,k*(cp+cy*dy*inverseDistance),-dy/maxDepth,-dy*inverseDistance,
            k*(-s+cx*dz*inverseDistance),k*(-sp*c+cy*dz*inverseDistance),-dz/maxDepth,-dz*inverseDistance, -k*cx,-k*cy,0,1]);
    }
    // A pose's views (animation: null for the still model): their { levels, meta }.
    bakeBatch(stride,animation,style,cell=32,levels=6,focalPixels=1238) {
        const gl=this.gl,count=stride-1;
        // Rasterize each mip at its actual pixel size, as the live model is.
        // Rendering tiny mips at 32px and box-reducing them added a second
        // coverage filter on top of MSAA, then atlas filtering averaged those
        // already softened details again. Native-size captures also give panel
        // mip selection and face borders the live shader's pixel derivatives.
        this.sizes=Array.from({length:levels},(_,level)=>cell>>level);
        this.sheetStride=this.sizes.reduce((sum,size)=>sum+size,0);
        // Every model uses the unit capture path, including a fresh model
        // render for each mip. Static models simply omit additional poses.
        this.sheetRow=cell;
        this.sheetWidth=this.sheetStride*16;this.sheetHeight=cell*Math.ceil(count/16);
        if(this.sheetW!==this.sheetWidth||this.sheetH!==this.sheetHeight) {
            this.sheetW=this.sheetWidth;this.sheetH=this.sheetHeight;
            gl.bindRenderbuffer(gl.RENDERBUFFER,this.color);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.RGBA8,this.sheetWidth,this.sheetHeight);
            gl.bindRenderbuffer(gl.RENDERBUFFER,this.depth);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,this.samples,gl.DEPTH_COMPONENT24,this.sheetWidth,this.sheetHeight);
            gl.deleteTexture(this.output);this.output=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.output);
            gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,this.sheetWidth,this.sheetHeight);
            gl.bindFramebuffer(gl.FRAMEBUFFER,this.resolve);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.output,0);
            this.pixels=new Uint8Array(this.sheetWidth*this.sheetHeight*4);
        }
        // Match the live context's equal-depth draw precedence for overlapping
        // model surfaces; a fresh WebGL context otherwise defaults to LESS.
        gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.ms);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.texture);
        gl.uniform1f(this.u.inkScale,1);
        const phase=animation?.phase||0,mode=animation?.mode||0,move=animation&&style.unit?1:0,time=animation?.time||0;
        gl.vertexAttrib1f(10,phase);gl.vertexAttrib1f(9,move);gl.vertexAttrib1f(12,-2);
        gl.uniform1f(this.u.animationMode,mode);gl.uniform1f(this.u.rig,Defence3Renderer3D.columnRig(style));gl.uniform1f(this.u.time,time);
        const original=this.data,meta=[];
        if(animation)this.data={...original,positions:Defence3Renderer3D.columnPose(style,original,phase,mode,move,time)};
        for(let i=0;i<count;i++) {
            const b=this.bounds(...Defence3Renderer3D.columnView(stride,i));
            meta.push([b.size,b.cx,b.cy,1]);
            let left=(i%16)*this.sheetStride;const top=Math.floor(i/16)*this.sheetRow;
            for(const size of this.sizes) {
                gl.uniformMatrix4fv(this.u.viewProjection,false,this.projection(b,size,focalPixels));
                gl.viewport(left,top,size,size);gl.drawElements(gl.TRIANGLES,this.count,gl.UNSIGNED_INT,0);left+=size;
            }
        }
        this.data=original;
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.resolve);
        gl.blitFramebuffer(0,0,this.sheetWidth,this.sheetHeight,0,0,this.sheetWidth,this.sheetHeight,gl.COLOR_BUFFER_BIT,gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER,this.resolve);gl.readPixels(0,0,this.sheetWidth,this.sheetHeight,gl.RGBA,gl.UNSIGNED_BYTE,this.pixels);
        if(!this.pixels.some((v,i)=>i%4===3&&v>0))throw Error('Empty GPU snapshot sheet');
        const error=gl.getError();if(error)throw Error('GPU snapshot error '+error);
        return meta.map((m,i)=>this.unpack(m,(i%16)*this.sheetStride,Math.floor(i/16)*this.sheetRow));
    }
    // Match the live RGBA8 framebuffer. MSAA has already weighted RGB by
    // coverage; its bytes are taken as they are, rows flipped.
    unpack(meta,offsetX,offsetY) {
        const levels=[],pixels=this.pixels,width=this.sheetWidth;
        let left=0;
        for(const size of this.sizes) {
            const color=new Uint8ClampedArray(size*size*4);
            for(let y=0;y<size;y++) {
                const src=((offsetY+size-1-y)*width+offsetX+left)*4;
                color.set(pixels.subarray(src,src+size*4),y*size*4);
            }
            levels.push({color,size});left+=size;
        }
        // Each level drawn at its own size keeps its details sharp, but not its brightness: thin parts, gaps
        // and ink lines a pixel or less wide came and went with the size, a level's mean colour 30% under to 25%
        // over the full-size picture's (renderer3d.js's far pictures: a far field went darker, then lighter,
        // then darker as it shrank through the levels). Box filtering keeps a picture's mean: each level is
        // scaled to the full-size one's mean colour and coverage (premultiplied), clamped, the rest spread over
        // the pixels left room in a second round.
        const mean=c=>{const m=[0,0,0,0];for(let i=0;i<c.length;i+=4){m[0]+=c[i];m[1]+=c[i+1];m[2]+=c[i+2];m[3]+=c[i+3];}const n=c.length/4;return m.map(v=>v/n);};
        const target=mean(levels[0].color);
        for(let l=1;l<levels.length;l++) {
            const c=levels[l].color;
            // (Drawn empty, too small for any part: the mean colour over all of it.)
            if(target[3]>0&&!mean(c)[3]){for(let i=0;i<c.length;i+=4){c[i]=target[0];c[i+1]=target[1];c[i+2]=target[2];c[i+3]=target[3];}continue;}
            for(let round=0;round<2;round++) {
                const m=mean(c);
                // (Channel by channel: alpha first, as colour may not exceed it.)
                for(const k of [3,0,1,2]) {
                    if(!(m[k]>0)||Math.abs(m[k]-target[k])<.05)continue;
                    let room=0;if(m[k]<target[k])for(let i=k;i<c.length;i+=4)room+=c[i]<(k===3?255:c[i-k+3])?c[i]:0;
                    const g=m[k]>target[k]?target[k]/m[k]:1+(target[k]-m[k])*c.length/4/Math.max(room,1);
                    for(let i=k;i<c.length;i+=4)c[i]=Math.min(k===3?255:c[i-k+3],c[i]*g);
                }
            }
        }
        return {levels,meta};
    }
}
let gpu;
try {gpu=new GpuSnapshots();}catch(error){console.warn('GPU snapshot fallback',error);}
let cached;
self.onmessage=({data:job})=>{
    if(job.style) {
        const panel=canvasFrom(job.panel);
        const style=job.style;style.statusTextureCanvas=canvasFrom(job.status);
        const data=Defence3Renderer3D.columnBakeData(style);
        cached={panel,style,data};
        if(data&&gpu)gpu.prepare(data,style,panel);
    }
    const {panel,style,data}=cached,images=[],transfer=[],animation=job.animation;
    const sheet=data&&gpu?gpu.bakeBatch(job.stride,animation,style,job.cell,job.levels,job.focalPixels):null;
    for(let direction=0;direction<job.stride-1;direction++) {
        if(!data){images.push(null);continue;}
        let baked;
        if(sheet)baked=sheet[direction];
        else {
            const [yaw,pitch]=Defence3Renderer3D.columnView(job.stride,direction);
            const posed=animation?{...data,positions:Defence3Renderer3D.columnPose(style,data,animation.phase,animation.mode,style.unit?1:0,animation.time)}:data;
            const meta=renderer.bakeColumnModel(g,posed,style,yaw,panel,pitch);
            baked={color:g.getImageData(0,0,64,64).data,meta};
        }
        images.push(baked);
        for(const level of baked.levels||[baked])transfer.push(level.color.buffer);
    }
    self.postMessage({index:job.index,layer:job.layer,images,gpuBaked:!!gpu},transfer);
};
