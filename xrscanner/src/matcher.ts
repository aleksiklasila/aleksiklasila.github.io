import {match} from './match.ts'
self.onmessage=({data})=>self.postMessage(match(data.local,data.host))
