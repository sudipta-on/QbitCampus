/** Small working drawings, one for each component in content/hardware.ts. Moving parts pause when less motion is asked for. */
const A = "var(--action)";
const P = "var(--phase)";
const E = "var(--excited)";
const W = "var(--wire)";
const I = "var(--ink)";
const S = "var(--surface)";

const wave = (x0: number, x1: number, y: number, h: (t: number) => number, period = 12) =>
    Array.from({ length: Math.round(x1 - x0) + 1 }, (_, i) => `${i ? "L" : "M"}${x0 + i} ${(y - h(i / (x1 - x0)) * Math.sin((i / period) * 2 * Math.PI)).toFixed(1)}`).join("");
const text = (x: number, y: number, s: string, anchor: "start" | "middle" | "end" = "middle") => <text x={x} y={y} textAnchor={anchor} fontSize="12" fill="var(--muted)">{s}</text>;
const Attenuator = () => (
    <>
        <path d={wave(6, 74, 45, () => 26)} stroke={A} strokeWidth="2" /><path d={wave(136, 204, 45, () => 5)} stroke={A} strokeWidth="2" />
        <rect x="78" y="27" width="54" height="36" rx="6" fill={P} /><path d="M84 45h6l3-8 6 16 6-16 6 16 6-16 3 8h6" stroke={S} strokeWidth="2" strokeLinejoin="round" />
        {text(40, 88, "in")}{text(170, 88, "out")}
    </>
);
/** The four cans in section, with one picked out */
const Can = ({ on }: { on: number }) => (
    <>
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M${62 + i * 11} ${8 + i * 9}V${68 - i * 5}Q${62 + i * 11} ${84 - i * 6} ${80 + i * 8} ${84 - i * 6}H${130 - i * 8}Q${148 - i * 11} ${84 - i * 6} ${148 - i * 11} ${68 - i * 5}V${8 + i * 9}`} stroke={i === on ? A : W} strokeWidth={i === on ? 5 : 2} />)}
        <rect x="99" y="48" width="12" height="10" rx="2" fill={E} />
    </>
);
const Layers = ({ on }: { on: number }) => (
    <>
        {[0, 1, 2, 3].map((i) => <path key={i} d={`M105 ${64 - i * 15}l66 -17 -66 -17 -66 17z`} transform="translate(0 12)" fill={i === on ? A : S} fillOpacity={i === on ? 1 : 0.92} stroke={i === on ? A : W} strokeWidth="1.5" />)}
        {on === 3 && [[-22, 0], [0, -6], [22, 0], [0, 6]].map(([x, y], i) => <circle key={i} cx={105 + x} cy={14 + y} r="3" fill={E} />)}
    </>
);

const ART: Record<string, (still: boolean) => React.ReactNode> = {
    cooler: (still) => (
        <>
            <rect x="60" y="8" width="26" height="64" rx="4" stroke={W} strokeWidth="2" /><rect x="124" y="8" width="26" height="78" rx="4" stroke={W} strokeWidth="2" />
            <path d="M73 8V3H137V8" stroke={W} strokeWidth="2" />
            {[73, 137].map((x, k) => [0, 1, 2, 3].map((i) => (
                <circle key={`${x}${i}`} cx={x + (i % 2 ? 5 : -5)} cy={20 + i * 14} r="3.2" fill={k ? A : P}>
                    {!still && <animate attributeName="cy" values={`${20 + i * 14};${14 + i * 9};${20 + i * 14}`} dur="1.2s" repeatCount="indefinite" />}
                </circle>
            )))}
            {text(52, 70, "50 K", "end")}{text(158, 84, "4 K", "start")}
        </>
    ),
    plate: () => <><rect x="30" y="30" width="150" height="34" rx="3" fill={P} /><path d="M30 27H180M30 67H180" stroke={E} strokeWidth="6" strokeLinecap="round" />{text(105, 51, "")}<text x="105" y="51" textAnchor="middle" fontSize="13" fill={S}>copper</text>{text(105, 88, "gold skin")}</>,
    vessel: () => <Can on={0} />, can50: () => <Can on={1} />, can4: () => <Can on={2} />, canstill: () => <Can on={3} />,
    hemt: () => <><path d={wave(6, 74, 45, () => 4)} stroke={P} strokeWidth="2" /><path d="M80 14L136 45L80 76Z" fill={A} /><path d={wave(140, 206, 45, () => 32)} stroke={P} strokeWidth="2" /></>,
    att4: Attenuator, attc: Attenuator,
    pot: (still) => (
        <>
            <path d="M62 14V72Q62 82 72 82H138Q148 82 148 72V14" stroke={W} strokeWidth="2.5" /><path d="M64 46H146V72Q146 80 138 80H72Q64 80 64 72Z" fill={A} fillOpacity="0.25" />
            {[80, 95, 110, 125].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 26 : 36} r="4" fill={P}>{!still && <animate attributeName="cy" values="64;8" dur="2.4s" begin={`${-i * 0.6}s`} repeatCount="indefinite" />}</circle>)}
            <path d="M80 73h50" stroke={E} strokeWidth="4" strokeLinecap="round" />{text(156, 77, "heater", "start")}
        </>
    ),
    coil: () => <><path d="M24 34H186M24 56H186" stroke={W} strokeWidth="2" /><rect x="24" y="39" width="162" height="12" fill={A} fillOpacity="0.25" /><path d="M150 45H52m8-6-8 6 8 6" stroke={A} strokeWidth="2.5" /><path d="M40 27H150m-8-6 8 6-8 6" stroke={P} strokeWidth="2.5" transform="translate(0 -6)" /><path d="M24 14H186" stroke={W} strokeWidth="2" />{text(105, 80, "cold up, warm down", "middle")}</>,
    step: () => <><rect x="45" y="12" width="120" height="66" rx="6" stroke={W} strokeWidth="2" />{Array.from({ length: 77 }, (_, i) => <circle key={i} cx={52 + (i % 11) * 10.6 + (Math.floor(i / 11) % 2 ? 3 : 0)} cy={19 + Math.floor(i / 11) * 8.7} r="3.1" fill={i % 4 ? W : A} />)}</>,
    mixer: (still) => (
        <>
            <rect x="50" y="8" width="110" height="36" rx="4" fill={P} fillOpacity="0.3" /><rect x="50" y="44" width="110" height="36" rx="4" fill={A} fillOpacity="0.22" /><path d="M50 44H160" stroke={I} strokeWidth="1.5" strokeDasharray="4 3" />
            {[66, 86, 106, 126, 146].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 24 : 58} r="4" fill={P}>{!still && <animate attributeName="cy" values="16;72" dur="2.6s" begin={`${-i * 0.52}s`} repeatCount="indefinite" />}</circle>)}
            {text(168, 30, "He-3", "start")}{text(168, 66, "mostly He-4", "start")}
        </>
    ),
    iso: () => <><circle cx="105" cy="42" r="27" fill={S} stroke={I} strokeWidth="2.5" /><path d="M6 42H76M134 42H202" stroke={W} strokeWidth="2" /><path d="M118 28A19 19 0 1 0 122 50m2 -9l-2 10-9-4" stroke={A} strokeWidth="2.5" /><path d="M22 42h34m-8-7 8 7-8 7" stroke={P} strokeWidth="2.5" /><path d="M186 36l12 12m0-12l-12 12" stroke="var(--danger)" strokeWidth="2.5" />{text(38, 70, "answer")}{text(186, 70, "noise")}</>,
    twpa: () => <><rect x="24" y="22" width="162" height="42" rx="5" fill={A} fillOpacity="0.15" stroke={A} /><path d={wave(30, 180, 43, (t) => 2 + 15 * t * t)} stroke={P} strokeWidth="2.2" />{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${36 + i * 12.6} 59l5 5m0-5l-5 5`} stroke={I} strokeWidth="1.3" />)}{text(105, 86, "a chain of junctions")}</>,
    filter: () => <><path d="M24 72H190M24 72V10" stroke={W} strokeWidth="1.5" /><path d="M24 70C52 70 56 22 74 22H112C130 22 134 70 160 70H188" stroke={A} strokeWidth="2.5" fill={A} fillOpacity="0.14" />{text(93, 88, "4 to 8 GHz")}{text(186, 62, "infrared", "end")}</>,
    finger: (still) => <><rect x="40" y="6" width="130" height="12" rx="3" fill={E} />{[62, 138].map((x) => <rect key={x} x={x} y="18" width="10" height="44" fill={P} />)}<rect x="52" y="62" width="106" height="20" rx="3" fill={I} />{[0, 1, 2].map((i) => <path key={i} d={`M${92 + i * 13} 54V28m-4 6 4-6 4 6`} stroke={A} strokeWidth="2">{!still && <animate attributeName="opacity" values="0.2;1;0.2" dur="1.6s" begin={`${i * 0.2}s`} repeatCount="indefinite" />}</path>)}</>,
    layer0: () => <Layers on={0} />, layer1: () => <Layers on={1} />, layer2: () => <Layers on={2} />, layer3: () => <Layers on={3} />,
    drive: () => <><circle cx="60" cy="44" r="34" fill={W} /><circle cx="60" cy="44" r="25" fill={S} /><circle cx="60" cy="44" r="8" fill={W} />{text(104, 24, "steel shell", "start")}{text(104, 48, "insulator", "start")}{text(104, 72, "steel core", "start")}</>,
    readout: () => <><circle cx="60" cy="44" r="34" fill={P} /><circle cx="60" cy="44" r="25" fill={S} /><circle cx="60" cy="44" r="8" fill={P} />{text(104, 24, "superconducting", "start")}{text(104, 48, "insulator", "start")}{text(104, 72, "superconducting", "start")}</>,
};

export default function PieceArt({ id, still, className = "" }: { id: string; still: boolean; className?: string }) {
    return <svg viewBox="0 0 210 92" fill="none" className={className} aria-hidden="true">{ART[id]?.(still)}</svg>;
}
