import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

const ROUND = 2 * Math.PI * 25;
const point = (turn: number) => `${28 + 25 * Math.sin(turn * 2 * Math.PI)} ${28 - 25 * Math.cos(turn * 2 * Math.PI)}`;

/** How far a notebook has been read: its number of parts, the part being read, and the share of the text */
interface Reading { parts: number; at: number; read: number }

/** The ring of a notebook: one piece per part, and an electron that jumps on as each part begins */
function Orbit({ parts, at }: Reading) {
    const gap = parts > 1 ? Math.min(0.022, 0.3 / parts) : 0;
    return (
        <>
            <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="absolute inset-0">
                {Array.from({ length: parts }, (_, i) => (
                    <path key={i} d={`M${point((i + gap * parts / 2) / parts)}A25 25 0 ${parts === 1 ? 1 : 0} 1 ${point((i + 1 - gap * parts / 2) / parts - (parts === 1 ? 0.001 : 0))}`} strokeWidth="3" className="transition-[stroke] duration-300" stroke={i <= at ? "currentColor" : "var(--line)"} />
                ))}
            </svg>
            <span aria-hidden="true" className="to-top-orbit absolute inset-0"><span className="to-top-electron absolute inset-0" style={{ rotate: `${((at + 1) / parts) * 360}deg` }} /></span>
        </>
    );
}

/**
 * Back to the top. The ring fills as the page is read; pressed, the arrow takes off and the ring empties on the way up.
 * On a notebook it also counts the parts, and shows the share read while the page moves.
 */
export default function ToTop({ reading }: { reading?: Reading }) {
    const reduced = useReducedMotion();
    const ring = useRef<SVGCircleElement>(null);
    const started = useRef(0);
    const [shown, setShown] = useState(false);
    const [moving, setMoving] = useState(false);
    const [flying, setFlying] = useState(false);
    useEffect(() => {
        let frame = 0, landing = 0, resting = 0;
        const read = () => {
            frame = 0;
            const long = document.documentElement.scrollHeight - innerHeight;
            // A notebook has its own ring, and none is left when the page was closed while a frame was waiting
            if (ring.current) ring.current.style.strokeDashoffset = String(ROUND * (1 - Math.min(1, scrollY / Math.max(1, long))));
            setShown(scrollY > innerHeight * 0.8);
            // A short climb still shows the whole take-off
            if (scrollY < 4) { clearTimeout(landing); landing = setTimeout(() => setFlying(false), Math.max(0, started.current + 700 - performance.now())); }
        };
        const onScroll = () => {
            frame ||= requestAnimationFrame(read);
            setMoving(true); clearTimeout(resting); resting = setTimeout(() => setMoving(false), 700);
        };
        read();
        addEventListener("scroll", onScroll, { passive: true });
        addEventListener("resize", onScroll);
        // A hand on the page stops the climb, so the arrow comes back
        const stop = () => setFlying(false);
        addEventListener("wheel", stop, { passive: true });
        addEventListener("touchmove", stop, { passive: true });
        return () => {
            cancelAnimationFrame(frame); clearTimeout(landing); clearTimeout(resting);
            removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll);
            removeEventListener("wheel", stop); removeEventListener("touchmove", stop);
        };
    }, []);
    const climb = () => {
        started.current = performance.now();
        setFlying(!reduced);
        // The button is about to go, so the keyboard starts again from the top too
        document.getElementById("main")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    };
    return (
        <button
            onClick={climb} aria-label="Back to the top" title="Back to the top" data-flying={flying || undefined} data-count={(reading && moving && !flying) || undefined} inert={!shown && !flying}
            className={`to-top fixed right-4 z-30 size-14 rounded-full text-action md:right-7 ${reading ? "max-lg:bottom-[calc(var(--safe-b)+5rem)] lg:bottom-7" : "max-md:bottom-[calc(var(--tabbar)+1rem)] md:bottom-7"} ${shown || flying ? "" : "to-top-away"}`}
        >
            {reading ? <Orbit {...reading} /> : <svg viewBox="0 0 56 56" fill="none" aria-hidden="true" className="absolute inset-0 -rotate-90">
                <circle cx="28" cy="28" r="25" stroke="var(--line)" strokeWidth="3" />
                <circle ref={ring} cx="28" cy="28" r="25" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={ROUND} strokeDashoffset={ROUND} />
            </svg>}
            <span aria-hidden="true" className="to-top-arrows absolute inset-[7px] overflow-hidden rounded-full">
                {[0, 1].map((i) => <svg key={i} viewBox="0 0 42 42" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="to-top-arrow absolute inset-0"><path d="M21 30V13M14 19.5L21 12.5L28 19.5" /></svg>)}
            </span>
            {reading && <span aria-hidden="true" className="to-top-count absolute inset-0 flex items-center justify-center text-sm font-semibold tabular-nums text-ink">{Math.round(reading.read * 100)}%</span>}
            {[-9, 0, 9].map((x, i) => <span key={x} aria-hidden="true" className="to-top-spark" style={{ left: `calc(50% + ${x - 1}px)`, animationDelay: `${i * 90}ms` }} />)}
        </button>
    );
}
