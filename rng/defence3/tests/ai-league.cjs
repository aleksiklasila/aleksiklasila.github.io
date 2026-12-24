// AIs against each other, nobody else there (the host gives up at once): how each kind of them grows and who wins.
//   node tests/ai-league.cjs [--sides=rush,waves/hard:defend] [--minutes=12] [--seeds=1,2] [--size=64] [--map=random] [--pop=2048] [--json]
// A side: a behaviour, or level:behaviour:units:turrets. A row a minute of the match: people, buildings, researched levels.
const H = require('./net-harness.cjs');
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const sides = arg('sides', 'optimal,optimal').split(',').map(s => { const p = s.split(':'); return p.length === 1 ? { level: 'impossible', style: p[0] } : { level: p[0] || 'impossible', style: p[1] || 'optimal', units: p[2] || 'any', turrets: p[3] || 'normal' }; });
async function play(seed) {
    const teams = sides.map((_, i) => i + 1), t0 = Date.now(), minutes = Number(arg('minutes', 12));
    const world = new H.World({ network: { latencyMs: 5, jitterMs: 0 }, hashEvery: 1e9, simWorker: false, controls: { ...H.SMALL_MATCH_CONTROLS, 'cfg-experimental': true, 'cfg-mapsize': arg('size', '64'), 'cfg-map-type': arg('map', 'random'), 'cfg-void-density': arg('void', '20'), 'cfg-max-pop': arg('pop', '2048'), 'cfg-gold-count': '40', 'cfg-astar-mine-count': '20' } });
    const now = Date.now; const { host } = await H.startHostedMatch(world, { guests: 0, maxMs: 300000, hostSetup: `EXPERIMENTAL_ON = true; lobbyAis = ${JSON.stringify(teams)}; lobbyAiSetup = ${JSON.stringify(Object.fromEntries(teams.map((t, i) => [t, sides[i]])))}; Date.now = () => ${1.7e12 + seed * 7919};` });
    host.eval("resignLocalPlayer()");
    const look = () => JSON.parse(host.eval(`JSON.stringify({ t: gameTime, over: gameOver, winner, who: ${JSON.stringify(teams)}.map(t => [players[t].popCount, playerStructureCount(t), Object.values(players[t].researchLevels || {}).reduce((a, b) => a + Object.values(typeof b === 'object' ? b : { b }).reduce((x, y) => x + y, 0), 0), simAi.state.T[t] ? simAi.state.T[t][2] : -1, resignedTeams.has(t) ? 1 : 0]) })`));
    const rows = [];
    for (let m = 0.5; m <= minutes; m += 0.5) {
        await world.run(30000, 50);
        const s = look(); rows.push(s);
        if (!process.argv.includes('--json')) console.log(`  ${(s.t / 1200).toFixed(1).padStart(5)} min  ` + s.who.map((w, i) => `${(sides[i].level[0] + ':' + sides[i].style).padEnd(10)} ${String(w[0]).padStart(5)} people ${String(w[1]).padStart(4)} buildings ${String(w[2]).padStart(3)} levels`).join('  |  '));
        if (s.over) break;
    }
    const last = rows[rows.length - 1], errors = host.errors.map(e => String(e && e.stack || e).slice(0, 400));
    const out = { seed, sides: sides.map(s => s.level + ':' + s.style), minutes: +(last.t / 1200).toFixed(1), winner: last.over && last.winner > 0 ? sides[last.winner - 1].style : '', people: last.who.map(w => w[0]), errors, seconds: Math.round((now() - t0) / 1000) };
    console.log(JSON.stringify(out));
}
(async () => { for (const seed of arg('seeds', '1').split(',').map(Number)) await play(seed); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });
