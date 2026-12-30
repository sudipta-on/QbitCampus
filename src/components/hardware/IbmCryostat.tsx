import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { OrbitControls as Controls } from "three-stdlib";
import * as THREE from "three";
import { pieces } from "../../content/hardware";
import { heavyHex } from "../../lib/lattice";
import Shell, { Lid, Studio, type Cover } from "./CryostatShell";

/** Where a signal is: which cable run (0 is the top one) and which way it is heading. */
export interface SignalAt { level: number; way: "down" | "up" }

export interface ModelProps {
    selected: string | null;
    /** `piece` is the smaller thing that was hit, if any */
    onSelect: (id: string, piece: string | null) => void;
    /** Smaller component picked out within the selected part */
    piece: string | null;
    names: Record<string, string>;
    /** Pulls every stage apart */
    spread: boolean;
    cover: Cover;
    pulse: number; // changes each time a signal is requested
    onSignal: (at: SignalAt | null) => void;
    /** Qubit lit on the chip */
    qubit: number;
    dark: boolean;
    reduced: boolean;
}

/* Simplified and not to scale: plate order, wiring, chip layers and chip layout are real. */
const PLATES = [
    { id: "50k", y: 2.35, r: 1.5, label: "50 K" },
    { id: "4k", y: 1.5, r: 1.32, label: "4 K" },
    { id: "still", y: 0.65, r: 1.1, label: "1 K" },
    { id: "cold", y: -0.1, r: 0.98, label: "0.1 K" },
    { id: "mxc", y: -0.85, r: 0.86, label: "0.015 K" },
];
const CHIP_Y = -1.75;
const GOLD = "#d9a441";
const COPPER = "#b9683c";
const STEEL = "#aab2bd";
const DARK = "#3d444d";

/** Heights where something is attached: the top, five plates, the chip. */
const STOPS = [2.95, ...PLATES.map((p) => p.y), CHIP_Y + 0.47];
const CHIP_STOP = STOPS.length - 1;
const CABLES = 14;
const DRIVE = 2;
const READOUT = 6;
const AMPLIFIED = [5, 6, 7];

/* ------------------------------------------------------------- Geometry */
const cableAngle = (i: number) => (i / CABLES) * Math.PI * 2 + 0.2;
const cableRadius = (stop: number) => (stop === CHIP_STOP ? 0.2 : 0.62 - stop * 0.035);

/** One cable run between two stops, with a bend for thermal contraction. */
function cable(i: number, level: number) {
    const angle = cableAngle(i);
    const top = STOPS[level];
    const height = top - STOPS[level + 1];
    const point = (r: number, y: number, twist = 0) => new THREE.Vector3(Math.cos(angle + twist) * r, y, Math.sin(angle + twist) * r);
    const [r0, r1] = [cableRadius(level), cableRadius(level + 1)];
    return new THREE.CatmullRomCurve3([
        point(r0, top), point(r0, top - height * 0.25),
        point(r0 + 0.14, top - height * 0.42, 0.12), point(r0 + 0.14, top - height * 0.6, 0.12),
        point(r1, top - height * 0.78), point(r1, top - height),
    ]);
}
const CURVES = STOPS.slice(0, -1).map((_, level) => Array.from({ length: CABLES }, (_, i) => cable(i, level)));
const TUBES = CURVES.map((run) => run.map((c) => new THREE.TubeGeometry(c, 28, 0.014, 6)));

/** Distance travelled at the start of each run, for the signal */
const LENGTHS = CURVES.map((run) => run[DRIVE].getLength());
const STARTS = LENGTHS.map((_, l) => LENGTHS.slice(0, l).reduce((a, b) => a + b, 0));
const TOTAL = LENGTHS.reduce((a, b) => a + b, 0);

/** A drilled plate, as in a real refrigerator */
const PLATE_SHAPES = PLATES.map(({ r }, p) => {
    const shape = new THREE.Shape().absarc(0, 0, r, 0, Math.PI * 2, false);
    const hole = (a: number, at: number, size: number) => shape.holes.push(new THREE.Path().absarc(Math.cos(a) * at, Math.sin(a) * at, size, 0, Math.PI * 2, true));
    if (p < 4) for (let k = 0; k < 3; k++) hole((k / 3) * Math.PI * 2 + 1.75, r - 0.27, 0.13);
    for (let k = 0; k < 6; k++) hole((k / 6) * Math.PI * 2 + 0.2, 0.24, 0.05);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 72 });
    return g.rotateX(Math.PI / 2).translate(0, 0.025, 0);
});

const place = (at: [number, number, number][], turn = false) => at.map(([x, y, z]) => {
    const m = new THREE.Matrix4();
    if (turn) m.makeRotationY(-Math.atan2(z, x));
    return m.setPosition(x, y, z);
});
const ring = (count: number, r: number, y: number): [number, number, number][] =>
    Array.from({ length: count }, (_, k) => { const a = (k / count) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const onCables = (which: number[], stop: number, y: number): [number, number, number][] =>
    which.map((i) => [Math.cos(cableAngle(i)) * cableRadius(stop), y, Math.sin(cableAngle(i)) * cableRadius(stop)]);
const DRIVES = Array.from({ length: CABLES }, (_, i) => i).filter((i) => !AMPLIFIED.includes(i));

/** Coil that precools the incoming helium between the still and the cold plate */
const COIL = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, k) => {
        const a = (k / 89) * Math.PI * 12;
        return new THREE.Vector3(0.72 + Math.cos(a) * 0.13, 0.5 - (k / 89) * 0.42, 0.18 + Math.sin(a) * 0.13);
    })), 260, 0.017, 6);

/* ----------------------------------------------------------------- Chip */
const CELL = 0.052;
const qubitAt = ({ col, row }: { col: number; row: number }) => new THREE.Vector3((col - 7.5) * CELL, (7 - row) * CELL, 0.014);
const QUBITS = heavyHex.qubits.map(qubitAt);
const lines = (points: THREE.Vector3[]) => new THREE.BufferGeometry().setFromPoints(points);
const LINKS = lines(heavyHex.links.flatMap(([a, b]) => [QUBITS[a], QUBITS[b]]));
/** Readout resonators are long wires folded up to save space */
const RESONATORS = lines(heavyHex.qubits.filter((_, i) => i % 2 === 0).flatMap((q) => {
    const c = qubitAt(q);
    const pts = Array.from({ length: 7 }, (_, k) => new THREE.Vector3(c.x + (k % 4 < 2 ? -0.018 : 0.018), c.y + 0.024 - Math.floor((k + 1) / 2) * 0.014, 0.014));
    return pts.slice(1).flatMap((p, k) => [pts[k], p]);
}));
/** Wiring comes in from the edges and turns once on its way to a qubit */
const WIRING = lines(heavyHex.qubits.filter((_, i) => i % 3 === 0).flatMap((q) => {
    const c = qubitAt(q);
    const edge = new THREE.Vector3(c.x < 0 ? -0.49 : 0.49, c.y + c.x * 0.12, 0.014);
    const bend = new THREE.Vector3(c.x + (c.x < 0 ? -0.05 : 0.05), edge.y, 0.014);
    return [edge, bend, bend, c];
}));
const VIAS = place(Array.from({ length: 208 }, (_, k): [number, number, number] => [((k % 16) - 7.5) * 0.058, (Math.floor(k / 16) - 6) * 0.066, 0.012]));
const LAYERS = [
    { name: "Interposer", face: "#2b2f36", ink: "#d2d8e0" },
    { name: "Wiring", face: "#3a2317", ink: "#ef9a68" },
    { name: "Readout", face: "#122a4d", ink: "#8dbcff" },
    { name: "Qubits", face: "#0d1830", ink: "#f1ba55" },
];

/* -------------------------------------------------------------- Signals */
/**
 * A microwave burst: a short envelope around a fast carrier wave, drawn on the cable itself.
 * `head` is how far it has got, measured along the whole line.
 */
const signalMaterial = (color: string, strength: number, along: number, length: number) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { head: { value: -9 }, color: { value: new THREE.Color(color) }, strength: { value: strength }, along: { value: along }, len: { value: length } },
    vertexShader: "varying float u; void main() { u = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying float u; uniform float head, strength, along, len; uniform vec3 color;
        void main() {
            float d = along + u * len - head;
            float envelope = exp(-d * d / 0.026);
            float carrier = 0.5 + 0.5 * cos(d * 80.0);
            gl_FragColor = vec4(color, strength * envelope * (0.3 + 0.7 * carrier));
        }`,
});
// Each attenuator weakens the drive; the amplifier at 4 K lifts the answer
const DOWN = [1, 1, 0.8, 0.8, 0.65, 0.5];
const UP = [1, 1, 0.55, 0.55, 0.55, 0.45];
const runs = (i: number, color: string, power: number[], r: number, dim: number) => CURVES.map((run, l) => ({
    level: l,
    geometry: new THREE.TubeGeometry(run[i], 80, r, 8),
    material: signalMaterial(color, power[l] * dim, STARTS[l], LENGTHS[l]),
}));
const SPEED = 2.5; // units a second
const PAUSE = 0.7; // seconds the qubit takes to answer

/* ---------------------------------------------------------------- Model */
function Instances({ at, piece, children }: { at: THREE.Matrix4[]; piece?: string; children: React.ReactNode }) {
    const mesh = useRef<THREE.InstancedMesh>(null);
    useLayoutEffect(() => {
        at.forEach((m, i) => mesh.current!.setMatrixAt(i, m));
        mesh.current!.instanceMatrix.needsUpdate = true;
        mesh.current!.computeBoundingSphere();
    }, [at]);
    return <instancedMesh ref={mesh} args={[undefined, undefined, at.length]} userData={{ piece }}>{children}</instancedMesh>;
}

const Metal = ({ color, rough = 0.3 }: { color: string; rough?: number }) => <meshStandardMaterial color={color} roughness={rough} metalness={0.82} emissive={color} emissiveIntensity={0} />;

function useStageParts() {
    return useMemo(() => ({
        bolts: PLATES.map((p) => place(ring(p.r > 1 ? 30 : 22, p.r - 0.06, 0.05))),
        attenuators: { "4k": 2, cold: 4, mxc: 5 } as Record<string, number>,
        amps: place(onCables(AMPLIFIED, 2, -0.19), true),
        isolators: place(onCables(AMPLIFIED, 5, -0.17), true),
        twpas: place(onCables(AMPLIFIED, 5, -0.29), true),
        filters: place(onCables(DRIVES, 5, -0.25), true),
        drives: (stop: number) => place(onCables(DRIVES, stop, -0.12)),
    }), []);
}

/** The smaller component a mesh belongs to */
function pieceOf(node: THREE.Object3D | null): string | null {
    for (let n = node; n; n = n.parent) if (n.userData.piece) return n.userData.piece;
    return null;
}

/** Where each component's number goes, from the middle of its plate. Numbers and names follow content/hardware.ts */
const TAGS: Record<string, [number, number, number]> = {
    cooler: [0.75, 0.55, -0.5], plate: [-0.95, 0.1, 0.5], hemt: [-0.62, -0.3, 0], att4: [0.5, -0.22, 0.45], pot: [-0.6, -0.2, 0.42], coil: [0.86, -0.35, 0.3],
    step: [-0.5, -0.25, 0.38], attc: [0.42, -0.2, 0.42], mixer: [-0.04, -0.2, 0.8], iso: [-0.58, -0.14, 0.1], twpa: [-0.55, -0.4, 0.1], filter: [0.52, -0.26, 0.2],
};

const damp = (from: number, to: number, k: number) => (Math.abs(from - to) < 0.002 ? to : from + (to - from) * k);

function Cryostat({ selected, piece, onSelect, names, spread, cover, pulse, onSignal, qubit, dark, reduced }: ModelProps) {
    const { camera, size, invalidate, gl } = useThree();
    const controls = useRef<Controls>(null);
    const root = useRef<THREE.Group>(null);
    const stops = useRef<(THREE.Group | null)[]>([]);
    const links = useRef<(THREE.Group | null)[]>([]);
    const layers = useRef<(THREE.Group | null)[]>([]);
    const lit = useRef<THREE.Mesh>(null);
    const flight = useRef<{ target: THREE.Vector3; distance: number; tilt: number; front?: boolean } | null>(null);
    const now = useRef({ offsets: STOPS.map(() => 0), open: 0, moving: true });
    const signal = useRef<{ time: number; last: string } | null>(null);
    const [hovered, setHovered] = useState<string | null>(null);
    const parts = useStageParts();
    const attenuators = useMemo(() => Object.fromEntries(Object.entries(parts.attenuators).map(([id, stop]) => [id, parts.drives(stop)])), [parts]);
    const waves = useMemo(() => ({
        down: [...runs(DRIVE, "#2f9bff", DOWN, 0.02, 1), ...runs(DRIVE, "#2f9bff", DOWN, 0.045, 0.4)],
        up: [...runs(READOUT, "#ff8d3f", UP, 0.02, 1), ...runs(READOUT, "#ff8d3f", UP, 0.045, 0.4)],
    }), []);
    useEffect(() => () => [...waves.down, ...waves.up].forEach((w) => { w.geometry.dispose(); w.material.dispose(); }), [waves]);

    /** How far each stop moves: the chosen stage gets room, and spreading gives every stage some. */
    const goal = useMemo(() => {
        const at = selected === "chip" ? CHIP_STOP : PLATES.findIndex((p) => p.id === selected) + 1;
        return STOPS.map((_, s) => (spread ? (3 - s) * 0.42 : 0) + (at > 0 ? (s < at ? 0.38 : s > at ? -0.5 : 0) : 0));
    }, [selected, spread]);

    const aspect = size.width / size.height;
    useEffect(() => {
        const plate = PLATES.findIndex((p) => p.id === selected);
        const half = (width: number, height: number) => Math.max(height / 2, width / 2 / aspect) / Math.tan((35 * Math.PI) / 360);
        const middle = (goal[0] + goal[CHIP_STOP]) / 2;
        flight.current =
            selected === "chip" ? { target: new THREE.Vector3(0.1, CHIP_Y + goal[CHIP_STOP], 0.42), distance: half(2.6, 2.1), tilt: 0, front: true }
            : plate >= 0 ? { target: new THREE.Vector3(0, PLATES[plate].y + goal[plate + 1] - (plate ? 0.3 : 0.05), 0), distance: half(3.7, 2.3) + 0.6, tilt: plate ? -0.2 : 0.24 }
            : { target: new THREE.Vector3(0, 0.5 + middle, 0), distance: half(5, 7.6 + goal[0] - goal[CHIP_STOP]) + 1.2, tilt: 0.24 };
        now.current.moving = true;
        invalidate();
    }, [selected, aspect, goal, invalidate]);

    useEffect(() => { now.current.moving = true; invalidate(); }, [hovered, piece, invalidate]);
    useEffect(() => { invalidate(); }, [qubit, dark, invalidate]);

    const report = useRef(onSignal);
    useEffect(() => { report.current = onSignal; }, [onSignal]);
    useEffect(() => {
        if (!pulse) return;
        signal.current = { time: 0, last: "" };
        now.current.moving = true;
        invalidate();
    }, [pulse, invalidate]);
    // Leaving part-way must not leave a burst stuck on the cable
    useEffect(() => () => { gl.domElement.style.cursor = ""; }, [gl]);

    useFrame((_, rawDelta) => {
        const delta = Math.min(rawDelta, 0.05);
        const k = reduced ? 1 : 1 - Math.exp(-delta * 6);
        const c = controls.current;

        if (flight.current && c) {
            const { target, distance, tilt, front } = flight.current;
            const offset = camera.position.clone().sub(c.target);
            const wanted = front ? new THREE.Vector3(0.95, 0.34, 1) : new THREE.Vector3(offset.x, Math.hypot(offset.x, offset.z) * tilt, offset.z);
            wanted.normalize().multiplyScalar(distance);
            c.target.lerp(target, k);
            offset.lerp(wanted, k).setLength(THREE.MathUtils.lerp(offset.length(), distance, k));
            camera.position.copy(c.target).add(offset);
            c.update();
            if (c.target.distanceTo(target) < 0.004 && offset.distanceTo(wanted) < 0.01) flight.current = null;
            invalidate();
        }

        const n = now.current;
        if (n.moving) {
            let still = true;
            const step = (from: number, to: number) => { const x = damp(from, to, k); if (x !== to) still = false; return x; };
            n.offsets = n.offsets.map((o, s) => step(o, goal[s]));
            n.open = step(n.open, selected === "chip" ? 1 : 0);
            stops.current.forEach((g, s) => { if (g) g.position.y = n.offsets[s]; });
            // Cables, posts and the coil stretch between the stops they join
            links.current.forEach((g, l) => {
                if (!g) return;
                const [top, bottom] = [STOPS[l], STOPS[l + 1]];
                g.scale.y = (top + n.offsets[l] - bottom - n.offsets[l + 1]) / (top - bottom);
                g.position.y = bottom + n.offsets[l + 1] - bottom * g.scale.y;
            });
            layers.current.forEach((g, i) => { if (g) g.position.z = 0.02 * i + n.open * 0.34 * i; });

            // Everything but the chosen part turns to glass, and what is under the mouse lights up
            root.current!.traverse((node) => {
                if (node.userData.can) return; // CryostatShell looks after its own
                const material = (node as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
                if (!material || material instanceof THREE.ShaderMaterial || node.userData.keep) return;
                let owner: THREE.Object3D | null = node;
                while (owner && !owner.userData.part) owner = owner.parent;
                const part = owner?.userData.part as string | undefined;
                const idle = part === "lines" && signal.current && node.userData.cable !== DRIVE && node.userData.cable !== READOUT;
                const opacity = idle ? 0.22 : !selected || part === selected ? 1 : part === "case" ? 0.3 : part === "frame" || part === "lines" ? 0.16 : 0.13;
                const small = pieceOf(node);
                const picked = piece !== null && small === piece;
                const faded = piece !== null && part === selected && !picked;
                material.opacity = step(material.opacity, picked ? 1 : faded ? 0.28 : opacity);
                const solid = material.opacity > 0.98;
                if (material.transparent === solid) { material.transparent = !solid; material.depthWrite = solid; material.needsUpdate = true; }
                if (material.emissive) material.emissiveIntensity = step(material.emissiveIntensity, picked ? 0.35 : part === hovered && part !== selected ? 0.55 : part === selected && !faded ? 0.12 : 0);
            });
            n.moving = !still;
            if (!still) invalidate();
        }

        const s = signal.current;
        if (s) {
            s.time += delta;
            const trip = TOTAL / SPEED;
            const down = s.time * SPEED - 0.25;
            const up = TOTAL + 0.25 - (s.time - trip - PAUSE) * SPEED;
            waves.down.forEach((w) => { w.material.uniforms.head.value = down; });
            waves.up.forEach((w) => { w.material.uniforms.head.value = up; });
            // The driven qubit answers while the burst is at the chip
            const answer = Math.max(0, 1 - Math.abs(s.time - trip - PAUSE / 2) / (PAUSE * 0.8));
            lit.current?.scale.setScalar(1 + 1.6 * answer);
            const over = up < -0.25;
            const way = s.time < trip + PAUSE / 2 ? "down" : "up";
            const at = Math.max(0, Math.min(TOTAL - 0.001, way === "down" ? down : up));
            const level = STARTS.findLastIndex((from) => at >= from);
            const key = over ? "" : `${way}${level}`;
            if (key !== s.last || over) { s.last = key; report.current(over ? null : { level, way }); }
            if (over) { signal.current = null; n.moving = true; }
            invalidate();
        }
    });

    const part = (id: string) => ({
        userData: { part: id },
        onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta < 6) onSelect(id, pieceOf(e.object)); }, // ignore the end of a drag
        onPointerOver: (e: ThreeEvent<PointerEvent>) => { if (e.pointerType !== "mouse") return; e.stopPropagation(); setHovered(id); gl.domElement.style.cursor = "pointer"; },
        onPointerOut: () => { setHovered((h) => (h === id ? null : h)); gl.domElement.style.cursor = ""; },
    });

    return (
        <group ref={root}>
            <Studio strength={dark ? 0.75 : 0.95} />
            <directionalLight position={[4, 6, 5]} intensity={dark ? 1.3 : 1.7} />
            <directionalLight position={[-5, 1, -3]} intensity={0.6} color="#cfe0fa" />
            <OrbitControls ref={controls} enablePan={false} enableZoom={false} minPolarAngle={0.5} maxPolarAngle={2.3} onStart={() => { flight.current = null; }} />

            <group ref={(g) => { stops.current[0] = g; }}>
                <group userData={{ part: "case" }}><Lid steel={(color, rough) => <Metal color={color} rough={rough} />} dark={DARK} /></group>
                {/* Cryocooler: its first stage cools the 50 K plate */}
                <group {...part("50k")}>
                    <mesh position={[0.75, 3.0, -0.5]} userData={{ piece: "cooler" }}><cylinderGeometry args={[0.22, 0.22, 0.5, 40]} /><Metal color={STEEL} /></mesh>
                    <mesh position={[0.75, 3.3, -0.5]} userData={{ piece: "cooler" }}><cylinderGeometry args={[0.15, 0.19, 0.12, 40]} /><Metal color={DARK} /></mesh>
                </group>
            </group>

            {PLATES.map((p, i) => (
                <group key={p.id} ref={(g) => { stops.current[i + 1] = g; }}>
                    <group {...part(p.id)} position={[0, p.y, 0]}>
                        <mesh geometry={PLATE_SHAPES[i]} userData={{ piece: i ? undefined : "plate" }}><Metal color={GOLD} /></mesh>
                        <Instances at={parts.bolts[i]}><cylinderGeometry args={[0.018, 0.018, 0.03, 8]} /><Metal color={STEEL} /></Instances>
                        {attenuators[p.id] && <Instances at={attenuators[p.id]} piece={{ "4k": "att4", cold: "attc", mxc: "filter" }[p.id]}><cylinderGeometry args={[0.032, 0.032, 0.13, 14]} /><Metal color={COPPER} /></Instances>}
                        {p.id === "50k" && <mesh position={[0.75, 0.12, -0.5]} userData={{ piece: "cooler" }}><cylinderGeometry args={[0.26, 0.26, 0.16, 40]} /><Metal color={COPPER} /></mesh>}
                        {p.id === "4k" && (
                            <>
                                <mesh position={[0.75, 0.12, -0.5]}><cylinderGeometry args={[0.18, 0.18, 0.16, 40]} /><Metal color={COPPER} /></mesh>
                                <Instances at={parts.amps} piece="hemt"><boxGeometry args={[0.13, 0.2, 0.17]} /><Metal color="#2a6fd0" /></Instances>
                            </>
                        )}
                        {p.id === "still" && <mesh position={[-0.55, -0.17, 0.2]} userData={{ piece: "pot" }}><cylinderGeometry args={[0.24, 0.24, 0.27, 40]} /><Metal color={COPPER} /></mesh>}
                        {p.id === "cold" && [0, 1, 2, 3, 4].map((d) => <mesh key={d} userData={{ piece: "step" }} position={[-0.45, -0.09 - d * 0.075, 0.15]}><cylinderGeometry args={[0.2, 0.2, 0.045, 36]} /><Metal color={COPPER} /></mesh>)}
                        {p.id === "mxc" && (
                            <>
                                <mesh position={[-0.04, -0.17, 0.63]} userData={{ piece: "mixer" }}><cylinderGeometry args={[0.17, 0.17, 0.27, 40]} /><Metal color={COPPER} /></mesh>
                                <Instances at={parts.twpas} piece="twpa"><boxGeometry args={[0.07, 0.05, 0.1]} /><Metal color="#2a6fd0" /></Instances>
                                <Instances at={parts.filters} piece="filter"><boxGeometry args={[0.07, 0.09, 0.07]} /><Metal color={STEEL} /></Instances>
                                <Instances at={parts.isolators} piece="iso"><boxGeometry args={[0.09, 0.15, 0.13]} /><Metal color={DARK} /></Instances>
                            </>
                        )}
                    </group>
                    {selected === p.id && pieces.filter((x) => x.part === p.id).map(({ id, name }, k) => (
                        <Html key={id} position={[TAGS[id][0], p.y + TAGS[id][1], TAGS[id][2]]} zIndexRange={piece === id ? [8, 7] : [6, 0]}>
                            <button onClick={() => onSelect(p.id, id)} aria-pressed={piece === id} aria-label={name} title={name} className="group -ml-5 -mt-5 flex h-10 items-center whitespace-nowrap px-1.5">
                                <span className={`flex h-7 items-center gap-2 rounded-full text-sm font-semibold shadow-sm ring-2 ring-surface transition-colors ${piece === id ? "bg-action pl-2.5 pr-3 text-on-action" : "w-7 justify-center bg-ink text-bg group-hover:bg-action group-hover:text-on-action"}`}>{k + 1}{piece === id && <span className="font-medium">{name}</span>}</span>
                            </button>
                        </Html>
                    ))}
                    <Html position={[p.r + 0.08, p.y, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
                        <span className={`block -translate-y-1/2 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium transition-opacity duration-300 ${selected === p.id || hovered === p.id ? "bg-ink text-bg" : "bg-surface text-ink"} ${selected === "chip" || selected === "case" || cover === "closed" ? "opacity-0" : selected && selected !== "lines" && selected !== p.id && hovered !== p.id ? "opacity-45" : ""}`}>
                            {p.label}{hovered === p.id && selected !== p.id && <span className="ml-1.5 font-normal">{names[p.id]}</span>}
                        </span>
                    </Html>
                </group>
            ))}

            {STOPS.slice(0, -1).map((top, l) => {
                const next = PLATES[l];
                return (
                    <group key={l} ref={(g) => { links.current[l] = g; }}>
                        <group userData={{ part: "frame" }}>
                            {l > 0 && next && [0, 1, 2].map((q) => {
                                const a = (q / 3) * Math.PI * 2 + 0.7;
                                return <mesh key={q} position={[Math.cos(a) * (next.r - 0.13), (top + next.y) / 2, Math.sin(a) * (next.r - 0.13)]}><cylinderGeometry args={[0.028, 0.028, top - next.y, 14]} /><Metal color={STEEL} /></mesh>;
                            })}
                            {l < 2 && <mesh position={[0.75, (top + next.y) / 2, -0.5]}><cylinderGeometry args={[l ? 0.1 : 0.13, l ? 0.1 : 0.13, top - next.y, 28]} /><Metal color={STEEL} /></mesh>}
                            {l === 3 && <mesh geometry={COIL} userData={{ part: "still", piece: "coil" }}><Metal color={COPPER} /></mesh>}
                            {l === 5 && [-0.36, 0.36].map((x) => <mesh key={x} userData={{ part: "chip", piece: "finger" }} position={[x, (top + STOPS[6]) / 2, -0.1]}><boxGeometry args={[0.07, top - STOPS[6] + 0.1, 0.03]} /><Metal color={GOLD} /></mesh>)}
                        </group>
                        <group {...part("lines")}>
                            {TUBES[l].map((g, i) => <mesh key={i} geometry={g} userData={{ cable: i, piece: AMPLIFIED.includes(i) ? "readout" : "drive" }}><Metal color={AMPLIFIED.includes(i) ? COPPER : i % 3 === 0 ? GOLD : STEEL} /></mesh>)}
                        </group>
                        {[...waves.down, ...waves.up].filter((w) => w.level === l).map((w, i) => <mesh key={i} geometry={w.geometry} material={w.material} raycast={() => null} renderOrder={3} />)}
                    </group>
                );
            })}

            {/* Processor: a stack of layers that opens when chosen */}
            <group ref={(g) => { stops.current[CHIP_STOP] = g; }}>
                <group position={[0, CHIP_Y, 0]} {...part("chip")}>
                    <mesh position={[0, 0, -0.06]}><boxGeometry args={[1.16, 1.06, 0.06]} /><Metal color={GOLD} /></mesh>
                    {LAYERS.map((layer, i) => (
                        <group key={layer.name} userData={{ piece: `layer${i}` }} ref={(g) => { layers.current[i] = g; }}>
                            <mesh><boxGeometry args={[1.02, 0.94, 0.018]} /><meshStandardMaterial color={layer.face} roughness={0.5} metalness={0.2} emissive={layer.face} emissiveIntensity={0} /></mesh>
                            {i === 0 && <Instances at={VIAS}><boxGeometry args={[0.014, 0.014, 0.006]} /><meshBasicMaterial color={layer.ink} /></Instances>}
                            {i === 1 && <lineSegments geometry={WIRING}><lineBasicMaterial color={layer.ink} /></lineSegments>}
                            {i === 2 && <lineSegments geometry={RESONATORS}><lineBasicMaterial color={layer.ink} /></lineSegments>}
                            {i === 3 && (
                                <>
                                    <lineSegments geometry={LINKS}><lineBasicMaterial color="#6381ad" /></lineSegments>
                                    <Dots />
                                    <mesh ref={lit} position={QUBITS[qubit]} userData={{ keep: true }}><sphereGeometry args={[0.019, 16, 14]} /><meshBasicMaterial color="#2f9bff" toneMapped={false} /></mesh>
                                </>
                            )}
                            {selected === "chip" && (
                                <Html position={[0.52, 0.5 + (3 - i) * 0.13, 0]} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
                                    <button onClick={() => onSelect("chip", `layer${i}`)} aria-pressed={piece === `layer${i}`} style={{ pointerEvents: "auto" }} className={`block -translate-y-full whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-medium transition-colors ${piece === `layer${i}` ? "bg-action text-on-action" : "bg-surface text-ink hover:bg-ink hover:text-bg"}`}>{layer.name}</button>
                                </Html>
                            )}
                        </group>
                    ))}
                </group>
            </group>

            <Shell cover={cover} chosen={selected === "case"} piece={piece} reduced={reduced} onSelect={(id) => onSelect("case", id)} />
        </group>
    );
}

const DOTS = QUBITS.map((q) => new THREE.Matrix4().makeTranslation(q.x, q.y, q.z));
const Dots = () => <Instances at={DOTS}><sphereGeometry args={[0.0125, 12, 10]} /><meshBasicMaterial color="#f1ba55" /></Instances>;

export default function IbmCryostat(props: ModelProps) {
    return (
        <Canvas
            frameloop="demand" dpr={[1, 2]} camera={{ position: [4.6, 3, 11.2], fov: 35 }}
            fallback={<p className="p-6">This browser can’t show 3D. Every part is described in the list.</p>}
        >
            <Cryostat {...props} />
        </Canvas>
    );
}
