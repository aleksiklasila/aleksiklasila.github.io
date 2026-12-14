const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const unitSource = read('src/things/unit.js');
const renderer = read('src/audio_visual/renderer.js');
const renderer3d = read('src/audio_visual/renderer3d.js');

// Snakes are drawn as their head only: no tail history, strokes or segments.
const context = vm.createContext({ camera:{zoom:1}, document:{createElement(){throw Error('immediate draw');}} });
vm.runInContext(unitSource.slice(unitSource.indexOf('function drawUnitBodyGeometry(')),context);
let strokes=0,fills=0;
const g={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){strokes++;},fill(){fills++;}};
const snake={isSnake:true,x:100,y:100,r:7,color:'#0f0'};
const before=JSON.stringify(snake);
context.drawUnitBodyGeometry(g,snake,'#f00',1);
assert.equal(strokes,0,'no tail strokes');
assert.equal(fills,4,'head outline, head and two eyes');
assert.equal(JSON.stringify(snake),before,'rendering does not mutate unit state');
for (const source of [unitSource, renderer, renderer3d, read('src/utils/utils_networking.js'), read('src/audio_visual/visibility_history.js')]) {
    assert.doesNotMatch(source,/snakeHistory|snakeRecordTimer|snake_segment|__snakeHeadOnly/);
}

// The hood panel rotates with the chassis. The cockpit can rise behind
// it, but no triangle above the hood may extend over its square footprint.
const headStart = renderer.indexOf('let pushSnakeRenderObjects');
const head = renderer.slice(headStart, renderer.indexOf('for (let u of units)', headStart));
assert.match(head,/scaleX: footprint,[\s\S]*scaleZ: footprint,/);
const game = {window:{}};
vm.runInNewContext(renderer3d.replace('function createFigureData(', 'window.figure = createFigureData; function createFigureData('), game);
for (let lod = 0; lod < 3; lod++) {
    const mesh = game.window.figure('serpent:engine', lod);
    const panel = [];
    for (let i=0; i<mesh.positions.length; i+=3) {
        const d = i/3*4;
        if (mesh.details[d] !== 4) continue;
        assert.equal(mesh.details[d+3],0,'panel rotates with chassis');
        panel.push(mesh.positions.slice(i,i+3));
    }
    assert.equal(panel.length,4);
    const [x,y,z] = panel[0];
    assert.ok(Math.abs((panel[1][0]-x)-(z-panel[2][2])) < 1e-6,'square panel');
    for (let time of [0,Math.PI/6,Math.PI/2]) {
        const p = game.window.Defence3Renderer3D.columnPose({modelKey:'unit_snake'},mesh,0,0,0,time);
        let pilot = false;
        for (let i=0; i<mesh.indices.length; i+=3) {
            const tri = Array.from(mesh.indices.slice(i,i+3),v=>3*v);
            if (tri.every(j=>p[j+1] <= y+1e-5)) continue;
            pilot ||= tri.some(j=>p[j+1] > 1.3);
            assert.ok(tri.every(j=>p[j+2] < panel[2][2]) || tri.every(j=>p[j] < x) ||
                tri.every(j=>p[j] > panel[1][0]), 'raised parts clear the hood');
        }
        assert.ok(pilot,'driver silhouette survives simplification');
    }
}
console.log('PASS: head-only snake with a clear square hood panel and raised driver at every mesh level.');
