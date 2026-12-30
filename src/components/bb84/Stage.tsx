import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Bench from "./Bench";
import Plan from "./Plan";
import { INSTRUMENTS, type Instrument } from "./instruments";

type Shared = Omit<React.ComponentProps<typeof Plan>, "pointed" | "onPoint">;
type Props = Shared & Pick<React.ComponentProps<typeof Bench>, "view" | "onGrab"> & { flat: boolean };

/** The bench in 2D or 3D, with a card that names whatever is pointed at or tapped. */
export default function Stage({ flat, view, onGrab, ...shared }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const card = useRef<HTMLDivElement>(null);
    const at = useRef({ x: 0, y: 0, touch: false });
    const [pointed, setPointed] = useState<Instrument | null>(null);
    const found = pointed && (shared.tapped || !pointed.startsWith("eve")) ? INSTRUMENTS[pointed] : null;

    /** Beside the mouse, or above a finger, and never past the edge */
    const place = useCallback(() => {
        const [el, room] = [card.current, box.current];
        if (!el || !room) return;
        const { x, y, touch } = at.current;
        const [w, h, gap] = [el.offsetWidth, el.offsetHeight, 18];
        const left = touch ? x - w / 2 : x + gap + w > room.clientWidth - 8 ? x - gap - w : x + gap;
        const top = touch ? (y - h - 28 < 8 ? y + 28 : y - h - 28) : y + gap + h > room.clientHeight - 8 ? y - gap - h : y + gap;
        el.style.translate = `${Math.max(8, Math.min(room.clientWidth - w - 8, left))}px ${Math.max(8, Math.min(room.clientHeight - h - 8, top))}px`;
    }, []);
    useLayoutEffect(place, [pointed, place]);
    useEffect(() => {
        if (!pointed || !at.current.touch) return;
        const timer = setTimeout(() => setPointed(null), 6000);
        return () => clearTimeout(timer);
    }, [pointed]);

    const track = (e: React.PointerEvent) => {
        const edge = box.current!.getBoundingClientRect();
        at.current = { x: e.clientX - edge.left, y: e.clientY - edge.top, touch: e.pointerType === "touch" };
        place();
    };
    return (
        <div ref={box} className={`absolute inset-0 isolate ${found ? "cursor-help" : ""}`} onPointerMoveCapture={track}
            onPointerDownCapture={(e) => { track(e); setPointed(null); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setPointed(null); }}>
            {flat ? <Plan {...shared} pointed={pointed} onPoint={setPointed} /> : <Bench {...shared} view={view} onGrab={onGrab} pointed={pointed} onPoint={setPointed} />}
            {found && (
                <div ref={card} role="status" className="pointer-events-none absolute left-0 top-0 z-10 w-max max-w-[min(17rem,calc(100%-1rem))] rounded-xl border bg-surface px-3.5 py-2.5 shadow-[0_12px_32px_-10px_rgb(10_20_40/0.4)]">
                    <div key={pointed} className="instrument">
                        <p className="flex items-baseline justify-between gap-4"><b className="text-base font-semibold">{found.name}</b>{found.whose && <span className={`text-sm ${found.whose === "Eve" ? "text-danger" : "text-action"}`}>{found.whose}</span>}</p>
                        <p className="mt-0.5 text-sm leading-5 text-muted">{found.does}</p>
                    </div>
                </div>
            )}
        </div>
    );
}
