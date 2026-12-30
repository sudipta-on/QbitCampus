/** Small state-vector simulator. Qubit 0 is the least significant bit, as in Qiskit. */
export type SingleGate = "H" | "X" | "Z" | "S" | "T";
export type GateId = SingleGate | "CX";

/** One time step: either single-qubit gates, or one CNOT that owns the column. */
export interface Column {
    gates: (SingleGate | null)[];
    cx?: { control: number; target: number };
}
export type Circuit = Column[];

export const emptyColumn = (qubits: number): Column => ({ gates: Array(qubits).fill(null) });
export const emptyCircuit = (qubits: number, columns: number): Circuit =>
    Array.from({ length: columns }, () => emptyColumn(qubits));

type Amp = [re: number, im: number];

const PHASE: Record<"Z" | "S" | "T", Amp> = {
    Z: [-1, 0],
    S: [0, 1],
    T: [Math.SQRT1_2, Math.SQRT1_2],
};

export function simulate(circuit: Circuit, qubits: number): Amp[] {
    let state: Amp[] = Array.from({ length: 2 ** qubits }, (_, i) => [i ? 0 : 1, 0]);
    for (const { gates, cx } of circuit) {
        if (cx) {
            state = state.map((_, i) => state[(i >> cx.control) & 1 ? i ^ (1 << cx.target) : i]);
            continue;
        }
        gates.forEach((gate, q) => {
            if (!gate) return;
            const bit = 1 << q;
            state = state.map((a, i) => {
                const other = state[i ^ bit];
                if (gate === "X") return other;
                if (gate === "H") {
                    const sign = i & bit ? -1 : 1;
                    return [(sign * a[0] + other[0]) * Math.SQRT1_2, (sign * a[1] + other[1]) * Math.SQRT1_2];
                }
                if (!(i & bit)) return a;
                const [re, im] = PHASE[gate];
                return [a[0] * re - a[1] * im, a[0] * im + a[1] * re];
            });
        });
    }
    return state;
}

export const probabilities = (state: Amp[]) => state.map(([re, im]) => re * re + im * im);

/** Qubits whose own reduced state is mixed, meaning they are entangled with the rest. */
export function entangledQubits(state: Amp[], qubits: number): number[] {
    return Array.from({ length: qubits }, (_, q) => q).filter((q) => {
        let p0 = 0;
        let re = 0;
        let im = 0;
        state.forEach((a, i) => {
            if ((i >> q) & 1) return;
            const b = state[i | (1 << q)];
            p0 += a[0] ** 2 + a[1] ** 2;
            re += a[0] * b[0] + a[1] * b[1];
            im += a[1] * b[0] - a[0] * b[1];
        });
        const purity = p0 ** 2 + (1 - p0) ** 2 + 2 * (re * re + im * im);
        return purity < 0.999;
    });
}

export function sample(probs: number[], shots: number): number[] {
    const counts = probs.map(() => 0);
    for (let s = 0; s < shots; s++) {
        let r = Math.random();
        let i = 0;
        while (i < probs.length - 1 && (r -= probs[i]) > 0) i++;
        counts[i]++;
    }
    return counts;
}

/** The circuit as a link into the composer, in the short form its own Share button uses */
export function composerLink(circuit: Circuit, qubits: number): string {
    const ops = circuit.flatMap(({ gates, cx }) => (cx ? [`CX${cx.control}-${cx.target}`] : gates.flatMap((g, q) => (g ? [`${g}${q}`] : []))));
    return `/composer?c=${encodeURIComponent(`${qubits}~${ops.join(".")}`)}`;
}
