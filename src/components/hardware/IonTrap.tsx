import { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LASERS } from "../../content/hardware";
import Bench, { Beam, Glass, Glow, LaserHead, Many, Metal, Part, Shell } from "./Bench";
import { between, tube, useClock, usePointed, type BenchModel } from "./benchTools";
import { advance, fill, nudge, OVEN, ROW, trapNow, world } from "./trapping";

/* A surface trap in a cold vacuum chamber. Simplified and not to scale: the ions really sit a fraction of a millimetre above the chip. */
type Point = [number, number, number];
const PAIR = [1, 5];
const Y = 0.42;
const VIEW = { at: [0.1, -0.35, 0] as Point, size: [6.6, 6.6] as [number, number] };
const VIEWS = {
    ions: { at: [0, 0.22, 0] as Point, size: [2, 1.7] as [number, number] }, trap: { at: [0, 0, 0] as Point, size: [2.7, 1.6] as [number, number] },
    lasers: { at: [0.1, 0.2, 0] as Point, size: [7.6, 5] as [number, number] }, camera: { at: [0, 1.3, 0] as Point, size: [3, 3.6] as [number, number] },
    cooling: { at: [0.3, -1.2, 0] as Point, size: [5, 5] as [number, number] }, vacuum: { at: [0, 0, 0] as Point, size: [5.6, 4.6] as [number, number] },
};
const TAGS: Record<string, Point> = { ions: [-0.6, 0.66, 0], trap: [0.95, 0.12, 0.35], lasers: [-2.5, 0.85, 0], camera: [0.35, 2.3, 0], cooling: [0.5, -2.75, 0.3], vacuum: [0.75, 1.42, -1.1] };
/** Beams on; the chain swings; beams off; look; done */
const STEPS = [0, 1.4, 3.6, 4.8, 7.2];
const FROM: Point = [2.6, 2.5, 5];
/** Looking at the ions, the chip under them stays in view */
const KEEP = { ions: ["trap"] };
const QUIET = ["ions", "lasers"];

/* ----------------------------------------------------- The walls around it */
/** The openings face where the camera starts */
const FACE = Math.PI / 4;
const FRONT = 0.47;
const HALF = 1.02;
const around = (n: number, r: number, y: number): Point[] => Array.from({ length: n }, (_, k) => [Math.sin((k / n) * Math.PI * 2) * r, y, Math.cos((k / n) * Math.PI * 2) * r]);
const steel = <meshStandardMaterial color="#b4bcc6" metalness={0.82} roughness={0.34} side={THREE.DoubleSide} flatShading />;

/** A window, level with the ions: a bolted ring with glass in it */
function Port({ face }: { face: number }) {
    return (
        <group rotation={[0, face * FACE, 0]} position={[0, Y, 0]}>
            <group position={[0, 0, 2.06]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh><cylinderGeometry args={[0.6, 0.6, 0.12, 40]} /><Metal color="#8f99a6" /></mesh>
                <mesh position={[0, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.41, 0.03, 10, 40]} /><Metal color="#b8683c" /></mesh>
                <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[0.4, 0.4, 0.2, 40]} /><meshStandardMaterial color="#5f9be0" roughness={0.08} metalness={0.25} /></mesh>
                <Many at={BOLTS}><cylinderGeometry args={[0.026, 0.026, 0.05, 6]} /><Metal color="#59626e" /></Many>
            </group>
        </group>
    );
}
const BOLTS = around(12, 0.51, 0.08);
const CORNER = 2 / Math.cos(FACE / 2);

/** Eight-sided steel vessel. Three sides come off in the cutaway */
function Chamber() {
    const wall = (from: number, sides: number) => [CORNER, CORNER - 0.11].map((r) => <mesh key={r} position={[0, 0.1, 0]}><cylinderGeometry args={[r, r, 2.5, sides, 1, true, from, sides * FACE]} />{steel}</mesh>);
    const lid = (y: number, hole: number, from: number, size: number) => <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[hole, CORNER, Math.max(1, Math.round(size / FACE)), 1, from, size]} />{steel}</mesh>;
    // A flat ring counts its angles from x towards -z, a wall from z towards x
    const [a, b] = [-1.5 * FACE, 1.5 * FACE];
    const flat = (t: number) => t - Math.PI / 2;
    return (
        <>
            <Shell>
                {wall(b, 5)}
                {lid(1.35, 0.62, flat(b), 5 * FACE)}
                {[a, b].map((t) => <mesh key={t} position={[Math.sin(t) * (CORNER - 0.055), 0.1, Math.cos(t) * (CORNER - 0.055)]} rotation={[0, t, 0]}><boxGeometry args={[0.02, 2.5, 0.12]} /><Metal color="#d5dae0" /></mesh>)}
                {[2, 3, 4, 5, 6].map((f) => <Port key={f} face={f} />)}
            </Shell>
            <Shell front>{wall(a, 3)}{lid(1.35, 0.62, flat(a), 3 * FACE)}{[-1, 0, 1].map((f) => <Port key={f} face={f} />)}</Shell>
            {/* The top window, which the lens looks through */}
            <Shell>
                <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.68, 0.68, 0.12, 48, 1, true]} /><meshStandardMaterial color="#8f99a6" metalness={0.85} roughness={0.32} side={THREE.DoubleSide} /></mesh>
                <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.62, 0.62, 0.05, 48]} /><Glass opacity={0.28} /></mesh>
            </Shell>
            {/* Floor, and the neck that leads down to the cold head */}
            <mesh position={[0, -1.18, 0]}><cylinderGeometry args={[CORNER, CORNER, 0.07, 8, 1, false, FACE / 2]} />{steel}</mesh>
            <mesh position={[0, -1.52, 0]}><cylinderGeometry args={[0.66, 0.66, 0.62, 48, 1, true, FRONT + HALF, Math.PI * 2 - HALF * 2]} /><meshStandardMaterial color="#aab2bd" metalness={0.85} roughness={0.35} side={THREE.DoubleSide} /></mesh>
        </>
    );
}

/** A can hung on one stage of the cooler, with small holes for the light */
function Shield({ r, top, bottom, color, hole }: { r: number; top: number; bottom: number; color: string; hole: number }) {
    const skin = <meshStandardMaterial color={color} metalness={0.9} roughness={0.27} side={THREE.DoubleSide} />;
    const piece = (from: number, size: number) => (
        <>
            {[r, r - 0.045].map((q) => <mesh key={q} position={[0, (top + bottom) / 2, 0]}><cylinderGeometry args={[q, q, top - bottom, Math.ceil(size * 14), 1, true, from, size]} />{skin}</mesh>)}
            <mesh position={[0, top, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[hole, r, Math.ceil(size * 14), 1, from - Math.PI / 2, size]} />{skin}</mesh>
        </>
    );
    return (
        <>
            <Shell>
                {piece(FRONT + HALF, Math.PI * 2 - HALF * 2)}
                {[FRONT - HALF, FRONT + HALF].map((t) => <mesh key={t} position={[Math.sin(t) * (r - 0.022), (top + bottom) / 2, Math.cos(t) * (r - 0.022)]} rotation={[0, t, 0]}><boxGeometry args={[0.012, top - bottom, 0.045]} /><Metal color="#f0dfc0" /></mesh>)}
                {[2, 3, 5, 6].map((f) => <mesh key={f} rotation={[Math.PI / 2, 0, -f * FACE]} position={[Math.sin(f * FACE) * r, Y, Math.cos(f * FACE) * r]}><cylinderGeometry args={[0.1, 0.1, 0.07, 24]} /><meshStandardMaterial color="#1b2027" roughness={0.7} /></mesh>)}
            </Shell>
            <Shell front>{piece(FRONT - HALF, HALF * 2)}</Shell>
            <mesh position={[0, bottom, 0]}><cylinderGeometry args={[r, r, 0.07, 64]} /><Metal color={color} rough={0.27} /></mesh>
        </>
    );
}

const HOSES = [tube([[0.42, -2.72, -0.1], [0.9, -2.74, -0.15], [1.45, -2.98, -0.5], [2.4, -3.12, -0.8]], 0.055), tube([[0.42, -2.92, -0.1], [0.85, -2.95, -0.1], [1.35, -3.14, -0.35], [2.3, -3.24, -0.55]], 0.055)];

/** A helium cooler in two stages, each carrying a shield. Rubber keeps its shaking away from the chamber */
function Cooler() {
    return (
        <>
            <Shield r={1.6} top={1.18} bottom={-0.98} color="#c3cad2" hole={0.5} />
            <Shield r={1.26} top={1} bottom={-0.68} color="#d8a24a" hole={0.44} />
            {/* Copper legs carry the heat down from the chip and leave the middle free for the atoms */}
            {[-0.68, 0.68].map((x) => <mesh key={x} position={[x, -0.36, 0]}><boxGeometry args={[0.26, 0.58, 0.8]} /><Metal color="#c0703c" rough={0.28} /></mesh>)}
            <mesh position={[0, -0.84, 0]}><cylinderGeometry args={[0.24, 0.24, 0.26, 40]} /><Metal color="#c0703c" rough={0.28} /></mesh>
            <mesh position={[0, -1.32, 0]}><cylinderGeometry args={[0.3, 0.3, 0.62, 40]} /><Metal color="#d5dae0" /></mesh>
            <mesh position={[0, -1.66, 0]}><cylinderGeometry args={[0.42, 0.42, 0.08, 40]} /><Metal color="#c0703c" rough={0.28} /></mesh>
            <mesh position={[0, -1.86, 0]}><cylinderGeometry args={[0.72, 0.72, 0.07, 48]} /><Metal color="#8f99a6" /></mesh>
            {[0, 1, 2, 3, 4].map((k) => <mesh key={k} position={[0, -1.95 - k * 0.075, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.44, 0.045, 12, 48]} /><meshStandardMaterial color="#2b3038" roughness={0.85} /></mesh>)}
            <mesh position={[0, -2.36, 0]}><cylinderGeometry args={[0.6, 0.6, 0.07, 48]} /><Metal color="#8f99a6" /></mesh>
            <mesh position={[0, -2.8, 0]}><cylinderGeometry args={[0.4, 0.44, 0.82, 48]} /><Metal color="#c9cfd6" /></mesh>
            {[0, 1, 2].map((k) => <mesh key={k} position={[0, -2.55 - k * 0.07, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.42, 0.02, 8, 48]} /><Metal color="#8f99a6" /></mesh>)}
            <mesh position={[-0.5, -2.92, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.2, 0.36, 32]} /><Metal color="#3d444d" rough={0.5} /></mesh>
            {HOSES.map((g, i) => <mesh key={i} geometry={g}><Metal color="#9aa3ad" rough={0.45} /></mesh>)}
        </>
    );
}

/* ---------------------------------------------------------------- The trap */
const PADS: Point[] = [-1, 1].flatMap((s) => Array.from({ length: 13 }, (_, i): Point => [(i - 6) * 0.128, 0.085, s * 0.33]));
const LANDS: Point[] = [-1, 1].flatMap((s) => Array.from({ length: 19 }, (_, i): Point => [(i - 9) * 0.1, -0.005, s * 0.66]));
/** Hair-thin wires from the carrier up to the chip */
const WIRES: Point[] = [-1, 1].flatMap((s) => Array.from({ length: 19 }, (_, i): Point => [(i - 9) * 0.1, 0, s]));
const ARCH = tube([[0, 0.01, 0.66], [0, 0.12, 0.6], [0, 0.14, 0.53], [0, 0.085, 0.47]], 0.006);

function Chip() {
    return (
        <>
            <mesh position={[0, -0.05, 0]}><boxGeometry args={[2.05, 0.07, 1.5]} /><meshStandardMaterial color="#ece8df" roughness={0.55} /></mesh>
            <mesh position={[0, 0.025, 0]}><boxGeometry args={[1.8, 0.08, 1.04]} /><meshStandardMaterial color="#39424e" roughness={0.5} metalness={0.3} /></mesh>
            <Many at={PADS}><boxGeometry args={[0.112, 0.035, 0.27]} /><Metal color="#d9a441" /></Many>
            {[-0.12, 0.12].map((z) => <mesh key={z} position={[0, 0.085, z]}><boxGeometry args={[1.72, 0.035, 0.09]} /><Metal color="#c0703c" /></mesh>)}
            <mesh position={[0, 0.067, 0]}><boxGeometry args={[0.18, 0.004, 0.09]} /><meshStandardMaterial color="#0c0f13" roughness={1} /></mesh>
            <Many at={LANDS}><boxGeometry args={[0.06, 0.02, 0.12]} /><Metal color="#d9a441" /></Many>
            {WIRES.map(([x, , s], i) => <mesh key={i} geometry={ARCH} position={[x, 0, 0]} scale={[1, 1, s]}><Metal color="#e0b050" /></mesh>)}
        </>
    );
}

/** Which window each laser is bolted to */
const TURNS: Record<string, number> = { gate: 0, cool: -2 * FACE, ionise: -3 * FACE, read: 2 * FACE };

/* ---------------------------------------------------------------- The ions */
const MOST = 14;
const SPARE = Array.from({ length: MOST });
const ATOMS = 40;
type Named = Record<string, THREE.Mesh | null>;
/** The simulation looks after these itself, and presses go through them */
const loose = (m: THREE.Object3D | null) => { if (m) { m.userData.live = true; m.raycast = () => null; m.frustumCulled = false; } };
const [BLUE, GOLD] = ["#4f9bf5", "#f1ba55"];

function Lab({ on, reduced, named, piece, onPiece }: { on: boolean; reduced: boolean; named: boolean; piece: string | null; onPiece: (id: string | null) => void }) {
    const [lit, point] = usePointed(named, piece);
    const { invalidate, gl } = useThree();
    const clock = useClock();
    const ions = useRef<(THREE.Group | null)[]>([]);
    const lights = useRef<Named>({});
    const atoms = useRef<THREE.InstancedMesh>(null);
    const sparks = useRef<THREE.InstancedMesh>(null);
    const both = useRef(true);
    const seen = useRef(true);
    const place = useMemo(() => new THREE.Matrix4(), []);

    // The row is whole again whenever the ions aren't being looked at
    useEffect(() => { if (!on) fill(); invalidate(); }, [on, invalidate]);
    useEffect(() => () => fill(), []);
    useEffect(() => { invalidate(); }, [lit, named, invalidate]);
    // Nothing to work out while the model is off the screen
    useEffect(() => {
        const eye = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; invalidate(); });
        eye.observe(gl.domElement);
        return () => eye.disconnect();
    }, [gl, invalidate]);

    useFrame((_, raw) => {
        const t = clock.current;
        const trap = trapNow();
        if (on && t === null && seen.current) { advance(Math.min(raw, 0.05)); invalidate(); }
        if (t !== null && t < 0.1) both.current = Math.random() < 0.5; // the pair agrees; which way is chance
        // Pushed by the light, the whole chain swings as one. That shared motion links the pair
        const swing = between(t, 1.4, 3.6, 0.5) * Math.sin((t ?? 0) * 16) * 0.05;
        const read = between(t, 4.8, 7.2);
        ions.current.forEach((g, i) => {
            if (!g) return;
            const ion = world.ions[i];
            g.visible = t !== null ? i < ROW.length : !!ion;
            if (!g.visible) return;
            const paired = t !== null && PAIR.includes(i);
            const bright = paired && both.current;
            if (t !== null) g.position.set(ROW[i] + swing, Y, 0);
            else g.position.set(ion.p[0], ion.p[1] + Y, ion.p[2]);
            const [core, halo] = g.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
            core.material.color.set(paired ? GOLD : BLUE).lerp(new THREE.Color(bright ? "#ffffff" : "#1d3252"), read);
            core.scale.setScalar(1 + (bright ? 0.7 : 0) * read + (paired ? between(t, 0, 4.8) * 0.3 : 0));
            // Light scattered while it is being cooled is what a camera sees
            halo.material.opacity = t !== null ? (bright ? 0.35 * read : 0) : on && trap.cool && !ion.lost ? 0.3 : 0.06;
        });
        const shine: Record<string, number> = {
            gate0: on ? 0 : lit === "gate" ? 0.85 : 0.12 + 0.75 * between(t, 0.2, 3.6), cool: on ? (trap.cool ? 0.4 : 0) : lit === "cool" ? 0.6 : 0.1, read: on ? 0 : lit === "read" ? 0.6 : 0.6 * read, ionise: on ? (trap.ionise ? 0.6 : 0) : lit === "ionise" ? 0.7 : named ? 0.12 : 0,
            look: on ? (trap.cool ? 0.1 : 0) : 0.06 + 0.24 * read, oven: on && trap.oven ? 0.9 : 0, rail0: on && trap.field ? 0.55 : 0,
        };
        for (const [name, m] of Object.entries(lights.current)) {
            if (!m) continue;
            const level = shine[name.replace("1", "0")];
            (m.material as THREE.MeshBasicMaterial).opacity = level;
            m.visible = level > 0;
        }
        const dots = (m: THREE.InstancedMesh | null, list: { p: Point }[]) => {
            if (!m) return;
            m.count = on ? Math.min(ATOMS, list.length) : 0;
            for (let i = 0; i < m.count; i++) m.setMatrixAt(i, place.makeTranslation(list[i].p[0], list[i].p[1] + Y, list[i].p[2]));
            m.instanceMatrix.needsUpdate = true;
        };
        dots(atoms.current, world.atoms);
        dots(sparks.current, world.sparks);
        if (reduced && on) invalidate();
    });

    const light = useCallback((name: string, m: THREE.Mesh | null) => { loose(m); lights.current[name] = m; }, []);
    return (
        <>
            <Part id="ions">
                {SPARE.map((_, i) => (
                    <group key={i} ref={(g) => { ions.current[i] = g; }} onClick={on ? (e) => { if (!world.ions[i]) return; e.stopPropagation(); nudge(world.ions[i].id); } : undefined}>
                        <mesh userData={{ live: true }}><sphereGeometry args={[0.042, 24, 16]} /><Glow color={BLUE} /></mesh>
                        <mesh ref={loose}><sphereGeometry args={[0.085, 24, 16]} /><meshBasicMaterial color="#9cc8ff" transparent opacity={0.1} depthWrite={false} /></mesh>
                        {/* Easier to hit than the ion itself */}
                        <mesh userData={{ live: true }}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
                    </group>
                ))}
                <mesh position={[0, OVEN[1] + Y - 0.02, 0]}><cylinderGeometry args={[0.07, 0.09, 0.2, 24]} /><Metal color="#7d8794" /></mesh>
                <mesh ref={(m) => light("oven", m)} position={[0, OVEN[1] + Y + 0.085, 0]}><cylinderGeometry args={[0.072, 0.072, 0.03, 24]} /><Glow color="#ff8a3c" /></mesh>
                <instancedMesh ref={(m) => { atoms.current = m; loose(m); }} args={[undefined, undefined, ATOMS]}><sphereGeometry args={[0.019, 12, 8]} /><meshBasicMaterial color="#9aa4b1" /></instancedMesh>
                <instancedMesh ref={(m) => { sparks.current = m; loose(m); }} args={[undefined, undefined, ATOMS]}><sphereGeometry args={[0.013, 8, 6]} /><meshBasicMaterial color={GOLD} /></instancedMesh>
            </Part>
            <mesh ref={(m) => light("cool", m)} position={[0, Y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.055, 0.055, 4.3, 20, 1, true]} /><Glow color="#5b8cff" opacity={0.4} /></mesh>
            <mesh ref={(m) => light("read", m)} position={[0, Y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.05, 0.05, 4.3, 20, 1, true]} /><Glow color="#e0a030" opacity={0.6} /></mesh>
            <mesh ref={(m) => light("ionise", m)} position={[0, Y, 0]} rotation={[Math.PI / 2, 0, -FACE]}><cylinderGeometry args={[0.028, 0.028, 4.3, 16, 1, true]} /><Glow color="#9a6cf0" opacity={0.6} /></mesh>
            {[-0.12, 0.12].map((z, k) => <mesh key={z} ref={(m) => light(`rail${k}`, m)} position={[0, 0.106, z]}><boxGeometry args={[1.72, 0.006, 0.09]} /><Glow color={GOLD} opacity={0.55} /></mesh>)}
            <Part id="lasers">
                {/* Each head is bolted square to a window: gate light from the front, cooling and reading light along the row, ionising light across it */}
                {LASERS.ion.map((l) => <group key={l.id} rotation={[0, TURNS[l.id], 0]}><group position={[0, Y, 2.12]}><LaserHead laser={l} named={named} on={lit === l.id} onPoint={point} onPick={onPiece} /></group></group>)}
                {PAIR.map((p, k) => <Beam key={p} ref={(m) => light(`gate${k}`, m)} a={[ROW[p] * 0.3, Y, 2.16]} b={[ROW[p], Y, 0]} r={0.045} ends={0.016}><Glow color="#d8433b" opacity={0.12} /></Beam>)}
            </Part>
            <Part id="camera"><mesh ref={(m) => light("look", m)} position={[0, 1.0, 0]}><cylinderGeometry args={[0.34, 0.6, 1.16, 32, 1, true]} /><Glow color="#8fc0ff" opacity={0.06} /></mesh></Part>
        </>
    );
}

export default function IonTrap(props: BenchModel) {
    return (
        <Bench {...props} from={FROM} home={VIEW} views={VIEWS} tags={TAGS} steps={STEPS} keep={KEEP} quiet={QUIET}>
            <Part id="vacuum"><Chamber /></Part>
            <Part id="cooling"><Cooler /></Part>
            <Part id="trap"><Chip /></Part>
            <Part id="camera">
                <mesh position={[0, 1.62, 0]}><cylinderGeometry args={[0.4, 0.36, 0.2, 40]} /><Metal color="#8f99a6" /></mesh>
                <mesh position={[0, 1.95, 0]}><cylinderGeometry args={[0.34, 0.38, 0.46, 40]} /><Metal color="#3d444d" rough={0.5} /></mesh>
                <mesh position={[0, 2.27, 0]}><boxGeometry args={[0.52, 0.22, 0.52]} /><Metal color="#2b3038" rough={0.6} /></mesh>
                <mesh position={[0, 1.515, 0]}><cylinderGeometry args={[0.33, 0.29, 0.03, 40]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} /></mesh>
            </Part>
            <Lab on={props.selected === "ions"} reduced={props.reduced} named={props.selected === "lasers"} piece={props.piece ?? null} onPiece={props.onPiece ?? (() => {})} />
        </Bench>
    );
}
