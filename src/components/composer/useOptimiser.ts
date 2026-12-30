import { useEffect, useMemo, useRef, useState } from "react";
import { encode, type Doc } from "../../lib/composer";
import { atMoment, type Noise } from "../../lib/engine";
import type { Clock } from "./useClock";
import type { Term } from "../../lib/observable";
import { cost, knobs, limits, shares, turned, walker, type Knob, type Method, type Pace, type Walker } from "../../lib/optimise";

export interface Point { at: number[]; value: number }
interface Run {
    /** What was being optimised. Changing it starts over */
    key: string;
    doc: Doc;
    knobs: Knob[];
    path: Point[];
    /** Which point of the path the circuit is at */
    now: number;
    runs: number;
    settled: boolean;
}
export interface Options { method: Method; pace: Pace; aim: 1 | -1; shots: number | null; /** null lets the circuit decide */ together: boolean | null }
export interface Hill { key: string; /** Each knob runs from −reach to +reach, in multiples of π */ reach: number; side: number; values: number[] }

const LONGEST = 150;
const pause = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); });
/** Lets the page breathe during long sums */
const breather = () => { let from = performance.now(); return async () => { if (performance.now() - from > 14) { await pause(0); from = performance.now(); } }; };

/** Holds gates that change with time where they are at one moment */
const held = (doc: Doc, t: number): Doc => ({ ...doc, ops: atMoment(doc.ops, t) });

/** Runs an optimiser on the circuit, writing each step's angles into it. Time stands still while it works. */
export function useOptimiser(doc: Doc, names: string[], terms: Term[] | null, noise: Noise | null, active: boolean, clock: Clock, write: (doc: Doc) => void) {
    const moment = clock.running ? null : clock.t;
    const [options, setOptions] = useState<Options>({ method: "adam", pace: "medium", aim: 1, shots: null, together: null });
    const [run, setRun] = useState<Run | null>(null);
    const [busy, setBusy] = useState<object | null>(null);
    const [hill, setHill] = useState<Hill | null>(null);

    const labels = names.join();
    const own = useMemo(() => shares(doc, labels.split(",")), [doc, labels]);
    const together = options.together ?? own;
    const fresh = useMemo(() => knobs(doc, labels.split(","), together), [doc, labels, together]);
    const goal = useMemo(() => (terms ? limits(terms, doc.qubits) : null), [terms, doc.qubits]);
    const key = JSON.stringify([terms, options.aim, options.together]);
    const live = run && run.doc === doc && run.key === key ? run : null;
    const running = busy !== null && live !== null;
    const tuned = live?.knobs ?? fresh;

    const token = useRef<{ on: boolean } | null>(null);
    const mine = useRef(new WeakSet<Doc>());
    const mind = useRef<{ sign: string; path: Point[] | null; walker: Walker } | null>(null);
    const latest = useRef({ noise, options });
    useEffect(() => { latest.current = { noise, options }; });
    const stop = () => { if (token.current) token.current.on = false; token.current = null; };
    // Any other change to the circuit, or to what is asked of it, ends the run
    useEffect(() => { if (!mine.current.has(doc)) stop(); }, [doc]);
    useEffect(() => stop, [key]);

    const put = (next: Doc) => { mine.current.add(next); write(next); };

    const go = async (once: boolean) => {
        if (!terms || !fresh.length || running) return;
        stop();
        clock.pause();
        const still = clock.t;
        const self = { on: true };
        token.current = self;
        mine.current.add(doc);
        const of = tuned;
        const roll = Math.random;
        let state: Run = live ? { ...live, path: live.path.slice(0, live.now + 1), settled: false } : { key, doc, knobs: of, path: [], now: 0, runs: 0, settled: false };
        const ask = () => cost(held(doc, still), of, terms, latest.current.noise, roll);
        if (!state.path.length) {
            const first = ask();
            const at = of.map((k) => k.at);
            state = { ...state, path: [{ at, value: first.value(at, latest.current.options.shots) }], runs: first.runs() };
        }
        setRun(state);
        setBusy(self);
        const spread = Math.max(1e-9, terms.reduce((s, t) => s + Math.abs(t.weight), 0));
        for (let k = 0; self.on && k < (once ? 1 : LONGEST); k++) {
            const from = performance.now();
            const { method, pace, aim, shots } = latest.current.options;
            const sign = `${method}/${pace}`;
            // Stepping on from the end keeps the method's memory; anywhere else it starts fresh
            if (!mind.current || mind.current.sign !== sign || mind.current.path !== state.path) mind.current = { sign, path: state.path, walker: walker(method, pace, of, terms, aim, roll) };
            const here = ask();
            const at = await mind.current.walker.step(here, state.path[state.path.length - 1].at, shots, breather());
            if (!self.on) break;
            const path = [...state.path, { at, value: here.value(at, shots) }];
            mind.current.path = path;
            const last = path.slice(-8).map((p) => p.value);
            const settled = !shots && last.length === 8 && Math.max(...last) - Math.min(...last) < 2e-6 * spread;
            const next = turned(doc, of, at);
            state = { ...state, doc: next, path, now: path.length - 1, runs: state.runs + here.runs(), settled };
            put(next);
            setRun(state);
            if (settled) break;
            await pause(Math.max(16, 90 - (performance.now() - from)));
        }
        self.on = false;
        if (token.current === self) token.current = null;
        setBusy((b) => (b === self ? null : b));
    };

    /** Puts the circuit back to one of the points on the way */
    const visit = (i: number) => {
        if (!live || i === live.now) return;
        stop();
        const next = turned(doc, live.knobs, live.path[i].at);
        put(next);
        setRun({ ...live, doc: next, now: i, settled: false });
    };
    /** Moves the angles somewhere else, for a new start */
    const place = (at: number[]) => { stop(); setRun(null); put(turned(doc, tuned, at)); };
    const change = (some: Partial<Options>) => setOptions((o) => ({ ...o, ...some }));
    const forget = () => { stop(); setRun(null); };

    /* The value everywhere, when there are only one or two angles to draw it against */
    const few = active && moment !== null && terms !== null && (tuned.length === 1 || tuned.length === 2);
    const turnsFar = tuned.some((k) => k.of.some(({ id }) => doc.ops.find((o) => o.id === id)?.controls));
    const ground = few ? JSON.stringify([encode(turned(doc, tuned, tuned.map(() => 0))), tuned.map((k) => k.of), terms, noise, doc.ops.some((o) => o.power) ? moment : 0]) : "";
    const survey = useRef({ doc, tuned, terms, noise, moment });
    useEffect(() => { survey.current = { doc, tuned, terms, noise, moment }; });
    useEffect(() => {
        if (!ground) return;
        let on = true;
        (async () => {
            await pause(60);
            const { doc, tuned, terms, noise, moment } = survey.current;
            if (!on || !terms) return;
            const ask = cost(held(doc, moment ?? 0), tuned, terms, noise, Math.random);
            const [reach, side] = [turnsFar ? 2 : 1, tuned.length === 1 ? 97 : 33];
            const rest = breather();
            const values: number[] = [];
            const spot = (i: number) => -reach + (2 * reach * i) / (side - 1);
            for (let y = 0; y < (tuned.length === 1 ? 1 : side); y++) for (let x = 0; x < side; x++) {
                values.push(ask.value(tuned.length === 1 ? [spot(x)] : [spot(x), spot(y)]));
                await rest();
                if (!on) return;
            }
            setHill({ key: ground, reach, side, values });
        })();
        return () => { on = false; };
    }, [ground, turnsFar]);

    return { options, change, run: live, running, knobs: tuned, together, canShare: useMemo(() => knobs(doc, labels.split(","), true).length < knobs(doc, labels.split(","), false).length || !!live && live.knobs.some((k) => k.of.length > 1), [doc, labels, live]), goal, hill: ground && hill?.key === ground ? hill : null, few, go, stop, visit, place, forget };
}
export type Optimiser = ReturnType<typeof useOptimiser>;
