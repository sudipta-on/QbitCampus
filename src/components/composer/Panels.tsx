import { useMemo, useRef, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import Ket from "../common/Ket";
import { PhaseKey } from "./Plots";
import { degreesOf as degrees, hue } from "../../lib/phase";

type Amp = [number, number];
const bits = (i: number, n: number) => i.toString(2).padStart(n, "0");
const percent = (p: number) => `${Math.round(p * 1000) / 10}%`;

/* --------------------------------------------------------------- State */
interface StateProps { n: number; state: Amp[]; hot: number | null; onHot: (i: number | null) => void }
const size = (a: Amp) => Math.hypot(a[0], a[1]);

function Line({ n, state, hot }: StateProps) {
    const shown = hot ?? state.reduce((best, a, i) => (size(a) > size(state[best]) + 1e-9 ? i : best), 0);
    const amp = state[shown];
    return (
        <p className="min-h-7 text-base tabular-nums">
            <Ket>{bits(shown, n)}</Ket> <b className="ml-1 font-semibold">{size(amp).toFixed(3)}</b>
            <span className="ml-3 text-muted">{size(amp) > 1e-6 ? `at ${degrees(amp)}°` : "not present"}</span>
        </p>
    );
}

/** One dial per result: the disc's radius is the amplitude, the hand is its phase. */
export function Dials(props: StateProps) {
    const { n, state, hot, onHot } = props;
    const columns = n > 4 ? "grid-cols-8" : n > 2 ? "grid-cols-4 sm:grid-cols-8" : "grid-cols-4";
    return (
        <>
            <Line {...props} />
            <ul className={`mx-auto mt-3 grid max-w-2xl gap-2 ${columns}`} onPointerLeave={() => onHot(null)}>
                {state.map((amp, i) => {
                    const r = size(amp);
                    return (
                        <li key={i} onPointerEnter={() => onHot(i)} onPointerDown={() => onHot(i)} className={`relative rounded-lg p-1 text-center transition-colors ${hot === i ? "bg-sunken" : ""}`}>
                            <svg viewBox="-22 -22 44 44" className="mx-auto w-full max-w-16" aria-hidden="true">
                                <circle r="20" fill="none" stroke="var(--wire)" strokeWidth="1.2" />
                                <circle r="20" fill="var(--action)" fillOpacity="0.28" className="transition-transform duration-400 ease-out" style={{ transform: `scale(${r})` }} />
                                {r > 1e-4 && <path d="M0 0H20" stroke="var(--phase)" strokeWidth="3" strokeLinecap="round" transform={`rotate(${-degrees(amp)})`} />}
                            </svg>
                            {n < 5 && <span className="text-sm tabular-nums text-muted">{bits(i, n)}</span>}
                            <span className="sr-only">size {r.toFixed(3)}{r > 1e-4 ? `, phase ${degrees(amp)} degrees` : ""}</span>
                        </li>
                    );
                })}
            </ul>
            <p className="mt-4 text-base text-muted">A fuller disc means better odds. The hand shows the phase, which decides what adds up or cancels next.</p>
        </>
    );
}

/** Q-sphere: |00..0⟩ on top, |11..1⟩ at the bottom, each ring holding results with equally many 1s. */
export function QSphere(props: StateProps) {
    const { n, state, hot, onHot } = props;
    const [view, setView] = useState({ az: 0.85, el: 0.32 });
    const from = useRef<{ x: number; y: number; az: number; el: number } | null>(null);
    const R = 118;

    const points = useMemo(() => {
        const rings = Array.from({ length: n + 1 }, (_, w) => state.map((_, i) => i).filter((i) => bits(i, n).split("1").length - 1 === w));
        return rings.flatMap((ring, w) => ring.map((i, k) => {
            const lat = (w / n) * Math.PI;
            const lon = (k / ring.length) * 2 * Math.PI;
            return { i, x: Math.sin(lat) * Math.cos(lon), y: Math.sin(lat) * Math.sin(lon), z: Math.cos(lat) };
        }));
    }, [n, state]);

    const project = (p: { x: number; y: number; z: number }) => {
        const x = p.x * Math.cos(view.az) - p.y * Math.sin(view.az);
        const y = p.x * Math.sin(view.az) + p.y * Math.cos(view.az);
        return { sx: R * x, sy: -R * (p.z * Math.cos(view.el) - y * Math.sin(view.el)), depth: y * Math.cos(view.el) + p.z * Math.sin(view.el) };
    };
    const drawn = points.map((p) => ({ ...p, ...project(p), r: size(state[p.i]) })).sort((a, b) => a.depth - b.depth);

    return (
        <>
            <div className="flex flex-col items-center gap-4 @md:flex-row @md:justify-center @xl:gap-8 @md:min-h-full">
                <svg
                    viewBox="-160 -150 320 300" className="w-full max-w-sm min-w-0 shrink-0 @md:shrink cursor-grab touch-pan-y select-none active:cursor-grabbing lg:max-h-[max(10rem,calc(var(--results)-5rem-var(--note,0px)))]" role="img" aria-label="Q-sphere. Drag sideways to turn it."
                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, ...view }; }}
                    onPointerMove={(e) => { const f = from.current; if (f) setView({ az: f.az + (e.clientX - f.x) / 130, el: Math.max(-0.4, Math.min(1.2, f.el + (e.clientY - f.y) / 180)) }); }}
                    onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
                >
                    <circle r={R} fill="var(--sunken)" stroke="var(--line)" strokeWidth="1.5" />
                    {Array.from({ length: n - 1 }, (_, k) => {
                        const lat = ((k + 1) / n) * Math.PI;
                        return <ellipse key={k} cy={-R * Math.cos(lat) * Math.cos(view.el)} rx={R * Math.sin(lat)} ry={R * Math.sin(lat) * Math.abs(Math.sin(view.el))} fill="none" stroke="var(--wire)" strokeWidth="1" strokeOpacity="0.7" />;
                    })}
                    {drawn.map(({ i, sx, sy, depth, r }) => {
                        const there = r > 1e-4;
                        const color = there ? hue(degrees(state[i])) : "var(--wire)";
                        const named = there ? n < 5 || r > 0.3 || hot === i : n < 4 || hot === i;
                        return (
                            <g key={i} opacity={depth < -0.1 ? 0.55 : 1} onPointerEnter={() => onHot(i)} onPointerLeave={() => onHot(null)}>
                                {there && <line x2={sx} y2={sy} stroke={color} strokeWidth="2.4" />}
                                <circle cx={sx} cy={sy} r={there ? 4 + 13 * r : 2.6} fill={color} stroke={hot === i ? "var(--ink)" : "none"} strokeWidth="2.5" />
                                {named && <text x={sx} y={sy - (there ? 9 + 13 * r : 8)} textAnchor="middle" fontSize="13" className="ket" fill={there ? "var(--ink)" : "var(--muted)"}>|{bits(i, n)}⟩</text>}
                            </g>
                        );
                    })}
                    <circle r="3" fill="var(--ink)" />
                </svg>
                <div className="@md:w-40 @md:shrink-0 @xl:w-56">
                    <Line {...props} />
                    <div className="mt-2 flex items-center gap-4 @md:block">
                        <PhaseKey className="w-24 shrink-0 max-sm:w-20" />
                        <p className="text-base text-muted @md:mt-3 lg:text-sm">Bigger points are likelier and colour shows the phase. Each ring down has one more 1. Drag to turn it.</p>
                    </div>
                </div>
            </div>
        </>
    );
}

export function StateTable(props: StateProps) {
    const { n, state, hot, onHot } = props;
    const [every, setEvery] = useState(false);
    const rows = state.map((amp, i) => ({ amp, i, r: size(amp) })).filter((x) => every || x.r > 1e-6);
    const num = (x: number) => (Math.abs(x) < 5e-5 ? 0 : x).toFixed(4);
    return (
        <>
            <div className="max-h-80 overflow-auto" onPointerLeave={() => onHot(null)}>
                <table className="w-full min-w-96 text-left text-base tabular-nums">
                    <thead className="sticky top-0 bg-surface text-sm text-muted"><tr>{["State", "Amplitude", "Chance", "Phase"].map((h) => <th key={h} scope="col" className="border-b py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
                    <tbody>
                        {rows.map(({ amp, i, r }) => (
                            <tr key={i} onPointerEnter={() => onHot(i)} className={`border-b transition-colors ${hot === i ? "bg-sunken" : ""}`}>
                                <td className="py-2 pr-4"><Ket>{bits(i, n)}</Ket></td>
                                <td className="py-2 pr-4 font-mono text-sm">{num(amp[0])} {amp[1] < -5e-5 ? "−" : "+"} {num(Math.abs(amp[1]))}i</td>
                                <td className="py-2 pr-4">{percent(r * r)}</td>
                                <td className="py-2">{r > 1e-6 ? `${degrees(amp)}°` : ""}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <label className="mt-3 inline-flex min-h-11 items-center gap-2.5 text-base text-muted">
                <input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} className="size-4.5 accent-[var(--action)]" /> Include states with no amplitude
            </label>
        </>
    );
}

/** Says which state the state views are showing whenever that needs saying. */
export function StateNote({ random, noisy, onRerun }: { random: boolean; noisy: boolean; onRerun: () => void }): ReactNode {
    if (!random && !noisy) return null;
    return (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sunken py-1.5 pl-4 pr-2 text-base text-muted">
            <p className="max-w-md py-1.5">{random ? "Measuring gives a random result, so this is one possible run." : ""}{random && noisy ? " " : ""}{noisy ? "Shown without noise, which leaves no single state vector." : ""}</p>
            {random && <button onClick={onRerun} className="flex h-10 items-center gap-2 rounded-full px-3 font-medium text-action hover:bg-surface"><RefreshCw size={16} aria-hidden="true" /> Run again</button>}
        </div>
    );
}
