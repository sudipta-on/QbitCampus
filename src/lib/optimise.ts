import { arrange, GATES, type Doc, type Op, type Placed } from "./composer";
import { densities, run, type Noise } from "./engine";
import type { Term } from "./observable";

/**
 * Tunes the angles of a circuit so that an observable comes out as low, or as high, as it can.
 * This is the classical half of VQE and QAOA. Angles are multiples of π.
 */

/* ------------------------------------------------------------------- Knobs */
/** One setting. Several angles share it when they move together */
export interface Knob { name: string; at: number; of: { id: number; param: number }[] }

/** Angles that can be tuned. A gate with a power keeps the turn that makes */
const tunable = (o: Op) => (o.gate !== "DELAY" && !o.power && GATES[o.gate].params?.length) || 0;

export function knobs(doc: Doc, names: string[], together: boolean): Knob[] {
    const placed = arrange(doc);
    // The layer each gate belongs to: it goes up whenever a qubit meets a different kind of gate
    const last: { kind: string; layer: number }[] = Array.from({ length: doc.qubits }, () => ({ kind: "", layer: 0 }));
    const groups = new Map<string, Knob>();
    for (const o of placed) {
        const count = tunable(o);
        if (!count) continue;
        const kind = `${"c".repeat(o.controls ?? 0)}${o.gate}`;
        const layer = Math.max(...o.wires.map((w) => last[w].layer + (last[w].kind === kind ? 0 : 1)));
        for (const w of o.wires) last[w] = { kind, layer };
        for (let param = 0; param < count; param++) {
            const at = o.params![param];
            const key = together ? `${kind}/${param}/${layer}/${at.toFixed(6)}` : `${o.id}/${param}`;
            const label = `${"C".repeat(o.controls ?? 0)}${GATES[o.gate].label}${count > 1 ? ` ${GATES[o.gate].params![param]}` : ""}`;
            const found = groups.get(key);
            if (found) { found.of.push({ id: o.id, param }); found.name = `${label} × ${found.of.length}`; }
            else groups.set(key, { name: `${label} ${o.wires.map((w) => names[w]).join(" ")}`, at, of: [{ id: o.id, param }] });
        }
    }
    return [...groups.values()];
}

/** Whether equal angles look meant to be equal, as in QAOA, where each layer has two angles in all */
export function shares(doc: Doc, names: string[]): boolean {
    const [apart, joined] = [knobs(doc, names, false), knobs(doc, names, true)];
    return joined.length * 2 <= apart.length && (apart.some((k) => k.at !== 0) || doc.ops.some((o) => o.gate === "RZZ"));
}

/** Angles repeat after 4π once controls are involved, so they are kept within 2π of zero */
export const wrap = (x: number) => ((((x + 2) % 4) + 4) % 4) - 2;

export function turned(doc: Doc, of: Knob[], at: number[]): Doc {
    const next = new Map<number, number[]>();
    of.forEach((k, i) => k.of.forEach(({ id, param }) => {
        const params = next.get(id) ?? [...doc.ops.find((o) => o.id === id)!.params!];
        params[param] = wrap(at[i]);
        next.set(id, params);
    }));
    return { ...doc, ops: doc.ops.map((o) => (next.has(o.id) ? { ...o, params: next.get(o.id) } : o)) };
}

/* -------------------------------------------------------------------- Cost */
/** A Pauli product as bits: which qubits it flips, which it signs, and how many Ys it holds */
const masks = ({ axes, weight }: Term) => axes.reduce((m, a, q) => ({ ...m, flip: m.flip | (a === "X" || a === "Y" ? 1 << q : 0), sign: m.sign | (a === "Z" || a === "Y" ? 1 << q : 0), ys: m.ys + Number(a === "Y") }), { weight, flip: 0, sign: 0, ys: 0 });
const odd = (x: number) => { let o = 0; for (; x; x &= x - 1) o ^= 1; return o; };
/** Times i, `k` times over */
const turn = (re: number, im: number, k: number): [number, number] => (k % 4 === 0 ? [re, im] : k % 4 === 1 ? [-im, re] : k % 4 === 2 ? [-re, -im] : [im, -re]);

export interface Cost {
    /** The average of the observable with these angles. Limited shots make it scatter */
    value: (at: number[], shots?: number | null) => number;
    /** The slope along every knob, in units of the observable for each radian */
    slope: (at: number[], shots: number | null, pause?: () => Promise<void>) => Promise<number[]>;
    /** Circuits run so far, one for each question asked of the angles */
    runs: () => number;
}

export function cost(doc: Doc, of: Knob[], terms: Term[], noise: Noise | null, roll: () => number): Cost {
    const placed = arrange(doc);
    const n = doc.qubits;
    const parts = terms.map(masks);
    const mixed = !!noise || placed.some((o) => o.gate === "M" || o.gate === "RESET");
    let runs = 0;

    /** Averages with each angle given outright, one for each place a knob reaches */
    const means = (ops: Placed[]): number[] => {
        runs++;
        if (!mixed) {
            const { re, im } = run(ops, n, 1).states.at(-1)!;
            return parts.map(({ flip, sign, ys }) => {
                let sum = 0;
                for (let i = 0; i < re.length; i++) {
                    const j = i ^ flip;
                    // <j| P |i>, the phase being i^ys and a sign for each 1 under a Z or Y
                    const [r, m] = turn(re[i], im[i], ys);
                    sum += (odd(i & sign) ? -1 : 1) * (re[j] * r + im[j] * m);
                }
                return sum;
            });
        }
        const rho = densities(ops, n, noise).at(-1)!;
        const size = 1 << n;
        return parts.map(({ flip, sign, ys }) => {
            let sum = 0;
            for (let i = 0; i < size; i++) {
                const at = i + (i ^ flip) * size; // row i, column j
                const [r] = turn(rho.re[at], rho.im[at], ys);
                sum += (odd(i & sign) ? -1 : 1) * r;
            }
            return sum;
        });
    };
    const spots = of.map((k) => k.of.map(({ id, param }) => ({ op: placed.findIndex((o) => o.id === id), param })));
    const set = (at: number[]) => {
        const ops = placed.map((o) => (o.params ? { ...o, params: [...o.params] } : o));
        spots.forEach((s, i) => s.forEach(({ op, param }) => { ops[op].params![param] = at[i]; }));
        return ops;
    };
    const total = (ops: Placed[], shots: number | null) => means(ops).reduce((sum, mean, k) => {
        const { weight, flip, sign } = parts[k];
        return sum + weight * (shots && (flip || sign) ? polled(mean, shots, roll) : mean);
    }, 0);

    return {
        runs: () => runs,
        value: (at, shots = null) => total(set(at), shots),
        slope: async (at, shots, pause) => {
            const ops = set(at);
            const out: number[] = [];
            for (const s of spots) {
                let sum = 0;
                for (const { op, param } of s) {
                    const params = ops[op].params!;
                    const from = params[param];
                    const away = (by: number) => { params[param] = from + by; const x = total(ops, shots); params[param] = from; return x; };
                    const { gate, controls } = ops[op];
                    // A plain rotation needs the circuit a quarter turn either side. Behind a control it has
                    // three speeds instead of two, and takes four runs. A phase has two either way
                    const plain = !controls || gate === "P" || (gate === "U" && param > 0);
                    sum += plain ? (away(0.5) - away(-0.5)) / 2
                        : ((Math.SQRT2 + 1) * (away(0.5) - away(-0.5)) - (Math.SQRT2 - 1) * (away(1.5) - away(-1.5))) / (4 * Math.SQRT2);
                    await pause?.();
                }
                out.push(sum);
            }
            return out;
        },
    };
}

/** The average of so many readings of +1 or −1 */
function polled(mean: number, shots: number, roll: () => number): number {
    const p = Math.min(1, Math.max(0, (1 + mean) / 2));
    const spread = shots * p * (1 - p);
    let plus = 0;
    if (spread > 30) plus = Math.min(shots, Math.max(0, Math.round(shots * p + Math.sqrt(spread) * bell(roll))));
    else for (let s = 0; s < shots; s++) if (roll() < p) plus++;
    return (2 * plus) / shots - 1;
}
const bell = (roll: () => number) => Math.sqrt(-2 * Math.log(1 - roll())) * Math.cos(2 * Math.PI * roll());

/* ----------------------------------------------------------------- Methods */
export type Method = "descent" | "adam" | "spsa";
export const METHODS: Record<Method, { name: string; does: string }> = {
    descent: { name: "Gradient descent", does: "Measures the slope along every angle, then steps straight downhill" },
    adam: { name: "Adam", does: "Also uses slopes, but remembers earlier ones and fits the stride to each angle" },
    spsa: { name: "SPSA", does: "Nudges every angle at once and compares two runs. Cheap, and calm when results scatter" },
};
export type Pace = "small" | "medium" | "large";
export const PACES: Record<Pace, { name: string; does: string; by: number }> = {
    small: { name: "Small", does: "Slow and steady", by: 0.35 },
    medium: { name: "Medium", does: "A good start for most circuits", by: 1 },
    large: { name: "Large", does: "Quick, but it can overshoot", by: 2.5 },
};

export interface Walker { step: (ask: Cost, at: number[], shots: number | null, pause?: () => Promise<void>) => Promise<number[]> }

/** Takes one step at a time. `aim` is 1 to go down and −1 to go up */
export function walker(method: Method, pace: Pace, of: Knob[], terms: Term[], aim: 1 | -1, roll: () => number): Walker {
    const by = PACES[pace].by;
    // How steep the hills can get, so one stride suits a small observable and a large one
    const scale = Math.max(1e-9, Math.hypot(...terms.filter((t) => t.axes.some((a) => a !== "I")).map((t) => t.weight)));
    let k = 0;
    if (method === "adam") {
        const [m, v] = [of.map(() => 0), of.map(() => 0)];
        return {
            step: async (ask, at, shots, pause) => {
                const slopes = await ask.slope(at, shots, pause);
                k++;
                return at.map((x, i) => {
                    const g = (aim * slopes[i]) / scale;
                    m[i] = 0.9 * m[i] + 0.1 * g;
                    v[i] = 0.99 * v[i] + 0.01 * g * g;
                    return x - ((0.12 * by * m[i]) / (1 - 0.9 ** k) / (Math.sqrt(v[i] / (1 - 0.99 ** k)) + 1e-3)) / Math.PI;
                });
            },
        };
    }
    if (method === "spsa") {
        const nudge = 0.15;
        let gain = 0;
        const probe = (ask: Cost, at: number[], shots: number | null, c: number) => {
            const way = at.map(() => (roll() < 0.5 ? -1 : 1));
            const ends = [1, -1].map((s) => ask.value(at.map((x, i) => x + (s * c * way[i]) / Math.PI), shots));
            return { way, slope: (aim * (ends[0] - ends[1])) / (2 * c) };
        };
        return {
            step: async (ask, at, shots, pause) => {
                if (!gain) {
                    // A few tries at the start show how large a stride suits this circuit
                    let sum = 0;
                    for (let t = 0; t < 8; t++) { sum += Math.abs(probe(ask, at, shots, nudge).slope); await pause?.(); }
                    gain = (0.2 * by * 6 ** 0.602) / Math.max(sum / 8, scale * 0.05);
                }
                const { way, slope } = probe(ask, at, shots, nudge / (k + 1) ** 0.101);
                const stride = gain / (k + 6) ** 0.602;
                k++;
                // One unlucky pair shouldn't throw the angles across the map
                const move = Math.max(-0.6, Math.min(0.6, stride * slope));
                return at.map((x, i) => x - (move * way[i]) / Math.PI);
            },
        };
    }
    return {
        step: async (ask, at, shots, pause) => {
            const slopes = await ask.slope(at, shots, pause);
            // A knob that turns many gates sits on a steeper hill
            return at.map((x, i) => x - Math.max(-1, Math.min(1, (0.4 * by * aim * slopes[i]) / scale / of[i].of.length)) / Math.PI);
        },
    };
}

/* ------------------------------------------------------- The best there is */
/** The lowest and highest an observable can be for any state, whatever the circuit */
export function limits(terms: Term[], n: number): [number, number] {
    const parts = terms.map(masks);
    const size = 1 << n;
    const apply = (v: Float64Array[]) => {
        const out = [new Float64Array(size), new Float64Array(size)];
        for (const { weight, flip, sign, ys } of parts) for (let i = 0; i < size; i++) {
            const [r, m] = turn(v[0][i], v[1][i], ys);
            const w = odd(i & sign) ? -weight : weight;
            out[0][i ^ flip] += w * r;
            out[1][i ^ flip] += w * m;
        }
        return out;
    };
    // Lanczos: a small three-diagonal matrix with the same extremes. Each start only finds what it
    // overlaps, and a scrambled one overlaps everything
    let a = 7;
    const roll = () => (a = (a * 48271) % 2147483647) / 2147483647 - 0.5;
    const basis: Float64Array[][] = [];
    const [diagonal, beside]: [number[], number[]] = [[], []];
    let v = [Float64Array.from({ length: size }, roll), Float64Array.from({ length: size }, roll)];
    const length = (x: Float64Array[]) => Math.sqrt(x[0].reduce((s, y) => s + y * y, 0) + x[1].reduce((s, y) => s + y * y, 0));
    const reach = parts.reduce((s, p) => s + Math.abs(p.weight), 0) + 1e-12;
    for (let k = 0; k < size; k++) {
        const norm = length(v);
        if (k && norm < 1e-9 * reach) break;
        if (k) beside.push(norm);
        v = v.map((x) => x.map((y) => y / norm));
        basis.push(v);
        const w = apply(v);
        diagonal.push(v[0].reduce((s, x, i) => s + x * w[0][i] + v[1][i] * w[1][i], 0));
        // Twice, so rounding can't let an old direction back in
        for (let twice = 0; twice < 2; twice++) for (const b of basis) {
            let [r, m] = [0, 0];
            for (let i = 0; i < size; i++) { r += b[0][i] * w[0][i] + b[1][i] * w[1][i]; m += b[0][i] * w[1][i] - b[1][i] * w[0][i]; }
            for (let i = 0; i < size; i++) { w[0][i] -= r * b[0][i] - m * b[1][i]; w[1][i] -= r * b[1][i] + m * b[0][i]; }
        }
        v = w;
    }
    /** How many extremes lie below x */
    const below = (x: number) => { let [count, d] = [0, 1]; diagonal.forEach((y, i) => { d = y - x - (i ? beside[i - 1] ** 2 / d : 0); if (d === 0) d = 1e-300; if (d < 0) count++; }); return count; };
    const find = (rank: number) => { let [lo, hi] = [-reach - 1, reach + 1]; for (let t = 0; t < 80; t++) { const mid = (lo + hi) / 2; if (below(mid) >= rank) hi = mid; else lo = mid; } return (lo + hi) / 2; };
    return [find(1), find(diagonal.length)];
}

/* ------------------------------------------------------------ Ready to try */
/** Links to cut: the circuit's own RZZ pairs, or a ring when it has none */
export function links(doc: Doc): [number, number][] {
    const own = new Map(doc.ops.filter((o) => o.gate === "RZZ" && !o.controls).map((o) => { const [a, b] = [Math.min(...o.wires), Math.max(...o.wires)]; return [`${a}-${b}`, [a, b] as [number, number]]; }));
    const n = doc.qubits;
    return own.size ? [...own.values()] : Array.from({ length: n > 2 ? n : n - 1 }, (_, i): [number, number] => [Math.min(i, (i + 1) % n), Math.max(i, (i + 1) % n)]);
}
/** Minus the number of links cut, so the lowest value is the best cut */
export const cutText = (of: [number, number][]) => `${of.map(([a, b]) => `0.5 Z${a} Z${b}`).join(" + ")} - ${of.length / 2}`;
