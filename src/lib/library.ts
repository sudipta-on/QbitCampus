import { GATES, MAX_OPS, parseAngle, type GateId, type Op } from "./composer";

/** Ready-made circuits, built the way Qiskit's circuit library builds them. Angles are multiples of π. */
export type Pattern = "linear" | "reverse" | "circular" | "pairwise" | "full";
export const PATTERNS: Record<Pattern, { name: string; does: string }> = {
    linear: { name: "Linear", does: "Each qubit with the next." },
    reverse: { name: "Reverse linear", does: "Each qubit with the next, from the bottom up." },
    circular: { name: "Circular", does: "Linear, with the last qubit joined to the first." },
    pairwise: { name: "Pairwise", does: "Every other pair at once, then the pairs between them." },
    full: { name: "Full", does: "Every qubit with every other." },
};
/** Pairs in the order Qiskit takes them */
export function pairs(n: number, pattern: Pattern): [number, number][] {
    const line = Array.from({ length: n - 1 }, (_, i): [number, number] => [i, i + 1]);
    if (pattern === "reverse") return line.reverse();
    if (pattern === "circular") return n > 2 ? [[n - 1, 0], ...line] : line;
    if (pattern === "pairwise") return [...line.filter(([i]) => i % 2 === 0), ...line.filter(([i]) => i % 2)];
    if (pattern === "full") return Array.from({ length: n }, (_, a) => Array.from({ length: n - a - 1 }, (_, k): [number, number] => [a, a + k + 1])).flat();
    return line;
}

export const TURNS = ["RX", "RY", "RZ", "H"] as const;
export type Turn = (typeof TURNS)[number];
export const JOINS = ["CX", "CZ", "CRX", "CRZ", "RZZ"] as const;
export type Join = (typeof JOINS)[number];

export interface Options {
    qubits: number;
    reps: number;
    pattern: Pattern;
    turns: Turn[];
    join: Join;
    /** One more layer of rotations at the end */
    last: boolean;
    angles: "random" | "zero" | "own";
    /** Angles or data typed in, used in order and then again from the start */
    own: string;
    seed: number;
}
type Knob = "reps" | "pattern" | "turns" | "join" | "last" | "angles" | "shuffle";
export interface Recipe {
    id: string;
    name: string;
    group: "Trial circuits" | "Loading data" | "Known states" | "Building blocks";
    about: string;
    knobs: Knob[];
    usual?: Partial<Options>;
    build: (o: Options, next: () => number) => Step[];
}
type Step = Pick<Op, "gate" | "wires" | "params" | "controls">;

const s = (gate: GateId, wires: number[], ...params: number[]): Step => ({ gate, wires, ...(params.length && { params }) });
const c = (gate: GateId, wires: number[], ...params: number[]): Step => ({ ...s(gate, wires, ...params), controls: 1 });
const each = (n: number, make: (q: number) => Step) => Array.from({ length: n }, (_, q) => make(q));
const times = (n: number, make: (k: number) => Step[]) => Array.from({ length: n }, (_, k) => make(k)).flat();
const join = (kind: Join, a: number, b: number, next: () => number) => (kind === "CX" ? c("X", [a, b]) : kind === "CZ" ? c("Z", [a, b]) : kind === "RZZ" ? s("RZZ", [a, b], next()) : c(kind === "CRX" ? "RX" : "RZ", [a, b], next()));

/** Layers of rotations with entangling layers between them */
function layered({ qubits: n, reps, turns, join: kind, pattern, last }: Options, next: () => number): Step[] {
    const spin = () => turns.flatMap((t) => each(n, (q) => (t === "H" ? s("H", [q]) : s(t, [q], next()))));
    return [...times(reps, () => [...spin(), ...pairs(n, pattern).map(([a, b]) => join(kind, a, b, next))]), ...(last ? spin() : [])];
}
const transform = (n: number): Step[] => [
    ...Array.from({ length: n }, (_, k) => n - 1 - k).flatMap((j) => [s("H", [j]), ...Array.from({ length: j }, (_, k) => j - 1 - k).map((k) => c("P", [k, j], 1 / 2 ** (j - k)))]),
    ...Array.from({ length: n >> 1 }, (_, i) => s("SWAP", [i, n - 1 - i])),
];
const wrap = (x: number) => { const y = x % 2; return y > 1 ? y - 2 : y <= -1 ? y + 2 : y; }; // a phase repeats every 2π

export const RECIPES: Recipe[] = [
    { id: "two-local", name: "TwoLocal", group: "Trial circuits", about: "Layers of rotations with entangling gates between them. You choose both, so most trial circuits for VQE are one of these.", knobs: ["turns", "join", "pattern", "reps", "last", "angles"], usual: { turns: ["RY", "RZ"], join: "CX", pattern: "linear", reps: 2 }, build: layered },
    { id: "real-amplitudes", name: "RealAmplitudes", group: "Trial circuits", about: "Only RY and CX, so every amplitude stays a real number. A common start for chemistry and classifiers.", knobs: ["pattern", "reps", "last", "angles"], usual: { pattern: "reverse", reps: 3 }, build: (o, next) => layered({ ...o, turns: ["RY"], join: "CX" }, next) },
    { id: "efficient-su2", name: "EfficientSU2", group: "Trial circuits", about: "RY and RZ on each qubit, then CX. It can reach more states than RealAmplitudes with the same depth of CX gates.", knobs: ["pattern", "reps", "last", "angles"], usual: { pattern: "reverse", reps: 3 }, build: (o, next) => layered({ ...o, turns: ["RY", "RZ"], join: "CX" }, next) },
    {
        id: "qaoa", name: "QAOA", group: "Trial circuits", about: "Looks for the best way to split a network in two. Each link of the network is an RZZ, and an RX on every qubit mixes the answers.", knobs: ["pattern", "reps", "angles"], usual: { pattern: "circular", reps: 1 },
        build: ({ qubits: n, reps, pattern }, next) => [...each(n, (q) => s("H", [q])), ...times(reps, () => { const [cost, mix] = [next(), next()]; return [...pairs(n, pattern).map((p) => s("RZZ", p, cost)), ...each(n, (q) => s("RX", [q], mix))]; })],
    },
    {
        id: "z-map", name: "ZFeatureMap", group: "Loading data", about: "Writes one number into the phase of each qubit, with no entanglement.", knobs: ["reps", "angles"], usual: { reps: 2 },
        build: ({ qubits: n, reps }, next) => { const x = each(n, () => s("P", [0], next())).map((o) => o.params![0]); return times(reps, () => [...each(n, (q) => s("H", [q])), ...each(n, (q) => s("P", [q], wrap(2 * x[q])))]); },
    },
    {
        id: "zz-map", name: "ZZFeatureMap", group: "Loading data", about: "Writes one number into each qubit, then links them in pairs. It is used to compare data in quantum machine learning.", knobs: ["pattern", "reps", "angles"], usual: { pattern: "full", reps: 2 },
        build: ({ qubits: n, reps, pattern }, next) => {
            const x = each(n, () => s("P", [0], next())).map((o) => o.params![0]);
            return times(reps, () => [
                ...each(n, (q) => s("H", [q])), ...each(n, (q) => s("P", [q], wrap(2 * x[q]))),
                ...pairs(n, pattern).flatMap(([a, b]) => [c("X", [a, b]), s("P", [b], wrap(2 * Math.PI * (1 - x[a]) * (1 - x[b]))), c("X", [a, b])]),
            ]);
        },
    },
    { id: "ghz", name: "GHZ state", group: "Known states", about: "All zeros and all ones at once. Measure one qubit and you know the rest.", knobs: [], build: ({ qubits: n }) => [s("H", [0]), ...pairs(n, "linear").map((p) => c("X", p))] },
    {
        id: "w", name: "W state", group: "Known states", about: "Exactly one qubit is 1, and it is equally likely to be any of them. Losing a qubit leaves the others entangled.", knobs: [],
        build: ({ qubits: n }) => [s("X", [0]), ...pairs(n, "linear").flatMap(([a, b]) => [c("RY", [a, b], (2 * Math.acos(Math.sqrt(1 / (n - a)))) / Math.PI), c("X", [b, a])])],
    },
    { id: "graph", name: "Graph state", group: "Known states", about: "Qubits as points and CZ gates as the lines between them. One-way quantum computers start from states like this.", knobs: ["pattern"], usual: { pattern: "circular" }, build: ({ qubits: n, pattern }) => [...each(n, (q) => s("H", [q])), ...pairs(n, pattern).map((p) => c("Z", p))] },
    { id: "qft", name: "Fourier transform", group: "Building blocks", about: "Turns a number into a pattern of phases. Shor’s algorithm and phase estimation are built on it.", knobs: [], build: ({ qubits: n }) => transform(n) },
    { id: "iqft", name: "Inverse Fourier transform", group: "Building blocks", about: "Turns a pattern of phases back into a number you can measure.", knobs: [], build: ({ qubits: n }) => transform(n).reverse().map((o) => (o.gate === "P" ? { ...o, params: [-o.params![0]] } : o)) },
    {
        id: "random", name: "Random circuit", group: "Building blocks", about: "Gates picked by chance. Turn on noise to see how quickly errors build up.", knobs: ["reps", "shuffle"], usual: { reps: 4 },
        build: ({ qubits: n, reps, seed }) => {
            const roll = dice(seed);
            const any = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
            return times(reps, () => {
                const free = Array.from({ length: n }, (_, q) => q).sort((a, b) => a - b);
                const out: Step[] = [];
                while (free.length) {
                    const a = free.splice(Math.floor(roll() * free.length), 1)[0];
                    if (free.length && roll() < 0.45) { const b = free.splice(Math.floor(roll() * free.length), 1)[0]; out.push(c(any(["X", "Z"] as const), [a, b])); continue; }
                    const gate = any(["H", "X", "S", "T", "SX", "RX", "RY", "RZ"] as const);
                    out.push(GATES[gate].params ? s(gate, [a], sixteenth(roll())) : s(gate, [a]));
                }
                return out;
            });
        },
    },
];

/** The same numbers every time for the same seed */
export function dice(seed: number) {
    let a = (seed * 0x9e3779b9) >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/** Random angles land on sixteenths of π, which are easy to read on a gate. Never 0 */
const sixteenth = (x: number) => { const k = Math.floor(x * 31) - 15; return (k >= 0 ? k + 1 : k) / 16; };

/** Reads "pi/4, 0.3, 90°". Null if any of it isn't an angle */
export function parseAngles(text: string): number[] | null {
    const all = text.split(/[,;\n]+/).map((t) => t.trim()).filter(Boolean).map(parseAngle);
    return all.length && all.every((x) => x !== null) ? all : null;
}

export const USUAL: Options = { qubits: 3, reps: 2, pattern: "linear", turns: ["RY", "RZ"], join: "CX", last: true, angles: "random", own: "", seed: 1 };

/** The finished circuit, or words for what stands in the way */
export function make(recipe: Recipe, options: Options): { ops: Op[]; angles: number } | string {
    const uses = (k: Knob) => recipe.knobs.includes(k);
    if (options.qubits < 2 && recipe.id !== "random" && !["two-local", "real-amplitudes", "efficient-su2", "z-map"].includes(recipe.id)) return `${recipe.name} needs at least two qubits.`;
    if (uses("turns") && !options.turns.length) return "Choose at least one rotation.";
    const own = uses("angles") && options.angles === "own" ? parseAngles(options.own) : null;
    if (uses("angles") && options.angles === "own" && !own) return "Type the angles with commas between them, such as pi/4, 0.3, 90°.";
    const roll = dice(options.seed);
    let asked = 0;
    const next = () => { const k = asked++; return own ? own[k % own.length] : options.angles === "zero" ? 0 : sixteenth(roll()); };
    const steps = recipe.build(options, next);
    if (steps.length > MAX_OPS) return `That makes ${steps.length} gates, and the composer holds ${MAX_OPS}. Use fewer layers or qubits.`;
    return { ops: steps.map((o, i) => ({ ...o, id: i + 1 })), angles: asked };
}
