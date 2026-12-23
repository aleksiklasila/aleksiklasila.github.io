import type {Ride} from './chassis.ts'
import type {Mode} from './round.ts'

// What a game is about in one breath, for the game menu and behind the
// question mark. No walls of text: the rest explains itself on the floor.
export const goals:Record<Mode,string>={
  free:'Drive around, and build ramps and bridges.',
  trial:'Drive through the rings before time runs out.',
  race:'Get to the rings before the others do.',
  survival:'Survive the waves. Pick a reward after each one.',
  siege:'Build towers and keep the bugs away from the crystal.',
  stunt:'Take the ramps, fly through the hoops, do tricks.',
  hill:'Be inside the castle. Throw the others out.',
  deathmatch:'Knock the others down.',
  gunGame:'Three knockdowns with each gun. The knife comes last.',
  flag:'Bring their flag to your base, while yours is at home.',
  football:'Push the ball toward the other goal and kick.',
  tanks:'Three hits wreck a tank. From behind they count double.',
  tron:'Make the others crash into your trail.',
  paint:'Drive over the floor. The largest area wins.',
  train:'Collect wagons and take them through a station.',
  rally:'Everyone puts down an obstacle, then you race through all of them.',
  party:'Short games. Everybody votes for the next.',
  brawl:'Throw the others off. The last one standing wins.',
  royale:'Jump off the plane, find guns, stay in the circle.'
}
// At most two things that nobody would guess.
export const hints:Partial<Record<Mode,string[]>>={
  trial:['Every fifth ring counts double'],
  race:['Every fifth ring counts double'],
  survival:['Boxes on the floor have guns'],
  siege:['Higher up they see farther','A real box in their way makes them walk around it'],
  stunt:['Land on your wheels to keep the multiplier'],
  hill:['It moves now and then'],
  deathmatch:['Guns and tools lie around, drive over them'],
  flag:['Touch your own flag on the floor and it goes home'],
  tanks:['Shells break the bricks'],
  tron:['Close along a wall you get faster','Jump over walls'],
  paint:['Your own paint makes you faster'],
  train:['A longer train is worth more per wagon','Don’t hit any train, not even your own'],
  rally:['A point for everyone who hits your obstacle'],
  brawl:['Four hits and they are out cold. Then grab'],
  royale:['Fists don’t help for long. Look for a gun first']
}
export const wheels:Partial<Record<Mode,string>>={free:'Hold the top left button to build',deathmatch:'Boost into someone to knock them over',hill:'Boost into someone to knock them over'}
// What the buttons do. Some go by what they are for at the moment.
export const does:Record<string,string>={
  Shoot:'Fires the way you face. Hold it',Fire:'Fires where the phone points',Strike:'Your knife. Get close',Punch:'Four of them knock someone out',
  Kick:'Kicks toward where you face',Pass:'Plays the ball to your teammate',Grab:'Takes hold of someone close',Throw:'Off the edge with them',Wriggle:'Tap it fast to get free',
  Turret:'Stands there and shoots at the others',Missile:'Finds the closest rival by itself',Ramp:'Put it down and jump',Trap:'Goes off under whoever comes by',Grenade:'Thrown ahead of you',
  Splash:'Throws paint where the phone points',Swap:'Changes to your other gun',Wall:'Bricks for cover',
  Build:'Something new, where the phone points',Place:'Puts it where the phone points',Upgrade:'Makes this tower better','Power up':'Twice as fast for a while',Repair:'Mends the crystal',
  Rope:'Pulls you to where the phone points','Let go':'Lets go of the rope',Shield:'Nothing hurts you for 4 seconds',Slam:'Leaps up and lands on the others',
  Ghost:'2 seconds without a trail, and nothing hits you','Turn around':'The last wagon becomes the engine',
  Bomb:'Falls where the phone points',Shake:'Shakes the floor under the others',
  Jump:'Jumps. So does the middle of the stick',Boost:'Hold it to go faster',Brake:'Hold it to stop, then back up',Gas:'Hold it to drive',Horn:'Scares the cows away'
}
const names:Record<string,string>={boost:'Boost',brake:'Brake',gas:'Gas'}
export const named=(b:HTMLElement)=>names[b.dataset.drive??''] ?? (b.querySelector('.unseen')?.textContent || b.getAttribute('aria-label') || '')
const picks:Partial<Record<Mode,string>>={siege:'Tap it for the next tower',rally:'Tap it for the next one, hold it to turn it'}
export const what=(label:string,mode:Mode)=>mode==='free' && label==='Build'?'Tap it for the next piece: ramp, block, bridge …':does[label]??picks[mode]??''
export const stick=(ride:Ride)=>ride==='robot'?'Walk. Tap the middle to jump':ride==='tank'?'Drive. The phone aims':ride==='train'?'Steer. Tap the middle for the horn':'Steer. Tap the middle to jump, then do tricks'

// How things stand, for the button at the top. The first one shows on it.
export type News={kind:'ok'|'link'|'eye'|'scan'|'room'|'lift'|'pause',text:string}
export const signs:Record<News['kind'],string>={
  ok:'M8.500 9a3.500 3.500 0 1 1 5.200 3Q12 13 12 15M12 18.500v.5',link:'M12 18.500h.1M8.500 15a5 5 0 0 1 7 0M5.500 11.500a9.500 9.500 0 0 1 13 0M2.500 8a14 14 0 0 1 19 0',
  eye:'M2 12q10-13 20 0-10 13-20 0zM12 9a3 3 0 1 0 .1 0M4 4l16 16',scan:'M8 3h8v18H8zM11 18h2M3 8v8M21 8v8',
  room:'M12 3v11M12 18.500v.5',lift:'M3 4h18M12 4v5M7 9h10l-2 5H9zM12 14v3a2.500 2.500 0 1 1-2.500 2.500',pause:'M9 5v14M15 5v14'
}
