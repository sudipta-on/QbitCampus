/** Observables written as sums of Pauli products, such as ZZ - 0.5 XI or 2 Z0 Z1 + X0. */
export type Axis = "I" | "X" | "Y" | "Z";
export interface Term {
    weight: number;
    /** What is measured on each qubit, qubit 0 first */
    axes: Axis[];
}
export const MOST_TERMS = 30;

/** Reads an observable for n qubits, or says what is wrong with it. ZX puts Z on the last qubit, as Qiskit does. */
export function parseObservable(text: string, n: number): Term[] | string {
    let rest = text.toUpperCase().replace(/[−–]/g, "-").replace(/[⊗·@]/g, "*").trim();
    if (!rest) return "Type an observable, such as Z0 Z1 or 0.5 X0 + Z1.";
    const sum = new Map<string, Term>();
    for (let first = true; rest; first = false) {
        const found = /^([+-]?)\s*(\d+\.?\d*|\.\d+)?(?:\s*\/\s*(\d+\.?\d*))?\s*\*?\s*((?:[IXYZ]\d*[\s*]*)*)/.exec(rest)!;
        const [all, sign, number, over, letters] = found;
        const product = letters.replace(/[\s*]/g, "");
        if (!all.trim() || (!first && !sign) || (!number && !product) || (over && !number)) return `“${rest.slice(0, 12)}” isn’t a sum of X, Y, Z and I.`;
        rest = rest.slice(all.length).trim();
        const axes = Array<Axis>(n).fill("I");
        if (/^[IXYZ]+$/.test(product) && !/^I$/.test(product)) {
            if (product.length !== n) return n === 1 ? "There is one qubit, so use one letter." : `${product} has ${product.length} ${product.length === 1 ? "letter" : "letters"} for ${n} qubits. Use ${n}, or say which qubit: ${product[0]}0.`;
            [...product].reverse().forEach((a, q) => { axes[q] = a as Axis; });
        } else if (product && product !== "I") {
            const parts = product.match(/[IXYZ]\d*/g)!;
            if (parts.some((p) => p.length < 2)) return "Give every letter a qubit number, or none of them.";
            const used = new Set<number>();
            for (const p of parts) {
                const q = Number(p.slice(1));
                if (q >= n) return n === 1 ? "The only qubit is 0." : `There is no qubit ${q}. They run from 0 to ${n - 1}.`;
                if (used.has(q)) return `Qubit ${q} appears twice in one product.`;
                used.add(q);
                axes[q] = p[0] as Axis;
            }
        }
        const weight = (sign === "-" ? -1 : 1) * (number ? Number(number) : 1) / (over ? Number(over) : 1);
        if (!Number.isFinite(weight) || Math.abs(weight) > 1e6) return "One of the numbers is too large, or divided by zero.";
        const key = axes.join("");
        sum.set(key, { axes, weight: (sum.get(key)?.weight ?? 0) + weight });
    }
    return sum.size > MOST_TERMS ? `${MOST_TERMS} products are the most it can show.` : [...sum.values()];
}

/** Ready-made observables for however many qubits there are */
export function presets(n: number): { name: string; note: string; text: string }[] {
    const each = (a: string) => Array.from({ length: n }, (_, q) => `${a}${q}`);
    const pairs = Array.from({ length: n - 1 }, (_, q) => `Z${q} Z${q + 1}`);
    return [
        { name: "All Z", note: "Do the results have an even number of 1s?", text: "Z".repeat(n) },
        { name: "All X", note: "The same question, asked along X", text: "X".repeat(n) },
        ...(n > 1 ? [
            { name: "Total spin", note: "How far each qubit leans towards 0", text: each("Z").join(" + ") },
            { name: "Magnet chain", note: "Energy of neighbours that like to agree, in a sideways field", text: `-${pairs.join(" - ")} - ${each("X").map((x) => `0.5 ${x}`).join(" - ")}` },
        ] : []),
        ...(n === 2 ? [{ name: "Bell test", note: "Above 2, no ordinary explanation works", text: "1.41421 Z0 Z1 + 1.41421 X0 X1" }] : []),
    ];
}
