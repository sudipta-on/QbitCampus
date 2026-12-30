import { chance, long, type State } from "../../lib/qft";

export const COLORS = {
    light: { table: "#d3d8df", edge: "#b4bbc5", metal: "#8a94a2", ring: "#8494aa", glass: "#6b87ab", arrow: "#0b57d0", coil: "#7da7ea", sum: "#d98f14", hit: "#d98f14", foot: "#3a4350" },
    dark: { table: "#34383e", edge: "#222529", metal: "#a7b0bb", ring: "#76849a", glass: "#86a0c0", arrow: "#4a9af0", coil: "#3f6ea8", sum: "#e0a83f", hit: "#e0a83f", foot: "#59636f" },
};
export type View = "side" | "front" | "end";

/** How long each arrow is drawn, from 0 to 1. Within one picture they compare fairly; the whole set shrinks a little as the state spreads out. */
export function lengths(state: State) {
    const most = Math.max(1e-9, ...state.map(long));
    return state.map((a) => (long(a) / most) * most ** 0.25);
}

/** Up is a direction of 0, and it grows anticlockwise, as seen from the far end of the rod */
export const tip = (length: number, turn: number): [number, number] => [-length * Math.sin(turn), -length * Math.cos(turn)];

export const percent = (p: number) => { const x = p * 100; return `${x > 0.05 && x < 99.95 && Math.abs(x - Math.round(x)) > 0.05 ? x.toFixed(1) : Math.round(x)}%`; };
export const shares = (state: State) => state.map(chance);
