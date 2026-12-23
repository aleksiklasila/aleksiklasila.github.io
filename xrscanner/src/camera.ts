import * as T from 'three'

type CameraInfo={width:number,height:number}
type CameraBinding=XRWebGLBinding & {getCameraImage(c:CameraInfo):WebGLTexture|null}
type LayerRenderer=T.WebGLRenderer & {
  setRenderTargetFramebuffer(target:T.WebGLRenderTarget,framebuffer:WebGLFramebuffer):void
}

// Use one base layer with fixed clipping planes for the lifetime of photo
// sessions. Avoid projection layer switches and automatic camera acquisition
// every display frame (three.js issue 33404). Target is handheld mono AR.
export class CameraRecorder {
  private layer:XRWebGLLayer
  private binding?:CameraBinding
  get available(){return !!this.binding?.getCameraImage && !!this.context}
  private overlay:T.WebGLRenderTarget
  private liveCamera=new T.PerspectiveCamera()
  private texture=new T.ExternalTexture()
  private next=0
  private surface=document.createElement('canvas')
  private context=this.surface.getContext('2d',{willReadFrequently:true})!
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  private material=new T.ShaderMaterial({
    uniforms:{tex:{value:null}},
    vertexShader:'varying vec2 v; void main(){v=vec2(uv.x,1.-uv.y);gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 v; uniform sampler2D tex; void main(){gl_FragColor=texture2D(tex,v);}',
    depthTest:false,depthWrite:false
  })
  private quad=new T.Mesh(new T.PlaneGeometry(2,2),this.material)
  private target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private pending=false
  private pixels=new Uint8Array()
  constructor(session:XRSession,gl:WebGLRenderingContext){
    this.layer=new XRWebGLLayer(session,gl,{antialias:false,alpha:true,depth:true})
    session.updateRenderState({baseLayer:this.layer,depthNear:.025,depthFar:100})
    if(!session.enabledFeatures || session.enabledFeatures.includes('camera-access')){
      try{this.binding=new XRWebGLBinding(session,gl) as CameraBinding}catch{ /* depth-only session */ }
    }
    this.overlay=new T.WebGLRenderTarget(this.layer.framebufferWidth,this.layer.framebufferHeight)
    this.liveCamera.matrixAutoUpdate=false
    this.quad.frustumCulled=false
    this.scene.add(this.quad)
  }
  // Compile what these need before it shows up in the middle of a game. The
  // shaders depend on the target they draw to.
  warm(renderer:T.WebGLRenderer,scene:T.Scene,list:T.Object3D[]){
    renderer.setRenderTarget(this.overlay)
    try{for(const o of list)renderer.compile(o,this.liveCamera,scene)}finally{renderer.setRenderTarget(null)}
  }
  draw(renderer:T.WebGLRenderer,scene:T.Scene,view?:XRView,pose?:ArrayLike<number>){
    const r=renderer as LayerRenderer
    const c=this.liveCamera
    // A visible XR frame can have no tracked view. Redraw the live game
    // with the last viewport and matrices, never with an expired XRView.
    if(view){
      const viewport=this.layer.getViewport(view)
      if(viewport){
        c.matrix.fromArray(pose??view.transform.matrix)
        c.matrixWorldNeedsUpdate=true
        c.projectionMatrix.fromArray(view.projectionMatrix)
        c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
        this.overlay.viewport.set(viewport.x,viewport.y,viewport.width,viewport.height)
      }
    }
    r.setRenderTargetFramebuffer(this.overlay,this.layer.framebuffer)
    r.setRenderTarget(this.overlay)
    try{r.render(scene,c)}finally{r.setRenderTarget(null)}
  }
  // The camera image of this frame in a smaller size, once it is read back.
  private read(r:T.WebGLRenderer,view:XRView){
    if(!this.binding || this.pending)return
    const c=(view as XRView & {camera?:CameraInfo}).camera
    if(!c?.width || !c.height)throw Error('XR view did not provide a camera')
    r.state.unbindTexture()
    const texture=this.binding.getCameraImage(c)
    if(!texture)throw Error('Missing camera texture')
    this.texture.sourceTexture=texture
    const factor=Math.min(1,512/Math.max(c.width,c.height))
    const w=Math.round(c.width*factor),h=Math.round(c.height*factor)
    if(this.surface.width!==w||this.surface.height!==h||!this.pixels.length){
      this.surface.width=w;this.surface.height=h
      this.pixels=new Uint8Array(w*h*4)
      this.target.setSize(w,h)
    }
    // Draw and enqueue the read within the XR frame. Only the private
    // pixel buffer and its JPEG encoding may outlive that frame.
    const original=r.getRenderTarget()
    const gl=r.getContext() as WebGL2RenderingContext
    let pixels:Promise<unknown>
    try{
      this.material.uniforms.tex.value=this.texture
      r.setRenderTarget(this.target)
      r.render(this.scene,this.camera)
      this.pixels.fill(0)
      pixels=r.readRenderTargetPixelsAsync(this.target,0,0,w,h,this.pixels)
    }finally{
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      this.texture.sourceTexture=null
      this.material.uniforms.tex.value=null
      r.state.unbindTexture()
      r.setRenderTarget(original)
    }
    return {w,h,size:[c.width,c.height],ready:pixels.then(data=>{
      if(!data)throw Error('Camera readback returned no data')
      if(gl.isContextLost())throw Error('WebGL context lost during readback')
    })}
  }
  // Holds the pixels until work with them is done.
  private keep<X>(work:Promise<X>){
    this.pending=true
    let timer:number
    const timeout=new Promise<never>((_,reject)=>{
      timer=window.setTimeout(()=>reject(Error('Photo readback or JPEG encoding timed out')),3000)
    })
    return Promise.race([work,timeout]).finally(()=>{clearTimeout(timer);this.pending=false})
  }
  capture(r:T.WebGLRenderer,view:XRView,time:number){
    if(time<this.next)return
    const p=this.read(r,view)
    if(!p)return
    this.next=time+250
    return {photo:this.keep(p.ready.then(()=>this.encode(p.w,p.h))),cameraSize:p.size}
  }
  // The bare pixels, for a game.
  glimpse(r:T.WebGLRenderer,view:XRView){
    const p=this.read(r,view)
    return p && this.keep(p.ready.then(()=>({pixels:this.pixels.slice(),w:p.w,h:p.h})))
  }
  private encode(w:number,h:number){
    // A black readback usually means the runtime withheld the texture.
    let visible=false
    for(let i=0;i<this.pixels.length;i+=412){
      if(this.pixels[i]+this.pixels[i+1]+this.pixels[i+2]>12){visible=true;break}
    }
    if(!visible)throw Error('Camera image was black')
    const rgba=new Uint8ClampedArray(this.pixels.buffer as ArrayBuffer)
    this.context.putImageData(new ImageData(rgba,w,h),0,0)
    return new Promise<Blob>((resolve,reject)=>this.surface.toBlob(blob=>{
      if(!blob || blob.type!=='image/jpeg')reject(Error('JPEG encoding failed'))
      else resolve(blob)
    },'image/jpeg',.84))
  }
  dispose(){
    this.overlay.dispose()
    this.texture.dispose()
    this.material.dispose()
    this.quad.geometry.dispose()
    this.target.dispose()
  }
}
