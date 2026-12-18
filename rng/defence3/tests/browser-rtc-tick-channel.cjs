'use strict';
// The worker's own tick channel (sim_client.js simClientNetAttach) over real WebRTC, in a match, its rematch and one
// after the lobby: each match's new worker gets a channel of its own on the same peer connection, and the host's
// bundles come over it. (The lobby's messages go over tests/browser-fake-peer.js; the peer connection is a real one
// between the two tabs.)
//   node tests/browser-rtc-tick-channel.cjs [--headed]
const assert = require('node:assert/strict'), path = require('node:path');
const { loadPlaywright, startServer } = require('./perf-fuzz/env.cjs');
(async () => {
    const { server, base } = await startServer();
    const browser = await loadPlaywright().chromium.launch({ channel: 'msedge', headless: !process.argv.includes('--headed'), args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
    const errors = [], rows = [];
    try {
        const context = await browser.newContext({ viewport: { width: 1200, height: 760 } });
        await context.addInitScript({ path: path.join(__dirname, 'browser-fake-peer.js') });
        const open = async (name, url) => { const p = await context.newPage(); p.on('pageerror', e => errors.push(name + ': ' + e.message.slice(0, 300))); p.on('dialog', d => d.accept().catch(() => { })); await p.goto(url); return p; };
        const host = await open('host', base + '/index.html');
        await host.evaluate(() => { loadOrCreateLocalIdentity(); hostOnlineGame(); });
        await host.waitForFunction(() => !!myPeerId, null, { timeout: 20000 });
        const id = await host.evaluate(() => myPeerId);
        const guest = await open('guest', `${base}/index.html?game=${id}&room=${id}`);
        await guest.evaluate(h => { loadOrCreateLocalIdentity(); joinGame(h); }, id);
        await host.waitForFunction(() => lobbyPlayers.length >= 2 && connections.length >= 1, null, { timeout: 30000 });
        await guest.waitForFunction(() => connections.length >= 1 && connections[0].open, null, { timeout: 30000 });
        // A real peer connection between the tabs, as PeerJS's connection has (each end's candidates in its description).
        const make = () => { const pc = window.__pc = new RTCPeerConnection(); pc.createDataChannel('page', { negotiated: true, id: 1 }); connections[0].peerConnection = pc;
            window.__gathered = () => new Promise(r => { const ok = () => pc.iceGatheringState === 'complete' && r(JSON.parse(JSON.stringify(pc.localDescription))); pc.addEventListener('icegatheringstatechange', ok); ok(); }); };
        await host.evaluate(make); await guest.evaluate(make);
        const offer = await host.evaluate(async () => { await __pc.setLocalDescription(await __pc.createOffer()); return __gathered(); });
        const answer = await guest.evaluate(async o => { await __pc.setRemoteDescription(o); await __pc.setLocalDescription(await __pc.createAnswer()); return __gathered(); }, offer);
        await host.evaluate(a => __pc.setRemoteDescription(a), answer);
        for (const p of [host, guest]) await p.waitForFunction(() => __pc.connectionState === 'connected', null, { timeout: 20000 });
        const stats = p => p.evaluate(async () => [...(await __pc.getStats()).values()].filter(s => s.type === 'data-channel' && s.label === 'defence3-ticks').map(s => ({ id: s.dataChannelIdentifier, state: s.state, sent: s.messagesSent, got: s.messagesReceived })));
        const match = async name => {
            for (const p of [host, guest]) await p.waitForFunction(() => gameStarted && !matchStartWaitingForReady && currentTick > 20, null, { timeout: 180000 });
            const before = await stats(guest), t = await guest.evaluate(() => currentTick);
            await guest.waitForFunction(t => currentTick > t + 60, t, { timeout: 60000 });
            const after = await stats(guest), openOnes = after.filter(s => s.state === 'open'), gained = openOnes.map(s => s.got - ((before.find(b => b.id === s.id) || { got: 0 }).got));
            const row = { name, channels: after, gained, connected: await host.evaluate(() => [connections.length, connections[0].open, connections[0].peerConnection === __pc, __pc.connectionState]), tick: await guest.evaluate(() => currentTick) };
            rows.push(row); console.log(JSON.stringify(row));
        };
        await host.evaluate(() => startHostedGame());
        await match('first match');
        await host.evaluate(() => hostRematch());
        await host.waitForFunction(() => !gameStarted || currentTick < 20, null, { timeout: 60000 });
        await match('rematch');
    } finally { await browser.close(); server.close(); }
    assert.deepEqual(errors, []);
    for (const r of rows) {
        assert.equal(r.gained.length, 1, r.name + ': one open tick channel');
        assert.ok(r.gained[0] >= 50, r.name + ': bundles over it: ' + r.gained[0]);
        assert.deepEqual(r.connected, [1, true, true, 'connected'], r.name + ': the same connection');
    }
    assert.notEqual(rows[0].channels.find(c => c.state === 'open').id, rows[1].channels.find(c => c.state === 'open').id, 'a channel of its own a match');
    console.log('PASS browser-rtc-tick-channel');
})().catch(e => { console.error('FAIL', e.message); process.exitCode = 1; });
