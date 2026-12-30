import { useCallback, useEffect, useState } from "react";
import { CYCLE } from "../../lib/power";

/** Seconds one cycle takes */
export const SPEEDS = [["slow", "½×", 16], ["usual", "1×", 8], ["fast", "2×", 4]] as const;
export type Speed = (typeof SPEEDS)[number][0];

/** The time every changing gate shares. It runs round and round for as long as there is one on the circuit. */
export function useClock(needed: boolean) {
    const [t, setT] = useState(0);
    const [on, setOn] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
    const [speed, setSpeed] = useState<Speed>("usual");
    const running = on && needed;
    useEffect(() => {
        if (!running) return;
        const rate = CYCLE / SPEEDS.find(([id]) => id === speed)![2];
        let last = performance.now();
        let frame = requestAnimationFrame(function step(now) {
            // 30 pictures a second look smooth and leave the page free for everything else
            if (now - last > 30) {
                const by = Math.min(0.25, (now - last) / 1000) * rate;
                last = now;
                setT((x) => (x + by) % CYCLE);
            }
            frame = requestAnimationFrame(step);
        });
        return () => cancelAnimationFrame(frame);
    }, [running, speed]);
    const toggle = useCallback(() => setOn((x) => !x), []);
    const pause = useCallback(() => setOn(false), []);
    const seek = useCallback((x: number) => { setOn(false); setT(x); }, []);
    return { t, running, speed, setSpeed, toggle, pause, seek };
}
export type Clock = ReturnType<typeof useClock>;
