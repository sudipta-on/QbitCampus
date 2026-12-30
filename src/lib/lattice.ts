/** Heron's 156-qubit heavy-hex map: 8 rows of 16, with 4 linking qubits between rows. */
export interface Lattice {
    qubits: { col: number; row: number }[];
    links: [number, number][];
}

export const heavyHex: Lattice = (() => {
    const qubits: Lattice["qubits"] = [];
    const links: Lattice["links"] = [];
    const index = new Map<string, number>();
    const add = (col: number, row: number) => {
        index.set(`${col},${row}`, qubits.length);
        qubits.push({ col, row });
    };
    for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 16; col++) add(col, r * 2);
        if (r < 7) for (let col = r % 2 ? 1 : 3; col < 16; col += 4) add(col, r * 2 + 1);
    }
    qubits.forEach(({ col, row }, i) => {
        const right = row % 2 === 0 ? index.get(`${col + 1},${row}`) : undefined;
        const below = index.get(`${col},${row + 1}`);
        if (right !== undefined) links.push([i, right]);
        if (below !== undefined) links.push([i, below]);
    });
    return { qubits, links };
})();

/** Nighthawk's 120-qubit square grid, 10 across and 12 down, numbered as IBM does. */
export const square: Lattice = (() => {
    const [cols, rows] = [10, 12];
    const qubits = Array.from({ length: cols * rows }, (_, i) => ({ col: i % cols, row: Math.floor(i / cols) }));
    const links = qubits.flatMap(({ col, row }, i): [number, number][] => [...(col < cols - 1 ? [[i, i + 1] as [number, number]] : []), ...(row < rows - 1 ? [[i, i + cols] as [number, number]] : [])]);
    return { qubits, links };
})();

/**
 * The heavy-hex pattern IBM used from Hummingbird to Condor: long rows joined by single
 * qubits every fourth column, shifted by two from one gap to the next. The first and last
 * rows are one qubit short. This gives 65, 127, 433 and 1121 qubits, as published.
 */
function heavyHexOf(cols: number, rows: number): Lattice {
    const cells: Lattice["qubits"] = [];
    for (let r = 0; r < rows; r++) {
        for (let col = r === rows - 1 ? 1 : 0; col < (r === 0 ? cols - 1 : cols); col++) cells.push({ col, row: r * 2 });
        if (r < rows - 1) for (let col = r % 2 ? 2 : 0; col < cols; col += 4) cells.push({ col, row: r * 2 + 1 });
    }
    const index = new Map(cells.map((q, i) => [`${q.col},${q.row}`, i]));
    const links = cells.flatMap(({ col, row }, i): [number, number][] =>
        [row % 2 ? undefined : index.get(`${col + 1},${row}`), index.get(`${col},${row + 1}`)].flatMap((j) => (j === undefined ? [] : [[i, j]])));
    return { qubits: cells, links };
}
export const hummingbird = heavyHexOf(11, 5);
export const eagle = heavyHexOf(15, 7);
export const osprey = heavyHexOf(27, 13);
export const condor = heavyHexOf(43, 21);

/** Falcon, the first heavy-hex chip, with IBM's own numbering */
export const falcon: Lattice = {
    qubits: [[1, 0], [1, 1], [1, 2], [1, 3], [2, 1], [2, 3], [3, 0], [3, 1], [3, 3], [3, 4], [4, 1], [4, 3], [5, 1], [5, 2], [5, 3], [6, 1], [6, 3], [7, 0], [7, 1], [7, 3], [7, 4], [8, 1], [8, 3], [9, 1], [9, 2], [9, 3], [9, 4]].map(([col, row]) => ({ col: col - 1, row })),
    links: [[0, 1], [1, 2], [1, 4], [2, 3], [3, 5], [4, 7], [5, 8], [6, 7], [7, 10], [8, 9], [8, 11], [10, 12], [11, 14], [12, 13], [12, 15], [13, 14], [14, 16], [15, 18], [16, 19], [17, 18], [18, 21], [19, 20], [19, 22], [21, 23], [22, 25], [23, 24], [24, 25], [25, 26]],
};

export const neighboursOf = ({ qubits, links }: Lattice): number[][] => {
    const all: number[][] = qubits.map(() => []);
    links.forEach(([a, b]) => { all[a].push(b); all[b].push(a); });
    return all;
};
/** Steps from one qubit to every other, and where each was reached from */
export function reach(near: number[][], from: number): { steps: number[]; via: number[] } {
    const steps = near.map(() => -1);
    const via = near.map(() => -1);
    steps[from] = 0;
    for (const queue = [from]; queue.length;) {
        const q = queue.shift()!;
        for (const next of near[q]) if (steps[next] < 0) { steps[next] = steps[q] + 1; via[next] = q; queue.push(next); }
    }
    return { steps, via };
}
