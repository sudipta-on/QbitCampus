import { useCallback, useEffect, useState } from "react";

/** How the composer's window is arranged. Remembered between visits. */
export interface View {
    gates: boolean;
    code: boolean;
    results: boolean;
    state: boolean;
    /** Phase discs at the end of each wire */
    disks: boolean;
    bits: boolean;
    /** Each classical bit on a line of its own. Usually a register is one line, however many bits it has */
    eachBit: boolean;
    /** The controls for stepping through the circuit */
    inspect: boolean;
    /** Gates as named rows instead of a grid */
    list: boolean;
    /** What the points of the Q-sphere are labelled with */
    sphereNames: boolean;
    spherePhases: boolean;
    /** What the circuit is called, also used for the files it is saved to */
    name: string;
    zoom: number;
    /** Height of the results, in pixels */
    height: number;
    /** Widths of the gates and code panels, in pixels */
    gatesWidth: number;
    codeWidth: number;
}
export const UNTITLED = "Untitled circuit";
const SAVED = "qbitcampus-composer-view";
/** "Bell pair" is saved as bell-pair.json; a circuit nobody has named keeps the plain names */
export const slugOf = (name: string) => (name.trim() === UNTITLED ? "" : name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, ""));
export const ZOOMS = [0.6, 0.75, 0.9, 1, 1.25, 1.5];
/** Fitting a long circuit can go below the usual steps */
export const SMALLEST = 0.15;
export const clampHeight = (px: number) => Math.round(Math.max(190, Math.min(innerHeight - 330, px)));
export const [GATES_W, CODE_W] = [304, 360];

function start(): View {
    const usual: View = { gates: true, code: innerWidth >= 1280, results: true, state: true, disks: true, bits: true, eachBit: false, inspect: false, list: false, sphereNames: true, spherePhases: false, name: UNTITLED, zoom: 1, height: clampHeight(innerHeight * 0.4), gatesWidth: GATES_W, codeWidth: CODE_W };
    try {
        const saved = JSON.parse(localStorage.getItem(SAVED) ?? "{}") as Partial<View>;
        for (const key of Object.keys(usual) as (keyof View)[]) if (typeof saved[key] === typeof usual[key]) Object.assign(usual, { [key]: saved[key] });
        if (!(usual.zoom >= SMALLEST && usual.zoom <= ZOOMS[ZOOMS.length - 1])) usual.zoom = 1;
        usual.name = usual.name.slice(0, 60);
        usual.height = clampHeight(usual.height);
        // Every visit starts with the whole circuit in sight: all its wires, and no step controls
        Object.assign(usual, { bits: true, inspect: false });
    } catch { /* nothing saved, or storage blocked */ }
    return usual;
}

export function useView() {
    const [view, setView] = useState(start);
    useEffect(() => {
        try { localStorage.setItem(SAVED, JSON.stringify(view)); } catch { /* storage blocked */ }
    }, [view]);
    const change = useCallback((next: Partial<View> | ((v: View) => Partial<View>)) => setView((v) => ({ ...v, ...(typeof next === "function" ? next(v) : next) })), []);
    const flip = useCallback((key: "gates" | "code" | "results" | "state" | "disks" | "bits" | "eachBit" | "inspect" | "list") => setView((v) => ({ ...v, [key]: !v[key] })), []);
    const zoomBy = useCallback((by: number) => setView((v) => ({ ...v, zoom: (by > 0 ? ZOOMS.find((z) => z > v.zoom) : ZOOMS.findLast((z) => z < v.zoom)) ?? v.zoom })), []);
    return { view, change, flip, zoomBy };
}
