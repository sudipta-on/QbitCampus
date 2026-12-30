import { useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import Ket from "../common/Ket";
import Slide from "../common/Slide";
import { angles, BASES, chance, fromVec, type Complex } from "../../lib/bloch";
import type { Vec } from "../../lib/qubit";

const [W, LONG] = [300, 100]; // width of a chart, and of one whole wave
const RAD = Math.PI / 180;
const size = (c: Complex) => Math.hypot(c[0], c[1]);
/** conj(p) × a, over the √2 that p carries: what one wave brings to an answer */
const part = (p: Complex, a: Complex): Complex => [p[0] * a[0] + p[1] * a[1], p[0] * a[1] - p[1] * a[0]];
/** A wave as tall as the amplitude, moved along by its phase. One wavelength is spare, so it can slide by without a gap */
const wave = (c: Complex, y0: number, tall: number) => {
    const [r, f] = [size(c), Math.atan2(c[1], c[0])];
    return Array.from({ length: 81 }, (_, i) => { const x = (i / 80) * (W + LONG); return `${i ? "L" : "M"}${x.toFixed(1)} ${(y0 - tall * r * Math.cos((2 * Math.PI * x) / LONG - f)).toFixed(1)}`; }).join("");
};
const point = (theta: number, phi: number): Vec => [Math.sin(theta * RAD) * Math.cos(phi * RAD), Math.sin(theta * RAD) * Math.sin(phi * RAD), Math.cos(theta * RAD)];
const SHIFTS = [[0, "In step"], [90, "Quarter ahead"], [180, "Opposite"]] as const;

interface Props {
    vector: Vec;
    /** The qubit follows while a wave is dragged, and stays where it is let go */
    onDrag: (v: Vec) => void;
    onDrop: () => void;
    onPlace: (v: Vec) => void;
}

/** The two amplitudes as running waves, and what they make when a measurement adds them together. */
export default function Waves({ vector, onDrag, onDrop, onPlace }: Props) {
    const reduced = useReducedMotion();
    const [stopped, setStopped] = useState<boolean | null>(null); // null follows the system's setting
    const still = stopped ?? !!reduced;
    const [basis, setBasis] = useState<"X" | "Y">("X");
    const [held, setHeld] = useState(false);
    const grab = useRef<{ x: number; y: number; theta: number; phi: number; scale: number; moved: boolean } | null>(null);

    const { theta, phi } = angles(vector);
    const [a, b] = fromVec(vector);
    const both = size(a) > 0.02 && size(b) > 0.02;
    const gap = phi > 180.5 ? phi - 360 : phi;
    const p = chance(vector, basis);
    const { labels, vectors } = BASES[basis];
    const run = { animation: "wave-run 3.2s linear infinite", animationPlayState: still ? "paused" : "running" } as const;
    const shift = (to: number) => onPlace(point(both ? theta : 90, to));

    const release = () => { const g = grab.current; grab.current = null; setHeld(false); if (g?.moved) onDrop(); };
    return (
        <div>
            <div className="flex items-center gap-x-4 text-base tabular-nums">
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1 w-4 rounded-full bg-action" /><Ket>0</Ket></span>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1 w-4 rounded-full bg-excited" /><Ket>1</Ket></span>
                <span className="ml-auto text-sm text-muted">{both ? <>shift <b className="font-semibold text-phase">{Math.round(gap)}°</b></> : "one wave only"}</span>
                <button onClick={() => setStopped(!still)} aria-label={still ? "Run the waves" : "Stop the waves"} title={still ? "Run" : "Stop"} className="-my-1 flex size-10 items-center justify-center rounded-full text-action hover:bg-sunken">{still ? <Play size={17} fill="currentColor" className="ml-0.5" /> : <Pause size={17} fill="currentColor" />}</button>
            </div>
            <svg
                viewBox={`0 0 ${W} 96`} fill="none" tabIndex={0} role="slider" aria-label="Shift between the two waves, in degrees" aria-valuemin={-180} aria-valuemax={180} aria-valuenow={Math.round(gap)}
                className={`mt-1 w-full touch-none select-none rounded-lg bg-sunken outline-offset-2 ${held ? "cursor-grabbing" : "cursor-grab"}`}
                onPointerDown={(e) => {
                    if (e.button) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    grab.current = { x: e.clientX, y: e.clientY, theta, phi, scale: W / e.currentTarget.getBoundingClientRect().width, moved: false };
                    setHeld(true);
                }}
                onPointerMove={(e) => {
                    const g = grab.current;
                    if (!g) return;
                    const [dx, dy] = [(e.clientX - g.x) * g.scale, (e.clientY - g.y) * g.scale];
                    if (!g.moved && Math.hypot(dx, dy) < 4) return;
                    g.moved = true;
                    // Along moves the gold wave by just as much; up and down trades height between the two
                    onDrag(point(Math.max(0, Math.min(180, g.theta - dy * 1.5)), g.phi + (dx / LONG) * 360));
                }}
                onPointerUp={release} onPointerCancel={release}
                onKeyDown={(e) => {
                    const by = { ArrowRight: 15, ArrowLeft: -15 }[e.key];
                    const tip = { ArrowUp: 15, ArrowDown: -15 }[e.key];
                    if (!by && !tip) return;
                    e.preventDefault();
                    onPlace(point(Math.max(0, Math.min(180, (both || tip ? theta : 90) + (tip ?? 0))), phi + (by ?? 0)));
                }}
            >
                <path d={`M0 52H${W}`} stroke="var(--wire)" />
                <g style={run}>
                    {/* The blue wave is wider, so it still shows when the gold one runs right on top */}
                    {size(a) > 0.02 && <path d={wave(a, 52, 36)} stroke="var(--action)" strokeWidth="6" />}
                    {size(b) > 0.02 && <path d={wave(b, 52, 36)} stroke="var(--excited)" strokeWidth="2.5" />}
                    {both && [1, 2, 3].map((k) => {
                        const [x0, x1] = [k * LONG, k * LONG + (gap / 360) * LONG];
                        return <g key={k} stroke="var(--phase)" strokeWidth="1.6"><path d={`M${x0} ${52 - 36 * size(a)}V8M${x1} ${52 - 36 * size(b)}V8`} strokeDasharray="2 3" strokeWidth="1.2" /><path d={`M${x0} 8H${x1}`} strokeWidth="3" /></g>;
                    })}
                </g>
            </svg>
            <div role="group" aria-label="Move the gold wave" className="mt-2 grid grid-cols-3 gap-1.5">
                {SHIFTS.map(([to, name]) => { const on = both && Math.abs(gap - to) < 1; return <button key={to} data-tour={to === 180 ? "opposite" : undefined} aria-pressed={on} onClick={() => shift(to)} className={`h-9 rounded-md text-sm font-medium transition-colors max-lg:h-10 ${on ? "bg-tint text-action" : "bg-sunken hover:bg-line"}`}>{name}</button>; })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
                <h3 className="font-sans text-base font-semibold tracking-normal">Added together</h3>
                <Slide current={basis} role="group" aria-label="Measured in" pill={<span className="absolute inset-0 rounded-md bg-surface shadow-sm" />} className="flex rounded-lg bg-sunken p-0.5">
                    {(["X", "Y"] as const).map((id) => <button key={id} aria-pressed={basis === id} onClick={() => setBasis(id)} className={`h-8 px-3 text-sm max-lg:h-10 ${basis === id ? "font-medium" : "text-muted hover:text-ink"}`}>{id} basis</button>)}
                </Slide>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-3">
                {([p, 1 - p] as const).map((odds, k) => {
                    const [from0, from1] = [part(vectors[k][0], a), part(vectors[k][1], b)];
                    const sum: Complex = [from0[0] + from1[0], from0[1] + from1[1]];
                    return (
                        <figure key={k}>
                            <figcaption className="flex items-baseline justify-between text-base tabular-nums"><Ket>{labels[k]}</Ket><b className="font-semibold">{Math.round(odds * 100)}%</b></figcaption>
                            <svg viewBox="0 0 150 64" className="mt-0.5 w-full overflow-hidden rounded-lg bg-sunken" fill="none" role="img" aria-label={`Waves added for ket ${labels[k]}: ${Math.round(odds * 100)}% chance`}>
                                <path d="M0 32H150" stroke="var(--wire)" />
                                <g style={run}>
                                    {size(from0) > 0.02 && <path d={wave(from0, 32, 27)} stroke="var(--action)" strokeWidth="3.4" strokeOpacity="0.75" />}
                                    {size(from1) > 0.02 && <path d={wave(from1, 32, 27)} stroke="var(--excited)" strokeWidth="1.4" />}
                                    <path d={`${wave(sum, 32, 27)}V32H0Z`} fill="var(--ink)" fillOpacity="0.1" />
                                    <path d={wave(sum, 32, 27)} stroke="var(--ink)" strokeWidth="2.6" />
                                </g>
                            </svg>
                            <span aria-hidden="true" className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-sunken"><span className="block h-full origin-left rounded-full bg-ink" style={{ transform: `scaleX(${odds})` }} /></span>
                        </figure>
                    );
                })}
            </div>
            <p className="mt-3 min-h-10 text-sm text-muted">
                {!both ? "With one wave there is nothing to add to or cancel, so both answers are 50%. Drag up or down on the waves, or press a shift."
                    : p > 0.98 || p < 0.02 ? <>The waves add up fully for <Ket>{labels[p > 0.5 ? 0 : 1]}</Ket> and cancel out for <Ket>{labels[p > 0.5 ? 1 : 0]}</Ket>, which never comes up.</>
                        : Math.abs(p - 0.5) < 0.02 ? `Neither answer gains here. Try the ${basis === "X" ? "Y" : "X"} basis, or drag the waves sideways.`
                            : <>The waves partly add up for <Ket>{labels[p > 0.5 ? 0 : 1]}</Ket>, so it is likelier. Drag sideways to shift them, up or down to change their heights.</>}
            </p>
        </div>
    );
}
