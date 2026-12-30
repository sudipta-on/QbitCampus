import { useEffect, useMemo, useState } from "react";
import { Pause, Play } from "lucide-react";
import ObservableField from "./ObservableField";
import { readAlong, signOf, type Vec } from "../../lib/engine";
import { parseObservable, type Term } from "../../lib/observable";

const tidy = (x: number, places = 3) => (Math.abs(x) < 0.5 * 10 ** -places ? 0 : x).toFixed(places).replace("-", "−");
const signed = (x: number) => `${x < -0.0005 ? "−" : "+"}${Math.abs(x).toFixed(3)}`;
const percent = (p: number) => `${Math.round(p * 1000) / 10}%`;

/** Z₀X₂, highest qubit last. A plain number has no letters */
function Product({ term }: { term: Term }) {
    const parts = term.axes.flatMap((a, q) => (a === "I" ? [] : [[a, q] as const]));
    return parts.length ? <span className="whitespace-nowrap font-medium">{parts.map(([a, q]) => <span key={q}>{a}<sub className="text-[0.7em]">{q}</sub></span>)}</span> : <span className="font-medium">I</span>;
}

/** The readings that count +1 against those that count −1. The beam leans by the expectation value. */
function Scales({ plus, minus }: { plus: number; minus: number }) {
    const lean = (minus - plus) * 13;
    const pan = (x: number, share: number, color: string, sign: string) => (
        <g className="transition-transform duration-500 ease-out" style={{ transform: `translate(${x}px, ${(x < 0 ? -1 : 1) * Math.sin((lean * Math.PI) / 180) * 74}px)` }}>
            <path d="M0 0L-24 38H24Z" stroke="var(--wire)" strokeWidth="1.5" />
            <circle cy={38} r="17" fill={color} className="transition-transform duration-500 ease-out" style={{ transformOrigin: "0 38px", transform: `translateY(${-17 * Math.sqrt(share)}px) scale(${Math.sqrt(share)})` }} />
            <path d="M-28 38Q0 52 28 38Z" fill="var(--ink)" />
            <text y="66" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ink)">{sign}</text>
        </g>
    );
    return (
        <svg viewBox="-112 -34 224 122" className="mx-auto w-full max-w-64" fill="none" role="img" aria-label={`Scales: ${percent(plus)} counts plus one, ${percent(minus)} counts minus one`}>
            <path d="M0 0V78M-22 80H22" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
            <path d="M-74 0H74" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" className="transition-transform duration-500 ease-out" style={{ transform: `rotate(${lean}deg)` }} />
            <circle r="4.5" fill="var(--ink)" />
            {pan(-74, plus, "var(--action)", "+1")}{pan(74, minus, "var(--phase)", "−1")}
        </svg>
    );
}

interface Props {
    /** The state being asked about, and the same state without noise when that differs */
    state: Vec;
    ideal: Vec | null;
    qubits: number;
    names: string[];
    shots: number;
    collapsed: boolean;
    text: string | null;
    onText: (text: string) => void;
}

/** What an observable averages to, worked out in the open: turn, read, sign, add up. */
export default function Expectation({ state, ideal, qubits: n, names, shots, collapsed, text, onText }: Props) {
    const usual = "Z".repeat(n);
    const typed = text ?? usual;
    const [picked, setPicked] = useState(0);
    const [playing, setPlaying] = useState(false);

    const read = useMemo(() => parseObservable(typed, n), [typed, n]);
    const problem = typeof read === "string" ? read : null;
    const rows = useMemo(() => {
        if (typeof read === "string") return [];
        const mean = (probs: number[]) => probs.reduce((sum, p, i) => sum + signOf(i) * p, 0);
        const own = read.map((term) => { const probs = readAlong(state, n, term.axes); return { term, probs, mean: mean(probs), best: ideal ? mean(readAlong(ideal, n, term.axes)) : 0 }; });
        const starts = own.map((_, k) => own.slice(0, k).reduce((sum, r) => sum + r.term.weight * r.mean, 0));
        return own.map((r, k) => ({ ...r, from: starts[k], to: starts[k] + r.term.weight * r.mean }));
    }, [read, state, ideal, n]);
    const at = Math.min(picked, rows.length - 1);
    const count = rows.length;

    // Playing walks through the products, and the total grows with them
    useEffect(() => {
        if (!playing) return;
        const timer = setTimeout(() => { if (at + 1 < count) setPicked(at + 1); else setPlaying(false); }, 1500);
        return () => clearTimeout(timer);
    }, [playing, at, count]);

    const field = <ObservableField text={typed} qubits={n} names={names} problem={problem} collapsed={collapsed} onText={(t) => { setPlaying(false); setPicked(0); onText(t); }} />;
    if (problem || !rows.length) return field;

    const { term, probs, mean } = rows[at];
    const total = rows[rows.length - 1].to;
    const best = rows.reduce((sum, r) => sum + r.term.weight * r.best, 0);
    const spread = Math.sqrt(rows.reduce((sum, r) => sum + r.term.weight ** 2 * Math.max(0, 1 - r.mean ** 2), 0) / shots);
    const plus = probs.reduce((sum, p, i) => sum + (signOf(i) > 0 ? p : 0), 0);
    const minus = Math.max(0, 1 - plus);
    const measured = term.axes.flatMap((a, q) => (a === "I" ? [] : [q]));
    const turns = measured.filter((q) => term.axes[q] !== "Z");
    const reach = Math.max(1e-9, ...rows.flatMap((r) => [Math.abs(r.from), Math.abs(r.to)]));
    const x = (v: number) => 50 + (v / reach) * 48;
    const tall = Math.max(...probs, 1e-9);

    return (
        <>
            {field}
            <div className="mt-3 flex items-center gap-3">
                <button onClick={() => { if (!playing) setPicked(0); setPlaying(!playing); }} aria-label={playing ? "Pause" : "Play the calculation"} title={playing ? "Pause" : "Play the calculation"} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-[scale,background-color] hover:bg-action-hover active:scale-90">
                    {playing ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
                </button>
                <p className="min-w-0 tabular-nums">
                    <span className="block text-xl font-semibold leading-7">⟨O⟩ = <output>{tidy(total)}</output></span>
                    <span className="text-sm text-muted">{shots.toLocaleString("en")} shots per product would give {tidy(total, 2)} ± {spread.toFixed(2)}{ideal && <>. Ideal circuit: <b className="font-semibold text-ink">{tidy(best)}</b></>}</span>
                </p>
            </div>

            <section aria-label="One product" className="mt-3 rounded-md border">
                <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 border-b bg-bg px-3 py-2 font-sans text-base font-medium tracking-normal">
                    <span>⟨<Product term={term} />⟩</span>
                    <span className="text-sm font-normal text-muted">{!measured.length ? "Nothing to measure: always 1" : turns.length ? <>Turn first: {turns.map((q) => `${term.axes[q] === "X" ? "H" : "S† then H"} on ${names[q]}`).join(", ")}</> : "Read as it is"}</span>
                </h3>
                <div className="grid items-center gap-x-4 px-3 py-2 @lg:grid-cols-2">
                    <div>
                        <ul aria-label="Chance of each reading, with its sign" className="flex h-32 items-stretch gap-1 overflow-x-auto">
                            {probs.map((p, i) => {
                                const up = signOf(i) > 0;
                                const label = measured.length ? i.toString(2).padStart(measured.length, "0") : "any";
                                return (
                                    <li key={i} title={`${label}: ${percent(p)}, counts ${up ? "+1" : "−1"}`} className="flex min-w-6 max-w-16 flex-1 flex-col">
                                        <span aria-hidden="true" className="relative flex-1 border-x border-transparent">
                                            <span className="absolute inset-x-0 top-1/2 border-t border-wire" />
                                            <span className={`absolute inset-x-[12%] transition-[height] duration-500 ease-out ${up ? "bottom-1/2 rounded-t-sm bg-action" : "top-1/2 rounded-b-sm bg-phase"}`} style={{ height: `${(p / tall) * 48}%` }} />
                                        </span>
                                        {probs.length <= 16 && <span aria-hidden="true" className="text-center font-mono text-xs leading-5 text-muted">{label}</span>}
                                        <span className="sr-only">{label}: {percent(p)}, counts {up ? "+1" : "−1"}</span>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="mt-1 text-sm text-muted">Up counts +1, for an even number of 1s. Down counts −1.</p>
                    </div>
                    <Scales plus={plus} minus={minus} />
                </div>
                <p className="border-t px-3 py-2 text-base tabular-nums">
                    <span className="text-action">{plus.toFixed(3)}</span> − <span className="text-phase">{minus.toFixed(3)}</span> = <b className="font-semibold">{tidy(mean)}</b>
                    {term.weight !== 1 && <>, times {tidy(term.weight, 3).replace(/\.?0+$/, "")} is <b className="font-semibold">{tidy(term.weight * mean)}</b></>}
                </p>
            </section>

            {rows.length > 1 && (
                <section aria-label="Adding up" className="mt-3">
                    <h3 className="mb-1 font-sans text-base font-medium tracking-normal">Adding up</h3>
                    <ol>
                        {rows.map((r, k) => {
                            const part = r.to - r.from;
                            const shown = !playing || k <= at;
                            return (
                                <li key={r.term.axes.join("")}>
                                    <button aria-pressed={k === at} onClick={() => { setPlaying(false); setPicked(k); }} className={`flex h-9 w-full items-center gap-2 rounded-md px-2 text-base tabular-nums transition-colors max-lg:h-11 ${k === at ? "bg-tint" : "hover:bg-sunken"}`}>
                                        <span className="w-28 shrink-0 truncate text-left">{r.term.weight === 1 ? "" : r.term.weight === -1 ? "−" : `${tidy(r.term.weight, 3).replace(/\.?0+$/, "")} `}<Product term={r.term} /></span>
                                        <span aria-hidden="true" className="relative h-5 min-w-0 flex-1">
                                            <span className="absolute inset-y-0 left-1/2 w-px bg-wire" />
                                            <span className={`absolute inset-y-0.5 min-w-0.5 rounded-sm transition-all duration-500 ease-out ${part < 0 ? "bg-phase" : "bg-action"}`} style={shown ? { left: `${x(Math.min(r.from, r.to))}%`, width: `${Math.abs(x(r.to) - x(r.from))}%` } : { left: `${x(r.from)}%`, width: 0, opacity: 0 }} />
                                        </span>
                                        <span className="w-15 shrink-0 text-right">{signed(part)}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ol>
                    <p className="flex h-10 items-center gap-2 border-t px-2 text-base font-semibold tabular-nums">
                        <span className="w-28 shrink-0">{playing ? "So far" : "Total"}</span>
                        <span aria-hidden="true" className="relative h-5 min-w-0 flex-1"><span className="absolute inset-y-0 left-1/2 w-px bg-wire" /><span className="absolute inset-y-0 -ml-[2px] w-1 rounded-full bg-ink transition-[left] duration-500 ease-out" style={{ left: `${x(playing ? rows[at].to : total)}%` }} /></span>
                        <span className="w-15 shrink-0 text-right">{signed(playing ? rows[at].to : total)}</span>
                    </p>
                </section>
            )}
        </>
    );
}
