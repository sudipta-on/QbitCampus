import { powerAt } from "./power";
import { depthOf, GATES, spans, timeOf, type GateId, type Op, type Placed } from "./composer";

/**
 * Exact simulation. A pure state is 2^n amplitudes. Measurement, reset and relaxation turn a
 * state into a mixture, which needs the density matrix: 4^n numbers, stored as one vector
 * whose low bits are the row and high bits the column. A gate U then acts as U on the low
 * bits and conj(U) on the high ones, so both use the same code.
 */
export interface Vec { re: Float64Array; im: Float64Array }
/** Relaxation times in microseconds, and the share of one-qubit gates that go wrong */
export interface Noise { t1: number; t2: number; error: number }

const make = (size: number): Vec => {
    const v = { re: new Float64Array(size), im: new Float64Array(size) };
    v.re[0] = 1;
    return v;
};
const copy = (v: Vec): Vec => ({ re: v.re.slice(), im: v.im.slice() });

/* -------------------------------------------------------------- Gates */
type C = [number, number];
type M2 = [C, C, C, C];
const cis = (t: number): C => [Math.cos(t), Math.sin(t)];
const O: C = [0, 0];
const I: C = [1, 0];
const R = Math.SQRT1_2;

/** What a gate does to its target once any controls are satisfied. */
export function matrix(gate: GateId, params: number[] = []): M2 {
    const t = (params[0] ?? 0) * Math.PI;
    const c = Math.cos(t / 2);
    const s = Math.sin(t / 2);
    switch (gate) {
        case "H": return [[R, 0], [R, 0], [R, 0], [-R, 0]];
        case "X": case "SWAP": return [O, I, I, O];
        case "ISWAP": return [O, [0, 1], [0, 1], O];
        case "Y": return [O, [0, -1], [0, 1], O];
        case "Z": return [I, O, O, [-1, 0]];
        case "SX": return [[0.5, 0.5], [0.5, -0.5], [0.5, -0.5], [0.5, 0.5]];
        case "SXDG": return [[0.5, -0.5], [0.5, 0.5], [0.5, 0.5], [0.5, -0.5]];
        case "S": return [I, O, O, [0, 1]];
        case "SDG": return [I, O, O, [0, -1]];
        case "T": return [I, O, O, [R, R]];
        case "TDG": return [I, O, O, [R, -R]];
        case "P": return [I, O, O, cis(t)];
        case "RX": case "RXX": case "RYY": case "RZX": return [[c, 0], [0, -s], [0, -s], [c, 0]];
        case "RY": return [[c, 0], [-s, 0], [s, 0], [c, 0]];
        case "RZ": case "RZZ": return [cis(-t / 2), O, O, cis(t / 2)];
        case "U": {
            const [phi, lambda] = [(params[1] ?? 0) * Math.PI, (params[2] ?? 0) * Math.PI];
            const [a, b, d] = [cis(lambda), cis(phi), cis(phi + lambda)];
            return [[c, 0], [-a[0] * s, -a[1] * s], [b[0] * s, b[1] * s], [d[0] * c, d[1] * c]];
        }
        default: return [I, O, O, I];
    }
}

/** A gate to the power f, turning about its own axis: nothing at f = 0, all of it at 1, further beyond that. */
export function part(gate: GateId, params: number[] | undefined, f: number): M2 {
    if (f === 1) return matrix(gate, params);
    if (gate !== "U" && params) return matrix(gate, params.map((x) => x * f)); // the turn is the parameter
    const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
    const m = matrix(gate, params);
    const [det, off] = [mul(m[0], m[3]), mul(m[1], m[2])];
    // Split into an overall phase a and a pure turn by b
    const a = Math.atan2(det[1] - off[1], det[0] - off[0]) / 2;
    const su = m.map((x) => mul(cis(-a), x)) as M2;
    const b = Math.acos(Math.max(-1, Math.min(1, (su[0][0] + su[3][0]) / 2)));
    if (Math.sin(b) < 1e-9) { const same = cis((b > 1 ? a + Math.PI : a) * f); return [same, O, O, same]; }
    const k = Math.sin(b * f) / Math.sin(b);
    const keep = Math.cos(b * f) - Math.cos(b) * k;
    return su.map((x, i) => mul(cis(a * f), [x[0] * k + (i === 0 || i === 3 ? keep : 0), x[1] * k])) as M2;
}

function applyTo(v: Vec, op: Op, shift: number, conj: boolean) {
    const { gate, wires, share = 1 } = op;
    if (GATES[gate].family === "tool" || gate === "ID") return;
    const { re, im } = v;
    const m = part(gate, op.params, share);
    const sign = conj ? -1 : 1;
    const bits = wires.map((w) => 1 << (w + shift));
    const controls = bits.slice(0, op.controls ?? 0).reduce((a, b) => a | b, 0);
    const last = bits[bits.length - 1];
    const other = bits[bits.length - 2];
    const swap = gate === "SWAP" || gate === "ISWAP";

    const pair = (i: number, j: number, [a, b, c, d]: M2) => {
        const [xr, xi, yr, yi] = [re[i], im[i], re[j], im[j]];
        re[i] = a[0] * xr - sign * a[1] * xi + b[0] * yr - sign * b[1] * yi;
        im[i] = a[0] * xi + sign * a[1] * xr + b[0] * yi + sign * b[1] * yr;
        re[j] = c[0] * xr - sign * c[1] * xi + d[0] * yr - sign * d[1] * yi;
        im[j] = c[0] * xi + sign * c[1] * xr + d[0] * yi + sign * d[1] * yr;
    };
    const flipped: M2 = [m[3], m[2], m[1], m[0]];
    const away = (z: C): C => [-z[0], -z[1]];
    const back: M2 = [m[0], away(m[1]), away(m[2]), m[3]]; // the same turn, the other way
    for (let i = 0; i < re.length; i++) {
        if ((i & controls) !== controls || i & last) continue;
        if (swap) { if (i & other) pair(i, i ^ other ^ last, m); }
        else if (gate === "RXX") pair(i, i ^ other ^ last, m);
        else if (gate === "RYY") pair(i, i ^ other ^ last, i & other ? m : back);
        else if (gate === "RZX") pair(i, i | last, i & other ? back : m);
        else if (gate === "RZZ") pair(i, i | last, i & other ? flipped : m);
        else pair(i, i | last, m);
    }
}

/* ----------------------------------------------------- Density matrix */
function gateOn(rho: Vec, op: Op, n: number) {
    applyTo(rho, op, 0, false);
    applyTo(rho, op, n, true);
}

/** One qubit: a share `fall` of 1 drops to 0, and what links 0 to 1 is multiplied by `keep`. */
function relax(rho: Vec, n: number, q: number, fall: number, keep: number) {
    const row = 1 << q;
    const col = 1 << (q + n);
    for (const part of [rho.re, rho.im]) {
        for (let i = 0; i < part.length; i++) {
            if (i & row || i & col) continue;
            const both = i | row | col;
            part[i] += fall * part[both];
            part[both] *= 1 - fall;
            part[i | row] *= keep;
            part[i | col] *= keep;
        }
    }
}

/** Every qubit forgets for a while: T1 lets a 1 fall to 0, T2 wears the phase away. */
function wait(rho: Vec, n: number, time: number, noise: Noise | null) {
    if (noise && time > 0) for (let q = 0; q < n; q++) relax(rho, n, q, 1 - Math.exp(-time / noise.t1), Math.exp(-time / noise.t2));
}

/** A gate that sometimes goes wrong: with an average error e, a share 2e of the qubit is replaced by a coin toss. */
function scramble(rho: Vec, n: number, q: number, error: number) {
    const lost = 2 * error;
    const row = 1 << q;
    const col = 1 << (q + n);
    for (const list of [rho.re, rho.im]) {
        for (let i = 0; i < list.length; i++) {
            if (i & row || i & col) continue;
            const both = i | row | col;
            const middle = (list[i] + list[both]) / 2;
            list[i] += lost * (middle - list[i]);
            list[both] += lost * (middle - list[both]);
            list[i | row] *= 1 - lost;
            list[i | col] *= 1 - lost;
        }
    }
}

/** Whether a gate that waits for classical bits goes ahead, given what has been written to them */
const runs = ({ test }: Placed, written: number) => !test || (written & test.mask) === test.want;

/** One column: its operations, then relaxation for the time they take, up to `until`. */
function column(rho: Vec, all: Placed[], n: number, noise: Noise | null, until = Infinity, written = 0) {
    const ops = all.filter((o) => runs(o, written));
    for (const op of ops) {
        if (op.gate === "M") relax(rho, n, op.wires[0], 0, 0);
        else if (op.gate === "RESET") relax(rho, n, op.wires[0], 1, 0);
        else gateOn(rho, op, n);
    }
    wait(rho, n, Math.min(until, Math.max(0, ...all.map(timeOf))), noise);
    if (noise?.error) for (const op of ops) if (op.wires.length === 1 && GATES[op.gate].family !== "tool" && timeOf(op)) scramble(rho, n, op.wires[0], noise.error);
}

/**
 * What has been written to the classical bits, and the state that goes with it. One entry as long
 * as nothing depends on them. A measurement that something later waits for splits every entry in two.
 */
type Branches = Map<number, Vec>;
function divide(branches: Branches, m: Placed, n: number): Branches {
    const low = 1 << m.wires[0];
    const high = low << n;
    const flag = 1 << m.bit!;
    const out: Branches = new Map();
    for (const [written, rho] of branches) {
        for (const value of [0, 1]) {
            const key = value ? written | flag : written & ~flag;
            const to = out.get(key) ?? { re: new Float64Array(rho.re.length), im: new Float64Array(rho.im.length) };
            for (let i = 0; i < rho.re.length; i++) {
                if (!!(i & low) === !!value && !!(i & high) === !!value) { to.re[i] += rho.re[i]; to.im[i] += rho.im[i]; }
            }
            out.set(key, to);
        }
    }
    return out;
}
/** One column on every branch. `keep` marks the measurements whose answer matters later */
function onward(branches: Branches, ops: Placed[], n: number, noise: Noise | null, until: number, keep: (m: Placed) => boolean): Branches {
    const next = ops.filter((o) => o.gate === "M" && keep(o)).reduce((b, m) => divide(b, m, n), branches);
    for (const [written, rho] of next) column(rho, ops, n, noise, until, written);
    return next;
}
const twin = (branches: Branches): Branches => new Map([...branches].map(([k, rho]) => [k, copy(rho)]));
const whole = (branches: Branches): Vec => {
    const [first, ...rest] = branches.values();
    if (!rest.length) return first;
    const sum = copy(first);
    for (const rho of rest) for (let i = 0; i < sum.re.length; i++) { sum.re[i] += rho.re[i]; sum.im[i] += rho.im[i]; }
    return sum;
};
/** Whether a later gate waits for the bit a measurement writes */
const awaited = (placed: Placed[]) => (m: Placed) => placed.some((o) => o.test && o.col > m.col && (o.test.mask >> m.bit!) & 1);

/** The circuit as it is at one moment, with every gate that has a power turned that far */
export const atMoment = <T extends Op>(ops: T[], t: number): T[] => (ops.some((o) => o.power) ? ops.map((o) => (o.power ? { ...o, share: powerAt(o.power, t) } : o)) : ops);

/** What a gate does to one of its qubits over a whole cycle: just before it and just after, at each moment. */
export function study(placed: Placed[], op: Placed, wire: number, n: number, noise: Noise | null, times: number[]): { before: Readout; after: Readout }[] {
    const columns = byColumn(placed).slice(0, op.col + 1);
    // Whatever comes before the first gate that changes is the same at every moment
    const still = columns.findIndex((ops) => ops.some((o) => o.power));
    const keep = awaited(placed);
    let start: Branches = new Map([[0, make(4 ** n)]]);
    for (const ops of columns.slice(0, still)) start = onward(start, ops, n, noise, Infinity, keep);
    return times.map((t) => {
        let rho = twin(start);
        let before: Readout | null = null;
        for (const ops of columns.slice(still)) {
            if (ops[0].col === op.col) before = readouts(whole(rho), n)[wire];
            rho = onward(rho, atMoment(ops, t), n, noise, Infinity, keep);
        }
        return { before: before!, after: readouts(whole(rho), n)[wire] };
    });
}

/** Measurements that end a circuit are drawn one by one, but happen together: nobody waits for them */
const lastGate = (placed: Placed[]) => placed.reduce((last, o) => (o.gate === "M" || spans(o.gate) ? last : Math.max(last, o.col)), -1);
const byColumn = (placed: Placed[]) => Array.from({ length: depthOf(placed) }, (_, c) => placed.filter((o) => o.col === c));

/** The density matrix before the first column, then after each one. */
export function densities(placed: Placed[], n: number, noise: Noise | null): Vec[] {
    const out = [make(4 ** n)];
    const last = lastGate(placed);
    const keep = awaited(placed);
    let branches: Branches = new Map([[0, out[0]]]);
    byColumn(placed).forEach((ops, col) => {
        branches = onward(twin(branches), ops, n, noise, col > last ? 0 : Infinity, keep);
        out.push(whole(branches));
    });
    return out;
}

export interface Readout { one: number; coherence: number; phase: number }
/** Each qubit on its own: chance of 1, and how much superposition is left (1 is all of it). */
export function readouts(rho: Vec, n: number): Readout[] {
    const size = 1 << n;
    return Array.from({ length: n }, (_, q) => {
        let [one, re, im] = [0, 0, 0];
        for (let i = 0; i < size; i++) {
            if (i & (1 << q)) one += rho.re[i + i * size];
            else {
                const at = (i | (1 << q)) + i * size; // row 1, column 0
                re += rho.re[at];
                im += rho.im[at];
            }
        }
        return { one: Math.min(1, Math.max(0, one)), coherence: Math.min(1, 2 * Math.hypot(re, im)), phase: Math.atan2(im, re) };
    });
}

/* ------------------------------------------------------------ Results */
export interface Outcomes {
    /** Whether the classical registers are read, or every qubit because nothing is measured */
    measured: boolean;
    /** Chance of each reading. Bit 0 is the lowest classical bit, or qubit */
    probs: number[];
}

/**
 * Chance of every reading of the classical bits. With no measurement on the circuit, every
 * qubit is read at the end. A qubit that is used again after being measured, or a bit that a
 * gate waits for, splits the calculation in two, so the bit stays tied to what happens next.
 */
export function outcomes(placed: Placed[], n: number, noise: Noise | null, bits: number): Outcomes {
    const readings = placed.filter((o) => o.gate === "M");
    // Readings that can wait until the end: nothing touches the qubit or the bit afterwards.
    // Noise goes on after a reading, even within its own column, so then none can wait
    const needed = awaited(placed);
    const waits = (m: Placed) => !noise && !needed(m)
        && !placed.some((o) => o.col > m.col && o.wires.includes(m.wires[0]) && o.gate !== "BARRIER" && o.gate !== "DISC")
        && !readings.slice(readings.indexOf(m) + 1).some((o) => o.bit === m.bit);

    let branches: Branches = new Map([[0, make(4 ** n)]]);
    const lastly = lastGate(placed);
    for (const [col, ops] of byColumn(placed).entries()) branches = onward(branches, ops, n, noise, col > lastly ? 0 : Infinity, (m) => !waits(m));

    const last = readings.filter(waits);
    const probs = Array<number>(2 ** (readings.length ? bits : n)).fill(0);
    for (const [written, rho] of branches) {
        for (let i = 0; i < 1 << n; i++) {
            const p = Math.max(0, rho.re[i + i * (1 << n)]);
            const value = readings.length ? last.reduce((v, m) => ((i >> m.wires[0]) & 1 ? v | (1 << m.bit!) : v & ~(1 << m.bit!)), written) : i;
            probs[value] += p;
        }
    }
    return { measured: readings.length > 0, probs };
}

/** How often each reading comes up in a number of shots. The same seed gives the same counts. */
export function sample(probs: number[], shots: number, seed: number): number[] {
    const next = random(seed);
    const ends = probs.map(((sum) => (p: number) => (sum += p))(0));
    const counts = probs.map(() => 0);
    for (let s = 0; s < shots; s++) {
        const r = next() * ends[ends.length - 1];
        const at = ends.findIndex((e) => r < e);
        counts[at < 0 ? counts.length - 1 : at]++;
    }
    return counts;
}

/* ------------------------------------------------------------- One run */
/** Small seeded generator, so stepping back and forth replays the same run. */
function random(seed: number) {
    let a = seed * 0x9e3779b1;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** The state vector after each column in one run without noise. Measuring picks a result and keeps it. */
export function run(placed: Placed[], n: number, seed: number): { states: Vec[]; random: boolean } {
    const next = random(seed);
    const states = [make(2 ** n)];
    let chance = false;
    let written = 0;
    for (const ops of byColumn(placed)) {
        const v = copy(states[states.length - 1]);
        for (const op of ops) {
            if (!runs(op, written)) continue;
            if (op.gate !== "M" && op.gate !== "RESET") { applyTo(v, op, 0, false); continue; }
            const bit = 1 << op.wires[0];
            let one = 0;
            for (let i = 0; i < v.re.length; i++) if (i & bit) one += v.re[i] ** 2 + v.im[i] ** 2;
            const draw = next();
            const got = one > 1 - 1e-9 || (one > 1e-9 && draw < one);
            chance ||= one > 1e-9 && one < 1 - 1e-9;
            if (op.gate === "M") written = got ? written | (1 << op.bit!) : written & ~(1 << op.bit!);
            const scale = 1 / Math.sqrt(got ? one : 1 - one);
            for (let i = 0; i < v.re.length; i++) {
                const k = !!(i & bit) === got ? scale : 0;
                v.re[i] *= k;
                v.im[i] *= k;
            }
            if (op.gate === "RESET" && got) applyTo(v, { id: 0, gate: "X", wires: op.wires }, 0, false);
        }
        states.push(v);
    }
    return { states, random: chance };
}

export const toAmps = (v: Vec): [number, number][] => Array.from(v.re, (x, i) => [x, v.im[i]]);

/* -------------------------------------------------------- Expectation */
/**
 * The chance of each reading when some qubits are measured along X, Y or Z: turn that axis onto Z,
 * then read. Bit k of an index is the k-th measured qubit.
 */
export function readAlong(rho: Vec, n: number, axes: ("I" | "X" | "Y" | "Z")[]): number[] {
    const turned = axes.some((a) => a === "X" || a === "Y") ? copy(rho) : rho;
    axes.forEach((axis, q) => {
        if (axis === "Y") gateOn(turned, { id: 0, gate: "SDG", wires: [q] }, n);
        if (axis === "X" || axis === "Y") gateOn(turned, { id: 0, gate: "H", wires: [q] }, n);
    });
    const read = axes.flatMap((a, q) => (a === "I" ? [] : [q]));
    const out = Array<number>(2 ** read.length).fill(0);
    for (let i = 0; i < 1 << n; i++) out[read.reduce((v, q, k) => v | (((i >> q) & 1) << k), 0)] += Math.max(0, turned.re[i + i * (1 << n)]);
    return out;
}
/** +1 for an even number of 1s, -1 for an odd number */
export const signOf = (i: number) => { let odd = 0; for (let x = i; x; x >>= 1) odd ^= x & 1; return odd ? -1 : 1; };
