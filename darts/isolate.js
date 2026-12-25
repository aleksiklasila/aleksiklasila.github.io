// Lets the speech network use several processor cores: browsers allow that only on pages sent with these two headers, which GitHub Pages cannot send.
// The same idea as coi-serviceworker, but voice.js reloads the page only when it has just been opened, so no game is interrupted. Set up on devices whose graphics chip cannot run the network. Everything but the page itself and its workers goes past it.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', (e) => {
    if(e.request.mode !== 'navigate' && e.request.destination !== 'worker') return;
    e.respondWith(fetch(e.request).then(r => {
        if(!r.status || r.redirected) return r;
        const headers = new Headers(r.headers);
        headers.set('Cross-Origin-Opener-Policy', 'same-origin');
        headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
        return new Response(r.status === 204 || r.status === 304 ? null : r.body, { status: r.status, statusText: r.statusText, headers });
    }));
});
