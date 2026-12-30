/** Gates raised to a power that changes with time, X^f(t). Time runs from 0 to CYCLE, then starts again. */
export const CYCLE = 2;
/** The moment written into exported code, which has no clock of its own */
export const MOMENT = 0.5;
/** The line that sets it. The comment is what tells the reader this t is the time, and not some other number */
export const CLOCK_LINE = `t = ${MOMENT}  # time, from 0 to ${CYCLE}`;
export const LONGEST = 60;
/** Moments a study of a gate is worked out at */
export const TIMES = Array.from({ length: 81 }, (_, i) => (i / 80) * CYCLE);

/** One full turn of a gate like X takes exactly one cycle at t, so it loops without a jump */
export const PRESETS: { name: string; formula: string; does: string }[] = [
    { name: "Steady", formula: "t", does: "Turns at a constant speed." },
    { name: "Backward", formula: "-t", does: "The same speed, the other way round." },
    { name: "Swing", formula: "sin(pi*t)", does: "Goes one way, slows, and comes back past the start." },
    { name: "Pulse", formula: "exp(-((t-1)/0.3)^2)", does: "Rises to the whole gate at t = 1, then lets go." },
    { name: "Switch on", formula: "1/(1+exp(-8(t-1)))", does: "Nothing at first, then a smooth change to the whole gate." },
    { name: "Fixed half", formula: "1/2", does: "Half of the gate, all the time." },
];

type Fn = (t: number) => number;
export interface Formula { at: Fn; /** As Python would write it */ code: string; /** Whether it depends on time at all */ moves: boolean }
const CALLS: Record<string, Fn> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, sqrt: Math.sqrt, abs: Math.abs, log: Math.log, tanh: Math.tanh };

/** Reads a formula such as sin(pi*t)^2 or 1 - abs(2t - 1). Gives null if it makes no sense. */
function read(text: string): Formula | null {
    if (/[^ -~π−²]/.test(text)) return null;
    const tokens: string[] = text.toLowerCase().replace(/π/g, " pi ").replace(/−/g, "-").replace(/²/g, "^2").replace(/\*\*/g, "^").match(/\d+\.?\d*|\.\d+|[a-z]+|\S/g) ?? [];
    let at = 0;
    const eat = (t: string) => tokens[at] === t && ++at > 0;
    const fail = (): never => { throw new Error("formula"); };
    // Each part carries its own Python along. The rules of precedence are the same, so no brackets are needed
    type Part = [Fn, string];
    const sum = (): Part => {
        let left = product();
        for (;;) {
            const [a, x] = left;
            if (eat("+")) { const [b, y] = product(); left = [(t) => a(t) + b(t), `${x} + ${y}`]; }
            else if (eat("-")) { const [b, y] = product(); left = [(t) => a(t) - b(t), `${x} - ${y}`]; }
            else return left;
        }
    };
    const product = (): Part => {
        let left = signed();
        for (;;) {
            const [a, x] = left;
            if (eat("*")) { const [b, y] = signed(); left = [(t) => a(t) * b(t), `${x}*${y}`]; }
            else if (eat("/")) { const [b, y] = signed(); left = [(t) => a(t) / b(t), `${x}/${y}`]; }
            else if (at < tokens.length && /^[a-z(]/.test(tokens[at])) { const [b, y] = power(); left = [(t) => a(t) * b(t), `${x}*${y}`]; } // 2t, 3(t+1)
            else return left;
        }
    };
    const signed = (): Part => { if (eat("-")) { const [a, x] = signed(); return [(t) => -a(t), `-${x}`]; } eat("+"); return power(); };
    const power = (): Part => { const [a, x] = atom(); if (!eat("^")) return [a, x]; const [b, y] = signed(); return [(t) => a(t) ** b(t), `${x}**${y}`]; };
    const atom = (): Part => {
        const token = tokens[at++] ?? fail();
        if (/^\.?\d/.test(token)) { const x = Number(token); return [() => x, String(x)]; }
        if (token === "t") return [(t) => t, "t"];
        if (token === "pi") return [() => Math.PI, "pi"];
        if (token === "e") return [() => Math.E, "e"];
        if (token === "(") { const [f, x] = sum(); return eat(")") ? [f, `(${x})`] : fail(); }
        const call = Object.hasOwn(CALLS, token) && eat("(") ? CALLS[token] : fail();
        const [f, x] = sum();
        return eat(")") ? [(t) => call(f(t)), `${token}(${x})`] : fail();
    };
    try {
        const [f, code] = sum();
        return at < tokens.length ? null : { at: f, code, moves: tokens.includes("t") };
    } catch { return null; }
}

const known = new Map<string, Formula | null>();
/** A formula that has a value all the way through the cycle, or null */
export function formulaOf(text: string): Formula | null {
    const old = known.get(text);
    if (old !== undefined) return old;
    const f = text.length <= LONGEST ? read(text) : null;
    const good = f && Array.from({ length: 129 }, (_, i) => f.at((i / 128) * CYCLE)).every((x) => Number.isFinite(x) && Math.abs(x) < 1000) ? f : null;
    if (known.size > 300) known.clear();
    known.set(text, good);
    return good;
}
/** The power at one moment. A gap too thin for the check above to find counts as nothing */
export const powerAt = (text: string, t: number) => { const x = formulaOf(text)?.at(t) ?? 1; return Number.isFinite(x) ? x : 0; };
export const moves = (text?: string) => !!text && !!formulaOf(text)?.moves;
/** As people write it: sin(πt), t² */
export const pretty = (text: string) => text.replace(/\bpi\b/g, "π").replace(/\s+|(?<=[\dπt)])\*(?=[a-zπ(])/g, "").replace(/\^2(?![\d.])/g, "²").replace(/-/g, "−");

/* In a link: X0^f_ and then the formula */
export const packPower = (text: string) => `f_${encodeURIComponent(text).replace(/[.~*!_]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
export function unpackPower(text: string): string | null {
    try {
        if (text.startsWith("f_")) { const formula = decodeURIComponent(text.slice(2)); return formulaOf(formula) ? formula : null; }
        const share = oldPulse(text);
        return share === null ? null : String(Number(share.toFixed(6)));
    } catch { return null; }
}

/** Circuits saved before gates had powers sent them as pulses, 40_gauss_100. What counts is how far that turned the qubit: 1 is the whole gate */
function oldPulse(text: string): number | null {
    const [ns, shape, strength, code = ""] = text.split("_");
    const shapes: Record<string, string> = { square: "1", gauss: "exp(-((t-0.5)/0.18)^2/2)", cosine: "(1-cos(2*pi*t))/2", ramp: "t", echo: "sin(2*pi*t)", custom: decodeURIComponent(code) };
    const f = Object.hasOwn(shapes, shape ?? "") && /^\d+$/.test(ns) && /^\d+$/.test(strength ?? "") ? read(shapes[shape]) : null;
    if (!f) return null;
    let [whole, area] = [0, 0];
    for (let i = 0; i <= 512; i++) {
        const h = f.at(i / 512);
        const part = Number.isFinite(h) ? h * (i % 512 ? 1 : 0.5) : 0;
        whole += part;
        area += Math.abs(part);
    }
    return ((area ? whole / area : 1) * Number(strength)) / 100;
}
