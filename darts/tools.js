// The switches of the camera view: everything on with one tap, fast or sparing, and the app filling the screen.
// The camera and the microphone go on in the other views too; the button at the top is green then.
const Tools = (() => {
    const FULL = 'darts_pro_fullscreen', ECO = 'darts_pro_eco', LAST = 'darts_pro_eyes_ears';
    const root = document.documentElement, enter = root.requestFullscreen || root.webkitRequestFullscreen, leave = document.exitFullscreen || document.webkitExitFullscreen;
    const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const get = (key) => { try { return localStorage.getItem(key); } catch(e) { return null; } };
    let eco = get(ECO) === '1', changed = false;

    // Opens the view, with what was on the last time.
    function show(behavior) {
        switchMainView(3, behavior);
        const was = get(LAST) || '';
        if(was.includes('cam') && !Stand.state.on) Camera.open();
        if(was.includes('mic') && !Voice.on && Voice.canHear() && canThrow()) Voice.toggle();
    }

    function start() {
        if(!Voice.on) { if(Voice.canHear()) Voice.toggle(); else Voice.download(); }
        if(!Stand.state.on) Camera.open();
    }

    // Sparing: the camera is looked at less often and in a smaller picture, and words are weighed only when somebody stops talking.
    function toggleEco() {
        eco = !eco;
        store(ECO, eco ? '1' : '0');
        render();
        if(Stand.state.on) Camera.open();
    }

    // What is on is seen on the button of the view too.
    function render() {
        const mic = byId('btn-mic').matches('.live, .ear'), cam = byId('btn-cam').matches('.live');
        byId('vt-camera').classList.toggle('on', mic || cam);
        byId('btn-speed').classList.toggle('eco', eco);
        byId('btn-speed').querySelector('span').textContent = eco ? 'Battery saver' : 'Fast';
        if(changed) store(LAST, `${cam ? 'cam ' : ''}${Voice.on ? 'mic' : ''}`);
    }

    // --- FULL SCREEN ---
    // Browsers allow it only at a tap. Phones and tablets go there by themselves, unless it has been turned off.
    function fill() {
        if(!enter || isFull()) return;
        try { Promise.resolve(enter.call(root, { navigationUI: 'hide' })).catch(() => {}); } catch(e) {}
    }
    function auto() {
        if(get(FULL) !== '0' && matchMedia('(pointer: coarse)').matches) fill();
    }
    function toggleFull() {
        store(FULL, isFull() ? '0' : '1');
        if(isFull()) leave.call(document); else fill();
    }

    window.addEventListener('load', () => {
        const watcher = new MutationObserver(render);
        ['btn-mic', 'btn-cam'].forEach(id => watcher.observe(byId(id), { attributes: true, attributeFilter: ['class'] }));
        // Only what the player turns on or off is remembered, not what a closing page does.
        ['btn-mic', 'btn-cam', 'camera-start'].forEach(id => byId(id).addEventListener('click', () => { changed = true; setTimeout(render, 0); }));
        Caller.render();
        render();
        if(!enter) byId('btn-full').style.display = 'none'; // iPhones: only from the home screen
        const full = () => byId('btn-full').classList.toggle('live', isFull());
        ['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, full));
        window.addEventListener('click', auto, { once: true });
        byId('btn-start-game').addEventListener('click', auto);
    });

    return { show, start, toggleEco, toggleFull, get eco() { return eco; } };
})();
