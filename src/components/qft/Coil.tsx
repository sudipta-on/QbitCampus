import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { angle, long, type Amp, type State } from "../../lib/qft";
import { COLORS, lengths, type View } from "./look";

const R = 1.05; // of a ring
const HALF = 4.3; // of the rod, up to the last ring
const END = 6; // where the total is shown
const FLOOR = -1.55;
type Palette = (typeof COLORS)["light"];

export interface Scene {
    dark: boolean;
    state: State;
    /** All arrows added up, as a share of the most they could reach. Left out where nothing is being added */
    total: Amp | null;
    /** The arrows are under covers */
    covered: boolean;
    /** The position a measurement found */
    hit: number | null;
    pointed: number | null;
    onPoint: (j: number | null) => void;
}

/** An arrow from the rod outwards. A direction of 0 points up, and grows towards the viewer. */
function Arrow({ length, turn, color, wide = 1 }: { length: number; turn: number; color: string; wide?: number }) {
    const head = Math.min(0.24 * wide, length * 0.45);
    if (length < 0.02) return null;
    return (
        <group rotation={[turn, 0, 0]}>
            <mesh position={[0, (length - head) / 2, 0]}><cylinderGeometry args={[0.042 * wide, 0.042 * wide, length - head, 14]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
            <mesh position={[0, length - head / 2, 0]}><coneGeometry args={[0.11 * wide, head, 20]} /><meshStandardMaterial color={color} roughness={0.45} /></mesh>
        </group>
    );
}
const Stand = ({ x, c }: { x: number; c: Palette }) => (
    <group position={[x, 0, 0]}>
        <mesh position={[0, FLOOR / 2, 0]}><cylinderGeometry args={[0.05, 0.05, -FLOOR, 16]} /><meshStandardMaterial color={c.metal} metalness={0.45} roughness={0.35} /></mesh>
        <mesh position={[0, FLOOR + 0.05, 0]}><cylinderGeometry args={[0.2, 0.23, 0.1, 28]} /><meshStandardMaterial color={c.foot} roughness={0.5} /></mesh>
        <mesh><sphereGeometry args={[0.1, 20, 14]} /><meshStandardMaterial color={c.metal} metalness={0.45} roughness={0.35} /></mesh>
    </group>
);

/** The line through the tips of the arrows, winding the short way from each to the next */
function coil(state: State, size: number[], x: (j: number) => number) {
    const points: [number, number, number][] = [];
    for (let j = 0; j < state.length - 1; j++) {
        let by = angle(state[j + 1]) - angle(state[j]);
        by -= 2 * Math.PI * Math.round(by / (2 * Math.PI));
        if (by > Math.PI - 1e-4) by = -Math.PI; // exactly opposite: keep to one side
        for (let i = 0; i < 10; i++) {
            const [t, a] = [i / 10, angle(state[j]) + (by * i) / 10];
            const r = R * (size[j] + (size[j + 1] - size[j]) * t);
            points.push([x(j) + (x(j + 1) - x(j)) * t, r * Math.cos(a), r * Math.sin(a)]);
        }
    }
    const last = state.length - 1;
    points.push([x(last), R * size[last] * Math.cos(angle(state[last])), R * size[last] * Math.sin(angle(state[last]))]);
    return points;
}

/** Flies the camera to a view that holds the whole rod, whatever the shape of the window */
function Director({ view, wide }: { view: View; wide: boolean }) {
    const { size, get, invalidate } = useThree();
    const moving = useRef(true);
    const first = useRef(true);
    const goal = useMemo(() => {
        const shape = size.width / size.height;
        const slant = Math.max(0, Math.min(1, (1.9 - shape) / 1.1));
        const right = wide ? END + R : HALF + 0.5;
        const target = new THREE.Vector3(view === "end" ? 0 : (right - HALF - 0.5) / 2, view === "end" ? 0 : wide ? 0.15 + 0.35 * slant : -0.2, 0);
        const way = (view === "front" ? new THREE.Vector3(0, 0.12, 1) : view === "end" ? new THREE.Vector3(1, 0.0001, 0) : new THREE.Vector3(0.64 + 0.42 * slant, 0.44 + 0.06 * slant, 1)).normalize();
        const corners = [-HALF - 0.5, right].flatMap((x) => [FLOOR, R].flatMap((y) => [-R, R].map((z) => new THREE.Vector3(x, y, z))));
        const camera = (get().camera as THREE.PerspectiveCamera).clone();
        camera.aspect = shape;
        camera.updateProjectionMatrix();
        const fits = (far: number) => {
            camera.position.copy(way).multiplyScalar(far).add(target);
            camera.lookAt(target);
            camera.updateMatrixWorld();
            return corners.every((e) => { const v = e.clone().project(camera); return Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.8 && v.z < 1; });
        };
        let [low, high] = [view === "end" ? 9 : 5, 60];
        for (let i = 0; i < 18; i++) { const mid = (low + high) / 2; if (fits(mid)) high = mid; else low = mid; }
        return { target, from: way.multiplyScalar(high).add(target) };
    }, [view, wide, size.width, size.height, get]);
    useEffect(() => { moving.current = true; invalidate(); }, [goal, invalidate]);
    useFrame(({ camera, controls }, dt) => {
        const orbit = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
        if (!moving.current || !orbit) return;
        const pace = first.current ? 1 : 1 - Math.exp(-Math.min(dt, 0.05) * 5);
        camera.position.lerp(goal.from, pace);
        orbit.target.lerp(goal.target, pace);
        orbit.update();
        first.current = false;
        if (camera.position.distanceTo(goal.from) < 0.01) moving.current = false;
        else invalidate();
    });
    useEffect(() => {
        const orbit = get().controls as unknown as THREE.EventDispatcher<{ start: object }> | null;
        const stop = () => { moving.current = false; };
        orbit?.addEventListener("start", stop);
        return () => orbit?.removeEventListener("start", stop);
    });
    return null;
}

/** One arrow for each position along a rod. A wave makes a corkscrew of them, and the right twist straightens it. */
export default function Coil({ dark, state, total, covered, hit, pointed, onPoint, view }: Scene & { view: View }) {
    const c = COLORS[dark ? "dark" : "light"];
    const count = state.length;
    const x = (j: number) => -HALF + (2 * HALF * j) / (count - 1);
    const size = lengths(state);
    const close = count > 8;
    const joined = !covered && state.every((a) => long(a) > 1e-3);
    const naming = (j: number) => ({
        onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (!e.nativeEvent.buttons) onPoint(j); },
        onPointerOut: () => onPoint(null),
        onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onPoint(j); },
    });
    return (
        <Canvas flat frameloop="demand" dpr={[1, 2]} camera={{ position: [5, 5, 12], fov: 30 }} fallback={<p className="p-6">This browser can’t show 3D. Choose 2D above.</p>} aria-label="A row of arrows along a rod, one for each position. Drag to look around.">
            <hemisphereLight args={["#ffffff", dark ? "#3a4048" : "#c5ccd8", dark ? 2.2 : 2.5]} />
            <directionalLight position={[-3, 7, 5]} intensity={1.6} />
            <OrbitControls makeDefault enablePan={false} minDistance={4} maxDistance={45} />
            <Director view={view} wide={!!total} />

            <RoundedBox args={[(total ? END + R : HALF + 0.6) + HALF + 0.9, 0.22, 2.7]} radius={0.07} smoothness={3} position={[((total ? END + R : HALF + 0.6) - HALF - 0.9) / 2, FLOOR - 0.11, 0]}><meshStandardMaterial color={c.table} roughness={0.75} /></RoundedBox>
            <Stand x={-HALF - 0.5} c={c} /><Stand x={HALF + 0.5} c={c} />
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.035, 0.035, 2 * HALF + 1, 14]} /><meshStandardMaterial color={c.metal} metalness={0.45} roughness={0.35} /></mesh>

            {state.map((a, j) => (
                <group key={j} position={[x(j), 0, 0]}>
                    <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[R, pointed === j || hit === j ? 0.03 : 0.013, 10, 64]} /><meshStandardMaterial color={hit === j ? c.hit : pointed === j ? c.arrow : c.ring} /></mesh>
                    <mesh rotation={[0, Math.PI / 2, 0]} {...naming(j)}><circleGeometry args={[R, 48]} /><meshBasicMaterial color={covered ? c.foot : c.glass} transparent opacity={covered ? 0.34 : pointed === j ? 0.22 : close ? 0.04 : 0.07} side={THREE.DoubleSide} depthWrite={false} /></mesh>
                    {!covered && <Arrow length={R * size[j]} turn={angle(a)} color={hit === j ? c.hit : c.arrow} />}
                    <Html position={[0, FLOOR + 0.02, 1.18]} center zIndexRange={[5, 0]} className="pointer-events-none select-none"><span className={`tabular-nums ${close ? "text-sm" : "text-base"} ${hit === j ? "font-bold text-excited-ink" : pointed === j ? "font-bold text-action" : "text-muted"}`}>{j}</span></Html>
                </group>
            ))}
            {joined && <Line points={coil(state, size, x)} color={c.coil} lineWidth={2.5} />}

            {total && (
                <group position={[END, 0, 0]}>
                    <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[R, 0.045, 14, 72]} /><meshStandardMaterial color={c.sum} roughness={0.4} metalness={0.2} /></mesh>
                    <mesh rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[R, 48]} /><meshBasicMaterial color={c.sum} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
                    <Arrow length={R * long(total)} turn={angle(total)} color={c.sum} wide={1.8} />
                    <mesh position={[0, (FLOOR - R) / 2, 0]}><cylinderGeometry args={[0.05, 0.05, -FLOOR - R, 16]} /><meshStandardMaterial color={c.metal} metalness={0.45} roughness={0.35} /></mesh>
                    <mesh position={[0, FLOOR + 0.05, 0]}><cylinderGeometry args={[0.2, 0.23, 0.1, 28]} /><meshStandardMaterial color={c.foot} roughness={0.5} /></mesh>
                    <Html position={[0, FLOOR + 0.02, 1.18]} center zIndexRange={[5, 0]} className="pointer-events-none select-none whitespace-nowrap text-base font-semibold text-excited-ink">Sum</Html>
                </group>
            )}
        </Canvas>
    );
}
