import { norm, rotate, type Vec } from "./qubit";

export type Complex = [re: number, im: number];
/** Amplitudes of |0> and |1> */
export type Qubit = [Complex, Complex];

/** Every single-qubit gate is a turn about an axis, times an overall phase nobody can measure. */
export interface Turn { axis: Vec; angle: number; phase: number }

const PI = Math.PI;
const D: Vec = [Math.SQRT1_2, 0, Math.SQRT1_2];
const [X, Y, Z]: Vec[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export const GATES: Record<string, Turn & { name: string; does: string }> = {
    H: { axis: D, angle: PI, phase: PI / 2, name: "Hadamard", does: "Half a turn about the line between X and Z. Takes |0⟩ to an equal mix." },
    X: { axis: X, angle: PI, phase: PI / 2, name: "X, the bit flip", does: "Half a turn about X. Swaps |0⟩ and |1⟩." },
    Y: { axis: Y, angle: PI, phase: PI / 2, name: "Y", does: "Half a turn about Y. Flips the bit and the phase." },
    Z: { axis: Z, angle: PI, phase: PI / 2, name: "Z, the phase flip", does: "Half a turn about Z. The odds stay the same; the phase turns 180°." },
    S: { axis: Z, angle: PI / 2, phase: PI / 4, name: "S", does: "A quarter turn about Z." },
    "S†": { axis: Z, angle: -PI / 2, phase: -PI / 4, name: "S dagger", does: "A quarter turn about Z, backwards. Undoes S." },
    T: { axis: Z, angle: PI / 4, phase: PI / 8, name: "T", does: "An eighth of a turn about Z." },
    "T†": { axis: Z, angle: -PI / 4, phase: -PI / 8, name: "T dagger", does: "An eighth of a turn about Z, backwards. Undoes T." },
    "√X": { axis: X, angle: PI / 2, phase: PI / 4, name: "Square root of X", does: "A quarter turn about X. Two of them make an X." },
    "√X†": { axis: X, angle: -PI / 2, phase: -PI / 4, name: "Square root of X, dagger", does: "A quarter turn about X, backwards." },
};

const times = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c];
const plus = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]];
const size2 = ([a, b]: Complex) => a * a + b * b;

/** Applies a turn, or the first part of one: `done` runs from 0 to 1. */
export function apply({ axis: [x, y, z], angle, phase }: Turn, [a, b]: Qubit, done = 1): Qubit {
    const half = (angle * done) / 2;
    const [c, s] = [Math.cos(half), Math.sin(half)];
    const global: Complex = [Math.cos(phase * done), Math.sin(phase * done)];
    const out: Qubit = [
        plus(times([c, -z * s], a), times([-y * s, -x * s], b)),
        plus(times([y * s, -x * s], a), times([c, z * s], b)),
    ];
    const n = Math.sqrt(size2(out[0]) + size2(out[1]));
    return out.map((v) => { const [re, im] = times(global, v); return [re / n, im / n]; }) as Qubit;
}

/** U(θ, φ, λ) as one turn. The phase matches Qiskit's U gate. */
export function uTurn(theta: number, phi: number, lambda: number): Turn {
    const c = Math.cos(theta / 2);
    const s = Math.sin(theta / 2);
    const w = c * Math.cos((phi + lambda) / 2);
    const v: Vec = [-s * Math.sin((phi - lambda) / 2), s * Math.cos((phi - lambda) / 2), c * Math.sin((phi + lambda) / 2)];
    const n = Math.hypot(...v);
    return { axis: n < 1e-9 ? Z : norm(v), angle: 2 * Math.atan2(n, w), phase: (phi + lambda) / 2 };
}

export function toVec([a, b]: Qubit): Vec {
    return [2 * (a[0] * b[0] + a[1] * b[1]), 2 * (a[0] * b[1] - a[1] * b[0]), size2(a) - size2(b)];
}
export function fromVec(v: Vec): Qubit {
    const [x, y, z] = norm(v);
    const theta = Math.acos(Math.max(-1, Math.min(1, z)));
    const phi = Math.hypot(x, y) < 1e-9 ? 0 : Math.atan2(y, x); // at a pole any longitude will do
    return [[Math.cos(theta / 2), 0], [Math.sin(theta / 2) * Math.cos(phi), Math.sin(theta / 2) * Math.sin(phi)]];
}
/** Angles in degrees. The longitude means nothing at the poles, so it reads 0 there. */
export function angles(v: Vec): { theta: number; phi: number } {
    const theta = (Math.acos(Math.max(-1, Math.min(1, v[2]))) * 180) / PI;
    const pole = Math.hypot(v[0], v[1]) < 1e-6;
    return { theta, phi: pole ? 0 : ((Math.atan2(v[1], v[0]) * 180) / PI + 360) % 360 };
}
/** The shortest turn from one point to another */
export function between(from: Vec, to: Vec): Turn {
    const cross: Vec = [from[1] * to[2] - from[2] * to[1], from[2] * to[0] - from[0] * to[2], from[0] * to[1] - from[1] * to[0]];
    const sine = Math.hypot(...cross);
    const cosine = from[0] * to[0] + from[1] * to[1] + from[2] * to[2];
    const spare: Vec = Math.abs(from[2]) > 0.9 ? Y : norm([-from[1], from[0], 0]);
    return { axis: sine > 1e-9 ? norm(cross) : spare, angle: Math.atan2(sine, cosine), phase: 0 };
}
export const arc = (from: Vec, turn: Turn, done = 1): Vec[] => {
    const count = Math.max(2, Math.ceil((Math.abs(turn.angle) * done) / 0.06));
    return Array.from({ length: count + 1 }, (_, i) => rotate(from, turn.axis, (turn.angle * done * i) / count));
};

export type BasisName = "Z" | "X" | "Y";
export const BASES: Record<BasisName, { axis: Vec; labels: [string, string]; asks: string; vectors: [Qubit, Qubit] }> = {
    Z: { axis: Z, labels: ["0", "1"], asks: "Is it 0 or 1?", vectors: [fromVec([0, 0, 1]), fromVec([0, 0, -1])] },
    X: { axis: X, labels: ["+", "−"], asks: "Are the parts in step?", vectors: [fromVec([1, 0, 0]), fromVec([-1, 0, 0])] },
    Y: { axis: Y, labels: ["+i", "−i"], asks: "Is one a quarter turn ahead?", vectors: [fromVec([0, 1, 0]), fromVec([0, -1, 0])] },
};
export const chance = (v: Vec, basis: BasisName) => Math.max(0, Math.min(1, (1 + v[0] * BASES[basis].axis[0] + v[1] * BASES[basis].axis[1] + v[2] * BASES[basis].axis[2]) / 2));
/** Amplitude of a basis state: its overlap with the qubit */
export const overlap = ([p, q]: Qubit, [a, b]: Qubit): Complex => plus(times([p[0], -p[1]], a), times([q[0], -q[1]], b));

const tidy = (x: number) => (Math.abs(x) < 5e-4 ? 0 : x);
export function complexText([re, im]: Complex): string {
    const [r, i] = [tidy(re), tidy(im)];
    const num = (x: number) => (Math.abs(x - Math.round(x)) < 5e-4 ? String(Math.round(x)) : x.toFixed(3));
    if (!i) return num(r).replace("-", "−");
    const part = `${num(Math.abs(i)) === "1" ? "" : num(Math.abs(i))}i`;
    return !r ? `${i < 0 ? "−" : ""}${part}` : `${num(r).replace("-", "−")} ${i < 0 ? "−" : "+"} ${part}`;
}
