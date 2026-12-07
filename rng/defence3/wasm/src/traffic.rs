//! Coarse crowd pressure. Frozen 4x4-tile density/intent inputs, Jacobi
//! diffusion on helpers, fixed-lag publication. No identity/neighbor scans.
use super::*;
#[inline(always)]
unsafe fn ptr<T>(c:*const i32,i:usize)->*mut T {waddr(*c.add(i) as u32) as *mut T}
#[inline(always)]
unsafe fn args(a:u32)->(*const i32,*const f64,*const i32){
    let a=waddr(a) as *const i32;(a,(a as usize+4096) as *const f64,waddr(*a.add(512) as u32) as *const i32)
}
#[inline(always)]
unsafe fn range(f:*const f64,chunk:i32)->(usize,usize){
    let n=*f as usize;let per=*f.add(1) as usize;let start=(chunk.max(0) as usize*per).min(n);(start,(start+per).min(n))
}
pub(super) unsafe fn clear_job(c:*const i32,x0:i32,y0:i32,x1:i32,y1:i32){
    if c.is_null()||*c<2{return;}
    let w=*c.add(1);let h=*c.add(2);let shift=*c.add(3);
    for l in 0..*c.add(4){for y in (y0>>shift).max(0)..(((y1-1)>>shift)+1).min(h){
        for x in (x0>>shift).max(0)..(((x1-1)>>shift)+1).min(w){
            let k=((l*h+y)*w+x) as usize;
            *ptr::<i32>(c,18).add(k)=0;*ptr::<i32>(c,19).add(k)=0;*ptr::<i32>(c,29).add(k)=0;
        }
    }}
}
pub(super) unsafe fn deposit(c:*const i32,x:i32,y:i32,layer:i32,mass:i32,dx:f64,dy:f64,loss:f64,dk:f64){
    if c.is_null()||*c<2{return;}
    let w=*c.add(1);let h=*c.add(2);let gx=x>>*c.add(3);let gy=y>>*c.add(3);
    if gx<0||gy<0||gx>=w||gy>=h{return;}
    let k=((layer*h+gy)*w+gx) as usize;
    let f=mass as f64/dk;
    for (i,v) in [(18,dx),(19,dy),(29,loss)]{
        let p=ptr::<i32>(c,i).add(k);*p=(*p).saturating_add(js_round(v*f) as i32);
    }
}
pub(super) unsafe fn sample(c:*const i32,x:i32,y:i32,layer:i32)->(f64,f64){
    if c.is_null()||*c<2||*c.add(5)==0{return (0.0,0.0);}
    let w=*c.add(1);let h=*c.add(2);let shift=*c.add(3);let half=1<<(shift-1);
    let ux=(x-half).max(0);let uy=(y-half).max(0);
    let gx=(ux>>shift).min(w-1);let gy=(uy>>shift).min(h-1);
    let gx1=(gx+1).min(w-1);let gy1=(gy+1).min(h-1);
    let mask=ptr::<u8>(c,32);
    if !mask.is_null()&&*mask.add(((layer*h+gy)*w+gx) as usize)==0{return (0.0,0.0);}
    let fx=(ux&((1<<shift)-1)) as f64/(1<<shift) as f64;
    let fy=(uy&((1<<shift)-1)) as f64/(1<<shift) as f64;
    let sample=|i|{let p=ptr::<f32>(c,i);let a=*p.add(((layer*h+gy)*w+gx) as usize) as f64;
        let b=*p.add(((layer*h+gy)*w+gx1) as usize) as f64;let d=*p.add(((layer*h+gy1)*w+gx) as usize) as f64;
        let e=*p.add(((layer*h+gy1)*w+gx1) as usize) as f64;
        (a+(b-a)*fx)*(1.0-fy)+(d+(e-d)*fx)*fy};
    (sample(16),sample(17))
}
// Push records, one a tile, double-buffered by step (config 34 write, 35
// read, 36 the write epoch, 37/38 tiles w/h, 39 the Q8 tile shift). A
// blocked mover leaves its push in the tile just ahead of it; standing
// units there read the previous step's record. Two owner slots a tile:
// friendly pushes part a crowd (step aside off the pusher's line), a
// hostile one shoves back by what it has over the owner's own push.
// Words: stamp, dirA (i16 x|y), [latA i16|teamA u8|nA 6 bits|3 - hop 2 bits],
// dirB, [latB...]. A pushed unit boxed in passes a weaker push on (hop + 1),
// at most PUSH_HOPS times: the give runs a few units deep, then fades.
const PUSH_WORDS:usize=5;
pub(super) const PUSH_HOPS:i32=2;
#[inline(always)]
fn sat16(v:i32)->i32{v.max(-32768).min(32767)}
#[inline(always)]
fn pack16(x:i32,y:i32)->i32{(x&0xffff)|(y<<16)}
#[inline(always)]
fn lo16(v:i32)->i32{(v<<16)>>16}
#[inline(always)]
fn hi16(v:i32)->i32{v>>16}
/// A mover's push: from (ox, oy) (Q8) along (dx, dy) / len, blocked by
/// `blocked` (0..1) of its step; its footprint radius `rq` (Q8).
pub(super) unsafe fn push_deposit(c:*const i32,ox:i32,oy:i32,dx:f64,dy:f64,len:f64,blocked:f64,rq:i32,own:i32,hop:i32){
    if c.is_null()||*c.add(34)==0||own<0||len<=0.0{return;}
    let ux=dx/len;let uy=dy/len;let reach=(rq+32) as f64;
    push_point(c,ox+js_round(ux*reach) as i32,oy+js_round(uy*reach) as i32,ux,uy,blocked,own,hop);
}
/// A mover blocked for good (several steps): its push also at its footprint's front corners (half-size rq, ahead by
/// half of it), where a unit diagonally ahead stands. Two parked units' corners either side of its heading, a gap
/// narrower than it between them, held it for good: the push one point ahead landed in neither's tiles.
pub(super) unsafe fn push_corners(c:*const i32,ox:i32,oy:i32,dx:f64,dy:f64,len:f64,blocked:f64,rq:i32,own:i32){
    if c.is_null()||*c.add(34)==0||own<0||len<=0.0{return;}
    let ux=dx/len;let uy=dy/len;let (f,r)=(rq as f64*0.5,rq as f64);
    for sd in [1.0,-1.0]{
        push_point(c,ox+js_round(ux*f-uy*r*sd) as i32,oy+js_round(uy*f+ux*r*sd) as i32,ux,uy,blocked,own,0);
    }
}
/// A push along (ux, uy) (unit length) at the point (px, py) (Q8): its tile's record.
#[inline(always)]
unsafe fn push_point(c:*const i32,px:i32,py:i32,ux:f64,uy:f64,blocked:f64,own:i32,hop:i32){
    let sh=*c.add(39);let w=*c.add(37);let h=*c.add(38);
    if px<0||py<0{return;}
    let tx=px>>sh;let ty=py>>sh;if tx>=w||ty>=h{return;}
    let half=1<<(sh-1);let cx=(tx<<sh)+half;let cy=(ty<<sh)+half;
    // (Signed offset of the pusher's line from the tile centre, px.)
    let lat=js_round((ux*(py-cy) as f64-uy*(px-cx) as f64)*0.125) as i32;
    let r=ptr::<i32>(c,34).add((ty*w+tx) as usize*PUSH_WORDS);
    let epoch=*c.add(36);
    if *r!=epoch{*r=epoch;for k in 1..PUSH_WORDS{*r.add(k)=0;}
        // (The tile's bit in this step's push bits ([40]: push_at's next step).)
        if *c.add(40)!=0{let t=(ty*w+tx) as usize;let b=ptr::<u32>(c,40).add(t>>5);
            if *b&(1u32<<(t&31))==0{(*(b as *const core::sync::atomic::AtomicU32)).fetch_or(1u32<<(t&31),core::sync::atomic::Ordering::Relaxed);}}}
    let team=(own&0x7f)+1;
    let slot=if (*r.add(2)>>16)&255==team||(*r.add(2)>>16)&255==0{1}else if (*r.add(4)>>16)&255==team||(*r.add(4)>>16)&255==0{3}else{return;};
    let d=*r.add(slot);let m=*r.add(slot+1);
    let wq=(blocked.max(0.0).min(1.0)*32.0) as f64;
    *r.add(slot)=pack16(sat16(lo16(d)+js_round(ux*wq) as i32),sat16(hi16(d)+js_round(uy*wq) as i32));
    let n=(((m>>24)&63)+1).min(63);let fresh=((m>>30)&3).max(3-hop.max(0).min(3));
    *r.add(slot+1)=(sat16(lo16(m)+lat)&0xffff)|(team<<16)|(n<<24)|(fresh<<30);
}
/// Whether tile (tx, ty) has last step's push record (any side).
pub(super) unsafe fn push_at(c:*const i32,tx:i32,ty:i32)->bool{
    if c.is_null()||*c.add(35)==0||tx<0||ty<0||tx>=*c.add(37)||ty>=*c.add(38){return false;}
    // (A bit a tile ([41], last step's: 128 KB at 1M tiles, in cache), not its 20-byte record.)
    if *c.add(41)!=0{let t=(ty* *c.add(37)+tx) as usize;return *ptr::<u32>(c,41).add(t>>5)&(1u32<<(t&31))!=0;}
    *ptr::<i32>(c,35).add((ty* *c.add(37)+tx) as usize*PUSH_WORDS)==*c.add(36)-1
}
/// Whether any tile a footprint of half-size rq at (x, y) (Q8) touches has last step's push record (any side).
pub(super) unsafe fn push_near(c:*const i32,x:i32,y:i32,rq:i32)->bool{
    if c.is_null()||*c.add(35)==0{return false;}
    let sh=*c.add(39);
    let (tx0,ty0,tx1,ty1)=((x-rq).max(0)>>sh,(y-rq).max(0)>>sh,(x+rq).max(0)>>sh,(y+rq).max(0)>>sh);
    for ty in ty0..=ty1{for tx in tx0..=tx1{if push_at(c,tx,ty){return true;}}}
    false
}
/// A standing unit's response to last step's pushes at the tiles its footprint (half-size rq, Q8) touches, as a
/// velocity share (0..~1.3 of its speed a tile): parting from friendly pushes, giving way to a hostile push its own side
/// does not answer. (Its own tile's only: a parked unit just across a tile's edge from where a blocked mover's push
/// landed, its footprint in that mover's way, never gave way: a crowd stood behind two parked healers for good.)
/// Also the friendly push's hop (-1: none, or a hostile push in it too) and, with friendly pushes only, their heading
/// (unit length; else 0, 0): the caller's other side.
pub(super) unsafe fn push_response(c:*const i32,x:i32,y:i32,own:i32,rq:i32)->(f64,f64,i32,f64,f64){
    if c.is_null()||*c.add(35)==0||own<0||x<0||y<0{return (0.0,0.0,-1,0.0,0.0);}
    let sh=*c.add(39);let w=*c.add(37);let h=*c.add(38);
    let team=(own&0x7f)+1;let half=1<<(sh-1);
    let (mut vx,mut vy,mut hop,mut ux_s,mut uy_s,mut hostile)=(0.0,0.0,i32::MAX,0.0,0.0,false);
    let (tx0,ty0,tx1,ty1)=((x-rq).max(0)>>sh,(y-rq).max(0)>>sh,((x+rq)>>sh).min(w-1),((y+rq)>>sh).min(h-1));
    for ty in ty0..=ty1{for tx in tx0..=tx1{
        let r=ptr::<i32>(c,35).add((ty*w+tx) as usize*PUSH_WORDS);
        if *r!=*c.add(36)-1{continue;}
        let (mut fx,mut fy,mut fl,mut fnn,mut ex,mut ey)=(0.0,0.0,0.0,0,0.0,0.0);
        for slot in [1usize,3]{
            let d=*r.add(slot);let m=*r.add(slot+1);let t=(m>>16)&255;if t==0{continue;}
            if t==team{fx=lo16(d) as f64;fy=hi16(d) as f64;fl=lo16(m) as f64;fnn=(m>>24)&63;hop=hop.min(3-((m>>30)&3));}
            else{ex+=lo16(d) as f64;ey+=hi16(d) as f64;}
        }
        let fm=sqrt(fx*fx+fy*fy);
        if fm>0.0&&fnn>0{
            let ux=fx/fm;let uy=fy/fm;let s=(fm/32.0).min(1.0);
            // (Its side of the pushers' line: both offsets from this tile's middle.)
            let mine=(ux*(y-((ty<<sh)+half)) as f64-uy*(x-((tx<<sh)+half)) as f64)*0.125;
            let side=if mine>=fl/fnn as f64{1.0}else{-1.0};
            // (Mostly sideways, off the pusher's line; a little ahead.)
            vx+=(-uy*side*0.85+ux*0.4)*s;vy+=(ux*side*0.85+uy*0.4)*s;
            ux_s+=ux;uy_s+=uy;
        }
        let em=sqrt(ex*ex+ey*ey);
        if em>0.0{
            hostile=true;
            let ux=ex/em;let uy=ey/em;
            // (Its own side's push against the hostile one holds the line.)
            let hold=(-(fx*ux+fy*uy)).max(0.0);
            let net=((em-hold)/32.0).min(1.0);
            if net>0.0{vx+=ux*net*0.6;vy+=uy*net*0.6;}
        }
    }}
    let ul=sqrt(ux_s*ux_s+uy_s*uy_s);
    if ul>1e-9&&!hostile&&hop!=i32::MAX{(vx,vy,hop,ux_s/ul,uy_s/ul)}else{(vx,vy,-1,0.0,0.0)}
}
#[no_mangle]
pub unsafe extern "C" fn traffic_capture(a:u32,chunk:i32){
    let (a,f,c)=args(a);let (start,end)=range(f,chunk);
    let wall=waddr(*a.add(514) as u32) as *const u8;
    let w=*c.add(1);let h=*c.add(2);let stride=*c.add(6);let rows=*c.add(7);
    // (The bitmap from the map's origin, planes [margin][rows][margin] (occ.rs); the cells past the map's last column
    // (taken: its margin) masked out of the last word.)
    // (The occupied cells of each coarse cell: the bitmap's kept counts (occ.rs occ_counts, the same cells, indexed as here).)
    if *c.add(43)!=super::occ::OCC_MY{unreachable();}
    let counts=super::occ::occ_counts(waddr(*a.add(513) as u32) as *mut u32,stride,rows,*c.add(4)) as *const i32;
    let gw=*c.add(8);let gh=*c.add(9);
    for k in start..end{
        let x=irem(k as i32,w);let y=irem(idiv(k as i32,w),h);let l=idiv(k as i32,w*h);
        let occupied=*counts.add(k);
        let mut floor=0;
        // (Tiles a traffic cell a side: config 44, 32 / the occupancy's cells a tile; 0 from an older caller: 4.)
        let tpc=if *c.add(44)>0{*c.add(44)}else{4};
        for ty in y*tpc..((y+1)*tpc).min(gh){for tx in x*tpc..((x+1)*tpc).min(gw){if wall.is_null()||*wall.add((ty*gw+tx) as usize)==0{floor+=1;}}}
        let rho=occupied as f32/1024.0;let cap=floor as f32/(tpc*tpc) as f32;
        *ptr::<f32>(c,22).add(k)=rho;*ptr::<f32>(c,25).add(k)=cap;
        let ix=*ptr::<i32>(c,18).add(k);let iy=*ptr::<i32>(c,19).add(k);let loss=*ptr::<i32>(c,29).add(k);
        *ptr::<i32>(c,20).add(k)=ix;*ptr::<i32>(c,21).add(k)=iy;*ptr::<i32>(c,30).add(k)=loss;
        let demand=((ix.abs() as f32+iy.abs() as f32+loss as f32)/8192.0).min(2.0);
        let jam=(loss as f32/8192.0).min(2.0);
        *ptr::<f32>(c,26).add(k)=if cap>0.0{(rho-cap*0.35).max(0.0)*demand*32.0+jam*16.0}else{0.0};
        *ptr::<f32>(c,23).add(k)=0.0;*ptr::<f32>(c,24).add(k)=0.0;
    }
}
#[no_mangle]
pub unsafe extern "C" fn traffic_solve(a:u32,chunk:i32){
    let (_,f,c)=args(a);
    // Fused ([2] = TRAFFIC_FUSED): a job a plane (chunk), its [3] relaxation passes, the output and the mask in turn:
    // one background stage of a few jobs instead of a stage a pass of 256-cell jobs (18 barriers a step, which a
    // lane starved by the foreground jobs ran mostly at its commit's wait). The same arithmetic a cell (Jacobi
    // passes: a cell's value from the previous pass alone), so the same fields.
    if *f.add(2) as i32==TRAFFIC_FUSED {
        let nl=(*c.add(1)*(*c.add(2))).max(0) as usize;let n=*f as usize;
        let start=(chunk.max(0) as usize*nl).min(n);let end=(start+nl).min(n);if start>=end{return;}
        for stage in 0..(*f.add(3) as usize){solve_range(c,stage,start,end);}
        output_range(c,start,end);mask_range(c,start,end);return;
    }
    let (start,end)=range(f,chunk);solve_range(c,*f.add(2) as usize,start,end);
}
pub const TRAFFIC_FUSED:i32=64;
#[inline(always)]
unsafe fn solve_range(c:*const i32,stage:usize,start:usize,end:usize){
    let w=*c.add(1) as usize;let h=*c.add(2) as usize;
    let src=ptr::<f32>(c,23+(stage&1));let dst=ptr::<f32>(c,24-(stage&1));
    let cap=ptr::<f32>(c,25);let rhs=ptr::<f32>(c,26);let zero=f32x4_splat(0.0);
    let mut k=start;
    while k<end{
        let x=irem(k as i32,w as i32) as usize;let y=irem(idiv(k as i32,w as i32),h as i32) as usize;
        if k+4<=end&&x>0&&x+4<w{
            let center=v128_load(src.add(k) as *const v128);let mut sum=v128_load(rhs.add(k) as *const v128);
            for nk in [k-1,k+1,if y>0{k-w}else{k},if y+1<h{k+w}else{k}]{
                let open=f32x4_gt(v128_load(cap.add(nk) as *const v128),zero);
                sum=f32x4_add(sum,v128_bitselect(v128_load(src.add(nk) as *const v128),center,open));
            }
            let valid=f32x4_gt(v128_load(cap.add(k) as *const v128),zero);
            v128_store(dst.add(k) as *mut v128,v128_and(f32x4_mul(sum,f32x4_splat(0.2425)),valid));k+=4;
        }else{
            let mut sum=*rhs.add(k);for nk in [if x>0{k-1}else{k},if x+1<w{k+1}else{k},if y>0{k-w}else{k},if y+1<h{k+w}else{k}]{sum+=if *cap.add(nk)>0.0{*src.add(nk)}else{*src.add(k)};}
            *dst.add(k)=if *cap.add(k)>0.0{sum*0.2425}else{0.0};k+=1;
        }
    }
}
#[no_mangle]
pub unsafe extern "C" fn traffic_output(a:u32,chunk:i32){
    let (_,f,c)=args(a);let (start,end)=range(f,chunk);output_range(c,start,end);
}
#[inline(always)]
unsafe fn output_range(c:*const i32,start:usize,end:usize){
    let w=*c.add(1) as usize;let h=*c.add(2) as usize;
    let p=ptr::<f32>(c,23);let rho=ptr::<f32>(c,22);let cap=ptr::<f32>(c,25);
    let ix=ptr::<i32>(c,20);let iy=ptr::<i32>(c,21);
    for k in start..end{
        let x=irem(k as i32,w as i32) as usize;let y=irem(idiv(k as i32,w as i32),h as i32) as usize;let left=if x>0{k-1}else{k};let right=if x+1<w{k+1}else{k};
        let up=if y>0{k-w}else{k};let down=if y+1<h{k+w}else{k};
        let mut fx=0.0;let mut fy=0.0;
        if *cap.add(k)>0.0{
            let pressure=|j|if *cap.add(j)>0.0{*p.add(j)}else{*p.add(k)};
            fx=(pressure(left)-pressure(right))*0.2;fy=(pressure(up)-pressure(down))*0.2;
            let mut mx=0.0;let mut my=0.0;
            for j in [k,k,left,right,up,down]{let den=(*rho.add(j)*8192.0).max(64.0);mx+=*ix.add(j) as f32/den;my+=*iy.add(j) as f32/den;}
            let gain=((*rho.add(k)-0.2)*3.0).max(0.0).min(1.0);
            fx+=mx*0.25*gain;fy+=my*0.25*gain;
        }
        fx=fx.max(-8.0).min(8.0);fy=fy.max(-8.0).min(8.0);
        // Half the published field carried: a field that answers its own
        // effect a step late at full gain makes crowds sway.
        if *c.add(5)>0{
            fx=fx*0.5+*ptr::<f32>(c,16).add(k)*0.5;fy=fy*0.5+*ptr::<f32>(c,17).add(k)*0.5;
            if fx.abs()<0.002{fx=0.0;}if fy.abs()<0.002{fy=0.0;}
        }
        *ptr::<f32>(c,27).add(k)=fx;
        *ptr::<f32>(c,28).add(k)=fy;
    }
}
#[no_mangle]
pub unsafe extern "C" fn traffic_mask(a:u32,chunk:i32){
    let (_,f,c)=args(a);let (start,end)=range(f,chunk);mask_range(c,start,end);
}
#[inline(always)]
unsafe fn mask_range(c:*const i32,start:usize,end:usize){
    let w=*c.add(1) as usize;let h=*c.add(2) as usize;
    let xx=ptr::<f32>(c,27);let yy=ptr::<f32>(c,28);let mask=ptr::<u8>(c,33);
    for k in start..end{
        let x=irem(k as i32,w as i32) as usize;let y=irem(idiv(k as i32,w as i32),h as i32) as usize;
        let right=if x+1<w{k+1}else{k};let down=if y+1<h{k+w}else{k};let diag=down+right-k;
        let mut nz=false;for j in [k,right,down,diag]{nz|=*xx.add(j)!=0.0||*yy.add(j)!=0.0;}
        *mask.add(k)=nz as u8;
    }
}
