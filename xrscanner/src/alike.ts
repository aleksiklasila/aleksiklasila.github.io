import {Heap} from './kernels.ts'

let own:Heap|undefined
// Memory for the kernels that look at pictures.
export const heap=()=>own??=new Heap(false)
type Spot={code:Uint32Array}
// For each spot of either list the most similar one of the other, -1 if there
// is none, and by how many bits they differ. The arrays are views that the
// next call overwrites.
export function alike(a:Spot[],b:Spot[]){
  const h=heap(),na=a.length,nb=b.length,wide=4*Math.ceil(nb/4)
  const A=h.space('mine',16*na),B=h.space('theirs',16*wide),to=h.space('to',4*na),first=h.space('first',4*na),from=h.space('from',4*wide),low=h.space('low',4*wide)
  const u=new Uint32Array(h.buffer),view=(at:number,n:number)=>new Int32Array(h.buffer,at,n)
  for(let i=0;i<na;i++)for(let k=0;k<4;k++)u[A/4+4*i+k]=a[i].code[k]
  // By word, for four at a time.
  for(let j=0;j<nb;j++)for(let k=0;k<4;k++)u[B/4+k*wide+j]=b[j].code[k]
  h.kernels.alike(A,na,B,nb,to,first,from,low)
  return {to:view(to,na),first:view(first,na),from:view(from,nb)}
}
