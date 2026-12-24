// Browsers may keep the page for ten minutes after a new version is out
// (GitHub Pages sends max-age=600), and phones on different versions can't
// play together. So the page asks what is out there.
type Io={fetch:typeof fetch,storage:Pick<Storage,'getItem'|'setItem'>}
const triedKey='xr-build-tried'

// Whether a reload would bring another version. Says so once for each, in case
// it doesn't.
export async function outdated(build:string,{fetch:get,storage}:Io={fetch:(...a)=>fetch(...a),storage:sessionStorage}){
  try{
    const reply=await get('./build/version.json',{cache:'no-store'})
    if(!reply.ok)return false
    const {id}=await reply.json() as {id?:unknown}
    if(typeof id!=='string' || !/^[0-9a-f]{10}$/.test(id) || id===build || storage.getItem(triedKey)===id)return false
    // The copy the browser kept goes, and the next load gets this one.
    const page=await get('./',{cache:'reload'})
    if(!page.ok || !(await page.text()).includes('app.js?v='+id))return false
    storage.setItem(triedKey,id)
    return true
  }catch{return false}
}
