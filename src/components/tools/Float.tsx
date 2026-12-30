import { useRef, useState } from "react";
import { ChevronDown, GripHorizontal, X } from "lucide-react";
import type { Spot } from "./useDesk";

interface Props { title: string; width: number; spot: Spot; onChange: (to: Partial<Spot>) => void; onRaise: () => void; /** The tour is about this one */ lit?: boolean; children: React.ReactNode }

const GAP = 12; // closest a window sits to the edge
const SNAP = 14; // and how near it has to come to be pulled there

/** A small window over the tool's stage. Drag it by its bar; double-press the bar to roll it up. */
export default function Float({ title, width, spot, onChange, onRaise, lit, children }: Props) {
    const box = useRef<HTMLElement>(null);
    const grab = useRef<{ x: number; y: number } | null>(null);
    const [held, setHeld] = useState(false);

    const move = (left: number, top: number) => {
        const stage = box.current!.offsetParent as HTMLElement;
        const { offsetWidth: w } = box.current!;
        const pull = (v: number, end: number) => { const x = Math.max(GAP, Math.min(end, v)); return x < GAP + SNAP ? GAP : x > end - SNAP ? end : x; };
        const x = pull(left, stage.clientWidth - w - GAP);
        const y = Math.max(GAP, Math.min(stage.clientHeight - 56, top));
        const right = x + w / 2 > stage.clientWidth / 2;
        onChange({ side: right ? "right" : "left", x: right ? stage.clientWidth - w - x : x, y: y < GAP + SNAP ? GAP : y });
    };
    const now = () => ({ left: box.current!.offsetLeft, top: box.current!.offsetTop });
    const small = "flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink";

    return (
        <section
            ref={box} aria-label={title} onPointerDownCapture={onRaise} onFocusCapture={onRaise}
            className={`float-window ${lit ? "guided" : ""} absolute flex flex-col overflow-hidden rounded-xl border bg-surface transition-shadow duration-200 ${held ? "shadow-[0_28px_56px_-20px_rgb(0_0_0/0.5)]" : "shadow-[0_12px_32px_-18px_rgb(0_0_0/0.45)]"}`}
            style={{ width, [spot.side]: spot.x, top: `min(${spot.y}px, calc(100% - 3.5rem))`, zIndex: 10 + spot.z, maxHeight: `calc(100% - ${spot.y + GAP}px)`, minHeight: "2.75rem" }}
        >
            <header
                className={`flex h-11 shrink-0 touch-none select-none items-center gap-1 pl-1 pr-1.5 ${held ? "cursor-grabbing" : "cursor-grab"} ${spot.folded ? "" : "border-b"}`}
                onPointerDown={(e) => {
                    if (e.button || (e.target as HTMLElement).closest("[data-act]")) return;
                    const at = now();
                    grab.current = { x: e.clientX - at.left, y: e.clientY - at.top };
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setHeld(true);
                }}
                onPointerMove={(e) => { if (grab.current) move(e.clientX - grab.current.x, e.clientY - grab.current.y); }}
                onPointerUp={() => { grab.current = null; setHeld(false); }} onPointerCancel={() => { grab.current = null; setHeld(false); }}
                onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest("[data-act]")) onChange({ folded: !spot.folded }); }}
            >
                <button
                    aria-label={`Move ${title}`} title="Drag to move, or use the arrow keys" className="flex size-8 cursor-[inherit] items-center justify-center rounded-md text-wire"
                    onKeyDown={(e) => {
                        const by = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
                        if (!by) return;
                        e.preventDefault();
                        const at = now();
                        // Past the pull of the edge, so a key press always gets away from it
                        const step = (from: number, d: number) => from + (from === GAP && d > 0 ? Math.max(d, SNAP + 2) : d);
                        move(step(at.left, by[0]), step(at.top, by[1]));
                    }}
                ><GripHorizontal size={17} aria-hidden="true" /></button>
                <h2 className="min-w-0 flex-1 truncate text-[1.0625rem]">{title}</h2>
                <button data-act className={small} aria-expanded={!spot.folded} aria-label={`${spot.folded ? "Unroll" : "Roll up"} ${title}`} title={spot.folded ? "Unroll" : "Roll up"} onClick={() => onChange({ folded: !spot.folded })}><ChevronDown size={17} className={`transition-transform duration-200 ${spot.folded ? "-rotate-90" : ""}`} /></button>
                <button data-act className={small} aria-label={`Close ${title}`} title="Close" onClick={() => onChange({ open: false })}><X size={17} /></button>
            </header>
            {!spot.folded && <div className="min-h-0 overflow-y-auto overscroll-contain p-4">{children}</div>}
        </section>
    );
}
