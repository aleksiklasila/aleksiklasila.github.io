import {Memory,type Order} from './memory.ts'
const memory=new Memory()
self.onmessage=({data}:{data:Order})=>{self.postMessage(memory.do(data))}
