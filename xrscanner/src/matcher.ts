import {match} from './match.ts'
import {Chart,locate,realign} from './chart.ts'
self.onmessage=({data})=>{
  if(!data.tiles){self.postMessage(match(data.local,data.host));return}
  const chart=Chart.from(data.tiles),{own,center,frame,middle,y}=data
  self.postMessage(frame?realign(chart,own,center,frame):{frame:locate(chart,own,center,middle,y)})
}
