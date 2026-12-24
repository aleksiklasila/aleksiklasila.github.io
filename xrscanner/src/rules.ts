import {offers} from './boons.ts'

// How strong the others are. Match follows the score. The rest stay as they
// are, so that getting better shows.
export const levels=['match','easy','medium','hard'] as const
export const [match,easy,medium,hard]=[0,1,2,3]
// base: after a knockdown it's back to one's own base before the next shot.
// teams: two against two in games that are otherwise everyone for themselves.
// charge: how long an ability takes to come back, by its place in charges. The
// tools take as much longer or shorter. lift: the same for the helicopter.
export type Rules={level:number,boons:boolean,finish:boolean,front:boolean,base:boolean,teams:boolean,charge:number,lift:number}
export const standard:Rules={level:medium,boons:true,finish:true,front:true,base:true,teams:false,charge:0,lift:0}
// In seconds, the usual one first.
export const charges=[10,3,5,20],lifts=[10,5,20,40]
export const pace=(r:Rules)=>charges[r.charge]/charges[0]
export type Rule='boons'|'finish'|'front'|'base'|'teams'

// Bugs and zombies have no score to follow.
export const foes=(mode:string)=>mode==='survival' || mode==='siege'
export const matches=(mode:string)=>!foes(mode) && mode!=='royale'
const where={finish:['deathmatch','race','tron','tanks','hill'],front:['rally','party'],
  base:['deathmatch','gunGame','flag','tanks','hill'],teams:['deathmatch','tanks','hill','race','paint']}
export const applies=(rule:Rule,mode:string)=>rule==='boons'?!!offers[mode]:where[rule].includes(mode)
// Leave out what means nothing in this game.
export const fit=(r:Rules,mode:string):Rules=>({
  level:r.level===match && !matches(mode)?medium:r.level,
  boons:r.boons || !applies('boons',mode),finish:r.finish || !applies('finish',mode),front:r.front || !applies('front',mode),
  base:r.base || !applies('base',mode),teams:r.teams && applies('teams',mode),charge:r.charge,lift:r.lift})
export const pack=(r:Rules)=>r.level|Number(r.boons)<<2|Number(r.finish)<<3|Number(r.front)<<4|Number(!r.base)<<5|Number(r.teams)<<6|r.charge<<7|r.lift<<9
export const unpack=(n:number):Rules=>({level:n&3,boons:!!(n&4),finish:!!(n&8),front:!!(n&16),base:!(n&32),teams:!!(n&64),charge:n>>7&3,lift:n>>9&3})
// What bugs and zombies can take and how soon they come.
export const tough=(r:Rules)=>[1,.7,1,1.4][r.level]

const key='xr-play-rules'
export function load():Rules{
  try{
    const n=Number(localStorage.getItem(key)??NaN)
    return Number.isInteger(n) && n>=0 && n<2048?unpack(n):{...standard}
  }catch{return {...standard}}
}
export function save(r:Rules){try{localStorage.setItem(key,String(pack(r)))}catch{}}
