import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Bench, { Beam, Glass, Glow, Many, Metal, Part } from "./Bench";
import { between, useClock, type BenchModel } from "./benchTools";

/* A surface trap. Simplified and not to scale: the ions really sit a fraction of a millimetre above the chip. */
type Point = [number, number, number];
const IONS = [-3, -2, -1, 0, 1, 2, 3].map((i) => i * 0.3);
const PAIR = [1, 5];
const Y = 0.42;
const PADS: Point[] = [-1, 1].flatMap((s) => Array.from({ length: 15 }, (_, i): Point => [(i - 7) * 0.19, 0.07, s * 0.36]));
const VIEW = { at: [0, 0.25, 0] as Point, size: [6, 4.6] as [number, number] };
const VIEWS = {
    vacuum: { at: [0, 0.1, 0] as Point, size: [5, 4] as [number, number] }, trap: { at: [0, 0.1, 0] as Point, size: [3.6, 2] as [number, number] }, ions: { at: [0, Y, 0] as Point, size: [2.6, 1.3] as [number, number] },
    lasers: { at: [0, 0.4, 0.6] as Point, size: [5.4, 3.4] as [number, number] }, camera: { at: [0, 1.3, 0] as Point, size: [3, 3.6] as [number, number] },
};
const TAGS: Record<string, Point> = { vacuum: [1.1, 0.5, -1.65], trap: [1.4, 0.12, -0.1], ions: [-0.95, 0.68, 0], lasers: [0.75, 0.3, 2.75], camera: [0.4, 2.2, 0] };
/** Beams on; the chain swings; beams off; look; done */
const STEPS = [0, 1.4, 3.6, 4.8, 7.2];
const FROM: Point = [2.6, 2.9, 5];

function Ions() {
    const clock = useClock();
    const ions = useRef<(THREE.Mesh | null)[]>([]);
    const beams = useRef<(THREE.Mesh | null)[]>([]);
    const look = useRef<THREE.Mesh>(null);
    const both = useRef(true);
    useFrame(() => {
        const t = clock.current;
        if (t !== null && t < 0.1) both.current = Math.random() < 0.5; // the pair agrees; which way is chance
        // Pushed by the light, the whole chain swings as one. That shared motion links the pair
        const swing = between(t, 1.4, 3.6, 0.5) * Math.sin((t ?? 0) * 16) * 0.05;
        const seen = between(t, 4.8, 7.2);
        ions.current.forEach((m, i) => {
            if (!m) return;
            m.position.x = IONS[i] + swing;
            const paired = PAIR.includes(i);
            const lit = paired ? both.current : false;
            const mat = m.material as THREE.MeshBasicMaterial;
            mat.color.set(paired && t !== null ? "#f1ba55" : "#4f9bf5").lerp(new THREE.Color(lit ? "#ffffff" : "#1d3252"), seen);
            m.scale.setScalar(1 + (lit ? 0.7 : 0) * seen + (paired ? between(t, 0, 4.8) * 0.3 : 0));
        });
        beams.current.forEach((b) => { if (b) (b.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.75 * between(t, 0.2, 3.6); });
        if (look.current) (look.current.material as THREE.MeshBasicMaterial).opacity = 0.06 + 0.24 * seen;
    });
    return (
        <>
            <Part id="ions">{IONS.map((x, i) => <mesh key={i} ref={(m) => { ions.current[i] = m; }} position={[x, Y, 0]}><sphereGeometry args={[0.06, 20, 14]} /><Glow color="#4f9bf5" /></mesh>)}</Part>
            <Part id="lasers">
                {PAIR.map((p, k) => (
                    <group key={p}>
                        <group userData={{ live: true }}><Beam ref={(m) => { beams.current[k] = m; if (m) m.userData.live = true; }} a={[IONS[p], Y, 2.1]} b={[IONS[p], Y, 0]} r={0.05} ends={0.018}><Glow color="#d8433b" opacity={0.12} /></Beam></group>
                        <Beam a={[IONS[p], Y, 2.7]} b={[IONS[p], Y, 2.1]} r={0.16} solid><Metal color="#3d444d" rough={0.5} /></Beam>
                        <mesh position={[IONS[p], Y, 2.1]}><sphereGeometry args={[0.15, 20, 14]} /><Glass opacity={0.4} /></mesh>
                    </group>
                ))}
            </Part>
            <Part id="camera"><mesh ref={(m) => { look.current = m; if (m) m.userData.live = true; }} position={[0, 0.95, 0]}><cylinderGeometry args={[0.32, 1.02, 1.05, 32, 1, true]} /><Glow color="#8fc0ff" opacity={0.06} /></mesh></Part>
        </>
    );
}

export default function IonTrap(props: BenchModel) {
    return (
        <Bench {...props} from={FROM} home={VIEW} views={VIEWS} tags={TAGS} steps={STEPS}>
            <Part id="vacuum">
                <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[2.1, 2.1, 0.12, 64]} /><Metal color="#aab2bd" /></mesh>
                {/* The front is cut away */}
                <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[2, 2, 0.85, 64, 1, true, 0.8, Math.PI * 2 - 1.6]} /><meshStandardMaterial color="#aab2bd" metalness={0.85} roughness={0.35} side={THREE.DoubleSide} /></mesh>
                {[1.75, 2.75, 3.55, 4.55].map((a) => (
                    <group key={a} rotation={[0, a, 0]}><mesh position={[0, 0.05, 2.02]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.3, 0.3, 0.1, 32]} /><Metal color="#7d8794" /></mesh><mesh position={[0, 0.05, 2.08]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.21, 0.21, 0.03, 32]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} metalness={0.2} /></mesh></group>
                ))}
            </Part>
            <Part id="trap">
                <mesh position={[0, -0.2, 0]}><boxGeometry args={[2.5, 0.36, 1.3]} /><meshStandardMaterial color="#39424e" roughness={0.6} /></mesh>
                <mesh position={[0, 0.01, 0]}><boxGeometry args={[3.1, 0.06, 1.2]} /><meshStandardMaterial color="#e9e5dc" roughness={0.5} /></mesh>
                <Many at={PADS}><boxGeometry args={[0.165, 0.05, 0.34]} /><Metal color="#d9a441" /></Many>
                {[-0.12, 0.12].map((z) => <mesh key={z} position={[0, 0.07, z]}><boxGeometry args={[2.85, 0.05, 0.09]} /><Metal color="#b9683c" /></mesh>)}
            </Part>
            <Part id="camera">
                <mesh position={[0, 1.62, 0]}><cylinderGeometry args={[0.36, 0.33, 0.34, 40]} /><Metal color="#7d8794" /></mesh>
                <mesh position={[0, 2, 0]}><cylinderGeometry args={[0.28, 0.28, 0.46, 40]} /><Metal color="#3d444d" rough={0.5} /></mesh>
                <mesh position={[0, 1.44, 0]}><cylinderGeometry args={[0.28, 0.24, 0.05, 40]} /><meshStandardMaterial color="#5f9be0" roughness={0.1} /></mesh>
            </Part>
            <Ions />
        </Bench>
    );
}
