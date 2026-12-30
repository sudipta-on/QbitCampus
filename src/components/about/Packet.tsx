import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const LINES = 14;
const POINTS = 130;
/** Waves of slightly different pitch, in step at one place and nowhere else: a wave packet */
function draw(k: number, middle: number, width: number, time: number) {
    let d = "";
    for (let i = 0; i <= POINTS; i++) {
        const x = i / POINTS;
        const height = Math.exp(-(((x - middle) / width) ** 2)) * 150 * Math.cos(k * 0.21);
        d += `${i ? "L" : "M"}${(x * 1200).toFixed(0)} ${(200 - height * Math.sin((x - middle) * (38 + k * 1.1) - time)).toFixed(1)}`;
    }
    return d;
}

/** A bell curve of a given spread. Its area stays the same, as chances always add up to one */
function Bell({ spread, name }: { spread: number; name: string }) {
    const d = Array.from({ length: 61 }, (_, i) => `${i ? "L" : "M"}${i * 2} ${(46 - (15 / spread) * Math.exp(-(((i - 30) / 30 / (0.34 * spread)) ** 2))).toFixed(1)}`).join("");
    return (
        <figure className="min-w-0">
            <svg viewBox="0 0 120 48" preserveAspectRatio="none" className="h-14 w-full md:h-16" aria-hidden="true"><path d={`${d}V47H0Z`} fill="#fff" fillOpacity="0.22" /><path d={d} fill="none" stroke="#fff" strokeWidth="1.8" vectorEffect="non-scaling-stroke" /></svg>
            <figcaption className="mt-1 border-t border-white/35 pt-1.5 text-base text-white/90">{name}</figcaption>
        </figure>
    );
}

/** The page's opening picture, and its first lesson: squeeze a wave packet and its momentum spreads out. */
export default function Packet({ children }: { children: React.ReactNode }) {
    const reduced = useReducedMotion();
    const box = useRef<HTMLElement>(null);
    const lines = useRef<SVGGElement>(null);
    const [size, setSize] = useState(1);
    const goal = useRef({ middle: 0.62, size: 1 });
    const wake = useRef(() => {});
    useEffect(() => { goal.current.size = size; wake.current(); }, [size]);

    useEffect(() => {
        const now = { middle: 0.62, size: 1, time: 0 };
        let [frame, last, seen] = [0, 0, false];
        const tick = (at: number) => {
            const dt = last ? Math.min((at - last) / 1000, 0.05) : 0;
            last = at;
            const pull = reduced ? 1 : 1 - Math.exp(-dt * 5);
            now.middle += (goal.current.middle - now.middle) * pull;
            now.size += (goal.current.size - now.size) * pull;
            now.time += dt * 1.6;
            [...lines.current!.children].forEach((path, k) => path.setAttribute("d", draw(k, now.middle, 0.2 * now.size, reduced ? 0 : now.time)));
            frame = seen && !reduced ? requestAnimationFrame(tick) : 0;
        };
        wake.current = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };
        const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake.current(); });
        watch.observe(box.current!);
        return () => { watch.disconnect(); cancelAnimationFrame(frame); wake.current = () => {}; };
    }, [reduced]);

    return (
        <section
            ref={box} className="dark cover cover-0 relative isolate overflow-hidden rounded-3xl px-6 pb-6 pt-10 text-white md:px-14 md:pb-10 md:pt-16"
            onPointerMove={(e) => {
                if (e.pointerType !== "mouse") return;
                const { left, width } = e.currentTarget.getBoundingClientRect();
                goal.current.middle = Math.max(0.12, Math.min(0.88, (e.clientX - left) / width));
                wake.current();
            }}
            onPointerLeave={() => { goal.current.middle = 0.62; wake.current(); }}
        >
            {children}
            <svg viewBox="0 0 1200 400" preserveAspectRatio="none" className="-mx-6 h-52 w-[calc(100%+3rem)] md:-mx-14 md:h-72 md:w-[calc(100%+7rem)]" fill="none" stroke="#fff" aria-hidden="true">
                <g ref={lines}>{Array.from({ length: LINES }, (_, k) => <path key={k} d={draw(k, 0.62, 0.2, 0)} strokeOpacity={0.55 - k * 0.033} strokeWidth="1.4" vectorEffect="non-scaling-stroke" />)}</g>
            </svg>
            <div className="grid gap-x-10 gap-y-5 md:grid-cols-[1.25fr_1fr] md:items-end">
                <label className="block max-w-lg text-lg font-medium">
                    Squeeze this wave
                    <input type="range" min={0} max={1} step={0.01} value={(1.6 - size) / 1.15} onChange={(e) => setSize(1.6 - 1.15 * Number(e.target.value))} className="range block w-full rounded-full outline-offset-[-7px] [--action:#fff] [--wire:rgb(255_255_255/0.45)]" aria-valuetext={size < 0.8 ? "Narrow in position, wide in momentum" : size > 1.25 ? "Wide in position, narrow in momentum" : "Even"} />
                    <span className="block text-base font-normal text-white/90">Pin down where a particle is, and you know less about how it moves. No instrument can beat this: it is Heisenberg’s uncertainty principle.</span>
                </label>
                <div className="grid grid-cols-2 gap-5"><Bell name="Position" spread={size} /><Bell name="Momentum" spread={1 / size} /></div>
            </div>
        </section>
    );
}
