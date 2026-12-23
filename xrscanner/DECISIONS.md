# Open questions

Defaults picked while working without asking. Newest first. Change any of them.

- **Someone leaves or drops out** (2026-12-23): in games against each other a bot takes the seat after 2.5 s, with the same points and team. In games everyone plays together nobody replaces them. Until the bot comes the ride hangs in the air and can't be hit.
- **Coming back**: the seat is yours again, with whatever points the bot made or lost meanwhile. Someone new who gets that seat also takes over its points.
- **Player numbers and colors** stay with the people, also when another phone takes over the counting. A newcomer gets the number of the seat.
- **No tracking for more than 7 s**: the phone hands the counting to another one and a bot plays for it until it sees the room again.
- **A group splits up** (network trouble): each part plays on. When they find each other again the smaller one joins the larger one, whose scores count.
- **Lost connection**: noticed after 4 s without a sign of life. Another phone takes over after about 8.5 s in all. Until then you keep driving, and the others stand where you last saw them.
- **Menus**: opening a menu never pauses the others any more. It only pauses when you are alone.
- **Votes**: anyone can call one, also in the middle of a round. The result ends that round.
- **Pauses between rounds**: results stay for about 3 s (4.5 s in Last one standing), so more of the time is play.
- **Tower defense**: when nobody can afford anything the next wave comes after 3.5 s instead of 13.
- **Tables**: a ride can roll off one but not back up, so games are laid out on the floor and rides start there.
- **Rumble**: 12 arenas in random order, five bouts, four hits knock out, three catches at the edge. The robot is the only ride.
- **Ready** comes by itself after 2.5 s with the ride in place and no menu open.
- **Starting a game**: anyone can while none is on. During a game it takes a vote. Bots can be added and removed by anyone at any time. Sending someone away is up to the phone that counts.
- **Party mix**: seven games. Last spot gives two tries, Red light takes 2 gold for moving on red, with a 0.7 s warning and 0.45 s of grace.
- **Last one standing**: the flight takes 5.5 to 13 s depending on the room and ends once everybody has jumped. Bots jump soon after the last person. With only bots left, damage counts 2.5 times, so the round ends within seconds.
- **Zombie survival**: the first enemy waits for a moment (1.2 s, a car 2.5 s). When a car hits you, the others nearby back off so you can turn around.
- **Knockdowns**: down for 1.3 s, then back to base 1.6 times as fast as usual. More of the round is play.
- **Tower defence**: a tower at the top level can be powered up for bricks, twice as fast for 15 s, so there is something to buy in the late waves. When a kind of tower runs out, Build moves on to the next kind.
- **Stars** next to a name are games won since the room opened. They follow the player when another phone takes over, survive a reload of the counting phone, and a new player starts without any.
- **Stunt show**: ramps go where the free run-up is longest, also toward the middle of the floor, and move on after 14 s instead of 25 where it is short. Gold bricks lie along the line, are worth the multiplier each, and come back after 7 s.
- **Whole Wi-Fi gone for a moment**: everyone plays on alone or in the group they can still reach. Once the network is back all of them are together again within about 5 to 15 s. A guest takes a new address on the connection server each time, and the counting phone gets its old one back with a token.
- **Goals** belong to whoever last played the ball for the scoring team within 2.5 s, else to the last one who touched it. Own goals count for nobody. Flags belong to whoever brings them home.
- **Game log**: kept on the phone (about 20 minutes, under 200 kB), saved only with the button, never sent.
- **Walls**: rides with wheels turn along a wall and along the edge of the scan by themselves at 3.4 rad/s unless they hit it within 20 degrees of head-on, in reverse as well. Steering away from a wall moves the tail off it. It is always on, so it is the same for everyone.
- **Suspension**: rides, bots, zombies and bugs swallow bumps of the scan and are at the new height after about 0.07 s. Ramps and steps are followed as closely as before.
- **Built on top of someone**: when a turret or a wall goes up right where a ride stands, the ride slides out at 1 m/s to the closest spot with room, within 0.6 m. Bots as well.
- **Uneven scans**: how level the floor has to be for the castle depends on how noisy the scan is, up to 7.5 cm. Before it was 3.5 cm for everyone.
- **Bumpers in the Obstacle rally** can only go where there is a way past them.
- **Edge of the scan**: one direction is worked out for the edge, and only movement toward it is held back. The robot and the tank keep moving along it at the speed the stick asks for.
