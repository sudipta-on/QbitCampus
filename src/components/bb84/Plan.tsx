import { useEffect, useRef, useState } from "react";
import { angleOf, type Bit, type Round } from "../../lib/bb84";
import type { Instrument } from "./instruments";
import { advance, ARM, COLORS, X, type Clock, type Part, type Pose, type Wave } from "./flight";

interface Props {
    dark: boolean;
    round: Round | null;
    part: Part;
    playing: boolean;
    speed: number;
    tapped: boolean;
    clock: React.RefObject<Clock>;
    onPart: (part: Part) => void;
    onOver: () => void;
    /** The piece whose name is showing */
    pointed: Instrument | null;
    onPoint: (id: Instrument | null) => void;
}

/** Where each piece stands between the laser (0) and Bob's first detector (1) */
const STOPS: [at: number, share: number][] = [[X.laser, 0], [X.alice, 0.13], [X.eveIn, 0.37], [X.eveOut, 0.52], [X.bob, 0.76], [X.cube, 0.88], [X.end, 1]];
const shareOf = (x: number) => {
    const i = Math.max(1, STOPS.findIndex(([at]) => at >= x));
    const [[a, from], [b, to]] = [STOPS[i - 1], STOPS[i]];
    return from + ((x - a) / (b - a)) * (to - from);
};

/** A double arrow at an angle, the way polarisation is drawn on paper */
const Arrow = ({ r, angle, color, wide }: { r: number; angle: number; color: string; wide: number }) => (
    <g transform={`rotate(${-angle})`} stroke={color} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M${-r} 0H${r}M${-r * 0.6} ${-r * 0.38}L${-r} 0L${-r * 0.6} ${r * 0.38}M${r * 0.6} ${-r * 0.38}L${r} 0L${r * 0.6} ${r * 0.38}`} />
    </g>
);

/** A wheel seen face on, so its angle can be read straight off */
const Wheel = ({ x, y, r, angle, color, ring }: { x: number; y: number; r: number; angle: number; color: string; ring: string }) => (
    <g transform={`translate(${x} ${y})`}>
        <circle r={r} className="fill-surface" stroke={ring} strokeWidth={2.5} />
        <g className="transition-transform duration-500" style={{ transform: `rotate(${-angle}deg)` }}>
            <path d={`M${-r} 0H${r}`} stroke={color} strokeWidth={Math.max(3, r * 0.17)} />
            {[-r, r].map((at) => <circle key={at} cx={at} r={r * 0.17} fill={color} />)}
        </g>
    </g>
);

/** The light: a short wave along its way, and a badge with the direction it swings in */
function Photon({ wave, x, y, u, time, color }: { wave: Wave; x: number; y: number; u: number; time: number; color: string }) {
    const long = u * 2.6;
    const line = Array.from({ length: 61 }, (_, i) => {
        const s = (i / 30 - 1) * long;
        return `${i ? "L" : "M"}${s.toFixed(1)} ${(Math.exp(-((s / (long * 0.55)) ** 2)) * u * 0.85 * wave.size * Math.cos((s / u) * 4.4 - time * 13)).toFixed(1)}`;
    }).join("");
    const r = u * (0.55 + 0.4 * wave.size);
    return (
        <g transform={`translate(${x} ${y})`} data-photon>
            <path d={line} transform={wave.z > 0 ? "rotate(90)" : undefined} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
            <circle r={r} className="fill-surface" stroke={color} strokeWidth={2} />
            <Arrow r={r * 0.68} angle={wave.angle} color={color} wide={Math.max(1.8, u * 0.11)} />
        </g>
    );
}

function Label({ x, y, name, says, spy }: { x: number; y: number; name: string; says: string; spy?: boolean }) {
    return (
        <text x={x} y={y} textAnchor="middle">
            <tspan className={`text-base font-semibold ${spy ? "fill-danger" : "fill-ink"}`}>{name}</tspan>
            <tspan x={x} dy={20} className="fill-muted text-sm tabular-nums">{says}</tspan>
        </text>
    );
}

/** The same bench as a flat diagram, drawn to fit whatever room it has. */
export default function Plan({ dark, round, part, playing, speed, tapped, clock, onPart, onOver, pointed, onPoint }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState<[number, number] | null>(null);
    const [shown, setShown] = useState<{ id: number; time: number; pose: Pose } | null>(null);
    useEffect(() => {
        const watch = new ResizeObserver(([e]) => setRoom([e.contentRect.width, e.contentRect.height]));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);

    const calls = useRef({ onPart, onOver });
    useEffect(() => { calls.current = { onPart, onOver }; });
    useEffect(() => {
        if (!round) return;
        let last = 0;
        let frame = 0;
        const tick = (now: number) => {
            const dt = playing && last ? Math.min((now - last) / 1000, 0.06) * speed : 0;
            last = now;
            const { pose, moved, ended } = advance(clock.current, round, dt);
            setShown({ id: round.id, time: clock.current.t, pose });
            if (moved) calls.current.onPart(pose.part);
            if (ended) calls.current.onOver();
            if (playing) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, [round, playing, speed, clock]);

    const c = COLORS[dark ? "dark" : "light"];
    const color = (b: Bit | null) => (b === null ? c.plain : b ? c.one : c.zero);
    const [w, h] = room ?? [0, 0];
    const u = Math.max(11, Math.min(32, w / 26, h / 11.5));
    const wide = Math.min(w - 24 - u * 2.6, u * 34);
    const at = (x: number) => (w - wide) / 2 + shareOf(x) * wide;
    // The names stand above the beam and Bob's second detector hangs below it
    const arm = Math.max(u * 3.4, Math.min(u * 5, h * 0.3));
    const y = (h - arm - u * 1.2 + u * 2.4 + 44) / 2;
    const r = u * 1.1;
    const caption = u >= 19;
    const spyAngle = round?.eve ? angleOf(0, round.eve.basis) : 0;
    const seen = !!round?.eve && part !== "ready" && part !== "flying";
    const waves = round && shown?.id === round.id ? shown.pose.waves : [];
    const names = y - r - u * 1.1 - 20;
    const fibre = tapped ? [[at(X.alice) + r * 1.5, at(X.eveIn) - r * 2.1], [at(X.eveOut) + r * 2.1, at(X.bob) - r * 1.5]] : [[at(X.alice) + r * 1.5, at(X.bob) - r * 1.5]];
    const small = "fill-muted text-sm";
    // Where each piece can be pointed at, at least a fingertip wide. Later ones lie on top
    const reach = Math.max(r * 1.3, 17);
    const spot = (id: Instrument, x: number, top = y, half = reach): [Instrument, number, number, number, number] => [id, x - half, top - reach, half * 2, reach * 2];
    const spots = [
        ...fibre.map(([from, to]): [Instrument, number, number, number, number] => ["channel", from, y - u * 1.25, Math.max(0, to - from), u * 2.5]),
        ...(tapped ? [spot("eveBox", (at(X.eveIn) + at(X.eveOut)) / 2, y, (at(X.eveOut) - at(X.eveIn)) / 2), spot("eveIn", at(X.eveIn)), spot("eveOut", at(X.eveOut))] : []),
        spot("laser", at(X.laser)), spot("alice", at(X.alice)), spot("bob", at(X.bob)), spot("cube", at(X.cube)), spot("zero", at(X.end)), spot("one", at(X.cube), y + arm),
    ];

    return (
        <div ref={box} className="absolute inset-0 overflow-hidden">
            {room && (
                <svg width={w} height={h} role="img" aria-label="A flat diagram of the bench: Alice on the left, Bob’s two detectors on the right." className="block select-none">
                    <path d={`M${at(X.laser)} ${y}H${at(X.end)}M${at(X.cube)} ${y}v${arm}`} fill="none" className="stroke-wire" strokeWidth={1.5} strokeDasharray="5 4" />
                    {fibre.map(([from, to]) => <rect key={from} x={from} y={y - u * 1.25} width={Math.max(0, to - from)} height={u * 2.5} rx={u * 0.5} fill={c.glass} fillOpacity={0.12} stroke={c.glass} strokeOpacity={0.6} />)}
                    {tapped && <rect x={at(X.eveIn) - r * 1.6} y={y - r * 1.6} width={at(X.eveOut) - at(X.eveIn) + r * 3.2} height={r * 3.2} rx={u * 0.5} className="stroke-danger" strokeWidth={part === "eve" ? 3 : 1.5} fill={c.eve} fillOpacity={part === "eve" ? 0.18 : 0.07} />}

                    <Wheel ring={c.wheel} x={at(X.alice)} y={y} r={r} angle={round ? angleOf(round.bit, round.basis) : 0} color={round ? color(round.bit) : c.metal} />
                    {tapped && <Wheel ring={c.wheel} x={at(X.eveIn)} y={y} r={r} angle={spyAngle} color={c.eve} />}
                    {tapped && <Wheel ring={c.wheel} x={at(X.eveOut)} y={y} r={r} angle={round?.eve && seen ? angleOf(round.eve.bit, round.eve.basis) : 0} color={round?.eve && seen ? color(round.eve.bit) : c.eve} />}
                    <Wheel ring={c.wheel} x={at(X.bob)} y={y} r={r} angle={round ? angleOf(0, round.bobBasis) : 0} color={c.metal} />
                    <g transform={`translate(${at(X.cube)} ${y})`} stroke={c.cube} strokeWidth={2}>
                        <rect x={-u * 0.9} y={-u * 0.9} width={u * 1.8} height={u * 1.8} rx={2} className="fill-surface" /><path d={`M${-u * 0.9} ${-u * 0.9}L${u * 0.9} ${u * 0.9}`} />
                    </g>

                    {waves.map((wave, i) => <Photon key={i} wave={wave} x={at(wave.x)} y={y + (wave.z / ARM) * arm} u={u} time={shown!.time} color={color(wave.bit)} />)}

                    <g transform={`translate(${at(X.laser)} ${y})`}><rect x={-u * 1.2} y={-u * 0.8} width={u * 2.1} height={u * 1.6} rx={4} fill={c.laser} /><rect x={u * 0.9} y={-u * 0.35} width={u * 0.35} height={u * 0.7} fill={c.metal} /></g>
                    {([[0, at(X.end), y, 0], [1, at(X.cube), y + arm, 90]] as const).map(([bit, x, top, turn]) => {
                        const lit = part === "click" && round?.bobBit === bit;
                        return (
                            <g key={bit} transform={`translate(${x} ${top})`} data-lit={lit || undefined}>
                                {lit && <circle r={u * 1.75} fill={color(bit)} opacity={0.2} />}
                                <path transform={`rotate(${turn})`} d={`M${-u} ${-u}H0A${u} ${u} 0 0 1 0 ${u}H${-u}Z`} fill={lit ? color(bit) : undefined} className={lit ? "" : "fill-surface"} stroke={color(bit)} strokeWidth={2.5} />
                                <text textAnchor="middle" dominantBaseline="central" className={`font-bold ${lit ? "" : "fill-ink"}`} fontSize={Math.max(15, u * 0.95)} fill={lit ? (bit || dark ? "#17191c" : "#ffffff") : undefined}>{bit}</text>
                            </g>
                        );
                    })}

                    <Label x={(at(X.laser) + at(X.alice)) / 2} y={names} name="Alice" says={round ? `bit ${round.bit}, ${round.basis} basis` : "ready"} />
                    {tapped && <Label x={(at(X.eveIn) + at(X.eveOut)) / 2} y={names} name="Eve" spy says={!round ? "listening" : !round.eve ? "lets it pass" : seen ? `${round.eve.basis} reads ${round.eve.bit}` : `${round.eve.basis} basis`} />}
                    <Label x={(at(X.bob) + at(X.cube)) / 2} y={names} name="Bob" says={!round ? "ready" : part === "click" ? `${round.bobBasis} reads ${round.bobBit}` : `${round.bobBasis} basis`} />
                    {caption && (
                        <g textAnchor="middle" className={small}>
                            <text x={at(X.laser)} y={y + u * 0.8 + 22}>Laser</text>
                            <text x={at(X.alice)} y={y + r + 22}>Wheel</text>
                            <text x={at(X.bob)} y={y + r + 22}>Wheel</text>
                            <text x={at(X.cube)} y={y - u * 0.9 - 8}>Splitter</text>
                            <text x={at(X.cube) + u * 1.2 + 8} y={y + arm + 5} textAnchor="start">Detector</text>
                            {tapped && <><text x={at(X.eveIn)} y={y + r * 1.6 + 20}>Measures</text><text x={at(X.eveOut)} y={y + r * 1.6 + 20}>Sends on</text></>}
                            {!tapped && <text x={(fibre[0][0] + fibre[0][1]) / 2} y={y + u * 1.25 + 20}>Channel</text>}
                        </g>
                    )}
                    {spots.map(([id, x, top, wide, tall], i) => (
                        <rect key={i} data-part={id} x={x} y={top} width={wide} height={tall} rx={8} fill="transparent" strokeWidth={2} className={`transition-[stroke] ${pointed === id ? "stroke-action" : "stroke-transparent"}`}
                            onPointerMove={(e) => { if (!e.buttons) onPoint(id); }} onPointerLeave={() => onPoint(null)} onClick={() => onPoint(id)} />
                    ))}
                </svg>
            )}
        </div>
    );
}
