import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import type {Patch} from './fusion.ts'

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

export async function exportModel(patches:Iterable<Patch>) {
  const geo=geometry(patches)
  geo.deleteAttribute('evidence')
  const mat=new T.MeshStandardMaterial({color:0x9be4d3,roughness:.8,side:T.DoubleSide})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='XR scan'
  try{
    const glb=await new GLTFExporter().parseAsync(mesh,{binary:true})
    if(!(glb instanceof ArrayBuffer))throw Error('GLB encoding failed')
    return new Blob([glb],{type:'model/gltf-binary'})
  }finally{geo.dispose();mat.dispose()}
}
