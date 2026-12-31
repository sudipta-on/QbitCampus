import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { Play } from "./useShor";

const R = 118;
const spot = (k: number, n: number, r = R) => { const a = (k / n) * 2 * Math.PI; return [r * Math.sin(a), -r * Math.cos(a)]; };

interface Props { play: Pick<Play, "n" | "a" | "trail" | "open" | "factors">; onBase?: (a: number) => void; className?: string }

/** A padlock whose face is a dial of remainders. Multiplying by `a` hops round it, and the lock opens on the factors */
export default function Lock({ play: { n, a, trail, open, factors }, onBase, className = "" }: Props) {
    const id = useId();
    const calm = useReducedMotion();
    const [mx, my] = spot(trail.at(-1)!, n);
    const been = new Set(trail);
    const every = n <= 36 ? 1 : n <= 80 ? 5 : 10;
    const glide = { type: "spring", stiffness: 170, damping: 20, duration: calm ? 0 : undefined } as const;
    return (
        <svg viewBox="-180 -288 360 450" className={className} fill="none" role="group" aria-label={`A lock with the number ${n} on it${open ? `, open: ${factors!.join(" times ")}` : ""}. The marker is on ${trail.at(-1)}.`}>
            <defs>
                <linearGradient id={`${id}steel`} x1="0" x2="1"><stop stopColor="var(--steel-1)" /><stop offset="0.28" stopColor="var(--steel-2)" /><stop offset="0.6" stopColor="var(--steel-3)" /><stop offset="1" stopColor="var(--steel-1)" /></linearGradient>
                <radialGradient id={`${id}face`} cx="0.38" cy="0.3" r="0.85"><stop stopColor="var(--ball-lit)" /><stop offset="1" stopColor="var(--ball)" /></radialGradient>
            </defs>
            {/* The shackle lifts and swings out */}
            <motion.g initial={false} animate={{ y: open ? -16 : 0, rotate: open ? 12 : 0 }} transition={calm ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 13 }} style={{ originX: "74px", originY: "-120px", transformBox: "view-box" }}>
                <path d="M-74 -96V-164A74 74 0 0 1 74 -164V-96" stroke={`url(#${id}steel)`} strokeWidth="26" />
                <path d="M-83 -100V-164A83 83 0 0 1 20 -244" stroke="var(--steel-2)" strokeWidth="2" strokeOpacity="0.7" />
            </motion.g>
            <circle r="154" fill={`url(#${id}steel)`} />
            <circle r="154" stroke="var(--steel-3)" strokeWidth="1.5" />
            <circle r="143" fill={`url(#${id}face)`} stroke="var(--steel-3)" strokeWidth="1.5" />
            {/* The way so far, newest hop strongest */}
            {trail.slice(1).map((to, i) => {
                const [[x1, y1], [x2, y2]] = [spot(trail[i], n, R - 9), spot(to, n, R - 9)];
                return <motion.path key={i} d={`M${x1} ${y1}L${x2} ${y2}`} stroke="var(--action)" strokeWidth="2.2" strokeOpacity={i === trail.length - 2 ? 0.95 : 0.42} strokeLinecap="round" initial={{ pathLength: calm ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />;
            })}
            {Array.from({ length: n }, (_, k) => {
                const [x, y] = spot(k, n);
                const [on, chosen] = [been.has(k), k === a];
                const [dot, named] = [n <= 36 ? 9.5 : n <= 80 ? 4 : 2.4, k % every === 0 || on || chosen];
                const [tx, ty] = n <= 36 ? [x, y] : spot(k, n, R + 14);
                const usable = onBase && !open && k > 1 && k < n - 1;
                return (
                    <g key={k} onClick={usable ? () => onBase(k) : undefined} className={usable ? "cursor-pointer [&:hover>circle]:stroke-[var(--action)]" : undefined}>
                        {chosen && n > 36 && <circle cx={x} cy={y} r="7.5" stroke="var(--phase)" strokeWidth="2" />}
                        <circle cx={x} cy={y} r={on ? Math.max(dot, 4.5) : dot} fill={chosen && n <= 36 ? "var(--phase)" : on ? "var(--action)" : n <= 36 ? "var(--surface)" : "var(--wire)"} stroke={n <= 36 ? (on || chosen ? "none" : "var(--line)") : "none"} strokeWidth="1.4" />
                        {usable && <circle cx={x} cy={y} r={Math.min(16, 360 / n)} fill="transparent" />}
                        {named && (n <= 36 || k % every === 0 || k === a) && <text x={tx} y={ty + 3.6} textAnchor="middle" fontSize={n <= 24 ? 10.5 : n <= 36 ? 9 : 8.5} fontWeight={on || chosen ? 700 : 500} fill={n <= 36 && (on || chosen) ? "var(--on-action)" : chosen ? "var(--phase)" : "var(--muted)"} className="pointer-events-none">{k}</text>}
                    </g>
                );
            })}
            <motion.circle r="13" stroke="var(--excited)" strokeWidth="4" initial={false} animate={{ cx: mx, cy: my }} transition={glide} />
            <circle r="50" fill="var(--surface)" stroke="var(--line)" strokeWidth="1.5" />
            {open ? <text textAnchor="middle" y="9" fontSize={factors!.join("").length > 3 ? 24 : 28} fontWeight="600" fill="var(--ink)">{factors!.join(" × ")}</text>
                : <><text textAnchor="middle" y="7" fontSize="36" fontWeight="600" fill="var(--ink)">{n}</text><text textAnchor="middle" y="26" fontSize="12" fill="var(--muted)">? × ?</text></>}
        </svg>
    );
}
