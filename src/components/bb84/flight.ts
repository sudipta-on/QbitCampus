import { angleOf, chanceOfZero, lights, matches, type Bit, type Round } from "../../lib/bb84";

/** Where things stand along the beam */
export const X = { laser: -5.1, alice: -3.8, eveIn: -0.75, eveOut: 0.75, bob: 2.9, cube: 4.1, end: 5.45 };
/** The two parts of Bob's answer: straight on for 0, towards the viewer for 1 */
export const ARM = X.end - X.cube;

/**
 * The materials on the bench. On the dark page each kind of instrument has its own, or they would all run together.
 * Blue, gold and red are kept for what they mean: 0, 1 and Eve.
 */
export const COLORS = {
    light: { table: "#d3d8df", edge: "#b4bbc5", hole: "#a7aeb9", body: "#3a4350", metal: "#8a94a2", glass: "#6b87ab", zero: "#0b57d0", one: "#d98f14", plain: "#7d8793", eve: "#b3261e", off: "#5c6673",
        laser: "#3a4350", wheel: "#3a4350", cube: "#6b87ab", counts: ["#3a4350", "#3a4350"], spy: "#3a4350" },
    dark: { table: "#34383e", edge: "#222529", hole: "#1b1d20", body: "#4d555f", metal: "#a7b0bb", glass: "#86a0c0", zero: "#3b8eea", one: "#d9a13b", plain: "#d5dae0", eve: "#f0705f", off: "#1f2327",
        laser: "#c9ced5", wheel: "#45998a", cube: "#b5e3f2", counts: ["#33598a", "#85653a"], spy: "#80473f" },
};

export type Part = "ready" | "flying" | "eve" | "onward" | "split" | "click";
export interface Wave { x: number; z: number; /** Degrees from level */ angle: number; /** 0 to 1 */ size: number; bit: Bit | null; turned?: boolean }
export interface Pose { part: Part; waves: Wave[]; click: Bit | null; eveSees: boolean }

const SPEED = 3; // units a second
const AIM = 0.65; // the wheels turn first
const HOLD = 0.7; // Eve at work

/** When each part of the flight begins, in seconds */
function times(r: Round) {
    const toEve = AIM + (X.eveIn - X.laser) / SPEED;
    const again = toEve + (r.eve ? HOLD : 0);
    const cube = again + (X.cube - (r.eve ? X.eveOut : X.eveIn)) / SPEED;
    const click = cube + ARM / SPEED;
    return { toEve, again, cube, click, over: click + 1.1 };
}
export const lasts = (r: Round) => times(r).over;

/** Everything the scene shows at one moment of a photon's flight. */
export function pose(r: Round, t: number): Pose {
    const at = times(r);
    const [first, second, third] = lights(r);
    const none = { click: null, eveSees: false };
    if (t < AIM) return { part: "ready", waves: [], ...none };
    /** Alice's wheel gives the light its angle; Bob's turns it back so that his basis lies level */
    const lit = (x: number): number => {
        if (x < X.alice) return 0;
        if (x > X.bob) return third - angleOf(0, r.bobBasis);
        if (r.eve && x < X.eveOut) return first;
        // A nudge from the channel happens over a stretch of it, not at a point
        const nudge = Math.max(0, Math.min(1, (x - 1.3) / 0.8));
        return second + (third - second) * nudge;
    };
    if (t < at.toEve || !r.eve && t < at.cube) {
        const x = X.laser + (t - AIM) * SPEED;
        return { part: x > X.eveOut ? "onward" : "flying", waves: [{ x, z: 0, angle: lit(x), size: 1, bit: x < X.alice ? null : r.bit, turned: r.knocked && x > 1.7 }], ...none };
    }
    if (t < at.again) return { part: "eve", waves: [], click: null, eveSees: true };
    if (t < at.cube) {
        const x = X.eveOut + (t - at.again) * SPEED;
        return { part: "onward", waves: [{ x, z: 0, angle: lit(x), size: 1, bit: r.eve!.bit, turned: r.knocked && x > 1.7 }], click: null, eveSees: true };
    }
    if (t < at.click) {
        // At the cube the light takes both ways at once, unless it swings exactly along one of them
        const on = (t - at.cube) * SPEED;
        const share = Math.cos(((third - angleOf(0, r.bobBasis)) * Math.PI) / 180) ** 2;
        const waves: Wave[] = [];
        if (share > 0.01) waves.push({ x: X.cube + on, z: 0, angle: 0, size: Math.sqrt(share), bit: 0 });
        if (share < 0.99) waves.push({ x: X.cube, z: on, angle: 90, size: Math.sqrt(1 - share), bit: 1 });
        return { part: "split", waves, click: null, eveSees: !!r.eve };
    }
    return { part: "click", waves: [], click: r.bobBit, eveSees: !!r.eve };
}

const NAMES: Record<number, string> = { 0: "level", 45: "at 45°", 90: "upright", 135: "at 135°" };
/** How far the photon on the bench has got. Shared by both views, so changing view doesn't start it over */
export interface Clock { id: number; t: number; part: Part | ""; over: boolean }
/** Moves the clock on, and says whether a new part began or the flight just ended. */
export function advance(k: Clock, r: Round, dt: number) {
    if (k.id !== r.id) Object.assign(k, { id: r.id, t: 0, part: "", over: false });
    k.t += dt;
    const now = pose(r, k.t);
    const moved = now.part !== k.part;
    const ended = !k.over && k.t >= lasts(r);
    k.part = now.part;
    if (ended) k.over = true;
    return { pose: now, moved, ended };
}

/** The moment in one sentence, for the line above the bench */
export function tell(r: Round, part: Part): string {
    const swing = NAMES[angleOf(r.bit, r.basis)];
    switch (part) {
        case "ready": return `Alice picks bit ${r.bit} and the ${r.basis} basis.`;
        case "flying": return `She sends one photon whose light swings ${swing}.`;
        case "eve": return r.eve!.basis === r.basis ? `Eve measures it in the ${r.eve!.basis} basis. A lucky guess: she reads ${r.eve!.bit} and leaves no trace.` : `Eve measures it in the ${r.eve!.basis} basis, the wrong one. She gets ${r.eve!.bit} by chance, and the photon is changed for good.`;
        case "onward": return r.eve ? `Eve sends on a copy of what she saw, swinging ${NAMES[angleOf(r.eve.bit, r.eve.basis)]}.` : r.knocked ? "The channel gives the photon a knock on the way." : "It reaches Bob untouched.";
        case "split": {
            // What counts at the cube is the light that gets there, which may be Eve's
            const share = chanceOfZero(lights(r)[2], r.bobBasis);
            return share > 0.01 && share < 0.99 ? `Bob measures in the ${r.bobBasis} basis. This light fits neither way, so it takes both, and only a detector decides.` : `Bob measures in the ${r.bobBasis} basis. This light fits it, so it can only go one way.`;
        }
        case "click": return matches(r)
            ? r.bit === r.bobBit ? `Detector ${r.bobBit} clicks. Same basis, same bit: this one can join the key.` : `Detector ${r.bobBit} clicks. Same basis but a different bit: an error.`
            : `Detector ${r.bobBit} clicks. Alice used the other basis, so this one will be thrown away.`;
    }
}
