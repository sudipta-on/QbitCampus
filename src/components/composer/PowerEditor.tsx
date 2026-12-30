import { useId, useMemo, useState } from "react";
import { PlayClock } from "./ClockBar";
import type { Clock } from "./useClock";
import { GATES, wholeTurn, type Op } from "../../lib/composer";
import type { Readout } from "../../lib/engine";
import { CYCLE, formulaOf, LONGEST, moves, powerAt, PRESETS, pretty, TIMES } from "../../lib/power";

const [W, H] = [256, 64];
export interface Study { name: string; course: { before: Readout; after: Readout }[] }

const line = (values: number[], y: (v: number) => number, w = W) => values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * w).toFixed(1)} ${y(v).toFixed(1)}`).join("");
const percent = (x: number) => `${Math.round(x * 100)}%`;
const short = (x: number) => String(Number(x.toFixed(2))).replace("-", "−");

/** How far a gate has turned right now, as a hand on a tiny clock face */
export function TurnDial({ turn, className }: { turn: number; className?: string }) {
    return (
        <svg viewBox="-10 -10 20 20" className={className} aria-hidden="true">
            <circle r="8.5" fill="var(--surface)" stroke="var(--excited)" strokeWidth="2.2" />
            <path d="M0 0H6.2" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" transform={`rotate(${(-180 * turn).toFixed(1)})`} />
        </svg>
    );
}

/* The Bloch ball, seen from a little above */
const [AZ, EL] = [0.55, 0.3];
const flat = (x: number, y: number, z: number): [number, number, number] => {
    const [a, b] = [y * Math.cos(AZ) - x * Math.sin(AZ), x * Math.cos(AZ) + y * Math.sin(AZ)];
    return [50 * a, -50 * (z * Math.cos(EL) - b * Math.sin(EL)), b * Math.cos(EL) + z * Math.sin(EL)];
};
const spot = (r: Readout) => flat(r.coherence * Math.cos(r.phase), r.coherence * Math.sin(r.phase), 1 - 2 * r.one);

function Ball({ course, now, before }: { course: Readout[]; now: Readout; before: Readout }) {
    const path = useMemo(() => {
        const points = course.map(spot);
        // The far side of the ball is drawn fainter
        const part = (front: boolean) => points.slice(1).map((p, i) => ((p[2] + points[i][2] >= 0) === front ? `M${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}` : "")).join("");
        return [part(false), part(true)];
    }, [course]);
    const [x, y] = spot(now);
    const [bx, by] = spot(before);
    const axis = (px: number, py: number, pz: number, name: string) => {
        const [ax, ay] = flat(px, py, pz);
        return <g key={name}><path d={`M0 0L${ax.toFixed(1)} ${ay.toFixed(1)}`} stroke="var(--wire)" strokeWidth="1" /><text x={ax * 1.2} y={ay * 1.2 + 3.5} textAnchor="middle" fontSize="10" fill="var(--muted)">{name}</text></g>;
    };
    return (
        <svg viewBox="-68 -68 136 136" className="size-36 shrink-0" fill="none" role="img" aria-label={`Bloch ball: ${percent(now.one)} chance of 1`}>
            <circle r="50" fill="var(--sunken)" stroke="var(--wire)" strokeWidth="1.2" />
            <ellipse rx="50" ry={50 * Math.sin(EL)} stroke="var(--wire)" strokeWidth="1" />
            {axis(1, 0, 0, "x")}{axis(0, 1, 0, "y")}{axis(0, 0, 1, "0")}{axis(0, 0, -1, "1")}
            <path d={path[0]} stroke="var(--action)" strokeWidth="2" strokeOpacity="0.35" strokeLinecap="round" />
            <path d={path[1]} stroke="var(--action)" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx={bx} cy={by} r="4.5" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" />
            <path d={`M0 0L${x.toFixed(2)} ${y.toFixed(2)}`} stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx={x} cy={y} r="5.5" fill="var(--excited)" stroke="var(--ink)" strokeWidth="1.5" />
        </svg>
    );
}

interface PlotProps { title: string; value: string; values: number[]; low: number; high: number; marks: [number, string][]; color: string; t: number; now: number; onSeek: (t: number) => void }
/** One value over a cycle, with the present moment on it. Drag along it to move through time */
function Plot({ title, value, values, low, high, marks, color, t, now, onSeek }: PlotProps) {
    const y = (v: number) => H - 4 - ((v - low) / (high - low)) * (H - 8);
    const seek = (e: React.PointerEvent<HTMLElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        onSeek(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)) * CYCLE);
    };
    return (
        <div className="mt-2">
            <p className="flex justify-between text-sm"><span className="text-muted">{title}</span><b className="font-semibold tabular-nums">{value}</b></p>
            <div className="flex">
                <div aria-hidden="true" className="relative w-11 shrink-0 text-sm tabular-nums text-muted" style={{ height: H }}>
                    {marks.map(([v, name]) => <span key={name} className="absolute right-1.5 -translate-y-1/2" style={{ top: y(v) }}>{name}</span>)}
                </div>
                <div className="relative min-w-0 flex-1 cursor-ew-resize touch-pan-y" style={{ height: H }} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); seek(e); }} onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e); }}>
                    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" role="img" aria-label={`${title} over one cycle, from ${short(Math.min(...values))} to ${short(Math.max(...values))}`}>
                        {marks.map(([v, name]) => <path key={name} d={`M0 ${y(v)}H${W}`} stroke="var(--line)" vectorEffect="non-scaling-stroke" />)}
                        <path d={line(values, y)} stroke={color} strokeWidth="2.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                        <path d={`M${(t / CYCLE) * W} 0V${H}`} stroke="var(--ink)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
                    </svg>
                    <span aria-hidden="true" className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface" style={{ left: `${(t / CYCLE) * 100}%`, top: y(now), background: color, boxSizing: "content-box" }} />
                </div>
            </div>
        </div>
    );
}

interface Props {
    op: Op;
    /** Its qubit over a whole cycle, and as it is now */
    study: Study | null;
    now: { before: Readout; after: Readout } | null;
    clock: Clock;
    onChange: (power: string | undefined) => void;
}

/** Raises a gate to a power that changes with time, and shows what that does to its qubit. */
export default function PowerEditor({ op, study, now, clock, onChange }: Props) {
    const [draft, setDraft] = useState<string | null>(null); // a formula being typed that doesn't work yet
    const id = useId();
    const { power } = op;
    const { label } = GATES[op.gate];
    const type = (text: string) => { if (formulaOf(text)) { setDraft(null); onChange(text); } else setDraft(text); };
    const preset = PRESETS.find((p) => p.formula === power);
    const powers = useMemo(() => (power ? TIMES.map((t) => powerAt(power, t)) : []), [power]);
    const after = useMemo(() => study?.course.map((c) => c.after) ?? [], [study]);
    const [low, high] = [Math.min(0, ...powers), Math.max(0, ...powers)];
    const edge = Math.max(high - low, 1e-6);
    const [bottom, top] = high - low < 1e-6 ? [-1, 1] : [low - edge * 0.04, high + edge * 0.04];
    const live = power ? powerAt(power, clock.t) : 1;
    // Compared as points on the ball, so a phase that means nothing isn't taken for a change
    const still = after.length > 0 && after.every((r) => { const [p, q] = [spot(r), spot(after[0])]; return Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.1; });

    return (
        <section aria-label="Over time" className={power ? "mt-1" : "mt-3 border-t pt-2"}>
            <button role="switch" aria-checked={!!power} onClick={() => { setDraft(null); onChange(power ? undefined : "t"); }} className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-base font-medium">
                Changes over time
                <span aria-hidden="true" className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${power ? "bg-action" : "bg-wire"}`}><span className={`size-5 rounded-full bg-surface transition-transform ${power ? "translate-x-4" : ""}`} /></span>
            </button>
            {!power && <p className="text-sm text-muted">Make this {label}<sup className="font-serif text-[0.75em] italic">f(t)</sup>, a gate that keeps turning, and watch what it does.</p>}
            {power && (
                <>
                    <label className="mt-1 flex h-11 items-center gap-1.5 rounded-md border bg-surface px-3 focus-within:border-action">
                        <span className="shrink-0 text-base font-semibold">{label}</span><span aria-hidden="true" className="shrink-0 font-mono text-muted">^</span>
                        <input
                            value={draft ?? power} onChange={(e) => type(e.target.value)} onBlur={() => setDraft(null)} maxLength={LONGEST} spellCheck={false} autoComplete="off" autoCapitalize="off"
                            aria-label="Power, as a formula in t" aria-invalid={draft !== null} aria-describedby={`${id}-help`} className="h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none"
                        />
                    </label>
                    <p id={`${id}-help`} aria-live="polite" className={`mt-1 text-sm ${draft !== null ? "text-danger" : "text-muted"}`}>
                        {draft !== null ? "Not a formula with a value all the way from t = 0 to 2 yet. The last one keeps running." : preset?.does ?? "t runs from 0 to 2, then starts again. You can use sin, cos, exp, sqrt, abs and pi."}
                    </p>
                    <div role="group" aria-label="Ready-made formulas" className="mt-2 grid grid-cols-3 gap-1.5">
                        {PRESETS.map((p) => (
                            <button key={p.name} aria-pressed={p === preset} title={pretty(p.formula)} onClick={() => { setDraft(null); onChange(p.formula); }} className={`h-9 rounded-md text-sm max-lg:h-11 transition-colors ${p === preset ? "bg-tint font-medium text-action" : "bg-sunken hover:bg-line"}`}>
                                {p.name}
                            </button>
                        ))}
                    </div>

                    {study && now && (
                        <div className="mt-3 rounded-md border px-3 pb-3">
                            <div className="flex flex-wrap items-center justify-center gap-x-3">
                                <Ball course={after} now={now.after} before={now.before} />
                                <dl className="min-w-24 flex-1 text-sm tabular-nums">
                                    {([["Power", short(live)], ["Turned", `${Math.round(live * wholeTurn(op) * 180)}°`.replace("-", "−")], ["Chance of 1", percent(now.after.one)]] as const).map(([k, v]) => <div key={k} className="py-0.5"><dt className="text-muted">{k}</dt><dd className="text-base font-semibold">{v}</dd></div>)}
                                </dl>
                            </div>
                            <p className="text-sm text-muted">{study.name} just after this gate. The ring marks it just before.</p>
                            {still && moves(power) && <p className="mt-2 rounded-md bg-sunken px-3 py-2 text-sm">This turn doesn’t move {study.name} from where it is. Put another gate before it, such as H or RY, to see it work.</p>}
                            <Plot title="Power f(t)" value={short(live)} values={powers} low={bottom} high={top} marks={[...new Set([low, high])].map((v) => [v, short(v)])} color="var(--excited)" t={clock.t} now={live} onSeek={clock.seek} />
                            <Plot title="Chance of 1" value={percent(now.after.one)} values={after.map((r) => r.one)} low={0} high={1} marks={[[0, "0%"], [1, "100%"]]} color="var(--action)" t={clock.t} now={now.after.one} onSeek={clock.seek} />
                            <div className="flex items-center gap-2">
                                {moves(power) && <PlayClock clock={clock} className="-ml-1 !size-9" />}
                                <input type="range" className="range min-w-0 flex-1" min={0} max={CYCLE} step={0.01} value={clock.t} aria-label="Moment in the cycle" aria-valuetext={`t is ${clock.t.toFixed(2)}`} onChange={(e) => clock.seek(Number(e.target.value))} />
                                <span className="w-15 shrink-0 text-right text-sm tabular-nums"><i className="font-serif">t</i> = {clock.t.toFixed(2)}</span>
                            </div>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
