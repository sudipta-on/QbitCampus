import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Html } from "@react-three/drei";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { pieces } from "../../content/hardware";

/** How much of the outside is on: all of it, all but a window at the front, or none */
export type Cover = "closed" | "cut" | "open";

/* Cans hang one inside the other, each from a colder plate than the one around it. */
const CANS = [
    { id: "vessel", r: 1.86, top: 2.9, bottom: -3.02, wall: 0.06, color: "#b9c2cc", rough: 0.36, metal: 0.72 },
    { id: "can50", r: 1.65, top: 2.33, bottom: -2.8, wall: 0.035, color: "#c5ccd4", rough: 0.3, metal: 0.85 },
    { id: "can4", r: 1.46, top: 1.48, bottom: -2.64, wall: 0.035, color: "#aeb7c1", rough: 0.24, metal: 0.9 },
    { id: "canstill", r: 1.24, top: 0.63, bottom: -2.48, wall: 0.03, color: "#d8a24a", rough: 0.24, metal: 0.9 },
];
/** The window faces where the camera starts, and is a little narrower on each outer can */
const FRONT = Math.atan2(3.6, 8.8);
const halfWindow = (i: number) => 1.28 - i * 0.07;
const LID_Y = 2.95;

/** The wall seen edge-on: down the outside, round the dished bottom, back up the inside. */
function profile({ r, top, bottom, wall }: (typeof CANS)[number]) {
    const side = (radius: number, floor: number) => [
        new THREE.Vector2(radius, top),
        ...Array.from({ length: 13 }, (_, k) => {
            const a = (k / 12) * (Math.PI / 2);
            return new THREE.Vector2(radius * Math.cos(a) ** 0.45, floor + 0.34 * (1 - Math.sin(a)));
        }),
    ];
    return [...side(r, bottom), ...side(r - wall, bottom + wall).reverse()];
}
const sheet = (can: (typeof CANS)[number], from: number, size: number) => new THREE.LatheGeometry(profile(can), Math.ceil(size * 16), from, size);
/** Flat face where a can has been cut */
const edge = (can: (typeof CANS)[number], at: number) => new THREE.ShapeGeometry(new THREE.Shape(profile(can))).rotateY(at - Math.PI / 2);
const ring = (r: number, y: number, tall: number, from: number, size: number) =>
    new THREE.LatheGeometry([[r - 0.02, y], [r + 0.09, y], [r + 0.09, y - tall], [r - 0.02, y - tall]].map(([a, b]) => new THREE.Vector2(a, b)), Math.ceil(size * 16), from, size);

const GEOMETRY = CANS.map((can, i) => {
    const half = halfWindow(i);
    const [front, back] = [[FRONT - half, half * 2], [FRONT + half, 2 * Math.PI - half * 2]] as const;
    return { front: sheet(can, ...front), back: sheet(can, ...back), edges: [edge(can, FRONT - half), edge(can, FRONT + half)], rims: [ring(can.r, can.top, i ? 0.05 : 0.09, ...front), ring(can.r, can.top, i ? 0.05 : 0.09, ...back)], seams: i ? null : [ring(can.r, -0.35, 0.07, ...front), ring(can.r, -0.35, 0.07, ...back)] };
});

const tube = (points: [number, number, number][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 60, r, 14);
/** Room-temperature plumbing on the lid: two helium hoses for the cooler and the still's pumping line */
const HOSES = [tube([[0.68, 3.42, -0.5], [0.72, 3.78, -0.62], [1.1, 3.86, -1.1], [1.9, 3.72, -1.7]], 0.045), tube([[0.82, 3.42, -0.5], [0.95, 3.66, -0.55], [1.35, 3.7, -0.95], [2.05, 3.56, -1.45]], 0.045)];
const PUMP = tube([[-0.75, 3.0, -0.45], [-0.75, 3.45, -0.45], [-0.95, 3.66, -0.62], [-1.5, 3.7, -1.1], [-2.0, 3.7, -1.55]], 0.15);
const RIBS = Array.from({ length: 9 }, (_, k): [number, number, number] => [-0.75, 3.06 + k * 0.045, -0.45]);
const BOLTS = Array.from({ length: 32 }, (_, k) => (k / 32) * Math.PI * 2);

/** Soft studio light for the metal to reflect. Drawn here, so nothing is downloaded. */
export function Studio({ strength }: { strength: number }) {
    const gl = useThree((s) => s.gl);
    const target = useMemo(() => {
        const maker = new THREE.PMREMGenerator(gl);
        const made = maker.fromScene(new RoomEnvironment(), 0.04);
        maker.dispose();
        return made;
    }, [gl]);
    useEffect(() => () => target.dispose(), [target]);
    return <Environment map={target.texture} environmentIntensity={strength} />;
}

interface Props {
    cover: Cover;
    /** The shells themselves are being looked at */
    chosen: boolean;
    piece: string | null;
    reduced: boolean;
    onSelect: (piece: string | null) => void;
}

/** Vacuum vessel and radiation shields. Taking them off slides each one down in turn, outermost first. */
export default function Shell({ cover, chosen, piece, reduced, onSelect }: Props) {
    const { invalidate, gl } = useThree();
    const cans = useRef<(THREE.Group | null)[]>([]);
    const windows = useRef<(THREE.Group | null)[]>([]);
    const cuts = useRef<(THREE.Group | null)[]>([]);
    // 0 is on the machine, 1 is taken off
    const off = useRef(CANS.map(() => ({ all: cover === "open" ? 1 : 0, front: cover === "closed" ? 0 : 1 })));
    const materials = useMemo(() => CANS.map((c) => [0, 1].map(() => new THREE.MeshStandardMaterial({ color: c.color, roughness: c.rough, metalness: c.metal, side: THREE.DoubleSide, emissive: "#2f7fe0", emissiveIntensity: 0 }))), []);
    useEffect(() => () => materials.flat().forEach((m) => m.dispose()), [materials]);
    useEffect(() => { invalidate(); }, [cover, piece, chosen, invalidate]);

    useFrame((_, raw) => {
        const delta = Math.min(raw, 0.05);
        let still = true;
        // A steady pace, so one can follows another
        const step = (from: number, to: number, pace: number) => {
            if (reduced || Math.abs(to - from) <= pace * delta) return to;
            still = false;
            return from + Math.sign(to - from) * pace * delta;
        };
        off.current.forEach((o, i) => {
            const before = i ? off.current[i - 1] : null; // the can outside this one leaves first
            const after = off.current[i + 1]; // and the one inside goes back on first
            const wait = cover === "open" ? before && before.all < 0.35 : after && after.all > 0.65;
            o.all = wait && !reduced ? o.all : step(o.all, cover === "open" ? 1 : 0, 1.7);
            if (wait) still = false;
            o.front = step(o.front, cover === "closed" ? 0 : 1, 1.6 - i * 0.2);
            const ease = (t: number) => t * t * (3 - 2 * t);
            const [all, front] = [ease(o.all), ease(o.front)];
            const can = cans.current[i]!;
            can.position.y = -2.4 * all;
            can.visible = all < 0.995;
            const pane = windows.current[i]!;
            pane.position.y = -1.6 * front;
            pane.visible = front < 0.995;
            cuts.current[i]!.visible = front > 0.004;
            materials[i].forEach((m, k) => {
                const shown = (1 - all) * (k ? 1 : 1 - front);
                const dim = chosen && piece && piece !== CANS[i].id ? 0.22 : 1;
                m.opacity = step(m.opacity, shown * dim, 4);
                const clear = m.opacity < 0.99;
                if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; }
                m.emissiveIntensity = step(m.emissiveIntensity, chosen && piece === CANS[i].id ? 0.22 : 0, 1.5);
            });
        });
        if (!still) invalidate();
    });

    // Only what is on the machine can be pressed
    const hit = (i: number, front: boolean) => function (this: THREE.Mesh, ...args: Parameters<THREE.Mesh["raycast"]>) {
        const o = off.current[i];
        if (o.all < 0.5 && (!front || o.front < 0.5)) THREE.Mesh.prototype.raycast.apply(this, args);
    };
    const events = {
        onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onSelect(e.object.userData.can ?? null); },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => { if (e.pointerType !== "mouse") return; e.stopPropagation(); gl.domElement.style.cursor = "pointer"; },
        onPointerOut: () => { gl.domElement.style.cursor = ""; },
    };

    return (
        <group {...events}>
            {CANS.map((can, i) => {
                const g = GEOMETRY[i];
                const [glass, body] = materials[i];
                const wall = (geometry: THREE.BufferGeometry, front: boolean) => <mesh geometry={geometry} material={front ? glass : body} raycast={hit(i, front)} userData={{ can: can.id }} />;
                const half = halfWindow(i);
                return (
                    <group key={can.id} ref={(x) => { cans.current[i] = x; }}>
                        {wall(g.back, false)}{wall(g.rims[1], false)}{g.seams && wall(g.seams[1], false)}
                        <group ref={(x) => { cuts.current[i] = x; }}>{wall(g.edges[0], false)}{wall(g.edges[1], false)}</group>
                        <group ref={(x) => { windows.current[i] = x; }}>{wall(g.front, true)}{wall(g.rims[0], true)}{g.seams && wall(g.seams[0], true)}</group>
                        {i === 0 && BOLTS.map((a) => {
                            const ahead = Math.abs(THREE.MathUtils.euclideanModulo(a - FRONT + Math.PI, 2 * Math.PI) - Math.PI) < half;
                            return ahead ? null : <mesh key={a} position={[Math.sin(a) * (can.r + 0.05), -0.32, Math.cos(a) * (can.r + 0.05)]} material={body} raycast={() => null}><cylinderGeometry args={[0.022, 0.022, 0.05, 8]} /></mesh>;
                        })}
                        {i === 0 && (
                            <group>
                                {/* A viewing port and a pumping flange, on the side away from the window */}
                                {[2.2, 3.9].map((a, k) => (
                                    <group key={a} rotation={[0, FRONT + a, 0]} position={[0, k ? -1.5 : 1, 0]}>
                                        <mesh position={[0, 0, can.r + 0.08]} rotation={[Math.PI / 2, 0, 0]} material={body} raycast={() => null}><cylinderGeometry args={[0.26, 0.26, 0.2, 40]} /></mesh>
                                        <mesh position={[0, 0, can.r + 0.19]} rotation={[Math.PI / 2, 0, 0]} material={body} raycast={() => null}><cylinderGeometry args={[0.33, 0.33, 0.05, 40]} /></mesh>
                                    </group>
                                ))}
                            </group>
                        )}
                        {chosen && (
                            <Html position={[Math.sin(FRONT + half) * can.r, 1.9 - i * 0.95 - (i === 3 ? 0.3 : 0), Math.cos(FRONT + half) * can.r]} zIndexRange={piece === can.id ? [8, 7] : [6, 0]}>
                                <button onClick={() => onSelect(can.id)} aria-pressed={piece === can.id} aria-label={pieces.find((p) => p.id === can.id)!.name} title={pieces.find((p) => p.id === can.id)!.name} className="group -ml-5 -mt-5 flex h-10 items-center whitespace-nowrap px-1.5">
                                    <span className={`flex size-7 items-center justify-center rounded-full text-sm font-semibold shadow-sm ring-2 ring-surface transition-colors ${piece === can.id ? "bg-action text-on-action" : "bg-ink text-bg group-hover:bg-action group-hover:text-on-action"}`}>{i + 1}</span>
                                </button>
                            </Html>
                        )}
                    </group>
                );
            })}
        </group>
    );
}

/** Everything bolted to the top at room temperature. It stays put when the cans come off. */
export function Lid({ steel, dark }: { steel: (color: string, rough?: number) => React.ReactNode; dark: string }) {
    return (
        <>
            <mesh position={[0, LID_Y, 0]}><cylinderGeometry args={[2.0, 2.0, 0.09, 96]} />{steel("#d3d8de", 0.34)}</mesh>
            <mesh position={[0, LID_Y + 0.055, 0]}><cylinderGeometry args={[1.5, 1.5, 0.03, 96]} />{steel("#bcc4cc", 0.3)}</mesh>
            {BOLTS.map((a) => <mesh key={a} position={[Math.sin(a) * 1.9, LID_Y + 0.06, Math.cos(a) * 1.9]}><cylinderGeometry args={[0.026, 0.026, 0.05, 6]} />{steel(dark)}</mesh>)}
            {HOSES.map((g, i) => <mesh key={i} geometry={g}>{steel("#9aa3ad", 0.4)}</mesh>)}
            <mesh geometry={PUMP}>{steel("#c9cfd6", 0.28)}</mesh>
            {RIBS.map((p) => <mesh key={p[1]} position={p} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.155, 0.017, 8, 32]} />{steel("#b4bcc5", 0.3)}</mesh>)}
            {/* Where the microwave lines come in, a block of connectors for each half */}
            {[-0.32, 0.32].map((x) => (
                <group key={x} position={[x, LID_Y + 0.17, 0.55]}>
                    <mesh><boxGeometry args={[0.46, 0.2, 0.4]} />{steel(dark, 0.5)}</mesh>
                    {Array.from({ length: 12 }, (_, k) => <mesh key={k} position={[((k % 4) - 1.5) * 0.105, 0.135, (Math.floor(k / 4) - 1) * 0.115]}><cylinderGeometry args={[0.03, 0.03, 0.08, 12]} />{steel("#d9a441", 0.25)}</mesh>)}
                </group>
            ))}
        </>
    );
}
