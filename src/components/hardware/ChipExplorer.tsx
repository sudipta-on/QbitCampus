import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { Activity, Info, Layers2, Pause, Play, Route as RouteIcon, Ruler, Waypoints } from "lucide-react";
import Slide from "../common/Slide";
import { Skeleton } from "../common/Skeleton";
import { useTheme } from "../common/ThemeProvider";
import { hasWebGL } from "../../lib/webgl";
import type { Look } from "./ChipScene";
import { calibration, isTime, METRICS, show, type Metric } from "../../content/calibration";
import { chips, type Chip } from "../../content/chips";
import { neighboursOf, reach, type Lattice } from "../../lib/lattice";

const ChipScene = import.meta.env.SSR ? () => null : lazy(() => import("./ChipScene"));

/** Shows the flat map when the 3D one can't be drawn */
class Flat extends Component<{ flat: ReactNode; children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() { return this.state.failed ? this.props.flat : this.props.children; }
}

const VIEWS = [["quality", "Quality", Activity], ["links", "Links", Waypoints], ["layers", "Layers", Layers2], ["steps", "Distance", Ruler], ["route", "Route", RouteIcon]] as const;
type View = (typeof VIEWS)[number][0];
const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;

const facts = new Map<string, { near: number[][]; degrees: number[]; farthest: number; average: number }>();
/** Worked out once per chip from its map */
function measure({ id, lattice }: Chip) {
    const known = facts.get(id);
    if (known) return known;
    const near = neighboursOf(lattice);
    const degrees = near.map((n) => n.length);
    // Heading for the farthest qubit from the farthest qubit finds the full width of maps like these
    const far = (from: number) => { const { steps } = reach(near, from); const most = Math.max(...steps); return [steps.indexOf(most), most]; };
    const farthest = Math.max(...[0, lattice.qubits.length - 1, Math.floor(lattice.qubits.length / 2)].map((q) => far(far(q)[0])[1]));
    const found = { near, degrees, farthest, average: (2 * lattice.links.length) / lattice.qubits.length };
    facts.set(id, found);
    return found;
}
const span = ({ qubits }: Lattice) => [Math.max(...qubits.map((q) => q.col)) + 1, Math.max(...qubits.map((q) => q.row)) + 1];
const linkPath = ({ qubits, links }: Lattice, x: number, y: number) => links.map(([a, b]) => `M${qubits[a].col * x} ${qubits[a].row * y}L${qubits[b].col * x} ${qubits[b].row * y}`).join("");
/** Heavy-hex rows sit closer together than the columns look; square grids are even */
const pitch = (c: Chip) => (c.pattern === "square" ? 1 : c.id === "falcon" ? 1 : 0.86);

/** All at the same scale, so the growth from chip to chip is real */
function Thumb({ chip }: { chip: Chip }) {
    const [cols, rows] = span(chip.lattice);
    const [x, y] = [3.4, 3.4 * pitch(chip)];
    return (
        <svg viewBox={`-2 -2 ${cols * x + 1} ${rows * y + 1}`} style={{ width: cols * x + 1, height: rows * y + 1 }} aria-hidden="true">
            <path d={linkPath(chip.lattice, x, y)} stroke="currentColor" strokeOpacity="0.45" strokeWidth="0.7" fill="none" />
            <path d={chip.lattice.qubits.map((q) => `M${q.col * x} ${q.row * y}h.01`).join("")} stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
    );
}

/** Everything measured on one qubit, in a sentence */
function readings({ id, lattice }: Chip, q: number) {
    const each = calibration[id]?.each;
    if (!each) return "";
    const say = (m: Metric, v: number | null) => (v === null ? "off that day" : show(m, v));
    const links = lattice.links.flatMap(([a, b], i) => (a === q || b === q ? [`${say("gate2", each.gate2[i])} to ${a === q ? b : a}`] : []));
    return `Qubit ${q}: T1 ${say("t1", each.t1[q])}, T2 ${say("t2", each.t2[q])}, gate error ${say("gate1", each.gate1[q])}, readout error ${say("readout", each.readout[q])}. Two-qubit gate error: ${links.join(", ")}.`;
}

/** The error of a gate between two neighbours */
function readLink({ id, lattice }: Chip, a: number, b: number) {
    const v = calibration[id]?.each?.gate2[lattice.links.findIndex((l) => l.includes(a) && l.includes(b))];
    return v == null ? "Off that day" : `${show("gate2", v)} gate error`;
}

function ChipMap({ chip, view, metric, from, to, onPick }: { chip: Chip; view: View; metric: Metric; from: number; to: number; onPick: (q: number) => void }) {
    const { lattice } = chip;
    const { near } = measure(chip);
    const [cols, rows] = span(lattice);
    const [X, Y] = [20, 20 * pitch(chip)];
    const [w, h] = [cols * X, rows * Y];
    const { steps, via } = useMemo(() => reach(near, from), [near, from]);
    const most = Math.max(...steps);
    const route = useMemo(() => { const path = [to]; while (via[path[path.length - 1]] >= 0) path.push(via[path[path.length - 1]]); return path; }, [via, to]);
    const wires = useMemo(() => linkPath(lattice, X, Y), [lattice, X, Y]);
    const dot = chip.lattice.qubits.length > 300 ? 6.2 : 6.6;

    const pick = (e: React.PointerEvent<SVGSVGElement>) => {
        const at = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse());
        let [best, gap] = [0, Infinity];
        lattice.qubits.forEach((q, i) => { const d = Math.hypot(q.col * X - at.x, q.row * Y - at.y); if (d < gap) [best, gap] = [i, d]; });
        onPick(best);
    };
    const each = view === "quality" ? calibration[chip.id]?.each?.[metric] : undefined;
    const shade = useMemo(() => each && shades(each, isTime(metric) ? "high" : "low"), [each, metric]);
    const byLink = metric === "gate2";
    const fill = (i: number) => {
        if (each) return byLink ? "var(--wire)" : each[i] === null ? "var(--sunken)" : shade!.colour(each[i]);
        if (view === "quality") return calibration[chip.id] && !byLink ? "color-mix(in oklab, var(--action) 55%, var(--sunken))" : "var(--wire)";
        if (view === "steps") return `color-mix(in oklab, var(--action) ${Math.round(100 - (steps[i] / most) * 88)}%, var(--sunken))`;
        if (view === "route") return route.includes(i) ? "var(--excited)" : "var(--wire)";
        return i !== from && near[from].includes(i) ? "var(--excited)" : near[i].length >= 4 ? "var(--action)" : near[i].length === 3 ? "color-mix(in oklab, var(--action) 72%, var(--sunken))" : "color-mix(in oklab, var(--action) 38%, var(--sunken))";
    };
    const last = view === "route" ? to : from;
    return (
        <svg
            viewBox={`${-X * 0.8} ${-Y * 0.9} ${w + X * 0.6} ${h + Y * 0.8}`} className="h-full w-full cursor-pointer touch-pan-y" fill="none" role="slider" tabIndex={0}
            aria-label={`Qubit on ${chip.name}`} aria-valuemin={0} aria-valuemax={lattice.qubits.length - 1} aria-valuenow={last} aria-valuetext={each ? readings(chip, last) : `Qubit ${last}, ${near[last].length} neighbours`}
            onPointerDown={pick}
            onKeyDown={(e) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (by) { e.preventDefault(); onPick((last + by + lattice.qubits.length) % lattice.qubits.length); } }}
        >
            <path d={wires} {...(view === "quality" && byLink && !each && calibration[chip.id] ? { stroke: "color-mix(in oklab, var(--action) 55%, var(--sunken))", strokeWidth: 8 } : { stroke: "var(--wire)", strokeOpacity: 0.7, strokeWidth: 1.8 })} />
            {each && byLink && lattice.links.map(([a, b], i) => {
                const [p, q] = [lattice.qubits[a], lattice.qubits[b]];
                const v = each[i];
                return <path key={i} d={`M${p.col * X} ${p.row * Y}L${q.col * X} ${q.row * Y}`} stroke={v === null ? "var(--sunken)" : shade!.colour(v)} strokeWidth="8" />;
            })}
            {view === "links" && <path d={near[from].map((b) => `M${lattice.qubits[from].col * X} ${lattice.qubits[from].row * Y}L${lattice.qubits[b].col * X} ${lattice.qubits[b].row * Y}`).join("")} stroke="var(--excited)" strokeWidth="5" />}
            {view === "route" && <path d={route.map((q, i) => `${i ? "L" : "M"}${lattice.qubits[q].col * X} ${lattice.qubits[q].row * Y}`).join("")} stroke="var(--excited)" strokeWidth="5" strokeLinejoin="round" />}
            {lattice.qubits.map((q, i) => <circle key={i} cx={q.col * X} cy={q.row * Y} r={each && byLink ? 3.4 : each ? 8 : dot} fill={fill(i)} stroke={each && !byLink ? "var(--wire)" : undefined} strokeWidth="0.8" strokeDasharray={each?.[i] === null && !byLink ? "2 2" : undefined} />)}
            {(view === "route" ? [from, to] : [from]).map((q, k) => <circle key={k} cx={lattice.qubits[q].col * X} cy={lattice.qubits[q].row * Y} r={each ? 11 : 9.5} fill={each ? "none" : "var(--ink)"} stroke={each ? "var(--excited)" : "var(--surface)"} strokeWidth={each ? 3.5 : 2.5} />)}
        </svg>
    );
}

const ABOUT: Record<string, string> = {
    Qubits: "Alone on a clean surface, so little disturbs them", Readout: "Folded wires that ring to tell 0 from 1", Wiring: "Control lines, crossing without touching", Interposer: "The base, with metal-lined holes through it",
    "Readout and wiring": "Everything else on a second chip, joined by tiny metal bumps",
};
function Layers({ chip }: { chip: Chip }) {
    const [on, setOn] = useState(0);
    const layers = chip.layers;
    const chosen = Math.min(on, layers.length - 1);
    const gap = layers.length > 2 ? 66 : 120;
    const [cols, rows] = span(chip.lattice);
    const [sx, sy] = [210 / cols, 170 / rows];
    return (
        <svg viewBox={`0 0 560 ${150 + gap * (layers.length - 1) + 30}`} className="h-full w-full" fill="none" role="group" aria-label={`Layers of ${chip.name}`}>
            {[...layers].reverse().map((name) => {
                const i = layers.indexOf(name);
                const y = 82 + i * gap - (i < chosen ? 10 : 0);
                const active = i === chosen;
                return (
                    <g key={name} role="button" tabIndex={0} aria-pressed={active} aria-label={name} onClick={() => setOn(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOn(i); } }} className="cursor-pointer outline-offset-4">
                        <g style={{ transform: `translate(180px, ${y}px)` }} className="transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]">
                            <path d="M0 -70L170 0L0 70L-170 0Z" transform="translate(0 7)" fill="var(--ink)" fillOpacity="0.16" />
                            <path d="M0 -70L170 0L0 70L-170 0Z" fill={active ? "var(--tint)" : "var(--surface)"} fillOpacity={active ? 1 : 0.9} stroke={active ? "var(--action)" : "var(--wire)"} strokeWidth={active ? 2.5 : 1.5} />
                            {/* The drawing on each sheet, laid flat */}
                            <g transform="matrix(0.72 0.296 -0.72 0.296 0 0) translate(-105 -85)" opacity={active ? 1 : 0.55}>
                                {name === "Qubits" && <><path d={linkPath(chip.lattice, sx, sy)} stroke="var(--action)" strokeOpacity="0.5" strokeWidth="1.2" /><path d={chip.lattice.qubits.map((q) => `M${q.col * sx} ${q.row * sy}h.01`).join("")} stroke="var(--action)" strokeWidth={Math.min(9, sx * 0.62)} strokeLinecap="round" /></>}
                                {name.startsWith("Readout") && Array.from({ length: 30 }, (_, k) => <path key={k} d={`M${8 + (k % 6) * 35} ${8 + Math.floor(k / 6) * 34}h16v6h-16v6h16v6h-16`} stroke="var(--phase)" strokeWidth="2.4" />)}
                                {name === "Wiring" && Array.from({ length: 14 }, (_, k) => <path key={k} d={k % 2 ? `M0 ${k * 12}H${50 + (k % 5) * 14}L${70 + (k % 5) * 14} ${k * 12 + 12}` : `M210 ${k * 12}H${150 - (k % 5) * 12}L${130 - (k % 5) * 12} ${k * 12 + 12}`} stroke="var(--phase)" strokeWidth="2.4" />)}
                                {name === "Interposer" && Array.from({ length: 80 }, (_, k) => <circle key={k} cx={8 + (k % 10) * 21.5} cy={6 + Math.floor(k / 10) * 22} r="3.4" fill="var(--muted)" />)}
                            </g>
                        </g>
                        <text x="372" y={y - 2} fontSize="18" fontWeight="600" fill={active ? "var(--action)" : "var(--ink)"}>{name}</text>
                        <path d={`M352 ${y - 7}h12`} stroke={active ? "var(--action)" : "var(--wire)"} strokeWidth="2" />
                    </g>
                );
            })}
            <text x="280" y={150 + gap * (layers.length - 1) + 22} textAnchor="middle" fontSize="16" fill="var(--muted)">{ABOUT[layers[chosen]]}</text>
        </svg>
    );
}

/** Dark is good and pale is poor, on a log scale. The poorest and best twentieth share the end colours. */
function shades(each: (number | null)[], better: "high" | "low") {
    const s = each.filter((v) => v !== null).sort((a, b) => a - b);
    const [low, high] = [s[Math.floor(s.length * 0.05)], s[Math.floor(s.length * 0.95)]];
    const at = (v: number) => Math.min(1, Math.max(0, Math.log(v / low) / Math.log(high / low)));
    const good = (v: number) => (better === "high" ? at(v) : 1 - at(v));
    return { good, colour: (v: number) => `color-mix(in oklab, var(--action) ${Math.round(10 + good(v) * 90)}%, var(--sunken))`, poor: better === "high" ? low : high, best: better === "high" ? high : low };
}

/** The scale under the map */
function Scale({ metric, each }: { metric: Metric; each: (number | null)[] }) {
    const { poor, best } = shades(each, isTime(metric) ? "high" : "low");
    return (
        <div className="flex min-w-0 flex-1 items-center gap-3 text-base tabular-nums">
            <span className="text-muted">{show(metric, poor)}</span>
            <span aria-hidden="true" className="h-2.5 max-w-60 flex-1 rounded-full border" style={{ background: "linear-gradient(90deg in oklab, color-mix(in oklab, var(--action) 10%, var(--sunken)), var(--action))" }} />
            <span className="text-muted">{show(metric, best)}</span>
            <span className="sr-only">from pale to dark</span>
        </div>
    );
}

/** The chosen qubit beside the whole chip */
function Readings({ chip, q }: { chip: Chip; q: number }) {
    const known = calibration[chip.id]!;
    const { each } = known;
    const near = each && chip.lattice.links.flatMap((l, i) => (l.includes(q) && each.gate2[i] !== null ? [each.gate2[i]] : []));
    const one = (m: Metric) => {
        if (!each) return null;
        if (m !== "gate2") return each[m][q] === null ? "Off" : show(m, each[m][q]);
        if (!near?.length) return "Off";
        const [low, high] = [show(m, Math.min(...near)), show(m, Math.max(...near))];
        return low === high ? low : `${low.replace("%", "")}–${high}`;
    };
    return (
        <table className="w-full text-base tabular-nums">
            <thead><tr className="border-b text-left align-bottom">
                <td className="py-2" />
                {each && <th scope="col" className="py-2 text-right font-medium">Qubit {q}</th>}
                <th scope="col" className={`py-2 text-right ${each ? "pl-3 font-normal text-muted" : "font-medium"}`}>Whole chip</th>
            </tr></thead>
            <tbody className="divide-y border-b">
                {METRICS.map((m) => (
                    <tr key={m.id}>
                        <th scope="row" className="py-2.5 text-left font-normal text-muted">{{ t1: "T1", t2: "T2", gate1: "1-qubit error", gate2: "2-qubit error", readout: "Readout error" }[m.id]}</th>
                        {each && <td className="whitespace-nowrap py-2.5 pl-3 text-right font-medium">{one(m.id)}</td>}
                        <td className={`whitespace-nowrap py-2.5 text-right ${each ? "pl-3 text-muted" : "font-medium"}`}>{show(m.id, known.median[m.id])}</td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

/** The chosen figure for every chip */
function Compare({ metric, id }: { metric: Metric; id: string }) {
    const most = Math.max(...chips.map((c) => calibration[c.id]?.median[metric] ?? 0));
    return (
        <>
            <h4 className="text-xl">{METRICS.find((m) => m.id === metric)!.name} on each chip</h4>
            <ul className="mt-4 flex flex-1 flex-col justify-between gap-2 text-base tabular-nums">
                {chips.map((c) => {
                    const v = calibration[c.id]?.median[metric];
                    return (
                        <li key={c.id} className="flex items-center gap-3">
                            <span className={`w-25 shrink-0 ${c.id === id ? "font-medium" : "text-muted"}`}>{c.name}</span>
                            {v ? <><span className="h-3 flex-1"><span className={`block h-full rounded-r-sm transition-[width] duration-500 ${c.id === id ? "bg-action" : "bg-wire"}`} style={{ width: `${(v / most) * 100}%` }} /></span><span className="w-16 text-right">{show(metric, v)}</span></>
                                : <span className="flex-1 text-right text-muted">Not published</span>}
                        </li>
                    );
                })}
            </ul>
            <p className="mt-3 text-base text-muted">Middle values, measured in different years. A machine’s figures change daily.</p>
        </>
    );
}

/** What the 3D chip should show: how strong each qubit is, and what moves */
function lookAt(id: string, view: View, metric: Metric, from: number, to: number): Look {
    const chip = chips.find((c) => c.id === id)!;
    const { near } = measure(chip);
    const { steps, via } = reach(near, from);
    const known = calibration[chip.id];
    const each = known?.each?.[metric];
    const none = new Set<number>();
    if (view === "quality") {
        const byLink = metric === "gate2";
        if (!each) return { qubits: near.map(() => (known ? (byLink ? 0 : 0.5) : 0.15)), links: known && byLink ? chip.lattice.links.map(() => 0.5) : undefined, gold: none };
        const { good } = shades(each, isTime(metric) ? "high" : "low");
        const all = each.map((v) => (v === null ? null : 0.04 + good(v) * 0.96));
        return byLink ? { qubits: near.map(() => 0), links: all, gold: none } : { qubits: all, gold: none };
    }
    const most = Math.max(...steps);
    if (view === "steps") return { qubits: steps.map((s) => 1 - s / most), gold: none, wave: steps };
    if (view === "route") {
        const path = [to];
        while (via[path[0]] >= 0) path.unshift(via[path[0]]);
        const on = new Set(path);
        return { qubits: near.map((_, i) => (on.has(i) ? 0.3 : 0)), gold: on, route: path };
    }
    const on = new Set([from, ...near[from]]);
    return { qubits: near.map((n, i) => (i === from ? 0.55 : on.has(i) ? 0.35 : [0, 0.05, 0.08, 0.16, 0.24][n.length])), gold: on, calls: near[from] };
}

/** Every IBM processor family: its map, how far apart its qubits are, and what it is made of. */
export default function ChipExplorer() {
    const { theme } = useTheme();
    const reduced = !!useReducedMotion();
    const [id, setId] = useState("heron");
    const [view, setView] = useState<View>("quality");
    const [metric, setMetric] = useState<Metric>("t1");
    const [picked, setPicked] = useState<[number, number] | null>(null); // where a route starts and ends
    const [solid, setSolid] = useState(false); // flat unless asked
    const [moving, setMoving] = useState(true);
    const [near3d, setNear3d] = useState(false);
    const [seen, setSeen] = useState(false);
    const stage = useRef<HTMLDivElement>(null);
    const chip = chips.find((c) => c.id === id)!;
    const count = chip.lattice.qubits.length;
    const { near, degrees, farthest, average } = measure(chip);
    const from = picked ? picked[0] : Math.floor(count * 0.43);
    const to = picked ? picked[1] : count - 1;
    const { steps } = reach(near, from);
    const pick = (q: number) => setPicked(view === "route" ? [to, q] : [q, to]);
    const kinds = [4, 3, 2, 1].map((d) => [d, degrees.filter((x) => x === d).length]).filter(([, n]) => n);

    // The 3D view loads as it comes near, and rests while it is out of sight
    useEffect(() => {
        const load = new IntersectionObserver(([e]) => { if (e.isIntersecting) setNear3d(true); }, { rootMargin: "600px" });
        const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
        load.observe(stage.current!);
        watch.observe(stage.current!);
        return () => { load.disconnect(); watch.disconnect(); };
    }, []);

    const known = calibration[id];
    const each = known?.each?.[metric];
    const about = METRICS.find((m) => m.id === metric)!;
    const last = view === "route" ? to : from;

    const look = useMemo(() => lookAt(id, view, metric, from, to), [id, view, metric, from, to]);
    const value = view === "quality" && each && metric !== "gate2" ? each[from] : undefined;
    const tags = view === "route" ? [`${from}`, `${to}`] : view === "steps" ? [`${from}`] : [value === undefined ? `${from}` : `${from}: ${value === null ? "off" : show(metric, value)}`];
    const loops = view === "links" || view === "steps" || view === "route";

    const says = {
        quality: !known ? `IBM says ${chip.name} performs about as well as Osprey.` : about.what,
        links: `Qubit ${from} links to ${near[from].length === 1 ? "one other" : `${near[from].length} others`}: ${near[from].join(", ")}. ${chip.coupling === "tunable" ? `${solid ? "The sleeve on each link is a coupler, which" : "Each link has a coupler that"} opens to let the two interact.` : "These links are always on."}`,
        steps: `Nearer qubits are bluer. From qubit ${from} the farthest is ${Math.max(...steps)} steps away.`,
        route: `From ${from} to ${to} is ${steps[to]} ${steps[to] === 1 ? "step" : "steps"}. ${steps[to] < 2 ? "They can interact directly." : `The two states must be swapped along ${steps[to] - 1} ${steps[to] === 2 ? "time" : "times"} before they can meet.`} Tap to set the next end.`,
        layers: "Tap a sheet to lift it out. Simplified, not to scale.",
    }[view];

    const flat = <ChipMap key={id} chip={chip} view={view} metric={metric} from={from} to={to} onPick={pick} />;
    const loading = <Skeleton className="size-full rounded-xl" />;
    const round = "flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-base font-medium shadow-sm transition-colors hover:text-action";
    const built: [string, string][] = [
        ["Qubits", count.toLocaleString("en")], ["Links", chip.lattice.links.length.toLocaleString("en")], ["Neighbours, on average", average.toFixed(2)], ["Longest trip", `${farthest} steps`],
        ["Pattern", chip.pattern === "square" ? "Square grid" : "Heavy-hex"], ["Couplers", chip.coupling === "tunable" ? "Switchable" : "Fixed"], ["Two-qubit gate time", known ? `${known.gateTime.two} ns` : "Not published"],
    ];

    return (
        <section aria-labelledby="chips" className="mt-16 md:mt-24">
            <h2 id="chips" className="text-3xl md:text-4xl">The chips</h2>
            <p className="mt-2 text-lg text-muted">Each dot is a qubit and each line a link between two. Pick a chip, then what to look at.</p>

            {/* Three then four on small screens, so nothing has to be scrolled sideways */}
            <div className="mt-6 grid grid-cols-12 gap-1.5 pb-2 lg:flex lg:items-end lg:gap-1" role="group" aria-label="Choose a chip">
                {chips.map((c, i) => (
                    <button key={c.id} aria-pressed={c.id === id} onClick={() => { setId(c.id); setPicked(null); }} className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-xl px-1 py-2 transition-colors lg:flex-auto lg:items-start lg:justify-end lg:p-3.5 ${i < 3 ? "col-span-4" : "col-span-3"} ${c.id === id ? "bg-surface text-action max-lg:bg-action max-lg:text-on-action" : "text-wire hover:text-action max-lg:bg-surface lg:hover:bg-surface/60"}`}>
                        <span className="max-lg:hidden"><Thumb chip={c} /></span>
                        <span className={`font-display text-base font-medium leading-tight max-sm:text-sm lg:mt-3 lg:text-lg lg:text-ink ${c.id === id ? "" : "text-ink"}`}>{c.name}</span>
                        <span className={`text-sm tabular-nums lg:text-base lg:text-muted ${c.id === id ? "" : "text-muted"}`}>{c.year}</span>
                    </button>
                ))}
            </div>

            <div className="mt-2 grid overflow-hidden rounded-2xl border bg-surface lg:min-h-[43rem] lg:grid-cols-[1fr_23rem]">
                <div className="flex min-w-0 flex-col gap-3 bg-sunken p-4 md:p-6">
                    <Slide current={view} role="group" aria-label="View" pill={pill} className="grid grid-cols-6 rounded-lg bg-line/60 p-1 sm:flex sm:self-start">
                        {VIEWS.map(([v, name, Icon], i) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`flex h-11 items-center justify-center gap-2 px-3 text-base ${i < 3 ? "col-span-2" : "col-span-3"} ${view === v ? "font-medium" : "text-muted hover:text-ink"}`}><Icon size={17} aria-hidden="true" className="sm:max-md:hidden" /> {name}</button>)}
                    </Slide>
                    {view === "quality" && known && (
                        <div role="group" aria-label="What to measure" className="grid grid-cols-6 gap-1.5 sm:flex">
                            {METRICS.map((m, i) => <button key={m.id} aria-pressed={metric === m.id} aria-label={m.name} onClick={() => setMetric(m.id)} className={`h-11 rounded-full px-1 text-base transition-colors max-sm:text-sm sm:px-4 ${["col-span-3", "col-span-3", "col-span-2", "col-span-2", "col-span-2"][i]} ${metric === m.id ? "bg-ink font-medium text-bg" : "bg-surface text-muted hover:text-ink"}`}>{m.short}</button>)}
                        </div>
                    )}
                    <div ref={stage} className="relative h-96 md:h-[30rem] lg:h-auto lg:min-h-96 lg:flex-1">
                        <div className="absolute inset-0">
                            {view === "layers" ? <Layers key={id} chip={chip} /> : !solid ? flat : !near3d ? loading : !hasWebGL() ? flat : (
                                <Flat flat={flat}>
                                    <Suspense fallback={loading}>
                                        <div
                                            className="model-3d size-full cursor-grab rounded-xl active:cursor-grabbing" role="slider" tabIndex={0} aria-label={`Qubit on ${chip.name}`} aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={last}
                                            aria-valuetext={view === "quality" && known?.each ? readings(chip, last) : `Qubit ${last}, ${near[last].length} neighbours`}
                                            onKeyDown={(e) => { const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (by) { e.preventDefault(); pick((last + by + count) % count); } }}
                                        >
                                            <ChipScene id={id} lattice={chip.lattice} pitch={pitch(chip)} tunable={chip.coupling === "tunable"} look={look} chosen={view === "route" ? [from, to] : [from]} tags={tags} onPick={pick} dark={theme === "dark"} playing={loops && moving && seen && !reduced} reduced={reduced} />
                                        </div>
                                    </Suspense>
                                </Flat>
                            )}
                        </div>
                    </div>
                    {solid && view !== "layers" && <p className="text-sm text-muted">Drag to turn it. It is curved to show depth; the real chip is flat.</p>}
                    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-3">
                        {view === "quality" && each && <Scale metric={metric} each={each} />}
                        {view === "quality" && !known?.each && (
                            <p role="note" className="flex min-w-0 flex-1 basis-64 items-start gap-2.5 rounded-xl border bg-surface px-3.5 py-2.5 text-base">
                                <Info size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-action" />
                                <span><b className="font-semibold">No errors for single qubits.</b> {known ? `Only middle values for the whole of ${chip.name} were published, so every qubit looks the same here.` : `No measurements of ${chip.name} have been published, so this is only its layout.`}</span>
                            </p>
                        )}
                        {view !== "layers" && <div className="ml-auto flex gap-2">
                            {solid && loops && !reduced && <button onClick={() => setMoving((x) => !x)} className={round}>{moving ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}{moving ? "Pause" : "Play"}</button>}
                            <Slide current={solid ? "3D" : "2D"} role="group" aria-label="Drawing" pill={pill} className="flex rounded-lg bg-line/60 p-1">
                                {[false, true].map((deep) => <button key={String(deep)} aria-pressed={solid === deep} onClick={() => setSolid(deep)} className={`h-9 min-w-12 px-3 text-base max-lg:h-11 ${solid === deep ? "font-medium" : "text-muted hover:text-ink"}`}>{deep ? "3D" : "2D"}</button>)}
                            </Slide>
                        </div>}
                    </div>
                </div>
                <div className="flex min-w-0 flex-col p-5 md:p-7">
                    <h3 className="text-3xl">{chip.name}</h3>
                    <p className="mt-2 text-base text-muted lg:min-h-24">{chip.what}</p>
                    <div className="mt-5 border-t pt-5">
                        <h4 className="text-xl">{VIEWS.find(([v]) => v === view)![1]}</h4>
                        <p aria-live="polite" className="mt-1.5 text-base text-muted">{says}</p>
                    </div>
                    {view === "quality" && known && (
                        <div className="mt-4">
                            <Readings chip={chip} q={from} />
                            <p className="mt-3 text-base text-muted">Whole-chip figures are middle values on {known.machine}, {known.when}.</p>
                        </div>
                    )}
                    {(view === "links" || view === "steps" || view === "route") && (
                        <dl className="mt-4 divide-y border-y text-base tabular-nums">
                            {(view === "links" ? near[from].map((q) => [`Qubit ${q}`, known?.each ? readLink(chip, from, q) : `${near[q].length} neighbours`])
                                : view === "steps" ? [1, 2, 3, 4].map((n) => [n === 1 ? "1 step away" : `${n} steps away`, `${steps.filter((s) => s === n).length} qubits`])
                                : [["Start", `Qubit ${from}`], ["End", `Qubit ${to}`], ["Steps", `${steps[to]}`], ["Swaps", `${Math.max(0, steps[to] - 1)}`]]
                            ).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
                        </dl>
                    )}
                </div>
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <div className="flex flex-col rounded-2xl border bg-surface p-5 md:p-7">
                    {view === "quality" ? <Compare metric={metric} id={id} /> : <>
                        <h4 className="text-xl">How many neighbours each qubit has</h4>
                        <div className="mt-4 flex flex-1 flex-col justify-evenly gap-3">
                            {kinds.map(([d, n]) => (
                                <div key={d} className="flex items-center gap-3 text-base tabular-nums">
                                    <span className="w-28 shrink-0 text-muted">{d} {d === 1 ? "neighbour" : "neighbours"}</span>
                                    <span className="h-7 flex-1 rounded-sm bg-sunken"><span className="block h-full rounded-sm bg-action transition-[width] duration-500" style={{ width: `${(n / count) * 100}%` }} /></span>
                                    <span className="w-11 text-right">{n}</span>
                                </div>
                            ))}
                        </div>
                    </>}
                </div>
                <div className="rounded-2xl border bg-surface p-5 md:p-7">
                    <h4 className="text-xl">How {chip.name} is built</h4>
                    <dl className="mt-3 divide-y border-t text-base tabular-nums">
                        {built.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}
                    </dl>
                </div>
            </div>
            <div className="mt-5 grid gap-x-10 gap-y-3 text-base text-muted lg:grid-cols-2">
                <p>
                    Families and sizes: <a className="text-link" href="https://quantum.cloud.ibm.com/docs/en/guides/processor-types" target="_blank" rel="noopener noreferrer">IBM’s processor types</a> and <a className="text-link" href="https://newsroom.ibm.com/2025-11-12-ibm-delivers-new-quantum-processors,-software,-and-algorithm-breakthroughs-on-path-to-advantage-and-fault-tolerance" target="_blank" rel="noopener noreferrer">the Nighthawk announcement</a>. Osprey and Condor are drawn by carrying Eagle’s pattern on to their published sizes. Trips and averages are worked out from these maps.
                </p>
                <p>
                    Error rates and times: snapshots IBM saved from its own machines in <a className="text-link" href="https://github.com/Qiskit/qiskit-ibm-runtime" target="_blank" rel="noopener noreferrer">qiskit-ibm-runtime</a>, except Osprey, which is from <a className="text-link" href="https://arxiv.org/abs/2410.00916" target="_blank" rel="noopener noreferrer">AbuGhanem, 2024</a>.
                </p>
            </div>
        </section>
    );
}
