import {match} from './match.ts'
import {Chart,locate,realign} from './chart.ts'
self.onmessage=({data})=>{
  if(!data.tiles){self.postMessage(match(data.local,data.host));return}
  const chart=Chart.from(data.tiles),{own,center,frame,search,y}=data
  self.postMessage(search || !frame?{place:locate(chart,own,center,y,frame)}:realign(chart,own,center,frame))
}
