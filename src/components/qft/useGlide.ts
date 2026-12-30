import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import type { State } from "../../lib/qft";

/** Moves smoothly to a number whenever it changes, from wherever it is by then */
export function useGlide(goal: number, seconds: number) {
    const still = useReducedMotion();
    const [value, setValue] = useState(goal);
    const now = useRef(goal);
    useEffect(() => {
        const from = now.current;
        if (from === goal) return;
        let frame = 0, start = 0;
        const tick = (time: number) => {
            start ||= time;
            const t = still ? 1 : Math.min(1, (time - start) / 1000 / seconds);
            now.current = t === 1 ? goal : from + (goal - from) * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
            setValue(now.current);
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [goal, seconds, still]);
    return value;
}

/** The arrows of one state growing and turning into the next, in a straight line for each */
export function useMorph(goal: State, seconds: number): State {
    const still = useReducedMotion();
    const [shown, setShown] = useState(goal);
    const now = useRef(goal);
    const key = goal.map((a) => a.map((x) => x.toFixed(6))).join();
    useEffect(() => {
        const to = key.split(",").reduce<State>((all, x, i) => { if (i % 2) all[all.length - 1][1] = Number(x); else all.push([Number(x), 0]); return all; }, []);
        const from = now.current;
        let frame = 0, start = 0;
        const tick = (time: number) => {
            start ||= time;
            const t = still || from.length !== to.length ? 1 : Math.min(1, (time - start) / 1000 / seconds);
            const e = 1 - (1 - t) ** 3;
            now.current = to.map(([a, b], j) => (t === 1 ? [a, b] : [from[j][0] + (a - from[j][0]) * e, from[j][1] + (b - from[j][1]) * e]));
            setShown(now.current);
            if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [key, seconds, still]);
    return shown.length === goal.length ? shown : goal;
}
