import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

export interface SceneProps {
    /** Goes up by one each time the scene should play again */
    play: number;
    /** Where the mouse is over the tile, -1 to 1 each way. The scene turns to follow */
    lean: React.RefObject<{ x: number; y: number }>;
    /** The mouse is on it, or a finger brought it into view */
    awake: boolean;
}
type Vec = [number, number, number];

/** How far the scene has played, 0 to 1, and how far it has turned. Frames are only spent while something moves. */
function useScene({ play, lean, awake }: SceneProps, seconds: number) {
    const still = useReducedMotion();
    const [now, setNow] = useState({ t: 1, x: 0, y: 0 });
    const kept = useRef({ t: 1, x: 0, y: 0, play });
    useEffect(() => {
        if (still) return;
        const k = kept.current;
        if (k.play !== play) { k.play = play; k.t = 0; }
        let [frame, last] = [0, 0];
        const tick = (time: number) => {
            const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
            last = time;
            const goal = awake ? lean.current : { x: 0, y: 0 };
            const ease = 1 - Math.exp(-dt * 7);
            k.x += (goal.x - k.x) * ease;
            k.y += (goal.y - k.y) * ease;
            k.t = Math.min(1, k.t + dt / seconds);
            setNow({ t: k.t, x: k.x, y: k.y });
            if (awake || k.t < 1 || Math.abs(k.x) + Math.abs(k.y) > 0.002) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [play, awake, lean, seconds, still]);
    return now;
}

/** Looks at the scene from a turned and tilted camera. The third number is how near the point is. */
const eye = (yaw: number, pitch: number, size: number, far: number) => ([x, y, z]: Vec): Vec => {
    const [c, s, a, b] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const [u, w] = [x * c + z * s, z * c - x * s];
    const [v, d] = [y * a - w * b, w * a + y * b];
    const k = (size * far) / (far - d);
    return [u * k, -v * k, d];
};
const path = (points: Vec[], close = false) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + (close ? "Z" : "");
const ring = (at: (a: number) => Vec, n = 72) => Array.from({ length: n + 1 }, (_, i) => at((i / n) * 2 * Math.PI));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A ball with a qubit in it. A Hadamard gate swings the arrow from the top to the side. */
export function BlochScene(props: SceneProps) {
    const { t, x, y } = useScene(props, 1.5);
    const id = useId();
    const see = eye(-0.62 + x * 0.55, 0.3 - y * 0.28, 100, 7);
    const lines = ([(a) => [Math.cos(a), 0, Math.sin(a)], (a) => [Math.cos(a), Math.sin(a), 0], (a) => [0, Math.sin(a), Math.cos(a)]] as ((a: number) => Vec)[]).map((at) => ring(at).map(see));
    /** The part of a circle on this side of the ball, or on the far side */
    const half = (points: Vec[], near: boolean) => points.slice(1).map((p, i) => ((p[2] + points[i][2] >= 0) === near ? path([points[i], p]) : "")).join("");
    // Half a turn about the line between up and front takes |0> to |+>
    const arrow = (s: number): Vec => {
        const a = Math.PI * s;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        return [d * Math.SQRT1_2, (1 + c) / 2, (1 - c) / 2];
    };
    const s = smooth(t);
    const tip = see(arrow(s));
    const angle = (Math.atan2(tip[1], tip[0]) * 180) / Math.PI;
    const long = Math.hypot(tip[0], tip[1]);
    const trail = Array.from({ length: 30 }, (_, i) => see(arrow((s * i) / 29)));
    const [top, low] = [see([0, 1, 0]), see([0, -1, 0])];
    return (
        <svg viewBox="-170 -140 340 280" className="h-full w-full" fill="none" aria-hidden="true">
            <defs><radialGradient id={`${id}ball`} cx="0.38" cy="0.3" r="0.78"><stop offset="0" stopColor="var(--ball-1)" /><stop offset="1" stopColor="var(--ball-2)" /></radialGradient></defs>
            <circle r="101" fill={`url(#${id}ball)`} stroke="var(--ball-line)" strokeWidth="1.8" />
            {lines.map((l, i) => <path key={i} d={half(l, false)} stroke="var(--ball-line)" strokeWidth="1.2" strokeOpacity="0.35" strokeDasharray="2 5" />)}
            <path d={path([low, top])} stroke="var(--ball-line)" strokeWidth="1.2" strokeOpacity="0.55" strokeDasharray="3 5" />
            {s > 0.02 && <path d={path(trail)} stroke="var(--excited)" strokeWidth="5" strokeLinecap="round" strokeOpacity="0.9" />}
            <g transform={`rotate(${angle})`}>
                <path d={`M0 0H${Math.max(0, long - 14)}`} stroke="var(--ink)" strokeWidth="5.5" strokeLinecap="round" />
                <path d={`M${long + 1} 0L${long - 20} -10.5Q${long - 15} 0 ${long - 20} 10.5Z`} fill="var(--ink)" />
            </g>
            <circle r="5" fill="var(--ink)" />
            {lines.map((l, i) => <path key={i} d={half(l, true)} stroke="var(--ball-line)" strokeWidth="1.8" strokeOpacity="0.8" />)}
            {([[top, "0", "var(--ground)", -17], [low, "1", "var(--excited)", 17]] as const).map(([p, name, color, off]) => (
                <g key={name} transform={`translate(${p[0]} ${p[1]})`}>
                    <circle r="6.5" fill={color} stroke="var(--surface)" strokeWidth="2.5" />
                    <text y={off} textAnchor="middle" dominantBaseline="central" fontSize="19" className="font-serif" fill="var(--ink)">|{name}⟩</text>
                </g>
            ))}
        </svg>
    );
}

/** Alice's laser, two wheels, a glass cube and two detectors, with one photon on its way. */
export function BenchScene(props: SceneProps) {
    const { t, x, y } = useScene(props, 2.4);
    const id = useId();
    const see = eye(-0.42 + x * 0.32, 0.42 - y * 0.18, 46, 16);
    const near = (a: Vec, b: Vec) => a[2] - b[2];
    /** A block, drawn as its faces from the back to the front */
    const block = (at: Vec, [w, h, d]: Vec, fill: string, clear = 1) => {
        const p = (i: number, j: number, k: number) => see([at[0] + (i * w) / 2, at[1] + (j * h) / 2, at[2] + (k * d) / 2]);
        const faces: [Vec[], string][] = [
            [[p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], "0"], [[p(-1, -1, -1), p(1, -1, -1), p(1, 1, -1), p(-1, 1, -1)], "0"],
            [[p(1, -1, -1), p(1, -1, 1), p(1, 1, 1), p(1, 1, -1)], "0.22"], [[p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], "0.3"],
            [[p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], "-0.35"], [[p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], "0.4"],
        ];
        const middle = (f: Vec[]): Vec => [0, 0, f.reduce((sum, q) => sum + q[2], 0) / 4];
        return faces.sort((a, b) => near(middle(a[0]), middle(b[0]))).map(([f, shade], i) => (
            <g key={i} strokeLinejoin="round">
                <path d={path(f, true)} fill={fill} fillOpacity={clear} stroke={fill} strokeWidth="1.2" />
                {Number(shade) !== 0 && clear === 1 && <path d={path(f, true)} fill={Number(shade) > 0 ? "#04122e" : "#fff"} fillOpacity={Math.abs(Number(shade))} />}
            </g>
        ));
    };
    const wheel = (at: number, turn: number) => {
        const rim = (side: number) => ring((a) => [at + side, Math.sin(a) * 1.02, Math.cos(a) * 1.02], 48).map(see);
        const bar = (turn * Math.PI) / 180;
        const ends = [-1, 1].map((k) => see([at + 0.09, k * Math.cos(bar) * 0.86, k * Math.sin(bar) * 0.86]));
        const [foot, floor] = [see([at, -1.02, 0]), see([at, -1.5, 0])];
        return (
            <g>
                <path d={path([foot, floor])} stroke="var(--metal)" strokeWidth="5" />
                <path d={path(rim(0.09), true)} fill="var(--surface)" stroke="var(--glass-edge)" strokeWidth="4" />
                <path d={path(rim(0.09), true)} fill="var(--glass)" fillOpacity="0.14" />
                <path d={path(ends)} stroke="var(--glass-edge)" strokeWidth="6" strokeLinecap="round" />
            </g>
        );
    };
    const [from, first, second, cube, end] = [-2.75, -1.45, 0.75, 1.95, 3.25];
    const run = Math.min(1, t / 0.82);
    const at = from + 0.4 + (end - from - 0.7) * run;
    const lit = t > 0.82;
    // It leaves level, the first wheel tilts it, the second one turns it back
    const tilt = (45 * Math.PI / 180) * (Math.max(0, Math.min(1, (at - first + 0.15) / 0.3)) - Math.max(0, Math.min(1, (at - second + 0.15) / 0.3)));
    const wave = Array.from({ length: 61 }, (_, i) => {
        const u = i / 30 - 1;
        const h = 0.55 * Math.exp(-u * u * 4.5) * Math.cos(u * 17 - t * 26);
        return see([at + u * 0.62, h * Math.sin(tilt), h * Math.cos(tilt)]);
    });
    const floor = ([[-3.5, -1.5, 0], [3.9, -1.5, 0]] as Vec[]).map(see);
    const spot = see([end - 0.34, 0, 0]);
    const photon = !lit && t < 1 ? <g><path d={path(wave)} stroke="var(--photon)" strokeOpacity="0.3" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" /><path d={path(wave)} stroke="var(--photon)" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" /></g> : null;
    return (
        <svg viewBox="-205 -100 410 236" className="h-full w-full" fill="none" aria-hidden="true">
            <defs>
                <radialGradient id={`${id}lamp`}><stop offset="0" stopColor="var(--photon)" stopOpacity="0.95" /><stop offset="1" stopColor="var(--photon)" stopOpacity="0" /></radialGradient>
            </defs>
            <path d={path(floor)} stroke="var(--line)" strokeWidth="2" strokeLinecap="round" />
            {([[from, 0], [cube, 0], [end, 0], [cube, 1.5]] as const).map(([a, c], i) => <path key={i} d={path([see([a, -0.3, c]), see([a, -1.5, c])])} stroke="var(--metal)" strokeWidth="5" />)}
            <path d={path([see([from, 0, 0]), see([end, 0, 0])])} stroke="var(--photon)" strokeWidth="1.8" strokeDasharray="3 5" />
            <path d={path([see([cube, 0, 0]), see([cube, 0, 1.4])])} stroke="var(--photon)" strokeWidth="1.8" strokeDasharray="3 5" />
            {block([from, 0, 0], [1.1, 0.62, 0.62], "var(--metal)")}
            {at < first && photon}
            {wheel(first, 45)}
            {at >= first && at < second && photon}
            {wheel(second, 0)}
            {block([end, 0, 0], [0.62, 0.66, 0.66], lit ? "var(--photon)" : "var(--metal)")}
            {lit && <circle cx={spot[0]} cy={spot[1]} r="42" fill={`url(#${id}lamp)`} />}
            {at >= second && photon}
            {block([cube, 0, 0], [0.86, 0.86, 0.86], "var(--glass)", 0.07)}
            <path d={path(([[-1, -1, 1], [1, -1, -1], [1, 1, -1], [-1, 1, 1]] as Vec[]).map(([a, b, c]) => see([cube + a * 0.43, b * 0.43, c * 0.43])), true)} fill="var(--glass)" fillOpacity="0.16" stroke="var(--glass-edge)" />
            {block([cube, 0, 1.55], [0.62, 0.62, 0.55], "var(--metal)")}
        </svg>
    );
}
