import { CLOCK_LINE, formulaOf, MOMENT, moves, packPower, powerAt, unpackPower } from "./power";

/** Circuit model for the composer. Qubit 0 is the least significant bit, as in Qiskit. */
export type GateId =
    | "ID" | "H" | "X" | "Y" | "Z" | "SX" | "SXDG" | "S" | "SDG" | "T" | "TDG"
    | "P" | "RX" | "RY" | "RZ" | "U"
    | "SWAP" | "ISWAP" | "RXX" | "RYY" | "RZZ" | "RZX"
    | "M" | "RESET" | "DELAY" | "BARRIER" | "DISC";

/** What a gate waits for: one classical bit, or a whole register read as a number */
export interface When { on: "bit" | "reg"; at: number; value: number }

export interface Op {
    id: number;
    gate: GateId;
    /** Controls first, targets last. A barrier or phase disc lists every qubit it crosses. */
    wires: number[];
    /** How many of the wires, from the first, are controls */
    controls?: number;
    /** Angles as multiples of π. For a delay, its length in microseconds. */
    params?: number[];
    /** Column asked for, used when alignment is free */
    at?: number;
    /** Box this operation belongs to */
    box?: number;
    /** Classical bit a measurement writes to. Left out, it is the one with the qubit's own number */
    bit?: number;
    /** Runs only if this holds. Left out, it always runs */
    when?: When;
    /** Raises the gate to a power, as a formula in the time t. Left out, it is the plain gate */
    power?: string;
    /** The power at the moment being shown. Never saved, only set while a circuit is worked out */
    share?: number;
}
export interface Placed extends Op {
    col: number;
    /** `when` worked out: the classical bits it reads, and what they have to be */
    test?: { mask: number; want: number };
}
/** A named run of qubits or classical bits */
export interface Reg { name: string; size: number }
export interface Doc {
    /** All quantum registers together */
    qubits: number;
    /** Left out for the usual single register: q, and c with one bit for each qubit */
    q?: Reg[];
    c?: Reg[];
    ops: Op[];
    free?: boolean;
    boxes?: Record<number, string>;
}

/** The kinds of gate, each with a colour of its own, as in IBM's composer: the Hadamard, gates that only flip or move bits, gates that only shift phase, the other quantum gates, and what isn't a gate */
export type Family = "had" | "flip" | "phase" | "mix" | "tool";
interface Gate {
    label: string;
    name: string;
    family: Family;
    wires: number;
    params?: string[];
    /** Microseconds on a typical superconducting chip. Phase gates take none: they only shift the clock. */
    time: number;
    does: string;
}

const ONE = 0.035;
const TWO = 0.07;
const g = (label: string, name: string, family: Family, wires: number, time: number, does: string, more: Partial<Gate> = {}): Gate => ({ label, name, family, wires, time, does, ...more });
const angle = { params: ["θ"] };

export const GATES: Record<GateId, Gate> = {
    H: g("H", "Hadamard", "had", 1, ONE, "Puts a qubit into superposition: equal odds of 0 and 1."),
    X: g("X", "NOT", "flip", 1, ONE, "Flips a qubit, turning 0 into 1 and 1 into 0."),
    Y: g("Y", "Pauli Y", "mix", 1, ONE, "Flips a qubit and shifts its phase at the same time."),
    Z: g("Z", "Pauli Z", "phase", 1, 0, "Flips the sign of 1. The odds stay the same until another gate mixes the paths."),
    ID: g("I", "Identity", "flip", 1, ONE, "Does nothing for the length of one gate."),
    SX: g("√X", "√X", "mix", 1, ONE, "Half of a NOT: two of them make an X. Real chips build most gates from this one."),
    SXDG: g("√X†", "√X dagger", "mix", 1, ONE, "Undoes a half NOT."),
    S: g("S", "S", "phase", 1, 0, "Turns the phase of 1 by 90°. Two of them make a Z."),
    SDG: g("S†", "S dagger", "phase", 1, 0, "Undoes an S gate."),
    T: g("T", "T", "phase", 1, 0, "Turns the phase of 1 by 45°. Two of them make an S."),
    TDG: g("T†", "T dagger", "phase", 1, 0, "Undoes a T gate."),
    P: g("P", "Phase", "phase", 1, 0, "Turns the phase of 1 by any angle you choose.", angle),
    RZ: g("RZ", "RZ rotation", "phase", 1, 0, "Turns 0 and 1 in opposite directions, half the angle each.", angle),
    RX: g("RX", "RX rotation", "mix", 1, ONE, "Tips the qubit about the X axis, so the odds shift gradually.", angle),
    RY: g("RY", "RY rotation", "mix", 1, ONE, "Tips the qubit about the Y axis. It sets any odds without adding phase.", angle),
    U: g("U", "U", "mix", 1, ONE, "Every single-qubit gate in one. θ sets the odds, φ and λ set the phases.", { params: ["θ", "φ", "λ"] }),
    SWAP: g("SWAP", "Swap", "flip", 2, 3 * TWO, "Exchanges the states of two qubits."),
    ISWAP: g("iSWAP", "iSwap", "mix", 2, 2 * TWO, "Exchanges two qubits, and turns the phase by 90° where they differ. Some chips do this more easily than a plain swap."),
    RXX: g("RXX", "RXX", "mix", 2, TWO, "Rotates two qubits together. Ion-trap machines use this as their native gate.", angle),
    RYY: g("RYY", "RYY", "mix", 2, TWO, "Rotates two qubits together about Y. With RXX it moves an excitation from one qubit to the other.", angle),
    RZZ: g("RZZ", "RZZ", "phase", 2, TWO, "Shifts the phase depending on whether two qubits agree. Common in optimisation circuits.", angle),
    RZX: g("RZX", "RZX", "mix", 2, TWO, "Turns the second qubit about X, one way or the other depending on the first. IBM chips build their CNOT from it.", angle),
    M: g("M", "Measure", "tool", 1, 1, "Reads the qubit into its classical bit. The superposition is gone afterwards."),
    RESET: g("|0⟩", "Reset", "tool", 1, 1, "Puts the qubit back to 0, whatever it was."),
    DELAY: g("Wait", "Delay", "tool", 1, 0, "Leaves the qubit idle. Turn on noise to see what that costs.", { params: ["Time"] }),
    BARRIER: g("┆", "Barrier", "tool", 1, 0, "Keeps the gates before it apart from the gates after it. It doesn’t change the state."),
    DISC: g("Disc", "Phase disc", "tool", 1, 0, "Shows every qubit at this point of the circuit. It only looks, so it changes nothing."),
};

/** Drawn across every qubit */
export const spans = (gate: GateId) => gate === "BARRIER" || gate === "DISC";
/** Not a gate of its own: dropped on a circuit, it makes the gate there depend on one more qubit */
export const CONTROL = "CONTROL";
export const CONTROL_DOES = "Makes a gate act only when this qubit is 1. Add more to the same gate for two or more controls.";
/** Not a gate either: it makes the gate it is dropped on wait for a classical bit */
export const IF = "IF";
export const IF_DOES = "Runs a gate only if a classical bit was read as 1, or a register holds the number you choose.";
export const canWhen = (gate: GateId) => GATES[gate].family !== "tool" || gate === "RESET";
/** Gates that turn two qubits together wear a letter at each end */
export const ENDS: Partial<Record<GateId, string>> = { RXX: "XX", RYY: "YY", RZZ: "ZZ", RZX: "ZX" };
/** The kind a gate belongs to on the circuit. Controls keep the colour of the gate they act on, and part of a flip or a Hadamard is no longer a plain one */
export const kindOf = ({ gate, power }: Pick<Op, "gate" | "power">): Family => {
    const { family } = GATES[gate];
    return power && (family === "had" || family === "flip") ? "mix" : family;
};
/** Where the angle of a joined gate is written, in wires from the top: halfway, or in the nearest gap when a wire it uses is there */
export function labelRow({ gate, wires, controls = 0 }: Pick<Op, "gate" | "wires" | "controls">): number {
    const ends = ENDS[gate] ? wires.slice(controls) : wires;
    const middle = (Math.min(...ends) + Math.max(...ends)) / 2;
    return wires.includes(middle) ? middle + 0.5 : middle;
}
export const canControl = (gate: GateId) => GATES[gate].family !== "tool" && gate !== "ID";
/** Gates that can be raised to a power. U and the swaps have no short way to write one in code */
export const canPower = ({ gate }: Pick<Op, "gate">) => canControl(gate) && !["U", "SWAP", "ISWAP"].includes(gate);
/** Ready-made gates that change with time, as they sit in the palette */
export const TIMED = { "X^t": "X", "Y^t": "Y", "Z^t": "Z" } as const;
export type Timed = keyof typeof TIMED;
export const isTimed = (id: string): id is Timed => Object.hasOwn(TIMED, id);
/** The controlled gates people reach for most. Dropping controls on a gate makes these and every other */
export const MADE = {
    CX: ["X", 1, "CNOT"], CCX: ["X", 2, "Toffoli"],
} as const satisfies Record<string, readonly [GateId, number, string]>;
export type Made = keyof typeof MADE;
export const isMade = (id: string): id is Made => Object.hasOwn(MADE, id);
/** Anything that can be picked up in the palette */
export type Piece = GateId | typeof CONTROL | typeof IF | Timed | Made;
/** What a palette tile puts on the circuit */
export function pieceOf(id: Exclude<Piece, typeof CONTROL | typeof IF>): { gate: GateId; controls?: number; power?: string } {
    return isMade(id) ? { gate: MADE[id][0], controls: MADE[id][1] } : isTimed(id) ? { gate: TIMED[id], power: "t" } : { gate: id };
}
const CALLED: Partial<Record<GateId, string>> = { X: "NOT", Y: "Y", Z: "Z", H: "Hadamard", P: "phase", SWAP: "swap", ISWAP: "iSwap" };
/** "Hadamard", "Controlled Hadamard", "Doubly controlled Hadamard" */
export function nameOf({ gate, controls = 0 }: Pick<Op, "gate" | "controls">): string {
    if (!controls) return GATES[gate].name;
    if (gate === "X" && controls === 2) return "Toffoli";
    const base = CALLED[gate] ?? GATES[gate].label;
    return controls > 3 ? `${base} with ${controls} controls` : `${["Controlled", "Doubly controlled", "Triply controlled"][controls - 1]} ${base}`;
}
export function doesOf({ gate, controls = 0 }: Pick<Op, "gate" | "controls">): string {
    if (!controls) return GATES[gate].does;
    if (gate === "X" && controls === 1) return "Flips the target when the control is 1. This is how qubits become entangled.";
    return `Acts only when ${controls > 1 ? "every" : "the"} control is 1. ${GATES[gate].does}`;
}
/** Microseconds. Controls are costly: chips break them down into many two-qubit gates. */
export function timeOf({ gate, controls: n = 0, params }: Op): number {
    if (gate === "DELAY") return params?.[0] ?? 0;
    if (!n) return GATES[gate].time;
    const spread = (k: number) => (k < 2 ? 1 : 12 * k - 18); // two-qubit gates needed for k controls
    return TWO * (GATES[gate].wires > 1 ? 2 + spread(gate === "SWAP" ? n + 1 : n) : spread(n));
}

export const GROUPS: { name: string; gates: Piece[] }[] = [
    { name: "Basic", gates: ["H", "X", "Y", "Z", "ID", "SX", "SXDG"] },
    { name: "Phase", gates: ["S", "SDG", "T", "TDG", "P"] },
    { name: "Rotate", gates: ["RX", "RY", "RZ", "U"] },
    { name: "Over time", gates: ["X^t", "Y^t", "Z^t"] },
    { name: "Control", gates: [CONTROL, "CX", "CCX"] },
    // RYY and RZX still open from links and imported code
    { name: "Two qubits", gates: ["SWAP", "ISWAP", "RXX", "RZZ"] },
    { name: "Circuit", gates: ["M", IF, "RESET", "BARRIER", "DELAY", "DISC"] },
];

export const MAX_QUBITS = 6;
export const MAX_OPS = 200;
const MAX_COL = 60;

export const defaultParams = (gate: GateId): number[] | undefined =>
    gate === "DELAY" ? [20] : gate === "U" ? [0.5, 0, 1] : GATES[gate].params ? [0.5] : undefined;
export const touches = (o: Op, wire: number) => wire >= Math.min(...o.wires) && wire <= Math.max(...o.wires);

/* --------------------------------------------------------------- Registers */
export const MAX_BITS = 6;
export const quantum = (doc: Doc): Reg[] => doc.q ?? [{ name: "q", size: doc.qubits }];
export const classical = (doc: Doc): Reg[] => doc.c ?? [{ name: "c", size: doc.qubits }];
export const total = (regs: Reg[]) => regs.reduce((sum, r) => sum + r.size, 0);
const plain = (regs: Reg[], name: string) => regs.length === 1 && regs[0].name === name;

/** One entry for each wire, in order: q0, q1, anc0 */
export const wireNames = (regs: Reg[], bracket = false) =>
    regs.flatMap(({ name, size }) => Array.from({ length: size }, (_, i) => (bracket || /\d$/.test(name) ? `${name}[${i}]` : `${name}${i}`)));

/** A reading the way Qiskit prints it: last register first, highest bit first */
export function reading(value: number, regs: Reg[]): string {
    let from = 0;
    return regs.map(({ size }) => {
        const part = ((value >> from) & (2 ** size - 1)).toString(2).padStart(size, "0");
        from += size;
        return part;
    }).reverse().join(" ");
}

// Words OpenQASM 3 or this file's own output already use
const TAKEN = new Set("include input output const let gate def box delay reset measure barrier bit qubit int uint float angle bool complex array duration stretch if else for while in return ctrl negctrl inv pow gphase pi tau euler out cu u u1 u2 u3 cphase phase cx cy cz ch cp crx cry crz ccx cswap ug".split(" ").concat(Object.keys(GATES).filter((g) => g !== "M" && g !== "DISC").map((g) => g.toLowerCase())));
/** Says what is wrong with a register name, or null if it will do */
export function nameProblem(name: string, others: string[]): string | null {
    if (!/^[a-z][A-Za-z0-9_]{0,11}$/.test(name)) return "Start with a small letter, then letters, numbers or _";
    if (TAKEN.has(name)) return `“${name}” already means something in OpenQASM`;
    return others.includes(name) ? `“${name}” is taken` : null;
}
export const freeName = (doc: Doc, pool: string[]) => {
    const used = [...quantum(doc), ...classical(doc)].map((r) => r.name);
    return pool.find((n) => !used.includes(n)) ?? "r9";
};

/** For each new position, where it was before, or -1 if it is new */
function origins(before: Reg[], after: (Reg & { was?: number })[]): number[] {
    const start = before.map((_, i) => total(before.slice(0, i)));
    return after.flatMap(({ size, was }) => Array.from({ length: size }, (_, i) => (was !== undefined && i < before[was].size ? start[was] + i : -1)));
}
type Change = (Reg & { was?: number })[];
const bare = (regs: Change): Reg[] => regs.map(({ name, size }) => ({ name, size }));

/** Points conditions at where their bit or register has gone. One that is gone gives way to one that is left */
const retest = (op: Op, bit: (at: number) => number, reg: (at: number) => number = (at) => at): Op =>
    op.when ? { ...op, when: { ...op.when, at: Math.max(0, (op.when.on === "bit" ? bit : reg)(op.when.at)) } } : op;
/** `when` within the registers there are, and the bits it stands for */
export function whenOf(when: When, regs: Reg[]): { when: When; test: { mask: number; want: number } } {
    const at = Math.min(when.at, (when.on === "bit" ? total(regs) : regs.length) - 1);
    // A register of one bit is that bit
    if (when.on === "reg" && regs[at].size === 1) return whenOf({ on: "bit", at: total(regs.slice(0, at)), value: when.value & 1 }, regs);
    const [from, size] = when.on === "bit" ? [at, 1] : [total(regs.slice(0, at)), regs[at].size];
    const value = when.value & (2 ** size - 1);
    return { when: { ...when, at, value }, test: { mask: (2 ** size - 1) << from, want: value << from } };
}
/** "c0 is 1" or "c is 3" */
export function whenText(when: When, regs: Reg[]): string {
    const { at, value } = whenOf(when, regs).when;
    return `${when.on === "bit" ? wireNames(regs)[at] : regs[at].name} is ${value}`;
}

/** Changes the quantum registers. Gates follow their qubits; those that lose one are removed. */
export function setQuantum(doc: Doc, after: Change): Doc {
    const from = origins(quantum(doc), after);
    const count = from.length;
    const ops = doc.ops.map((o): Op => {
        // Without registers of your own, each qubit has the bit of its number
        if (!doc.c) o = retest(o, (at) => from.indexOf(at));
        if (spans(o.gate) && o.wires.length === doc.qubits) return { ...o, wires: from.map((_, i) => i) };
        const wires = o.wires.map((w) => from.indexOf(w));
        return { ...o, wires: spans(o.gate) ? wires.filter((w) => w >= 0) : wires };
    }).filter((o) => o.wires.length && o.wires.every((w) => w >= 0));
    return { ...doc, qubits: count, ops, q: plain(after, "q") ? undefined : bare(after) };
}

/** Changes the classical registers. Measurements keep their bit, or move to one that is left. */
export function setClassical(doc: Doc, after: Change): Doc {
    const from = origins(classical(doc), after);
    const bits = total(classical(doc));
    const ops = doc.ops.map((o) => {
        if (o.gate !== "M") return retest(o, (at) => from.indexOf(at), (at) => after.findIndex((r) => r.was === at));
        const at = from.indexOf(Math.min(o.bit ?? o.wires[0], bits - 1));
        return { ...o, bit: at < 0 ? undefined : at };
    });
    return { ...doc, ops, c: bare(after) };
}

const kept = (regs: Reg[]): Change => regs.map((r, was) => ({ ...r, was }));
const grown = (regs: Reg[], i: number) => kept(regs).map((r, k) => (k === i ? { ...r, size: r.size + 1 } : r));
/** The register that holds a wire or bit */
export function holder(regs: Reg[], at: number): number {
    let end = 0;
    return regs.findIndex((r) => at < (end += r.size));
}
const without = (regs: Reg[], at: number): Reg[] => { const i = holder(regs, at); return regs.map((r, k) => (k === i ? { ...r, size: r.size - 1 } : r)).filter((r) => r.size); };

/** One more qubit, or classical bit, at the end of a register */
export const addQubit = (doc: Doc, reg: number): Doc => (doc.qubits < MAX_QUBITS ? setQuantum(doc, grown(quantum(doc), reg)) : doc);
export const addBit = (doc: Doc, reg: number): Doc => (total(classical(doc)) < MAX_BITS ? setClassical(doc, grown(classical(doc), reg)) : doc);

/** Takes one qubit out, wherever it is, along with the gates on it */
export function removeQubit(doc: Doc, wire: number): Doc {
    if (doc.qubits === 1) return doc;
    const last = total(classical(doc)) - 1;
    const ops = doc.ops
        // Bits of your own stay where they are, even as qubits renumber
        .map((o) => (o.gate === "M" && doc.c ? { ...o, bit: Math.min(o.bit ?? o.wires[0], last) } : o))
        .map((o) => (spans(o.gate) ? { ...o, wires: o.wires.filter((w) => w !== wire) } : o))
        .filter((o) => o.wires.length && !o.wires.includes(wire))
        .map((o) => ({ ...(doc.c ? o : retest(o, (at) => (at > wire ? at - 1 : at))), wires: o.wires.map((w) => (w > wire ? w - 1 : w)) }));
    const q = without(quantum(doc), wire);
    return { ...doc, qubits: doc.qubits - 1, ops, q: plain(q, "q") ? undefined : q };
}

/** Takes one classical bit out. Measurements that wrote to it move to one that is left */
export function removeBit(doc: Doc, bit: number): Doc {
    const regs = classical(doc);
    if (total(regs) === 1) return doc;
    const gone = holder(regs, bit);
    const ops = doc.ops.map((o) => {
        if (o.gate !== "M") return retest(o, (at) => (at > bit ? at - 1 : at), (at) => (at > gone && regs[gone].size === 1 ? at - 1 : at));
        const old = Math.min(o.bit ?? o.wires[0], total(regs) - 1);
        return { ...o, bit: old === bit ? undefined : old > bit ? old - 1 : old };
    });
    return { ...doc, ops, c: without(regs, bit) };
}

/* ------------------------------------------------------------------ Layout */
const lowest = (op: Op, qubits: number) => (op.gate === "M" || op.when ? qubits - 1 : Math.max(...op.wires));

/**
 * Gives every operation a column. Left alignment slides each one as far left as it can go;
 * free alignment keeps the column asked for unless something is in the way. A box moves as a
 * block, so nothing else can sit between its gates. A measurement, or a gate that waits for a
 * bit, keeps its column free all the way down, because its line runs to the classical register.
 */
export function arrange(doc: Doc): Placed[] {
    const { qubits, ops, free } = doc;
    const lastBit = total(classical(doc)) - 1;
    const next = Array<number>(qubits).fill(0);
    const done = new Set<number>();
    const out: Placed[] = [];

    const put = (op: Op, front: number[]) => {
        const lo = Math.min(...op.wires);
        const hi = lowest(op, qubits);
        const col = Math.max(...front.slice(lo, hi + 1), free ? op.at ?? 0 : 0);
        front.fill(col + 1, lo, hi + 1);
        out.push(op.gate === "M" ? { ...op, col, bit: Math.min(op.bit ?? op.wires[0], lastBit) } : op.when ? { ...op, col, ...whenOf(op.when, classical(doc)) } : { ...op, col });
        done.add(op.id);
    };

    for (const op of ops) {
        if (done.has(op.id)) continue;
        if (op.box === undefined) { put(op, next); continue; }
        const members = ops.filter((o) => o.box === op.box);
        const lo = Math.min(...members.flatMap((o) => o.wires));
        const hi = Math.max(...members.map((o) => lowest(o, qubits)));
        const inner = Array<number>(qubits).fill(Math.max(...next.slice(lo, hi + 1)));
        members.forEach((m) => put(m, inner));
        next.fill(Math.max(...inner.slice(lo, hi + 1)), lo, hi + 1);
    }
    return out.sort((a, b) => a.col - b.col);
}

export const depthOf = (placed: Placed[]) => placed.reduce((d, o) => Math.max(d, o.col + 1), 0);

/**
 * How many layers of operations the circuit needs, one after another. Barriers hold later gates
 * back without being a layer, and phase discs don't count at all. `drawn` gives each measurement
 * a layer to itself, as on screen; without it, qubits can be measured together, as Qiskit counts.
 */
export function layers(placed: Placed[], qubits: number, bits: number, drawn: boolean, counts: (o: Op) => boolean = () => true): number {
    const front = Array<number>(qubits + bits).fill(0);
    for (const o of placed) {
        if (o.gate === "DISC") continue;
        const read = o.test ? Array.from({ length: bits }, (_, i) => i).filter((i) => (o.test!.mask >> i) & 1).map((i) => qubits + i) : [];
        const wires = o.test && drawn ? Array.from({ length: qubits - Math.min(...o.wires) }, (_, i) => Math.min(...o.wires) + i) : o.gate !== "M" ? [...o.wires, ...read] : drawn ? Array.from({ length: qubits - o.wires[0] }, (_, i) => o.wires[0] + i) : [o.wires[0], qubits + o.bit!];
        const level = Math.max(...wires.map((w) => front[w])) + Number(o.gate !== "BARRIER" && counts(o));
        for (const w of wires) front[w] = level;
    }
    return Math.max(...front);
}

export interface Frame { id: number; label: string; left: number; right: number; top: number; bottom: number }
export function frames(doc: Doc, placed: Placed[]): Frame[] {
    return [...new Set(placed.flatMap((o) => (o.box === undefined ? [] : [o.box])))].map((id) => {
        const members = placed.filter((o) => o.box === id);
        const wires = members.flatMap((o) => o.wires);
        const cols = members.map((o) => o.col);
        return { id, label: doc.boxes?.[id] ?? "", left: Math.min(...cols), right: Math.max(...cols), top: Math.min(...wires), bottom: Math.max(...wires) };
    });
}

/** Writes the current columns back, in order, ready for a change. */
export const settle = (doc: Doc): Op[] => {
    const own = new Map(doc.ops.map((o) => [o.id, o]));
    return arrange(doc).map(({ id, col }) => ({ ...own.get(id)!, at: col }));
};

/** Puts an operation in front of whatever sits at `col`; later ones move right if needed. */
export function insert(doc: Doc, op: Op, col: number): Doc {
    const placed = arrange(doc);
    const lo = Math.min(...op.wires);
    const hi = Math.max(...op.wires);
    const home = frames(doc, placed).find((f) => col >= f.left && col <= f.right && lo >= f.top && hi <= f.bottom);
    const at = placed.findIndex((o) => o.col >= col);
    const ops = settle(doc);
    ops.splice(at < 0 ? ops.length : at, 0, { ...op, at: Math.min(col, MAX_COL), box: home?.id });
    return { ...doc, ops };
}

/** Moves several operations together, keeping their arrangement, or places copies of them */
export function shiftAll(doc: Doc, ids: number[], columns: number, rows: number, copy = false): { doc: Doc; ids: number[] } {
    const chosen = arrange(doc).filter((o) => ids.includes(o.id));
    if (!chosen.length || (copy && doc.ops.length + chosen.length > MAX_OPS)) return { doc, ids };
    // Stop at the edges as one block. Barriers and discs cross every wire, so they only move sideways
    const wires = chosen.filter((o) => !spans(o.gate)).flatMap((o) => o.wires);
    const by = wires.length ? Math.max(-Math.min(...wires), Math.min(doc.qubits - 1 - Math.max(...wires), rows)) : 0;
    const right = Math.max(columns, -Math.min(...chosen.map((o) => o.col)));
    let free = Math.max(0, ...doc.ops.map((o) => o.id));
    const names = new Map(chosen.map((o) => [o.id, copy ? ++free : o.id]));
    // Mark their places first, so taking the originals out can't shift where they are headed
    let next = doc;
    let slip = 0;
    chosen.forEach(({ col, ...op }, i) => {
        const before = arrange(next).find((o) => o.col >= col + right + slip)?.col;
        const at = col + right + (before === undefined ? 0 : slip);
        next = insert(next, { ...op, id: -1 - i, wires: spans(op.gate) ? op.wires : op.wires.map((w) => w + by) }, at);
        // In left alignment gates pack together, so follow where this one really went
        slip = Math.max(0, arrange(next).find((o) => o.id === -1 - i)!.col - (col + right));
    });
    const ops = next.ops.filter((o) => copy || !ids.includes(o.id)).map((o) => (o.id < 0 ? { ...o, id: names.get(chosen[-1 - o.id].id)! } : o));
    return { doc: { ...next, ops }, ids: chosen.map((o) => names.get(o.id)!) };
}

/** Puts a whole circuit after this one, from the first qubit down. Gives words if there isn't room */
export function append(doc: Doc, more: Doc): { doc: Doc; ids: number[] } | string {
    if (doc.ops.length + more.ops.length > MAX_OPS) return `Together that is ${doc.ops.length + more.ops.length} gates, and the composer holds ${MAX_OPS}.`;
    let next = doc;
    while (next.qubits < more.qubits) next = addQubit(next, quantum(next).length - 1);
    const id = Math.max(0, ...doc.ops.map((o) => o.id));
    const box = Math.max(0, ...Object.keys(doc.boxes ?? {}).map(Number));
    // In freeform the new gates start past everything already there
    const from = depthOf(arrange(next));
    const cols = new Map(arrange(more).map((o) => [o.id, o.col]));
    const added = more.ops.map((o, i): Op => ({ ...o, id: id + 1 + i, box: o.box === undefined ? undefined : o.box + box, at: Math.min(MAX_COL, from + cols.get(o.id)!) }));
    const boxes = Object.fromEntries(Object.entries(more.boxes ?? {}).map(([k, label]) => [Number(k) + box, label]));
    return { doc: { ...next, ops: [...(doc.free ? settle(next) : next.ops), ...added], boxes: { ...next.boxes, ...boxes } }, ids: added.map((o) => o.id) };
}

/** Boxes the chosen operations, along with anything caught between them. */
export function group(doc: Doc, ids: number[], label: string): Doc {
    const placed = arrange(doc);
    let members = placed.filter((o) => ids.includes(o.id));
    if (!members.length) return doc;
    for (;;) {
        const wires = members.flatMap((o) => o.wires);
        const cols = members.map((o) => o.col);
        const [lo, hi, left, right] = [Math.min(...wires), Math.max(...wires), Math.min(...cols), Math.max(...cols)];
        const old = new Set(members.map((o) => o.box).filter((b) => b !== undefined));
        const grown = placed.filter((o) =>
            (o.col >= left && o.col <= right && Math.min(...o.wires) <= hi && Math.max(...o.wires) >= lo) || (o.box !== undefined && old.has(o.box)));
        if (grown.length === members.length) break;
        members = grown;
    }
    const inside = new Set(members.map((o) => o.id));
    const id = Math.max(0, ...Object.keys(doc.boxes ?? {}).map(Number)) + 1;
    const ops = settle(doc).map((o) => (inside.has(o.id) ? { ...o, box: id } : o));
    return { ...doc, ops, boxes: { ...doc.boxes, [id]: label } };
}

export const ungroup = (doc: Doc, box: number): Doc => ({ ...doc, ops: settle(doc).map((o) => (o.box === box ? { ...o, box: undefined } : o)) });

/** Starts on the chosen wire, then takes the nearest ones below, or above at the bottom edge. */
export function defaultWires(gate: GateId, wire: number, qubits: number, controls = 0): number[] {
    if (spans(gate)) return Array.from({ length: qubits }, (_, i) => i);
    const below = Array.from({ length: qubits - wire - 1 }, (_, i) => wire + 1 + i);
    const above = Array.from({ length: wire }, (_, i) => wire - 1 - i);
    return [wire, ...below, ...above].slice(0, GATES[gate].wires + controls);
}

/**
 * Drops a control on a wire. On a gate, or in the same column as one, that gate gains a
 * control. On an empty stretch it starts a controlled NOT. Gives words if it can't be done.
 */
export function addControl(doc: Doc, wire: number, col: number): { doc: Doc; id: number } | string {
    if (doc.qubits < 2) return "A control needs a second qubit.";
    const column = arrange(doc).filter((o) => o.col === col);
    const here = column.find((o) => touches(o, wire));
    if (here && !canControl(here.gate)) return `${GATES[here.gate].name} can’t take a control.`;
    const reach = (o: Op) => Math.min(...o.wires.map((w) => Math.abs(w - wire)));
    const op = here ?? column.filter((o) => canControl(o.gate)).sort((a, b) => reach(a) - reach(b))[0];
    if (!op) {
        if (doc.ops.length >= MAX_OPS) return "This circuit is full.";
        const id = Math.max(0, ...doc.ops.map((o) => o.id)) + 1;
        return { doc: insert(doc, { id, gate: "X", controls: 1, wires: [wire, wire + 1 < doc.qubits ? wire + 1 : wire - 1] }, col), id };
    }
    // Dropped on the gate itself, the control goes to the nearest qubit it isn't using, empty ones first
    const busy = (w: number) => column.some((o) => o !== op && touches(o, w));
    const free = Array.from({ length: doc.qubits }, (_, w) => w).filter((w) => !op.wires.includes(w));
    const control = op.wires.includes(wire)
        ? free.sort((a, b) => Number(busy(a)) - Number(busy(b)) || Math.abs(a - wire) - Math.abs(b - wire) || a - b)[0]
        : wire;
    if (control === undefined) return "This gate already uses every qubit. Add a qubit first.";
    const count = op.controls ?? 0;
    const settled = settle(doc).map((o) => (o.id === op.id ? { ...o, controls: count + 1, wires: [...o.wires.slice(0, count), control, ...o.wires.slice(count)] } : o));
    if (op.box === undefined) return { doc: { ...doc, ops: settled }, id: op.id };
    // A box moves as one block and has just grown, so what came before this gate has to come before the box
    const cols = new Map(arrange(doc).map((o) => [o.id, o.col]));
    const before = settled.filter((o) => o.box !== op.box && cols.get(o.id)! < col);
    return { doc: { ...doc, ops: [...before, ...settled.filter((o) => !before.includes(o))] }, id: op.id };
}

/**
 * Drops an "if" on a wire. The gate there waits for a classical bit; on an empty stretch it starts
 * a NOT that does. The bit is the one read last before it.
 */
export function addWhen(doc: Doc, wire: number, col: number): { doc: Doc; id: number } | string {
    const placed = arrange(doc);
    const here = placed.find((o) => o.col === col && touches(o, wire));
    if (here && !canWhen(here.gate)) return `${GATES[here.gate].name} can’t depend on a bit.`;
    if (!here && doc.ops.length >= MAX_OPS) return "This circuit is full.";
    const read = placed.filter((o) => o.gate === "M" && o.col < col);
    const when: When = { on: "bit", at: read.at(-1)?.bit ?? 0, value: 1 };
    if (here) return { doc: { ...doc, ops: settle(doc).map((o) => (o.id === here.id ? { ...o, when: o.when ?? when } : o)) }, id: here.id };
    const id = Math.max(0, ...doc.ops.map((o) => o.id)) + 1;
    return { doc: insert(doc, { id, gate: "X", wires: [wire], when }, col), id };
}

/** Takes one control off a gate */
export const dropControl = (doc: Doc, id: number, wire: number): Doc => ({
    ...doc, ops: settle(doc).map((o) => (o.id === id && o.wires.indexOf(wire) < (o.controls ?? 0) ? { ...o, controls: o.controls! - 1 || undefined, wires: o.wires.filter((w) => w !== wire) } : o)),
});

/* ------------------------------------------------------------------ Angles */
export function angleText(x: number, pi = "π"): string {
    if (Math.abs(x) < 1e-9) return "0";
    for (let d = 1; d <= 64; d++) {
        const n = Math.round(Math.abs(x) * d);
        if (n && Math.abs(Math.abs(x) * d - n) < 1e-7) {
            return `${x < 0 ? "-" : ""}${n === 1 ? "" : pi === "π" ? n : `${n}*`}${pi}${d === 1 ? "" : `/${d}`}`;
        }
    }
    return String(Number((x * Math.PI).toFixed(pi === "π" ? 4 : 8))); // short on screen, exact enough in code
}

/** Fractions of π stay whole. Other angles, such as tuned ones, keep two decimals so they fit on a gate tile */
export function tileAngle(x: number): string {
    const text = angleText(x);
    return (text === "0" || text.includes("π") ? text : (x * Math.PI).toFixed(2)).replace("-", "−");
}

/** Reads pi/3, 2π/5, -0.5pi, 45° or plain radians. Gives a multiple of π, or null. */
export function parseAngle(text: string): number | null {
    const t = text.replace(/\s+/g, "").toLowerCase().replace(/π/g, "pi");
    const pi = /^([+-]?)(\d*\.?\d*)\*?pi(?:\/(\d+\.?\d*))?$/.exec(t);
    const degrees = /^([+-]?\d+\.?\d*)(?:°|deg)$/.exec(t);
    const x = pi ? (pi[1] === "-" ? -1 : 1) * (pi[2] ? Number(pi[2]) : 1) / Number(pi[3] ?? 1)
        : degrees ? Number(degrees[1]) / 180
            : /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) / Math.PI : NaN;
    return Number.isFinite(x) && Math.abs(x) <= 4 ? x : null;
}

/** Gates of a fixed size as a turn about an axis, for powers that go only part of the way */
const TURNS: Partial<Record<GateId, [string, number]>> = { X: ["rx", 1], Y: ["ry", 1], Z: ["p", 1], SX: ["rx", 0.5], SXDG: ["rx", -0.5], S: ["p", 0.5], SDG: ["p", -0.5], T: ["p", 0.25], TDG: ["p", -0.25] };

/** How far the plain gate turns, in multiples of π */
export const wholeTurn = ({ gate, params }: Pick<Op, "gate" | "params">) => params?.[0] ?? TURNS[gate]?.[1] ?? 1;

/** Part of a U gate, turning about its own axis, as the angles of another U */
function partU([theta, phi, lambda]: number[], share: number): number[] {
    const [t, p, l] = [theta, phi, lambda].map((x) => x * Math.PI);
    const whole = Math.atan2(Math.sin(p + l), Math.cos(p + l)) / 2; // the phase both levels share
    const [c, s] = [Math.cos(t / 2), Math.sin(t / 2)];
    const [w, x, y, z] = [c * Math.cos(whole), s * Math.sin(l - whole), s * Math.cos(l - whole), c * Math.sin(whole)];
    const half = Math.acos(Math.max(-1, Math.min(1, w)));
    if (Math.sin(half) < 1e-9) return [0, 0, 0];
    const k = Math.sin(half * share) / Math.sin(half);
    const [w2, x2, y2, z2] = [Math.cos(half * share), x * k, y * k, z * k];
    const [sum, difference] = [Math.atan2(z2, w2), Math.atan2(x2, y2)];
    return [2 * Math.atan2(Math.hypot(x2, y2), Math.hypot(w2, z2)), sum - difference, sum + difference].map((a) => a / Math.PI);
}

/* -------------------------------------------------------------------- Code */
export type Language = "qiskit" | "qasm";
export interface CodeLine { text: string; op?: number }

export function toCode(doc: Doc, all: Placed[], language: Language): CodeLine[] {
    const placed = all.filter((o) => o.gate !== "DISC"); // only for looking at, so there is nothing to run
    const { qubits: n } = doc;
    const qiskit = language === "qiskit";
    const measured = placed.some((o) => o.gate === "M");
    const declared = measured || placed.some((o) => o.when); // whether the code needs its classical bits
    const used = new Set(placed.map((o) => o.gate));
    const [qs, cs] = [quantum(doc), classical(doc)];
    const [q, c] = [wireNames(qs, true), wireNames(cs, true)];
    const simple = plain(qs, "q") && (plain(cs, "c") || !declared);
    const regs = (kind: string, list: Reg[]) => list.map((r) => `${kind}(${r.size}, "${r.name}")`);

    /** Controlled gates each language has a name for. The rest are spelled out from the plain gate */
    const known = (o: Op) => {
        const name = "c".repeat(o.controls ?? 0) + o.gate.toLowerCase();
        return !o.controls || ["cx", "cy", "cz", "ch", "cp", "crx", "cry", "crz", "ccx", "cswap"].includes(name) ? name : null;
    };
    const calls = new Set<string>(); // functions the formulas use
    /** The angle a gate makes to its power: worked out in Qiskit, a number in OpenQASM */
    const angleOf = (power: string, whole: number) => {
        const f = formulaOf(power)!;
        if (!f.moves || !qiskit || !whole) return angleText(whole * powerAt(power, MOMENT), "pi");
        for (const [word] of f.code.matchAll(/[a-z]+/g)) if (word !== "t" && word !== "abs") calls.add(word);
        calls.add("pi");
        return `${angleText(whole, "pi")}*${/^(\w+|\w+\([^()]*\))$/.test(f.code) ? f.code : `(${f.code})`}`;
    };
    const library = new Set<string>(); // gates the Qiskit code has to import by name
    const write = (o: Placed, given?: string): string => {
        const name = known(o);
        const count = o.controls ?? 0;
        const at = o.wires.map((w) => q[w]).join(", ");
        const angles = given ?? (o.params ?? []).map((x) => angleText(x, "pi")).join(", ");
        if (o.gate === "M") return qiskit ? `qc.measure(${o.wires[0]}, ${o.bit})` : `${c[o.bit!]} = measure ${at};`;
        if (o.gate === "DELAY") return qiskit ? `qc.delay(${o.params![0]}, ${o.wires[0]}, unit="us")` : `delay[${o.params![0]}us] ${at};`;
        if (o.power) {
            const how = `  ${qiskit ? "#" : "//"} ${GATES[o.gate].label}^${/^\w+$/.test(o.power) ? o.power : `(${o.power})`}${!qiskit && moves(o.power) ? ` at t = ${MOMENT}` : ""}`;
            const plain = { ...o, power: undefined };
            const [axis, whole] = TURNS[o.gate] ?? ["", 1];
            if (o.params) return write(plain, angleOf(o.power, o.params[0])) + how;
            const angle = angleOf(o.power, whole);
            const turn = (gate: string, by: string) => (qiskit ? `qc.${gate}(${by}, ${o.wires[count]});` : `${gate}(${by}) ${q[o.wires[count]]};`);
            const middle = write({ ...plain, gate: "P", params: [0] }, angle);
            if (axis === "p") return middle + how;
            if (axis && !count) return turn(axis, angle).replace(qiskit ? /;$/ : /$^/, "") + how;
            // Turn the gate's axis onto Z, change the phase, and turn it back. That stays exact with controls
            const [there, back] = axis === "rx" ? ["ry(-pi/2)", "ry(pi/2)"] : axis === "ry" ? ["rx(pi/2)", "rx(-pi/2)"] : ["ry(-pi/4)", "ry(pi/4)"];
            const [a, b] = [there, back].map((x) => { const [, g, by] = /^(\w+)\((.*)\)$/.exec(x)!; return turn(g, by); });
            return `${a} ${middle}${qiskit ? ";" : ""} ${qiskit ? b.slice(0, -1) : b}${how}`;
        }
        if (qiskit && !name) {
            if (o.gate === "X") return `qc.mcx([${o.wires.slice(0, count).join(", ")}], ${o.wires[count]})`;
            const kind = `${{ SDG: "Sdg", TDG: "Tdg", SXDG: "SXdg", P: "Phase", SWAP: "Swap", ISWAP: "iSwap" }[o.gate as string] ?? o.gate}Gate`;
            library.add(kind);
            return `qc.append(${kind}(${angles}).control(${count}), [${o.wires.join(", ")}])`;
        }
        if (qiskit) return `qc.${name}(${[angles, ...o.wires].filter((x) => x !== "").join(", ")})`;
        const ctrl = name ? "" : `ctrl${count > 1 ? `(${count})` : ""} @ `;
        if (o.gate === "SXDG") return `${ctrl}inv @ sx ${at};`;
        if (o.gate === "U") return `${ctrl}${count ? "ug" : "U"}(${angles}) ${at};`;
        return `${ctrl}${name ?? o.gate.toLowerCase()}${o.params ? `(${angles})` : ""} ${at};`;
    };

    /** The lines for several gates. Neighbours that wait for the same thing share one `if` */
    const list = (ops: Placed[], indent = ""): CodeLine[] => ops.flatMap((o, i) => {
        if (!o.when) return [{ text: indent + write(o), op: o.id }];
        const same = (b?: Placed) => !!b?.when && b.box === o.box && b.test!.mask === o.test!.mask && b.test!.want === o.test!.want && b.when.on === o.when!.on;
        const { on, at, value } = o.when;
        const head = qiskit ? `with qc.if_test((qc.${on === "bit" ? "clbits" : "cregs"}[${at}], ${value})):` : `if (${on === "bit" ? `${c[at]} == ${value === 1}` : `${cs[at].name} == ${value}`}) {`;
        return [...(same(ops[i - 1]) ? [] : [{ text: indent + head }]), { text: `${indent}    ${write(o)}`, op: o.id }, ...(qiskit || same(ops[i + 1]) ? [] : [{ text: `${indent}}` }])];
    });

    const body: CodeLine[] = [];
    const boxed = new Set<number>();
    placed.forEach((o, i) => {
        if (o.box === undefined) {
            if (i && placed[i - 1].box === undefined) return; // already written, along with the one before
            const end = placed.findIndex((m, k) => k > i && m.box !== undefined);
            body.push(...list(placed.slice(i, end < 0 ? undefined : end)));
            return;
        }
        if (boxed.has(o.box)) return;
        boxed.add(o.box);
        const label = doc.boxes?.[o.box];
        if (qiskit) body.push({ text: `with qc.box(${label ? `label=${JSON.stringify(label)}` : ""}):` });
        else body.push(...(label ? [{ text: `// ${label}` }] : []), { text: "box {" });
        body.push(...list(placed.filter((m) => m.box === o.box), "    "));
        if (!qiskit) body.push({ text: "}" });
    });

    if (qiskit) {
        if (body.some((l) => /\bpi\b/.test(l.text.split("  #")[0])) || placed.some((o) => o.params && o.gate !== "DELAY")) calls.add("pi");
        const maths = [...calls].sort();
        return [
            ...(maths.length ? [{ text: `from math import ${maths.join(", ")}` }] : []),
            { text: `from qiskit import ${simple ? "QuantumCircuit" : declared ? "ClassicalRegister, QuantumCircuit, QuantumRegister" : "QuantumCircuit, QuantumRegister"}` },
            ...(library.size ? [{ text: `from qiskit.circuit.library import ${[...library].sort().join(", ")}` }] : []), { text: "" },
            ...(placed.some((o) => moves(o.power)) ? [{ text: CLOCK_LINE }] : []),
            ...(simple ? [{ text: `qc = QuantumCircuit(${declared || !doc.c ? `${n}, ${total(cs)}` : n})` }] : [
                { text: "qc = QuantumCircuit(" },
                ...[...regs("QuantumRegister", qs), ...(declared ? regs("ClassicalRegister", cs) : [])].map((r) => ({ text: `    ${r},` })),
                { text: ")" },
            ]), ...body,
            ...(measured ? [] : [{ text: simple && !doc.c && !declared ? "qc.measure_all(add_bits=False)" : "qc.measure_all()" }]),
        ];
    }
    // With nothing measured, every qubit is read at the end, into the circuit's own bits if they are there already
    const own = declared && c.length >= n;
    return [
        { text: "OPENQASM 3.0;" }, { text: 'include "stdgates.inc";' }, { text: "" },
        ...(used.has("RZZ") ? [{ text: "gate rzz(t) a, b { cx a, b; rz(t) b; cx a, b; }" }] : []),
        ...(used.has("RYY") ? [{ text: "gate ryy(t) a, b { rx(pi/2) a; rx(pi/2) b; cx a, b; rz(t) b; cx a, b; rx(-pi/2) a; rx(-pi/2) b; }" }] : []),
        ...(used.has("RZX") ? [{ text: "gate rzx(t) a, b { h b; cx a, b; rz(t) b; cx a, b; h b; }" }] : []),
        ...(used.has("ISWAP") ? [{ text: "gate iswap a, b { s a; s b; h a; cx a, b; cx b, a; h b; }" }] : []),
        ...(used.has("RXX") ? [{ text: "gate rxx(t) a, b { h a; h b; cx a, b; rz(t) b; cx a, b; h a; h b; }" }] : []),
        // Tools disagree on the overall phase of a bare U, which a control would turn into a real difference
        ...(placed.some((o) => o.gate === "U" && o.controls) ? [{ text: "gate ug(a, b, c) t { p(c) t; ry(a) t; p(b) t; }" }] : []),
        ...qs.map((r) => ({ text: `qubit[${r.size}] ${r.name};` })),
        ...(declared ? cs.map((r) => ({ text: `bit[${r.size}] ${r.name};` })) : []),
        ...(measured || own ? [] : [{ text: `bit[${n}] ${simple && !declared ? "c" : "out"};` }]), { text: "" },
        ...body, ...(measured ? [] : simple && !declared ? [{ text: "c = measure q;" }] : q.map((name, i) => ({ text: `${own ? c[i] : `out[${i}]`} = measure ${name};` }))),
    ];
}

/* ------------------------------------------------------ Links and autosave */
const packNumber = (x: number) => {
    for (let d = 1; d <= 64; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-7) return d === 1 ? `${Math.round(x)}` : `${Math.round(x * d)}_${d}`;
    return `${Math.round(x * 1e9)}_1000000000`; // a decimal point would read as the start of the next gate
};

/**
 * Compact text form, such as 2~H0.CX0-1 or 1f~RX0@1_2!3 (angle π/2, column 3, free alignment).
 * A gate that waits says for what: X2?b0=1 for a bit, X2?r0=3 for a register. A power comes last, X0^f_sin(pi*t). Each C in front of a gate is one control. Named registers follow the size, 3;q.2,a.1;c.2~M0>1, and > gives a measurement its bit.
 */
export function encode({ qubits, ops, free, boxes, q, c }: Doc): string {
    const regs = (list?: Reg[]) => (list ?? []).map((r) => `${r.name}.${r.size}`).join(",");
    const ids = [...new Set(ops.flatMap((o) => (o.box === undefined ? [] : [o.box])))];
    const list = ops.map((o) =>
        `${"C".repeat(o.controls ?? 0)}${o.gate}${o.wires.join("-")}${o.bit === undefined ? "" : `>${o.bit}`}${o.params ? `@${o.params.map(packNumber).join(",")}` : ""}${free ? `!${o.at ?? 0}` : ""}${o.box === undefined ? "" : `*${ids.indexOf(o.box) + 1}`}${o.when ? `?${o.when.on[0]}${o.when.at}=${o.when.value}` : ""}${o.power ? `^${packPower(o.power)}` : ""}`);
    return [`${qubits}${free ? "f" : ""}${q || c ? `;${regs(q)};${regs(c)}` : ""}`, list.join("."), ...ids.map((id) => encodeURIComponent(boxes?.[id] ?? "").replace(/~/g, "%7E"))].join("~");
}

/** Reads the text form. Links can say anything, so whatever doesn't fit gives null. */
export function decode(text: string | null): Doc | null {
    if (!text || text.length > 20000) return null;
    const [head, list, ...labels] = text.split("~");
    const [, count, free, qText = "", cText = ""] = /^([1-6])(f?)(?:;([^;]*);([^;]*))?$/.exec(head) ?? [];
    if (!count || list === undefined || labels.length > 40) return null;
    const qubits = Number(count);
    const parts = list ? list.split(".") : [];
    const regs = (text: string): Reg[] | undefined | null => {
        if (!text) return undefined;
        const found = text.split(",").map((t) => ({ name: t.split(".")[0], size: Number(t.split(".")[1]) }));
        return found.every((r) => Number.isInteger(r.size) && r.size > 0) ? found : null;
    };
    const [q, c] = [regs(qText), regs(cText)];
    if (q === null || c === null || (q && total(q) !== qubits) || (c && total(c) > MAX_BITS)) return null;
    const names = [...quantum({ qubits, q, ops: [] }), ...classical({ qubits, c, ops: [] })].map((r) => r.name);
    if (names.some((name, i) => nameProblem(name, names.slice(0, i)))) return null;
    const bits = c ? total(c) : qubits;
    if (parts.length > MAX_OPS) return null;

    const ops: Op[] = [];
    for (const part of parts) {
        const [, cs = "", gate, wireText, bit, paramText, at, box, on, spot, value, powerText] = /^(C*)([A-Z]+)(\d(?:-\d)*)(?:>(\d))?(?:@([-\d_,]+))?(?:!(\d{1,2}))?(?:\*(\d{1,2}))?(?:\?([br])(\d)=(\d{1,2}))?(?:\^(.+))?$/.exec(part) ?? [];
        if (!gate || !Object.hasOwn(GATES, gate)) return null;
        const id = gate as GateId;
        const wires = wireText.split("-").map(Number);
        if ((!spans(id) && wires.length !== GATES[id].wires + cs.length) || (cs && !canControl(id)) || new Set(wires).size !== wires.length || wires.some((w) => w >= qubits)) return null;
        if (bit && (id !== "M" || Number(bit) >= bits)) return null;
        const wanted = GATES[id].params?.length ?? 0;
        const params = paramText ? paramText.split(",").map((x) => { const [n, d = "1"] = x.split("_"); return Number(n) / Number(d); }) : [];
        if (params.length !== wanted || params.some((x) => !Number.isFinite(x) || (id === "DELAY" ? x < 0 || x > 500 : Math.abs(x) > 4))) return null;
        const power = powerText ? unpackPower(powerText) : undefined;
        if (power === null) return null;
        // An old pulse on a U gate becomes the U it amounted to, and one that made the whole gate is just the gate
        if (power !== undefined && id === "U" && !Number.isFinite(Number(power))) return null;
        const partly = power !== undefined && id === "U" && !cs ? partU(params, Number(power)) : params;
        const kept = power === undefined || power === "1" || !canPower({ gate: id }) ? undefined : power;
        const when: When | undefined = on ? { on: on === "b" ? "bit" : "reg", at: Number(spot), value: Number(value) } : undefined;
        if (when) {
            const held = classical({ qubits, c, ops: [] });
            if (!canWhen(id) || when.at >= (when.on === "bit" ? bits : held.length) || when.value >= 2 ** (when.on === "bit" ? 1 : held[when.at].size)) return null;
        }
        if (box && !labels[Number(box) - 1] && labels[Number(box) - 1] !== "") return null;
        ops.push({ id: ops.length + 1, gate: id, wires: id === "DISC" ? defaultWires(id, 0, qubits) : wires, controls: cs.length || undefined, when, power: kept, params: wanted ? partly : undefined, at: at ? Number(at) : undefined, box: box ? Number(box) : undefined, bit: bit ? Number(bit) : undefined });
    }
    try {
        const boxes = Object.fromEntries(labels.map((l, i) => [i + 1, decodeURIComponent(l).slice(0, 24)]));
        return { qubits, ops, free: !!free, boxes, q, c };
    } catch {
        return null;
    }
}

export const EXAMPLES: { name: string; about: string; note: string; code: string }[] = [
    { name: "Bell state", about: "Two entangled qubits", note: "Two qubits that always agree, though each one alone is a coin toss.", code: "2~H0.CX0-1" },
    { name: "GHZ state", about: "Three linked qubits", note: "Three linked qubits: all zeros or all ones, never a mixture.", code: "3~H0.CX0-1.CX1-2" },
    { name: "Fourier transform", about: "Turns a number into phases", note: "Every outcome is equally likely, but each dial is turned 45° further than the last.", code: "3~X0.H2.CP1-2@1_2.CP0-2@1_4.H1.CP0-1@1_2.H0.SWAP0-2" },
    { name: "Dense coding", about: "Two bits sent with one qubit", note: "The two qubits start as a pair. Only q0 is changed and sent, yet both bits arrive: 11. Delete the X or the Z to send another message.", code: "2~H0*1.CX0-1*1.X0*2.Z0*2.CX0-1*3.H0*3.M0.M1~Share a pair~Write 11~Read" },
    { name: "Teleportation", about: "Moves a state to another qubit", note: "The state made on q0 ends up on q2. Compare q0 on the first disc with q2 on the last. The last two gates run only if the bit they wait for was read as 1.", code: "3~RY0@1_3.DISC0-1-2.H1*1.CX1-2*1.CX0-1*2.H0*2.M0.M1.X2*3?b1=1.Z2*3?b0=1.DISC0-1-2~Share a pair~Join the message~Put it right" },
    { name: "Deutsch’s algorithm", about: "One question instead of two", note: "Does the function give the same answer for 0 and 1? One run tells: q0 reads 1, so the answers differ. Delete the gate in the box for a function that always gives 0, and it reads 0.", code: "2;;c.1~X1.H0.H1.CX0-1*1.H0.M0>0~Function" },
];
