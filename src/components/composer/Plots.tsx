import { useState } from "react";
import { Play } from "lucide-react";
import Ket from "../common/Ket";
import Menu from "../common/Menu";
import Slide from "../common/Slide";
import { axisMarks, degreesOf, hue } from "../../lib/phase";

type Amp = [number, number];
const percent = (p: number) => `${Math.round(p * 1000) / 10}%`;
const SHOTS = [1024, 4096, 10000];
const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;

function Choice<T extends string>({ name, options, value, onChange }: { name: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
    return (
        <Slide current={value} role="group" aria-label={name} pill={pill} className="flex rounded-lg bg-sunken p-0.5">
            {options.map(([id, label]) => (
                <button key={id} aria-pressed={value === id} onClick={() => onChange(id)} className={`h-9 px-3 text-base transition-colors ${value === id ? "font-medium text-ink" : "text-muted hover:text-ink"}`}>{label}</button>
            ))}
        </Slide>
    );
}

/** The colours of phase, as a wheel. `at` marks the phases in use */
export function PhaseKey({ className = "", at = [] }: { className?: string; at?: number[] }) {
    return (
        <svg viewBox="-46 -46 92 92" className={className} role="img" aria-label="Colour key: phase from 0 to 360 degrees">
            {Array.from({ length: 60 }, (_, k) => <path key={k} d="M23 -1.5A23 23 0 0 1 23 1.5" stroke={hue(k * 6)} strokeWidth="9" transform={`rotate(${-k * 6})`} />)}
            {[...new Set(at)].slice(0, 16).map((d) => <path key={d} d="M17 0H29" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${-d})`} />)}
            <text y="3.5" fontSize="9.5" fill="var(--muted)" textAnchor="middle">Phase</text>
            <g fontSize="11" fill="var(--muted)" textAnchor="middle"><text x="38" y="4">0</text><text y="-33">π/2</text><text x="-38" y="4">π</text><text y="42">3π/2</text></g>
        </svg>
    );
}

interface PlotProps {
    title: string;
    names: string[];
    marks: number[];
    format: (mark: number) => string;
    /** Lowest value shown; the axis starts at 0 unless values go below it */
    low?: number;
    hot: number | null;
    onHot: (i: number | null) => void;
    wide?: boolean;
    bar: (i: number) => React.ReactNode;
    say: (i: number) => string;
}

/** A bar plot with a labelled axis. Bars are placed by the caller, in percent of the plot's height. */
function Plot({ title, names, marks, format, low = 0, hot, onHot, wide = false, bar, say }: PlotProps) {
    const high = marks[marks.length - 1];
    const tall = names[0].length > 3;
    const foot = tall ? names[0].length * 9 + 12 : 28;
    return (
        <div className="flex min-h-52 flex-1 lg:min-h-36">
            <div aria-hidden="true" className="relative w-12 shrink-0 text-sm tabular-nums text-muted" style={{ marginTop: 22, marginBottom: foot }}>
                {marks.map((m) => <span key={m} className="absolute right-2 translate-y-1/2" style={{ bottom: `${((m - low) / (high - low)) * 100}%` }}>{format(m)}</span>)}
            </div>
            <div className="relative min-w-0 flex-1 overflow-x-auto">
                <div className="relative h-full min-w-full" style={{ width: "max-content" }}>
                    <div aria-hidden="true" className="absolute inset-x-0" style={{ top: 22, bottom: foot }}>
                        {marks.map((m) => <span key={m} className={`absolute inset-x-0 border-t ${m === 0 ? "border-wire" : "border-line"}`} style={{ bottom: `${((m - low) / (high - low)) * 100}%` }} />)}
                    </div>
                    <ul className="relative flex h-full" aria-label={title} onPointerLeave={() => onHot(null)}>
                        {names.map((name, i) => (
                            <li key={name} onPointerEnter={() => onHot(i)} onPointerDown={() => onHot(i)} className={`relative flex flex-1 flex-col rounded-sm transition-colors ${wide ? "min-w-9" : tall ? "min-w-6" : "min-w-8"} ${hot === i ? "bg-ink/6" : ""}`}>
                                <span aria-hidden="true" className="relative mx-auto w-3/5 max-w-12 flex-1" style={{ marginTop: 22 }}>{bar(i)}</span>
                                <span className={`flex items-center justify-center font-mono text-sm ${hot === i ? "font-semibold" : "text-muted"} ${tall ? "[writing-mode:vertical-rl]" : ""}`} style={{ height: foot }}>{name}</span>
                                <span className="sr-only">{say(i)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}

const Value = ({ at, children }: { at: number; children: string }) => (
    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap pb-0.5 text-xs font-medium tabular-nums transition-[bottom] duration-400 ease-out" style={{ bottom: `${at}%` }}>{children}</span>
);

/* ------------------------------------------------------------ Outcomes */
export type ChanceMode = "exact" | "counts";
interface ChancesProps {
    probs: number[];
    /** What the circuit would give with perfect gates and no noise, when that differs */
    ideal: number[] | null;
    names: string[];
    mode: ChanceMode;
    counts: number[];
    shots: number;
    values: boolean;
    source: string;
    /** Keeps the axis at 100%, so it doesn't jump about while the bars move */
    whole: boolean;
    hot: number | null;
    onMode: (m: ChanceMode) => void;
    onShots: (n: number) => void;
    onRun: () => void;
    onValues: (on: boolean) => void;
    onHot: (i: number | null) => void;
}

/** Exact odds, or the counts one set of shots gives with a line where theory puts them. */
export function Chances({ probs, ideal, names, mode, counts, shots, values, source, whole, hot, onMode, onShots, onRun, onValues, onHot }: ChancesProps) {
    const counting = mode === "counts";
    const scale = counting ? shots : 100;
    // How alike two sets of odds are: 1 when they agree, 0 when they never overlap
    const match = ideal && ideal.reduce((sum, p, i) => sum + Math.sqrt(p * probs[i]), 0) ** 2;
    const data = counting ? counts : probs.map((p) => p * 100);
    const marks = axisMarks(whole ? scale : Math.max(...data, ...(counting ? probs.map((p) => p * shots) : []), ...(ideal ?? []).map((p) => p * scale)));
    const top = marks[marks.length - 1];
    const shown = hot !== null && hot < probs.length ? hot : probs.indexOf(Math.max(...probs));
    return (
        <div className="flex h-full flex-col">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <Choice name="What the bars show" options={[["exact", "Probability"], ["counts", "Counts"]] as const} value={mode} onChange={onMode} />
                <label className="flex h-9 items-center gap-2 text-base">
                    <input type="checkbox" checked={values} onChange={(e) => onValues(e.target.checked)} className="size-4 accent-[var(--action)]" /> {counting ? "Show counts" : "Show values"}
                </label>
                <p className="text-base tabular-nums @max-2xl:order-last @max-2xl:basis-full">
                    <span className="font-mono">{names[shown]}</span> <b className="ml-1 font-semibold">{percent(probs[shown])}</b>
                    {counting && <span className="ml-3 text-muted">{counts[shown].toLocaleString("en")} counts, {Math.round(probs[shown] * shots).toLocaleString("en")} expected</span>}
                </p>
                <span className="ml-auto flex items-center">
                    <Menu align="end" name="Number of shots" label={<span className="tabular-nums">{shots.toLocaleString("en")} shots</span>} className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-base hover:bg-sunken" items={SHOTS.map((s) => ({ label: `${s.toLocaleString("en")} shots`, selected: s === shots, onSelect: () => onShots(s) }))} />
                    <button onClick={onRun} className="btn btn-primary !min-h-9 !gap-1.5 !px-4 text-base lg:hidden"><Play size={14} fill="currentColor" aria-hidden="true" /> Run</button>
                </span>
            </div>
            <Plot
                title={counting ? "Counts for each result" : "Probability of each result"} names={names} marks={marks} hot={hot} onHot={onHot} wide={values}
                format={(m) => (counting ? m.toLocaleString("en") : `${Number(m.toFixed(1))}%`)}
                say={(i) => (counting ? `${counts[i]} counts, ${percent(probs[i])} expected` : percent(probs[i])) + (ideal ? `, ideally ${percent(ideal[i])}` : "")}
                bar={(i) => (
                    <>
                        <span className="absolute inset-x-0 bottom-0 rounded-t-sm bg-action transition-[height] duration-400 ease-out" style={{ height: `${(data[i] / top) * 100}%` }} />
                        {ideal && ideal[i] > 0.0005 && <span className="absolute -inset-x-1 bottom-0 rounded-t-sm border-2 border-b-0 border-dashed border-ink/60" style={{ height: `${((ideal[i] * scale) / top) * 100}%` }} />}
                        {counting && probs[i] > 0 && <span className="absolute -inset-x-1 h-0.5 bg-excited" style={{ bottom: `calc(${((probs[i] * shots) / top) * 100}% - 1px)` }} />}
                        {values && data[i] > 0.05 && <Value at={(Math.max(data[i], counting ? probs[i] * shots : 0) / top) * 100}>{counting ? String(counts[i]) : percent(probs[i])}</Value>}
                    </>
                )}
            />
            <p className="mt-1 text-sm text-muted">{counting && <span className="mr-1.5 inline-block h-0.5 w-4 bg-excited align-middle" />}{counting ? `Gold marks what theory expects. ${source}` : source}{match !== null && <> <span className="ml-1 inline-block h-3 w-3.5 border-2 border-b-0 border-dashed border-ink/60 align-middle" /> Ideal circuit, <b className="font-semibold text-ink">{percent(match)} match</b>.</>}</p>
        </div>
    );
}

/* ---------------------------------------------------------- Amplitudes */
/** The statevector as bars: how large each amplitude is and its phase, or its real and imaginary parts. */
export function Amplitudes({ state, names, hot, onHot }: { state: Amp[]; names: string[]; hot: number | null; onHot: (i: number | null) => void }) {
    const [parts, setParts] = useState<"size" | "parts">("size");
    const size = state.map(([re, im]) => Math.hypot(re, im));
    const shown = hot ?? size.reduce((best, s, i) => (s > size[best] + 1e-9 ? i : best), 0);
    const [re, im] = state[shown];
    const polar = parts === "size";
    const bar = (v: number, side: string, color: string) => <span className={`absolute w-[44%] rounded-sm transition-all duration-400 ${side}`} style={{ background: color, height: `${Math.abs(v) * 50}%`, bottom: `${v < 0 ? 50 - Math.abs(v) * 50 : 50}%` }} />;
    return (
        <div className="flex h-full flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Choice name="Amplitude shown as" options={[["size", "Size and phase"], ["parts", "Real and imaginary"]] as const} value={parts} onChange={setParts} />
                {!polar && <p className="flex gap-4 text-base"><span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-action" /> Real</span><span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-phase" /> Imaginary</span></p>}
            </div>
            <p className="mt-2 text-base tabular-nums"><Ket>{names[shown]}</Ket> <b className="ml-1 font-semibold">{(Math.abs(re) < 5e-5 ? 0 : re).toFixed(3)} {im < -5e-5 ? "−" : "+"} {Math.abs(im).toFixed(3)}i</b><span className="ml-3 text-muted">size {size[shown].toFixed(3)}{size[shown] > 1e-4 ? `, phase ${degreesOf(state[shown])}°` : ""}</span></p>
            <div className="flex min-h-0 flex-1 items-stretch gap-2">
                <Plot
                    title="Amplitude of each state" names={names} hot={hot} onHot={onHot} low={polar ? 0 : -1}
                    marks={polar ? [0, 0.25, 0.5, 0.75, 1] : [-1, -0.5, 0, 0.5, 1]} format={(m) => String(m).replace("-", "−")}
                    say={(i) => `size ${size[i].toFixed(3)}${size[i] > 1e-4 ? `, phase ${degreesOf(state[i])} degrees` : ""}`}
                    bar={(i) => (polar
                        ? <span className="absolute inset-x-0 bottom-0 rounded-t-sm transition-[height] duration-400 ease-out" style={{ height: `${size[i] * 100}%`, background: hue(degreesOf(state[i])) }} />
                        : <>{bar(state[i][0], "left-0", "var(--action)")}{bar(state[i][1], "right-0", "var(--phase)")}</>)}
                />
                {polar && <PhaseKey className="w-20 shrink-0 self-center max-sm:w-14" />}
            </div>
        </div>
    );
}
