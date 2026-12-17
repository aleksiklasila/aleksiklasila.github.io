import {Vector3} from 'three'
import {View,type Frame} from '../src/frame.ts'
import {renderDepth} from '../src/raster.ts'

export type Photo={f:Frame,width:number,height:number,luminance:Float32Array}

type Prepared={view:View,photo:Photo,depth:Float32Array,m:Float32Array,fx:number}

function sample(p:Prepared,x:number,y:number){
  const {width:w,height:h,luminance:L}=p.photo
  if(!(x>=0 && y>=0 && x<w-1 && y<h-1))return -1
  const x0=Math.floor(x),y0=Math.floor(y),k=x0+y0*w,a=x-x0,b=y-y0
  return (L[k]*(1-a)+L[k+1]*a)*(1-b)+(L[k+w]*(1-a)+L[k+w+1]*a)*b
}

// Camera space to photo pixels, as renderDepth rasterizes.
function project(p:Prepared,q:Vector3,out:{x:number,y:number}){
  const m=p.m,{width:w,height:h}=p.photo
  out.x=w*.5*(1+(m[0]*q.x+m[4]*q.y)/-q.z-m[8])-.5
  out.y=h*.5*(1-(m[1]*q.x+m[5]*q.y)/-q.z+m[9])-.5
}

// Phone poses and rolling shutter leave each photo misregistered by a few
// pixels, which differs between photos and overwhelms millimeter parallax.
// Estimate each pair's image shift through the mesh, then solve one shift
// per photo by least squares (a pair's shift is the difference of its two
// photos' errors) and move each photo's principal point by it. This is a
// translation-only form of the color map pose optimization of Zhou and
// Koltun (SIGGRAPH 2014).
// Fit x' = p u + q v + r and y' = s u + t v + w by least squares and return
// the inverse of the 2 by 2 part, row-major.
function affineInverse(m:Float64Array){
  const A=[[m[0],m[1],m[2]],[m[1],m[3],m[4]],[m[2],m[4],m[5]]]
  const solve=(b:number[])=>{
    const M=A.map((row,i)=>[...row,b[i]])
    for(let c=0;c<3;c++){
      let pivot=c
      for(let r=c+1;r<3;r++)if(Math.abs(M[r][c])>Math.abs(M[pivot][c]))pivot=r
      ;[M[c],M[pivot]]=[M[pivot],M[c]]
      if(Math.abs(M[c][c])<1e-9)return
      for(let r=0;r<3;r++)if(r!==c){const f=M[r][c]/M[c][c];for(let k=c;k<4;k++)M[r][k]-=f*M[c][k]}
    }
    return [M[0][3]/M[0][0],M[1][3]/M[1][1]]
  }
  const X=solve([m[6],m[7],m[8]]),Y=solve([m[9],m[10],m[11]])
  if(!X || !Y)return
  const det=X[0]*Y[1]-X[1]*Y[0]
  if(Math.abs(det)<1e-6)return
  return [Y[1]/det,-X[1]/det,-Y[0]/det,X[0]/det]
}

export function registerPhotos(positions:Float32Array,photos:Photo[]){
  const prepared:Prepared[]=photos.map(photo=>{
    const view=new View(photo.f)
    return {view,photo,depth:renderDepth(view,positions,photo.width,photo.height),
      m:new Float32Array(photo.f.projection),fx:Math.abs(photo.f.projection[0])*photo.width/2}
  })
  const order=prepared.map((_,i)=>i).sort((a,b)=>prepared[a].photo.f.time-prepared[b].photo.f.time)
  const p=new Vector3(),pixel={x:0,y:0}
  // A pair also records how pixel offsets in the second photo appear in
  // the first, from an affine fit to the warp, since the photos can be
  // rolled relative to each other.
  const pairs:{a:number,b:number,x:number,y:number,weight:number,inverse:number[]}[]=[]
  for(let k=0;k<order.length;k++){
    const a=prepared[order[k]],{width:w,height:h}=a.photo
    const seen=Array.from(a.depth).filter(Boolean).sort((x,y)=>x-y)
    if(seen.length<w*h*.05)continue
    const distance=seen[seen.length>>1]
    // Search shifts up to 1/24 of the image width.
    const R=Math.max(2,Math.round(w/24))
    for(const fraction of [.1,.25]){
      let j=k+1
      while(j<order.length && prepared[order[j]].view.origin.distanceTo(a.view.origin)<fraction*distance)j++
      if(j>=order.length)continue
      const b=prepared[order[j]]
      if(b.photo.width!==w || b.photo.height!==h)continue
      const warped=new Float32Array(w*h).fill(-1)
      // Normal equations for the affine map from this photo to the other.
      const fit=new Float64Array(12)
      for(let v=0;v<h;v++)for(let u=0;u<w;u++){
        const d=a.depth[u+v*w]
        if(!d)continue
        p.set(2*(u+.5)/w-1,1-2*(v+.5)/h,0).applyMatrix4(a.view.invProjection)
        p.multiplyScalar(-d/p.z).applyMatrix4(a.view.toWorld).applyMatrix4(b.view.toCamera)
        if(p.z>=-.05)continue
        project(b,p,pixel)
        const x=Math.round(pixel.x),y=Math.round(pixel.y)
        if(x<0 || y<0 || x>=w || y>=h)continue
        const other=b.depth[x+y*w]
        if(!other || Math.abs(other+p.z)>.03*-p.z)continue
        warped[u+v*w]=sample(b,pixel.x,pixel.y)
        fit[0]+=u*u;fit[1]+=u*v;fit[2]+=u;fit[3]+=v*v;fit[4]+=v;fit[5]++
        fit[6]+=u*pixel.x;fit[7]+=v*pixel.x;fit[8]+=pixel.x;fit[9]+=u*pixel.y;fit[10]+=v*pixel.y;fit[11]+=pixel.y
      }
      const r=4,gap=8
      const score=(dx:number,dy:number)=>{
        let total=0,n=0
        for(let v=R+r;v<h-R-r;v+=gap)for(let u=R+r;u<w-R-r;u+=gap){
          let N=0,sa=0,sb=0,saa=0,sbb=0,sab=0,ok=true
          for(let dv=-r;dv<=r && ok;dv++)for(let du=-r;du<=r;du++){
            const y=warped[u+du+(v+dv)*w]
            if(y<0){ok=false;break}
            const x=a.photo.luminance[u+du+dx+(v+dv+dy)*w]
            N++;sa+=x;sb+=y;saa+=x*x;sbb+=y*y;sab+=x*y
          }
          if(!ok)continue
          const va=saa*N-sa*sa,vb=sbb*N-sb*sb
          if(va<N*N*25 || vb<N*N*25)continue
          total+=(sab*N-sa*sb)/Math.sqrt(va*vb)
          n++
        }
        return n>=50?total/n:-1
      }
      let best=-1,bx=0,by=0
      for(let dy=-R;dy<=R;dy+=2)for(let dx=-R;dx<=R;dx+=2){const s=score(dx,dy);if(s>best){best=s;bx=dx;by=dy}}
      for(const [cx,cy] of [[bx,by]])for(let dy=cy-1;dy<=cy+1;dy++)for(let dx=cx-1;dx<=cx+1;dx++){
        if(Math.abs(dx)>R || Math.abs(dy)>R || (dx===cx && dy===cy))continue
        const s=score(dx,dy);if(s>best){best=s;bx=dx;by=dy}
      }
      if(best<.2 || Math.abs(bx)>=R || Math.abs(by)>=R)continue
      // Sub-pixel peak from a parabola along each axis.
      const refine=(l:number,m:number,h:number)=>{const den=l-2*m+h;return den<0?Math.max(-.5,Math.min(.5,.5*(l-h)/den)):0}
      const x=bx+refine(score(bx-1,by),best,score(bx+1,by)),y=by+refine(score(bx,by-1),best,score(bx,by+1))
      const inverse=affineInverse(fit)
      if(inverse)pairs.push({a:order[k],b:order[j],x,y,weight:best,inverse})
    }
  }
  // Least squares with a weak pull toward zero, which fixes the common
  // shift that the pairs cannot observe.
  const n=prepared.length,ex=new Float64Array(n),ey=new Float64Array(n)
  const mean=pairs.reduce((s,q)=>s+q.weight,0)/Math.max(1,pairs.length)
  // A pair's shift is e_a - J e_b, with J mapping the second photo's pixel
  // offsets into the first. Gauss-Seidel on each photo's 2 by 2 system.
  for(let iteration=0;iteration<200;iteration++){
    for(let i=0;i<n;i++){
      let h00=.1*mean,h01=0,h11=.1*mean,g0=0,g1=0
      for(const {a,b,x,y,weight,inverse:J} of pairs){
        if(a===i){
          h00+=weight;h11+=weight
          g0+=weight*(J[0]*ex[b]+J[1]*ey[b]+x);g1+=weight*(J[2]*ex[b]+J[3]*ey[b]+y)
        }else if(b===i){
          const c0=ex[a]-x,c1=ey[a]-y
          h00+=weight*(J[0]*J[0]+J[2]*J[2]);h01+=weight*(J[0]*J[1]+J[2]*J[3]);h11+=weight*(J[1]*J[1]+J[3]*J[3])
          g0+=weight*(J[0]*c0+J[2]*c1);g1+=weight*(J[1]*c0+J[3]*c1)
        }
      }
      const det=h00*h11-h01*h01
      ex[i]=(h11*g0-h01*g1)/det;ey[i]=(h00*g1-h01*g0)/det
    }
  }
  let residual=0
  for(const {a,b,x,y,inverse:J} of pairs)residual+=Math.hypot(ex[a]-J[0]*ex[b]-J[1]*ey[b]-x,ey[a]-J[2]*ex[b]-J[3]*ey[b]-y)
  const shifts=Array.from(ex,(x,i)=>Math.hypot(x,ey[i])).sort((a,b)=>a-b)
  return {
    photos:photos.map((photo,i)=>{
      const projection=Float32Array.from(photo.f.projection)
      projection[8]-=2*ex[i]/photo.width
      projection[9]+=2*ey[i]/photo.height
      return {...photo,f:{...photo.f,projection:Array.from(projection)}}
    }),
    pairs:pairs.length,
    medianShiftPx:+(shifts[shifts.length>>1]??0).toFixed(2),
    meanResidualPx:+(residual/Math.max(1,pairs.length)).toFixed(2)
  }
}

