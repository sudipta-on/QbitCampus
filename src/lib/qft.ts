/** One amplitude: a length and a direction, kept as real and imaginary parts */
export type Amp = [number, number];
export type State = Amp[];

export type Kind = "wave" | "number" | "repeat" | "own";
export interface Input {
    kind: Kind;
    qubits: 3 | 4;
    /** Turns the wave makes from the first position to the last. Halves fall between two answers */
    turns: number;
    value: number;
    every: number;
    from: number;
    /** Positions switched on by hand */
    own: number[];
}

const TAU = 2 * Math.PI;
export const long = ([a, b]: Amp) => Math.hypot(a, b);
export const chance = ([a, b]: Amp) => a * a + b * b;
export const angle = ([a, b]: Amp) => Math.atan2(b, a);
const turned = ([a, b]: Amp, by: number): Amp => [a * Math.cos(by) - b * Math.sin(by), a * Math.sin(by) + b * Math.cos(by)];
const even = (on: boolean[]): State => { const n = on.filter(Boolean).length || 1; return on.map((x) => [x ? 1 / Math.sqrt(n) : 0, 0]); };

export function prepare({ kind, qubits, turns, value, every, from, own }: Input): State {
    const all = Array.from({ length: 2 ** qubits }, (_, j) => j);
    // The wave winds backwards, so that the twist that undoes it has the same number as its turns
    if (kind === "wave") return all.map((j) => turned([1 / Math.sqrt(all.length), 0], (-TAU * turns * j) / all.length));
    if (kind === "number") return all.map((j) => [j === value ? 1 : 0, 0]);
    if (kind === "repeat") return comb(all.length, every, from);
    return even(all.map((j) => own.includes(j)));
}
export const comb = (size: number, every: number, from: number): State => even(Array.from({ length: size }, (_, j) => j % every === from % every));

/** Position j is turned by j times k steps, where one step is a full turn over the number of positions */
export const twist = (state: State, k: number): State => state.map((a, j) => turned(a, (TAU * j * k) / state.length));
export const add = (state: State): Amp => state.reduce<Amp>(([a, b], [c, d]) => [a + c, b + d], [0, 0]);
/** The definition: twist by k, add up, and shrink so that all the chances make 100% */
export const answer = (state: State, k: number): Amp => { const [a, b] = add(twist(state, k)); return [a / Math.sqrt(state.length), b / Math.sqrt(state.length)]; };
export const transform = (state: State): State => state.map((_, k) => answer(state, k));

export type Gate = { kind: "h"; on: number } | { kind: "phase"; on: number; by: number; /** The angle is a half turn over 2 to this power */ power: number } | { kind: "swap"; on: number; by: number };

/** The usual circuit, starting from the qubit worth most. The swaps at the end put the answer the right way round. */
export function circuit(qubits: number): Gate[] {
    const gates: Gate[] = [];
    for (let q = qubits - 1; q >= 0; q--) {
        gates.push({ kind: "h", on: q });
        for (let c = q - 1; c >= 0; c--) gates.push({ kind: "phase", on: q, by: c, power: q - c });
    }
    for (let q = 0; q < Math.floor(qubits / 2); q++) gates.push({ kind: "swap", on: q, by: qubits - 1 - q });
    return gates;
}

/** A gate, or only a share of it, so that its work can be watched */
export function apply(state: State, gate: Gate, share = 1): State {
    if (gate.kind === "phase") {
        const both = (1 << gate.on) | (1 << gate.by);
        return state.map((a, j) => ((j & both) === both ? turned(a, (Math.PI / 2 ** gate.power) * share) : a));
    }
    // H and SWAP undo themselves, so a share of them is part "nothing" and part "all of it"
    const full = gate.kind === "h"
        ? state.map((a, j): Amp => { const [b, sign] = [state[j ^ (1 << gate.on)], (j >> gate.on) & 1 ? -1 : 1]; return [(sign * a[0] + b[0]) / Math.SQRT2, (sign * a[1] + b[1]) / Math.SQRT2]; })
        : state.map((_, j) => { const [x, y] = [(j >> gate.on) & 1, (j >> gate.by) & 1]; return state[x === y ? j : j ^ (1 << gate.on) ^ (1 << gate.by)]; });
    if (share >= 1) return full;
    const [c, s] = [Math.cos(Math.PI * share), Math.sin(Math.PI * share)];
    const mix = ([a, b]: Amp, re: number, im: number): Amp => [a * re - b * im, a * im + b * re];
    return state.map((a, j) => { const [p, q] = [mix(a, (1 + c) / 2, s / 2), mix(full[j], (1 - c) / 2, -s / 2)]; return [p[0] + q[0], p[1] + q[1]]; });
}
/** The state before the first gate, after the first, after the second and so on */
export const history = (state: State, gates: Gate[]) => gates.reduce<State[]>((all, g) => [...all, apply(all[all.length - 1], g)], [state]);

/** One qubit seen on its own: its chance of 1, its direction, and how far that direction is really its own (0 when it is entangled) */
export function clock(state: State, q: number) {
    let [one, re, im] = [0, 0, 0];
    state.forEach((a, j) => {
        if ((j >> q) & 1) { one += chance(a); return; }
        const b = state[j | (1 << q)];
        re += 2 * (a[0] * b[0] + a[1] * b[1]);
        im += 2 * (a[0] * b[1] - a[1] * b[0]);
    });
    return { one, sure: Math.hypot(re, im), angle: Math.atan2(im, re), pure: (re * re + im * im + (1 - 2 * one) ** 2) > 0.999 };
}

export function measure(state: State, luck = Math.random()): number {
    let left = luck * state.reduce((sum, a) => sum + chance(a), 0);
    for (let j = 0; j < state.length; j++) { left -= chance(state[j]); if (left <= 0 && chance(state[j]) > 1e-12) return j; }
    return state.reduce((best, a, j) => (chance(a) > chance(state[best]) ? j : best), 0);
}
/** Outputs with a real share of the chance, likeliest first */
export const peaks = (state: State) => { const most = Math.max(...state.map(chance)); return state.map((a, k) => ({ k, p: chance(a) })).filter((x) => x.p > most * 0.6).sort((a, b) => b.p - a.p || a.k - b.k); };

export const PERIODS = [2, 3, 4, 5, 8];
/** Where a pattern with this period peaks: whole multiples of the size over the period, to the nearest output */
export const expected = (size: number, every: number) => Array.from({ length: every }, (_, m) => Math.round((m * size) / every) % size);
export const bits = (j: number, qubits: number) => j.toString(2).padStart(qubits, "0");
