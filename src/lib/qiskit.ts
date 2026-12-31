import {
    arrange, canControl, canPower, canWhen, encode, GATES, MAX_BITS, MAX_OPS, MAX_QUBITS, nameProblem, spans, total,
    type Doc, type GateId, type Op, type Reg, type When,
} from "./composer";
import { CLOCK_LINE, formulaOf, MOMENT } from "./power";

/**
 * Reads the part of Python that builds a Qiskit circuit, without ever running it. A line it
 * can't follow is reported and skipped, and everything around it still counts.
 */
export interface Trouble { line: number; /** Last line it covers, for a block */ until: number; says: string }
/** The circuit and code the editing started from */
export interface Origin { doc: Doc; lines: { text: string; op?: number }[] }
export interface Reading {
    doc: Doc;
    troubles: Trouble[];
    /** Ids of the operations each line makes */
    made: number[][];
    /** Import lines Qiskit needs and the code doesn't have yet */
    missing: string[];
}

/* ------------------------------------------------------------ What it knows */
/** Method: gate, controls, then its arguments in Qiskit's order */
const angles = { P: ["theta"], RX: ["theta"], RY: ["theta"], RZ: ["phi"], RXX: ["theta"], RYY: ["theta"], RZZ: ["theta"], RZX: ["theta"], U: ["theta", "phi", "lam"] } as Partial<Record<GateId, string[]>>;
const METHODS: Record<string, [GateId, number, string[]]> = {};
for (const [name, gate] of Object.entries({ id: "ID", h: "H", x: "X", y: "Y", z: "Z", s: "S", sdg: "SDG", t: "T", tdg: "TDG", sx: "SX", sxdg: "SXDG", p: "P", rx: "RX", ry: "RY", rz: "RZ", u: "U" } as Record<string, GateId>)) METHODS[name] = [gate, 0, [...(angles[gate] ?? []), "qubit"]];
for (const [name, gate] of Object.entries({ cx: "X", cy: "Y", cz: "Z", ch: "H", cs: "S", csdg: "SDG", csx: "SX", cp: "P", crx: "RX", cry: "RY", crz: "RZ" } as Record<string, GateId>)) METHODS[name] = [gate, 1, [...(angles[gate] ? ["theta"] : []), "control_qubit", "target_qubit"]];
Object.assign(METHODS, {
    ccx: ["X", 2, ["control_qubit1", "control_qubit2", "target_qubit"]], ccz: ["Z", 2, ["control_qubit1", "control_qubit2", "target_qubit"]],
    swap: ["SWAP", 0, ["qubit1", "qubit2"]], cswap: ["SWAP", 1, ["control_qubit", "target_qubit1", "target_qubit2"]],
    iswap: ["ISWAP", 0, ["qubit1", "qubit2"]], ryy: ["RYY", 0, ["theta", "qubit1", "qubit2"]], rzx: ["RZX", 0, ["theta", "qubit1", "qubit2"]],
    rxx: ["RXX", 0, ["theta", "qubit1", "qubit2"]], rzz: ["RZZ", 0, ["theta", "qubit1", "qubit2"]],
});
const MANY: Record<string, [GateId, string[]]> = { mcx: ["X", ["control_qubits", "target_qubit"]], mcp: ["P", ["lam", "control_qubits", "target_qubit"]], mcrx: ["RX", ["theta", "q_controls", "q_target"]], mcry: ["RY", ["theta", "q_controls", "q_target"]], mcrz: ["RZ", ["lam", "q_controls", "q_target"]] };
const GONE: Record<string, string> = { cnot: "cx", toffoli: "ccx", fredkin: "cswap", u1: "p", u3: "u", cu1: "cp", mct: "mcx", i: "id" };
/** Gates from qiskit.circuit.library: gate, controls */
const LIBRARY: Record<string, [GateId, number]> = {
    IGate: ["ID", 0], HGate: ["H", 0], XGate: ["X", 0], YGate: ["Y", 0], ZGate: ["Z", 0], SGate: ["S", 0], SdgGate: ["SDG", 0], TGate: ["T", 0], TdgGate: ["TDG", 0], SXGate: ["SX", 0], SXdgGate: ["SXDG", 0],
    PhaseGate: ["P", 0], RXGate: ["RX", 0], RYGate: ["RY", 0], RZGate: ["RZ", 0], UGate: ["U", 0], SwapGate: ["SWAP", 0], RXXGate: ["RXX", 0], RYYGate: ["RYY", 0], RZXGate: ["RZX", 0], iSwapGate: ["ISWAP", 0], RZZGate: ["RZZ", 0],
    CXGate: ["X", 1], CYGate: ["Y", 1], CZGate: ["Z", 1], CHGate: ["H", 1], CSGate: ["S", 1], CSdgGate: ["SDG", 1], CSXGate: ["SX", 1], CPhaseGate: ["P", 1], CRXGate: ["RX", 1], CRYGate: ["RY", 1], CRZGate: ["RZ", 1], CCXGate: ["X", 2], CCZGate: ["Z", 2], CSwapGate: ["SWAP", 1],
};
const BACK: Partial<Record<GateId, GateId>> = { S: "SDG", SDG: "S", T: "TDG", TDG: "T", SX: "SXDG", SXDG: "SX" };
const MATHS: Record<string, number | ((...x: number[]) => number)> = {
    pi: Math.PI, tau: 2 * Math.PI, e: Math.E, sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, log: Math.log, log2: Math.log2, tanh: Math.tanh, fabs: Math.abs, floor: Math.floor, ceil: Math.ceil,
    acos: Math.acos, asin: Math.asin, atan: Math.atan, atan2: Math.atan2, arccos: Math.acos, arcsin: Math.asin, arctan: Math.atan, arctan2: Math.atan2,
    radians: (x) => (x * Math.PI) / 180, deg2rad: (x) => (x * Math.PI) / 180, degrees: (x) => (x * 180) / Math.PI,
};
/** Asking a circuit about itself changes nothing, so these pass quietly */
const LOOKS = new Set(["draw", "depth", "size", "width", "count_ops", "copy", "decompose", "num_nonlocal_gates", "num_connected_components"]);
/** Modules whose results can't change the circuit */
const KNOWN = /^(qiskit|qiskit_aer|qiskit_ibm_runtime|matplotlib|numpy|math|IPython|pylatexenc)(\.|$)/;
const MOST_STEPS = 3000;

type Wire = { is: "wire"; quantum: boolean; reg: Held; at: number };
type Held = { is: "reg"; quantum: boolean; name: string; size: number };
type Made = { is: "gate"; gate: GateId; controls: number; params: number[] };
type Else = { is: "else"; when: When };
type Simple = "circuit" | "elsewhere";
type Val = number | string | boolean | null | Val[] | Wire | Held | Made | Else | { is: Simple } | { is: "maths" } | { is: "call"; run: (args: Val[], named: Record<string, Val>) => Val };
const ELSEWHERE = { is: "elsewhere" } as const;
const CIRCUIT = { is: "circuit" } as const;
const isA = <K extends string>(v: Val, kind: K): v is Extract<Val, { is: K }> => typeof v === "object" && v !== null && !Array.isArray(v) && v.is === kind;

class Problem extends Error {}
const fail = (says: string): never => { throw new Problem(says); };

/* ------------------------------------------------------- Lines and blocks */
interface Statement { text: string; from: number; to: number; indent: number; body: Statement[] }

/** Leaves out the comment, minding any # inside quotes */
function bare(line: string): string {
    let quote = "";
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; }
        else if (ch === "'" || ch === '"') quote = ch;
        else if (ch === "#") return line.slice(0, i);
    }
    return line;
}
/** How many brackets are left open. Quotes don't count */
function open(text: string): number {
    let [depth, quote] = [0, ""];
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; }
        else if (ch === "'" || ch === '"') quote = ch;
        else if ("([{".includes(ch)) depth++;
        else if (")]}".includes(ch)) depth--;
    }
    return depth;
}
/** Cuts at a character, outside brackets and quotes */
function split(text: string, at: string): string[] {
    const out: string[] = [];
    let [depth, quote, from] = [0, "", 0];
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; }
        else if (ch === "'" || ch === '"') quote = ch;
        else if ("([{".includes(ch)) depth++;
        else if (")]}".includes(ch)) depth--;
        else if (ch === at && !depth) { out.push(text.slice(from, i)); from = i + 1; }
    }
    return [...out, text.slice(from)];
}

function statements(lines: string[]): Statement[] {
    const flat: Statement[] = [];
    const indentOf = (line: string) => /^[ \t]*/.exec(line)![0].replace(/\t/g, "    ").length;
    for (let i = 0; i < lines.length; i++) {
        let text = bare(lines[i]);
        if (!text.trim()) continue;
        const from = i;
        const indent = indentOf(lines[i]);
        // A note in triple quotes is only for people
        const note = /^\s*[rf]?("""|''')/.exec(lines[i])?.[1];
        if (note) {
            const rest = lines[i].slice(lines[i].indexOf(note) + 3);
            if (!rest.includes(note)) while (i + 1 < lines.length && !lines[++i].includes(note));
            continue;
        }
        // An open bracket carries on below. A line back at the margin starts something new, so one
        // bracket still being typed doesn't swallow the rest of the program
        while ((open(text) > 0 || /\\\s*$/.test(text)) && i + 1 < lines.length) {
            const next = bare(lines[i + 1]);
            if (next.trim() && indentOf(next) <= indent && !/^\s*[)\]}]/.test(next)) break;
            text = `${text.replace(/\\\s*$/, "")} ${next}`;
            i++;
        }
        for (const part of split(text, ";")) if (part.trim()) flat.push({ text: part.trim(), from, to: i, indent, body: [] });
    }
    // Deeper lines belong to the block above them
    const nest = (at: number, indent: number): [Statement[], number] => {
        const out: Statement[] = [];
        while (at < flat.length && flat[at].indent >= indent) {
            if (flat[at].indent > indent && out.length) { [out[out.length - 1].body, at] = nest(at, flat[at].indent); continue; }
            out.push(flat[at++]);
        }
        return [out, at];
    };
    const out: Statement[] = [];
    for (let at = 0; at < flat.length;) { const [some, next] = nest(at, 0); out.push(...some); at = next; }
    return out;
}
const lastLine = (s: Statement): number => s.body.reduce((m, b) => Math.max(m, lastLine(b)), s.to);

/* ------------------------------------------------------------------ Reader */
export function readQiskit(text: string, origin: Origin): Reading {
    const lines = text.split("\n");
    const troubles: Trouble[] = [];
    const missing = new Set<string>();
    const scope = new Map<string, Val>();
    let regs: Held[] = [];
    let named = ""; // what the circuit is called
    let same = false; // the circuit is declared just as it was
    let steps = 0;
    let timed = false; // whether t is the time, rather than a number of the program's own
    type Fresh = Omit<Op, "id"> & { line: number };
    let ops: Fresh[] = [];
    const boxes: { label: string; id: number }[] = [];
    let readAll = -1; // where in the list a closing measure_all came
    const sizeOf = (quantum: boolean) => regs.reduce((sum, r) => sum + (r.quantum === quantum ? r.size : 0), 0);

    const words = (s: Statement, says: string, until = s.to) => {
        if (!troubles.some((t) => t.line === s.from && t.says === says)) troubles.push({ line: s.from, until, says });
    };

    /* ---------------------------------------------------------- Expressions */
    const need = (line: string) => { missing.add(line); };
    /** Names that mean something even before they are imported, with a note that they should be */
    const usual = (name: string): Val | undefined => {
        if (["pi", "tau"].includes(name)) { need(`from math import ${name}`); return MATHS[name] as number; }
        if (name === "t") { need(CLOCK_LINE); timed = true; return MOMENT; }
        if (["sin", "cos", "tan", "exp", "sqrt", "log", "tanh"].includes(name)) { need(`from math import ${name}`); return member({ is: "maths" }, name); }
        if (name === "np") { need("import numpy as np"); return { is: "maths" }; }
        if (name === "math") { need("import math"); return { is: "maths" }; }
        const made = library(name);
        if (made) need(`from ${/^(Quantum|Classical|Ancilla)/.test(name) ? "qiskit" : "qiskit.circuit.library"} import ${name}`);
        return made ?? plain(name);
    };
    const call = (run: (args: Val[], named: Record<string, Val>) => Val): Val => ({ is: "call", run });
    const number = (v: Val | undefined, what = "a number"): number => {
        if (typeof v === "boolean") return Number(v);
        if (typeof v === "number" && Number.isFinite(v)) return v;
        return fail(v !== undefined && isA(v, "elsewhere") ? "This needs a number here, because the composer can’t work out values from elsewhere" : `This needs ${what}`);
    };
    const list = (v: Val): Val[] => {
        if (Array.isArray(v)) return v;
        if (isA(v, "reg")) return Array.from({ length: v.size }, (_, at): Wire => ({ is: "wire", quantum: v.quantum, reg: v, at }));
        return fail("This needs a list");
    };
    const range = (args: Val[]): Val[] => {
        const [a, b, by = 1] = args.map((x) => { const n = number(x); return Number.isInteger(n) ? n : fail("range needs whole numbers"); });
        const [from, to] = b === undefined ? [0, a] : [a, b];
        if (!args.length || by === 0 || (to - from) / by > MOST_STEPS) fail("This range is too long, or never ends");
        const out: number[] = [];
        for (let x = from; by > 0 ? x < to : x > to; x += by) out.push(x);
        return out;
    };
    /** Python's own helpers */
    const plain = (name: string): Val | undefined => {
        switch (name) {
            case "range": return call(range);
            case "len": return call(([x]) => (typeof x === "string" ? x.length : list(x ?? null).length));
            case "list": case "tuple": return call(([x = []]) => [...list(x)]);
            case "reversed": return call(([x = null]) => [...list(x)].reverse());
            case "sorted": return call(([x = null]) => [...list(x)].map((v) => number(v)).sort((a, b) => a - b));
            case "enumerate": return call(([x = null, from = 0]) => list(x).map((v, i): Val => [i + number(from), v]));
            case "zip": return call((all) => { const sides = all.map(list); return Array.from({ length: Math.min(...sides.map((s) => s.length)) }, (_, i): Val => sides.map((s) => s[i])); });
            case "sum": return call(([x = null]) => list(x).reduce<number>((t, v) => t + number(v), 0));
            case "abs": return call(([x]) => Math.abs(number(x)));
            case "int": return call(([x]) => Math.trunc(number(x)));
            case "float": return call(([x]) => number(x));
            case "round": return call(([x, d = 0]) => Number(number(x).toFixed(number(d))));
            case "min": case "max": return call((all) => Math[name as "min"](...(all.length === 1 ? list(all[0]) : all).map((v) => number(v))));
            case "print": case "display": return call(() => ELSEWHERE);
            default: return undefined;
        }
    };
    const register = (quantum: boolean, short: string) => call((args, given) => {
        const size = number(args[0] ?? given.size, "how many it holds");
        const name = args[1] ?? given.name ?? short;
        if (!Number.isInteger(size) || size < 1) fail("A register needs a whole number, 1 or more");
        return { is: "reg", quantum, size, name: typeof name === "string" ? name : short };
    });
    const library = (name: string): Val | undefined => {
        if (name === "QuantumCircuit") return call(circuit);
        if (name === "QuantumRegister" || name === "AncillaRegister") return register(true, "q");
        if (name === "ClassicalRegister") return register(false, "c");
        const known = Object.hasOwn(LIBRARY, name) ? LIBRARY[name] : undefined;
        const size = name === "MCXGate" ? null : known?.[1];
        if (size === undefined) return undefined;
        return call((args, given) => {
            allOnes(given.ctrl_state, size ?? number(args[0]));
            if (size === null) { const n = number(args[0] ?? given.num_ctrl_qubits); return { is: "gate", gate: "X", controls: Number.isInteger(n) && n > 0 ? n : fail("MCXGate needs how many controls"), params: [] }; }
            const wants = angles[known![0]] ?? [];
            const values = wants.map((w, i) => args[i] ?? given[w] ?? given.theta);
            if (values.some((v) => v === undefined) || args.length > wants.length) fail(`${name} takes ${count(wants.length, "angle")}`);
            return { is: "gate", gate: known![0], controls: size, params: values.map((v) => number(v, "an angle in numbers")) };
        });
    };

    /** Works out one expression. `at` is where the reading has got to */
    const evaluate = (source: string, local?: Map<string, Val>): Val => {
        const tokens = source.match(/(?:[rfb]?)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[\p{L}_][\p{L}\d_]*|\*\*|\/\/|[=!<>]=|\S/giu) ?? [];
        let at = 0;
        const wrong = (): never => fail(tokens[at] === undefined ? "This line isn’t finished" : `“${tokens[at]}” is not expected here`);
        const eat = (t: string) => tokens[at] === t && ++at > 0;
        const expect = (t: string) => { if (!eat(t)) wrong(); };
        const add = (a: Val, b: Val): Val => (Array.isArray(a) && Array.isArray(b) ? [...a, ...b] : typeof a === "string" && typeof b === "string" ? a + b : away(a, b) ?? number(a) + number(b));
        const away = (...all: Val[]) => (all.some((v) => isA(v, "elsewhere")) ? ELSEWHERE : null);
        const sum = (): Val => { let x = product(); for (;;) { if (eat("+")) x = add(x, product()); else if (eat("-")) { const y = product(); x = away(x, y) ?? number(x) - number(y); } else return x; } };
        const product = (): Val => {
            let x = signed();
            for (;;) {
                const op = ["*", "/", "//", "%"].find((t) => tokens[at] === t);
                if (!op) return x;
                at++;
                const y = signed();
                const [a, b] = [x, y];
                if (op === "*" && (Array.isArray(a) || Array.isArray(b))) {
                    const [many, times] = Array.isArray(a) ? [a, number(b)] : [b as Val[], number(a)];
                    if (many.length * times > MOST_STEPS) fail("This list is too long");
                    x = Array.from({ length: Math.max(0, times) }, () => many).flat();
                } else x = away(a, b) ?? (op === "*" ? number(a) * number(b) : number(b) === 0 ? fail("This divides by zero") : op === "/" ? number(a) / number(b) : op === "//" ? Math.floor(number(a) / number(b)) : ((number(a) % number(b)) + number(b)) % number(b));
            }
        };
        const signed = (): Val => { if (eat("-")) { const x = signed(); return away(x) ?? -number(x); } if (eat("+")) return signed(); return power(); };
        const power = (): Val => { const x = postfix(); if (!eat("**")) return x; const y = signed(); return away(x, y) ?? number(number(x) ** number(y)); };
        const args = (): [Val[], Record<string, Val>] => {
            const [plain, given]: [Val[], Record<string, Val>] = [[], {}];
            while (!eat(")")) {
                if (eat("*")) plain.push(...list(sum()));
                else if (tokens[at + 1] === "=" && /^[\p{L}_]/u.test(tokens[at])) { const name = tokens[at]; at += 2; given[name] = sum(); }
                else plain.push(sum());
                if (tokens[at] !== ")") expect(",");
            }
            return [plain, given];
        };
        const postfix = (): Val => {
            let x = atom();
            for (;;) {
                if (eat(".")) { const name = tokens[at++] ?? wrong(); x = member(x, name); }
                else if (eat("(")) {
                    const f = x;
                    const [plain, given] = args();
                    x = isA(f, "call") ? f.run(plain, given) : isA(f, "elsewhere") ? ELSEWHERE : fail(`“${tokens.slice(0, 3).join("")}” can’t be called`);
                } else if (eat("[")) {
                    const parts: (Val | undefined)[] = [undefined];
                    let slice = false;
                    while (!eat("]")) { if (eat(":")) { slice = true; parts.push(undefined); } else parts[parts.length - 1] = sum(); if (tokens[at] === undefined) wrong(); }
                    if (isA(x, "elsewhere")) continue;
                    const all = list(x);
                    if (!slice) {
                        const i = number(parts[0], "a position");
                        x = all[i < 0 ? all.length + i : i] ?? fail(isA(x, "reg") ? `${x.name} has ${count(x.size, x.quantum ? "qubit" : "bit")}, counted from 0` : `There is nothing at position ${i}`);
                        continue;
                    }
                    const [a, b, by = 1] = parts.map((p) => (p === undefined ? undefined : number(p)));
                    const end = (i: number | undefined, or: number) => (i === undefined ? or : Math.max(0, Math.min(all.length, i < 0 ? all.length + i : i)));
                    if (by > 0) x = all.slice(end(a, 0), end(b, all.length)).filter((_, i) => i % by === 0);
                    else if (by === -1 && a === undefined && b === undefined) x = [...all].reverse();
                    else fail("The composer can’t follow this slice");
                } else return x;
            }
        };
        const items = (close: string): Val[] => {
            const out: Val[] = [];
            const from = at;
            while (!eat(close)) {
                if (tokens[at] === undefined) wrong();
                // [x for i in range(3)]: read the part before `for` again for each item
                let [depth, stop] = [0, at];
                for (; tokens[stop] !== undefined && depth >= 0; stop++) { if ("([".includes(tokens[stop])) depth++; else if (")]".includes(tokens[stop])) depth--; else if (tokens[stop] === "for" && !depth) break; }
                if (tokens[stop] === "for" && at === from) {
                    at = stop + 1;
                    const names: string[] = [];
                    while (!eat("in")) { if (eat(",") || eat("(") || eat(")")) continue; names.push(tokens[at++] ?? wrong()); }
                    const over = list(sum());
                    expect(close);
                    const what = tokens.slice(from, stop).join(" ");
                    return over.map((v) => { tick(); const inner = new Map(local); bind(inner, names, v); return evaluate(what, inner); });
                }
                out.push(sum());
                if (tokens[at] !== close) expect(",");
            }
            return out;
        };
        const atom = (): Val => {
            const t = tokens[at++];
            if (t === undefined) { at--; return wrong(); }
            if (/^[\d.]/.test(t)) return Number(t);
            if (/^[rfb]?["']/i.test(t) && t.length > 1) return t.replace(/^[rfb]/i, "").slice(1, -1).replace(/\\(.)/g, "$1");
            if (t === "[") return items("]");
            if (t === "(") { const from = at; const all = items(")"); return all.length === 1 && tokens[at - 2] !== "," && !tokens.slice(from, at).includes("for") ? all[0] : all; }
            if (t === "True" || t === "False") return t === "True";
            if (t === "None") return null;
            if (!/^[\p{L}_]/u.test(t)) { at--; return wrong(); }
            return local?.get(t) ?? scope.get(t) ?? usual(t) ?? fail(`There is no “${t}” at this point`);
        };
        const x = sum();
        if (/^([=!<>]=?)$/.test(tokens[at] ?? "")) fail("Comparisons need a running program, which this isn’t");
        return at === tokens.length ? x : wrong();
    };
    const tick = () => { if (++steps > MOST_STEPS) fail("This repeats too many times"); };
    const bind = (into: Map<string, Val>, names: string[], value: Val) => {
        if (names.includes("t")) timed = false;
        if (names.length === 1) { into.set(names[0], value); return; }
        const values = list(value);
        if (values.length !== names.length) fail(`This has ${names.length} names for ${values.length} values`);
        names.forEach((n, i) => into.set(n, values[i]));
    };
    /* ------------------------------------------------------------- Circuit */
    const starts = (reg: Held): number => {
        const i = regs.indexOf(reg);
        if (i < 0) fail(`${reg.name} isn’t part of this circuit`);
        return regs.slice(0, i).reduce((sum, r) => sum + (r.quantum === reg.quantum ? r.size : 0), 0);
    };
    /** "0", "[0, 1]", "q", "q[1]" or "range(2)" as positions among all qubits or bits */
    const wires = (v: Val, quantum = true): number[] => {
        const what = quantum ? "qubit" : "classical bit";
        if (Array.isArray(v)) return v.flatMap((x) => wires(x, quantum));
        if (isA(v, "reg") || isA(v, "wire")) {
            if (v.quantum !== quantum) fail(`This needs a ${what} here`);
            return isA(v, "reg") ? list(v).flatMap((x) => wires(x, quantum)) : [starts(v.reg) + v.at];
        }
        if (typeof v !== "number") fail(`This needs a ${what} number`);
        const [i, most] = [v as number, sizeOf(quantum)];
        if (!Number.isInteger(i)) fail(`This needs a whole number for the ${what}`);
        if (!most) fail(`The circuit has no classical bits. Make it QuantumCircuit(${sizeOf(true)}, ${sizeOf(true)})`);
        if (i >= most || i < -most) fail(`There is no ${what} ${i}. ${most === 1 ? "The only one is 0" : `They run from 0 to ${most - 1}`}`);
        return [i < 0 ? most + i : i];
    };
    let now: { line: number; box?: number; when?: When } = { line: 0 };
    const push = (op: Omit<Op, "id">) => {
        if (ops.length >= MAX_OPS) fail(`The composer holds ${MAX_OPS} gates at most`);
        if (new Set(op.wires).size !== op.wires.length) fail("A gate can’t use the same qubit twice");
        if (now.when && !canWhen(op.gate)) fail(`The composer can’t put ${GATES[op.gate].name.toLowerCase()} inside an “if”`);
        ops.push({ ...op, box: now.box, when: now.when, line: now.line });
    };
    const allOnes = (state: Val | undefined, n: number) => {
        if (state === undefined || state === null || state === 2 ** n - 1 || state === "1".repeat(n)) return;
        fail("The composer’s controls act on 1, so this ctrl_state can’t be shown");
    };
    const gate = ({ gate: id, controls, params }: Omit<Made, "is">, sides: number[][]) => {
        if (controls && !canControl(id)) fail(`${GATES[id].name} can’t take a control`);
        const wide = Math.max(...sides.map((s) => s.length));
        if (sides.some((s) => !s.length)) fail("This needs at least one qubit");
        // Qiskit repeats a single qubit only for gates on two
        if (sides.some((s) => s.length !== wide && !(sides.length === 2 && s.length === 1))) fail("These lists aren’t the same length");
        const turns = params.map((x) => (x / Math.PI) % 4);
        for (let k = 0; k < wide; k++) push({ gate: id, wires: sides.map((s) => s[s.length === 1 ? 0 : k]), controls: controls || undefined, params: turns.length ? turns : undefined });
    };
    /** Puts arguments given by place or by name in order. Anything not known is an error, as in Python */
    const order = (method: string, args: Val[], given: Record<string, Val>, names: string[], extra: string[] = []): Val[] => {
        const all = [...names, ...extra];
        const odd = Object.keys(given).find((k) => !all.includes(k));
        if (odd) fail(`${method} has no argument called ${odd}`);
        if (args.length > all.length) fail(`${method} takes ${count(names.length, "value")}: ${names.join(", ")}`);
        const values = all.map((n, i) => args[i] ?? given[n]);
        if (names.some((_, i) => values[i] === undefined)) fail(`${method} takes ${count(names.length, "value")}: ${names.join(", ")}`);
        return values;
    };
    const measure = (qs: number[], cs: number[]) => {
        if (qs.length !== cs.length && qs.length !== 1) fail("There must be one classical bit for each qubit");
        cs.forEach((bit, i) => push({ gate: "M", wires: [qs[qs.length === 1 ? 0 : i]], bit }));
    };
    const join = (reg: Held) => {
        if (regs.includes(reg)) fail(`${reg.name} is already in the circuit`);
        if (regs.some((r) => r.name === reg.name)) fail(`Two registers are called ${reg.name}`);
        const [most, held] = [reg.quantum ? MAX_QUBITS : MAX_BITS, sizeOf(reg.quantum) + reg.size];
        if (held > most) fail(`That makes ${count(held, reg.quantum ? "qubit" : "classical bit")}, and the composer holds ${most}`);
        regs.push(reg);
    };
    const circuit = (args: Val[], given: Record<string, Val>): Val => {
        if (named) fail("The composer holds one circuit, so this second one is left out");
        const odd = Object.keys(given).find((k) => !["name", "global_phase", "metadata"].includes(k));
        if (odd) fail(`QuantumCircuit has no argument called ${odd}`);
        const before = regs;
        regs = [];
        try {
            args.forEach((a, i) => {
                if (isA(a, "reg")) { join(a); return; }
                const size = number(a, "a number of qubits, or a register");
                if (i > 1 || !Number.isInteger(size) || size < 0) fail("QuantumCircuit takes a number of qubits, then of classical bits");
                if (size) join({ is: "reg", quantum: i === 0, name: i ? "c" : "q", size });
            });
        } catch (e) { regs = before; throw e; }
        return CIRCUIT;
    };

    function member(x: Val, name: string): Val {
        if (isA(x, "elsewhere")) return name === "c_if" ? fail("Qiskit no longer has c_if. Write “with qc.if_test((qc.clbits[0], 1)):” and indent the gate below it") : x;
        if (isA(x, "maths")) {
            if (name === "linspace") return call(([a, b, n = 50]) => { const k = number(n); return k > 0 && k <= 500 ? Array.from({ length: k }, (_, i) => number(a) + (k === 1 ? 0 : ((number(b) - number(a)) * i) / (k - 1))) : fail("The composer can’t follow this"); });
            if (name === "arange") return call(range);
            if (name === "array") return call(([v = []]) => list(v));
            const known = Object.hasOwn(MATHS, name) ? MATHS[name] : fail(`The composer doesn’t know the function “${name}”`);
            return typeof known === "number" ? known : call((args) => number(known(...args.map((a) => number(a)))));
        }
        if (isA(x, "reg")) return name === "size" ? x.size : name === "name" ? x.name : fail(`A register has no “${name}” here`);
        if (isA(x, "gate")) {
            if (name === "control") return call((args, given) => {
                const n = args[0] ?? given.num_ctrl_qubits ?? 1;
                if (typeof n !== "number" || !Number.isInteger(n) || n < 1) return fail("control needs a whole number, 1 or more");
                allOnes(given.ctrl_state ?? args[2], n);
                return canControl(x.gate) ? { ...x, controls: x.controls + n } : fail(`${GATES[x.gate].name} can’t take a control`);
            });
            if (name === "inverse") return x.gate === "ISWAP" ? fail("The composer has no gate for the inverse of iSwap") : call(() => ({ ...x, gate: BACK[x.gate] ?? x.gate, params: x.gate === "U" ? [-x.params[0], -x.params[2], -x.params[1]] : x.params.map((p) => -p) }));
            return fail(`A gate has no “${name}” here`);
        }
        if (Array.isArray(x) && name === "append") return call(([v = null]) => { x.push(v); return ELSEWHERE; });
        if (!isA(x, "circuit")) return fail(`“${name}” doesn’t belong to anything the composer knows`);

        if (name === "qubits" || name === "clbits") return regs.filter((r) => r.quantum === (name === "qubits")).flatMap(list);
        if (name === "num_qubits" || name === "num_clbits") return sizeOf(name === "num_qubits");
        if (name === "qregs" || name === "cregs") return regs.filter((r) => r.quantum === (name === "qregs"));
        if (LOOKS.has(name)) return call(() => ELSEWHERE);
        const known = Object.hasOwn(METHODS, name) ? METHODS[name] : undefined;
        if (known) return call((args, given) => {
            const [id, controls, names] = known;
            const extra = names[names.length - 1] === "qubit" ? (["x", "rx", "ry"].includes(name) ? ["label"] : []) : name === "ccx" ? ["ctrl_state"] : controls ? ["label", "ctrl_state"] : [];
            const values = order(name, args, given, names, extra);
            if (extra.includes("ctrl_state")) allOnes(values[names.length + extra.indexOf("ctrl_state")] as Val | undefined, controls);
            const turns = angles[id]?.length ?? 0;
            gate({ gate: id, controls, params: values.slice(0, turns).map((v) => number(v, "an angle in numbers")) }, values.slice(turns, names.length).map((v) => wires(v)));
            return ELSEWHERE;
        });
        const many = Object.hasOwn(MANY, name) ? MANY[name] : undefined;
        if (many) return call((args, given) => {
            const [id, names] = many;
            const values = order(name, args, given, names, name === "mcx" ? ["ancilla_qubits", "mode", "ctrl_state"] : name === "mcp" ? ["ctrl_state"] : name === "mcry" ? ["q_ancillae", "mode", "use_basis_gates"] : ["use_basis_gates"]);
            const [controls, target] = [wires(values[names.length - 2]), wires(values[names.length - 1])];
            if (name === "mcx" || name === "mcp") allOnes(values[name === "mcx" ? 4 : 3] as Val | undefined, controls.length);
            if (!controls.length || target.length !== 1) fail(`${name} takes a list of controls and one target`);
            gate({ gate: id, controls: controls.length, params: names.length === 3 ? [number(values[0], "an angle in numbers")] : [] }, [...controls, ...target].map((w) => [w]));
            return ELSEWHERE;
        });
        switch (name) {
            case "measure": return call((args, given) => { const [q, c] = order(name, args, given, ["qubit", "cbit"]); measure(wires(q), wires(c, false)); return ELSEWHERE; });
            case "reset": return call((args, given) => { wires(order(name, args, given, ["qubit"])[0]).forEach((w) => push({ gate: "RESET", wires: [w] })); return ELSEWHERE; });
            case "barrier": return call((args) => {
                const on = [...new Set(args.length ? args.flatMap((a) => wires(a)) : Array.from({ length: sizeOf(true) }, (_, i) => i))];
                push({ gate: "BARRIER", wires: on.sort((a, b) => a - b) });
                return ELSEWHERE;
            });
            case "delay": return call((args, given) => {
                const [time, on, unit = "dt"] = order(name, args, given, ["duration"], ["qarg", "unit"]);
                const scale = { ps: 1e-6, ns: 1e-3, us: 1, "µs": 1, ms: 1e3, s: 1e6 }[String(unit)] ?? fail(`Give the wait a unit of time, such as unit="us"`);
                const us = number(time, "how long to wait") * scale;
                if (us < 0 || us > 500) fail("The composer waits 500 µs at most");
                (on === undefined || on === null ? Array.from({ length: sizeOf(true) }, (_, i) => i) : wires(on)).forEach((w) => push({ gate: "DELAY", wires: [w], params: [us] }));
                return ELSEWHERE;
            });
            case "measure_all": return call((args, given) => {
                const [inplace = true, add = true] = order(name, args, given, [], ["inplace", "add_bits"]);
                if (inplace !== true) return ELSEWHERE; // makes a copy and leaves this circuit alone
                const n = sizeOf(true);
                if (add === false && sizeOf(false) < n) fail(`This needs ${count(n, "classical bit")}. Make it QuantumCircuit(${n}, ${n})`);
                // At the very end, with nothing else measured, it is how the composer reads a circuit anyway
                if (!ops.some((o) => o.gate === "M") && now.box === undefined && readAll < 0) { readAll = ops.length; readLine = { line: now.line, add: add !== false }; return ELSEWHERE; }
                readEvery(add !== false);
                return ELSEWHERE;
            });
            case "append": return call((args, given) => {
                const [what, on = [], to = []] = order(name, args, given, ["instruction"], ["qargs", "cargs", "copy"]);
                if (!isA(what, "gate")) return fail("The composer can’t show this instruction");
                if (list(to as Val).length) fail("This gate takes no classical bits");
                const sides = list(on as Val).map((v) => wires(v));
                const wants = what.controls + GATES[what.gate].wires;
                if (sides.length !== wants) fail(`This gate takes ${count(wants, "qubit")}, in a list`);
                gate(what, sides);
                return ELSEWHERE;
            });
            case "add_register": return call((args) => { args.forEach((a) => (isA(a, "reg") ? join(a) : fail("add_register needs a register"))); same = false; return ELSEWHERE; });
            default: return fail(Object.hasOwn(GONE, name) ? `Qiskit calls this ${GONE[name]} now` : name === "box" || name === "if_test" ? `Write ${name} as “with” and a colon, then its gates indented below` : `The composer has no “${name}”`);
        }
    }
    let readLine = { line: 0, add: true };
    /** Measures every qubit as ordinary measurements */
    const readEvery = (add: boolean) => {
        const n = sizeOf(true);
        const from = add ? sizeOf(false) : 0;
        if (add) join({ is: "reg", quantum: false, name: "meas", size: n });
        same = false;
        Array.from({ length: n }, (_, q) => push({ gate: "M", wires: [q], bit: from + q }));
    };

    /* ----------------------------------------------------------- Statements */
    const importing = (s: string): boolean => {
        const plain = /^import\s+(.+)$/.exec(s);
        const from = /^from\s+([\w.]+)\s+import\s+\(?([^)]*)\)?$/.exec(s);
        const odd = (module: string): never => fail(`The composer can’t load “${module}”`);
        if (plain) {
            for (const part of plain[1].split(",")) {
                const [, module, as] = /^\s*([\w.]+)(?:\s+as\s+(\w+))?\s*$/.exec(part) ?? fail("This import isn’t finished");
                if (!KNOWN.test(module)) odd(module);
                scope.set(as ?? module.split(".")[0], module === "numpy" || module === "math" ? { is: "maths" } : ELSEWHERE);
            }
            return true;
        }
        if (!from) return /^(import|from)\b/.test(s) ? fail("This import isn’t finished") : false;
        if (!KNOWN.test(from[1])) odd(from[1]);
        for (const part of from[2].split(",").filter((x) => x.trim())) {
            if (part.trim() === "*") {
                if (/^(math|numpy)$/.test(from[1])) for (const k of Object.keys(MATHS)) scope.set(k, member({ is: "maths" }, k));
                else if (/^qiskit/.test(from[1])) for (const k of ["QuantumCircuit", "QuantumRegister", "ClassicalRegister", ...Object.keys(LIBRARY)]) scope.set(k, library(k)!);
                continue;
            }
            const [, name, as] = /^\s*(\w+)(?:\s+as\s+(\w+))?\s*$/.exec(part) ?? fail("This import isn’t finished");
            scope.set(as ?? name, /^(math|numpy)$/.test(from[1]) ? member({ is: "maths" }, name) : (/^qiskit/.test(from[1]) && library(name)) || ELSEWHERE);
        }
        return true;
    };

    const originHead = headOf(origin.lines.map((l) => l.text));
    const attempt = (s: Statement, until: number, work: () => void) => {
        const [had, all] = [ops.length, readAll];
        const held = [...regs];
        try { work(); } catch (e) {
            if (!(e instanceof Problem)) throw e;
            ops = ops.slice(0, had);
            readAll = all;
            regs = held;
            words(s, `${e.message}.`, until);
        }
    };
    const block = (s: Statement, header: string, inline: string): Statement[] => {
        if (inline.trim()) return split(inline, ";").filter((t) => t.trim()).map((t) => ({ text: t.trim(), from: s.from, to: s.to, indent: s.indent + 4, body: [] }));
        return s.body.length ? s.body : fail(`“${header}” needs indented lines below it`);
    };
    /** What (qc.clbits[0], 1) or (c, 3) waits for */
    const condition = (text: string): When => {
        const [what, right, ...more] = list(list(evaluate(`[${text}]`))[0] ?? null);
        if (more.length || right === undefined) fail("if_test takes a pair: a classical bit or register, and its value");
        const value = number(right);
        const reg = isA(what, "reg") && what.size > 1 ? what : null;
        const [at] = wires(what, false);
        const size = reg?.size ?? 1;
        if (!Number.isInteger(value) || value < 0 || value >= 2 ** size) fail(`This never holds, because ${reg ? "the register" : "a bit"} runs from 0 to ${2 ** size - 1}`);
        return reg ? { on: "reg", at: regs.filter((r) => !r.quantum).indexOf(reg), value } : { on: "bit", at, value };
    };
    const inWhen = (when: When, line: number, work: () => void) => {
        if (now.when) fail("The composer can’t put one “if” inside another");
        now = { ...now, when };
        try { work(); } finally { now = { ...now, line, when: undefined }; }
    };
    const perform = (all: Statement[]) => {
        for (const s of all) {
            const end = lastLine(s);
            now = { ...now, line: s.from };
            const head = split(s.text, ":");
            if (/^for\b/.test(s.text)) {
                attempt(s, end, () => {
                    const [, names, over] = /^for\s+(.+?)\s+in\s+(.+)$/.exec(head[0]) ?? fail("A loop looks like “for i in range(3):”");
                    if (head.length < 2) fail("This loop is missing its colon");
                    const values = list(evaluate(over));
                    const inside = block(s, "for", head.slice(1).join(":"));
                    for (const v of values) { tick(); bind(scope, names.replace(/[()\s]/g, "").split(",").filter(Boolean), v); perform(inside); }
                });
                continue;
            }
            if (/^with\b/.test(s.text)) {
                attempt(s, end, () => {
                    const test = /^with\s+(\w+)\.if_test\s*\((.*)\)(?:\s+as\s+(\w+))?$/.exec(head[0].trim());
                    const other = /^with\s+(\w+)$/.exec(head[0].trim());
                    const otherwise = other && scope.get(other[1]);
                    if (test && isA(scope.get(test[1]) ?? null, "circuit")) {
                        if (head.length < 2) fail("This “if_test” is missing its colon");
                        const when = condition(test[2]);
                        const inside = block(s, "with", head.slice(1).join(":"));
                        if (test[3]) scope.set(test[3], { is: "else", when });
                        inWhen(when, s.from, () => perform(inside));
                        return;
                    }
                    if (otherwise && isA(otherwise, "else")) {
                        const { when } = otherwise;
                        if (when.on === "reg") fail("The composer can’t show “else” for a whole register");
                        const inside = block(s, "with", head.slice(1).join(":"));
                        inWhen({ ...when, value: 1 - when.value }, s.from, () => perform(inside));
                        return;
                    }
                    const inner = /^with\s+(\w+)\.box\s*\((.*)\)$/.exec(head[0].trim());
                    if (!inner || !isA(scope.get(inner[1]) ?? null, "circuit")) fail(`The composer can’t show this “with” block`);
                    if (head.length < 2) fail("This box is missing its colon");
                    if (now.when) fail("A box can’t go inside an “if” here");
                    if (now.box !== undefined) fail("A box can’t go inside another box here");
                    const label = /\blabel\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/.exec(inner![2])?.[1];
                    const inside = block(s, "with", head.slice(1).join(":"));
                    boxes.push({ label: label ? String(evaluate(label)).slice(0, 24) : "", id: -1 });
                    now.box = boxes.length - 1;
                    try { perform(inside); } finally { now = { line: s.from }; }
                });
                continue;
            }
            const block_ = /^(if|elif|else|while|def|class|try|except|finally|match|async)\b/.exec(s.text);
            if (block_) { words(s, `The composer doesn’t follow “${block_[1]}” blocks.`, end); continue; }
            if (s.body.length) { words(s, "The lines below are indented for no reason Python would accept.", end); }
            attempt(s, s.to, () => single(s));
        }
    };
    const single = (s: Statement) => {
        const t = s.text;
        if (t === "pass" || importing(t)) return;
        if (/^(return|raise|assert|del|global|lambda|yield|break|continue|@)/.test(t)) fail(`The composer doesn’t follow “${t.split(/[\s(]/)[0]}”`);
        if (/^%|^!/.test(t)) return; // notebook commands
        const change = /^([\p{L}_]\w*)\s*(\+|-|\*|\/)=\s*(.+)$/u.exec(t);
        if (change) { scope.set(change[1], evaluate(`${change[1]} ${change[2]} (${change[3]})`)); return; }
        const parts = split(t, "=");
        // a = b, but not a == b
        if (parts.length > 1 && parts.every((p) => p.trim()) && !/[=!<>]=/.test(t.replace(/(["']).*?\1/g, ""))) {
            const value = parts[parts.length - 1];
            for (const target of parts.slice(0, -1).map((p) => p.trim())) {
                if (/^[\p{L}_]\w*\.(name|global_phase|metadata)$/u.test(target)) continue; // nothing the circuit shows
                const names = target.replace(/^\((.*)\)$/, "$1").split(",").map((n) => n.trim()).filter(Boolean);
                if (names.some((n) => !/^[\p{L}_][\p{L}\d_]*$/u.test(n))) fail(`“${target}” can’t be given a value here`);
                const declares = /^(?:\w+\.)?QuantumCircuit\s*\(/.test(value.trim());
                const known = names.length > 1 && split(value, ",").length > 1 && !/^[[(]/.test(value.trim()) ? evaluate(`[${value}]`) : declares && !named ? declare(value, names[0], s) : evaluate(value);
                if (named && names.includes(named) && !declares && !isA(known, "circuit")) {
                    if (isA(known, "elsewhere")) continue; // qc = transpile(qc): still the circuit drawn here
                    fail(`${named} is the circuit, so it can’t become something else`);
                }
                bind(scope, names, known);
                if (target === "t" && typeof known === "number") timed = /#.*\btime\b/i.test(lines[s.from]);
            }
            return;
        }
        if (parts.length > 1 && !parts[parts.length - 1].trim()) fail("This line isn’t finished");
        const had = ops.length;
        const got = evaluate(t);
        // An angle worked out from the time t makes a gate that changes, rather than one fixed at this moment
        const angle = timed ? angleIn(t) : "";
        if (/\bt\b/.test(angle) && !/=/.test(angle)) {
            const text = angle.replace(/\b(?:np|math)\./g, "");
            const factor = /^pi\s*\*(?!\*)\s*(.+)$/.exec(text)?.[1];
            const power = (factor && !/[-+/]/.test(factor.replace(/\(.*\)/g, "")) ? factor.replace(/^\(([^()]*(?:\([^()]*\)[^()]*)*)\)$/, "$1") : `(${text})/pi`).replace(/\*\*/g, "^").replace(/\s+/g, "");
            if (!formulaOf(power)) fail("An angle in t can only use numbers, pi and functions such as sin, and needs a value all the way from t = 0 to 2");
            for (const o of ops.slice(had)) if (canPower(o)) Object.assign(o, { params: [1], power });
        }
        if (isA(got, "call")) fail("This needs brackets to do anything");
    };
    const declare = (value: string, name: string, s: Statement): Val => {
        try {
            const made = evaluate(value);
            same = originHead !== null && headOf(lines.slice(s.from, s.to + 1)) === originHead;
            return made;
        } catch (e) {
            // Keep the qubits there were, so the rest of the lines still make sense while this one is typed
            if (e instanceof Problem) { usualRegs(); scope.set(name, CIRCUIT); }
            throw e;
        } finally { named = name; }
    };
    const usualRegs = () => {
        const [q, c] = [origin.doc.q ?? [{ name: "q", size: origin.doc.qubits }], origin.doc.c ?? [{ name: "c", size: origin.doc.qubits }]];
        regs = [...q.map((r): Held => ({ is: "reg", quantum: true, ...r })), ...c.map((r): Held => ({ is: "reg", quantum: false, ...r }))];
        for (const r of regs) if (!scope.has(r.name)) scope.set(r.name, r);
        same = true;
    };

    const program = statements(lines);
    if (!program.some((s) => /=\s*(?:\w+\.)?QuantumCircuit\s*\(/.test(s.text))) {
        usualRegs();
        named = "qc";
        scope.set("qc", CIRCUIT);
        troubles.push({ line: 0, until: 0, says: `There is no circuit yet. Start with qc = QuantumCircuit(${origin.doc.qubits}).` });
    }
    perform(program);
    if (!sizeOf(true)) {
        troubles.push({ line: 0, until: 0, says: "The circuit has no qubits, so the last ones are kept." });
        ops = [];
        usualRegs();
    }
    // measure_all with something after it is a set of ordinary measurements
    if (readAll >= 0 && (ops.length > readAll || ops.some((o) => o.gate === "M"))) {
        const later = ops.splice(readAll);
        now = { line: readLine.line };
        attempt({ text: "", from: readLine.line, to: readLine.line, indent: 0, body: [] }, readLine.line, () => readEvery(readLine.add));
        ops.push(...later);
    }

    return { ...settleDown(origin, lines, ops, boxes, regs, same), troubles: troubles.sort((a, b) => a.line - b.line), missing: [...missing].sort() };
}

const count = (n: number, what: string) => `${n || "no"} ${n === 1 ? what : `${what}s`}`;
/** The angle, as written, in qc.rx(angle, 0) or qc.append(RXGate(angle).control(2), [0, 1, 2]) */
function angleIn(line: string): string {
    const [, method, inside] = /^\w+\.(\w+)\((.*)\)$/.exec(line) ?? [];
    if (method === "append") {
        const from = /^(?:P|Phase|CPhase|C?R[XYZ]|RXX|RYY|RZZ|RZX)?Gate\(/.exec(inside)?.[0].length;
        if (!from) return "";
        let end = from;
        while (end < inside.length && open(inside.slice(from, end + 1)) >= 0) end++;
        return inside.slice(from, end);
    }
    return ["p", "cp", "mcp", "rx", "ry", "rz", "crx", "cry", "crz", "mcrx", "mcry", "mcrz", "rxx", "ryy", "rzz", "rzx"].includes(method) ? split(inside, ",")[0].trim() : "";
}
/** The part of the code that declares the circuit, without spacing */
function headOf(lines: string[]): string | null {
    const at = lines.findIndex((l) => /=\s*QuantumCircuit\s*\(/.test(l));
    if (at < 0) return null;
    let text = "";
    for (let i = at; i < lines.length; i++) { text += bare(lines[i]); if (open(text) <= 0) break; }
    return text.slice(text.indexOf("=")).replace(/\s+/g, "");
}

/**
 * Turns what was read into a circuit. Lines that haven't changed keep the very operation they came
 * from, with its power and place, and phase discs, which code can't say, go back where they were.
 */
function settleDown(origin: Origin, lines: string[], fresh: (Omit<Op, "id"> & { line: number })[], labels: { label: string }[], regs: { quantum: boolean; name: string; size: number }[], same: boolean): { doc: Doc; made: number[][] } {
    const before = arrange(origin.doc);
    const old = new Map(origin.doc.ops.map((o) => [o.id, o]));
    const written = new Map<string, number[]>();
    for (const l of origin.lines) if (l.op !== undefined) written.set(l.text.trim(), [...(written.get(l.text.trim()) ?? []), l.op]);
    const perLine = lines.map((_, i) => fresh.filter((o) => o.line === i));
    const near = (a: number[] = [], b: number[] = []) => a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < 1e-7);
    const matches = (o: Omit<Op, "id">, was: Op) => o.gate === was.gate && (o.controls ?? 0) === (was.controls ?? 0) && o.wires.join() === was.wires.join() && JSON.stringify(o.when ?? 0) === JSON.stringify(before.find((b) => b.id === was.id)?.when ?? 0) && near(o.params, was.params)
        && (o.gate !== "M" || (o.bit === (before.find((b) => b.id === was.id)?.bit ?? was.bit)));

    // First the lines left alone, then those changed in place
    const taken = new Set<number>();
    const from = new Map<number, Op>(); // line → the operation it came from
    lines.forEach((text, i) => {
        if (!perLine[i].length) return;
        const was = written.get(text.trim())?.map((id) => old.get(id)!).find((o) => !taken.has(o.id) && (o.power ? true : perLine[i].length === 1 && matches(perLine[i][0], o)));
        if (was) { taken.add(was.id); from.set(i, was); }
    });
    const alike = lines.length === origin.lines.length;
    let next = Math.max(0, ...origin.doc.ops.map((o) => o.id));

    // Boxes keep their number while their name stays the same
    const free = new Map(Object.entries(origin.doc.boxes ?? {}).map(([id, label]) => [Number(id), label]));
    const live = new Set(before.filter((o) => o.gate !== "DISC" && o.box !== undefined).map((o) => o.box!));
    let nextBox = Math.max(0, ...free.keys());
    const boxes: Record<number, string> = {};
    const boxIds = labels.map(({ label }) => {
        const id = [...free].find(([k, l]) => live.has(k) && l === label)?.[0] ?? ++nextBox;
        free.delete(id);
        boxes[id] = label;
        return id;
    });

    const made: number[][] = lines.map(() => []);
    const ops: Op[] = [];
    const done = new Set<number>();
    for (const { line, ...o } of fresh) {
        const box = o.box === undefined ? undefined : boxIds[o.box];
        const was = from.get(line);
        if (was) {
            if (done.has(line)) continue; // a power written as several turns
            done.add(line);
            ops.push({ ...was, box, when: o.when });
            made[line].push(was.id);
            continue;
        }
        const here = alike ? old.get(origin.lines[line].op ?? -1) : undefined;
        const keep = here && !taken.has(here.id) && perLine[line].length === 1 ? here : undefined;
        if (keep) taken.add(keep.id);
        const id = keep?.id ?? ++next;
        // rx(pi*t) typed over an X^t line is still that gate, only with another formula
        const plain = keep?.power && !keep.controls && o.power && o.params?.[0] === 1 && ({ X: "RX", Y: "RY", Z: "P" } as Partial<Record<GateId, GateId>>)[keep.gate] === o.gate;
        ops.push({ ...o, id, box, at: keep?.at, ...(plain && { gate: keep.gate, params: undefined }) });
        made[line].push(id);
    }

    const qs = regs.filter((r) => r.quantum);
    const cs = regs.filter((r) => !r.quantum);
    const qubits = total(qs);
    // Phase discs go back after whatever came before them
    before.forEach((o, i) => {
        if (o.gate !== "DISC") return;
        const prior = before.slice(0, i).reverse().map((b) => ops.findIndex((x) => x.id === b.id)).find((k) => k >= 0) ?? -1;
        const box = o.box !== undefined && (boxes[o.box] !== undefined || !live.has(o.box)) ? o.box : undefined;
        if (box !== undefined) boxes[box] ??= origin.doc.boxes?.[box] ?? "";
        if (ops.length < MAX_OPS) ops.splice(prior + 1, 0, { ...old.get(o.id)!, box, wires: Array.from({ length: qubits }, (_, w) => w) });
    });

    let [q, c] = [origin.doc.q, origin.doc.c];
    if (!same) {
        // Names the composer can't use give way to ones it can
        const used: string[] = [];
        const called = (list: Reg[], pool: string[]) => list.map(({ name, size }): Reg => {
            const good = nameProblem(name, used) ? pool.find((n) => !used.includes(n))! : name;
            used.push(good);
            return { name: good, size };
        });
        const [a, b] = [called(qs, ["q", "a", "b", "d", "e", "f"]), called(cs, ["c", "m", "k", "n", "r", "v"])];
        q = a.length === 1 && a[0].name === "q" ? undefined : a;
        c = !b.length || (b.length === 1 && b[0].name === "c" && b[0].size === qubits) ? undefined : b;
        if (!c && a.some((r) => r.name === "c")) c = [{ name: "m", size: qubits }];
    }
    const doc: Doc = { ...origin.doc, qubits, q, c, ops: ops.map((o) => (spans(o.gate) && o.gate === "DISC" ? o : { ...o, wires: o.wires })), boxes };
    // Nothing new, such as a comment: keep the circuit as it is, so there is nothing to undo
    const order = (d: Doc) => { const all = arrange(d); return { ...d, boxes: Object.fromEntries(Object.entries(d.boxes ?? {}).filter(([id]) => all.some((o) => o.box === Number(id)))), ops: all.map((o) => ({ ...o, at: o.col })) }; };
    const unchanged = encode(order(doc)) === encode(order(origin.doc)) && doc.ops.every((o) => old.has(o.id));
    return { doc: unchanged ? origin.doc : doc, made };
}
