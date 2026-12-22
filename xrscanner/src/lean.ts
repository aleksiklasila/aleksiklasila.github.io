import {Object3D} from 'three'

const usual=Object3D.prototype.updateMatrixWorld
// three.js works out the place of every object each frame, hidden or not.
// Most of the pieces of a game wait out of sight, so leave those out. They
// catch up in the first frame that shows them, before it is drawn.
function walk(o:Object3D,force=false){
  if(o.matrixAutoUpdate)o.updateMatrix()
  if(o.matrixWorldNeedsUpdate || force){
    if(o.parent)o.matrixWorld.multiplyMatrices(o.parent.matrixWorld,o.matrix)
    else o.matrixWorld.copy(o.matrix)
    o.matrixWorldNeedsUpdate=false
    force=true
  }
  const {children}=o
  for(let i=0;i<children.length;i++){
    const c=children[i]
    if(!c.visible)continue
    if(c.updateMatrixWorld===usual)walk(c,force)
    else c.updateMatrixWorld(force)
  }
}
export function lean<T extends Object3D>(o:T):T{
  o.updateMatrixWorld=force=>walk(o,force)
  return o
}
