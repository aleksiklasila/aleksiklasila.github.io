import {offers} from './boons.ts'

// How strong the others are. Match follows the score. The rest stay as they
// are, so that getting better shows.
export const levels=['match','easy','medium','hard'] as const
export const [match,easy,medium,hard]=[0,1,2,3]
export type Rules={level:number,boons:boolean,finish:boolean,front:boolean}
export const standard:Rules={level:medium,boons:true,finish:true,front:true}

// Bugs, zombies and lava have no score to follow.
export const foes=(mode:string)=>mode==='survival' || mode==='siege' || mode==='lava'
export const matches=(mode:string)=>!foes(mode) && mode!=='royale'
const doubles=['deathmatch','race','tron','tanks']
const races=['rally','party']
export const applies=(rule:'boons'|'finish'|'front',mode:string)=>rule==='boons'?!!offers[mode]:(rule==='finish'?doubles:races).includes(mode)
// Leave out what means nothing in this game.
export const fit=(r:Rules,mode:string):Rules=>({
  level:r.level===match && !matches(mode)?medium:r.level,
  boons:r.boons || !applies('boons',mode),finish:r.finish || !applies('finish',mode),front:r.front || !applies('front',mode)})
export const pack=(r:Rules)=>r.level|Number(r.boons)<<2|Number(r.finish)<<3|Number(r.front)<<4
export const unpack=(n:number):Rules=>({level:n&3,boons:!!(n&4),finish:!!(n&8),front:!!(n&16)})
// What bugs and zombies can take and how soon they come.
export const tough=(r:Rules)=>[1,.7,1,1.4][r.level]

const key='xr-play-rules'
export function load():Rules{
  try{
    const n=Number(localStorage.getItem(key)??NaN)
    return Number.isInteger(n) && n>=0 && n<32?unpack(n):{...standard}
  }catch{return {...standard}}
}
export function save(r:Rules){try{localStorage.setItem(key,String(pack(r)))}catch{}}
