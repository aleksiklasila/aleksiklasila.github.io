// The tile beside Undo: the microphone, the camera with its picture and the caller in one. A tap opens their buttons
// and a large picture over the board, another tap closes them. The app filling the screen is here as well.
const Tools = (() => {
    const FULL = 'darts_pro_fullscreen';
    const root = document.documentElement, enter = root.requestFullscreen || root.webkitRequestFullscreen, leave = document.exitFullscreen || document.webkitExitFullscreen;
    const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    let open = false;

    function toggle(yes = !open) {
        open = yes;
        byId('tools-panel').style.display = open ? 'flex' : 'none';
        byId('tools').setAttribute('aria-expanded', open);
        place();
    }

    // Over the board only: the scores, the round and the buttons below stay in use.
    function place() {
        if(!open) return;
        const r = byId('view-slider').getBoundingClientRect(), s = byId('tools-panel').style;
        s.left = `${r.left}px`; s.top = `${r.top}px`; s.width = `${r.width}px`; s.height = `${r.height}px`;
    }

    // What is on is seen on the tile too.
    function show() {
        const mic = byId('btn-mic'), icons = byId('tools').querySelectorAll('svg');
        [mic.matches('.live, .ear'), byId('btn-cam').matches('.live'), !byId('btn-sound').matches('.off')].forEach((on, i) => icons[i].classList.toggle('on', on));
        icons[0].style.display = mic.style.display;
        icons[0].style.setProperty('--level', mic.style.getPropertyValue('--level') || 0);
    }

    // --- FULL SCREEN ---
    // Browsers allow it only at a tap. Phones and tablets go there by themselves, unless it has been turned off.
    function fill() {
        if(!enter || isFull()) return;
        try { Promise.resolve(enter.call(root, { navigationUI: 'hide' })).catch(() => {}); } catch(e) {}
    }
    function auto() {
        let off = false;
        try { off = localStorage.getItem(FULL) === '0'; } catch(e) {}
        if(!off && matchMedia('(pointer: coarse)').matches) fill();
    }
    function toggleFull() {
        store(FULL, isFull() ? '0' : '1');
        if(isFull()) leave.call(document); else fill();
    }

    window.addEventListener('load', () => {
        const watcher = new MutationObserver(show);
        ['btn-mic', 'btn-cam', 'btn-sound'].forEach(id => watcher.observe(byId(id), { attributes: true, attributeFilter: ['class', 'style'] }));
        Caller.render();
        show();
        new ResizeObserver(place).observe(byId('view-slider'));
        window.addEventListener('resize', place);
        if(!enter) byId('btn-full').style.display = 'none'; // iPhones: only from the home screen
        const full = () => byId('btn-full').classList.toggle('live', isFull());
        ['fullscreenchange', 'webkitfullscreenchange'].forEach(e => document.addEventListener(e, full));
        window.addEventListener('click', auto, { once: true });
        byId('btn-start-game').addEventListener('click', auto);
    });
    window.addEventListener('keydown', (e) => { if(e.key === 'Escape' && open) toggle(false); });

    return { toggle, toggleFull, get open() { return open; } };
})();
