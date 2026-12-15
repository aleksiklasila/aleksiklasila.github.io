import * as T from 'three'

type CameraInfo={width:number,height:number}
export function cameraOf(view:XRView){
  return (view as XRView & {camera?:CameraInfo}).camera
}

// The browser owns this texture and it expires with the XRFrame. Render a
// downsampled copy in-frame. Only JPEG encoding is allowed to outlive the frame.
export class CameraRecorder {
  private surface=document.createElement('canvas')
  private context=this.surface.getContext('2d')!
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
  constructor(){
    this.quad.frustumCulled=false
    this.scene.add(this.quad)
  }
  capture(r:T.WebGLRenderer,c:CameraInfo){
    if(this.pending || !c.width || !c.height)return
    const tex=r.xr.getCameraTexture(c as unknown as Parameters<typeof r.xr.getCameraTexture>[0])
    if(!tex)return
    const factor=Math.min(1,720/Math.max(c.width,c.height))
    const w=Math.round(c.width*factor),h=Math.round(c.height*factor)
    if(this.surface.width!==w||this.surface.height!==h||!this.pixels.length){
      this.surface.width=w;this.surface.height=h
      this.pixels=new Uint8Array(w*h*4)
      this.target.setSize(w,h)
    }
    const original=r.getRenderTarget(),xr=r.xr.enabled
    try{
      r.xr.enabled=false
      this.material.uniforms.tex.value=tex
      r.setRenderTarget(this.target)
      r.render(this.scene,this.camera)
      r.readRenderTargetPixels(this.target,0,0,w,h,this.pixels)
    }finally{
      this.material.uniforms.tex.value=null
      r.setRenderTarget(original)
      r.xr.enabled=xr
    }
    // A black readback usually means the runtime withheld the texture.
    let visible=false
    for(let i=0;i<this.pixels.length;i+=412){
      if(this.pixels[i]+this.pixels[i+1]+this.pixels[i+2]>12){visible=true;break}
    }
    if(!visible)return
    const rgba=new Uint8ClampedArray(this.pixels.buffer as ArrayBuffer)
    this.context.putImageData(new ImageData(rgba,w,h),0,0)
    this.pending=true
    return new Promise<Blob|null>(resolve=>this.surface.toBlob(resolve,'image/jpeg',.84))
      .finally(()=>{this.pending=false})
  }
  dispose(){
    this.material.dispose()
    this.quad.geometry.dispose()
    this.target.dispose()
  }
}
