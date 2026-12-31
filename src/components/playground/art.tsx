import { useEffect, useRef, useState } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { rotate, type Vec } from "../../lib/qubit";

/** Glides between 0 and 1 as `on` changes, from wherever it currently is. */
function useGlide(on: boolean, duration: number) {
    const reduced = useReducedMotion();
    const [value, setValue] = useState(0);
    const current = useRef(0);
    useEffect(() => {
        const run = animate(current.current, on ? 1 : 0, {
            duration: reduced ? 0 : duration,
            ease: [0.4, 0, 0.2, 1],
            onUpdate: (v) => { current.current = v; setValue(v); },
        });
        return () => run.stop();
    }, [on, duration, reduced]);
    return value;
}

const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A globe that turns while a Hadamard gate takes the state from |0⟩ to the equator. */
export function BlochArt({ active }: { active: boolean }) {
    const t = useGlide(active, 1.3);
    const R = 124, tip = 0.36, yaw = 0.5 + 0.75 * t;
    // Seen from a little above: right, down and towards the viewer
    const see = ([x, y, z]: Vec) => {
        const across = x * Math.sin(yaw) + y * Math.cos(yaw), near = x * Math.cos(yaw) - y * Math.sin(yaw);
        return [200 + R * across, 150 - R * (z * Math.cos(tip) - near * Math.sin(tip)), near * Math.cos(tip) + z * Math.sin(tip)];
    };
    const circle = (at: (a: number) => Vec) => {
        const p = steps(72).map((u) => see(at(u * 2 * Math.PI)));
        // Two paths, so the far side can be fainter
        const half = (front: boolean) => p.slice(1).map((b, i) => ((p[i][2] + b[2] > 0) === front ? line([p[i], b]) : "")).join("");
        return { near: half(true), far: half(false), all: line(p) };
    };
    const equator = circle((a) => [Math.cos(a), Math.sin(a), 0]);
    const rings = [0, 1, 2, 3].map((k) => circle((a) => [Math.sin(a) * Math.cos((k * Math.PI) / 4), Math.sin(a) * Math.sin((k * Math.PI) / 4), Math.cos(a)]));
    const at = (s: number) => see(rotate([0, 0, 1], [Math.SQRT1_2, 0, Math.SQRT1_2], Math.PI * s));
    const [x, y] = at(t);
    return (
        <svg viewBox="0 0 400 300" className="h-full w-full" fill="none" strokeLinecap="round" aria-hidden="true">
            <defs>
                <radialGradient id="play-globe" cx="0.34" cy="0.26" r="0.85"><stop stopColor="var(--tile-lit)" /><stop offset="1" stopColor="var(--tile-shade)" /></radialGradient>
            </defs>
            <circle cx="200" cy="150" r={R} fill="url(#play-globe)" />
            <path d={equator.all} fill="var(--action)" fillOpacity="0.07" />
            <g stroke="var(--tile-line)" strokeWidth="1.5">
                <path d={rings.map((r) => r.far).join("")} strokeOpacity="0.2" />
                <path d={rings.map((r) => r.near).join("")} strokeOpacity="0.45" />
                <path d={equator.far} strokeOpacity="0.35" />
                <path d={equator.near} strokeWidth="2" />
            </g>
            {t > 0.02 && <path d={line(steps(32).map((s) => at(s * t)))} stroke="var(--tile-pop)" strokeWidth="3.5" strokeOpacity="0.45" />}
            <path d={line([[200, 150], [x, y]])} stroke="var(--ink)" strokeWidth="5" />
            <circle cx="200" cy="150" r="5" fill="var(--ink)" />
            <circle cx={x} cy={y} r="13" fill="var(--tile-pop)" />
        </svg>
    );
}

/** Half width and half height of a filter, seen almost from the side */
const RX = 25, RY = 82;
const BITS = [1, 0, 1, 1, 0, 1];

/** A photon takes the slant of the first filter, passes the second, and adds a bit to the key. */
export function Bb84Art({ active }: { active: boolean }) {
    const t = useGlide(active, 1.8);
    const x = 78 + 300 * Math.min(1, t * 1.12);
    // How far the photon has taken on the slant
    const slant = Math.min(1, Math.max(0, (x - 112) / 36));
    const [dx, dy] = [slant * Math.SQRT1_2 * (RX / RY), 1 - slant * (1 - Math.SQRT1_2)];
    const swing = (u: number) => 50 * Math.exp(-u * u * 4.5) * Math.cos(u * 13 - t * 14);
    const field = (u: number) => [x + u * 58 + swing(u) * dx, 112 - swing(u) * dy];
    const done = t > 0.86;
    const known = done ? 4 : 3;
    const filter = (cx: number, half: "back" | "front") => (half === "back"
        ? <g key={cx}>
            <ellipse cx={cx + 9} cy="112" rx={RX} ry={RY} fill="var(--tile-shade)" />
            <ellipse cx={cx} cy="112" rx={RX} ry={RY} fill="var(--tile-lit)" stroke="var(--tile-line)" strokeWidth="2.5" />
            <path d={line([[cx - RX * 0.6, 112 + RY * 0.6], [cx + RX * 0.6, 112 - RY * 0.6]])} stroke="var(--tile-line)" strokeWidth="6" />
        </g>
        // The near rim, drawn over the photon as it goes through
        : <path key={cx} d={`M${cx} ${112 - RY}A${RX} ${RY} 0 0 0 ${cx} ${112 + RY}`} stroke="var(--tile-line)" strokeWidth="2.5" />);
    return (
        <svg viewBox="0 0 400 300" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 112H386" stroke="var(--tile-line)" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="1 8" />
            {[136, 276].map((cx) => filter(cx, "back"))}
            <g opacity={done ? Math.max(0, 1 - (t - 0.86) / 0.1) : 1} stroke="var(--tile-pop)">
                <path d={steps(24).map((s) => line([[x + (s * 2 - 1) * 58, 112], field(s * 2 - 1)])).join("")} strokeWidth="1.5" strokeOpacity="0.55" />
                <path d={line(steps(80).map((s) => field(s * 2 - 1)))} strokeWidth="5" />
            </g>
            {[136, 276].map((cx) => filter(cx, "front"))}
            {BITS.map((bit, i) => {
                const on = i < known;
                return (
                    <g key={i} transform={`translate(${59 + i * 48} 236)`}>
                        <rect width="42" height="46" rx="8" fill={on ? "var(--tint)" : "none"} stroke={on ? "none" : "var(--tile-line)"} strokeOpacity="0.7" strokeWidth="1.5" strokeDasharray={on ? undefined : "4 6"} />
                        {on && <text x="21" y="31.5" textAnchor="middle" fontSize="24" fontWeight="600" fill="var(--ink)" className="font-display">{bit}</text>}
                    </g>
                );
            })}
        </svg>
    );
}

/** A wave of three turns on eight positions. Untwisted, its arrows line up, and answer 3 takes all the chance. */
export function QftArt({ active }: { active: boolean }) {
    const t = useGlide(active, 1.6);
    const [rx, ry, mid] = [17, 66, 96];
    const x = (j: number) => 48 + j * 43.5;
    const at = (j: number) => { const a = -2 * Math.PI * ((3 * j) / 8) * (1 - t); return [x(j) - rx * Math.sin(a), mid - ry * Math.cos(a)]; };
    const bar = (k: number) => 5 + (k === 3 ? 59 * t : 0) + (k === 3 ? 0 : 9 * Math.sin(Math.PI * t) * (0.5 + 0.5 * Math.cos(k * 2.4)));
    return (
        <svg viewBox="0 0 400 300" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={`M20 ${mid}H380`} stroke="var(--tile-line)" strokeWidth="3" />
            {steps(7).map((_, j) => <ellipse key={j} cx={x(j)} cy={mid} rx={rx} ry={ry} fill="var(--tile-shade)" fillOpacity="0.45" stroke="var(--tile-line)" strokeWidth="1.5" strokeOpacity="0.7" />)}
            <path d={line(steps(84).map((s) => at(s * 7)))} stroke="var(--tile-pop)" strokeWidth="2.5" strokeOpacity="0.4" />
            {steps(7).map((_, j) => { const [a, b] = at(j); return <g key={j}><path d={line([[x(j), mid], [a, b]])} stroke="var(--ink)" strokeWidth="4" /><circle cx={a} cy={b} r="6.5" fill="var(--tile-pop)" /></g>; })}
            <path d="M88 274H312" stroke="var(--tile-line)" strokeWidth="2" />
            {steps(7).map((_, k) => <rect key={k} x={90 + k * 28} y={273 - bar(k)} width="22" height={bar(k)} rx="3" fill={k === 3 && t > 0.02 ? "var(--tile-pop)" : "var(--tile-line)"} fillOpacity={k === 3 && t > 0.02 ? 1 : 0.5} />)}
        </svg>
    );
}

/** The powers of 2 step round a clock of 15 and come back after four, and the lock opens. */
export function ShorArt({ active }: { active: boolean }) {
    const t = useGlide(active, 1.8);
    const [cx, cy, r] = [138, 150, 98];
    const spot = (k: number) => { const a = (k / 15) * 2 * Math.PI; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
    const hops = [1, 2, 4, 8, 1];
    const gone = t * 4.6;
    const open = Math.max(0, Math.min(1, (t - 0.82) / 0.18));
    return (
        <svg viewBox="0 0 400 300" className="h-full w-full" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx={cx} cy={cy} r={r} fill="var(--tile-lit)" stroke="var(--tile-line)" strokeWidth="2" />
            {hops.slice(1).map((to, i) => {
                const [[x1, y1], [x2, y2]] = [spot(hops[i]), spot(to)];
                const share = Math.max(0, Math.min(1, gone - i));
                return share > 0 && <path key={i} d={`M${x1} ${y1}L${x1 + (x2 - x1) * share} ${y1 + (y2 - y1) * share}`} stroke="var(--tile-pop)" strokeWidth="4" />;
            })}
            {steps(14).map((_, k) => { const [x, y] = spot(k); const on = hops.includes(k); return <circle key={k} cx={x} cy={y} r={on ? 10 : 5} fill={on ? "var(--tile-pop)" : "var(--tile-line)"} stroke="var(--surface)" strokeWidth="2" />; })}
            <g stroke="var(--ink)" strokeWidth="9"><path d="M287 142v-26a28 28 0 0 1 56 0v26" transform={`translate(0 ${-16 * open}) rotate(${24 * open} 343 142)`} /></g>
            <rect x="268" y="140" width="94" height="76" rx="12" fill="var(--tile-pop)" />
            <text x="315" y="188" textAnchor="middle" fontSize="30" fontWeight="600" fill="var(--on-action)" className="font-display">{open > 0.5 ? "3×5" : "15"}</text>
        </svg>
    );
}
