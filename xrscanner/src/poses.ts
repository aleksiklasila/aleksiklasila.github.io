import {Quaternion,Vector3} from 'three'
import {angle,project,type Frame,type Point} from './alignment.ts'
import {rideNames,type Ride} from './chassis.ts'
import type {Motion} from './derby.ts'

export type Pose={
  ride:Ride,position:Vector3,yaw:number,pitch:number,roll:number,pivot:Quaternion,
  airborne:boolean,motion:Motion
}
export function cm(n:number){return Math.max(-32767,Math.min(32767,Math.round(n*100)))}
// Places travel in steps of half a centimetre, which reaches 160 m far.
export const grain=.005
const steps=(n:number)=>Math.max(-32767,Math.min(32767,Math.round(n/grain)))
export function coords(p:Point){return [steps(p.x),steps(p.y),steps(p.z)]}
export function point(data:Int16Array,i:number){return new Vector3(data[i]*grain,data[i+1]*grain,data[i+2]*grain)}
export function radians(a:number){return Math.round(angle(a)*1000)}
export const poseSize=15

export function encodePose(p:Pose,f:Frame){
  const {velocity:v,boost,descending,ghost,slam,rescue=0,rise=0,floor}=p.motion,c=Math.cos(f.yaw),s=Math.sin(f.yaw)
  // The number of the ride takes the first bit and those from the seventh.
  const ride=rideNames.indexOf(p.ride)
  const flags=(ride&1)+64*(ride>>1)+2*Number(p.airborne)+4*Number(boost)+8*Number(descending)+16*rescue+256*Number(!!ghost)+512*Number(!!slam)
  return [flags,...coords(project(f,p.position)),radians(p.yaw+f.yaw),radians(p.pitch),radians(p.roll),
    ...p.pivot.toArray().map(n=>Math.round(n*10000)),cm(c*v.x+s*v.z),cm(c*v.z-s*v.x),cm(rise),cm((floor??p.position.y)+f.y)]
}
export function decodePose(data:Int16Array,i:number):Pose|undefined{
  const flags=data[i]
  if(i+poseSize>data.length || flags<0 || flags>1023 || !rideNames[(flags&1)|(flags>>5&6)] || Math.abs(data[i+11])>1000 || Math.abs(data[i+12])>1000 || Math.abs(data[i+13])>2000)return
  const pivot=new Quaternion().fromArray(data,i+7)
  if(Math.abs(pivot.length()/10000-1)>.01)return
  return {ride:rideNames[(flags&1)|(flags>>5&6)],position:point(data,i+1),yaw:data[i+4]/1000,
    pitch:data[i+5]/1000,roll:data[i+6]/1000,pivot:pivot.normalize(),airborne:!!(flags&2),
    motion:{velocity:new Vector3(data[i+11]/100,0,data[i+12]/100),boost:!!(flags&4),descending:!!(flags&8),ghost:!!(flags&256),slam:!!(flags&512),rescue:(flags>>4)&3,rise:data[i+13]/100,floor:data[i+14]/100}}
}
