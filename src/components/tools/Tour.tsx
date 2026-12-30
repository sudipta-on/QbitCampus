import { useEffect, useRef, useState } from "react";
import { GripHorizontal } from "lucide-react";
import Guide from "./Guide";

interface Props extends Omit<React.ComponentProps<typeof Guide>, "grip" | "className"> {
    /** Selectors of the buttons to light up, the one to press last. Several can show at once, such as a window's button and a button inside the window */
    press?: string[];
    /** Selector of whatever should stay in sight meanwhile. The window keeps off as much of it as it can */
    keep?: string;
    /** Stay in the page's flow, where a small screen has no room to float over */
    docked?: boolean;
}
interface Box { left: number; top: number; right: number; bottom: number }

const GAP = 12; // from the edges of the screen
const AWAY = 22; // from what it points at
const cover = (a: Box, b: Box) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
const grown = (b: Box, by: number): Box => ({ left: b.left - by, top: b.top - by, right: b.right + by, bottom: b.bottom + by });
/** The first match that can really be seen: not scrolled away, not under another window */
function seen(selector: string, own: HTMLElement) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (top && (el.contains(top) || own.contains(top))) return el;
    }
    return null;
}
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width);
const shown = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((e) => e.getClientRects().length)?.getBoundingClientRect();

/** Tries every side of the button and of its panel, and takes the spot that covers least and is nearest. */
function settle(w: number, h: number, buttons: Box[], part: Box | undefined, keep: Box[]) {
    const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const [low, right, bottom] = [Math.min(bar, innerHeight / 3) + 8, innerWidth - w - GAP, innerHeight - h - GAP];
    const goal = buttons.at(-1) ?? part;
    const spots: [number, number][] = [[GAP, low], [right, low], [GAP, bottom], [right, bottom]];
    for (const b of [...buttons, part]) if (b) for (const x of [b.left, b.right - w, (b.left + b.right - w) / 2]) {
        spots.push([x, b.bottom + AWAY], [x, b.top - h - AWAY]);
        for (let y = Math.min(b.top, b.bottom - h); y <= Math.max(b.top, b.bottom - h); y += 24) spots.push([b.right + AWAY, y], [b.left - w - AWAY, y]);
    }
    let best = { x: right, y: bottom, cost: Infinity };
    for (const [a, b] of spots) {
        const [x, y] = [Math.max(GAP, Math.min(right, a)), Math.max(GAP, Math.min(bottom, b))];
        const me = { left: x, top: y, right: x + w, bottom: y + h };
        let cost = y < low ? 250 + (low - y) * 3 : 0; // over the bar at the top only when there is no other room
        for (const one of buttons) if (cover(me, grown(one, 8))) cost += 6000;
        if (part) cost += (cover(me, part) / (w * h)) * 700;
        for (const one of keep) { const over = cover(me, one); if (over) cost += 60 + (over / (w * h)) * 900; }
        if (goal) cost += Math.hypot(Math.max(0, goal.left - me.right, me.left - goal.right), Math.max(0, goal.top - me.bottom, me.top - goal.bottom));
        if (cost < best.cost) best = { x, y, cost };
    }
    return best;
}

/** The tour in a small window that floats to whatever it is about, with a glow on the button to press. Drag it anywhere. */
export default function Tour({ press = [], keep, docked, ...guide }: Props) {
    const card = useRef<HTMLDivElement>(null);
    const glows = useRef<HTMLDivElement>(null);
    const thread = useRef<SVGPathElement>(null);
    const at = useRef({ x: 0, y: 0, placed: false });
    const grab = useRef<{ x: number; y: number } | null>(null);
    const moved = useRef(false); // by hand, so it stays there until the next stop
    const [held, setHeld] = useState(false);
    const { at: stop, did } = guide;
    const wanted = did ? "" : press.join("\n");

    const move = (x: number, y: number) => {
        const el = card.current!;
        at.current = { placed: true, x: Math.max(GAP, Math.min(innerWidth - el.offsetWidth - GAP, x)), y: Math.max(GAP, Math.min(innerHeight - el.offsetHeight - GAP, y)) };
        el.style.translate = `${at.current.x}px ${at.current.y}px`;
    };

    useEffect(() => { moved.current = false; }, [stop]);
    useEffect(() => {
        const selectors = wanted ? wanted.split("\n") : [];
        let frame = 0;
        let last = ""; // where things were a moment ago
        let still = 0; // for how many frames they have been there
        let done = "";
        let fetched = false;
        const tick = () => {
            frame = requestAnimationFrame(tick);
            const el = card.current!;
            const rings = [...glows.current!.children] as HTMLElement[];
            const boxes: Box[] = [];
            rings.forEach((ring, i) => {
                const target = selectors[i] ? seen(selectors[i], el) : null;
                ring.style.opacity = target ? "1" : "0";
                if (!target) return;
                const r = target.getBoundingClientRect();
                boxes.push(r);
                Object.assign(ring.style, { translate: `${r.left - 4}px ${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px`, borderRadius: `${Math.min(r.height / 2 + 4, (parseFloat(getComputedStyle(target).borderTopLeftRadius) || 6) + 4)}px` });
            });
            if (docked) { thread.current!.style.opacity = "0"; return; }
            const part = shown(".guided");
            const [w, h] = [el.offsetWidth, el.offsetHeight];
            const now = [w, h, innerWidth, innerHeight, ...[...boxes, ...(part ? [part] : [])].flatMap((b) => [b.left, b.top, b.right, b.bottom])].map(Math.round).join();
            still = now === last ? still + 1 : 0;
            last = now;
            // The button to press may be further down the page
            if (!fetched && still === 12 && selectors.length) {
                fetched = true;
                const far = document.querySelector<HTMLElement>(selectors.at(-1)!);
                const r = far?.getBoundingClientRect();
                if (r?.width && !seen(selectors.at(-1)!, el)) far!.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
            }
            // Wait for scrolling and opening panels to finish, then go there once. After the task is tried it stays where it is
            if (!moved.current && !grab.current && still >= 5 && now !== done && (!did || !at.current.placed)) {
                done = now;
                const to = settle(w, h, boxes, part, keep ? all(keep) : []);
                if (!at.current.placed) { el.style.transition = "none"; requestAnimationFrame(() => { el.style.transition = ""; el.style.opacity = ""; }); }
                move(to.x, to.y);
            } else if (at.current.placed && (at.current.y + h > innerHeight - 4 || at.current.x + w > innerWidth - 4)) move(at.current.x, at.current.y);

            // A thread from the window to the button
            const goal = boxes.at(-1);
            const me = el.getBoundingClientRect();
            const gap = goal ? Math.hypot(Math.max(0, goal.left - me.right, me.left - goal.right), Math.max(0, goal.top - me.bottom, me.top - goal.bottom)) : 0;
            thread.current!.style.opacity = goal && gap > 14 && at.current.placed ? "1" : "0";
            if (goal && gap > 14) {
                const [cx, cy] = [(goal.left + goal.right) / 2, (goal.top + goal.bottom) / 2];
                const [ax, ay] = [Math.max(me.left + 16, Math.min(me.right - 16, cx)), Math.max(me.top + 16, Math.min(me.bottom - 16, cy))];
                const flat = cx < me.left || cx > me.right;
                const from = flat && !(cy < me.top - 40 || cy > me.bottom + 40) ? [cx < me.left ? me.left : me.right, ay] : [ax, cy < me.top ? me.top : me.bottom];
                const to = [Math.max(goal.left - 4, Math.min(goal.right + 4, from[0])), Math.max(goal.top - 4, Math.min(goal.bottom + 4, from[1]))];
                const side = from[1] === ay;
                const mid = side ? [(from[0] + to[0]) / 2, from[1]] : [from[0], (from[1] + to[1]) / 2];
                thread.current!.setAttribute("d", `M${from.join(" ")}Q${mid.join(" ")} ${to.join(" ")}`);
            }
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [wanted, stop, did, docked, keep]);

    const grip = docked ? null : (
        <button
            aria-label="Move the tour" title="Drag to move, or use the arrow keys" className="-ml-2 flex size-8 shrink-0 cursor-[inherit] items-center justify-center rounded-md text-wire hover:text-muted"
            onKeyDown={(e) => {
                const by = { ArrowLeft: [-32, 0], ArrowRight: [32, 0], ArrowUp: [0, -32], ArrowDown: [0, 32] }[e.key];
                if (!by) return;
                e.preventDefault(); e.stopPropagation();
                moved.current = true;
                move(at.current.x + by[0], at.current.y + by[1]);
            }}
        ><GripHorizontal size={17} aria-hidden="true" /></button>
    );
    const drop = () => { grab.current = null; setHeld(false); };
    return (
        <>
            <div ref={glows} aria-hidden="true" className="contents">{press.map((_, i) => <div key={i} className="tour-glow" style={{ opacity: 0 }} />)}</div>
            <svg aria-hidden="true" className="pointer-events-none fixed inset-0 z-[59] size-full"><path ref={thread} className="tour-thread" style={{ opacity: 0 }} /></svg>
            <div
                ref={card} style={docked ? undefined : { opacity: 0 }}
                className={docked ? "z-20 mx-2 mt-2 shrink-0" : `tour-window fixed left-0 top-0 z-[60] w-[min(23rem,calc(100vw-1.5rem))] touch-none select-none ${held ? "cursor-grabbing !transition-none" : "cursor-grab"}`}
                onPointerDown={(e) => {
                    if (docked || e.button || (e.target as HTMLElement).closest("button:not([aria-label='Move the tour'])")) return;
                    grab.current = { x: e.clientX - at.current.x, y: e.clientY - at.current.y };
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setHeld(true);
                }}
                onPointerMove={(e) => { if (grab.current) { moved.current = true; move(e.clientX - grab.current.x, e.clientY - grab.current.y); } }}
                onPointerUp={drop} onPointerCancel={drop}
            >
                <Guide {...guide} grip={grip} className="rounded-xl border shadow-[0_18px_44px_-14px_rgb(10_20_40/0.45)]" />
            </div>
        </>
    );
}
