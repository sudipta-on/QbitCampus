import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import Ket from "../common/Ket";
import { PhaseKey } from "./Plots";
import { angleText, degreesOf as degrees, hue } from "../../lib/phase";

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

const R = 118;
type Spot = [x: number, y: number, z: number];
const turns = Array.from({ length: 73 }, (_, k) => (k * Math.PI) / 36);
/** What the points can be labelled with */
export interface Labels { names: boolean; phases: boolean }

/** Q-sphere: |00..0⟩ on top, |11..1⟩ at the bottom, each ring holding results with equally many 1s. */
export function QSphere({ labels, onLabels, ...props }: StateProps & { labels: Labels; onLabels: (l: Partial<Labels>) => void }) {
    const { n, state, hot, onHot } = props;
    const [view, setView] = useState({ az: 0.85, el: 0.32 });
    const from = useRef<{ x: number; y: number; az: number; el: number } | null>(null);
    const id = useId();

    const points = useMemo(() => {
        const rings = Array.from({ length: n + 1 }, (_, w) => state.map((_, i) => i).filter((i) => bits(i, n).split("1").length - 1 === w));
        return rings.flatMap((ring, w) => ring.map((i, k) => {
            const lat = (w / n) * Math.PI;
            const lon = (k / ring.length) * 2 * Math.PI;
            return { i, at: [Math.sin(lat) * Math.cos(lon), Math.sin(lat) * Math.sin(lon), Math.cos(lat)] as Spot };
        }));
    }, [n, state]);

    const project = ([px, py, pz]: Spot) => {
        const x = px * Math.cos(view.az) - py * Math.sin(view.az);
        const y = px * Math.sin(view.az) + py * Math.cos(view.az);
        return { sx: R * x, sy: -R * (pz * Math.cos(view.el) - y * Math.sin(view.el)), depth: y * Math.cos(view.el) + pz * Math.sin(view.el) };
    };
    const drawn = points.map((p) => ({ i: p.i, ...project(p.at), r: size(state[p.i]) })).sort((a, b) => a.depth - b.depth);
    /** A circle on the sphere, as the part facing us and the part behind */
    const circle = (at: (a: number) => Spot) => {
        const line = turns.map((a) => project(at(a)));
        const half = (front: boolean) => line.slice(1).map((b, k) => (line[k].depth + b.depth > 0 === front ? `M${line[k].sx.toFixed(1)} ${line[k].sy.toFixed(1)}L${b.sx.toFixed(1)} ${b.sy.toFixed(1)}` : "")).join("");
        return { near: half(true), far: half(false) };
    };
    const rings = Array.from({ length: Math.max(1, n - 1) }, (_, k) => { const lat = (n < 2 ? 0.5 : (k + 1) / n) * Math.PI; return circle((a) => [Math.sin(lat) * Math.cos(a), Math.sin(lat) * Math.sin(a), Math.cos(lat)]); });
    const meridians = [0, 1, 2, 3].map((k) => circle((a) => [Math.sin(a) * Math.cos((k * Math.PI) / 4), Math.sin(a) * Math.sin((k * Math.PI) / 4), Math.cos(a)]));
    const path = (from: { near: string; far: string }[], side: "near" | "far") => from.map((c) => c[side]).join("");

    return (
        <>
            <div className="flex flex-col items-center gap-4 @md:flex-row @md:justify-center @xl:gap-8">
                <svg
                    viewBox="-152 -152 304 304" className="w-full max-w-md min-w-0 shrink-0 @md:shrink cursor-grab touch-pan-y select-none active:cursor-grabbing lg:max-h-[max(10rem,calc(var(--results)-4.5rem-var(--note,0px)))]" role="img" aria-label="Q-sphere. Drag sideways to turn it."
                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { x: e.clientX, y: e.clientY, ...view }; }}
                    onPointerMove={(e) => { const f = from.current; if (f) setView({ az: f.az + (e.clientX - f.x) / 130, el: Math.max(-0.4, Math.min(1.2, f.el + (e.clientY - f.y) / 180)) }); }}
                    onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}
                >
                    <defs>
                        <radialGradient id={`${id}ball`} cx="0.36" cy="0.28" r="0.8"><stop stopColor="var(--ball-lit)" /><stop offset="0.65" stopColor="var(--ball)" /><stop offset="1" stopColor="var(--ball-edge)" /></radialGradient>
                    </defs>
                    <circle r={R} fill={`url(#${id}ball)`} />
                    <g fill="none" stroke="var(--wire)" strokeLinecap="round">
                        <path d={path(meridians, "far")} strokeWidth="0.8" strokeOpacity="0.16" />
                        <path d={path(meridians, "near")} strokeWidth="0.8" strokeOpacity="0.38" />
                        <path d={path(rings, "far")} strokeWidth="1" strokeOpacity="0.4" />
                        <path d={path(rings, "near")} strokeWidth="1.3" strokeOpacity="0.95" />
                        <circle r={R} strokeWidth="1.3" />
                    </g>
                    {drawn.map(({ i, sx, sy, depth, r }) => {
                        const there = r > 1e-4;
                        const color = there ? hue(degrees(state[i])) : "var(--surface)";
                        const own = hot === i;
                        const seen = there ? n < 5 || r > 0.3 || own : n < 4 || own;
                        const parts = [labels.names || own ? `|${bits(i, n)}⟩` : "", there && (labels.phases || own) ? angleText(degrees(state[i])) : ""].filter(Boolean);
                        // One line at the poles, where there is no room for two
                        const text = i === 0 || i === state.length - 1 ? [parts.join("  ")].filter(Boolean) : parts;
                        const dot = there ? 4 + 12 * r : 3;
                        // Outwards from the middle, so that a label stays off its own line
                        const down = sy > 24 ? 1 : -1;
                        return (
                            <g key={i} opacity={depth < -0.1 ? 0.6 : 1} onPointerEnter={() => onHot(i)} onPointerLeave={() => onHot(null)}>
                                {there && <line x2={sx} y2={sy} stroke={color} strokeWidth={own ? 3.6 : 2.6} strokeLinecap="round" />}
                                <circle cx={sx} cy={sy} r={dot + 6} fill="transparent" />
                                <circle cx={sx} cy={sy} r={dot} fill={color} stroke={own ? "var(--ink)" : there ? "var(--surface)" : "var(--wire)"} strokeWidth={own ? 2.5 : 1.6} />
                                {seen && text.length > 0 && (
                                    <text textAnchor="middle" fontSize="13.5" className="ket" fill={there ? "var(--ink)" : "var(--muted)"} stroke="var(--ball)" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">
                                        {text.map((t, k) => <tspan key={k} x={sx} y={sy + (down > 0 ? dot + 14 + k * 15 : -dot - 6 - (text.length - 1 - k) * 15)}>{t}</tspan>)}
                                    </text>
                                )}
                            </g>
                        );
                    })}
                    <circle r="3" fill="var(--ink)" />
                </svg>
                <div className="@md:w-40 @md:shrink-0 @xl:w-56">
                    <Line {...props} />
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 @md:flex-col @md:items-start">
                        <PhaseKey className="w-24 shrink-0 max-sm:w-20" at={state.flatMap((a, i) => (size(a) > 1e-4 && (hot === null || hot === i) ? [degrees(a)] : []))} />
                        <p className="min-w-0 flex-1 text-base text-muted @md:order-3 @md:mt-2 lg:text-sm">Bigger points are likelier. Each ring down has one more 1.</p>
                        <div role="group" aria-label="Labels on the sphere" className="flex flex-wrap gap-x-5 max-lg:w-full @md:order-2 @md:mt-1.5">
                            {([["names", "State"], ["phases", "Phase angle"]] as const).map(([key, name]) => (
                                <label key={key} className="inline-flex min-h-7 cursor-pointer items-center gap-2 text-base max-lg:min-h-11"><input type="checkbox" checked={labels[key]} onChange={(e) => onLabels({ [key]: e.target.checked })} className="size-4.5 accent-[var(--action)]" /> {name}</label>
                            ))}
                        </div>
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
