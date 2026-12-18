// Run with node tests/terrain-mesh.test.cjs
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '../src/audio_visual', file), 'utf8');
const c = vm.createContext({ perMatch: f => f(),window: {}, console, areas: [], renderCellValue: id => id, TYPE_VOID: 2});
const source = read('renderer.js');
vm.runInContext(source.slice(source.indexOf('const AREA_OUTLINES_ON_GPU'), source.indexOf('function getGroundTilesForGpu')), c);
vm.runInContext(read('renderer3d.js'), c);
const renderer = Object.create(c.window.Defence3Renderer3D.prototype);
let runs;
renderer.chasmVao = {};
renderer.gl = {bindBuffer() {}, bufferData(_, data) { runs = data; }};
let seed = 127;
function check(w, h, tile) {
    c.GRID_W = w; c.GRID_H = h;
    c.grid = Array.from({length: h}, (_, z) => Array.from({length: w}, (_, x) => tile(x, z)));
    c.mapVoidVersion = seed++;
    c.cellType = Uint8Array.from(c.grid.flat(), id => id < 0 ? 2 : 0);
    const {tiles} = c.getAreaGridForGpu();
    const seen = new Uint8Array(w*h), sides = new Uint8Array(w*h);
    renderer.uploadChasm(c.getVoidTilesForGpu());
    for (let i = 0; i < runs.length; i += 4) {
        const [x,z,width,depth] = runs.subarray(i,i+4);
        assert.ok(x+width <= w && z+depth <= h && width+depth > 0);
        if (!width || !depth) {
            for (let j = 0; j < width+depth; j++) {
                const b = (z + (width ? 0 : j))*w + x + (width ? j : 0);
                const a = b - (width ? w : 1);
                if (c.cellType[b]) sides[b] |= width ? 1 : 8;
                else sides[a] |= width ? 4 : 2;
            }
        } else {
            for (let y = z; y < z+depth; y++) for (let u = x; u < x+width; u++) seen[y*w+u]++;
        }
    }
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
        const i = z*w+x, id = c.grid[z][x];
        assert.equal(seen[i], +(id < 0), 'exactly one lava surface per void tile');
        assert.equal(tiles[i*4] + 256*tiles[i*4+1] + 65536*tiles[i*4+2], id+1);
        let edge = 0, wall = 0;
        for (const [other, e, side] of [[c.grid[z][x-1],1,8],[c.grid[z][x+1],2,2],[c.grid[z-1]?.[x],4,1],[c.grid[z+1]?.[x],8,4]]) {
            if (id >= 0 && other !== id) edge |= e;
            if (id < 0 && other >= 0) wall |= side;
        }
        assert.equal(tiles[i*4+3], edge, 'cached outline agrees with neighbouring area IDs');
        assert.equal(sides[i], wall, 'only internal void boundaries generate side walls');
    }
}
check(10,6, () => -1);
assert.deepEqual(Array.from(runs), [0,0,10,6]);
check(8,7,(x,z) => (x === 3 || z === 3 ? 0 : -1));
check(91,59, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return [-1,-1,0,256,65536][seed % 5];
});
console.log('PASS merged lava quads, exposed walls and cached area edges.');
