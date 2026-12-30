import { heavyHex } from "../../lib/lattice";
import type { SignalAt } from "./IbmCryostat";

/* One picture per part. Cooling power, attenuation and gain: Krinner et al. 2019, a typical
   refrigerator for this kind of chip. Thermal photons are computed from Planck's law. */

interface Props {
    part: string;
    signal: SignalAt | null;
    qubit: number;
    onQubit: (q: number) => void;
    onSelect: (part: string) => void;
    reduced: boolean;
}

const Figure = ({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) => (
    <figure className="rounded-xl bg-sunken p-4">
        <figcaption className="text-base font-medium">{title}</figcaption>
        <div className="mt-3">{children}</div>
        {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </figure>
);

/* -------------------------------------------------- What each stage can remove */
const COOLING: [part: string, stage: string, watts: number, text: string][] = [
    ["50k", "50 K", 30, "30 W"], ["4k", "4 K", 1.5, "1.5 W"], ["still", "1 K", 0.04, "40 mW"], ["cold", "0.1 K", 2e-4, "200 µW"], ["mxc", "0.015 K", 1.9e-5, "19 µW"],
];
function Cooling({ part, onSelect }: Props) {
    const [low, high] = [Math.log10(3e-6), Math.log10(30)];
    return (
        <Figure title="Heat each stage can carry away" note="Each gridline is 100 times the one before it.">
            <div className="relative">
                <div aria-hidden="true" className="absolute inset-y-0 left-16 right-20">
                    {[1e-5, 1e-3, 1e-1, 10].map((w) => <span key={w} className="absolute inset-y-0 w-px bg-line" style={{ left: `${((Math.log10(w) - low) / (high - low)) * 100}%` }} />)}
                </div>
                {COOLING.map(([id, stage, watts, text]) => (
                    <button key={id} onClick={() => onSelect(id)} aria-label={`${stage}: ${text}`} className="group relative flex h-8 w-full items-center text-left text-base">
                        <span className="w-16 shrink-0 text-muted group-hover:text-ink">{stage}</span>
                        <span className="flex-1"><span className={`block h-3 rounded-r transition-colors ${id === part ? "bg-action" : "bg-wire group-hover:bg-action"}`} style={{ width: `${((Math.log10(watts) - low) / (high - low)) * 100}%` }} /></span>
                        <span className={`w-20 shrink-0 pl-2 tabular-nums ${id === part ? "font-semibold" : ""}`}>{text}</span>
                    </button>
                ))}
            </div>
        </Figure>
    );
}

/* -------------------------------------------------------------------- Amplifier */
const wave = (from: number, to: number, size: number, y = 60, period = 15) =>
    Array.from({ length: Math.round((to - from) / 1.5) + 1 }, (_, i) => {
        const x = from + i * 1.5;
        return `${i ? "L" : "M"}${x} ${(y - size * Math.sin(((x - from) / period) * 2 * Math.PI)).toFixed(1)}`;
    }).join("");
function Amplifier({ reduced }: Props) {
    const flow = (path: string, id: string, from: number, width: number) => (
        <g>
            <clipPath id={id}><rect x={from} y="0" width={width} height="120" /></clipPath>
            <g clipPath={`url(#${id})`}><path d={path} fill="none" stroke="var(--phase)" strokeWidth="2.5" strokeLinejoin="round">
                {!reduced && <animateTransform attributeName="transform" type="translate" from="0 0" to="15 0" dur="0.7s" repeatCount="indefinite" />}
            </path></g>
        </g>
    );
    return (
        <Figure title="A faint answer, made louder" note="Wave heights are squeezed to fit. Really the wave grows 100 times taller.">
            <svg viewBox="0 0 360 120" className="w-full" role="img" aria-label="A small wave enters the amplifier and leaves much larger: about 40 decibels, or ten thousand times the power">
                {flow(wave(-5, 125, 5), "amp-in", 10, 110)}
                {flow(wave(205, 370, 44), "amp-out", 220, 130)}
                <path d="M128 18L212 60L128 102Z" fill="var(--ground)" />
                <text x="154" y="65" textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--on-action)">40 dB</text>
                <text x="10" y="104" fontSize="14" fill="var(--muted)">from the chip</text>
                <text x="350" y="116" textAnchor="end" fontSize="14" fontWeight="600" fill="var(--ink)">× 10,000 power</text>
            </svg>
        </Figure>
    );
}

/* ------------------------------------------------------------------ Helium loop */
function HeliumLoop({ reduced }: Props) {
    const loop = "M92 130V34Q92 16 110 16H250Q268 16 268 34V130Q268 148 250 148H110Q92 148 92 130Z";
    return (
        <Figure title="Helium-3 goes round and round">
            <svg viewBox="0 0 360 166" className="w-full" role="img" aria-label="Helium-3 evaporates in the still, is pumped away at room temperature, is cooled on the way down, and returns to the mixing chamber">
                <path d={loop} fill="none" stroke="var(--line)" strokeWidth="13" />
                <path d={loop} fill="none" stroke="var(--surface)" strokeWidth="8" />
                {Array.from({ length: 14 }, (_, i) => (
                    <circle key={i} r="3.6" fill="var(--phase)">
                        {/* Spread along the path and held there when motion is off */}
                        {reduced
                            ? <animateMotion path={loop} dur="1s" fill="freeze" calcMode="linear" keyTimes="0;1" keyPoints={`${i / 14};${i / 14}`} />
                            : <animateMotion path={loop} dur="9s" begin={`${-(i * 9) / 14}s`} repeatCount="indefinite" />}
                    </circle>
                ))}
                {([[92, 62, "Still", "boils off", "end"], [180, 16, "Pump", "", "middle"], [268, 82, "Cooled", "", "start"], [180, 148, "Mixing chamber", "", "middle"]] as const).map(([x, y, name, extra, side]) => {
                    const strong = name === "Still";
                    const w = side === "middle" ? name.length * 7.6 + 20 : 16;
                    return (
                        <g key={name}>
                            <rect x={x - w / 2} y={y - 13} width={w} height="26" rx="7" fill={strong ? "var(--action)" : "var(--wire)"} />
                            {side === "middle"
                                ? <text x={x} y={y + 5} textAnchor="middle" fontSize="14" fontWeight="500" fill="var(--ink)" stroke="var(--wire)" strokeWidth="0">{name}</text>
                                : <text x={side === "end" ? x - 16 : x + 16} y={y + 5} textAnchor={side} fontSize="14" fontWeight={strong ? 600 : 400} fill="var(--ink)">{name}</text>}
                            {extra && <text x={x - 16} y={y + 22} textAnchor="end" fontSize="13" fill="var(--muted)">{extra}</text>}
                        </g>
                    );
                })}
            </svg>
        </Figure>
    );
}

/* --------------------------------------------------------------- Thermal photons */
/** Average number of thermal photons at 5 GHz (Planck) */
const photons = (kelvin: number) => 1 / Math.expm1((6.62607e-34 * 5e9) / (1.380649e-23 * kelvin));
const NOISE: [string, number][] = [["300 K", 300], ["4 K", 4], ["1 K", 1], ["0.1 K", 0.1], ["0.015 K", 0.015]];
const jitter = (i: number) => { const x = Math.sin(i * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
function Noise() {
    const say = (n: number) => (n > 100 ? String(Math.round(n / 10) * 10) : n > 1 ? n.toFixed(0) : n > 0.01 ? n.toFixed(1) : "0.0000001");
    return (
        <Figure title="Thermal noise on a 5 GHz line" note="Average stray photons at each temperature. Heights are squeezed to fit.">
            {NOISE.map(([label, kelvin], row) => {
                const n = photons(kelvin);
                const size = 2.35 * n ** 0.25;
                return (
                    <div key={label} className="flex items-center text-base">
                        <span className={`w-16 shrink-0 ${kelvin === 0.1 ? "font-semibold" : "text-muted"}`}>{label}</span>
                        <svg viewBox="0 0 200 30" preserveAspectRatio="none" className="h-7.5 min-w-0 flex-1" aria-hidden="true">
                            <path d={Array.from({ length: 101 }, (_, i) => `${i ? "L" : "M"}${i * 2} ${(15 + jitter(i + row * 200) * size).toFixed(2)}`).join("")} fill="none" stroke={kelvin === 0.1 ? "var(--action)" : "var(--wire)"} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                        </svg>
                        <span className={`w-24 shrink-0 pl-3 text-right tabular-nums ${kelvin === 0.1 ? "font-semibold" : ""}`}>{say(n)}</span>
                    </div>
                );
            })}
        </Figure>
    );
}

/* ------------------------------------------------------------------ Thermometer */
const PLACES: [name: string, kelvin: number, above: boolean, anchor?: "start" | "middle" | "end"][] = [
    ["Room", 300, true, "end"], ["Liquid nitrogen", 77, false], ["Outer space", 2.7, true], ["This plate", 0.015, true, "start"],
];
function Thermometer() {
    const x = (k: number) => 14 + (Math.log10(k / 0.01) / Math.log10(400 / 0.01)) * 332;
    return (
        <Figure title="180 times colder than outer space" note="Each gridline is 10 times colder than the one to its right.">
            <svg viewBox="0 0 360 118" className="w-full" role="img" aria-label="Temperatures on a scale where each step is ten times colder: room 300 kelvin, liquid nitrogen 77, outer space 2.7, this plate 0.015">
                <defs><linearGradient id="warmth"><stop stopColor="#0b57d0" /><stop offset="0.5" stopColor="#9aa7bb" /><stop offset="1" stopColor="#c8652f" /></linearGradient></defs>
                {[0.01, 0.1, 1, 10, 100].map((k) => <path key={k} d={`M${x(k)} 44V74`} stroke="var(--wire)" strokeWidth="1" />)}
                <rect x="14" y="54" width="332" height="10" rx="5" fill="url(#warmth)" />
                {PLACES.map(([name, k, above, anchor = "middle"]) => {
                    const here = name === "This plate";
                    const y = above ? 14 : 94;
                    return (
                        <g key={name}>
                            <circle cx={x(k)} cy="59" r={here ? 9 : 6} fill={here ? "var(--action)" : "var(--surface)"} stroke={here ? "var(--sunken)" : "var(--ink)"} strokeWidth="2" />
                            <text x={anchor === "start" ? 6 : anchor === "end" ? 354 : x(k)} y={y} textAnchor={anchor} fontSize="14" fontWeight={here ? 600 : 400} fill="var(--ink)">{name}</text>
                            <text x={anchor === "start" ? 6 : anchor === "end" ? 354 : x(k)} y={y + 17} textAnchor={anchor} fontSize="14" fill="var(--muted)">{k} K</text>
                        </g>
                    );
                })}
            </svg>
        </Figure>
    );
}

/* --------------------------------------------------------------------- Chip map */
const { qubits, links } = heavyHex;
function ChipMap({ qubit, onQubit }: Props) {
    const near = links.flatMap(([a, b]) => (a === qubit ? [b] : b === qubit ? [a] : []));
    const at = (i: number) => ({ x: 14 + qubits[i].col * 22, y: 12 + qubits[i].row * 12.6 });
    const pick = (e: React.PointerEvent<SVGSVGElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        const [px, py] = [((e.clientX - box.x) / box.width) * 360, ((e.clientY - box.y) / box.height) * 202];
        const d = (i: number) => Math.hypot(at(i).x - px, at(i).y - py);
        onQubit(qubits.reduce((best, _, i) => (d(i) < d(best) ? i : best), 0));
    };
    return (
        <Figure title={`Qubit ${qubit} talks to ${near.length} ${near.length === 1 ? "neighbour" : "neighbours"}`} note="Tap any of the 156 qubits. It lights up on the 3D chip too.">
            <svg
                viewBox="0 0 360 202" className="w-full cursor-pointer rounded-md" role="slider" tabIndex={0} aria-label="Qubit" aria-valuemin={0} aria-valuemax={155} aria-valuenow={qubit} aria-valuetext={`Qubit ${qubit}, ${near.length} neighbours`}
                onPointerDown={pick}
                onKeyDown={(e) => {
                    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                    if (by) { e.preventDefault(); onQubit((qubit + by + 156) % 156); }
                }}
            >
                {links.map(([a, b]) => {
                    const on = a === qubit || b === qubit;
                    return <line key={`${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={on ? "var(--action)" : "var(--wire)"} strokeWidth={on ? 3 : 1.2} />;
                })}
                {qubits.map((_, i) => <circle key={i} cx={at(i).x} cy={at(i).y} r={i === qubit ? 7 : near.includes(i) ? 5.5 : 3.4} fill={i === qubit ? "var(--excited)" : near.includes(i) ? "var(--action)" : "var(--muted)"} stroke="var(--sunken)" strokeWidth={i === qubit ? 2 : 0} className="transition-[r] duration-200" />)}
            </svg>
        </Figure>
    );
}

/* ----------------------------------------------------------------- Signal level */
const STAGES = ["Room", "50 K", "4 K", "1 K", "0.1 K", "0.015 K"];
const LEVEL = [0, 0, -20, -20, -40, -60];
function SignalLevel({ signal }: Props) {
    const x = (i: number) => 40 + i * 53;
    const y = (db: number) => 16 - db * 1.75;
    const path = LEVEL.map((db, i) => `${i ? `H${x(i)}V${y(db)}` : `M${x(0)} ${y(db)}`}`).join("") + `H${x(6)}`;
    const at = signal?.way === "down" ? signal.level : null;
    return (
        <Figure title="Strength of a pulse on its way down" note={signal?.way === "up" ? "Now the answer climbs back up another cable." : "Copper attenuators at three stages cut the signal, and the noise with it, to a millionth."}>
            <svg viewBox="0 0 360 158" className="w-full" role="img" aria-label="The signal drops by 20 decibels at 4 kelvin, at 0.1 kelvin and at 0.015 kelvin: 60 decibels in all">
                {[0, -20, -40, -60].map((db) => (
                    <g key={db}><path d={`M40 ${y(db)}H358`} stroke="var(--line)" /><text x="33" y={y(db) + 4.5} textAnchor="end" fontSize="13" fill="var(--muted)">{db}</text></g>
                ))}
                <path d={`${path}V${y(-60)}H40Z`} fill="var(--action)" fillOpacity="0.12" />
                <path d={path} fill="none" stroke="var(--action)" strokeWidth="2.5" strokeLinejoin="round" />
                {STAGES.map((s, i) => <text key={s} x={x(i) + 26} y="146" textAnchor="middle" fontSize="13" fontWeight={at === i ? 600 : 400} fill={at === i ? "var(--ink)" : "var(--muted)"}>{s}</text>)}
                {LEVEL.map((db, i) => i > 0 && db < LEVEL[i - 1] && <rect key={i} x={x(i) - 5} y={(y(db) + y(LEVEL[i - 1])) / 2 - 10} width="10" height="20" rx="3" fill="var(--phase)" stroke="var(--sunken)" strokeWidth="2" />)}
                {at !== null && <circle r="7" cx="0" cy="0" fill="var(--excited)" stroke="var(--ink)" strokeWidth="2" className="transition-transform duration-300 ease-linear" style={{ transform: `translate(${x(at) + 26}px, ${y(LEVEL[at])}px)` }} />}
            </svg>
        </Figure>
    );
}

/* ------------------------------------------------------------------ Radiated heat */
/** What a black wall gives off per square metre (Stefan–Boltzmann). Shiny metal gives off far less, in the same proportions. */
const GLOW: [string, number, string][] = [["300 K", 300, "459 W"], ["50 K", 50, "0.35 W"], ["4 K", 4, "15 µW"], ["1 K", 1, "57 nW"]];
function Glow() {
    const share = (k: number) => (Math.log10(k ** 4) + 1) / (Math.log10(300 ** 4) + 1);
    return (
        <Figure title="Heat glowing from each wall" note="For one square metre of black surface. Each gridline is 1,000 times the one before it.">
            <div className="relative">
                <div aria-hidden="true" className="absolute inset-y-0 left-16 right-20">{[1, 4, 7, 10].map((p) => <span key={p} className="absolute inset-y-0 w-px bg-line" style={{ left: `${(p / (Math.log10(300 ** 4) + 1)) * 100}%` }} />)}</div>
                {GLOW.map(([label, kelvin, text]) => (
                    <div key={label} className="relative flex h-8 items-center text-base">
                        <span className="w-16 shrink-0 text-muted">{label}</span>
                        <span className="flex-1"><span className={`block h-3 rounded-r ${kelvin === 300 ? "bg-phase" : "bg-action"}`} style={{ width: `${share(kelvin) * 100}%` }} /></span>
                        <span className="w-20 shrink-0 pl-2 tabular-nums">{text}</span>
                    </div>
                ))}
            </div>
        </Figure>
    );
}

const VISUALS: Record<string, (p: Props) => React.ReactNode> = { case: Glow, "50k": Cooling, "4k": Amplifier, still: HeliumLoop, cold: Noise, mxc: Thermometer, chip: ChipMap, lines: SignalLevel };

export default function PartVisual(props: Props) {
    const Visual = VISUALS[props.part];
    return Visual ? <Visual {...props} /> : null;
}
