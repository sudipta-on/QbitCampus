import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import Bench, { Glow, Metal, Part } from "./Bench";
import { useClock, type BenchModel } from "./benchTools";

/* Light guided through a chip. Simplified and not to scale. */
type Point = [number, number, number];
const TOP = 0.13;
const LANES = [-0.75, -0.25, 0.25, 0.75];
/** Where neighbouring guides meet: position along the chip, and the upper lane of the pair */
const MEET = [[-0.75, 0], [-0.75, 2], [0, 1], [0.75, 0], [0.75, 2]] as const;
const [ENTER, LEAVE] = [-1.75, 1.75];

/** Sideways place of the light that starts in `lane`: it dips toward its neighbour wherever the two meet */
const side = (lane: number, x: number) => {
    let z = LANES[lane];
    for (const [at, up] of MEET) if (lane === up || lane === up + 1) z += (lane === up ? 1 : -1) * 0.22 * Math.exp(-(((x - at) / 0.17) ** 4));
    return z;
};
const guide = (lane: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => { const x = ENTER + (i / 89) * (LEAVE - ENTER); return new THREE.Vector3(x, TOP, side(lane, x)); })), 180, 0.02, 8);
const COIL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 140 }, (_, i) => { const t = i / 139; const a = t * Math.PI * 10; const r = 0.42 + 0.02 * Math.sin(a * 3); return new THREE.Vector3(0.2 + Math.cos(a) * r, 0.1 + t * 0.12, -2 + Math.sin(a) * r); })), 420, 0.018, 8);
const VIEW = { at: [0.1, 0, -0.35] as Point, size: [6.6, 4.2] as [number, number] };
const VIEWS = {
    source: { at: [-2, 0.1, 0] as Point, size: [2.4, 2] as [number, number] }, guides: { at: [0, 0.1, 0] as Point, size: [4, 2.4] as [number, number] }, shifter: { at: [0, 0.1, 0] as Point, size: [3.4, 2] as [number, number] },
    detector: { at: [2.15, 0.15, 0] as Point, size: [2.4, 2] as [number, number] }, fibre: { at: [0.2, 0.1, -1.6] as Point, size: [4.4, 2.6] as [number, number] },
};
const TAGS: Record<string, Point> = { source: [-2.15, 0.45, 0.8], guides: [-0.35, 0.4, 0.25], shifter: [0.4, 0.45, -0.75], detector: [1.3, 0.1, 1.3], fibre: [-0.4, 0.5, -2.1] };
/** Two photons set off; they meet; they leave together; one detector clicks; done */
const STEPS = [0, 1.7, 2.6, 4.2, 6];
const FROM: Point = [0.9, 3.4, 4.6];
const PADS: Point[] = [[-0.38, TOP + 0.02, -0.75], [-0.38, TOP + 0.02, 0.25], [0.38, TOP + 0.02, -0.25], [0.38, TOP + 0.02, 0.75], [1.2, TOP + 0.02, -0.75], [1.2, TOP + 0.02, 0.25]];
const HAIRPIN = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.18, 0, -0.05], [0.12, 0, -0.05], [0.18, 0, 0], [0.12, 0, 0.05], [-0.18, 0, 0.05]].map((p) => new THREE.Vector3(...p)), false, "catmullrom", 0.2), 40, 0.014, 6);

function Photons() {
    const clock = useClock();
    const dots = useRef<(THREE.Mesh | null)[]>([]);
    const click = useRef<(THREE.Mesh | null)[]>([]);
    const out = useRef(1);
    useFrame(() => {
        const t = clock.current;
        if (t !== null && t < 0.1) out.current = Math.random() < 0.5 ? 1 : 2;
        // The middle two lanes meet once, at the centre of the chip. Identical photons always leave by the same side
        const x = t === null ? ENTER : t < 2.1 ? THREE.MathUtils.lerp(ENTER - 0.25, 0, t / 2.1) : THREE.MathUtils.lerp(0, LEAVE + 0.35, (t - 2.1) / 2.1);
        dots.current.forEach((m, k) => {
            if (!m) return;
            m.visible = t !== null && t < 4.2;
            const lane = x < 0 ? k + 1 : out.current;
            m.position.set(x - (x > 0 ? k * 0.1 : 0), TOP + 0.01, side(lane, x));
        });
        click.current.forEach((m, k) => { if (m) (m.material as THREE.MeshBasicMaterial).opacity = t !== null && t > 4.1 && k === out.current ? 0.75 * (0.5 + 0.5 * Math.cos((t - 4.1) * 8)) : 0; });
    });
    return (
        <>
            {[0, 1].map((k) => <mesh key={k} ref={(m) => { dots.current[k] = m; if (m) m.userData.live = true; }} visible={false}><sphereGeometry args={[0.055, 18, 12]} /><Glow color="#f1ba55" /></mesh>)}
            <Part id="detector">{LANES.map((z, k) => <mesh key={z} ref={(m) => { click.current[k] = m; if (m) m.userData.live = true; }} position={[2.15, 0.3, z]}><sphereGeometry args={[0.24, 24, 16]} /><Glow color="#f1ba55" opacity={0} /></mesh>)}</Part>
        </>
    );
}

export default function PhotonChip(props: BenchModel) {
    const guides = useMemo(() => LANES.map((_, i) => guide(i)), []);
    return (
        <Bench {...props} from={FROM} home={VIEW} views={VIEWS} tags={TAGS} steps={STEPS}>
            <Part id="guides">
                <mesh position={[0, 0, 0]}><boxGeometry args={[3.5, 0.2, 2.2]} /><meshStandardMaterial color="#27405f" roughness={0.35} metalness={0.3} /></mesh>
                {guides.map((g, i) => <mesh key={i} geometry={g}><meshStandardMaterial color="#8fd0ff" roughness={0.3} /></mesh>)}
            </Part>
            <Part id="shifter">{PADS.map((p, i) => <mesh key={i} position={p}><boxGeometry args={[0.24, 0.05, 0.13]} /><Metal color="#d9a441" /></mesh>)}</Part>
            <Part id="source">
                <mesh position={[-2.05, 0, 0]}><boxGeometry args={[0.6, 0.2, 2.2]} /><meshStandardMaterial color="#39424e" roughness={0.5} /></mesh>
                {LANES.map((z) => <group key={z}><mesh position={[-2.05, TOP, z]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.13, 0.024, 10, 40]} /><meshStandardMaterial color="#f08a4b" roughness={0.3} /></mesh><mesh position={[-1.98, TOP, z + 0.165]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.44, 8]} /><meshStandardMaterial color="#8fd0ff" /></mesh></group>)}
            </Part>
            <Part id="detector">
                <mesh position={[2.15, 0, 0]}><boxGeometry args={[0.72, 0.2, 2.2]} /><meshStandardMaterial color="#c9d2dc" roughness={0.35} metalness={0.4} /></mesh>
                {LANES.map((z) => <mesh key={z} geometry={HAIRPIN} position={[2.1, TOP, z]}><Metal color="#6f4fd0" /></mesh>)}
                <mesh position={[2.15, -0.22, 0]}><boxGeometry args={[0.85, 0.22, 2.35]} /><Metal color="#b9683c" /></mesh>
            </Part>
            <Part id="fibre">
                <mesh geometry={COIL}><meshStandardMaterial color="#f0b43c" roughness={0.4} /></mesh>
                {[-1, 1].map((s) => <mesh key={s} position={[0.2 + s * 1.15, 0.02, -1.95]}><boxGeometry args={[0.7, 0.2, 0.7]} /><meshStandardMaterial color="#27405f" roughness={0.35} metalness={0.3} /></mesh>)}
                {[-1, 1].map((s) => <mesh key={s} position={[0.2 + s * 0.6, 0.12, -1.95]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.018, 0.018, 0.42, 8]} /><meshStandardMaterial color="#f0b43c" /></mesh>)}
            </Part>
            <Photons />
        </Bench>
    );
}
