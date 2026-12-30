import { useEffect, useRef, useState } from "react";
import { angle, long } from "../../lib/qft";
import type { Scene } from "./Coil";
import { COLORS, lengths } from "./look";

export function Hand({ length, turn, color, wide = 3 }: { length: number; turn: number; color: string; wide?: number }) {
    if (length < 1.5) return null;
    const head = Math.min(wide * 3.2, length * 0.5);
    return (
        <g transform={`rotate(${(-turn * 180) / Math.PI})`} fill={color}>
            <path d={`M0 0V${-(length - head * 0.8)}`} stroke={color} strokeWidth={wide} strokeLinecap="round" />
            <path d={`M0 ${-length}L${head * 0.55} ${-(length - head)}H${-head * 0.55}Z`} />
        </g>
    );
}

/** The same arrows face on, one dial for each position */
export default function Dials({ dark, state, total, covered, hit, pointed, onPoint }: Scene) {
    const box = useRef<HTMLDivElement>(null);
    const [[w, h], setRoom] = useState([0, 0]);
    useEffect(() => {
        const watch = new ResizeObserver(([e]) => setRoom([e.contentRect.width, e.contentRect.height]));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);
    const c = COLORS[dark ? "dark" : "light"];
    const size = lengths(state);
    // Room for the buttons above, and as many columns as make the dials largest
    const [top, side] = [w < 640 ? 58 : 66, 12];
    const best = [4, 8, 16].filter((n) => n <= state.length).map((cols) => { const rows = state.length / cols; return { cols, rows, cell: Math.min((w - side * 2) / cols, (h - top - 8) / rows - 22, 132) }; }).sort((a, b) => b.cell - a.cell)[0];
    const { cols, rows, cell } = best;
    const r = Math.max(4, cell * 0.44);
    const line = cell + 22;
    return (
        <div ref={box} className="absolute inset-0 overflow-hidden">
            {w > 0 && (
                <svg width={w} height={h} role="img" aria-label={covered ? "The arrows are covered" : `${state.length} arrows, one for each position`}>
                    {state.map((a, j) => {
                        const [cx, cy] = [w / 2 + ((j % cols) - (cols - 1) / 2) * cell, top + (h - top - rows * line) / 2 + Math.floor(j / cols) * line + r + 2];
                        return (
                            <g key={j} data-dial={j} transform={`translate(${cx} ${cy})`} onPointerMove={() => onPoint(j)} onPointerLeave={() => onPoint(null)} onClick={() => onPoint(j)}>
                                <circle r={r} className={covered ? "fill-sunken" : "fill-surface"} stroke={hit === j ? c.hit : pointed === j ? c.arrow : c.ring} strokeOpacity={hit === j || pointed === j ? 1 : 0.6} strokeWidth={hit === j || pointed === j ? 2.5 : 1.5} />
                                {covered ? <text textAnchor="middle" dominantBaseline="central" className="fill-muted" fontSize={r * 0.8}>?</text> : <><Hand length={r * size[j]} turn={angle(a)} color={hit === j ? c.hit : c.arrow} wide={Math.max(2, r * 0.085)} /><circle r={Math.max(1.5, r * 0.06)} fill={c.ring} /></>}
                                <text y={r + 16} textAnchor="middle" className={`text-sm tabular-nums ${hit === j ? "fill-excited-ink font-bold" : pointed === j ? "fill-action font-bold" : "fill-muted"}`}>{j}</text>
                            </g>
                        );
                    })}
                    {total && <title>{`The sum reaches ${Math.round(long(total) * 100)}% of the way`}</title>}
                </svg>
            )}
        </div>
    );
}
