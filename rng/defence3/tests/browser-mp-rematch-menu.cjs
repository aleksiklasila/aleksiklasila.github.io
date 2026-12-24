'use strict';
// The host of a match leaves, another player's page goes on with it as the host; its rematch is the same match again: the
// map, the mode, the AIs of the menu the first host had, though its own menu says something else; and back at the main
// menu its own is there again. --arena: the arena's next round comes, with its shop, though the host of the first has left. Three tabs, the network a stand-in (tests/browser-fake-peer.js).
//   node tests/browser-mp-rematch-menu.cjs [--arena]      (SKIP_PREWARM=1: a machine without a GPU)
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..'), ARENA = process.argv.includes('--arena');
const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
    fs.readFile(file, (error, data) => error ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }).end(data));
});
(async () => {
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`, say = s => { if (process.env.VERBOSE) console.log('  ' + s); };
    const browser = await chromium.launch({ channel: 'msedge', headless: !process.env.HEADED, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    const context = await browser.newContext({ viewport: { width: 900, height: 600 } }), errors = [];
    await context.addInitScript({ path: path.join(__dirname, 'browser-fake-peer.js') });
    const open = async (name, url) => {
        const page = await context.newPage();
        page.on('pageerror', e => errors.push(name + ': ' + e.message.slice(0, 300)));
        page.on('dialog', d => d.dismiss().catch(() => { }));
        await page.goto(url);
        await page.waitForFunction(() => typeof _menu !== 'undefined' && _menu.ready && typeof startHostedGame === 'function', {}, { timeout: 60000 });
        if (process.env.SKIP_PREWARM) await page.evaluate(() => { _maybeViewSweep = () => { }; viewSweepBusy = () => false; _maybePrewarmSelection = () => { }; selectionPrewarmBusy = () => false; _maybePrewarm3DView = () => { }; prepareRendererLodAssets = () => undefined; });
        return page;
    };
    const set = (page, o) => page.evaluate(o => { for (const id in o) { const e = document.getElementById(id); if (e.type === 'checkbox') e.checked = o[id]; else e.value = o[id]; e.dispatchEvent(new Event('change', { bubbles: true })); } }, o);
    const rules = page => page.evaluate(() => ({ size: GRID_W, map: MAP_TYPE, mode: gameMode, pop: CONFIG_MAX_POP, ais: AI_TEAMS, setup: AI_SETUP, teams: activeTeamIds }));
    const runs = (page, more = 'true') => page.waitForFunction(more => gameStarted && !gameOver && currentTick > 20 && !matchInitializationBlocksInput() && eval(more), more, { timeout: 240000 });
    const host = await open('host', base + '/index.html');
    await set(host, { 'cfg-experimental': true, 'cfg-mapsize': '64', 'cfg-map-type': 'islands', 'cfg-gamemode': ARENA ? 'arena' : 'killking', 'cfg-max-pop': '1024' });
    if (ARENA) await host.evaluate(() => { menuRulesRead(); MODE_SETUP = { ...MODE_SETUP, size: 60, wins: 2 }; menuRulesShown(); });
    await host.evaluate(() => { loadOrCreateLocalIdentity(); hostOnlineGame(); });
    await host.waitForFunction(() => !!myPeerId, {}, { timeout: 30000 });
    const id = await host.evaluate(() => myPeerId), guests = [];
    for (let i = 1; i < 3; i++) {
        const g = await open('guest' + i, `${base}/index.html?game=${id}&room=${id}`);
        await set(g, { 'cfg-mapsize': '32', 'cfg-map-type': 'arena', 'cfg-gamemode': 'destroy', 'cfg-max-pop': '2048' });
        await g.evaluate(id => { loadOrCreateLocalIdentity(); if (!connections.length) joinGame(id); }, id);
        guests.push(g);
    }
    await host.waitForFunction(() => lobbyPlayers.length >= 3 && connections.length >= 2, {}, { timeout: 60000 });
    for (let i = 0; i < 3; i++) await [host, ...guests][i].evaluate(i => { const me = lobbyPlayers.find(p => p.peerId === myPeerId); me.color = TEAM_PRESET_COLORS[i]; if (isHost) broadcastLobbyState(true); else connections[0].send({ type: 'LOBBY_UPDATE_SELF', name: me.name, color: me.color }); }, i);
    await host.waitForTimeout(1500);
    await host.evaluate(() => { lobbyAiSetup[4] = aiSetupOne({ level: 'hard', style: 'rush' }); lobbyAiSet([4]); startHostedGame(); });
    for (const p of [host, ...guests]) await runs(p);
    const first = await rules(host);
    say('the match: ' + JSON.stringify(first));
    if (ARENA) assert.equal(first.mode, 'arena'); else assert.deepEqual([first.size, first.map, first.mode, first.ais], [64, 'islands', 'killking', [4]]);
    await host.close();
    await Promise.any(guests.map(g => g.waitForFunction(() => isHost && connections.length > 0, {}, { timeout: 120000 })));
    const next = (await guests[0].evaluate(() => isHost)) ? guests[0] : guests[1], other = guests.find(g => g !== next);
    say('another host');
    await next.evaluate(() => { for (const id of Object.keys(matchRoleByPeerId)) if (id !== myPeerId && !connections.some(c => c.peer === id)) hostRemovePlayerFromMatch(id); });
    for (const g of guests) await g.evaluate(() => resignLocalPlayer());
    for (const g of guests) await g.waitForFunction(() => gameOver, {}, { timeout: 60000 });
    const old = await next.evaluate(() => matchStartSessionId);
    if (ARENA) {
        // (Nobody buys: the shop's time runs out, everyone gets an army all the same.)
        for (const g of guests) await g.waitForFunction(old => _draftView.D && _draftView.D.phase === 'shop' && matchStartSessionId !== old, old, { timeout: 60000 });
        say('the shop');
        for (const g of guests) await runs(g, 'MODE && MODE.round === 2');
        const M = await Promise.all(guests.map(g => g.evaluate(() => JSON.stringify([MODE.round, MODE.wins, MODE.armies, AI_TEAMS]))));
        say(M[0]); assert.equal(M[0], M[1]); assert.deepEqual(JSON.parse(M[0])[3], [4]); assert.deepEqual(errors, []);
        console.log('PASS browser-mp-rematch-menu --arena');
        await browser.close(); server.close(); process.exit(0);
    }
    await next.evaluate(() => hostRematch());
    for (const g of guests) await runs(g, `matchStartSessionId !== ${JSON.stringify(old)}`);
    for (const g of [next, other]) { const now = await rules(g); say('again: ' + JSON.stringify(now)); assert.deepEqual({ ...now, teams: 0 }, { ...first, teams: 0 }, 'the same match again'); assert.equal(now.teams.length, 3); }
    // Back at its main menu: its own settings.
    await next.evaluate(() => leaveMultiplayerToMainMenu(''));
    await next.waitForFunction(() => !isHost && lobbyUiMode === 'main', {}, { timeout: 30000 });
    const own = await next.evaluate(() => ['cfg-mapsize', 'cfg-map-type', 'cfg-gamemode', 'cfg-max-pop'].map(id => document.getElementById(id).value));
    assert.deepEqual(own, ['32', 'arena', 'destroy', '2048'], 'its own menu again');
    assert.deepEqual(errors, []);
    console.log('PASS browser-mp-rematch-menu');
    await browser.close(); server.close(); process.exit(0);
})().catch(err => { console.error('FAIL', err && err.stack || err); process.exit(1); });
