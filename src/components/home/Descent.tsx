import { useRef, useState } from "react";
import { useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "framer-motion";

/** One stop on the way down: when it is reached, how cold it is there, and what the camera looks at. */
const STOPS = [
    { from: 0.2, kelvin: 300, y: 480, zoom: 1.08, title: "Room temperature", body: "Out here, stray heat would scramble a qubit at once. Scroll to open the cans and go down." },
    { from: 0.34, kelvin: 50, y: 190, zoom: 0.72, title: "Air turns to ice", body: "The first plate soaks up most of the heat that comes down the wires." },
    { from: 0.47, kelvin: 4, y: 340, zoom: 0.64, title: "Helium turns liquid", body: "Amplifiers sit on this plate and boost the faint answers on their way out." },
    { from: 0.58, kelvin: 2.7, y: 400, zoom: 0.6, title: "As cold as outer space", body: "The afterglow of the Big Bang keeps empty space at 2.7 K. From here on, it’s colder than that." },
    { from: 0.69, kelvin: 1, y: 480, zoom: 0.56, title: "Helium-3 boils away", body: "Pumping it off carries heat out, and that drives everything below." },
    { from: 0.79, kelvin: 0.1, y: 610, zoom: 0.5, title: "Signals are hushed", body: "Pulses are weakened one more time, so no warmth rides in with them." },
    { from: 0.91, kelvin: 0.015, y: 815, zoom: 0.36, title: "The chip", body: "180 times colder than space. Now a qubit can hold its state long enough to compute." },
];
const LAST = STOPS.length - 1;

const PLATES = [{ y: 0, w: 300 }, { y: 150, w: 252 }, { y: 300, w: 216 }, { y: 450, w: 180 }, { y: 580, w: 150 }, { y: 700, w: 126 }];
const NAMES = ["300 K", "50 K", "4 K", "1 K", "0.1 K", "0.015 K"];
const CANS = [ // drawn from the inside out, opened from the outside in
    { top: 450, bottom: 940, w: 196, fill: "url(#can-gold)" }, { top: 300, bottom: 965, w: 232, fill: "url(#can-copper)" },
    { top: 150, bottom: 990, w: 268, fill: "url(#can-steel)" }, { top: 0, bottom: 1015, w: 304, fill: "url(#can-steel)" },
];
const LINES = [-84, -60, -36, -12, 12, 36, 60, 84];

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Scroll progress to a temperature (falling evenly on a log scale) and a camera */
function look(p: number) {
    const next = STOPS.findIndex((s) => s.from > p);
    const [a, b] = next === 0 ? [STOPS[0], STOPS[0]] : next < 0 ? [STOPS[LAST], STOPS[LAST]] : [STOPS[next - 1], STOPS[next]];
    const t = a === b ? 0 : (p - a.from) / (b.from - a.from);
    // The caption changes halfway between two stops
    const here = STOPS.indexOf(t > 0.5 ? b : a);
    return { here, kelvin: a.kelvin * (b.kelvin / a.kelvin) ** ease(t), y: mix(a.y, b.y, ease(t)), zoom: mix(a.zoom, b.zoom, ease(t)) };
}
/** Amber where it is warm, through white, to ice blue at the chip */
const tone = (k: number) => {
    const t = clamp(Math.log(300 / k) / Math.log(300 / 0.015));
    return t < 0.4 ? `color-mix(in oklab, #ffffff ${t * 250}%, #ffc873)` : `color-mix(in oklab, #7fc4ff ${(t - 0.4) * 167}%, #ffffff)`;
};
const degrees = (k: number) => k.toFixed(k >= 10 ? 0 : k >= 1 ? 1 : k >= 0.1 ? 2 : 3);

function Fridge({ p, y, zoom }: { p: number; y: number; zoom: number }) {
    const [w, h] = [720 * zoom, 1080 * zoom];
    const arrived = clamp((p - 0.86) / 0.05);
    return (
        <svg viewBox={`${-w / 2} ${y - h / 2} ${w} ${h}`} className="size-full overflow-visible" aria-hidden="true">
            <defs>
                {([["can-steel", "#4b545c", "#c3cad0", "#6b747c"], ["can-copper", "#5c2c14", "#d08a5c", "#7a3c1d"], ["can-gold", "#6d4a10", "#eec36a", "#8a6018"]] as const).map(([id, ...c]) => (
                    <linearGradient key={id} id={id}>{c.map((x, i) => <stop key={i} offset={[0, 0.32, 1][i]} stopColor={x} />)}</linearGradient>
                ))}
            </defs>
            {PLATES.slice(1).map((plate, i) => [-0.78, 0.78].map((x) => <path key={`${i}${x}`} d={`M${x * plate.w} ${PLATES[i].y}V${plate.y}`} stroke="#7d868e" strokeWidth="7" />))}
            {LINES.map((x, i) => (
                <g key={x} fill="none" stroke={i % 2 ? "#d08a5c" : "#eec36a"} strokeWidth="2.5">
                    {PLATES.slice(1).map((plate, k) => { const [a, b] = [PLATES[k].y, plate.y]; const m = (a + b) / 2; return <path key={k} d={`M${x} ${a}V${m - 26}c0 14 16 12 16 26s-16 12-16 26V${b}`} />; })}
                    <path d={`M${x} 700C${x} 742 ${x / 2.2} 734 ${x / 2.2} 770`} />
                </g>
            ))}
            {PLATES.map((plate, i) => (
                <g key={plate.y}>
                    <rect x={-plate.w} y={plate.y - 9} width={plate.w * 2} height="18" rx="4" fill={i ? "url(#can-gold)" : "url(#can-steel)"} />
                    <text x={plate.w + 14 * zoom} y={plate.y} dominantBaseline="central" fontSize={26 * zoom} fill="#fff" className="max-md:hidden" fillOpacity={0.85 * clamp((p - 0.2) / 0.06) * (1 - arrived)}>{NAMES[i]}</text>
                </g>
            ))}
            <rect x="-62" y="762" width="124" height="124" rx="8" fill="#0a1526" stroke="#eec36a" strokeWidth="3" />
            {Array.from({ length: 49 }, (_, i) => { const [c, r] = [i % 7, Math.floor(i / 7)]; return r % 2 && c % 2 ? null : (
                <circle key={i} cx={-45 + c * 15} cy={779 + r * 15} r="4" fill={arrived * 9 > (c + r) * 0.7 + 0.2 ? "#4daafc" : "#33445c"} />
            ); })}
            {CANS.map((can, i) => {
                const t = clamp((p - 0.015 - (CANS.length - 1 - i) * 0.05) / 0.09);
                return t < 1 && (
                    <g key={can.w} transform={`translate(0 ${ease(t) * 1250})`} opacity={1 - clamp((t - 0.7) / 0.3)}>
                        <path d={`M${-can.w} ${can.top}H${can.w}V${can.bottom - 60}q0 60-60 60H${-can.w + 60}q-60 0-60-60Z`} fill={can.fill} />
                        <path d={`M${-can.w - 6} ${can.top + 8}H${can.w + 6}M${-can.w} ${(can.top + can.bottom) / 2}H${can.w}`} stroke="#fff" strokeOpacity="0.35" strokeWidth="5" />
                    </g>
                );
            })}
            <path d="M-170-8V-70H-90V-8M60-8V-46H190V-8" fill="#59636b" />
        </svg>
    );
}

/** Scrolling opens the fridge and rides down through its plates to the chip. */
export default function Descent() {
    const track = useRef<HTMLElement>(null);
    const still = useReducedMotion();
    const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
    const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 32, restDelta: 0.0005 });
    const [p, setP] = useState(0);
    useMotionValueEvent(smooth, "change", setP);
    const { here, kelvin, y, zoom } = look(p);
    const title = <h2 id="descent-title" className="max-w-md text-3xl md:text-5xl">Go down to where qubits live</h2>;

    if (still) return (
        <section className="dark bg-[#061430] text-white" aria-labelledby="descent-title">
            <div className="page grid gap-10 py-16 md:grid-cols-2 md:py-24">
                <div>
                    {title}
                    <ol className="mt-8 space-y-6">
                        {STOPS.map((s) => <li key={s.title}><p className="font-display text-3xl tabular-nums">{s.kelvin} K</p><h3 className="mt-1 text-xl">{s.title}</h3><p className="text-white/80">{s.body}</p></li>)}
                    </ol>
                </div>
                <div className="h-[36rem] self-center"><Fridge p={0.3} y={440} zoom={1.05} /></div>
            </div>
        </section>
    );

    return (
        <section ref={track} className="dark relative h-[560svh] text-white" aria-labelledby="descent-title">
            <div className="sticky top-0 h-svh overflow-hidden bg-[#061430]">
                {/* Daylight grey at the top, deep blue at the bottom */}
                <div className="absolute inset-0 bg-[linear-gradient(165deg,#46566e,#1b2637_75%)]" style={{ opacity: 1 - clamp((p - 0.2) / 0.32) }} />
                <div className="page relative grid h-full max-md:grid-rows-[auto_1fr_auto] max-md:pt-[calc(var(--topbar)+1rem)] md:grid-cols-[1fr_1.1fr] md:gap-10">
                    <p className="font-display text-xl leading-tight md:hidden" aria-hidden="true">Go down to where qubits live</p>
                    <div className="relative z-10 flex flex-col max-md:order-2 max-md:pb-[calc(var(--tabbar)+1rem)] max-md:pt-3 md:justify-center md:pt-[var(--topbar)]">
                        <div className="max-md:sr-only">{title}</div>
                        <p className="font-mono text-[clamp(3.75rem,10vw,9rem)] font-light leading-none tracking-[-0.07em] md:mt-8" style={{ color: tone(kelvin) }} aria-hidden="true">
                            {degrees(kelvin).split(".").map((part, i) => <span key={i}>{i > 0 && <span className="-mx-[0.17em]">.</span>}{part}</span>)}<span className="ml-2 text-[0.32em] tracking-normal">K</span>
                        </p>
                        <ol className="relative mt-4 h-34 md:mt-6 md:h-36">
                            {STOPS.map((s, i) => (
                                <li key={s.title} className="absolute inset-x-0 top-0 max-w-md transition-[opacity,translate] duration-300" style={{ opacity: i === here ? 1 : 0, translate: `0 ${i === here ? 0 : i < here ? -14 : 14}px` }}>
                                    <h3 className="text-2xl md:text-3xl"><span className="sr-only">{s.kelvin} kelvin: </span>{s.title}</h3>
                                    <p className="mt-2 text-white/80 md:text-lg">{s.body}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                    <div className="min-h-0 max-md:-mx-5 max-md:overflow-hidden max-md:py-3 max-md:[mask-image:linear-gradient(transparent,#000_6%,#000_90%,transparent)] md:py-24"><Fridge p={p} y={y} zoom={zoom} /></div>
                </div>
            </div>
        </section>
    );
}
