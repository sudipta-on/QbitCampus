import { useCallback, useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LASERS } from "../../content/hardware";
import Bench, { Beam, Glass, Glow, LaserHead, Many, Metal, Part } from "./Bench";
import { between, ease, tube, useClock, usePointed, type BenchModel } from "./benchTools";
import { advance, cloud, fillGrid, GAP, loadNow, press, siteAt, SITES } from "./loading";

/* Atoms held in a grid of focused light, in a glass cell. Simplified and not to scale. */
type Point = [number, number, number];
const Y = 0.35;
const SPOTS: Point[] = Array.from({ length: SITES }, (_, i) => { const [x, , z] = siteAt(i); return [x, Y, z]; });
/** One atom is carried over to sit beside the other */
const [MOVER, HOST] = [33, 20];
const NEAR = new THREE.Vector3(SPOTS[HOST][0] - 0.11, Y, SPOTS[HOST][2]);
const START = new THREE.Vector3(...SPOTS[MOVER]);
const VIEW = { at: [0, -0.35, -0.2] as Point, size: [7.5, 6.4] as [number, number] };
const VIEWS = {
    cell: { at: [0, 0.35, -0.8] as Point, size: [5, 4.4] as [number, number] }, atoms: { at: [0, 0.12, 0] as Point, size: [2.7, 2.4] as [number, number] }, tweezers: { at: [0, 0, 0] as Point, size: [3.4, 2.8] as [number, number] },
    optics: { at: [0.2, -1.6, 0] as Point, size: [4.2, 3.6] as [number, number] }, rydberg: { at: [0, 0, 0] as Point, size: [8.2, 6.6] as [number, number] },
};
const TAGS: Record<string, Point> = { cell: [-0.9, 1.35, -1.9], atoms: [0.3, 0.72, -0.4], tweezers: [1.25, -0.2, 0.9], optics: [0.95, -1.45, 0.4], rydberg: [2.75, 0.75, 0] };
/** Carry together; flash; carry back; look; done */
const STEPS = [0, 1.8, 3.4, 5, 7];
const FROM: Point = [2.8, 2.6, 5];
const KEEP = { atoms: ["tweezers"] };
const QUIET = ["atoms", "rydberg"];

const MOST = 260;
const [BLUE, GOLD, RED] = ["#4f9bf5", "#f1ba55", "#d8433b"].map((c) => new THREE.Color(c));
type Named = Record<string, THREE.Mesh | null>;
const loose = (m: THREE.Object3D | null) => { if (m) { m.userData.live = true; m.raycast = () => null; m.frustumCulled = false; } };

/* ------------------------------------------------------------- The lasers */
const DIAGONAL = Math.PI / 4;
/** Where each head stands: turned about the cell, how far out, and how high */
const HEADS = [
    { id: "cool", turn: DIAGONAL, out: 2.5, label: false }, { id: "cool", turn: -DIAGONAL, out: 2.5, label: true },
    { id: "gate", turn: Math.PI / 2, out: 2.3, label: true }, { id: "gate", turn: -Math.PI / 2, out: 2.3, label: false },
];
const by = (id: string) => LASERS.atom.find((l) => l.id === id)!;
/** The shaper: a mirror of tiny pixels, set at 45° under the lens */
const SHAPER = -2.45;

function Lab({ on, named, piece, onPiece, selected }: { on: boolean; named: boolean; piece: string | null; onPiece: (id: string | null) => void; selected: string | null }) {
    const { invalidate, gl } = useThree();
    const clock = useClock();
    const atoms = useRef<THREE.InstancedMesh>(null);
    const cones = useRef<THREE.InstancedMesh>(null);
    const lights = useRef<Named>({});
    const halo = useRef<THREE.Mesh>(null);
    const frame = useRef<THREE.Group>(null);
    const seen = useRef(true);
    const [lit, point] = usePointed(named, piece);
    const tools = useRef({ place: new THREE.Matrix4(), at: new THREE.Vector3(), size: new THREE.Vector3(), flat: new THREE.Quaternion() });

    // The grid is full again whenever the atoms aren't being looked at
    useEffect(() => { if (!on) fillGrid(); invalidate(); }, [on, invalidate]);
    useEffect(() => () => fillGrid(), []);
    useEffect(() => { invalidate(); }, [lit, named, selected, invalidate]);
    useEffect(() => {
        const eye = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; invalidate(); });
        eye.observe(gl.domElement);
        return () => eye.disconnect();
    }, [gl, invalidate]);

    useFrame((_, raw) => {
        const t = clock.current;
        const load = loadNow();
        if (on && t === null && seen.current) { advance(Math.min(raw, 0.05)); invalidate(); }
        const over = t === null ? 0 : ease(t, 0.2, 1.7) * (1 - ease(t, 3.5, 4.9));
        const swell = between(t, 1.9, 3.3, 0.35);
        const { place, at, size, flat } = tools.current;
        const put = (m: THREE.InstancedMesh, i: number, tint: THREE.Color) => { m.setMatrixAt(i, place.compose(at, flat, size)); m.setColorAt(i, tint); };

        const list = cloud.atoms;
        const mesh = atoms.current!;
        mesh.count = Math.min(MOST, list.length);
        for (let i = 0; i < mesh.count; i++) {
            const a = list[i];
            at.set(a.p[0], a.p[1] + Y, a.p[2]);
            const pair = t !== null && (a.site === MOVER || a.site === HOST);
            if (t !== null && a.site === MOVER) at.lerpVectors(START, NEAR, over);
            const held = a.site !== null && a.site === load.held;
            size.setScalar(pair ? 1.25 : held ? 1.5 : a.site === null ? 0.55 : load.stage === "loading" ? 0.75 : 1);
            put(mesh, i, pair || held ? GOLD : BLUE);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

        // One cone of light to a spot. The moving tweezer goes with its atom
        const rays = cones.current!;
        for (let i = 0; i < SITES; i++) {
            at.set(SPOTS[i][0], Y - 0.52, SPOTS[i][2]);
            if (t !== null && i === MOVER) { at.lerpVectors(START, NEAR, over); at.y -= 0.52; }
            size.setScalar(1);
            put(rays, i, RED);
        }
        rays.instanceMatrix.needsUpdate = true;
        if (rays.instanceColor) rays.instanceColor.needsUpdate = true;
        const look = selected && !["atoms", "tweezers"].includes(selected) ? (named ? 0.5 : 0.25) : 1;
        (rays.material as THREE.MeshBasicMaterial).opacity = (load.hold ? 0.3 : 0) * look + (lit === "tweezer" ? 0.35 : 0);

        // While excited, an atom swells so far that its neighbour can't follow. Together they swell once, not twice
        halo.current!.scale.setScalar(0.001 + swell);
        (halo.current!.material as THREE.MeshBasicMaterial).opacity = 0.32 * swell;
        frame.current!.visible = on && load.stage === "sorting";
        const cooling = on ? (load.cool ? 0.22 : 0) + cloud.flash * 0.5 : lit === "cool" ? 0.45 : named ? 0.08 : 0;
        const shine: Record<string, number> = {
            cool: cooling, gate: on ? 0 : lit === "gate" ? 0.5 : 0.07 + 0.4 * swell,
            qubit: on ? 0 : lit === "qubit" ? 0.5 : named ? 0.08 : 0, tweezer: lit === "tweezer" ? 0.7 : (on && !load.hold ? 0 : 0.22) * (named || !selected || on ? 1 : 0.3),
        };
        for (const [name, m] of Object.entries(lights.current)) {
            if (!m) continue;
            const level = shine[name.split("-")[0]];
            (m.material as THREE.MeshBasicMaterial).opacity = level;
            m.visible = level > 0;
        }
    });
    const light = useCallback((name: string, m: THREE.Mesh | null) => { loose(m); lights.current[name] = m; }, []);
    const edge = 2 * GAP;

    return (
        <>
            <Part id="atoms">
                <instancedMesh ref={(m) => { atoms.current = m; if (m) { m.frustumCulled = false; m.raycast = () => null; } }} args={[undefined, undefined, MOST]}><sphereGeometry args={[0.045, 16, 12]} /><meshBasicMaterial transparent /></instancedMesh>
                <mesh ref={(m) => { halo.current = m; loose(m); }} position={[NEAR.x + 0.05, Y, NEAR.z]} scale={0.001}><sphereGeometry args={[0.42, 32, 20]} /><Glow color="#f1ba55" opacity={0} /></mesh>
                {/* What a press on an atom hits, and on a gap */}
                {SPOTS.map((p, i) => <mesh key={i} position={p} userData={{ live: true }} onClick={on ? (e) => { if (loadNow().stage !== "sorting" || e.delta >= 6) return; e.stopPropagation(); press(i); } : undefined}><sphereGeometry args={[0.14, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>)}
                <group ref={frame} position={[0, Y, 0]} visible={false}>
                    {([[0, edge, 1], [0, -edge, 1], [edge, 0, 0], [-edge, 0, 0]] as const).map(([x, z, wide], i) => <mesh key={i} ref={loose} position={[x, 0, z]}><boxGeometry args={wide ? [edge * 2, 0.012, 0.012] : [0.012, 0.012, edge * 2]} /><meshBasicMaterial color="#e0a030" /></mesh>)}
                </group>
            </Part>
            <Part id="tweezers"><instancedMesh ref={(m) => { cones.current = m; if (m) { m.userData.live = true; m.frustumCulled = false; } }} args={[undefined, undefined, SITES]}><cylinderGeometry args={[0.012, 0.05, 0.98, 10, 1, true]} /><meshBasicMaterial transparent opacity={0.3} depthWrite={false} /></instancedMesh></Part>

            {/* Cooling light crosses the cell and comes back off a mirror */}
            {[DIAGONAL, -DIAGONAL].map((a, k) => <mesh key={a} ref={(m) => light(`cool-${k}`, m)} position={[0, Y, 0]} rotation={[Math.PI / 2, 0, -a]}><cylinderGeometry args={[0.16, 0.16, 5, 24, 1, true]} /><Glow color={by("cool").color} opacity={0.2} /></mesh>)}
            <mesh ref={(m) => light("gate-0", m)} position={[0, Y, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.18, 4.6, 24, 1, true]} /><Glow color={by("gate").color} opacity={0.07} /></mesh>
            <mesh ref={(m) => light("qubit-0", m)} position={[0, 1.32, 0]}><cylinderGeometry args={[0.14, 0.03, 1.95, 24, 1, true]} /><Glow color={by("qubit").color} opacity={0.2} /></mesh>
            <Beam ref={(m) => light("tweezer-0", m)} a={[1.75, SHAPER, 0]} b={[0, SHAPER, 0]} r={0.14}><Glow color={by("tweezer").color} opacity={0.22} /></Beam>
            <Beam ref={(m) => light("tweezer-1", m)} a={[0, SHAPER, 0]} b={[0, -2.02, 0]} r={0.14} ends={0.5}><Glow color={by("tweezer").color} opacity={0.22} /></Beam>
            <Part id="rydberg">
                {HEADS.map(({ id, turn, out, label }) => (
                    <group key={`${id}${turn}`} rotation={[0, turn, 0]}>
                        <group position={[0, Y, out]}><LaserHead laser={by(id)} label={label} named={named} on={lit === id} onPoint={point} onPick={onPiece} /></group>
                        {id === "cool" && <group position={[0, Y, -2.5]}><mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.25, 0.25, 0.06, 32]} /><meshStandardMaterial color="#dfe8f2" roughness={0.05} metalness={1} /></mesh><mesh position={[0, 0, -0.06]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.29, 0.29, 0.08, 32]} /><Metal color="#59626e" /></mesh></group>}
                    </group>
                ))}
                <group position={[0, 2.3, 0]} rotation={[-Math.PI / 2, 0, 0]}><LaserHead laser={by("qubit")} named={named} on={lit === "qubit"} onPoint={point} onPick={onPiece} fibre={false} /></group>
                <group position={[1.75, SHAPER, 0]} rotation={[0, Math.PI / 2, 0]}><LaserHead laser={by("tweezer")} named={named} on={lit === "tweezer"} onPoint={point} onPick={onPiece} /></group>
            </Part>
        </>
    );
}

/* ------------------------------------------------------ Glass and vacuum */
const BACK = -1.15;
const bolts = Array.from({ length: 14 }, (_, k): Point => [Math.sin((k / 14) * Math.PI * 2) * 0.98, Math.cos((k / 14) * Math.PI * 2) * 0.98, 0.07]);
const NECK = tube([[0.9, 0.35, -2.4], [1.35, 0.35, -2.45], [1.6, 0.1, -2.5], [1.62, -0.35, -2.5]], 0.17);

/** A glass box fused to a steel chamber, with a pump, and coils above and below */
function Cell() {
    const frame = <meshStandardMaterial color="#8fa6bf" roughness={0.3} />;
    return (
        <>
            <mesh position={[0, Y, 0]}><boxGeometry args={[3, 1.6, 2.3]} /><Glass /></mesh>
            {[-1, 1].flatMap((y) => [-1, 1].map((z) => <mesh key={`${y}${z}`} position={[0, Y + y * 0.8, z * 1.15]}><boxGeometry args={[3.04, 0.035, 0.035]} />{frame}</mesh>))}
            {[-1, 1].flatMap((y) => [-1, 1].map((x) => <mesh key={`${y}${x}`} position={[x * 1.5, Y + y * 0.8, 0]}><boxGeometry args={[0.035, 0.035, 2.3]} />{frame}</mesh>))}
            {[-1, 1].flatMap((x) => [-1, 1].map((z) => <mesh key={`v${x}${z}`} position={[x * 1.5, Y, z * 1.15]}><boxGeometry args={[0.035, 1.6, 0.035]} />{frame}</mesh>))}
            <group position={[0, Y, BACK - 0.08]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.1, 1.1, 0.12, 64]} /><Metal color="#8f99a6" /></mesh>
                <mesh position={[0, 0, 0.065]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.24, 0.24, 0.02, 32]} /><meshStandardMaterial color="#1b2027" roughness={0.9} /></mesh>
                <Many at={bolts}><sphereGeometry args={[0.035, 10, 8]} /><Metal color="#59626e" /></Many>
                <mesh position={[0, 0, -0.75]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.78, 0.78, 1.4, 48]} /><Metal color="#b4bcc6" /></mesh>
                {[-0.13, -1.45].map((z) => <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1, 1, 0.1, 48]} /><Metal color="#8f99a6" /></mesh>)}
            </group>
            <mesh geometry={NECK}><Metal color="#b4bcc6" /></mesh>
            <mesh position={[1.62, -0.7, -2.5]}><boxGeometry args={[0.6, 0.75, 0.5]} /><meshStandardMaterial color="#3d444d" roughness={0.6} /></mesh>
            {[[1.62, 1.42], [-0.62, 1.42]].map(([y, r]) => [-0.075, 0, 0.075].map((d) => <mesh key={`${y}${d}`} position={[0, y + d, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r, 0.045, 12, 72]} /><Metal color="#c0703c" rough={0.35} /></mesh>))}
        </>
    );
}

export default function AtomArray(props: BenchModel) {
    return (
        <Bench {...props} from={FROM} home={VIEW} views={VIEWS} tags={TAGS} steps={STEPS} keep={KEEP} quiet={QUIET}>
            <Part id="optics">
                <mesh position={[0, -1.02, 0]}><cylinderGeometry args={[0.95, 0.85, 0.12, 48]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} metalness={0.1} /></mesh>
                <mesh position={[0, -1.38, 0]}><cylinderGeometry args={[1.05, 0.72, 0.6, 48]} /><Metal color="#7d8794" /></mesh>
                <mesh position={[0, -1.85, 0]}><cylinderGeometry args={[0.72, 0.72, 0.34, 48]} /><Metal color="#3d444d" rough={0.5} /></mesh>
                {/* The light shaper, turning the beam from the side up into the lens */}
                <group position={[-0.03, SHAPER - 0.03, 0]} rotation={[0, 0, -Math.PI / 4]}>
                    <mesh position={[0, -0.05, 0]}><boxGeometry args={[0.86, 0.1, 0.72]} /><Metal color="#2b3038" rough={0.6} /></mesh>
                    <mesh position={[0, 0.005, 0]}><boxGeometry args={[0.62, 0.02, 0.5]} /><meshStandardMaterial color="#8fb7ee" roughness={0.12} metalness={0.7} /></mesh>
                </group>
            </Part>
            <Lab on={props.selected === "atoms"} named={props.selected === "rydberg"} piece={props.piece ?? null} onPiece={props.onPiece ?? (() => {})} selected={props.selected} />
            <Part id="cell"><Cell /></Part>
        </Bench>
    );
}
