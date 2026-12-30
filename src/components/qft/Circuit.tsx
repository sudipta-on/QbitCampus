import { useEffect, useRef, useState } from "react";
import type { Gate } from "../../lib/qft";

const HALF = ["π", "π/2", "π/4", "π/8"];
const TITLE = (g: Gate) => (g.kind === "h" ? `H on qubit ${g.on}` : g.kind === "phase" ? `Phase ${HALF[g.power]} between qubits ${g.by} and ${g.on}` : `Swap qubits ${g.on} and ${g.by}`);

/** The circuit, with a line that shows how far it has run. Tap a gate to go to just after it. */
export default function Circuit({ gates, qubits, at, onGo, className = "" }: { gates: Gate[]; qubits: number; at: number; onGo: (n: number) => void; className?: string }) {
    const box = useRef<HTMLDivElement>(null);
    const [w, setW] = useState(0);
    useEffect(() => {
        const watch = new ResizeObserver(([e]) => setW(e.contentRect.width));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);
    const left = 28;
    const pitch = Math.min(112, (w - left - 8) / gates.length);
    const [gap, side] = [qubits > 3 ? 34 : 42, Math.min(32, pitch - 3)];
    const x = (i: number) => left + pitch * (i + 0.5);
    const y = (q: number) => 20 + q * gap;
    const h = 40 + (qubits - 1) * gap;
    const run = left + pitch * at;
    return (
        <section aria-label="The circuit" className={`bg-surface px-3 pb-3 pt-2 md:px-6 ${className}`}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><b className="text-base font-semibold">The circuit</b><span className="text-sm text-muted">Tap a gate to jump to it</span></p>
            <div ref={box} className="mt-1">
                {w > 0 && (
                    <svg width={w} height={h} className="block">
                        <rect x={left} y={2} width={Math.max(0, run - left)} height={h - 4} rx={6} className="fill-tint" opacity={0.6} />
                        {Array.from({ length: qubits }, (_, q) => <g key={q}><text x={0} y={y(q)} dominantBaseline="central" className="fill-muted text-sm">q{q}</text><path d={`M${left} ${y(q)}H${left + pitch * gates.length}`} className="stroke-wire" strokeWidth={1.5} /></g>)}
                        {gates.map((g, i) => {
                            const [a, b] = g.kind === "h" ? [g.on, g.on] : [Math.min(g.on, g.by), Math.max(g.on, g.by)];
                            const mid = (y(a) + y(b)) / 2;
                            return (
                                <g key={i} role="button" tabIndex={0} aria-label={TITLE(g)} aria-current={Math.ceil(at) === i + 1 || undefined} onClick={() => onGo(i + 1)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onGo(i + 1); } }} className="cursor-pointer transition-opacity" opacity={i < at ? 1 : 0.55}>
                                    <rect x={x(i) - pitch / 2} y={0} width={pitch} height={h} fill="transparent" />
                                    {g.kind === "h" && <><rect x={x(i) - side / 2} y={y(a) - side / 2} width={side} height={side} rx={5} className="fill-action" /><text x={x(i)} y={y(a)} textAnchor="middle" dominantBaseline="central" className="fill-on-action font-semibold" fontSize={side * 0.55}>H</text></>}
                                    {g.kind === "phase" && <><path d={`M${x(i)} ${y(a)}V${y(b)}`} className="stroke-phase" strokeWidth={2} />{[a, b].map((q) => <circle key={q} cx={x(i)} cy={y(q)} r={5.5} className="fill-phase" />)}{pitch > 34 && <text x={x(i) + 7} y={b - a > 1 ? y(a) + gap / 2 : mid} dominantBaseline="central" className="fill-phase text-sm font-medium" paintOrder="stroke" stroke="var(--surface)" strokeWidth={4}>{HALF[g.power]}</text>}</>}
                                    {g.kind === "swap" && <><path d={`M${x(i)} ${y(a)}V${y(b)}`} className="stroke-ink" strokeWidth={2} />{[a, b].map((q) => <path key={q} d={`M${x(i) - 6} ${y(q) - 6}l12 12m0-12l-12 12`} className="stroke-ink" strokeWidth={2.4} strokeLinecap="round" />)}</>}
                                </g>
                            );
                        })}
                        <path d={`M${run} 0V${h}`} className="stroke-action" strokeWidth={2} />
                    </svg>
                )}
            </div>
        </section>
    );
}
