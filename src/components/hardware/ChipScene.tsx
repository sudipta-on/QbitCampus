import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import type { OrbitControls as Controls } from "three-stdlib";
import * as THREE from "three";
import type { Lattice } from "../../lib/lattice";

/** What the page wants shown. Colours run from pale (0) to strong (1). */
export interface Look {
    /** One colour per qubit; null for one that was switched off */
    qubits: (number | null)[];
    /** One colour per link, when links are what is being measured */
    links?: (number | null)[];
    /** Qubits and links picked out in gold */
    gold: Set<number>;
    /** Steps from the chosen qubit, for a wave to follow */
    wave?: number[];
    /** Qubits in order, for a state to travel along */
    route?: number[];
    /** Qubits a pulse is sent to from the chosen one */
    calls?: number[];
}
interface Props {
    lattice: Lattice;
    /** Row spacing against column spacing */
    pitch: number;
    tunable: boolean;
    look: Look;
    chosen: number[];
    tags: string[];
    onPick: (q: number) => void;
    dark: boolean;
    /** Motion that repeats. Off for reduced motion, when paused, and when out of sight */
    playing: boolean;
    reduced: boolean;
}

// The theme's own colours, which a canvas can't read from the stylesheet
const LIGHT = { pale: "#d3dcea", strong: "#0b57d0", gold: "#e5a32e", wire: "#a2a8b0", rim: "#7d858f", off: "#f4f5f7", ink: "#17191c" };
const DARK = { pale: "#4a647c", strong: "#4daafc", gold: "#e2c14f", wire: "#6e6e6e", rim: "#9a9a9a", off: "#1e1e1e", ink: "#d4d4d4" };

const RADIUS = 0.3;
/** How far the network bows, against its half-width. A chip is flat; the bow is what gives the drawing depth */
const BOW = 0.26;
const FROM = new THREE.Vector3(0.5, 1, 0.92).normalize();
// Pale to strong, mixed as the page mixes them: a linear mix of these two would lean violet
const ramp = (pale: string, strong: string) => Array.from({ length: 33 }, (_, i) => {
    const part = (hex: string, k: number) => parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16);
    return new THREE.Color(`rgb(${[0, 1, 2].map((k) => Math.round(part(pale, k) + ((part(strong, k) - part(pale, k)) * i) / 32)).join(",")})`);
});
const backOut = (t: number) => { const x = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; };
const NO_BOUNDS = new THREE.Sphere(new THREE.Vector3(), 1e4);

function Chip({ lattice, pitch, tunable, look, chosen, tags, onPick, dark, playing, reduced }: Props) {
    const { camera, size, invalidate, gl } = useThree();
    const connected = useThree((state) => state.events.connected);
    const controls = useRef<Controls>(null);
    const discs = useRef<THREE.InstancedMesh>(null);
    const beams = useRef<THREE.InstancedMesh>(null);
    const switches = useRef<THREE.InstancedMesh>(null);
    const sparks = useRef<THREE.InstancedMesh>(null);
    const lamp = useRef<THREE.DirectionalLight>(null);
    const born = useRef(0);
    const beat = useRef(0);
    const turning = useRef(!reduced);

    const { at, links, arrive } = useMemo(() => {
        const cols = Math.max(...lattice.qubits.map((q) => q.col));
        const rows = Math.max(...lattice.qubits.map((q) => q.row));
        const far = Math.hypot(cols / 2, (rows / 2) * pitch);
        const at = lattice.qubits.map((q) => {
            const [x, z] = [q.col - cols / 2, (q.row - rows / 2) * pitch];
            return new THREE.Vector3(x, far * BOW * (0.5 - (x * x + z * z) / (far * far)), z);
        });
        return {
            at,
            arrive: at.map(({ x, z }) => (Math.hypot(x, z) / far) * 0.75),
            links: lattice.links.map(([a, b]) => {
                const along = at[b].clone().sub(at[a]);
                const long = along.length();
                return { a, b, mid: at[a].clone().add(at[b]).divideScalar(2), long, turn: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.divideScalar(long)) };
            }),
        };
    }, [lattice, pitch]);
    // What is on screen now, easing towards what is wanted
    const now = useRef<{ qc: THREE.Color[]; lc: THREE.Color[] } | null>(null);
    const colours = useMemo(() => Object.fromEntries(Object.entries(dark ? DARK : LIGHT).map(([k, v]) => [k, new THREE.Color(v)])) as Record<keyof typeof LIGHT, THREE.Color>, [dark]);
    const shades = useMemo(() => (dark ? ramp(DARK.pale, DARK.strong) : ramp(LIGHT.pale, LIGHT.strong)), [dark]);
    const tools = useMemo(() => ({ m: new THREE.Matrix4(), p: new THREE.Vector3(), s: new THREE.Vector3(), r: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0), c: new THREE.Color(), way: new THREE.Vector3(), side: new THREE.Vector3(), lift: new THREE.Vector3() }), []);
    const onRoute = useMemo(() => {
        const next = new Map<string, number>();
        look.route?.forEach((q, i, all) => { if (i) next.set(`${Math.min(q, all[i - 1])},${Math.max(q, all[i - 1])}`, i); });
        return next;
    }, [look.route]);

    useEffect(() => { invalidate(); }, [look, chosen, colours, playing, size, invalidate]);
    useEffect(() => { beat.current = 0; }, [look.wave, look.route, look.calls]);
    useEffect(() => { for (const m of [discs, beams]) if (m.current) m.current.boundingSphere = NO_BOUNDS; }, []);

    useFrame((_, raw) => {
        const dt = Math.min(raw, 0.05);
        born.current += dt;
        const age = reduced ? 9 : born.current;
        if (playing) beat.current += dt;
        const t = beat.current;
        const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
        let busy = age < 1.7 || playing;
        const { m, p, s, r, up, c, way, side, lift } = tools;

        const first = !now.current;
        now.current ??= {
            qc: at.map(() => new THREE.Color(colours.pale)), lc: links.map(() => new THREE.Color(colours.wire)),
        };
        const shown = now.current;

        // A wave runs out from the chosen qubit, one step at a time
        const most = look.wave ? Math.max(...look.wave) : 0;
        const front = playing && look.wave ? (t * Math.max(5, most / 3.2)) % (most + 7) : -9;
        // A state walks the route, one swap at a time, and rests at the end
        const hops = look.route ? look.route.length - 1 : 0;
        const pace = Math.max(3, hops / 4.5);
        const walked = !look.route ? 0 : playing ? Math.min(hops, (t * pace) % (hops + pace * 1.1)) : hops;

        for (let i = 0; i < at.length; i++) {
            const v = look.qubits[i];
            if (look.gold.has(i)) c.copy(colours.gold); else if (v === null) c.copy(colours.off); else c.copy(shades[Math.round(v * 32)]);
            if (Math.abs(c.r - shown.qc[i].r) + Math.abs(c.b - shown.qc[i].b) > 0.01) busy = true;
            shown.qc[i].lerp(c, first ? 1 : k);
            const crest = look.wave ? Math.exp(-(((look.wave[i] - front) / 0.9) ** 2)) : 0;
            const grown = backOut((age - arrive[i]) / 0.55);
            m.compose(at[i], r.identity(), s.setScalar(Math.max(0.001, grown) * (1 + crest * 0.35)));
            discs.current!.setMatrixAt(i, m);
            discs.current!.setColorAt(i, c.copy(shown.qc[i]).lerp(colours.gold, crest * 0.85));
        }
        links.forEach(({ a, b, mid, long, turn }, i) => {
            const v = look.links?.[i];
            const step = onRoute.get(`${Math.min(a, b)},${Math.max(a, b)}`);
            const lit = step !== undefined ? step <= walked + 0.5 : look.calls && look.gold.has(a) && look.gold.has(b) && (chosen[0] === a || chosen[0] === b);
            if (lit) c.copy(colours.gold); else if (v === undefined) c.copy(colours.wire); else if (v === null) c.copy(colours.off); else c.copy(shades[Math.round(v * 32)]);
            if (Math.abs(c.r - shown.lc[i].r) + Math.abs(c.b - shown.lc[i].b) > 0.01) busy = true;
            shown.lc[i].lerp(c, first ? 1 : k);
            const grown = THREE.MathUtils.smoothstep(age, Math.max(arrive[a], arrive[b]) + 0.3, Math.max(arrive[a], arrive[b]) + 0.7);
            const thick = look.links ? 0.13 : 0.055;
            m.compose(mid, turn, s.set(thick, Math.max(0.001, long * grown), thick));
            beams.current!.setMatrixAt(i, m);
            beams.current!.setColorAt(i, shown.lc[i]);
            if (tunable && switches.current) {
                // The coupler between two qubits opens as a pulse goes through
                const open = look.calls && lit ? Math.exp(-((((t % 1.7) / 0.9 - 0.5) / 0.22) ** 2)) : 0;
                const wide = look.links ? 0.001 : (0.11 + open * 0.12) * Math.max(0.001, grown);
                m.compose(mid, turn, s.set(wide, 0.2 * Math.max(0.001, grown), wide));
                switches.current.setMatrixAt(i, m);
                switches.current.setColorAt(i, lit ? colours.gold : colours.rim);
            }
        });

        // Light travelling between qubits
        const spark = (i: number, a: number, b: number, along: number, high: number, wide: number) => {
            p.lerpVectors(at[a], at[b], along).y += Math.sin(Math.PI * along) * high;
            m.compose(p, r.identity(), s.setScalar(wide));
            sparks.current!.setMatrixAt(i, m);
        };
        for (let i = 0; i < 4; i++) {
            const to = look.calls?.[i];
            const u = (t % 1.7) / 0.9;
            if (to !== undefined && playing && u < 1) spark(i, chosen[0], to, u, 0.35, 0.17);
            else if (look.route && i === 0 && hops) { const h = Math.min(hops - 1, Math.floor(walked)); spark(0, look.route[h], look.route[h + 1], walked - h, 0.5, 0.24); }
            else sparks.current!.setMatrixAt(i, m.makeScale(0, 0, 0));
        }
        for (const mesh of [discs.current, beams.current, switches.current, sparks.current]) {
            if (!mesh) continue;
            mesh.instanceMatrix.needsUpdate = true;
            if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }

        // The network starts as seen from above, tips into view, and always just fills the window
        const orbit = controls.current;
        if (orbit) {
            const lens = camera as THREE.PerspectiveCamera;
            way.copy(camera.position).sub(orbit.target).normalize();
            if (turning.current) {
                way.lerp(FROM, 1 - Math.exp(-dt * 3.2)).normalize();
                if (way.distanceTo(FROM) < 0.004) turning.current = false; else busy = true;
            }
            side.crossVectors(up, way).normalize();
            lift.crossVectors(way, side);
            const [tanY, tanX] = [Math.tan((lens.fov * Math.PI) / 360), Math.tan((lens.fov * Math.PI) / 360) * lens.aspect];
            // Furthest reach each way, allowing for nearer corners looking bigger
            const reach = [-Infinity, -Infinity, -Infinity, -Infinity];
            for (const q of at) {
                const [near, over, high] = [q.dot(way) + RADIUS, q.dot(side) / tanX, q.dot(lift) / tanY];
                const [wide, tall] = [(RADIUS * 1.6) / tanX, (RADIUS * 1.6) / tanY];
                [near + over + wide, near - over + wide, near + high + tall * 1.8, near - high + tall].forEach((v, i) => { reach[i] = Math.max(reach[i], v); });
            }
            const [right, left, top, foot] = reach;
            orbit.target.set(0, 0, 0).addScaledVector(side, ((right - left) / 2) * tanX).addScaledVector(lift, ((top - foot) / 2) * tanY);
            camera.position.copy(orbit.target).addScaledVector(way, (Math.max(right + left, top + foot) / 2) * 1.04);
            camera.lookAt(orbit.target);
            // The light comes over the viewer's left shoulder, so every side is lit when turned to
            lamp.current?.position.copy(way).addScaledVector(lift, 0.75).addScaledVector(side, -0.55);
        }
        if (busy) invalidate();
    });

    // A press picks the nearest qubit on screen, so small ones are as easy to hit as big ones
    useEffect(() => {
        const pad = connected as HTMLElement | undefined;
        if (!pad) return;
        let from = [0, 0];
        const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; };
        const press = (e: MouseEvent) => {
            if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) return;
            const box = gl.domElement.getBoundingClientRect();
            const spot = new THREE.Vector3();
            let [best, gap, depth] = [-1, 36, Infinity];
            at.forEach((q, i) => {
                spot.copy(q).project(camera);
                const g = Math.hypot(box.left + ((spot.x + 1) / 2) * box.width - e.clientX, box.top + ((1 - spot.y) / 2) * box.height - e.clientY);
                // Of two in almost the same place, the one in front
                if (g < gap - 3 || (g < gap + 3 && spot.z < depth)) [best, gap, depth] = [i, Math.min(g, gap), spot.z];
            });
            if (best >= 0) onPick(best);
        };
        pad.addEventListener("pointerdown", down);
        pad.addEventListener("click", press);
        return () => { pad.removeEventListener("pointerdown", down); pad.removeEventListener("click", press); };
    }, [at, camera, connected, gl, onPick]);

    return (
        <>
            <ambientLight intensity={dark ? 1.5 : 1.75} />
            <directionalLight ref={lamp} position={[-5, 12, 6]} intensity={dark ? 1.9 : 1.7} />
            <OrbitControls ref={controls} enablePan={false} enableZoom={false} enableDamping={false} minPolarAngle={0.05} maxPolarAngle={Math.PI - 0.05} onStart={() => { turning.current = false; }} onChange={() => invalidate()} />
            <instancedMesh ref={discs} args={[undefined, undefined, at.length]} frustumCulled={false} raycast={() => null}><sphereGeometry args={at.length > 500 ? [RADIUS, 16, 12] : [RADIUS, 28, 20]} /><meshStandardMaterial roughness={0.42} /></instancedMesh>
            <instancedMesh ref={beams} args={[undefined, undefined, links.length]} frustumCulled={false} raycast={() => null}><cylinderGeometry args={[1, 1, 1, 12]} /><meshStandardMaterial roughness={0.6} /></instancedMesh>
            {tunable && <instancedMesh ref={switches} args={[undefined, undefined, links.length]} frustumCulled={false} raycast={() => null}><cylinderGeometry args={[1, 1, 1, 16]} /><meshStandardMaterial roughness={0.5} /></instancedMesh>}
            <instancedMesh ref={sparks} args={[undefined, undefined, 4]} frustumCulled={false} raycast={() => null}><sphereGeometry args={[1, 20, 14]} /><meshBasicMaterial color={dark ? "#fff3c4" : colours.ink} /></instancedMesh>
            {chosen.map((q, i) => (
                <group key={i} position={at[q]}>
                    <Html center zIndexRange={[5, 1]} className="pointer-events-none">
                        <span aria-hidden="true" className="-mt-9 block whitespace-nowrap rounded-full bg-ink px-2.5 py-0.5 text-sm font-medium tabular-nums text-bg shadow-sm">{tags[i] ?? q}</span>
                    </Html>
                </group>
            ))}
        </>
    );
}

/** A chip as a network in space: a ball for each qubit, a rod for each link, and what passes along those. */
export default function ChipScene(props: Props & { id: string }) {
    return (
        <Canvas flat frameloop="demand" dpr={[1, 2]} camera={{ position: props.reduced ? FROM.clone().multiplyScalar(30).toArray() : [0, 30, 2], fov: 32, near: 0.5, far: 400 }}>
            <Chip key={props.id} {...props} />
        </Canvas>
    );
}
