import { Component, lazy, Suspense, useState, type ComponentType, type ReactNode } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, AudioWaveform, Check, Play } from "lucide-react";
import { useTheme } from "../components/common/ThemeProvider";
import Slide from "../components/common/Slide";
import { Skeleton } from "../components/common/Skeleton";
import type { SignalAt } from "../components/hardware/IbmCryostat";
import type { Cover } from "../components/hardware/CryostatShell";
import PartVisual from "../components/hardware/PartVisual";
import ChipExplorer from "../components/hardware/ChipExplorer";
import Approaches from "../components/hardware/Approaches";
import TechArt from "../components/hardware/TechArt";
import { LoadControls, LoadStory } from "../components/hardware/LoadPanel";
import { Saddle, TrapControls, TrapStory } from "../components/hardware/TrapPanel";
import type { BenchModel } from "../components/hardware/benchTools";
import PieceArt from "../components/hardware/PieceArt";
import { hasWebGL } from "../lib/webgl";
import { LASERS, MORE_LASERS, pieces, systems, type HardwarePart } from "../content/hardware";

const Cryostat = import.meta.env.SSR ? () => null : lazy(() => import("../components/hardware/IbmCryostat"));
/** The other machines, by system id */
const MODELS: Record<string, ComponentType<BenchModel>> = import.meta.env.SSR ? {} : {
    ion: lazy(() => import("../components/hardware/IonTrap")),
    atom: lazy(() => import("../components/hardware/AtomArray")),
    photon: lazy(() => import("../components/hardware/PhotonChip")),
};

/** Keeps the page usable when WebGL is off: the parts list carries the content. */
class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: !import.meta.env.SSR && !hasWebGL() };
    static getDerivedStateFromError() {
        return { failed: true };
    }
    render() {
        if (!this.state.failed) return this.props.children;
        return <p className="flex h-full items-center justify-center p-8 text-center text-muted">This browser can’t show the 3D view. Every part is described in the list.</p>;
    }
}

/** Where a part sits between 0.01 K and room temperature. Each tenth of the way is a fixed ratio, not a fixed step. */
function Warmth({ kelvin: [warm, cold], on }: { kelvin: NonNullable<HardwarePart["kelvin"]>; on: boolean }) {
    const at = (k: number) => (Math.log10(k / 0.01) / Math.log10(300 / 0.01)) * 100;
    return (
        <span aria-hidden="true" className={`relative block h-1 rounded-full ${on ? "bg-on-action/30" : "bg-line"}`}>
            <span
                className={`absolute inset-y-0 rounded-full ${on ? "bg-on-action" : ""}`}
                style={{ left: warm === cold ? 0 : `${at(cold)}%`, right: `${100 - at(warm)}%`, ...(on ? {} : { backgroundImage: "linear-gradient(90deg, #0b57d0, #9aa7bb 50%, #c8652f)", backgroundSize: `${10000 / Math.max(1, at(warm))}% 100%` }) }}
            />
        </span>
    );
}

export default function Hardware() {
    const { theme } = useTheme();
    const reduced = !!useReducedMotion();
    const [systemId, setSystemId] = useState("superconducting");
    const [selected, setSelected] = useState<string | null>(null);
    const [piece, setPiece] = useState<string | null>(null);
    const [cover, setCover] = useState<Cover>("cut");
    const [spread, setSpread] = useState(false);
    const [pulse, setPulse] = useState(0);
    const [signal, setSignal] = useState<SignalAt | null>(null);
    const [qubit, setQubit] = useState(71);
    const [step, setStep] = useState<number | null>(null);

    const system = systems.find((s) => s.id === systemId)!;
    const cold = systemId === "superconducting";
    const walls = cold || systemId === "ion"; // these stand inside cans that come off
    // Two parts are there to be tried out: catching ions, and filling the grid with atoms
    const lab = systemId === "ion" && selected === "ions";
    const grid = systemId === "atom" && selected === "atoms";
    const lasers = selected === "lasers" || selected === "rydberg" ? LASERS[systemId] : null;
    const Model = MODELS[systemId];
    const part = system.parts.find((p) => p.id === selected);
    const inside = pieces.filter((p) => p.part === selected);
    const small = inside.find((p) => p.id === piece);
    const show = (id: string | null, within: string | null = null) => { setSelected(id); setPiece(within); };
    const toggle = (id: string) => show(selected === id ? null : id);
    // The first tap opens a stage; the next ones pick out what is on it
    const tap = (id: string, hit: string | null) => {
        if (selected !== id) show(id);
        else if (hit && hit !== piece) setPiece(hit);
        else if (piece) setPiece(null);
        else show(null);
    };
    const choose = (id: string) => { setSystemId(id); show(null); setPulse(0); setSignal(null); setStep(null); };
    const at = system.parts.findIndex((p) => p.id === selected);
    const go = (by: number) => show(system.parts[(at + by + system.parts.length) % system.parts.length].id);
    // Looking at anything inside takes the cans off; looking at the cans themselves keeps them on
    const shown: Cover = selected === "case" ? (cover === "open" ? "cut" : cover) : selected || spread ? "open" : cover;
    // The ion trap can be seen well enough through the cutaway
    const around: Cover = cover === "closed" && selected && selected !== "vacuum" ? "cut" : cover;
    const names = Object.fromEntries(system.parts.map((p) => [p.id, p.name]));
    const look = "btn btn-quiet !min-h-11 !px-4 text-base";

    return (
        <div className="page pb-16 pt-7 md:pb-24 md:pt-14">
            <h1 className="max-w-3xl text-4xl md:text-6xl">Inside a quantum computer</h1>
            <p className="mt-3 text-lg text-muted">There is more than one way to build it. Pick one, turn it, and tap a part to see what it does.</p>

            <Slide role="group" aria-label="Choose a kind of quantum computer" current={systemId} pill={<span className="spectrum absolute inset-0 rounded-xl sm:rounded-full" />} className="mt-6 grid grid-cols-2 rounded-2xl bg-surface p-1 sm:inline-flex sm:rounded-full">
                {systems.map((s) => (
                    <button key={s.id} aria-pressed={s.id === systemId} onClick={() => choose(s.id)} className={`h-11 rounded-full px-3 font-semibold transition-colors sm:px-6 ${s.id === systemId ? "text-white" : "text-muted hover:text-ink"}`}>{s.name}</button>
                ))}
            </Slide>

            <div className="mt-7">
                <h2 className="text-2xl md:text-3xl">{system.approach}</h2>
                <p className="mt-2 text-lg text-muted">{system.summary}</p>
            </div>

                <section aria-label={`${system.name} 3D view`} className="mt-7 grid overflow-clip rounded-2xl border bg-surface md:grid-cols-[1.25fr_1fr]">
                    <div className="bg-sunken md:min-h-[46rem]">
                    <div className="model-3d relative h-[62svh] min-h-96 md:sticky md:top-20 md:h-[min(46rem,calc(100dvh-6rem))]">
                        <ModelBoundary>
                            <Suspense
                                fallback={
                                    <div role="status" className="flex h-full flex-col items-center justify-center gap-7">
                                        <span className="sr-only">Loading 3D view</span>
                                        {["w-64", "w-56", "w-48", "w-40", "w-36"].map((w) => <Skeleton key={w} className={`h-4 rounded-full ${w}`} />)}
                                        <Skeleton className="size-16" />
                                    </div>
                                }
                            >
{Model ? <Model key={systemId} selected={selected} onSelect={toggle} parts={system.parts} run={pulse} onStep={setStep} dark={theme === "dark"} reduced={reduced} cover={around} piece={piece} onPiece={setPiece} />
                                    : <Cryostat selected={selected} piece={piece} onSelect={tap} names={names} spread={spread} cover={shown} pulse={pulse} onSignal={setSignal} qubit={qubit} dark={theme === "dark"} reduced={reduced} />}
                            </Suspense>
                        </ModelBoundary>
                        {walls && <Slide current={cold ? shown : around} role="group" aria-label={cold ? "Outer cans" : "Outer walls"} pill={<span className="absolute inset-0 rounded-full bg-ink" />} className="!absolute left-3 top-3 flex rounded-full bg-surface p-1 shadow-sm">
                            {([["closed", "Closed"], ["cut", "Cutaway"], ["open", "Open"]] as const).map(([id, name]) => {
                                const on = (cold ? shown : around) === id;
                                return <button key={id} aria-pressed={on} onClick={() => { setCover(id); if (id !== "open") setSpread(false); if (cold ? (id === "open") === (selected === "case") : id === "closed" && selected !== "vacuum") show(null); }} className={`h-10 rounded-full px-4 text-base font-medium transition-colors ${on ? "text-bg" : "text-muted hover:text-ink"}`}>{name}</button>;
                            })}
                        </Slide>}
                        {lab && <TrapStory />}
                        {grid && <LoadStory />}
                        {step !== null && system.show && <p className="absolute inset-x-3 top-3 z-10 mx-auto w-fit max-w-md rounded-2xl bg-ink px-4 py-2.5 text-center text-base text-bg">{system.show.steps[step]}</p>}
                        <p role="status" className="sr-only">{step !== null && system.show?.steps[step]}</p>
                        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap gap-2 *:pointer-events-auto">
                            {lab && <TrapControls />}
                            {grid && <LoadControls />}
                            {cold ? (
                                <>
                                    <button onClick={() => { show("lines"); setPulse((n) => n + 1); }} className={look}>
                                        <AudioWaveform size={18} aria-hidden="true" /> Send a signal
                                    </button>
                                    <button onClick={() => setSpread((x) => !x)} aria-pressed={spread} className={look}>{spread && <Check size={17} aria-hidden="true" />} Expand</button>
                                </>
                            ) : !lab && !grid && <button onClick={() => { show(null); setPulse((n) => n + 1); }} className={look}><Play size={17} aria-hidden="true" /> {system.show!.button}</button>}
                            {selected && <button onClick={() => show(null)} className={look}>Whole machine</button>}
                        </div>
                    </div>
                    </div>

                    <div className="flex min-w-0 flex-col p-5 md:p-7">
                        <div className="max-md:order-2 max-md:mt-5 max-md:grid max-md:grid-cols-2 max-md:gap-2" role="group" aria-label={cold ? "Parts, warmest first" : "Parts"}>
                            {system.parts.map((p, i) => (
                                <button
                                    key={p.id}
                                    onClick={() => toggle(p.id)}
                                    aria-pressed={selected === p.id}
                                    className={`min-h-11 min-w-0 rounded-lg max-md:px-3 px-4 py-1.5 text-left outline-offset-[-3px] transition-colors md:block md:w-full ${selected === p.id ? "bg-action text-on-action" : "max-md:bg-sunken hover:bg-sunken"}`}
                                >
                                    <span className="flex items-center justify-between gap-4 font-medium leading-6">
                                        <span>{!cold && <span className={`mr-2.5 tabular-nums ${selected === p.id ? "" : "text-muted"}`}>{i + 1}</span>}{p.name}</span>
                                        {p.temperature && <span className="text-base font-normal tabular-nums max-md:hidden">{p.temperature}</span>}
                                    </span>
                                    {p.kelvin && <Warmth kelvin={p.kelvin} on={selected === p.id} />}
                                </button>
                            ))}
                        </div>
                        <div className="max-md:order-1 md:mt-4 md:border-t md:pt-5">
                            {part ? (
                                <>
                                    <div className="flex items-center justify-between gap-3">
                                        <h3 aria-live="polite" className="text-xl">{part.name}</h3>
                                        <div className="-mr-2 flex shrink-0">
                                            <button onClick={() => go(-1)} className="icon-btn" aria-label="Previous part"><ArrowLeft size={20} /></button>
                                            <button onClick={() => go(1)} className="icon-btn" aria-label="Next part"><ArrowRight size={20} /></button>
                                        </div>
                                    </div>
                                    <p className="mt-1.5 text-base text-muted">{part.body}</p>
                                    {cold ? (
                                        <>
                                    <div className="mt-4"><PartVisual part={part.id} signal={signal} qubit={qubit} onQubit={setQubit} onSelect={show} reduced={reduced} /></div>
                                    <h4 className="mt-5 text-lg">{part.id === "case" ? "From the outside in" : `On this ${part.id === "lines" ? "path" : part.id === "chip" ? "chip" : "stage"}`}</h4>
                                    <div className="mt-2 grid grid-cols-2 gap-2">
                                        {inside.map((p, k) => (
                                            <button key={p.id} onClick={() => setPiece(piece === p.id ? null : p.id)} aria-pressed={piece === p.id} className={`rounded-xl p-3 text-left transition-colors ${piece === p.id ? "bg-tint" : "bg-sunken hover:bg-line"}`}>
                                                <PieceArt id={p.id} still={reduced || piece !== p.id} className="h-14 w-full [&_text]:hidden" />
                                                <span className="mt-2 block text-base font-medium leading-tight">{part.id !== "chip" && part.id !== "lines" && <span className="mr-1.5 inline-flex size-5.5 items-center justify-center rounded-full bg-ink text-sm font-semibold text-bg">{k + 1}</span>}{p.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                        </>
                                    ) : (
                                        <figure className="mt-4 rounded-xl bg-sunken p-4">
                                            {lasers ? (
                                                <ul className="-m-2 space-y-1">
                                                    {lasers.map((l) => (
                                                        <li key={l.id}><button onClick={() => setPiece(piece === l.id ? null : l.id)} aria-pressed={piece === l.id} className={`block w-full rounded-lg px-3 py-2.5 text-left transition-colors ${piece === l.id ? "bg-tint" : "hover:bg-line"}`}>
                                                            <span className="flex items-center gap-2.5 font-medium"><span aria-hidden="true" className="size-3 rounded-full" style={{ background: l.color }} />{l.name}</span>
                                                            <span className="mt-0.5 block pl-5.5 text-base text-muted">{l.use}</span>
                                                        </button></li>
                                                    ))}
                                                    <li className="px-3 pt-2 text-base text-muted">{MORE_LASERS[systemId]}</li>
                                                </ul>
                                            ) : lab ? <Saddle still={reduced} /> : <TechArt key={part.id} id={part.id} still={reduced} />}
                                            {part.fact && <figcaption className="mt-3 text-base"><b className="font-semibold">{part.fact[0]}</b> <span className="text-muted">{part.fact[1]}</span></figcaption>}
                                        </figure>
                                    )}
                                    {small && (
                                        <div aria-live="polite" className="mt-3 rounded-xl bg-sunken p-4">
                                            <PieceArt id={small.id} still={reduced} className="mx-auto w-full max-w-72" />
                                            <h5 className="mt-3 font-display text-xl font-medium">{small.name}</h5>
                                            <p className="mt-1 text-base text-muted">{small.body}</p>
                                            <p className="mt-3 text-base"><b className="font-semibold">{small.fact[0]}</b> <span className="text-muted">{small.fact[1]}</span></p>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    <h3 className="text-xl">{cold ? "Colder at every step" : "How it works"}</h3>
                                    <p className="mt-1.5 text-muted">Tap a part, here or on the machine, and it opens up.</p>
                                    <button onClick={() => show(system.parts[cold ? 0 : Math.max(0, system.parts.findIndex((p) => p.id === "guides"))].id)} className="btn btn-primary mt-5">{cold ? "Start at the top" : "Start with the qubits"} <ArrowRight size={18} aria-hidden="true" /></button>
                                </>
                            )}
                        </div>
                    </div>
                </section>

            <dl className="mt-10 grid gap-8 md:grid-cols-3">
                {system.facts.map(({ label, value }) => (
                    <div key={label}>
                        <dt className="font-display text-2xl font-semibold">{label}</dt>
                        <dd className="mt-1.5 text-muted">{value}</dd>
                    </div>
                ))}
            </dl>
            <p className="mt-8 text-base text-muted">
                The model is simplified and not to scale. {cold && <>Cooling and signal figures are typical ones from <a className="text-link" href="https://doi.org/10.1140/epjqt/s40507-019-0072-0" target="_blank" rel="noopener noreferrer">Krinner et al., 2019</a>, and the chip’s layers follow <a className="text-link" href="https://www.ibm.com/quantum/blog/eagle-quantum-processor-performance" target="_blank" rel="noopener noreferrer">IBM’s Eagle design</a>. </>}
                Read more: {system.sources.map((x, i) => <span key={x.href}>{i > 0 && ", "}<a className="text-link" href={x.href} target="_blank" rel="noopener noreferrer">{x.label}</a></span>)}.
            </p>

            {cold && <ChipExplorer />}
            <Approaches id={systemId} onPick={(id) => { choose(id); scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); }} />
        </div>
    );
}
