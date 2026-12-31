import { useSyncExternalStore } from "react";

/**
 * A linear ion trap you can run yourself. The motion is worked out, not drawn: a field that flips
 * between squeezing and stretching, ions that push each other apart, and light that slows them.
 * Real traps flip tens of millions of times a second; here it is about four, so it can be seen.
 * Lengths are in the 3D model's units, measured from the middle of the trap. x runs along the row.
 */
type V3 = [number, number, number];
export type Switch = "oven" | "ionise" | "field" | "cool";
export interface Ion { id: number; p: V3; v: V3; /** Out of the trap's reach, on its way out */ lost: boolean }
interface Free { p: V3; v: V3; age: number }

export const FULL = 7;
/** Flips of the field, in radians a second as shown */
const RF = 38;
const Q = 0.42;
/** How firmly the end voltages hold the row together, and how hard ions push each other */
const ALONG = 1.25;
const PUSH = 0.036;
const RADIUS = 0.3;
const STEP = 1 / 240;
/** Everything runs a little slower than the numbers above say, which is easier to follow */
const PACE = 0.6;
/** Speed of an atom coming up from the oven */
const RISE = 1.15;
export const OVEN: V3 = [0, -0.95, 0];

interface World { ions: Ion[]; atoms: Free[]; sparks: Free[]; clock: number; next: number; id: number }
/** One world, shared by the 3D model, the buttons and the drawing beside them */
export const world: World = { ions: [], atoms: [], sparks: [], clock: 0, next: 0, id: 0 };

export interface Trap extends Record<Switch, boolean> {
    count: number;
    /** They have stopped swinging about */
    calm: boolean;
    /** Ions that got away since the trap was last filled or emptied */
    gone: number;
    /** Being filled by hand, from nothing */
    own: boolean;
}
let trap: Trap = { oven: false, ionise: false, field: true, cool: true, count: FULL, calm: true, gone: 0, own: false };
const heard = new Set<() => void>();
const say = (change: Partial<Trap>) => {
    if (Object.entries(change).every(([k, v]) => trap[k as keyof Trap] === v)) return;
    trap = { ...trap, ...change };
    heard.forEach((f) => f());
};
const hear = (f: () => void) => { heard.add(f); return () => { heard.delete(f); }; };
export const useTrap = () => useSyncExternalStore(hear, () => trap, () => trap);
export const trapNow = () => trap;

/** Which way the field pushes right now: 1 squeezes up and down and stretches sideways, -1 the other way round */
export const phase = () => (trap.field ? Math.cos(RF * world.clock) : 0);

/** Where a settled row comes to rest: the ends sit further apart than the middle */
function settled(n: number): number[] {
    const x = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.2);
    for (let k = 0; k < 4000; k++) {
        const pull = x.map((a, i) => x.reduce((f, b, j) => (i === j ? f : f + (PUSH * Math.sign(a - b)) / (a - b) ** 2), -ALONG * ALONG * a));
        pull.forEach((f, i) => { x[i] += f * 0.01; });
    }
    return x;
}
export const ROW = settled(FULL);

const spread = (s: number) => (Math.random() + Math.random() + Math.random() - 1.5) * s;

export function fill() {
    Object.assign(world, { ions: ROW.map((x, i) => ({ id: i, p: [x, 0, 0], v: [0, 0, 0], lost: false })), atoms: [], sparks: [], id: FULL });
    say({ oven: false, ionise: false, field: true, cool: true, count: FULL, calm: true, gone: 0, own: false });
}
export function empty() {
    Object.assign(world, { ions: [], atoms: [], sparks: [], next: 0 });
    say({ oven: false, ionise: false, field: false, cool: false, count: 0, calm: true, gone: 0, own: true });
}
export function flip(which: Switch) { say({ [which]: !trap[which], ...(which === "field" && !trap.field ? { gone: 0 } : {}) }); }
/** A push along the row. The others feel it through their charge */
export function nudge(id: number) {
    const ion = world.ions.find((o) => o.id === id);
    if (ion) ion.v[0] += ion.p[0] > 0.02 ? -1.7 : 1.7;
}

function tick() {
    const { ions, atoms } = world;
    world.clock += STEP;
    const flipping = trap.field ? ((RF * RF * Q) / 2) * Math.cos(RF * world.clock) : 0;
    const ends = trap.field ? ALONG * ALONG : 0;
    const force = ions.map((o): V3 => {
        const [x, y, z] = o.p;
        // Holding the row's ends always loosens it sideways a little. With no field, a stray one carries ions off
        const f: V3 = o.lost ? [0, 0, 0] : [-ends * x, (ends / 2 - flipping) * y, (ends / 2 + flipping) * z];
        if (!trap.field) { f[1] += 0.5; f[2] += 0.12; }
        return f;
    });
    for (let i = 0; i < ions.length; i++) for (let j = 0; j < i; j++) {
        const d = ions[i].p.map((a, k) => a - ions[j].p[k]);
        const r = Math.max(0.05, Math.hypot(...d));
        for (let k = 0; k < 3; k++) { const f = (PUSH * d[k]) / r ** 3; force[i][k] += f; force[j][k] -= f; }
    }
    const damp = trap.cool ? Math.exp(-1.5 * STEP) : 1;
    const kick = trap.cool ? 0.01 : 0.022; // light's own jitter, or the slow warming without it
    ions.forEach((o, i) => {
        for (let k = 0; k < 3; k++) {
            o.v[k] = (o.v[k] + force[i][k] * STEP) * (o.lost ? 1 : damp) + spread(o.lost ? 0 : kick * Math.sqrt(STEP * 4));
            o.p[k] += o.v[k] * STEP;
        }
        if (!o.lost && Math.hypot(o.p[1], o.p[2]) > RADIUS) o.lost = true;
    });

    if (trap.oven && (world.next -= STEP) < 0) {
        world.next = 0.12 + Math.random() * 0.2;
        atoms.push({ p: [OVEN[0] + spread(0.03), OVEN[1], OVEN[2] + spread(0.03)], v: [spread(0.05), RISE * (0.8 + Math.random() * 0.4), spread(0.05)], age: 0 });
    }
    for (const a of [...atoms, ...world.sparks]) { a.age += STEP; for (let k = 0; k < 3; k++) a.p[k] += a.v[k] * STEP; }
    // Where the ionising light crosses the stream, some atoms lose an electron
    if (trap.ionise && ions.filter((o) => !o.lost).length < FULL) {
        const hit = atoms.findIndex((a) => Math.abs(a.p[1]) < 0.03 && Math.random() < 0.03);
        if (hit >= 0) {
            const [a] = atoms.splice(hit, 1);
            ions.push({ id: world.id++, p: [...a.p], v: [a.v[0] + spread(0.4), a.v[1] * 0.7, a.v[2]], lost: false });
            const turn = Math.random() * Math.PI * 2;
            world.sparks.push({ p: [...a.p], v: [Math.cos(turn) * 2.4, 1.2, Math.sin(turn) * 2.4], age: 0 });
        }
    }
}

let owed = 0;
let still = 0;
/** Moves everything on by some seconds, and tells the page when something worth saying has changed */
export function advance(seconds: number) {
    owed = Math.min(0.1, owed + seconds * PACE);
    for (; owed >= STEP; owed -= STEP) tick();
    world.atoms = world.atoms.filter((a) => a.p[1] < 1.3);
    world.sparks = world.sparks.filter((a) => a.age < 0.35);
    const before = world.ions.length;
    world.ions = world.ions.filter((o) => !o.lost || Math.hypot(...o.p) < 1.4);
    const held = world.ions.filter((o) => !o.lost);
    const speed = held.length ? Math.sqrt(held.reduce((s, o) => s + o.v[0] ** 2 + o.v[1] ** 2 + o.v[2] ** 2, 0) / held.length) : 0;
    still = speed < 0.16 ? still + seconds : 0;
    const full = held.length >= FULL;
    say({ count: held.length, calm: still > 0.5 || !held.length, gone: trap.gone + before - world.ions.length, ...(full ? { oven: false, ionise: false } : {}) });
}
fill();

/** What is going on, in a sentence */
export function story({ oven, ionise, field, cool, count, calm, gone, own }: Trap): string {
    const ions = count === 1 ? "One ion" : `${count} ions`;
    if (!field) {
        if (count) return own ? "Light knocks an electron off some atoms, which leaves them charged. With no field, they still fly away." : "The field is off, so nothing holds the ions. They push each other apart and drift away.";
        if (oven && ionise) return "Light knocks an electron off some atoms, which leaves them charged. With no field, they still fly away.";
        if (oven) return "Atoms stream up through a hole in the chip. They have no charge yet, so no field could hold them.";
        return gone && !own ? "All gone. Turn the field back on and catch some more." : ionise ? "The light is ready, but there are no atoms to hit. Open the oven." : "The trap is empty. Start by warming the oven.";
    }
    if (!count) return !oven ? "The field is on and the trap is empty. Warm the oven." : ionise ? "The field is on. The next atom that loses an electron is caught." : "Atoms fly straight through. The field only holds what is charged.";
    if (count < FULL && oven && ionise) return cool ? `${ions} caught. The laser slows each one until it finds its place in the row.` : `${ions} caught, but still hot, so ${count === 1 ? "it swings" : "they swing"} about. Turn on the cooling laser.`;
    if (!cool) return calm ? `${ions} held by the field. Without the laser ${count === 1 ? "it warms" : "they warm"} up little by little.` : `${ions} held, but swinging about. The cooling laser would calm ${count === 1 ? "it" : "them"}.`;
    return calm ? `${ions} held in place, touching nothing. ${count > 1 ? "Tap one to push it, and the others feel it." : "Add more from the oven."}` : count > 1 ? "The laser is calming them. Push one and they all move, because each repels the rest." : "The laser is calming it down.";
}
/** The switch to try next while filling the trap by hand */
export const upNext = ({ oven, ionise, field, cool, count, own }: Trap): Switch | null =>
    !own || count >= FULL ? null : !oven ? "oven" : !ionise ? "ionise" : !field ? "field" : !cool ? "cool" : null;
