// Plane geometry for the camera, shared by the page and the vision worker.
// A map is a 3x3 matrix, row by row, taking points of one plane to another.
const BoardMath = (() => {
    // Millimetres from the bull, y down: the wires 5|20, 13|6, 17|3 and 8|11 on the double's outer edge.
    const CAL = [-9, 81, 171, 261].map(a => a * Math.PI / 180).map(a => [Math.sin(a) * 172, -Math.cos(a) * 172]);

    // The heat map of dart tips is kept on the board itself, so pictures from any angle add up.
    const CELL = 2.25, GRID = 180, HALF = CELL * (GRID - 1) / 2;

    // The map taking four points to four others, or null if they do not make a square's picture.
    function fit(from, to) {
        const A = [];
        from.forEach(([x, y], i) => {
            const [u, v] = to[i];
            A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
        });
        for(let c = 0; c < 8; c++) {
            let p = c;
            for(let r = c + 1; r < 8; r++) if(Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
            if(!(Math.abs(A[p][c]) > 1e-9)) return null;
            [A[c], A[p]] = [A[p], A[c]];
            for(let r = 0; r < 8; r++) if(r !== c) {
                const f = A[r][c] / A[c][c];
                for(let k = c; k < 9; k++) A[r][k] -= f * A[c][k];
            }
        }
        return [...A.map((row, i) => row[8] / row[i]), 1];
    }

    // First b, then a.
    const mul = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]));

    function inv([a, b, c, d, e, f, g, h, i]) {
        const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
        return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det);
    }

    const at = (m, [x, y]) => {
        const w = m[6] * x + m[7] * y + m[8];
        return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
    };

    return { CAL, CELL, GRID, HALF, fit, mul, inv, at };
})();
