import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line, OrbitControls, useCursor } from "@react-three/drei";
import * as THREE from "three";
import Ket from "../common/Ket";
import { COLORS } from "./colors";
import { angles, type Turn } from "../../lib/bloch";
import { norm, rotate, type Vec } from "../../lib/qubit";

/** Sphere coordinates have Z up; three.js has Y up. This keeps X, Y, Z right-handed. */
const at = ([x, y, z]: Vec): [number, number, number] => [x, z, -y];
const back = (v: THREE.Vector3): Vec => norm([v.x, -v.z, v.y]);

export interface Look { trail: boolean; angles: boolean; /** The line a gate turns the arrow about */ axis: boolean; thickness: number; length: number; arrow: string | null; path: string | null }

const POLES: [string, string, Vec][] = [
    ["0", "zero", [0, 0, 1]], ["1", "one", [0, 0, -1]], ["+", "plus", [1, 0, 0]], ["−", "minus", [-1, 0, 0]], ["+i", "plus i", [0, 1, 0]], ["−i", "minus i", [0, -1, 0]],
];

const ring = (point: (t: number) => Vec, from = 0, to = 2 * Math.PI, count = 72) =>
    Array.from({ length: count + 1 }, (_, i) => at(point(from + ((to - from) * i) / count)));
const EQUATOR = ring((t) => [Math.cos(t), Math.sin(t), 0]);
const FAINT = [
    ...[-0.5, 0.5].map((z) => ring((t) => [Math.cos(t) * Math.sqrt(1 - z * z), Math.sin(t) * Math.sqrt(1 - z * z), z])),
    ...[0, 1, 2, 3].map((k) => ring((t) => [Math.sin(t) * Math.cos((k * Math.PI) / 4), Math.sin(t) * Math.sin((k * Math.PI) / 4), Math.cos(t)])),
];

/** Clear in the middle, tinted at the edge, like a glass ball */
function Glass({ color }: { color: string }) {
    const uniforms = useMemo(() => ({ tint: { value: new THREE.Color(color) } }), [color]);
    return (
        <mesh key={color}>
            <sphereGeometry args={[1, 64, 48]} />
            <shaderMaterial
                transparent depthWrite={false} uniforms={uniforms}
                vertexShader="varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }"
                fragmentShader={"uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float edge = pow(1. - abs(dot(normalize(n), normalize(v))), 2.6); gl_FragColor = vec4(tint, .06 + .4 * edge);\n#include <colorspace_fragment>\n}"}
            />
        </mesh>
    );
}

function Arrow({ to, color }: { to: Vec; color: string }) {
    const turn = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...at(to)).normalize()), [to]);
    return (
        <group quaternion={turn}>
            <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.026, 0.026, 0.84, 24]} /><meshLambertMaterial color={color} /></mesh>
            <mesh position={[0, 0.91, 0]}><coneGeometry args={[0.08, 0.18, 32]} /><meshLambertMaterial color={color} /></mesh>
        </group>
    );
}

/** Takes hold of the arrow's tip and slides it over the sphere. */
function Handle({ at: point, color, onGrab, onDrag, onDrop }: { at: Vec; color: string; onGrab: () => void; onDrag: (v: Vec) => void; onDrop: () => void }) {
    const { camera, gl } = useThree();
    const [over, setOver] = useState(false);
    const [held, setHeld] = useState(false);
    const calls = useRef({ onDrag, onDrop });
    useEffect(() => { calls.current = { onDrag, onDrop }; });

    useEffect(() => {
        if (!held) return;
        const ray = new THREE.Raycaster();
        const ball = new THREE.Sphere(new THREE.Vector3(), 1);
        const move = (e: PointerEvent) => {
            const box = gl.domElement.getBoundingClientRect();
            ray.setFromCamera(new THREE.Vector2(((e.clientX - box.x) / box.width) * 2 - 1, 1 - ((e.clientY - box.y) / box.height) * 2), camera);
            const hit = new THREE.Vector3();
            // Off the edge, follow along the outline
            if (!ray.ray.intersectSphere(ball, hit)) ray.ray.closestPointToPoint(ball.center, hit);
            calls.current.onDrag(back(hit));
        };
        const end = () => { setHeld(false); calls.current.onDrop(); };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
        return () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", end);
            window.removeEventListener("pointercancel", end);
        };
    }, [held, camera, gl]);
    useCursor(over || held, held ? "grabbing" : "grab");

    return (
        <group position={at(point)}>
            <mesh><sphereGeometry args={[held || over ? 0.08 : 0.052, 24, 16]} /><meshLambertMaterial color={color} /></mesh>
            <mesh
                onPointerDown={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHeld(true); onGrab(); }}
                onPointerOver={() => setOver(true)} onPointerOut={() => setOver(false)}
            >
                <sphereGeometry args={[0.24, 12, 10]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
        </group>
    );
}

/** Free space round the ball, in pixels from each side of the canvas */
export interface Room { left: number; right: number; top: number; bottom: number }

const HALF = Math.tan((38 * Math.PI) / 360);
const REACH = 1.52; // the ball with its labels

/** The canvas fills the whole stage. This puts the ball, at a size that fits, in the part no window covers, and keeps the zoom when that part changes. */
function Fit({ room }: { room: Room }) {
    const { size, invalidate, get } = useThree();
    const usual = useRef(0);
    const { left, right, top, bottom } = room;
    useEffect(() => {
        const camera = get().camera as THREE.PerspectiveCamera;
        const least = Math.max(80, Math.min(size.width - left - right, size.height - top - bottom));
        const distance = (REACH * size.height) / (HALF * least);
        camera.position.setLength(distance * (usual.current ? camera.position.length() / usual.current : 1));
        usual.current = distance;
        camera.setViewOffset(size.width, size.height, (right - left) / 2, (bottom - top) / 2, size.width, size.height);
        invalidate();
    }, [size.width, size.height, left, right, top, bottom, get, invalidate]);
    return null;
}

/** A still of the ball, and where its labels go in it, from 0 to 1. A label without a colour is a ket */
export interface Shot { picture: HTMLCanvasElement; labels: { text: string; x: number; y: number; color?: string }[] }

/** Draws the scene once more as a large square, seen from where it is seen now, so a figure is as sharp from a phone as from a desk. */
function Camera({ shot, labels }: { shot: RefObject<(() => Shot) | null>; labels: { text: string; at: [number, number, number]; color?: string }[] }) {
    const { get } = useThree();
    useImperativeHandle(shot, () => () => {
        const { gl, scene, size, viewport } = get();
        const camera = get().camera.clone() as THREE.PerspectiveCamera;
        camera.position.setLength(REACH / HALF); // the whole ball, however far it is zoomed in
        camera.clearViewOffset();
        camera.aspect = 1;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        const picture = Object.assign(document.createElement("canvas"), { width: 1400, height: 1400 });
        try {
            gl.setPixelRatio(2.5);
            gl.setSize(560, 560, false);
            gl.render(scene, camera);
            picture.getContext("2d")!.drawImage(gl.domElement, 0, 0, 1400, 1400);
        } finally {
            gl.setPixelRatio(viewport.dpr);
            gl.setSize(size.width, size.height);
            gl.render(scene, get().camera);
        }
        return { picture, labels: labels.map(({ text, at: p, color }) => { const v = new THREE.Vector3(...p).project(camera); return { text, color, x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; }) };
    }, [get, labels]);
    return null;
}

interface Props {
    room: Room;
    /** Filled in with a way to take a still */
    shot: RefObject<(() => Shot) | null>;
    dark: boolean;
    vector: Vec;
    trail: Vec[];
    /** The axis being turned about, while a gate plays */
    axis: Vec | null;
    /** Where the rotation being set up would go */
    preview: { from: Vec; turn: Turn } | null;
    look: Look;
    onPole: (v: Vec) => void;
    onDrag: (v: Vec) => void;
    onDrop: () => void;
}

export default function Sphere({ room, shot, dark, vector, trail, axis, preview, look, onPole, onDrag, onDrop }: Props) {
    const [held, setHeld] = useState(false);
    const c = COLORS[dark ? "dark" : "light"];
    const arrow = look.arrow ?? c.arrow;
    const path = look.path ?? c.path;
    const { theta, phi } = angles(vector);
    const [t, f] = [(theta * Math.PI) / 180, (phi * Math.PI) / 180];
    const tube = useMemo(() => {
        if (trail.length < 3) return null;
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trail.map((v) => new THREE.Vector3(...at(v)).multiplyScalar(1.002))), Math.min(1200, trail.length * 2), look.thickness, 8, false);
    }, [trail, look.thickness]);
    useEffect(() => () => tube?.dispose(), [tube]);
    const ghost = useMemo(() => {
        if (!preview || Math.abs(preview.turn.angle) < 0.02) return null;
        return Array.from({ length: 41 }, (_, i) => at(rotate(preview.from, preview.turn.axis, (preview.turn.angle * i) / 40)));
    }, [preview]);
    const signs = useMemo(() => {
        const kets = POLES.map(([label, , v]) => ({ text: `|${label}⟩`, at: at(v.map((x) => x * 1.29) as Vec), color: undefined as string | undefined }));
        if (look.angles && theta > 1) {
            kets.push({ text: "θ", at: at([Math.sin(t / 2) * Math.cos(f) * 0.42, Math.sin(t / 2) * Math.sin(f) * 0.42, Math.cos(t / 2) * 0.42]), color: c.excited });
            if (phi > 1 && theta < 179) kets.push({ text: "φ", at: at([Math.cos(f / 2) * 0.54, Math.sin(f / 2) * 0.54, 0]), color: c.phase });
        }
        return kets;
    }, [look.angles, theta, phi, t, f, c]);
    const spin = axis ?? preview?.turn.axis;

    return (
        <Canvas flat frameloop="demand" dpr={[1, 2]} gl={{ preserveDrawingBuffer: true, alpha: true }} camera={{ position: at([3.7, 2.31, 1.42]), fov: 38 }} aria-label="Bloch sphere. Drag to look around, or drag the tip of the arrow to move the qubit.">
            <OrbitControls makeDefault enabled={!held} enablePan={false} minDistance={1.8} maxDistance={30} rotateSpeed={0.8} />
            <Fit room={room} />
            <Camera shot={shot} labels={signs} />
            {/* Enough shade to look round, while the colour stays the one chosen */}
            <ambientLight intensity={2.3} />
            <directionalLight position={[3, 5, 2]} intensity={1.1} />
            <Glass color={c.rim} />
            {FAINT.map((points, i) => <Line key={i} points={points} color={c.wire} lineWidth={0.8} transparent opacity={0.28} />)}
            <Line points={EQUATOR} color={c.wire} lineWidth={1.6} />
            {([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec[]).map((v, i) => <Line key={i} points={[at(v.map((x) => -x * 1.12) as Vec), at(v.map((x) => x * 1.12) as Vec)]} color={c.wire} lineWidth={1.2} />)}

            {look.angles && theta > 1 && (
                <>
                    <Line points={ring((s) => [Math.sin(s) * Math.cos(f) * 0.3, Math.sin(s) * Math.sin(f) * 0.3, Math.cos(s) * 0.3], 0, t, 32)} color={c.excited} lineWidth={3} />
                    <Html position={at([Math.sin(t / 2) * Math.cos(f) * 0.42, Math.sin(t / 2) * Math.sin(f) * 0.42, Math.cos(t / 2) * 0.42])} center className="pointer-events-none select-none text-base font-semibold text-excited-ink">θ</Html>
                    {phi > 1 && theta < 179 && (
                        <>
                            <Line points={ring((s) => [Math.cos(s) * 0.4, Math.sin(s) * 0.4, 0], 0, f, 48)} color={c.phase} lineWidth={3} />
                            <Html position={at([Math.cos(f / 2) * 0.54, Math.sin(f / 2) * 0.54, 0])} center className="pointer-events-none select-none text-base font-semibold text-phase">φ</Html>
                        </>
                    )}
                    <Line points={[at(vector), at([vector[0], vector[1], 0]), at([0, 0, 0])]} color={c.phase} lineWidth={1.4} dashed dashSize={0.05} gapSize={0.04} />
                </>
            )}

            {look.trail && tube && <mesh geometry={tube}><meshBasicMaterial color={path} transparent opacity={0.9} /></mesh>}
            {ghost && <Line points={ghost} color={c.phase} lineWidth={3} dashed dashSize={0.07} gapSize={0.05} />}
            {look.axis && spin && <Line points={[at(spin.map((x) => -x * 1.3) as Vec), at(spin.map((x) => x * 1.3) as Vec)]} color={c.phase} lineWidth={2.5} />}

            <Arrow to={vector} color={arrow} />
            <Handle at={vector} color={arrow} onGrab={() => setHeld(true)} onDrag={onDrag} onDrop={() => { setHeld(false); onDrop(); }} />

            {POLES.map(([label, says, v]) => (
                <Html key={label} position={at(v.map((x) => x * 1.29) as Vec)} center zIndexRange={[5, 0]}>
                    <button onClick={() => onPole(v)} aria-label={`Set the qubit to ket ${says}`} title="Set the qubit here" className="flex size-11 select-none items-center justify-center rounded-full text-lg font-bold transition-colors hover:bg-ink hover:text-bg"><Ket>{label}</Ket></button>
                </Html>
            ))}
        </Canvas>
    );
}
