import { useRef, useState } from "react";
import { angleText, parseAngle } from "../../lib/composer";

const STEP = 1 / 12; // 15 degrees
const QUICK = [-0.5, 0.25, 0.5, 1];

/** With π it is radians, pi/3. A plain number is degrees, 40 or 40°. Anything ending in rad is radians too. Gives a multiple of π */
function typedAngle(text: string): number | null {
    const t = text.trim().toLowerCase();
    if (/^[+\-−]?\s*(\d+\.?\d*|\.\d+)$/.test(t)) return parseAngle(`${t.replace("−", "-").replace(/(^|[+-])\./, "$10.")}°`);
    return parseAngle(t.replace("−", "-").replace(/\s*rad(ians?)?$/, "").replace(/\s*degrees?$/, "°"));
}
/** Fractions of π as they are, anything else in degrees, so what is shown can always be typed back */
const shownAngle = (x: number) => { const text = angleText(x); return text === "0" || text.includes("π") ? text : `${Number((x * 180).toFixed(2))}°`; };

interface Props { name: string; value: number; onChange: (x: number) => void }

/** Turn the knob, type an angle such as 2pi/3 or 40, or press a common one. */
export default function AngleDial({ name, value, onChange }: Props) {
    const knob = useRef<SVGSVGElement>(null);
    const [draft, setDraft] = useState<string | null>(null);
    const typed = draft === null ? value : typedAngle(draft);
    const bad = typed === null && !!draft?.trim();
    // The box shows one unit, and beside it is the same angle in the other
    const inDegrees = !/π|pi|rad/i.test(draft ?? shownAngle(value));
    const other = typed === null ? "" : !typed ? "0°" : inDegrees ? `${Number((typed * Math.PI).toFixed(3))} rad` : `${Math.round(typed * 1800) / 10}°`;
    const a = value * Math.PI;
    const wrapped = Math.atan2(Math.sin(a), Math.cos(a));

    const turn = (e: React.PointerEvent) => {
        if (!knob.current?.hasPointerCapture(e.pointerId)) return;
        const box = knob.current.getBoundingClientRect();
        const x = Math.atan2(box.y + box.height / 2 - e.clientY, e.clientX - box.x - box.width / 2) / Math.PI;
        onChange(e.shiftKey ? Math.round(x * 180) / 180 : Math.round(x / STEP) * STEP);
    };
    const commit = () => {
        const x = draft === null ? null : typedAngle(draft);
        if (x !== null) onChange(x);
        setDraft(null);
    };

    return (
        <div className="flex items-center gap-3">
            <svg
                ref={knob} viewBox="-30 -30 60 60" className="size-16 shrink-0 cursor-grab touch-none rounded-full active:cursor-grabbing"
                role="slider" tabIndex={0} aria-label={`Angle ${name}`} aria-valuemin={-180} aria-valuemax={180} aria-valuenow={Math.round(value * 180)} aria-valuetext={angleText(value)}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); turn(e); }} onPointerMove={turn}
                onKeyDown={(e) => {
                    const by = { ArrowUp: STEP, ArrowRight: STEP, ArrowDown: -STEP, ArrowLeft: -STEP }[e.key];
                    if (by) { e.preventDefault(); onChange(Math.max(-2, Math.min(2, Math.round((value + by) * 180) / 180))); }
                }}
            >
                <circle r="26" fill="var(--sunken)" stroke="var(--wire)" strokeWidth="1.5" />
                {Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${i % 6 ? 23 : 20} 0H26`} stroke="var(--wire)" strokeWidth="1.3" transform={`rotate(${i * 15})`} />)}
                <path d={`M0 0L18 0A18 18 0 ${Math.abs(wrapped) > Math.PI / 2 && Math.abs(wrapped) > Math.PI ? 1 : 0} ${wrapped > 0 ? 0 : 1} ${(18 * Math.cos(wrapped)).toFixed(2)} ${(-18 * Math.sin(wrapped)).toFixed(2)}Z`} fill="var(--phase)" fillOpacity="0.22" />
                <path d={`M0 0L${(24 * Math.cos(a)).toFixed(2)} ${(-24 * Math.sin(a)).toFixed(2)}`} stroke="var(--phase)" strokeWidth="3.2" strokeLinecap="round" />
                <circle r="3.5" fill="var(--phase)" />
            </svg>
            <div>
                <label className="flex items-center gap-2 text-base">
                    <span className="w-3 font-medium">{name}</span>
                    <input
                        value={draft ?? shownAngle(value)} onChange={(e) => setDraft(e.target.value)} onFocus={(e) => e.target.select()} onBlur={commit}
                        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setDraft(null); e.stopPropagation(); }}
                        aria-invalid={bad} title="With π it is in radians, a plain number is in degrees" placeholder="45 or π/4" autoCapitalize="off" spellCheck={false} autoComplete="off"
                        className={`h-9 w-22 rounded-md max-lg:h-10 border bg-surface px-2 tabular-nums ${bad ? "border-danger" : ""}`}
                    />
                    <span aria-live="polite" className={`min-w-10 whitespace-nowrap text-sm tabular-nums ${bad ? "text-danger" : "text-muted"}`}>{bad ? "Not an angle" : other}</span>
                </label>
                <div className="mt-1 flex">
                    {QUICK.map((x) => (
                        <button key={x} onClick={() => onChange(x)} className={`h-8 min-w-9 rounded-md px-1 text-sm ${Math.abs(x - value) < 1e-9 ? "bg-tint font-semibold text-action" : "text-muted hover:bg-sunken hover:text-ink"}`}>{angleText(x)}</button>
                    ))}
                </div>
            </div>
        </div>
    );
}
