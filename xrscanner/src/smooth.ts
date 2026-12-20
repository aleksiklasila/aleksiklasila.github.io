// The smoothest surface near a hull's own (minimal surface in place of the
// voxel votes' steps).
//
// A voxel's depth in the hull is one photo's distance, and which photo that
// is changes from voxel to voxel: every photo is off by a pixel or two, and
// where a photo's border cuts through the object its vote ends at once. The
// surface then gets bumps, flakes and straight trenches along those borders
// (on the 10 kg kettlebell every step over 1.5 voxels lay on one).
//
// Instead of the depth f take the u with the least
//     total variation of u + |u - f|^2 / (2 lambda)
// (Rudin, Osher and Fatemi 1992). Its zero level is the surface with the
// least area plus volume of f left out or taken in by it (Chambolle 2004),
// as in silhouette fusion by convex optimization (Kolev et al. 2009).
// Solved in the dual by accelerated projected gradients (Beck and Teboulle
// 2009).
//
// That alone shrinks what is curved: a ball of 14 voxels lost 6 % of its
// volume at lambda 2 and 25 % at 8. So what the first solution took away is
// added to f and the sum smoothed again (one Bregman iteration, Osher et al.
// 2005), which keeps the ball's volume within 0.3 %.
//
// lambda, in voxels, says how much the photos are trusted. objects.ts lets
// photos that took no part in the shape choose it.
const code=/* wgsl */`
struct U{nx:u32,ny:u32,nz:u32,lambda:f32}
@group(0) @binding(0) var<storage,read> f:array<f32>;
@group(0) @binding(1) var<storage,read_write> u:array<f32>;
@group(0) @binding(2) var<storage,read_write> p:array<f32>; // dual, 3 a voxel
@group(0) @binding(3) var<storage,read_write> y:array<f32>; // p carried on
@group(0) @binding(4) var<storage,read_write> step:array<f32>; // rounds done
@group(0) @binding(5) var<uniform> c:U;
@group(0) @binding(6) var<storage,read_write> data:array<f32>; // what is smoothed
@compute @workgroup_size(64,1,1)
fn load(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i<c.nx*c.ny*c.nz){data[i]=f[i];}
}
@compute @workgroup_size(64,1,1)
fn restore(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i<c.nx*c.ny*c.nz){data[i]=2.0*f[i]-u[i];}
}
@compute @workgroup_size(64,1,1)
fn primal(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i>=c.nx*c.ny*c.nz){return;}
  // The dual is zero across the grid's border.
  var d=y[3u*i]+y[3u*i+1u]+y[3u*i+2u];
  if(i%c.nx>0u){d-=y[3u*(i-1u)];}
  if((i/c.nx)%c.ny>0u){d-=y[3u*(i-c.nx)+1u];}
  if(i>=c.nx*c.ny){d-=y[3u*(i-c.nx*c.ny)+2u];}
  u[i]=data[i]+c.lambda*d;
}
@compute @workgroup_size(64,1,1)
fn dual(@builtin(global_invocation_id) g:vec3u){
  let i=g.x+g.y*65535u*64u;
  if(i>=c.nx*c.ny*c.nz){return;}
  let at=u[i];
  var slope=vec3f(0.0);
  if(i%c.nx+1u<c.nx){slope.x=u[i+1u]-at;}
  if((i/c.nx)%c.ny+1u<c.ny){slope.y=u[i+c.nx]-at;}
  if(i+c.nx*c.ny<c.nx*c.ny*c.nz){slope.z=u[i+c.nx*c.ny]-at;}
  // 12 bounds the operator's squared norm in three dimensions.
  var q=vec3f(y[3u*i],y[3u*i+1u],y[3u*i+2u])+slope/(12.0*c.lambda);
  q/=max(1.0,length(q));
  let old=vec3f(p[3u*i],p[3u*i+1u],p[3u*i+2u]);
  let on=q+step[0]/(step[0]+3.0)*(q-old);
  p[3u*i]=q.x;p[3u*i+1u]=q.y;p[3u*i+2u]=q.z;
  y[3u*i]=on.x;y[3u*i+1u]=on.y;y[3u*i+2u]=on.z;
}
@compute @workgroup_size(1,1,1)
fn tick(){step[0]+=1.0;}`

type Step='primal'|'dual'|'tick'|'load'|'restore'
const pipelines=new WeakMap<GPUDevice,{layout:GPUBindGroupLayout,p:Record<Step,GPUComputePipeline>}>()
export class Smoother {
  private d:GPUDevice
  private p:Record<Step,GPUComputePipeline>
  private groups:[number,number]
  private buffers:GPUBuffer[]
  private bind:GPUBindGroup
  private uniform:GPUBuffer
  private size:[number,number,number]
  // The smoothed field, after solve.
  readonly result:GPUBuffer
  constructor(d:GPUDevice,field:GPUBuffer,nx:number,ny:number,nz:number){
    this.d=d
    let made=pipelines.get(d)
    if(!made){
      const module=d.createShaderModule({code}),layout=d.createBindGroupLayout({entries:[0,1,2,3,4,5,6].map(binding=>({binding,visibility:GPUShaderStage.COMPUTE,
        buffer:{type:binding===0?'read-only-storage' as const:binding===5?'uniform' as const:'storage' as const}}))})
      const make=(entryPoint:string)=>d.createComputePipeline({layout:d.createPipelineLayout({bindGroupLayouts:[layout]}),compute:{module,entryPoint}})
      made={layout,p:{primal:make('primal'),dual:make('dual'),tick:make('tick'),load:make('load'),restore:make('restore')}}
      pipelines.set(d,made)
    }
    this.p=made.p
    const n=nx*ny*nz,groups=Math.ceil(n/64)
    this.size=[nx,ny,nz]
    this.groups=[Math.min(groups,65535),Math.ceil(groups/65535)]
    const make=(bytes:number)=>d.createBuffer({size:bytes,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST})
    this.result=make(4*n)
    this.uniform=d.createBuffer({size:16,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST})
    this.buffers=[field,this.result,make(12*n),make(12*n),make(4),this.uniform,make(4*n)]
    this.bind=d.createBindGroup({layout:made.layout,entries:this.buffers.map((buffer,binding)=>({binding,resource:{buffer}}))})
  }
  // `share` of the rounds: half are enough to compare strengths.
  solve(lambda:number,share=1){
    const d=this.d,[gx,gy]=this.groups,values=new ArrayBuffer(16)
    new Uint32Array(values).set(this.size);new Float32Array(values)[3]=lambda
    d.queue.writeBuffer(this.uniform,0,values)
    // The dual's path to the answer grows with lambda, and the error falls
    // with the square of the rounds: 150 leave 0.01 voxels at 2.
    const rounds=Math.ceil(share*150*Math.max(1,Math.sqrt(lambda/2)))
    const run=(pass:GPUComputePassEncoder,name:Step)=>{
      pass.setPipeline(this.p[name]);pass.setBindGroup(0,this.bind)
      if(name==='tick')pass.dispatchWorkgroups(1)
      else pass.dispatchWorkgroups(gx,gy)
    }
    // In short submissions: a phone's GPU stops one that takes seconds.
    for(const from of ['load','restore'] as const)for(let r=0;r<rounds;r+=10){
      const e=d.createCommandEncoder()
      if(!r)for(const b of [2,3,4])e.clearBuffer(this.buffers[b])
      const pass=e.beginComputePass()
      if(!r)run(pass,from)
      for(let k=r;k<Math.min(rounds,r+10);k++)for(const name of ['primal','dual','tick'] as const)run(pass,name)
      if(r+10>=rounds)run(pass,'primal')
      pass.end()
      d.queue.submit([e.finish()])
    }
  }
  destroy(){for(const b of this.buffers.slice(1))b.destroy()}
}
