import { canControl, canWhen, classical, GATES, MAX_BITS, MAX_OPS, MAX_QUBITS, nameProblem, total, type Doc, type GateId, type Op, type Reg, type When } from "./composer";

/** OpenQASM's names for the composer's gates: [gate, how many controls] */
const NAMES: Record<string, [GateId, number]> = {
    id: ["ID", 0], h: ["H", 0], x: ["X", 0], y: ["Y", 0], z: ["Z", 0], s: ["S", 0], sdg: ["SDG", 0], t: ["T", 0], tdg: ["TDG", 0], sx: ["SX", 0], sxdg: ["SXDG", 0],
    p: ["P", 0], phase: ["P", 0], u1: ["P", 0], rx: ["RX", 0], ry: ["RY", 0], rz: ["RZ", 0], u: ["U", 0], U: ["U", 0], u3: ["U", 0], ug: ["U", 0],
    cx: ["X", 1], CX: ["X", 1], cnot: ["X", 1], cy: ["Y", 1], cz: ["Z", 1], ch: ["H", 1], cp: ["P", 1], cphase: ["P", 1], cu1: ["P", 1], crx: ["RX", 1], cry: ["RY", 1], crz: ["RZ", 1], cu3: ["U", 1], csx: ["SX", 1], cs: ["S", 1], csdg: ["SDG", 1],
    ccx: ["X", 2], ccz: ["Z", 2], c3x: ["X", 3], c4x: ["X", 4], swap: ["SWAP", 0], cswap: ["SWAP", 1], rzz: ["RZZ", 0], rxx: ["RXX", 0], ryy: ["RYY", 0], rzx: ["RZX", 0], iswap: ["ISWAP", 0],
};
const BACK: Partial<Record<GateId, GateId>> = { S: "SDG", SDG: "S", T: "TDG", TDG: "T", SX: "SXDG", SXDG: "SX" };
const CONSTANTS: Record<string, number> = { pi: Math.PI, "π": Math.PI, tau: 2 * Math.PI, "τ": 2 * Math.PI, euler: Math.E };
const CALLS: Record<string, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log, sqrt: Math.sqrt, arccos: Math.acos, arcsin: Math.asin, arctan: Math.atan };

class Problem extends Error {}
const fail = (says: string): never => { throw new Problem(says); };

/** Works out an angle in radians */
function value(text: string, scope: Record<string, number>): number {
    const tokens = text.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[\p{L}_][\p{L}\d_]*|\*\*|\S/giu) ?? [];
    let at = 0;
    const eat = (t: string) => tokens[at] === t && ++at > 0;
    const wrong = () => fail(`“${text.trim()}” isn’t an angle this can read`);
    const sum = (): number => { let x = product(); for (;;) { if (eat("+")) x += product(); else if (eat("-")) x -= product(); else return x; } };
    const product = (): number => { let x = signed(); for (;;) { if (eat("*")) x *= signed(); else if (eat("/")) x /= signed(); else return x; } };
    const signed = (): number => (eat("-") ? -signed() : eat("+") ? signed() : power());
    const power = (): number => { const x = atom(); return eat("**") || eat("^") ? x ** signed() : x; };
    const atom = (): number => {
        const t = tokens[at++] ?? wrong();
        if (/^[\d.]/.test(t)) return Number(t);
        if (t === "(") { const x = sum(); return eat(")") ? x : wrong(); }
        if (Object.hasOwn(scope, t)) return scope[t];
        if (Object.hasOwn(CONSTANTS, t)) return CONSTANTS[t];
        if (Object.hasOwn(CALLS, t) && eat("(")) { const x = sum(); return eat(")") ? CALLS[t](x) : wrong(); }
        return wrong();
    };
    const x = sum();
    return at === tokens.length && Number.isFinite(x) ? x : wrong();
}

const split = (text: string) => {
    const out: string[] = [];
    let [depth, from] = [0, 0];
    [...text].forEach((ch, i) => { if ("([".includes(ch)) depth++; else if (")]".includes(ch)) depth--; else if (ch === "," && !depth) { out.push(text.slice(from, i)); from = i + 1; } });
    return [...out, text.slice(from)].map((t) => t.trim()).filter(Boolean);
};

interface Own { params: string[]; wires: string[]; body: string }
interface Line { text: string; line: number; body?: string }

/** Cuts a program into statements, keeping what is inside { } with the one that opened it */
function statements(text: string, first = 1): Line[] {
    const out: Line[] = [];
    let [from, line, at] = ["", first, first];
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "\n") line++;
        if (ch === ";") { if (from.trim()) out.push({ text: from.trim(), line: at }); from = ""; continue; }
        if (ch === "{") {
            const open = line;
            let depth = 1;
            const start = i + 1;
            while (depth && ++i < text.length) { if (text[i] === "{") depth++; else if (text[i] === "}") depth--; else if (text[i] === "\n") line++; }
            if (depth) throw Object.assign(new Problem("A { is never closed"), { line: open });
            out.push({ text: from.trim(), line: at, body: text.slice(start, i) });
            from = "";
            continue;
        }
        if (!from.trim()) at = line;
        from += ch;
    }
    if (from.trim()) throw Object.assign(new Problem("The last line is missing its ;"), { line: at });
    return out;
}

/** Reads OpenQASM 2 or 3 into a circuit. Gives words, with the line, for anything the composer can't hold. */
export function readQasm(source: string): Doc | string {
    if (source.length > 100_000) return "That is too long for the composer.";
    // A comment just above a box is its name; the rest are dropped, keeping their line breaks
    const text = source.replace(/\r\n?/g, "\n").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ""))
        .replace(/^[ \t]*\/\/ ?(.*)\n([ \t]*box)\b/gm, (_, name: string, box: string) => `\n${box} "${name.replace(/["{};]/g, "").trim().slice(0, 24)}"`).replace(/\/\/.*/g, "");
    const q: Reg[] = [];
    const c: Reg[] = [];
    const ops: Op[] = [];
    const boxes: Record<number, string> = {};
    const own = new Map<string, Own>();
    let line = 0;
    let when: When | undefined; // what the lines being read wait for

    /** "q", "q[2]" or "q[0:2]" as positions in the whole list */
    const find = (regs: Reg[], ref: string, what: string): number[] => {
        const [, name, index, end] = /^([A-Za-z_]\w*)\s*(?:\[\s*(\d+)\s*(?::\s*(\d+)\s*)?\])?$/.exec(ref) ?? fail(`“${ref}” isn’t a ${what}`);
        const i = regs.findIndex((r) => r.name === name);
        if (i < 0) fail(`There is no ${what} called ${name}`);
        const start = total(regs.slice(0, i));
        const [lo, hi] = index === undefined ? [0, regs[i].size - 1] : [Number(index), Number(end ?? index)];
        if (hi >= regs[i].size || lo > hi) fail(`${name} has ${regs[i].size} ${regs[i].size === 1 ? what : `${what}s`}, counted from 0`);
        return Array.from({ length: hi - lo + 1 }, (_, k) => start + lo + k);
    };
    const push = (op: Omit<Op, "id">, box?: number) => {
        if (ops.length >= MAX_OPS) fail(`This has more than ${MAX_OPS} gates, the most the composer holds`);
        if (new Set(op.wires).size !== op.wires.length) fail("A gate can’t use the same qubit twice");
        if (when && !canWhen(op.gate)) fail(`The composer can’t put ${GATES[op.gate].name.toLowerCase()} inside an “if”`);
        ops.push({ ...op, id: ops.length + 1, box, when });
    };
    const measure = (from: string, to: string, box?: number) => {
        const [qs, cs] = [find(q, from, "qubit"), find(c, to, "bit")];
        if (qs.length !== cs.length) fail(`${from} and ${to} aren’t the same size`);
        qs.forEach((w, i) => push({ gate: "M", wires: [w], bit: cs[i] }, box));
    };
    const declare = (regs: Reg[], name: string, size: string | undefined) => {
        if ([...q, ...c].some((r) => r.name === name)) fail(`${name} is declared twice`);
        const n = Number(size ?? 1);
        if (!Number.isInteger(n) || n < 1) fail(`${name} needs a size`);
        regs.push({ name, size: n });
        if (total(q) > MAX_QUBITS) fail(`This uses ${total(q)} qubits, and the composer holds ${MAX_QUBITS}`);
        if (total(c) > MAX_BITS) fail(`This uses ${total(c)} classical bits, and the composer holds ${MAX_BITS}`);
    };

    /** One gate call. Inside a gate of the program's own, `wires` and `scope` say what its letters stand for */
    const gate = (call: string, box: number | undefined, scope: Record<string, number>, wires: Record<string, number> | null, outer: { controls: number[]; inverse: boolean }, deep = 0) => {
        if (deep > 20) fail("A gate is defined in terms of itself");
        let rest = call;
        let extra = 0;
        let { inverse } = outer;
        for (;;) {
            const [all, kind, count] = /^(ctrl|inv|negctrl|pow)\s*(?:\(([^)]*)\))?\s*@\s*/.exec(rest) ?? [];
            if (!all) break;
            if (kind === "ctrl") extra += count ? Math.round(value(count, scope)) : 1;
            else if (kind === "inv") inverse = !inverse;
            else fail(`${kind} @ isn’t something the composer can draw`);
            rest = rest.slice(all.length);
        }
        const [, name, tail] = /^([A-Za-z_]\w*)\s*([\s\S]*)$/.exec(rest) ?? fail(`“${call}” isn’t something this can read`);
        let args = tail;
        let angles: number[] = [];
        if (tail.startsWith("(")) {
            let [depth, i] = [0, 0];
            do { if (tail[i] === "(") depth++; if (tail[i] === ")") depth--; i++; } while (depth && i < tail.length);
            angles = split(tail.slice(1, i - 1)).map((t) => value(t, scope));
            args = tail.slice(i);
        }
        if (name === "gphase" && !extra && !outer.controls.length) return; // the same for the whole state, so nothing shows it
        const given = split(args).map((ref) => (wires ? [Object.hasOwn(wires, ref) ? wires[ref] : fail(`“${ref}” isn’t one of this gate’s qubits`)] : find(q, ref, "qubit")));
        // A whole register stands for one gate on each of its qubits
        const wide = Math.max(1, ...given.map((g) => g.length));
        if (given.some((g) => g.length !== 1 && g.length !== wide)) fail("These registers aren’t the same size");
        for (let k = 0; k < wide; k++) {
            const at = given.map((g) => g[g.length === 1 ? 0 : k]);
            const controls = [...outer.controls, ...at.slice(0, extra)];
            const targets = at.slice(extra);
            const known = Object.hasOwn(NAMES, name) ? NAMES[name] : undefined;
            const mine = own.get(name);
            if (known) {
                const [id, more] = known;
                const want = GATES[id].params?.length ?? 0;
                if (angles.length !== want) fail(`${name} takes ${want || "no"} ${want === 1 ? "angle" : "angles"}`);
                if (targets.length !== more + GATES[id].wires) fail(`${name} takes ${more + GATES[id].wires} qubits`);
                if (controls.length && !canControl(id)) { if (id === "ID") continue; fail(`${name} can’t take a control here`); }
                // Four half turns of 2π bring any rotation back, controlled or not
                const turns = angles.map((x) => (x / Math.PI) % 4);
                if (id === "ISWAP" && inverse) { // the same as a quarter turn about XX and one about YY
                    for (const g of ["RXX", "RYY"] as const) push({ gate: g, wires: [...controls, ...targets], controls: controls.length || undefined, params: [0.5] }, box);
                    continue;
                }
                const params = !inverse ? turns : id === "U" ? [-turns[0], -turns[2], -turns[1]] : turns.map((x) => -x);
                push({ gate: inverse ? BACK[id] ?? id : id, wires: [...controls, ...targets], controls: controls.length + more || undefined, params: want ? params : undefined }, box);
            } else if (name === "u2" || name === "cu") {
                const [a, b, d, e = 0] = name === "u2" ? [Math.PI / 2, ...angles] : angles;
                if (angles.length !== (name === "u2" ? 2 : 4) || targets.length !== (name === "u2" ? 1 : 2)) fail(`${name} doesn’t look right`);
                const turn = (inverse ? [-a, -d, -b] : [a, b, d]).map((x) => (x / Math.PI) % 4);
                if (e) push({ gate: "P", wires: [...controls, targets[0]], controls: controls.length || undefined, params: [((inverse ? -e : e) / Math.PI) % 4] }, box);
                push({ gate: "U", wires: [...controls, ...targets], controls: controls.length + targets.length - 1 || undefined, params: turn }, box);
            } else if (mine) {
                if (mine.params.length !== angles.length || mine.wires.length !== targets.length) fail(`${name} takes ${mine.params.length} angles and ${mine.wires.length} qubits`);
                const inner = statements(mine.body).map((l) => l.text).filter((t) => !t.startsWith("barrier"));
                if (inverse) inner.reverse();
                const [names, letters] = [Object.fromEntries(mine.params.map((p, i) => [p, angles[i]])), Object.fromEntries(mine.wires.map((w, i) => [w, targets[i]]))];
                inner.forEach((t) => gate(t, box, names, letters, { controls, inverse }, deep + 1));
            } else fail(`The composer has no gate called ${name}`);
        }
    };

    /** "c[0] == 1", "c[0]", "!c[0]" or "c == 3" */
    const condition = (text: string): When => {
        const [, not, ref, sign, right] = /^(!?)\s*(\w+\s*(?:\[\s*\d+\s*\])?)\s*(?:(==|!=)\s*(\d+|true|false|"[01]+"))?$/.exec(text.trim()) ?? fail(`The composer can’t follow “if (${text.trim()})”. It can compare a bit or a register with a number`);
        const bits = find(c, ref, "bit");
        const reg = c.findIndex((r) => r.name === ref.trim());
        const wide = bits.length > 1;
        if (wide && (not || sign !== "==")) fail("A register can only be compared with ==");
        const value = right === undefined || right === "true" ? 1 : right === "false" ? 0 : right.startsWith('"') ? parseInt(right.slice(1, -1), 2) : Number(right);
        if (value >= 2 ** bits.length) fail(`${ref.trim()} never reads ${value}`);
        return wide ? { on: "reg", at: reg, value } : { on: "bit", at: bits[0], value: (sign === "!=") !== !!not ? 1 - value : value };
    };
    const inside = (test: When, work: () => void) => {
        if (when) fail("The composer can’t put one “if” inside another");
        when = test;
        try { work(); } finally { when = undefined; }
    };
    let before: When | null = null; // the "if" just above, for an "else"

    const one = ({ text: t, line: here, body }: Line, box?: number) => {
        line = here;
        let m: RegExpExecArray | null;
        const above = before;
        before = null;
        if ((m = /^if\s*\(([^()]*)\)\s*([\s\S]*)$/.exec(t))) {
            const test = condition(m[1]);
            const [, , rest] = m;
            if (body === undefined ? !rest : rest) fail("This “if” isn’t something the composer can read");
            inside(test, () => (body === undefined ? one({ text: rest, line: here }, box) : statements(body, here).forEach((l) => one(l, box))));
            before = test;
            return;
        }
        if ((m = /^else\b\s*([\s\S]*)$/.exec(t))) {
            const test = above ?? fail("This “else” has no “if” above it");
            if (test.on === "reg") fail("The composer can’t show “else” for a whole register");
            if (body === undefined ? !m[1] : m[1]) fail("The composer can’t show this “else”");
            const rest = m[1];
            inside({ ...test, value: 1 - test.value }, () => (body === undefined ? one({ text: rest, line: here }, box) : statements(body, here).forEach((l) => one(l, box))));
            return;
        }
        if (body !== undefined) {
            if ((m = /^gate\s+([A-Za-z_]\w*)\s*(?:\(([^)]*)\))?\s*([\s\S]*)$/.exec(t))) { own.set(m[1], { params: split(m[2] ?? ""), wires: split(m[3]), body }); return; }
            if ((m = /^box\s*(?:"([^"]*)")?\s*(?:\[[^\]]*\])?$/.exec(t)) && box === undefined) {
                const id = Object.keys(boxes).length + 1;
                boxes[id] = m[1] ?? "";
                statements(body, here).forEach((l) => one(l, id));
                return;
            }
            fail(`The composer can’t show “${t.split(/[\s(]/)[0] || "{"}” blocks`);
        }
        if (/^(OPENQASM\b|include\b|pragma\b|#pragma)/.test(t)) return;
        if ((m = /^qubit\s*(?:\[\s*(\d+)\s*\])?\s+?(\w+)$/.exec(t) ?? /^qubit\s*\[\s*(\d+)\s*\]\s*(\w+)$/.exec(t))) { declare(q, m[2], m[1]); return; }
        if ((m = /^(qreg|creg)\s+(\w+)\s*(?:\[\s*(\d+)\s*\])?$/.exec(t))) { declare(m[1] === "qreg" ? q : c, m[2], m[3]); return; }
        if ((m = /^bit\s*(?:\[\s*(\d+)\s*\])?\s*(\w+)\s*(?:=\s*measure\s+([\s\S]+))?$/.exec(t))) { declare(c, m[2], m[1]); if (m[3]) measure(m[3].trim(), m[2], box); return; }
        if (!q.length) fail("A circuit starts by declaring its qubits, such as qubit[2] q;");
        if ((m = /^measure\s+([\s\S]+?)\s*->\s*([\s\S]+)$/.exec(t))) { measure(m[1], m[2], box); return; }
        if ((m = /^([\s\S]+?)\s*=\s*measure\s+([\s\S]+)$/.exec(t))) { measure(m[2].trim(), m[1].trim(), box); return; }
        if ((m = /^reset\s+([\s\S]+)$/.exec(t))) { split(m[1]).flatMap((r) => find(q, r, "qubit")).forEach((w) => push({ gate: "RESET", wires: [w] }, box)); return; }
        if ((m = /^barrier\b\s*([\s\S]*)$/.exec(t))) { push({ gate: "BARRIER", wires: m[1] ? [...new Set(split(m[1]).flatMap((r) => find(q, r, "qubit")))].sort((a, b) => a - b) : Array.from({ length: total(q) }, (_, i) => i) }, box); return; }
        if ((m = /^delay\s*\[\s*([\d.]+)\s*(ns|us|µs|μs|ms|s)\s*\]\s*([\s\S]+)$/.exec(t))) {
            const us = Number(m[1]) * { ns: 1e-3, us: 1, "µs": 1, "μs": 1, ms: 1e3, s: 1e6 }[m[2]]!;
            if (!(us >= 0 && us <= 500)) fail("The composer waits 500 µs at most");
            split(m[3]).flatMap((r) => find(q, r, "qubit")).forEach((w) => push({ gate: "DELAY", wires: [w], params: [us] }, box));
            return;
        }
        if ((m = /^(if|for|while|def|let|const|input|output|int|uint|float|angle|bool|duration|stretch|switch|return|extern|opaque|defcal|cal)\b/.exec(t))) fail(`The composer can’t show “${m[1]}”`);
        gate(t, box, {}, null, { controls: [], inverse: false });
    };

    try {
        statements(text).forEach((l) => one(l));
        if (!q.length) return "No qubits are declared here, so this isn’t an OpenQASM circuit.";
    } catch (e) {
        if (!(e instanceof Problem)) throw e;
        return `Line ${(e as Problem & { line?: number }).line ?? line}: ${e.message}.`;
    }

    const qubits = total(q);
    // Names the composer can't use give way to ones it can
    const used: string[] = [];
    const named = (regs: Reg[], pool: string[]) => regs.map((r) => {
        const name = nameProblem(r.name, used) ? pool.find((n) => !used.includes(n))! : r.name;
        used.push(name);
        return { name, size: r.size };
    });
    const [qs, cs] = [named(q, ["q", "a", "b", "d", "e", "f"]), named(c, ["c", "m", "k", "n", "r", "v"])];
    const doc: Doc = { qubits, ops, boxes, q: qs.length === 1 && qs[0].name === "q" ? undefined : qs, c: !cs.length || (cs.length === 1 && cs[0].name === "c" && cs[0].size === qubits) ? undefined : cs };
    if (!doc.c && classical(doc).some((r) => qs.some((x) => x.name === r.name))) doc.c = [{ name: "m", size: qubits }];
    return doc;
}
