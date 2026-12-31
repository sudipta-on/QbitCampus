import { createContext, useContext, useState, type RefObject } from "react";
import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3 } from "three";
import type { Cover } from "./CryostatShell";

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
    /** How much of the outside is on, for machines that have one */
    cover?: Cover;
    /** Something smaller that is picked out, and how to pick it */
    piece?: string | null;
    onPiece?: (id: string | null) => void;
}

/** Seconds since the gate started, or null when nothing is running */
export const Clock = createContext<RefObject<number | null>>({ current: null });
export const useClock = () => useContext(Clock);
/** 0 before `a`, 1 after `b`, smooth between */
export const ease = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b);
/** Up at `a`, down at `b` */
export const between = (t: number | null, a: number, b: number, soft = 0.15) => (t === null ? 0 : ease(t, a, a + soft) * (1 - ease(t, b - soft, b)));

/** A bent pipe or cable through some points */
export const tube = (points: [number, number, number][], r: number) => new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 50, r, 12);

/** The laser under the mouse, or else the one picked in the list. Moving on to another part forgets both */
export function usePointed(named: boolean, piece: string | null): [lit: string | null, point: (id: string | null) => void] {
    const [at, setAt] = useState<{ id: string; piece: string | null; named: boolean } | null>(null);
    const pointed = at && at.piece === piece && at.named === named ? at.id : null;
    return [pointed ?? (named ? piece : null), (id) => setAt(id ? { id, piece, named } : null)];
}
