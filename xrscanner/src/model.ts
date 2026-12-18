import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import type {Patch} from './fusion.ts'
import {detailId} from './detail.ts'

export function geometry(patches:Iterable<Patch>) {
  const parts=[...patches]
  const size=parts.reduce((n,p)=>p.positions.length+n,0)
  const pos=new Float32Array(size), stats=new Float32Array(size/3*2)
  let offset=0
  for(const p of parts){
    pos.set(p.positions,offset)
    stats.set(p.stats,offset/3*2)
    offset+=p.positions.length
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('evidence',new T.BufferAttribute(stats,2))
  geo.computeVertexNormals()
  geo.computeBoundingBox()
  return geo
}

// Marching Cubes emits the same grid intersection in several triangles,
// often across patch boundaries. Weld identical float coordinates only.
// Typed arrays bound temporary storage even on the largest phone scan.
function indexedGeometry(patches:Iterable<Patch>){
  const parts=[...patches]
  const count=parts.reduce((n,p)=>n+p.positions.length/3,0)
  const indices=new Uint32Array(count),vertices=new Float32Array(3*count)
  const slots=new Uint32Array(2**Math.ceil(Math.log2(Math.max(2,count*2))))
  let used=0,cursor=0
  for(const {positions:p} of parts){
    const bits=new Uint32Array(p.buffer,p.byteOffset,p.length)
    for(let i=0;i<p.length;i+=3){
      let hash=0
      for(let j=i;j<i+3;j++)hash=Math.imul(hash^(p[j]===0?0:bits[j]),16777619)
      let slot=(hash^(hash>>>16))&(slots.length-1)
      while(slots[slot]){
        const k=(slots[slot]-1)*3
        if(vertices[k]===p[i] && vertices[k+1]===p[i+1] && vertices[k+2]===p[i+2])break
        slot=(slot+1)&(slots.length-1)
      }
      if(!slots[slot]){
        vertices[3*used]=p[i]
        vertices[3*used+1]=p[i+1]
        vertices[3*used+2]=p[i+2]
        slots[slot]=++used
      }
      indices[cursor++]=slots[slot]-1
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(vertices.subarray(0,3*used),3))
  geo.setIndex(new T.BufferAttribute(used<65536?new Uint16Array(indices):indices,1))
  geo.computeVertexNormals()
  return geo
}

export async function exportModel(patches:Iterable<Patch>,scope:'scene'|'subject'='scene') {
  const parts=[...patches]
  const detail=parts.find(p=>p.id===detailId)
  if(scope==='subject' && !detail)throw Error('This pass has no isolated subject.')
  const mat=new T.MeshStandardMaterial({color:0x9be4d3,roughness:.8,side:T.DoubleSide})
  const meshes:T.Mesh[]=[]
  function add(name:string,parts:Patch[]){
    if(!parts.length)return
    const mesh=new T.Mesh(indexedGeometry(parts),mat)
    mesh.name=name
    meshes.push(mesh)
  }
  try{
    if(detail){
      add('Subject',[detail])
      if(scope==='scene')add('Surroundings',parts.filter(p=>p!==detail))
    }else add('XR scan',parts)
    const glb=await new GLTFExporter().parseAsync(meshes,{binary:true})
    if(!(glb instanceof ArrayBuffer))throw Error('GLB encoding failed')
    return new Blob([glb],{type:'model/gltf-binary'})
  }finally{
    for(const mesh of meshes)mesh.geometry.dispose()
    mat.dispose()
  }
}
