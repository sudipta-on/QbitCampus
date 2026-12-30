import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Dices, Eye, FastForward, Pause, Play, RotateCcw, Ruler, Signpost, StepBack, StepForward } from "lucide-react";
import Menu from "../../components/common/Menu";
import Slide from "../../components/common/Slide";
import ThemeSwitch from "../../components/common/ThemeSwitch";
import { useTheme } from "../../components/common/ThemeProvider";
import Adding from "../../components/qft/Adding";
import Bars from "../../components/qft/Bars";
import Circuit from "../../components/qft/Circuit";
import Coil from "../../components/qft/Coil";
import Dials from "../../components/qft/Dials";
import { percent, shares, type View } from "../../components/qft/look";
import { GatesPanel, MeasurePanel, PuzzlePanel, TwistPanel, WavePanel } from "../../components/qft/Panels";
import { guess, hide, shoot, SIZE, type Puzzle } from "../../components/qft/puzzle";
import Theory from "../../components/qft/Theory";
import { useGlide, useMorph } from "../../components/qft/useGlide";
import Tour from "../../components/tools/Tour";
import ToolBar from "../../components/tools/ToolBar";
import { add, angle, apply, bits, chance, circuit, comb, history, long, measure, prepare, transform, twist, type Gate, type Input } from "../../lib/qft";

const STEPS = ["Wave", "Twist", "Gates", "Measure", "Puzzle"];
const NEXT = ["Twist it", "See the gates", "Measure it", "Try the puzzle"];
const VIEWS: [View, string, string][] = [["side", "From the side", "The whole rod at an angle"], ["front", "Straight on", "Waves look like waves"], ["end", "Along the rod", "All the arrows round one centre"]];
const START: Input = { kind: "wave", qubits: 3, turns: 3, value: 5, every: 4, from: 0, own: [0, 1, 2] };

const LOOK = "qbitcampus-qft-look";
const look = () => { try { return localStorage.getItem(LOOK) === "2d"; } catch { return false; } };

function describe({ kind, turns, value, every }: Input) {
    if (kind === "wave") return turns ? `The arrows turn ${turns} ${turns === 1 ? "time" : "times"} along the rod. They are all as long, so measuring now would tell you nothing.` : "All the arrows point the same way: a wave with no turns.";
    if (kind === "number") return `One arrow, at position ${value}. Measuring now always gives ${value}.`;
    if (kind === "repeat") return `The same arrow at every ${every === 2 ? "second" : every === 3 ? "third" : `${every}th`} position.`;
    return "Your own choice of positions, all with the same chance.";
}
function explain(gate: Gate | undefined, last: boolean) {
    if (!gate) return "Press play to run the circuit gate by gate.";
    if (last) return "Done. These are the same answers that twisting and adding gave.";
    if (gate.kind === "h") return `H on q${gate.on} pairs up the positions that differ only in q${gate.on}, and mixes the two arrows of each pair.`;
    if (gate.kind === "phase") return `Where q${gate.by} and q${gate.on} are both 1, the arrow turns by ${180 / 2 ** gate.power}°.`;
    return `The swap trades q${gate.on} and q${gate.by}, because the answer comes out with its bits in reverse.`;
}

type Place = "rod" | "input" | "run" | "steps";
interface Now { step: number; tried: number; moved: number }
const TOUR: { about: Place; press?: (now: Now) => string; title: string; text: string; task?: string; did?: string; done?: (now: Now, then: Now) => boolean }[] = [
    { about: "rod", title: "A state is a row of arrows", text: "Each ring is one position, and its arrow is the amplitude there. In a wave they wind round the rod like a corkscrew. Drag to look around, and point at a ring to read its arrow.", press: () => "[aria-label='Show the arrows in'] [aria-pressed=false]" },
    { about: "input", title: "Choose what goes in", text: "A wave, a single number, a repeating pattern, or your own.", press: () => "[aria-label='What goes in'] button:nth-of-type(1)", task: "Pick one, or move the slider.", did: "The rod shows it straight away.", done: (now, then) => now.moved > then.moved },
    { about: "run", title: "Twist it straight", text: "To test an answer, the rod is twisted that many turns and the arrows are added up. Watch for the twist that straightens the corkscrew.", press: (now) => (now.step === 1 ? "[data-tour=play]" : "[aria-label='Steps of the transform'] button:nth-of-type(2)"), task: "Open Twist, then press play.", did: "The gold arrow is the sum. It is long only where the twist matches the rhythm.", done: (now, then) => now.step === 1 && now.tried > Math.max(3, then.step === 1 ? then.tried : 0) },
    { about: "steps", title: "Then see how it is really done", text: "Gates shows the circuit that does every twist at once. Measure shows what you can read from it. In Puzzle you find a hidden rhythm yourself.", press: () => "[aria-label='Steps of the transform'] button:nth-of-type(5)", task: "Open Puzzle.", did: "Measure a few times, look at the spacing of the peaks, and make your guess.", done: (now) => now.step === 4 },
];

export default function QftTool() {
    const { theme } = useTheme();
    const dark = theme === "dark";
    const [input, setInput] = useState<Input>(START);
    const [step, setStep] = useState(0);
    const [k, setK] = useState(0); // the twist being tried
    const [tried, setTried] = useState<number[]>([]);
    const [gate, setGate] = useState(0); // how many gates have run
    const [auto, setAuto] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [counts, setCounts] = useState<number[]>([]);
    const [hit, setHit] = useState<number | null>(null);
    const [puzzle, setPuzzle] = useState<Puzzle>(() => hide());
    const [view, setView] = useState<View>("side");
    const [pointed, setPointed] = useState<number | null>(null);
    const [moved, setMoved] = useState(0); // how often the input was changed, for the tour
    const [theory, setTheory] = useState(false);
    const reader = useRef<HTMLButtonElement>(null);
    const [flat, setFlat] = useState(look);
    useEffect(() => { try { localStorage.setItem(LOOK, flat ? "2d" : "3d"); } catch { /* storage blocked */ } }, [flat]);

    const size = 2 ** input.qubits;
    const start = useMemo(() => prepare(input), [input]);
    const output = useMemo(() => transform(start), [start]);
    const gates = useMemo(() => circuit(input.qubits), [input.qubits]);
    const stages = useMemo(() => history(start, gates), [start, gates]);

    // What is on the rod
    const turn = useGlide(step === 1 ? k : 0, 0.95 / speed);
    const at = useGlide(step === 2 ? gate : 0, 0.9 / speed);
    const base = useMorph(step < 3 ? start : step === 4 ? comb(SIZE, puzzle.every, 0) : hit === null ? output : output.map((_, j) => [j === hit ? 1 : 0, 0]), 0.4);
    const done = Math.floor(at);
    const state = step === 2 ? (at === done ? stages[done] : apply(stages[done], gates[done], at - done)) : step === 1 || turn ? twist(base, turn) : base;
    const reach = state.reduce((sum, a) => sum + long(a), 0) || 1;
    const sum = add(state);
    const share = long(sum) / reach;
    const still = step === 1 && turn === k;
    const known = still && !tried.includes(k) ? [...tried, k] : tried;
    const most = Math.max(...output.map(chance));
    const best = output.findIndex((a) => chance(a) > most - 1e-9);

    // Playing: the next twist or gate, a moment after this one has settled
    const settled = step === 1 ? still : at === gate;
    useEffect(() => {
        if (!auto || !settled) return;
        const timer = setTimeout(() => {
            if (step === 1) {
                setTried((t) => [...new Set([...t, k])]);
                if (k < size - 1) setK(k + 1); else { setAuto(false); setK(best); }
            } else if (gate < gates.length) setGate(gate + 1); else setAuto(false);
        }, (step === 1 ? 450 : 350) / speed);
        return () => clearTimeout(timer);
    }, [auto, settled, step, k, gate, size, best, gates.length, speed]);

    const change = (next: Partial<Input>) => {
        const all = { ...input, ...next };
        const limit = 2 ** all.qubits;
        const own = all.own.filter((j) => j < limit);
        setInput({ ...all, turns: Math.min(all.turns, limit - 1), value: Math.min(all.value, limit - 1), every: limit === 8 && all.every > 4 ? 4 : all.every, from: limit === 8 && all.every > 4 ? all.from % 4 : all.from, own: own.length ? own : [0] });
        setTried([]); setK(0); setGate(0); setAuto(false); setCounts([]); setHit(null); setPointed(null);
        setMoved(moved + 1);
    };
    const go = (n: number) => { setStep(n); setAuto(false); setHit(null); setPointed(null); if (n === 1 && step !== 1 && !tried.length) setK(0); };
    const twistTo = (n: number) => { if (still) setTried(known); setAuto(false); setK(n); };
    const play = () => {
        if (auto) { setAuto(false); return; }
        if (step === 1 && (known.length === size || k === size - 1)) { setTried([]); setK(0); }
        if (step === 2 && gate === gates.length) setGate(0);
        setAuto(true);
    };
    const shot = (times: number) => {
        const next = counts.length ? [...counts] : Array<number>(size).fill(0);
        let last = 0;
        for (let i = 0; i < times; i++) { last = measure(output); next[last]++; }
        setCounts(next); setHit(times === 1 ? last : null);
    };
    const shots = counts.reduce((a, b) => a + b, 0);
    const tries = puzzle.counts.reduce((a, b) => a + b, 0);
    const surprise = () => { const turns = 1 + Math.floor(Math.random() * (size - 2)); change({ kind: "wave", turns: turns === input.turns ? turns + 1 : turns }); };
    const reset = () => { change(START); setStep(0); setPuzzle(hide()); };

    const now: Now = { step, tried: known.length, moved };
    const [tour, setTour] = useState<(Now & { stop: number; did: boolean }) | null>(null);
    const stop = tour && TOUR[tour.stop];
    if (tour && !tour.did && stop?.done?.(now, tour)) setTour({ ...tour, did: true });
    const lead = (n: number) => { if (n < 2) go(0); setTheory(false); setTour({ ...now, step: n < 2 ? 0 : step, stop: n, did: false }); };
    const lit = (about: Place) => (stop?.about === about ? "guided" : "");

    const p = chance(output[k]);
    const says = step === 0 ? describe(input)
        : step === 1 ? (!still ? `Twisting by ${k}…` : share > 0.995 ? `Twist ${k} lines up every arrow. Answer ${k} gets ${percent(p)} of the chance.` : p < 0.0005 ? `Twist ${k}: the arrows cancel, so answer ${k} never comes up.` : `Twist ${k}: the arrows partly line up. Answer ${k} gets ${percent(p)}.`)
            : step === 2 ? explain(gates[Math.ceil(at) - 1], at === gates.length)
                : step === 3 ? (hit !== null ? `It gave ${hit}. The other arrows are gone, so the next try starts from a fresh copy.` : shots ? `${shots.toLocaleString("en")} measurements, each on a fresh copy.` : "The transformed state is on the rod. Measure it to get an answer.")
                    : puzzle.solved ? `Solved: it repeats every ${puzzle.every}. Here is the pattern that was hidden.` : puzzle.last !== null ? `The last measurement gave ${puzzle.last}.` : "The arrows are covered. Measure the transform to find their rhythm.";

    const scene = { dark, state, total: step === 1 ? [sum[0] / reach, sum[1] / reach] as [number, number] : null, covered: step === 4 && !puzzle.solved, hit: step === 3 ? hit : null, pointed, onPoint: setPointed };
    const read = pointed !== null && state[pointed] && !scene.covered ? state[pointed] : null;
    const small = "flex h-11 shrink-0 items-center gap-2 rounded-lg bg-sunken px-3.5 text-base font-medium transition-colors enabled:hover:bg-line disabled:opacity-40 max-[379px]:px-2.5 max-[379px]:[&>svg:not(:only-child)]:hidden";
    const round = "flex size-11 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-[scale] active:scale-90 disabled:opacity-40";
    const top = "flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base hover:bg-sunken aria-pressed:bg-tint aria-pressed:text-action md:px-3";
    const chart = "shrink-0 border-t";
    const pace = <button onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)} aria-label={`Speed: ${speed} times`} title="Speed" className={`${small} tabular-nums`}>{speed}×</button>;

    return (
        <div data-window className="qft flex h-dvh flex-col bg-bg">
            <ToolBar name="Fourier transform" short="QFT">
                <button ref={reader} aria-pressed={theory} aria-label="Theory" title="Theory" onClick={() => setTheory(!theory)} className={top}><BookOpen size={18} aria-hidden="true" /><span className="max-md:hidden">Theory</span></button>
                <button aria-pressed={!!tour} aria-label="Tour" title="Tour" onClick={() => (tour ? setTour(null) : lead(0))} className={top}><Signpost size={18} aria-hidden="true" /><span className="max-md:hidden">Tour</span></button>
                <button onClick={reset} aria-label="Start again" title="Start again" className={top}><RotateCcw size={18} aria-hidden="true" /><span className="max-md:hidden">Start again</span></button>
                <span className="max-md:hidden"><ThemeSwitch /></span><span className="md:hidden"><ThemeSwitch compact /></span>
            </ToolBar>
            <main className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
                <div className="flex min-w-0 flex-col max-lg:contents lg:min-h-0 lg:flex-1">
                    {tour && stop && <Tour press={stop.press && [stop.press(now)]} keep="[data-rod], [data-run], [data-run] + section" at={tour.stop} count={TOUR.length} title={stop.title} task={stop.task} did={tour.did ? stop.did : undefined} onGo={lead} onClose={() => setTour(null)}>{stop.text}</Tour>}
                    <div data-rod className={`relative isolate h-[min(23rem,44dvh)] shrink-0 touch-pan-y lg:h-auto lg:min-h-0 lg:flex-1 ${lit("rod")}`} onPointerLeave={(e) => { if (e.pointerType === "mouse") setPointed(null); }}>
                        {flat ? <Dials {...scene} /> : <Coil {...scene} view={view} />}
                        {step === 1 && <Adding dark={dark} state={state} />}
                        {read && (
                            <p role="status" className="pointer-events-none absolute bottom-3 left-3 z-10 flex items-baseline gap-x-3 rounded-lg border bg-surface/95 px-3 py-1.5 text-sm shadow-sm">
                                <b className="font-semibold">Position {pointed}</b><span className="ket max-sm:hidden">|{bits(pointed!, Math.log2(state.length))}⟩</span><span className="tabular-nums text-muted">{percent(chance(read))}{long(read) > 1e-3 && `, ${Math.round(((angle(read) * 180) / Math.PI + 360) % 360) % 360}°`}</span>
                            </p>
                        )}
                        <div className="absolute right-3 top-3 z-10 flex items-center gap-2">
                            {!flat && <Menu align="end" name="View" className="flex h-10 items-center gap-1.5 rounded-lg bg-surface/90 px-3 text-base font-medium shadow-sm" label={<><Eye size={17} aria-hidden="true" className="text-muted" /><span className="max-sm:hidden">{VIEWS.find((v) => v[0] === view)![1]}</span></>}
                                items={VIEWS.map(([value, label, note]) => ({ label, note, selected: view === value, onSelect: () => setView(value) }))} />}
                            <Slide current={flat ? "2D" : "3D"} role="group" aria-label="Show the arrows in" pill={<span className="absolute inset-0 rounded-md bg-tint" />} className="flex rounded-lg bg-surface/90 p-0.5 shadow-sm">
                                {["2D", "3D"].map((name) => <button key={name} aria-pressed={flat === (name === "2D")} onClick={() => { setFlat(name === "2D"); setPointed(null); }} className={`h-9 min-w-11 rounded-md px-2.5 text-base font-medium transition-colors ${flat === (name === "2D") ? "text-action" : "text-muted hover:text-ink"}`}>{name}</button>)}
                            </Slide>
                        </div>
                    </div>

                    <div data-run className={`z-10 shrink-0 border-t bg-surface px-4 py-3 md:px-6 ${lit("run")}`}>
                        <p aria-live="polite" className="min-h-12 text-base leading-6 sm:min-h-6">{says}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            {step === 0 && <button onClick={surprise} className={small}><Dices size={17} aria-hidden="true" />Random wave</button>}
                            {step === 1 && <>
                                <button data-tour="play" onClick={play} aria-label={auto ? "Pause" : "Try every twist"} title={auto ? "Pause" : "Try every twist"} className={round}>{auto ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="ml-0.5" />}</button>
                                <label className="flex min-w-44 flex-1 items-center gap-3 text-base font-medium sm:max-w-96"><span>Twist</span><input type="range" className="range min-w-0 flex-1" min={0} max={size - 1} value={k} onChange={(e) => twistTo(Number(e.target.value))} aria-valuetext={`${k} turns`} /><span className="w-5 text-right tabular-nums">{k}</span></label>
                                {pace}
                            </>}
                            {step === 2 && <>
                                <button data-tour="play" onClick={play} aria-label={auto ? "Pause" : "Run the circuit"} title={auto ? "Pause" : "Run the circuit"} className={round}>{auto ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="ml-0.5" />}</button>
                                <button onClick={() => { setAuto(false); setGate(gate - 1); }} disabled={!gate} aria-label="Back one gate" title="Back one gate" className={small}><StepBack size={18} aria-hidden="true" /></button>
                                <button onClick={() => { setAuto(false); setGate(gate + 1); }} disabled={gate === gates.length} aria-label="Next gate" title="Next gate" className={small}><StepForward size={18} aria-hidden="true" /></button>
                                <span className="px-1 text-base tabular-nums text-muted">{gate} of {gates.length}</span>{pace}
                            </>}
                            {step === 3 && <>
                                <button onClick={() => shot(1)} className={small}><Ruler size={17} aria-hidden="true" />Measure once</button>
                                <button onClick={() => shot(100)} className={small}><FastForward size={17} aria-hidden="true" />100 times</button>
                                <button onClick={() => { setCounts([]); setHit(null); }} disabled={!shots} className={small}>Clear</button>
                            </>}
                            {step === 4 && (puzzle.solved ? <button onClick={() => setPuzzle(hide(puzzle))} className="btn btn-primary !min-h-11">New puzzle</button> : <>
                                <button onClick={() => setPuzzle(shoot(puzzle, 1))} className={small}><Ruler size={17} aria-hidden="true" />Measure once</button>
                                <button onClick={() => setPuzzle(shoot(puzzle, 10))} className={small}><FastForward size={17} aria-hidden="true" />10 times</button>
                            </>)}
                        </div>
                    </div>

                    {step === 0 && <Bars className={chart} title="Measured now" note="Chance of each position" values={shares(start)} label={(j) => `Position ${j}: ${percent(chance(start[j]))}`} />}
                    {step === 1 && <Bars className={chart} title="What comes out" note="Tap an answer to try its twist" values={output.map((a, i) => (known.includes(i) ? chance(a) : null))} chosen={k} onPick={twistTo} label={(i) => `Answer ${i}: ${known.includes(i) ? percent(chance(output[i])) : "not tried yet"}`} />}
                    {step === 2 && <Circuit className={chart} gates={gates} qubits={input.qubits} at={at} onGo={(n) => { setAuto(false); setGate(n); }} />}
                    {step === 3 && <Bars className={chart} title="What you measured" note="Dashed: the exact chances" values={shots ? counts.map((n) => n / shots) : output.map(() => 0)} ghost={shares(output)} gold={hit === null ? [] : [hit]} label={(i) => `Answer ${i}: measured ${counts[i] ?? 0} times, ${percent(chance(output[i]))} expected`} />}
                    {step === 4 && <Bars className={chart} title="What you measured" note={`${tries} ${tries === 1 ? "measurement" : "measurements"}${puzzle.solved ? ". Dashed: the exact chances" : ""}`} values={puzzle.counts.map((n) => (tries ? n / tries : 0))} ghost={puzzle.solved ? shares(transform(comb(SIZE, puzzle.every, 0))) : undefined} gold={puzzle.last === null || puzzle.solved ? [] : [puzzle.last]} label={(i) => `Answer ${i}: measured ${puzzle.counts[i]} times`} />}
                </div>

                {theory && <Theory onClose={() => { setTheory(false); reader.current?.focus(); }} />}
                <aside className={`${theory ? "lg:hidden" : ""} flex shrink-0 flex-col bg-surface max-lg:border-t lg:w-104 lg:border-l ${lit("steps")}`}>
                    <Slide current={String(step)} role="group" aria-label="Steps of the transform" pill={<span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-action" />} className="flex shrink-0 border-b px-2">
                        {STEPS.map((name, i) => <button key={name} aria-pressed={step === i} onClick={() => go(i)} className={`h-12 flex-1 px-1 text-base max-[379px]:text-sm ${step === i ? "font-semibold text-action" : "text-muted hover:text-ink"}`}>{name}</button>)}
                    </Slide>
                    <section aria-label={STEPS[step]} className="p-4 md:p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        {step === 0 && <WavePanel input={input} onInput={change} lit={lit("input")} />}
                        {step === 1 && <TwistPanel k={k} size={size} share={share} p={p} still={still} />}
                        {step === 2 && <GatesPanel input={input} state={state} done={at === gates.length} count={gates.length} onNumber={(value) => { change({ kind: "number", value }); setGate(input.kind === "number" ? gate : gates.length); }} />}
                        {step === 3 && <MeasurePanel output={output} shots={shots} input={input} />}
                        {step === 4 && <PuzzlePanel puzzle={puzzle} onGuess={(every) => setPuzzle(guess(puzzle, every))} />}
                    </section>
                    {step < 4 && <div className="shrink-0 border-t p-4 md:px-5"><button onClick={() => go(step + 1)} className="btn btn-primary w-full">{NEXT[step]} <ArrowRight size={18} aria-hidden="true" /></button></div>}
                </aside>
            </main>
        </div>
    );
}
