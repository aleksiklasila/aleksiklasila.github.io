// INITJS for .claude/scene_tps_probe.cjs runs with tests/perf-research/research-burst.cjs: the page's long tasks
// (window.__lt, ms each) and its longest gap between animation frames (window.__gapMax), reset by the driver per burst.
(() => {
    window.__lt = []; window.__gapMax = 0;
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask', buffered: false }); } catch (e) { }
    let last = 0;
    const frame = t => { if (last) window.__gapMax = Math.max(window.__gapMax, t - last); last = t; requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
})();
