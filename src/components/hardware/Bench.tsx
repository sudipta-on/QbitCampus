import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { OrbitControls as Controls } from "three-stdlib";
import * as THREE from "three";
import { Clock, tube, type BenchModel } from "./benchTools";
import { Studio } from "./CryostatShell";
import type { Laser } from "../../content/hardware";

type Point = [number, number, number];
interface View { at: Point; /** Width and height to fit in the window */ size: [number, number] }
interface Props extends BenchModel {
    /** Direction the camera looks from */
    from: Point;
    home: View;
    views: Record<string, View>;
    /** Where each part's label sits */
    tags: Record<string, Point>;
    /** When each step of the gate starts, in seconds, and lastly when it ends */
    steps: number[];
    /** Parts that stay in view while another is looked at */
    keep?: Record<string, string[]>;
    /** Parts with labels of their own: the others' are put away while these are looked at */
    quiet?: string[];
    children: ReactNode;
}

/** One part of the machine: press it here or in the list */
export function Part({ id, children }: { id: string; children: ReactNode }) {
    return <group userData={{ part: id }}>{children}</group>;
}
export const Metal = ({ color, rough = 0.32 }: { color: string; rough?: number }) => <meshStandardMaterial color={color} metalness={0.85} roughness={rough} />;
export const Glass = ({ color = "#9cc4ee", opacity = 0.16 }: { color?: string; opacity?: number }) => <meshStandardMaterial color={color} transparent opacity={opacity} depthWrite={false} side={THREE.DoubleSide} roughness={0.1} userData={{ base: opacity }} />;
/** Light, or something that shines */
export const Glow = ({ color, opacity = 1 }: { color: string; opacity?: number }) => <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={opacity === 1} userData={{ base: opacity }} />;

export function Many({ at, scale, children }: { at: Point[]; scale?: Point; children: ReactNode }) {
    const mesh = useRef<THREE.InstancedMesh>(null);
    useEffect(() => {
        const m = new THREE.Matrix4();
        at.forEach((p, i) => mesh.current!.setMatrixAt(i, m.makeTranslation(...p).scale(new THREE.Vector3(...(scale ?? [1, 1, 1])))));
        mesh.current!.instanceMatrix.needsUpdate = true;
        mesh.current!.computeBoundingSphere();
    }, [at, scale]);
    return <instancedMesh ref={mesh} args={[undefined, undefined, at.length]}>{children}</instancedMesh>;
}
/** A straight beam or rod between two points */
export function Beam({ a, b, r, ends, solid = false, children, ref }: { a: Point; b: Point; r: number; /** Radius at b, if it narrows */ ends?: number; /** Closed at both ends */ solid?: boolean; children: ReactNode; ref?: React.Ref<THREE.Mesh> }) {
    const { place, turn, length } = useMemo(() => {
        const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
        const way = q.clone().sub(p);
        return { place: p.clone().add(q).multiplyScalar(0.5), length: way.length(), turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()) };
    }, [a, b]);
    return <mesh ref={ref} position={place} quaternion={turn}><cylinderGeometry args={[ends ?? r, r, length, 24, 1, !solid]} />{children}</mesh>;
}

const FIBRE = tube([[0, 0, 0.86], [0, -0.01, 1.05], [0.05, -0.3, 1.2], [0.05, -0.8, 1.22], [0, -1.3, 1.1]], 0.026);
const HEAD: [radius: number, long: number, at: number, color: string][] = [[0.36, 0.06, 0.05, "#59626e"], [0.24, 0.16, 0.16, "#8f99a6"], [0.2, 0.52, 0.5, "#3d444d"], [0.09, 0.12, 0.82, "#8f99a6"]];

/** A laser with the fibre that feeds it, shining towards -z. It says what it is for when pointed at, and always while the lasers are looked at */
export function LaserHead({ laser, named, on, label = true, fibre = true, onPoint, onPick }: { laser: Laser; named: boolean; on: boolean; label?: boolean; fibre?: boolean; onPoint: (id: string | null) => void; onPick: (id: string | null) => void }) {
    const { id, name, use, color } = laser;
    const pick = () => onPick(on ? null : id);
    return (
        <group onPointerOver={(e) => { if (e.pointerType === "mouse") onPoint(id); }} onPointerOut={() => onPoint(null)} onClick={(e) => { if (!named || e.delta >= 6) return; e.stopPropagation(); pick(); }}>
            {HEAD.map(([r, h, z, c]) => <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[r, r, h, 40]} /><Metal color={c} rough={0.42} /></mesh>)}
            {/* A band in the colour of its light */}
            <mesh position={[0, 0, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.207, 0.207, 0.09, 40]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
            {fibre && <mesh geometry={FIBRE}><meshStandardMaterial color="#d9a441" roughness={0.6} /></mesh>}
            {label && (named || on) && (
                <Html position={[0, 0.3, 0.45]} zIndexRange={on ? [12, 11] : [9, 8]} style={{ pointerEvents: named ? "auto" : "none" }}>
                    <button tabIndex={named ? 0 : -1} aria-pressed={named ? on : undefined} onClick={pick} onPointerEnter={(e) => { if (e.pointerType === "mouse") onPoint(id); }} onPointerLeave={() => onPoint(null)} className={`block -translate-x-1/2 -translate-y-full rounded-xl bg-surface px-3 py-2 text-left text-sm text-ink shadow-md ring-1 ring-line ${on ? "w-48" : "w-max"}`}>
                        <span className="flex items-center gap-2 font-semibold"><span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />{name}</span>
                        {on && <span className="mt-1 block leading-snug text-muted">{use}</span>}
                    </button>
                </Html>
            )}
        </group>
    );
}

/** Something that comes off: the front of a wall in the cutaway, all of it when the machine is open */
export function Shell({ front = false, children }: { front?: boolean; children: ReactNode }) {
    return <group userData={{ shell: front ? "front" : "back" }}>{children}</group>;
}
const shellOf = (o: THREE.Object3D | null): string | null => (o ? (o.userData.shell as string | undefined) ?? shellOf(o.parent) : null);
const partOf = (o: THREE.Object3D | null): string | null => (o ? (o.userData.part as string | undefined) ?? partOf(o.parent) : null);

function Scene({ selected, onSelect, parts, run, onStep, dark, reduced, from, home, views, tags, steps, keep, quiet = [], cover = "cut", children }: Props) {
    const { camera, size, invalidate, gl } = useThree();
    const controls = useRef<Controls>(null);
    const root = useRef<THREE.Group>(null);
    const flight = useRef<{ target: THREE.Vector3; distance: number; turn: THREE.Vector3 | null } | null>(null);
    const clock = useRef<number | null>(null);
    const fading = useRef(true);
    const step = useRef<number | null>(null);
    const report = useRef(onStep);
    const [hovered, setHovered] = useState<string | null>(null);
    const aspect = size.width / size.height;

    useEffect(() => { report.current = onStep; }, [onStep]);
    useEffect(() => { fading.current = true; invalidate(); }, [selected, hovered, dark, cover, invalidate]);
    useEffect(() => {
        const { at, size: [w, h] } = (selected && views[selected]) || home;
        flight.current = { target: new THREE.Vector3(...at), distance: Math.max(h / 2, w / 2 / aspect) / Math.tan((35 * Math.PI) / 360) + 0.6, turn: selected ? null : new THREE.Vector3(...from).normalize() };
        invalidate();
    }, [selected, aspect, home, views, from, invalidate]);
    useEffect(() => {
        if (!run) return;
        clock.current = 0;
        invalidate();
    }, [run, invalidate]);
    const cursor = useCallback((name: string) => gl.domElement.style.setProperty("cursor", name), [gl]);
    useEffect(() => () => cursor(""), [cursor]);

    useFrame((_, raw) => {
        const delta = Math.min(raw, 0.05);
        const k = reduced ? 1 : 1 - Math.exp(-delta * 6);
        const c = controls.current;
        if (flight.current && c) {
            const { target, distance, turn } = flight.current;
            const offset = camera.position.clone().sub(c.target);
            const wanted = (turn ?? offset).clone().normalize().multiplyScalar(distance);
            c.target.lerp(target, k);
            offset.lerp(wanted, k).setLength(THREE.MathUtils.lerp(offset.length(), distance, k));
            camera.position.copy(c.target).add(offset);
            c.update();
            if (c.target.distanceTo(target) < 0.004 && offset.distanceTo(wanted) < 0.01) flight.current = null;
            invalidate();
        }
        if (fading.current) {
            let still = true;
            root.current!.traverse((node) => {
                const m = (node as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
                if (!m || node.userData.live) return; // the gate looks after its own light
                const part = partOf(node);
                const base = (m.userData.base as number | undefined) ?? 1;
                const shell = shellOf(node);
                const off = shell !== null && (cover === "open" || (cover === "cut" && shell === "front"));
                const goal = off ? 0 : !selected || part === selected || (part && keep?.[selected]?.includes(part)) ? base : base * 0.14;
                const next = Math.abs(goal - m.opacity) < 0.01 ? goal : THREE.MathUtils.lerp(m.opacity, goal, k);
                if (next !== goal) still = false;
                m.opacity = next;
                // What has come off can't be seen, and can't be pressed either
                if (shell) node.layers.mask = next < 0.01 ? 0 : 1;
                const clear = next < 0.99;
                if (m.transparent !== clear) { m.transparent = clear; m.depthWrite = !clear; m.needsUpdate = true; }
                if (m.emissive) { m.emissive.set("#ffffff"); m.emissiveIntensity = part === hovered && part !== selected ? 0.16 : 0; }
            });
            fading.current = !still;
            if (!still) invalidate();
        }
        if (clock.current !== null) {
            clock.current += delta;
            const now = steps.findLastIndex((s) => clock.current! >= s);
            const over = now === steps.length - 1;
            if (over) clock.current = null;
            const says = over ? null : now;
            if (says !== step.current) { step.current = says; report.current(says); }
            invalidate();
        }
    });

    const small = size.width < 560;
    return (
        <Clock value={clock}>
            <Studio strength={dark ? 0.75 : 0.95} />
            <directionalLight position={[4, 6, 5]} intensity={dark ? 1.3 : 1.7} />
            <directionalLight position={[-5, 1, -3]} intensity={0.6} color="#cfe0fa" />
            <OrbitControls ref={controls} enablePan={false} enableZoom={false} minPolarAngle={0.35} maxPolarAngle={1.75} onStart={() => { flight.current = null; }} />
            <group
                ref={root}
                onClick={(e: ThreeEvent<MouseEvent>) => { const id = partOf(e.object); if (id && e.delta < 6) { e.stopPropagation(); onSelect(id); } }}
                onPointerMove={(e: ThreeEvent<PointerEvent>) => { if (e.pointerType !== "mouse") return; e.stopPropagation(); setHovered(partOf(e.object)); cursor("pointer"); }}
                onPointerOut={() => { setHovered(null); cursor(""); }}
            >
                {children}
            </group>
            {!(selected && quiet.includes(selected)) && parts.map((p, i) => {
                const on = selected === p.id;
                return (
                    <Html key={p.id} position={tags[p.id]} zIndexRange={on ? [8, 7] : [6, 0]}>
                        <button onClick={() => onSelect(p.id)} aria-pressed={on} aria-label={p.name} className="group -ml-5 -mt-5 flex h-10 items-center whitespace-nowrap px-1.5">
                            <span className={`flex h-7 min-w-7 items-center justify-center gap-1.5 rounded-full text-sm font-semibold shadow-sm ring-2 ring-surface transition-colors ${small && !on ? "" : "px-2.5"} ${on ? "bg-action text-on-action" : "bg-ink text-bg group-hover:bg-action group-hover:text-on-action"}`}>
                                {i + 1}{(!small || on) && <span className="font-medium">{p.name}</span>}
                            </span>
                        </button>
                    </Html>
                );
            })}
        </Clock>
    );
}

export default function Bench(props: Props) {
    const [x, y, z] = props.from;
    return (
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [x * 1.6, y * 1.6, z * 1.6], fov: 35 }} fallback={<p className="p-6">This browser can’t show 3D. Every part is described in the list.</p>}>
            <Scene {...props} />
        </Canvas>
    );
}
