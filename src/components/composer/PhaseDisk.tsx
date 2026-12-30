import { useId, useState } from "react";
import { createPortal } from "react-dom";
import Ket from "../common/Ket";
import type { Readout } from "../../lib/engine";
import { turnOf } from "../../lib/phase";

export interface Probe { r: Readout; linked: boolean }

/** Blue rises with the chance of 1. The hand points along the phase and shrinks as superposition is lost. */
export default function PhaseDisk({ q, r, linked, className = "size-10" }: Probe & { q: number; className?: string }) {
    const hand = `M0 0L${(11 * r.coherence * Math.cos(r.phase)).toFixed(2)} ${(-11 * r.coherence * Math.sin(r.phase)).toFixed(2)}`;
    const id = useId();
    const text = `Qubit ${q}: ${Math.round(r.one * 100)}% chance of 1${r.coherence > 0.01 ? `, phase ${turnOf(r.phase)} degrees` : ""}${linked ? ", entangled" : ""}`;
    return (
        <svg viewBox="-16 -16 32 32" className={className} role="img" aria-label={text}>
            <clipPath id={id}><circle r="12.5" /></clipPath>
            <circle r="12.5" fill="var(--surface)" />
            <rect x="-13" y={13 - 26 * r.one} width="26" height="27" fill="var(--action)" clipPath={`url(#${id})`} className="transition-all duration-300" />
            <circle r="13" fill="none" stroke="var(--ink)" strokeWidth={linked ? 3 : 1.4} />
            {r.coherence > 0.01 && <g strokeLinecap="round"><path d={hand} stroke="var(--surface)" strokeWidth="5" /><path d={hand} stroke="var(--ink)" strokeWidth="2.4" /></g>}
        </svg>
    );
}

const percent = (p: number) => `${Math.round(p * 1000) / 10}%`;
const CARD_W = 236;
const CARD_H = 190;

/** What hovering a disc says: the odds and amplitudes of its qubit, and its phase */
function Details({ name, r, linked, box }: Probe & { name: string; box: DOMRect }) {
    // Only a qubit in a definite state of its own has amplitudes. Entangled or relaxed ones don't
    const pure = r.coherence ** 2 + (1 - 2 * r.one) ** 2 > 0.998;
    const left = box.left - CARD_W - 8 > 8 ? box.left - CARD_W - 8 : Math.min(box.right + 8, innerWidth - CARD_W - 8);
    const top = Math.max(8, Math.min(box.top + box.height / 2 - CARD_H / 2, innerHeight - CARD_H - 8));
    const row = (value: 0 | 1, p: number) => (
        <tr><th scope="row" className="py-0.5 text-left font-normal"><Ket>{String(value)}</Ket></th><td className="text-right">{percent(p)}</td><td className="text-right font-semibold">{pure ? Math.sqrt(p).toFixed(3) : "–"}</td></tr>
    );
    return createPortal(
        <div role="tooltip" className="pointer-events-none fixed z-50 rounded-md border bg-surface p-3 text-sm text-ink shadow-lg" style={{ left, top, width: CARD_W }}>
            <p className="text-base font-semibold">{name}</p>
            <table className="mt-1 w-full tabular-nums">
                <thead className="text-muted"><tr><th scope="col" className="text-left font-normal">State</th><th scope="col" className="text-right font-normal">Chance</th><th scope="col" className="text-right font-normal">Amplitude</th></tr></thead>
                <tbody>{row(0, 1 - r.one)}{row(1, r.one)}</tbody>
            </table>
            <p className="mt-1.5 flex justify-between border-t pt-1.5"><span className="text-muted">Phase</span> <b className="font-semibold tabular-nums">{r.coherence > 0.01 ? `${turnOf(r.phase)}°` : "None"}</b></p>
            <p className="mt-0.5 text-muted">{linked ? "Entangled, so it has no amplitudes of its own." : pure ? "Not entangled." : "A mixture, so it has no amplitudes of its own."}</p>
        </div>,
        document.body,
    );
}

/** A disc that explains itself under the pointer, or when focused or tapped if nothing else handles that */
export function StudyDisk({ name, focusable = false, ...disc }: Probe & { q: number; name: string; focusable?: boolean; className?: string }) {
    const [box, setBox] = useState<DOMRect | null>(null);
    const show = (e: React.SyntheticEvent) => setBox(e.currentTarget.getBoundingClientRect());
    const hide = () => setBox(null);
    return (
        <span
            className="flex rounded-full bg-surface outline-offset-2" tabIndex={focusable ? 0 : undefined}
            onPointerEnter={(e) => { if (e.pointerType === "mouse" && !e.buttons) show(e); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") hide(); }} onPointerDown={(e) => { if (e.pointerType === "mouse") hide(); }}
            {...(focusable && { onFocus: show, onBlur: hide, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Escape") hide(); } })}
        >
            <PhaseDisk {...disc} />
            {box && <Details name={name} r={disc.r} linked={disc.linked} box={box} />}
        </span>
    );
}
