import { useSyncExternalStore } from "react";

/**
 * Filling an array of light tweezers by hand. Atoms drift in, light slows them into a cloud, the
 * tweezers pick some up, and a flash knocks them out two by two, so each spot keeps one or none.
 * About half the spots end up filled, as in real machines, and the gaps are closed by moving atoms.
 * Lengths are in the 3D model's units, from the middle of the grid; y is up.
 */
type V3 = [number, number, number];
export const [COLS, ROWS, GAP] = [8, 6, 0.3];
export const SITES = COLS * ROWS;
export const siteAt = (i: number): V3 => [((i % COLS) - (COLS - 1) / 2) * GAP, 0, (Math.floor(i / COLS) - (ROWS - 1) / 2) * GAP];
/** The block to fill: four by four, in the middle */
export const inBlock = (i: number) => i % COLS >= 2 && i % COLS <= 5 && Math.floor(i / COLS) >= 1 && Math.floor(i / COLS) <= 4;
const BLOCK = Array.from({ length: SITES }, (_, i) => i).filter(inBlock);
export const NEED = BLOCK.length;
/** Where atoms come in, from the chamber behind */
const DOOR: V3 = [0, 0, -1.3];
const CLOUD = 150;

export interface Atom { p: V3; v: V3; site: number | null; /** Knocked out, on its way to the wall */ out: boolean }
export const cloud: { atoms: Atom[]; flash: number } = { atoms: [], flash: 0 };

export type Stage = "full" | "loading" | "sorting";
export interface Load { stage: Stage; cool: boolean; hold: boolean; /** Enough atoms to go on to the next thing */ ready: boolean; count: number; filled: number; held: number | null; moves: number; busy: boolean }
let load: Load = { stage: "full", cool: false, hold: true, ready: false, count: SITES, filled: NEED, held: null, moves: 0, busy: false };
const heard = new Set<() => void>();
const say = (change: Partial<Load>) => {
    if (Object.entries(change).every(([k, v]) => load[k as keyof Load] === v)) return;
    load = { ...load, ...change };
    heard.forEach((f) => f());
};
export const useLoad = () => useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => load, () => load);
export const loadNow = () => load;

const spread = (s: number) => (Math.random() + Math.random() + Math.random() - 1.5) * s;
const taken = () => new Map(cloud.atoms.flatMap((a) => (a.site === null ? [] : [[a.site, a] as const])));
const counted = () => { const t = taken(); return { count: t.size, filled: BLOCK.filter((i) => t.has(i)).length }; };
let queue: [from: number, to: number][] = [];
let pause = 0;

export function fillGrid() {
    queue = [];
    Object.assign(cloud, { atoms: Array.from({ length: SITES }, (_, i): Atom => ({ p: siteAt(i), v: [0, 0, 0], site: i, out: false })), flash: 0 });
    say({ stage: "full", cool: false, hold: true, ready: false, count: SITES, filled: NEED, held: null, moves: 0, busy: false });
}
export function startLoading() {
    queue = [];
    Object.assign(cloud, { atoms: [], flash: 0 });
    say({ stage: "loading", cool: false, hold: false, ready: false, count: 0, filled: 0, held: null, moves: 0, busy: false });
}
const scatter = (a: Atom, speed: number) => { a.site = null; a.out = true; const turn = Math.random() * Math.PI * 2; const up = Math.random() * 1.6 - 0.8; const flat = Math.sqrt(1 - up * up); a.v = [Math.cos(turn) * flat * speed, up * speed, Math.sin(turn) * flat * speed]; };
export function toggleCool() { say({ cool: !load.cool, ready: false }); }
/** Without its light an atom is held by nothing */
export function toggleHold() {
    const hold = !load.hold;
    if (!hold) { queue = []; for (const a of cloud.atoms) if (a.site !== null) scatter(a, 0.8); }
    say({ hold, held: null, busy: false, ready: false, ...(hold ? {} : { ...counted(), stage: "loading", moves: 0 }) });
}
/** Two atoms in one spot kick each other out when the light hits them, so one is left only where the number was odd */
export function flash() {
    const last = new Map<number, Atom>();
    for (const a of cloud.atoms) {
        if (a.site === null) { scatter(a, 1.4); continue; }
        const other = last.get(a.site);
        if (!other) { last.set(a.site, a); continue; }
        last.delete(a.site);
        scatter(a, 2.2);
        scatter(other, 2.2);
    }
    cloud.flash = 1;
    say({ stage: "sorting", cool: false, ready: false, held: null, moves: 0, ...counted() });
}
function move(from: number, to: number) {
    const atom = taken().get(from);
    if (!atom) return;
    atom.site = to;
    say({ held: null, moves: load.moves + 1, ...counted() });
}
/** A press on a spot: picks up the atom there, or puts the one picked up down in it */
export function press(site: number) {
    if (load.stage !== "sorting" || load.busy) return;
    if (taken().has(site)) say({ held: load.held === site ? null : site });
    else if (load.held !== null) move(load.held, site);
}
/** Closes every gap in the block with the nearest atom from outside it */
export function sort() {
    const t = taken();
    const spare = [...t.keys()].filter((i) => !inBlock(i));
    const far = (a: number, b: number) => { const [p, q] = [siteAt(a), siteAt(b)]; return Math.hypot(p[0] - q[0], p[2] - q[2]); };
    queue = BLOCK.filter((i) => !t.has(i)).flatMap((to) => {
        const from = spare.sort((a, b) => far(a, to) - far(b, to)).shift();
        return from === undefined ? [] : [[from, to] as [number, number]];
    });
    pause = 0;
    say({ busy: queue.length > 0, held: null });
}

let since = 0;
export function advance(dt: number) {
    const { cool, hold, stage } = load;
    cloud.flash = Math.max(0, cloud.flash - dt * 1.6);
    const loose = cloud.atoms.filter((a) => a.site === null && !a.out).length;
    if (stage === "loading" && cool && cloud.atoms.filter((a) => !a.out).length < CLOUD) {
        for (since += dt * 60; since > 1; since--) cloud.atoms.push({ p: [DOOR[0] + spread(0.12), DOOR[1] + spread(0.12), DOOR[2]], v: [spread(0.3), spread(0.3), 1.6 + spread(0.4)], site: null, out: false });
    }
    // Once the cloud is dense the tweezers fill, at random, until most of it is held
    if (stage === "loading" && cool && hold && loose > 25) {
        for (const a of cloud.atoms) if (a.site === null && !a.out && Math.hypot(...a.p) < 0.9 && Math.random() < dt * 0.9) a.site = Math.floor(Math.random() * SITES);
    }
    const ease = 1 - Math.exp(-dt * 7);
    const shared = new Map<number, number>();
    for (const a of cloud.atoms) {
        if (a.site !== null) {
            const n = shared.get(a.site) ?? 0; // sharing a spot, they sit side by side so both can be seen
            shared.set(a.site, n + 1);
            const goal = siteAt(a.site);
            goal[0] += n ? 0.045 * (n % 2 ? 1 : -1) * Math.ceil(n / 2) : 0;
            for (let k = 0; k < 3; k++) a.p[k] += (goal[k] - a.p[k]) * ease;
            continue;
        }
        for (let k = 0; k < 3; k++) {
            if (!a.out && cool) a.v[k] += (-9 * a.p[k] - 4.2 * a.v[k]) * dt + spread(4) * Math.sqrt(dt);
            else if (!a.out) a.v[k] += spread(1.2) * Math.sqrt(dt);
            a.p[k] += a.v[k] * dt * (k === 1 ? 0.7 : 1);
        }
    }
    cloud.atoms = cloud.atoms.filter((a) => a.site !== null || Math.max(Math.abs(a.p[0]) / 1.45, Math.abs(a.p[1]) / 0.75, Math.abs(a.p[2]) / 1.35) < 1 || (cool && !a.out));
    if (queue.length && (pause -= dt) < 0) { move(...queue.shift()!); pause = 0.24; if (!queue.length) say({ busy: false }); }
    if (stage === "loading") {
        const held = cloud.atoms.length - loose;
        say({ ready: cool && (hold ? held > 85 : loose > 90), ...counted() });
    }
}
fillGrid();

export function tale({ stage, cool, hold, ready, count, filled, held, moves, busy }: Load): string {
    if (stage === "full") return `${SITES} atoms, one in each point of light.`;
    if (stage === "loading") {
        if (cool && hold) return ready ? "Atoms have dropped into the bright points, some of them two or three to a spot. Flash the light to thin them out." : "The tweezers pick atoms out of the cloud, at random.";
        if (cool) return ready ? "A cold cloud. Now turn on the tweezers to pick atoms out of it." : "Atoms drift in from the chamber behind. Light from several sides slows them into a cloud.";
        return hold ? "The tweezers are on, but they are too weak to catch a warm atom. Turn on the cooling light." : "The cell is empty. Turn on the cooling light.";
    }
    if (filled === NEED) return `The block is full, in ${moves} ${moves === 1 ? "move" : "moves"}. A real machine sorts hundreds of atoms in about a tenth of a second.`;
    if (count < NEED) return `Only ${count} atoms stayed, and the block needs ${NEED}. Load again.`;
    if (busy) return "Moving tweezers carry atoms into the gaps, one after another.";
    if (held !== null) return "Now tap a gap inside the marked block.";
    return moves ? `${NEED - filled} ${NEED - filled === 1 ? "gap" : "gaps"} left. Tap an atom outside the block, then a gap inside it.` : `Pairs kicked each other out, so each spot kept one atom or none: ${count} of ${SITES} are filled. Close the gaps in the marked block. Tap an atom, then a gap.`;
}
