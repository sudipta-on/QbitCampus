import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Bench, { Beam, Glass, Glow, Many, Metal, Part } from "./Bench";
import { between, ease, useClock, type BenchModel } from "./benchTools";

/* Atoms held in a grid of focused light. Simplified and not to scale. */
type Point = [number, number, number];
const GAP = 0.3;
const SPOTS: Point[] = Array.from({ length: 48 }, (_, i) => [((i % 8) - 3.5) * GAP, 0.35, (Math.floor(i / 8) - 2.5) * GAP]);
/** One atom is carried over to sit beside the other */
const [MOVER, HOST] = [33, 20];
const REST = SPOTS.filter((_, i) => i !== MOVER && i !== HOST);
const NEAR = new THREE.Vector3(SPOTS[HOST][0] - 0.11, 0.35, SPOTS[HOST][2]);
const START = new THREE.Vector3(...SPOTS[MOVER]);
const VIEW = { at: [0, -0.1, 0] as Point, size: [6, 4.8] as [number, number] };
const VIEWS = {
    cell: { at: [0, 0.3, 0] as Point, size: [4.2, 3.2] as [number, number] }, atoms: { at: [0, 0.35, 0] as Point, size: [3, 2] as [number, number] }, tweezers: { at: [0, 0, 0] as Point, size: [3.4, 2.8] as [number, number] },
    optics: { at: [0, -1.2, 0] as Point, size: [3.8, 3] as [number, number] }, rydberg: { at: [0, 0.35, 0] as Point, size: [6, 3] as [number, number] },
};
const TAGS: Record<string, Point> = { cell: [-1.35, 1.25, 0], atoms: [0.3, 0.75, -0.4], tweezers: [1.25, -0.1, 0.9], optics: [0.75, -1.4, 0.4], rydberg: [2.2, 0.75, 0] };
/** Carry together; flash; carry back; look; done */
const STEPS = [0, 1.8, 3.4, 5, 7];
const FROM: Point = [2.8, 2.5, 5];

function Gate() {
    const clock = useClock();
    const mover = useRef<THREE.Group>(null);
    const host = useRef<THREE.Mesh>(null);
    const moved = useRef<THREE.Mesh>(null);
    const halo = useRef<THREE.Mesh>(null);
    const beams = useRef<(THREE.Mesh | null)[]>([]);
    useFrame(() => {
        const t = clock.current;
        const over = t === null ? 0 : ease(t, 0.2, 1.7) * (1 - ease(t, 3.5, 4.9));
        mover.current!.position.lerpVectors(START, NEAR, over);
        const flash = between(t, 1.9, 3.3, 0.35);
        // While excited, an atom swells so far that its neighbour can't follow. Together they swell once, not twice
        halo.current!.scale.setScalar(0.001 + flash);
        (halo.current!.material as THREE.MeshBasicMaterial).opacity = 0.32 * flash;
        beams.current.forEach((b) => { if (b) (b.material as THREE.MeshBasicMaterial).opacity = 0.07 + 0.4 * flash; });
        const colour = t === null ? "#4f9bf5" : "#f1ba55";
        for (const m of [host.current!, moved.current!]) (m.material as THREE.MeshBasicMaterial).color.set(colour);
    });
    return (
        <>
            <Part id="atoms">
                <Many at={REST}><sphereGeometry args={[0.045, 16, 12]} /><Glow color="#4f9bf5" /></Many>
                <mesh ref={host} position={SPOTS[HOST]}><sphereGeometry args={[0.055, 16, 12]} /><Glow color="#4f9bf5" /></mesh>
                <group ref={mover} position={SPOTS[MOVER]}>
                    <mesh ref={moved}><sphereGeometry args={[0.055, 16, 12]} /><Glow color="#4f9bf5" /></mesh>
                    <mesh position={[0, -0.52, 0]}><cylinderGeometry args={[0.012, 0.05, 0.98, 10, 1, true]} /><Glow color="#d8433b" opacity={0.3} /></mesh>
                </group>
                <mesh ref={(m) => { halo.current = m; if (m) m.userData.live = true; }} position={[NEAR.x + 0.05, 0.35, NEAR.z]} scale={0.001}><sphereGeometry args={[0.42, 32, 20]} /><Glow color="#f1ba55" opacity={0} /></mesh>
            </Part>
            <Part id="rydberg">
                {[-1, 1].map((s, k) => (
                    <group key={s}>
                        <Beam ref={(m) => { beams.current[k] = m; if (m) m.userData.live = true; }} a={[s * 2.3, 0.35, 0]} b={[0, 0.35, 0]} r={0.2}><Glow color={k ? "#3f7fe8" : "#d8433b"} opacity={0.07} /></Beam>
                        <Beam a={[s * 2.9, 0.35, 0]} b={[s * 2.3, 0.35, 0]} r={0.26} solid><Metal color="#3d444d" rough={0.5} /></Beam>
                        <mesh position={[s * 2.3, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.24, 0.24, 0.04, 32]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} /></mesh>
                    </group>
                ))}
            </Part>
        </>
    );
}
const LIGHT: Point[] = REST.map(([x, , z]) => [x, -0.17, z]);

export default function AtomArray(props: BenchModel) {
    return (
        <Bench {...props} from={FROM} home={VIEW} views={VIEWS} tags={TAGS} steps={STEPS}>
            <Part id="tweezers"><Many at={LIGHT}><cylinderGeometry args={[0.012, 0.05, 0.98, 10, 1, true]} /><Glow color="#d8433b" opacity={0.3} /></Many></Part>
            <Part id="optics">
                <mesh position={[0, -1.02, 0]}><cylinderGeometry args={[0.95, 0.85, 0.12, 48]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} metalness={0.1} /></mesh>
                <mesh position={[0, -1.38, 0]}><cylinderGeometry args={[1.05, 0.72, 0.6, 48]} /><Metal color="#7d8794" /></mesh>
                <mesh position={[0, -1.85, 0]}><cylinderGeometry args={[0.72, 0.72, 0.34, 48]} /><Metal color="#3d444d" rough={0.5} /></mesh>
            </Part>
            <Gate />
            <Part id="cell">
                <mesh position={[0, 0.35, 0]}><boxGeometry args={[3, 1.6, 2.3]} /><Glass /></mesh>
                {[-1, 1].flatMap((y) => [-1, 1].map((z) => <mesh key={`${y}${z}`} position={[0, 0.35 + y * 0.8, z * 1.15]}><boxGeometry args={[3.04, 0.035, 0.035]} /><meshStandardMaterial color="#8fa6bf" roughness={0.3} /></mesh>))}
                {[-1, 1].flatMap((y) => [-1, 1].map((x) => <mesh key={`${y}${x}`} position={[x * 1.5, 0.35 + y * 0.8, 0]}><boxGeometry args={[0.035, 0.035, 2.3]} /><meshStandardMaterial color="#8fa6bf" roughness={0.3} /></mesh>))}
                {[-1, 1].flatMap((x) => [-1, 1].map((z) => <mesh key={`v${x}${z}`} position={[x * 1.5, 0.35, z * 1.15]}><boxGeometry args={[0.035, 1.6, 0.035]} /><meshStandardMaterial color="#8fa6bf" roughness={0.3} /></mesh>))}
            </Part>
        </Bench>
    );
}
