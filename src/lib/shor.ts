/**
 * Shor's algorithm on small numbers. Multiplying by `a` over and over goes round a loop of
 * remainders, and the length of the loop, the period, gives the factors away.
 */
export function gcd(a: number, b: number): number { while (b) [a, b] = [b, a % b]; return a; }
export function powMod(a: number, k: number, n: number): number {
    let out = 1 % n;
    for (let [base, e] = [a % n, k]; e > 0; e = Math.floor(e / 2)) { if (e % 2) out = (out * base) % n; base = (base * base) % n; }
    return out;
}
/** Hops until multiplying by `a` comes back to 1. Only for `a` that shares no factor with n */
export function period(a: number, n: number): number {
    let [x, r] = [a % n, 1];
    while (x !== 1) { x = (x * a) % n; r++; }
    return r;
}
const smallest = (n: number) => { for (let p = 2; p * p <= n; p++) if (n % p === 0) return p; return n; };

export const MOST = 150;
/** Why a number makes no lock for this game, or null if it does */
export function refuse(n: number): string | null {
    if (!Number.isInteger(n) || n < 15) return "Choose a whole number from 15 up.";
    if (n > MOST) return `Choose a number up to ${MOST}, so that it fits on the dial.`;
    if (n % 2 === 0) return `${n} is even, so 2 opens it at once.`;
    const p = smallest(n);
    if (p === n) return `${n} is a prime. It has no factors to find.`;
    let rest = n;
    while (rest % p === 0) rest /= p;
    return rest === 1 ? `${n} is ${p} multiplied by itself. A pocket calculator finds that with a root.` : null;
}

/** Counting qubits: enough for n² steps, so that a measured fraction points at one period only */
export const qubitsFor = (n: number) => Math.ceil(Math.log2(n * n));

/** The chance of every answer from 0 to 2^t − 1, for a loop of r */
export function chances(r: number, t: number): Float64Array {
    const Q = 2 ** t;
    const [short, extra] = [Math.floor(Q / r), Q % r]; // `extra` of the remainders turn up once more than the others
    const ring = (m: number, c: number) => { const s = Math.sin((Math.PI * ((c * r) % Q)) / Q); return Math.abs(s) < 1e-12 ? m * m : (Math.sin((Math.PI * ((c * r * m) % Q)) / Q) / s) ** 2; };
    return Float64Array.from({ length: Q }, (_, c) => (extra * ring(short + 1, c) + (r - extra) * ring(short, c)) / (Q * Q));
}
export function draw(p: Float64Array, roll: number): number {
    let left = roll;
    for (let c = 0; c < p.length; c++) { left -= p[c]; if (left < 0) return c; }
    return 0;
}

/** The simplest fraction beside c/Q, with a bottom smaller than n (continued fractions) */
export function fraction(c: number, t: number, n: number): [top: number, bottom: number] {
    let [num, den] = [c, 2 ** t];
    let [p0, q0, p1, q1] = [0, 1, 1, 0];
    while (den) {
        const whole = Math.floor(num / den);
        const [p, q] = [whole * p1 + p0, whole * q1 + q0];
        if (q >= n) break;
        [p0, q0, p1, q1] = [p1, q1, p, q];
        [num, den] = [den, num % den];
    }
    return [p1, q1];
}
/** Whether a measured answer lies under a tooth of a comb with r teeth */
export const onTooth = (c: number, t: number, r: number) => { const at = (c * r) / 2 ** t; return Math.abs(at - Math.round(at)) * 2 ** t <= r; };

/** What a guess at the period is worth */
export type Verdict =
    | { is: "wrong"; left: number }
    | { is: "odd"; period: number }
    | { is: "mirror"; period: number }
    | { is: "open"; period: number; root: number; factors: [number, number] };
export function judge(a: number, n: number, guess: number): Verdict {
    const left = powMod(a, guess, n);
    if (left !== 1) return { is: "wrong", left };
    const r = period(a, n); // a longer trip that comes home holds the shortest one
    if (r % 2) return { is: "odd", period: r };
    const root = powMod(a, r / 2, n);
    if (root === n - 1) return { is: "mirror", period: r };
    const p = gcd(root - 1, n);
    return { is: "open", period: r, root, factors: [p, n / p].sort((x, y) => x - y) as [number, number] };
}
