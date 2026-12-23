import {Ray,Vector3} from 'three'
import {inverse,project,type Frame,type Point} from './alignment.ts'
import {Ground,type World} from './ground.ts'
import {surface} from './round.ts'
import {terrain} from './terrain.ts'

const ray=new Ray()
// The real room around a spot, asked in the frame of the round. Every phone
// looks into its own scan, so a guest sees what fits as well as the host.
export class Site {
  map:World
  cell:number
  // From the frame of the round to the one of the scan.
  local?:Frame
  private back?:Frame
  constructor(map:World,cell:number,local?:Frame){
    this.map=map
    this.cell=cell
    this.local=local
    this.back=local && inverse(local)
  }
  floor(x:number,y:number,z:number,up:number,down:number){
    const p=this.local?project(this.local,{x,y,z}):{x,y,z},q=surface(this.map,this.cell,p.x,p.y,p.z,up,down)
    return q && this.back?q.clone().copy(project(this.back,q) as Vector3):q
  }
  // Whether one of the others has looked there as well. Someone whose phone
  // knows no floor there can hardly take part.
  shared(p:Point){
    const friends=this.map instanceof Ground && this.map.friends?.size?this.map.friends:undefined
    return !friends || friends.floor(p.x,p.z,p.y-.2,p.y+.2)!==undefined
  }
  // Level enough to build on: within so much of each other, or what the noise
  // of the scan makes of a flat floor. Up to a real step, that is.
  level(least:number){return this.map instanceof Ground?Math.max(least,Math.min(.075,2.6*this.map.rough)):least}
  // Whether anyone can get there.
  open(p:Point){
    const reach=this.map instanceof Ground?this.map.reach:undefined
    return !reach || reach.holds(this.local?project(this.local,p):p)
  }
  // Clear distance ahead (local -Z of something with this yaw), at a height
  // above the floor. Furniture, walls and steps all end it.
  free(p:Point,yaw:number,range:number,height:number){
    const o=this.local?project(this.local,p):p,a=yaw+(this.local?.yaw??0)
    ray.origin.set(o.x,o.y+height,o.z)
    ray.direction.set(-Math.sin(a),0,-Math.cos(a))
    const hit=terrain(ray,this.map,this.cell,range,0),d=hit?hit.distanceTo(ray.origin):range
    return this.map instanceof Ground && this.map.friends?this.map.friends.free(ray.origin,ray.direction.x,ray.direction.z,d):d
  }
  // The same for something as tall as the heights given.
  room(p:Point,yaw:number,range:number,heights:number[]){return Math.min(...heights.map(h=>this.free(p,yaw,range,h)))}
  // Whether something real stands between two spots.
  hidden(a:Point,b:Point,height=.12){
    const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z)
    return d>1e-3 && this.free(a,Math.atan2(-x,-z),d,height)<d-.02
  }
  // Around so many corners that it may not even be there.
  far(p:Point){return this.map instanceof Ground && !!this.map.reach?.roundabout(p)}
  // Looking around costs little in a column map, a lot in a scan mesh.
  get quick(){return this.map instanceof Ground}
}
