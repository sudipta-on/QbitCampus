import { useMemo, useState } from "react";
import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import Choose from "../common/Choose";
import Menu from "../common/Menu";
import ObservableField from "./ObservableField";
import type { Hill, Optimiser, Point } from "./useOptimiser";
import { angleText, encode, type Doc } from "../../lib/composer";
import { make, RECIPES, USUAL } from "../../lib/library";
import { presets } from "../../lib/observable";
import { cutText, links, METHODS, PACES, wrap, type Method, type Pace } from "../../lib/optimise";
import { MOLECULES } from "../../lib/vqe";

const minus = (text: string) => text.replace("-", "−");
const tidy = (x: number, places = 3) => minus((Math.abs(x) < 0.5 * 10 ** -places ? 0 : x).toFixed(places));
const SHOTS = [null, 256, 1024, 8192] as const;

/** Hydrogen with its atoms 0.75 Å apart, as an observable on two qubits */
const [c0, c1, c2, c3] = MOLECULES.find((m) => m.distance === 0.75)!.c;
const HYDROGEN = `${c0} - ${-c1} Z0 - ${-c1} Z1 + ${c2} Z0 Z1 + ${c3} X0 X1`;

export interface Start { name: string; about: string; note: string; code: string; text: string }
/** Whole problems to begin from: a circuit with angles to tune, and what to tune them for */
const starts = (): Start[] => {
    const chain = make(RECIPES.find((r) => r.id === "real-amplitudes")!, { ...USUAL, qubits: 4, pattern: "linear", reps: 2, seed: 4 });
    const ring = [[0, 1], [1, 2], [2, 3], [0, 3]] as [number, number][];
    return [
        { name: "Hydrogen molecule", about: "VQE with two angles", note: "The lowest value is the energy of a hydrogen molecule, in hartrees. Press Run, or tap the map to start from somewhere else.", code: "2~RY0@5_8.RY1@-3_8.CX0-1", text: HYDROGEN },
        { name: "Cut a ring in two", about: "QAOA with one layer", note: "Give each qubit a side so that as many links as possible join different sides. One layer averages 3 of the 4. Import QAOA with 2 layers to reach all 4.", code: `4~H0.H1.H2.H3.${ring.map(([a, b]) => `RZZ${a}-${b}@1_8`).join(".")}.RX0@1_4.RX1@1_4.RX2@1_4.RX3@1_4`, text: cutText(ring) },
        { name: "Chain of magnets", about: "VQE with twelve angles", note: "Four small magnets that like to agree, in a field that pulls them sideways. Too many angles for a map, so watch the bars.", code: typeof chain === "string" ? "" : encode({ qubits: 4, ops: chain.ops }), text: presets(4).find((p) => p.name === "Magnet chain")!.text },
    ];
};

/** The value after each step, against the best there could be. Pressing it goes back to that step */
function Progress({ path, now, best, aim, onVisit }: { path: Point[]; now: number; best: number; aim: 1 | -1; onVisit: (i: number) => void }) {
    const [over, setOver] = useState<number | null>(null);
    const values = path.map((p) => p.value);
    const [low, high] = [Math.min(best, ...values), Math.max(best, ...values)];
    const room = Math.max(1e-6, high - low) * 0.09;
    const far = Math.max(20, path.length - 1);
    const x = (i: number) => (i / far) * 100;
    const y = (v: number) => ((high + room - v) / (high - low + 2 * room)) * 100;
    const at = Math.min(over ?? now, path.length - 1);
    const stepAt = (e: React.PointerEvent) => { const box = e.currentTarget.getBoundingClientRect(); return Math.max(0, Math.min(path.length - 1, Math.round(((e.clientX - box.left) / box.width) * far))); };
    return (
        <figure>
            <figcaption className="flex items-baseline justify-between gap-3 text-sm text-muted"><span className="text-base font-medium text-ink">Value after each step</span><span className="tabular-nums">Step {at}: {tidy(path[at].value)}</span></figcaption>
            <div className="relative mt-2 h-40 border-b border-l" onPointerMove={(e) => { if (e.pointerType === "mouse") setOver(stepAt(e)); }} onPointerLeave={() => setOver(null)} onClick={(e) => onVisit(stepAt(e as unknown as React.PointerEvent))}>
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full cursor-pointer overflow-visible" fill="none" role="img" aria-label={`Value after each of ${path.length - 1} steps, from ${tidy(values[0])} to ${tidy(values[values.length - 1])}. The ${aim > 0 ? "lowest" : "highest"} possible is ${tidy(best)}`}>
                    <path d={`M0 ${y(best)}H100`} stroke="var(--phase)" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                    <path d={path.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join("")} stroke="var(--action)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                    {over !== null && <path d={`M${x(at)} 0V100`} stroke="var(--wire)" vectorEffect="non-scaling-stroke" />}
                </svg>
                <span aria-hidden="true" className="pointer-events-none absolute -ml-[5px] -mt-[5px] size-2.5 rounded-full bg-action ring-2 ring-surface" style={{ left: `${x(at)}%`, top: `${y(path[at].value)}%` }} />
            </div>
            <input type="range" min={0} max={path.length - 1} value={now} disabled={path.length < 2} onChange={(e) => onVisit(Number(e.target.value))} aria-label="Step to look at" aria-valuetext={`Step ${now}: ${tidy(path[now].value)}`} className="mt-1 block h-8 accent-(--action) max-lg:h-11" style={{ width: `${Math.max(18, x(path.length - 1))}%` }} />
            <p aria-hidden="true" className="flex items-center gap-2 text-sm tabular-nums text-muted"><span className="w-6 border-t-2 border-dashed border-phase" />Best possible {tidy(best)}</p>
        </figure>
    );
}

const ends = (reach: number) => (reach === 1 ? ["−π", "0", "π"] : ["−2π", "0", "2π"]);

/** The value for every setting of two angles, dark where it is best, with the walk so far drawn on it */
function Map({ hill, names, path, now, here, aim, onPlace }: { hill: Hill; names: string[]; path: Point[]; now: number; here: number[]; aim: 1 | -1; onPlace: (at: number[]) => void }) {
    const { reach, side, values } = hill;
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const inside = (v: number) => { const w = wrap(v); return reach === 2 ? w : w > 1 ? w - 2 : w < -1 ? w + 2 : w; };
    const spot = (at: number[]) => [((inside(at[0]) + reach) / (2 * reach)) * 100, 100 - ((inside(at[1]) + reach) / (2 * reach)) * 100];
    const cells = useMemo(() => {
        const wide = 100 / side;
        return values.map((v, i) => {
            const good = high - low < 1e-9 ? 0 : (aim > 0 ? high - v : v - low) / (high - low);
            return <rect key={i} x={(i % side) * wide} y={100 - (Math.floor(i / side) + 1) * wide} width={wide + 0.15} height={wide + 0.15} style={{ fill: `color-mix(in srgb, var(--action) ${Math.round(4 + good * 86)}%, var(--surface))` }} />;
        });
    }, [values, side, low, high, aim]);
    const walk = path.slice(0, now + 1).map((p) => spot(p.at));
    // Leaving by one edge comes back in at the other, so the line breaks there
    const line = walk.map(([x, y], i) => `${i && Math.hypot(x - walk[i - 1][0], y - walk[i - 1][1]) < 50 ? "L" : "M"}${x} ${y}`).join("");
    const [px, py] = spot(here);
    return (
        <figure>
            <figcaption className="text-base font-medium">Every setting of the two angles</figcaption>
            <div className="mt-2 flex gap-1.5">
                <div aria-hidden="true" className="flex w-7 flex-col justify-between text-right text-sm text-muted">{[...ends(reach)].reverse().map((t) => <span key={t}>{t}</span>)}</div>
                <button
                    aria-label={`Map of the value. ${names[0]} runs across and ${names[1]} upwards. Press a spot to start from there`} title="Press a spot to start from there"
                    onClick={(e) => { if (!e.detail) return; const box = e.currentTarget.getBoundingClientRect(); const part = (v: number) => Math.round((-reach + 2 * reach * v) * 64) / 64; onPlace([part((e.clientX - box.left) / box.width), part(1 - (e.clientY - box.top) / box.height)]); }}
                    className="relative aspect-square w-full max-w-56 cursor-crosshair overflow-hidden rounded-md border"
                >
                    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" fill="none" aria-hidden="true">
                        <g shapeRendering="crispEdges">{cells}</g>
                        <path d={line} stroke="var(--surface)" strokeWidth="3" strokeLinejoin="round" /><path d={line} stroke="var(--ink)" strokeWidth="1.3" strokeLinejoin="round" />
                        {walk.length > 0 && <circle cx={walk[0][0]} cy={walk[0][1]} r="1.8" fill="var(--surface)" stroke="var(--ink)" />}
                        <circle cx={px} cy={py} r="3.2" fill="var(--excited)" stroke="var(--ink)" strokeWidth="1" />
                    </svg>
                </button>
            </div>
            <div aria-hidden="true" className="ml-8.5 flex max-w-56 justify-between text-sm text-muted">{ends(reach).map((t) => <span key={t}>{t}</span>)}</div>
            <p className="mt-1 max-w-[17rem] text-sm text-muted">Across: {names[0]}. Up: {names[1]}. The darkest spot is {tidy(aim > 0 ? low : high)}, the best this circuit can do.</p>
        </figure>
    );
}

/** The same for a single angle, as a curve */
function Curve({ hill, name, here, value, aim, onPlace }: { hill: Hill; name: string; here: number; value: number; aim: 1 | -1; onPlace: (at: number[]) => void }) {
    const { reach, side, values } = hill;
    const [low, high] = [Math.min(...values), Math.max(...values)];
    const y = (v: number) => 94 - ((v - low) / Math.max(1e-9, high - low)) * 88;
    const inside = (v: number) => { const w = wrap(v); return reach === 2 ? w : w > 1 ? w - 2 : w < -1 ? w + 2 : w; };
    return (
        <figure>
            <figcaption className="text-base font-medium">Every setting of the angle</figcaption>
            <button aria-label={`The value against ${name}. Press a spot to start from there`} title="Press a spot to start from there" onClick={(e) => { if (!e.detail) return; const box = e.currentTarget.getBoundingClientRect(); onPlace([Math.round((-reach + (2 * reach * (e.clientX - box.left)) / box.width) * 64) / 64]); }} className="relative mt-2 block h-40 w-full cursor-crosshair border-b border-l">
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" aria-hidden="true"><path d={values.map((v, i) => `${i ? "L" : "M"}${(i / (side - 1)) * 100} ${y(v)}`).join("")} stroke="var(--action)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
                <span className="absolute -ml-1.5 -mt-1.5 size-3 rounded-full border border-ink bg-excited" style={{ left: `${((inside(here) + reach) / (2 * reach)) * 100}%`, top: `${Math.max(0, Math.min(100, y(value)))}%` }} />
            </button>
            <div aria-hidden="true" className="flex justify-between text-sm text-muted">{ends(reach).map((t) => <span key={t}>{t}</span>)}</div>
            <p className="mt-1 text-sm text-muted">The best this circuit can do is {tidy(aim > 0 ? low : high)}.</p>
        </figure>
    );
}

interface Props {
    tuner: Optimiser;
    doc: Doc;
    names: string[];
    text: string;
    problem: string | null;
    collapsed: boolean;
    noisy: boolean;
    /** The average for the circuit as it is */
    value: number | null;
    /** What reading every qubit gives most often, and how often */
    likely: { reading: string; chance: number } | null;
    onText: (text: string) => void;
    onStart: (start: Start) => void;
}

/** VQE and QAOA in the open: a method turns the circuit's angles, step by step, to bring an observable to its best. */
export default function Optimise({ tuner, doc, names, text, problem, collapsed, noisy, value, likely, onText, onStart }: Props) {
    const { options, change, run, running, knobs, together, canShare, goal, hill, few, go, stop, visit, place } = tuner;
    const { method, pace, aim, shots } = options;
    const problems = useMemo(() => starts(), []);
    const best = goal ? goal[aim > 0 ? 0 : 1] : 0;
    const shown = run ? run.path[run.now].value : value ?? 0;
    const more = doc.qubits > 1 ? [
        { name: "MaxCut", note: `Links cut between two groups${doc.ops.some((o) => o.gate === "RZZ") ? ", one for each RZZ" : ", in a ring"}. Lower is better`, text: cutText(links(doc)) },
        ...(doc.qubits === 2 ? [{ name: "Hydrogen molecule", note: "Its energy with the atoms 0.75 Å apart", text: HYDROGEN }] : []),
    ] : [];

    if (!knobs.length) {
        return (
            <>
                <h3 className="font-sans text-lg font-semibold tracking-normal">This circuit has no angles to tune</h3>
                <p className="mt-1 max-w-[65ch] text-base text-muted">Add a gate with an angle, such as RY or RZZ, or begin with one of these. Undo brings your circuit back.</p>
                <ul className="mt-3 grid gap-2 @lg:grid-cols-3">
                    {problems.map((p) => <li key={p.name}><button onClick={() => onStart(p)} className="block h-full min-h-14 w-full rounded-md border px-3.5 py-2.5 text-left transition-colors hover:border-action hover:bg-tint/40"><span className="block text-base font-medium">{p.name}</span><span className="block text-sm text-muted">{p.about}</span></button></li>)}
                </ul>
            </>
        );
    }

    const steps = run ? run.path.length - 1 : 0;
    const state = running ? `Step ${steps}` : run && steps ? (run.settled ? `Settled after ${steps} steps` : `At step ${run.now} of ${steps}`) : `${knobs.length} ${knobs.length === 1 ? "angle" : "angles"} to tune`;
    const icon = "flex size-10 shrink-0 items-center justify-center rounded-full border transition-colors enabled:hover:border-action enabled:hover:text-action disabled:opacity-40 max-lg:size-11";
    return (
        <>
            <ObservableField text={text} qubits={doc.qubits} names={names} problem={problem} collapsed={collapsed} onText={onText} more={more} />
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button onClick={() => (running ? stop() : go(false))} disabled={!!problem} aria-label={running ? "Pause the optimiser" : "Run the optimiser"} className="btn btn-primary !min-h-10 !gap-2 !px-4 text-base disabled:opacity-40 max-lg:!min-h-11">{running ? <Pause size={16} fill="currentColor" aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}{running ? "Pause" : "Optimise"}</button>
                <button onClick={() => go(true)} disabled={!!problem || running} aria-label="One step" title="One step" className={icon}><SkipForward size={17} /></button>
                <button onClick={() => visit(0)} disabled={!run || run.now === 0} aria-label="Back to the first angles" title="Back to the first angles" className={icon}><RotateCcw size={17} /></button>
                <p className="ml-1 min-w-0 flex-1 basis-44 tabular-nums">
                    <span className="block text-lg font-semibold leading-6">⟨O⟩ = <output>{tidy(shown, 4)}</output></span>
                    <span role="status" className="text-sm text-muted">{state}{run && run.runs > 1 ? `, ${run.runs.toLocaleString("en")} circuits run` : ""}{noisy ? ", with noise" : ""}</span>
                </p>
                <Menu align="end" name="Problems to try" label="Problems" className="flex h-10 items-center gap-1.5 rounded-md px-2.5 text-base hover:bg-sunken max-lg:h-11" items={problems.map((p) => ({ label: p.name, note: p.about, onSelect: () => onStart(p) }))} />
            </div>

            {!problem && hill && Math.max(...hill.values) - Math.min(...hill.values) < 1e-6 && <p role="note" className="mt-3 rounded-md border px-3.5 py-2.5 text-base">Turning {knobs.length === 1 ? "this angle" : "these angles"} never changes this observable, so there is nothing to find. Choose another under Examples.</p>}
            {!problem && (
                <div className={`mt-4 grid gap-x-6 gap-y-5 ${few ? "@xl:grid-cols-[1fr_minmax(0,17rem)]" : ""}`}>
                    <Progress path={run?.path ?? [{ at: knobs.map((k) => k.at), value: value ?? 0 }]} now={run?.now ?? 0} best={best} aim={aim} onVisit={visit} />
                    {few && (!hill ? <p className="flex h-40 items-center text-sm text-muted">Drawing the map…</p>
                        : knobs.length === 2 ? <Map hill={hill} names={knobs.map((k) => k.name)} path={run?.path ?? []} now={run?.now ?? 0} here={run ? run.path[run.now].at : knobs.map((k) => k.at)} aim={aim} onPlace={place} />
                        : <Curve hill={hill} name={knobs[0].name} here={run ? run.path[run.now].at[0] : knobs[0].at} value={value ?? 0} aim={aim} onPlace={place} />)}
                </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 @2xl:grid-cols-4">
                <Choose label="Look for the" value={aim > 0 ? "low" : "high"} onChange={(v) => change({ aim: v === "low" ? 1 : -1 })} options={[{ value: "low", name: "Lowest", note: "As VQE does with an energy" }, { value: "high", name: "Highest" }]} />
                <Choose<Method> label="Method" value={method} onChange={(m) => change({ method: m })} options={(Object.keys(METHODS) as Method[]).map((m) => ({ value: m, name: METHODS[m].name, note: METHODS[m].does }))} />
                <Choose<Pace> label="Stride" value={pace} onChange={(p) => change({ pace: p })} options={(Object.keys(PACES) as Pace[]).map((p) => ({ value: p, name: PACES[p].name, note: PACES[p].does }))} />
                <Choose label="Each value from" value={String(shots)} onChange={(s) => change({ shots: s === "null" ? null : Number(s) })} options={SHOTS.map((s) => ({ value: String(s), name: s ? `${s.toLocaleString("en")} shots` : "Exact sums", note: s ? "For each product, so it scatters as on a real machine" : "No scatter, which only a simulation can do" }))} />
            </div>
            {canShare && <label className="mt-2 flex min-h-9 w-fit items-center gap-2.5 text-base max-lg:min-h-11"><input type="checkbox" checked={together} onChange={(e) => change({ together: e.target.checked })} className="size-5 accent-(--action)" />Equal angles in a layer turn together, as in QAOA</label>}

            <section aria-label="Angles" className="mt-4">
                <h3 className="font-sans text-base font-medium tracking-normal">Angles in the circuit</h3>
                <ul className="mt-1 grid gap-x-6 @lg:grid-cols-2 @4xl:grid-cols-3">
                    {knobs.map((k, i) => {
                        const at = wrap(run ? run.path[run.now].at[i] : k.at);
                        return (
                            <li key={`${k.of[0].id}/${k.of[0].param}`} className="flex h-8 items-center gap-2 text-sm tabular-nums">
                                <span className="w-20 shrink-0 truncate" title={k.name}>{k.name}</span>
                                <span aria-hidden="true" className="relative h-2 min-w-0 flex-1 rounded-full bg-sunken">
                                    <span className="absolute inset-y-0 rounded-full bg-action" style={{ left: `${50 + Math.min(0, at) * 25}%`, width: `${Math.abs(at) * 25}%` }} />
                                    <span className="absolute -inset-y-0.5 left-1/2 w-px bg-wire" />
                                </span>
                                <span className="w-16 shrink-0 text-right">{minus(angleText(at))}</span>
                            </li>
                        );
                    })}
                </ul>
                {likely && <p className="mt-2 text-sm text-muted">Reading every qubit now most often gives <b className="font-mono font-semibold text-ink">{likely.reading}</b>, {Math.round(likely.chance * 100)}% of the time.</p>}
            </section>
        </>
    );
}
