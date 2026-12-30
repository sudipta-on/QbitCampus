import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { angleOf, type Basis, type Bit, type Round } from "../../lib/bb84";
import type { Instrument } from "./instruments";
import { advance, ARM, COLORS, X, type Clock, type Part, type Wave } from "./flight";

const HIGH = 1.15; // the beam above the table
type Palette = (typeof COLORS)["light"];

export type View = "whole" | "alice" | "eve" | "bob" | "follow";
interface Props {
    dark: boolean;
    round: Round | null;
    part: Part;
    clock: React.RefObject<Clock>;
    playing: boolean;
    speed: number;
    /** Eve has her instruments on the bench */
    tapped: boolean;
    view: View;
    onPart: (part: Part) => void;
    onOver: () => void;
    /** The learner has taken hold of the camera */
    onGrab: () => void;
    /** The piece whose name is showing */
    pointed: Instrument | null;
    onPoint: (id: Instrument | null) => void;
}

/** What a piece needs so that it can be pointed at or tapped. The nearest one wins; a drag doesn't count */
const naming = (id: Instrument, onPoint: Props["onPoint"]) => ({
    onPointerMove: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); if (!e.nativeEvent.buttons) onPoint(id); },
    onPointerOut: () => onPoint(null),
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onPoint(id); },
});

/** An unseen block around a piece, easier to hit than its thin parts, and a ring at its foot while its name shows */
function Named({ id, x, z = 0, size, pointed, onPoint, c }: { id: Instrument; x: number; z?: number; size: [number, number, number]; c: Palette } & Pick<Props, "pointed" | "onPoint">) {
    return (
        <group position={[x, 0, z]}>
            <mesh visible={false} position={[0, HIGH, 0]} {...naming(id, onPoint)}><boxGeometry args={size} /></mesh>
            {pointed === id && <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.42, 0.03, 12, 56]} /><meshBasicMaterial color={c.zero} /></mesh>}
        </group>
    );
}

/** A ring with a slot that shows the angle it is set to */
function Wheel({ x, angle, color, c }: { x: number; angle: number; color: string; c: Palette }) {
    const slot = useRef<THREE.Group>(null);
    const { invalidate } = useThree();
    const goal = ((90 - angle) * Math.PI) / 180;
    useEffect(() => { invalidate(); }, [goal, invalidate]);
    useFrame((_, dt) => {
        const g = slot.current!;
        const off = goal - g.rotation.x;
        if (Math.abs(off) < 0.002) { g.rotation.x = goal; return; }
        g.rotation.x += off * Math.min(1, dt * 9);
        invalidate();
    });
    return (
        <group position={[x, HIGH, 0]}>
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.5, 0.06, 16, 56]} /><meshStandardMaterial color={c.wheel} roughness={0.45} metalness={0.3} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.46, 0.46, 0.02, 48]} /><meshStandardMaterial color={c.glass} transparent opacity={0.22} depthWrite={false} /></mesh>
            <group ref={slot} rotation={[goal, 0, 0]}>
                <mesh><boxGeometry args={[0.05, 0.94, 0.055]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} /></mesh>
                {[-0.5, 0.5].map((y) => <mesh key={y} position={[0, y, 0]}><sphereGeometry args={[0.085, 16, 12]} /><meshStandardMaterial color={color} /></mesh>)}
            </group>
            <Post c={c} top={-0.55} />
        </group>
    );
}
function Post({ c, top }: { c: Palette; top: number }) {
    const tall = HIGH + top;
    return (
        <>
            <mesh position={[0, top - tall / 2, 0]}><cylinderGeometry args={[0.055, 0.055, tall, 16]} /><meshStandardMaterial color={c.metal} metalness={0.5} roughness={0.35} /></mesh>
            <mesh position={[0, -HIGH + 0.04, 0]}><cylinderGeometry args={[0.2, 0.22, 0.08, 24]} /><meshStandardMaterial color={c.body} roughness={0.5} /></mesh>
        </>
    );
}
function Box({ x, z = 0, size, color, c, children }: { x: number; z?: number; size: [number, number, number]; color?: string; c: Palette; children?: React.ReactNode }) {
    return (
        <group position={[x, HIGH, z]}>
            <RoundedBox args={size} radius={0.07} smoothness={3}><meshStandardMaterial color={color ?? c.body} roughness={0.5} metalness={0.15} /></RoundedBox>
            {children}
            <Post c={c} top={-size[1] / 2} />
        </group>
    );
}

/** A detector lights up in the colour of its bit when the photon lands in it */
function Detector({ x, z, bit, lit, turn = 0, c }: { x: number; z: number; bit: Bit; lit: boolean; turn?: number; c: Palette }) {
    const color = bit ? c.one : c.zero;
    return (
        <Box x={x} z={z} size={[0.62, 0.62, 0.62]} color={c.counts[bit]} c={c}>
            <group rotation={[0, turn, 0]}>
                <mesh position={[-0.33, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.06, 32]} /><meshStandardMaterial color={lit ? color : c.off} emissive={color} emissiveIntensity={lit ? 0.9 : 0} /></mesh>
            </group>
            <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.1, 0.12, 0.08, 24]} /><meshStandardMaterial color={lit ? color : c.off} emissive={color} emissiveIntensity={lit ? 1.1 : 0} /></mesh>
            {lit && <mesh><sphereGeometry args={[0.72, 32, 24]} /><meshBasicMaterial color={color} transparent opacity={0.12} depthWrite={false} /></mesh>}
        </Box>
    );
}

const SHAPE = new THREE.CylinderGeometry(0.03, 0.03, 1.5, 8, 150, true).rotateZ(Math.PI / 2);
const VERTEX = `uniform float time; uniform float tall; varying float env;
void main(){ vec3 p = position; env = exp(-pow(p.x / .34, 2.)); p.y += tall * env * cos(p.x * 24. - time * 13.); p.y += normal.y * .0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
const FRAGMENT = `uniform vec3 tint; varying float env; void main(){ gl_FragColor = vec4(tint, smoothstep(.02, .3, env));
#include <colorspace_fragment>
}`;

/** One photon: a short burst of light. The plane it swings in is its polarisation, marked by the double arrow. */
function Photon({ hold, c }: { hold: React.RefObject<THREE.Group | null>; c: Palette }) {
    const uniforms = useMemo(() => ({ time: { value: 0 }, tall: { value: 0.4 }, tint: { value: new THREE.Color(c.plain) } }), [c]);
    return (
        <group ref={hold} visible={false}>
            <mesh geometry={SHAPE} frustumCulled={false}><shaderMaterial key={c.plain} transparent depthWrite={false} uniforms={uniforms} vertexShader={VERTEX} fragmentShader={FRAGMENT} /></mesh>
            <mesh><sphereGeometry args={[0.3, 28, 20]} /><meshBasicMaterial transparent opacity={0.18} depthWrite={false} /></mesh>
            <mesh><cylinderGeometry args={[0.018, 0.018, 1.1, 8]} /><meshBasicMaterial /></mesh>
            {[1, -1].map((s) => <mesh key={s} position={[0, 0.6 * s, 0]} rotation={[s > 0 ? 0 : Math.PI, 0, 0]}><coneGeometry args={[0.065, 0.16, 16]} /><meshBasicMaterial /></mesh>)}
        </group>
    );
}
function show(group: THREE.Group | null, wave: Wave | undefined, time: number, c: Palette) {
    if (!group) return;
    group.visible = !!wave;
    if (!wave) return;
    const color = wave.bit === null ? c.plain : wave.bit ? c.one : c.zero;
    group.position.set(wave.x, HIGH, wave.z);
    group.rotation.order = "YXZ";
    group.rotation.set(((90 - wave.angle) * Math.PI) / 180, wave.z > 0 ? -Math.PI / 2 : 0, 0);
    group.children.forEach((child, i) => {
        const material = (child as THREE.Mesh).material as THREE.ShaderMaterial & THREE.MeshBasicMaterial;
        if (i) { material.color.set(color); return; }
        material.uniforms.time.value = time;
        material.uniforms.tall.value = 0.42 * wave.size;
        material.uniforms.tint.value.set(color);
    });
    group.children[1].scale.setScalar(0.6 + 0.6 * wave.size);
}

/** Runs the photon along the bench and says which part of the way it is on. */
function Flight({ round, playing, speed, clock, c, spot, onPart, onOver }: Pick<Props, "round" | "clock" | "playing" | "speed" | "onPart" | "onOver"> & { c: Palette; spot: React.RefObject<THREE.Vector3> }) {
    const [one, two] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
    useFrame((_, dt) => {
        if (!round) { show(one.current, undefined, 0, c); show(two.current, undefined, 0, c); return; }
        const { pose: p, moved, ended } = advance(clock.current, round, playing ? Math.min(dt, 0.06) * speed : 0);
        show(one.current, p.waves[0], clock.current.t, c);
        show(two.current, p.waves[1], clock.current.t, c);
        if (p.waves[0]) spot.current.set(p.waves[0].x, HIGH, 0);
        if (moved) onPart(p.part);
        if (ended) onOver();
    });
    return <><Photon hold={one} c={c} /><Photon hold={two} c={c} /></>;
}

/** What has to be in the picture */
const EDGES = [[-5.9, 0], [-5.9, 2.5], [5.9, 0], [5.9, 2.5]].flatMap(([x, y]) => [-1.3, 1.9].map((z) => new THREE.Vector3(x, y, z)));

/** Flies the camera to the chosen view, and keeps behind the photon when asked to follow it. */
function Director({ view, spot }: { view: View; spot: React.RefObject<THREE.Vector3> }) {
    const { size, get, invalidate } = useThree();
    const moving = useRef(true);
    const first = useRef(true);
    const goal = useMemo(() => {
        const narrow = size.width / size.height;
        const close: Partial<Record<View, [number, number, number]>> = { alice: [-4.4, HIGH, 0], eve: [0, HIGH, 0], bob: [4.5, 0.95, 0.5] };
        const at = close[view];
        if (at) {
            const target = new THREE.Vector3(...at);
            const far = (view === "bob" ? 2.1 : 1.7) / Math.min(0.75, narrow * 0.62);
            return { target, from: new THREE.Vector3(view === "bob" ? -0.5 : 0.55, 0.5, 1).normalize().multiplyScalar(far * 1.75).add(target) };
        }
        // On a narrow screen the bench is seen more from its end, which makes it shorter
        const slant = Math.max(0, Math.min(1, (1.75 - narrow) / 0.9));
        const target = new THREE.Vector3(0, 0.85, 0.2);
        const way = new THREE.Vector3(-0.12 - 0.75 * slant, 0.5 + 0.14 * slant, 1).normalize();
        const camera = (get().camera as THREE.PerspectiveCamera).clone();
        camera.aspect = narrow;
        camera.updateProjectionMatrix();
        const fits = (far: number) => {
            camera.position.copy(way).multiplyScalar(far).add(target);
            camera.lookAt(target);
            camera.updateMatrixWorld();
            return EDGES.every((e) => { const v = e.clone().project(camera); return Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.9; });
        };
        let [low, high] = [4, 50];
        for (let i = 0; i < 18; i++) { const mid = (low + high) / 2; if (fits(mid)) high = mid; else low = mid; }
        return { target, from: way.multiplyScalar(high).add(target) };
    }, [view, size.width, size.height, get]);
    useEffect(() => { moving.current = true; invalidate(); }, [goal, invalidate]);
    useFrame(({ camera, controls }, dt) => {
        const orbit = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
        if (!moving.current || !orbit) return;
        const follow = view === "follow";
        const target = follow ? spot.current : goal.target;
        const from = follow ? spot.current.clone().add(new THREE.Vector3(-3.1, 1.5, 3.3)) : goal.from;
        const pace = first.current ? 1 : 1 - Math.exp(-dt * (follow ? 5 : 4));
        camera.position.lerp(from, pace);
        orbit.target.lerp(target, pace);
        orbit.update();
        first.current = false;
        if (!follow && camera.position.distanceTo(from) < 0.01) moving.current = false;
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

const Sign = ({ at, children }: { at: [number, number, number]; children: React.ReactNode }) => <Html position={at} center zIndexRange={[5, 0]} className="pointer-events-none select-none whitespace-nowrap">{children}</Html>;
const Plate = ({ name, says, spy }: { name: string; says: string; spy?: boolean }) => (
    <span className="flex flex-col items-center rounded-lg bg-surface/90 px-2.5 py-1 leading-tight shadow-sm"><b className={`text-base font-semibold ${spy ? "text-danger" : ""}`}>{name}</b><span className="text-sm tabular-nums text-muted">{says}</span></span>
);

const dots = (() => {
    const all: number[] = [];
    for (let x = -5.75; x <= 5.8; x += 0.5) for (let z = -1.25; z <= 2.3; z += 0.5) all.push(x, 0.004, z);
    return new Float32Array(all);
})();

/** The optical bench: Alice's laser and wheel, the channel, Eve's tap, and Bob's cube with its two detectors. */
export default function Bench({ dark, round, part, clock, playing, speed, tapped, view, onPart, onOver, onGrab, pointed, onPoint }: Props) {
    const c = COLORS[dark ? "dark" : "light"];
    const spot = useRef(new THREE.Vector3(X.laser, HIGH, 0));
    const color = (b: Bit) => (b ? c.one : c.zero);
    const basis = (b: Basis | undefined) => angleOf(0, b ?? "+");
    const seen = !!round?.eve && part !== "ready" && part !== "flying";
    const named = { c, pointed, onPoint };
    return (
        <Canvas flat frameloop={round && playing ? "always" : "demand"} dpr={[1, 2]} camera={{ position: [-1.5, 6, 11], fov: 32 }} fallback={<p className="p-6">This browser can’t show 3D. Choose 2D above.</p>} aria-label="An optical bench with Alice on the left and Bob on the right. Drag to look around.">
            <hemisphereLight args={["#ffffff", dark ? "#3a4048" : "#c5ccd8", dark ? 2.2 : 2.5]} />
            <directionalLight position={[-3, 7, 5]} intensity={1.6} />
            <OrbitControls makeDefault enablePan={false} minDistance={3} maxDistance={40} maxPolarAngle={1.5} onStart={onGrab} />
            <Director view={view} spot={spot} />

            <RoundedBox args={[12.2, 0.3, 4.1]} radius={0.08} smoothness={3} position={[0, -0.16, 0.5]} {...naming("table", onPoint)}><meshStandardMaterial color={c.table} roughness={0.75} /></RoundedBox>
            <mesh position={[0, -0.36, 0.5]}><boxGeometry args={[11.9, 0.12, 3.8]} /><meshStandardMaterial color={c.edge} /></mesh>
            <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[dots, 3]} /></bufferGeometry><pointsMaterial color={c.hole} size={0.07} /></points>

            <Box x={X.laser - 0.2} size={[1.15, 0.62, 0.62]} color={c.laser} c={c}><mesh position={[0.62, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.16, 0.14, 24]} /><meshStandardMaterial color={c.metal} metalness={0.5} roughness={0.35} /></mesh></Box>
            <Wheel x={X.alice} angle={round ? angleOf(round.bit, round.basis) : 0} color={round ? color(round.bit) : c.metal} c={c} />

            <Line points={[[X.laser + 0.5, HIGH, 0], [tapped ? X.eveIn : X.end - 0.4, HIGH, 0]]} color={c.glass} lineWidth={1.4} transparent opacity={0.55} dashed dashSize={0.12} gapSize={0.09} />
            {tapped && <Line points={[[X.eveOut, HIGH, 0], [X.end - 0.4, HIGH, 0]]} color={c.glass} lineWidth={1.4} transparent opacity={0.55} dashed dashSize={0.12} gapSize={0.09} />}
            <Line points={[[X.cube, HIGH, 0], [X.cube, HIGH, ARM - 0.4]]} color={c.glass} lineWidth={1.4} transparent opacity={0.55} dashed dashSize={0.12} gapSize={0.09} />
            {(tapped ? [[-3.1, -1.3], [1.3, 2.3]] : [[-3.1, 2.3]]).map(([a, b]) => <mesh key={a} position={[(a + b) / 2, HIGH, 0]} rotation={[0, 0, Math.PI / 2]} {...naming("channel", onPoint)}><cylinderGeometry args={[0.74, 0.74, b - a, 48, 1, true]} /><meshStandardMaterial color={pointed === "channel" ? c.zero : c.glass} transparent opacity={pointed === "channel" ? 0.26 : 0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>)}
            {(tapped ? [-3.1, -1.3, 1.3, 2.3] : [-3.1, 2.3]).map((x) => <group key={x} position={[x, HIGH, 0]}><mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.74, 0.03, 12, 56]} /><meshStandardMaterial color={c.metal} metalness={0.4} roughness={0.4} /></mesh><Post c={c} top={-0.76} /></group>)}

            {tapped && (
                <>
                    <Wheel x={X.eveIn} angle={basis(round?.eve?.basis)} color={c.eve} c={c} />
                    <Box x={0} size={[0.8, 0.66, 0.66]} color={c.spy} c={c}><mesh position={[0, 0.37, 0]}><cylinderGeometry args={[0.1, 0.12, 0.08, 24]} /><meshStandardMaterial color={seen ? color(round!.eve!.bit) : c.eve} emissive={seen ? color(round!.eve!.bit) : c.eve} emissiveIntensity={part === "eve" ? 1.1 : 0.2} /></mesh></Box>
                    <Wheel x={X.eveOut} angle={round?.eve && seen ? angleOf(round.eve.bit, round.eve.basis) : 0} color={c.eve} c={c} />
                    <Sign at={[0, 2.35, 0]}><Plate name="Eve" spy says={!round ? "listening" : !round.eve ? "lets it pass" : seen ? `${round.eve.basis} reads ${round.eve.bit}` : `${round.eve.basis} basis`} /></Sign>
                </>
            )}

            <Wheel x={X.bob} angle={basis(round?.bobBasis)} color={c.metal} c={c} />
            <group position={[X.cube, HIGH, 0]}>
                <mesh><boxGeometry args={[0.72, 0.72, 0.72]} /><meshStandardMaterial color={c.cube} transparent opacity={0.28} depthWrite={false} roughness={0.1} /></mesh>
                <mesh rotation={[0, -Math.PI / 4, 0]}><planeGeometry args={[1.01, 0.72]} /><meshStandardMaterial color={c.cube} transparent opacity={0.5} side={THREE.DoubleSide} depthWrite={false} /></mesh>
                <Post c={c} top={-0.36} />
            </group>
            <Detector x={X.end} z={0} bit={0} lit={part === "click" && round?.bobBit === 0} c={c} />
            <Detector x={X.cube} z={ARM} bit={1} lit={part === "click" && round?.bobBit === 1} turn={Math.PI / 2} c={c} />
            <Sign at={[X.end + 0.05, HIGH + 0.62, 0]}><b className="text-lg font-bold" style={{ color: c.zero }}>0</b></Sign>
            <Sign at={[X.cube, HIGH + 0.62, ARM]}><b className="text-lg font-bold" style={{ color: c.one }}>1</b></Sign>

            <Sign at={[-4.5, 2.35, 0]}><Plate name="Alice" says={round ? `bit ${round.bit}, ${round.basis} basis` : "ready"} /></Sign>
            <Sign at={[3.3, 2.45, 0]}><Plate name="Bob" says={!round ? "ready" : part === "click" ? `${round.bobBasis} reads ${round.bobBit}` : `${round.bobBasis} basis`} /></Sign>
            <Named id="laser" x={X.laser - 0.2} size={[1.35, 0.8, 0.8]} {...named} />
            <Named id="alice" x={X.alice} size={[0.5, 1.25, 1.2]} {...named} />
            {tapped && <><Named id="eveIn" x={X.eveIn} size={[0.5, 1.25, 1.2]} {...named} /><Named id="eveBox" x={0} size={[0.85, 0.85, 0.75]} {...named} /><Named id="eveOut" x={X.eveOut} size={[0.5, 1.25, 1.2]} {...named} /></>}
            <Named id="bob" x={X.bob} size={[0.5, 1.25, 1.2]} {...named} />
            <Named id="cube" x={X.cube} size={[0.78, 0.78, 0.78]} {...named} />
            <Named id="zero" x={X.end} size={[0.72, 0.85, 0.72]} {...named} />
            <Named id="one" x={X.cube} z={ARM} size={[0.72, 0.85, 0.72]} {...named} />
            <Flight round={round} playing={playing} speed={speed} clock={clock} c={c} spot={spot} onPart={onPart} onOver={onOver} />
        </Canvas>
    );
}
