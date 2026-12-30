import { createContext, useContext, type RefObject } from "react";
import { MathUtils } from "three";

/** What the page gives every model but IBM's refrigerator */
export interface BenchModel {
    selected: string | null;
    onSelect: (id: string) => void;
    parts: { id: string; name: string }[];
    /** Goes up each time a gate is asked for */
    run: number;
    /** Which step of the gate is showing, or null once it is over */
    onStep: (step: number | null) => void;
    dark: boolean;
    reduced: boolean;
}

/** Seconds since the gate started, or null when nothing is running */
export const Clock = createContext<RefObject<number | null>>({ current: null });
export const useClock = () => useContext(Clock);
/** 0 before `a`, 1 after `b`, smooth between */
export const ease = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b);
/** Up at `a`, down at `b` */
export const between = (t: number | null, a: number, b: number, soft = 0.15) => (t === null ? 0 : ease(t, a, a + soft) * (1 - ease(t, b - soft, b)));
