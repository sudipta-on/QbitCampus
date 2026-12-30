import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Eye, FastForward, Pause, Play, RotateCcw, Send, Signpost } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import type { View } from "../../components/bb84/Bench";
import { tell, type Clock, type Part } from "../../components/bb84/flight";
import Log from "../../components/bb84/Log";
import { CheckPanel, ComparePanel, KeyPanel, MessagePanel, SendPanel } from "../../components/bb84/Panels";
import Stage from "../../components/bb84/Stage";
import Theory from "../../components/bb84/Theory";
import Menu from "../../components/common/Menu";
import Slide from "../../components/common/Slide";
import ThemeSwitch from "../../components/common/ThemeSwitch";
import { useTheme } from "../../components/common/ThemeProvider";
import Tour from "../../components/tools/Tour";
import ToolBar from "../../components/tools/ToolBar";
import { ENOUGH, send, settle, type Choice, type Round, type Setup } from "../../lib/bb84";

const STEPS = ["Send", "Compare", "Check", "Key", "Message"];
const NEXT = ["Compare bases", "Check for Eve", "Make the key", "Send a message"];
const MOST = 5000;
const VIEWS: [View, string, string][] = [["whole", "Whole bench", "Alice to Bob"], ["follow", "Follow the photon", "Fly along behind it"], ["alice", "Alice", "Laser and wheel"], ["eve", "Eve", "Her tap in the line"], ["bob", "Bob", "Cube and detectors"]];

const LOOK = "qbitcampus-bb84-look";
const look = () => { try { return localStorage.getItem(LOOK) === "2d"; } catch { return false; } };

type Place = "bench" | "run" | "log" | "eve" | "steps";
const TOUR: { about: Place; press?: (now: { sent: number }) => string; title: string; text: string; task?: string; did?: string; done?: (now: { sent: number; tapped: boolean; step: number }, then: { sent: number }) => boolean }[] = [
    { about: "bench", press: () => "[aria-label='Show the bench in'] [aria-pressed=false]", title: "One photon, one bit", text: "Alice’s laser is on the left, Bob’s two detectors on the right. The wheels set the basis each of them uses. Point at any part, or tap it, to see its name and its job. The buttons in the corner switch between 2D and 3D. In 3D, drag to look around." },
    { about: "run", title: "Send a photon", text: "Watch its double arrow: that is the way its light swings, and it carries the bit.", press: () => "[data-tour=one]", task: "Press Send one.", did: "It arrived. If Bob’s basis differed from Alice’s, the light went both ways at the cube, and his answer was chance.", done: (now, then) => now.sent > then.sent },
    { about: "log", title: "Read the log", text: "Each photon adds a column: Alice’s bit and basis, then Bob’s. Where the bases agree, the bits agree too." },
    { about: "eve", title: "Let Eve listen", text: "Eve can’t copy a photon without measuring it, and she has to guess the basis as well.", press: () => "[aria-label='Eve is listening']", task: "Turn Eve on, then send a few photons.", did: "Eve is on the bench. When she guesses wrong, the photon that reaches Bob is no longer the one Alice sent.", done: (now) => now.tapped },
    { about: "steps", title: "Turn photons into a key", text: "Send a few hundred, then go through the steps: compare bases, count the errors, and make a key only if the line was quiet.", press: (now) => (now.sent < 100 ? "[data-tour=hundred]" : "[aria-label='Steps of the protocol'] button:nth-of-type(2)"), task: "Press Send 100, then open Compare.", did: "From here the button at the end of each step takes you on.", done: (now) => now.step > 0 },
];

export default function Bb84Tool() {
    const { theme } = useTheme();
    const reduced = useReducedMotion();
    const [setup, setSetup] = useState<Setup>({ eve: 0, noise: 0 });
    const [choice, setChoice] = useState<Choice>({});
    const [rounds, setRounds] = useState<Round[]>([]);
    const [live, setLive] = useState<Round | null>(null); // the photon on the bench
    const [over, setOver] = useState(true); // and whether it has landed, and is in the log
    const [part, setPart] = useState<Part>("ready");
    const [auto, setAuto] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [speed, setSpeed] = useState(1);
    const [step, setStep] = useState(0);
    const [view, setView] = useState<View>("whole");
    const [flat, setFlat] = useState(look); // a diagram instead of the 3D bench
    useEffect(() => { try { localStorage.setItem(LOOK, flat ? "2d" : "3d"); } catch { /* storage blocked */ } }, [flat]);
    const [theory, setTheory] = useState(false);
    const reader = useRef<HTMLButtonElement>(null);
    const clock = useRef<Clock>({ id: -1, t: 0, part: "", over: false });
    const id = useRef(0);
    const result = useMemo(() => settle(rounds), [rounds]);
    const tapped = setup.eve > 0;
    const full = rounds.length >= MOST;

    const launch = () => { setLive(send(++id.current, setup, choice)); setPart("ready"); setOver(false); };
    const land = () => {
        if (!live || over) return;
        setRounds([...rounds, live]);
        if (auto && rounds.length + 1 < MOST) launch();
        else { setOver(true); setPlaying(false); setAuto(false); }
    };
    const one = () => { setStep(0); setAuto(false); setPlaying(true); if (over) launch(); };
    const run = () => {
        if (auto && playing) { setPlaying(false); return; }
        setStep(0); setAuto(true); setPlaying(true);
        if (over) launch();
    };
    const many = (n: number) => {
        const flown = live && !over ? [live] : [];
        const room = Math.min(n, MOST - rounds.length - flown.length);
        setRounds([...rounds, ...flown, ...Array.from({ length: Math.max(0, room) }, () => send(++id.current, setup, choice))]);
        setLive(null); setOver(true); setPlaying(false); setAuto(false);
    };
    const clear = () => { setRounds([]); setLive(null); setOver(true); setPlaying(false); setAuto(false); setStep(0); };
    const tap = (next: Setup) => { setSetup(next); if (!next.eve && view === "eve") setView("whole"); };

    const [tour, setTour] = useState<{ stop: number; sent: number; did: boolean } | null>(null);
    const stop = tour && TOUR[tour.stop];
    if (tour && !tour.did && stop?.done?.({ sent: rounds.length, tapped, step }, tour)) setTour({ ...tour, did: true });
    const lead = (n: number) => { if (TOUR[n].about !== "steps") setStep(0); setTheory(false); setTour({ stop: n, sent: rounds.length, did: false }); };
    const lit = (about: Place) => (stop?.about === about ? "guided" : "");

    const stage = { dark: theme === "dark", round: live, part: live ? part : "ready" as const, clock, playing, speed: reduced ? 60 : speed, tapped, onPart: setPart, onOver: land };
    const says = live ? tell(live, part) : rounds.length ? `${rounds.length.toLocaleString("en")} photons sent. ${step ? "" : "Go on to compare bases, or send more."}`
        : "Alice wants to share a secret key with Bob. Send the first photon.";
    const ready = result.kept.length > 0 && !(step === 2 && result.verdict !== "safe") && !(step === 3 && !result.key.length);
    const small = "flex h-11 shrink-0 items-center gap-2 rounded-lg bg-sunken px-3.5 text-base font-medium transition-colors enabled:hover:bg-line disabled:opacity-40 max-[379px]:px-2.5 max-[379px]:[&>svg]:hidden";

    return (
        <div data-window className="bb84 flex h-dvh flex-col bg-bg">
            <ToolBar name="BB84 key exchange" short="BB84">
                <button ref={reader} aria-pressed={theory} aria-label="Theory" title="Theory" onClick={() => setTheory(!theory)} className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base hover:bg-sunken aria-pressed:bg-tint aria-pressed:text-action md:px-3"><BookOpen size={18} aria-hidden="true" /><span className="max-md:hidden">Theory</span></button>
                <button aria-pressed={!!tour} aria-label="Tour" title="Tour" onClick={() => (tour ? setTour(null) : lead(0))} className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base hover:bg-sunken aria-pressed:bg-tint aria-pressed:text-action md:px-3"><Signpost size={18} aria-hidden="true" /><span className="max-md:hidden">Tour</span></button>
                <button onClick={clear} disabled={!rounds.length && !live} aria-label="Start again" title="Start again" className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base enabled:hover:bg-sunken disabled:opacity-40 md:px-3"><RotateCcw size={18} aria-hidden="true" /><span className="max-md:hidden">Start again</span></button>
                <span className="max-md:hidden"><ThemeSwitch /></span><span className="md:hidden"><ThemeSwitch compact /></span>
            </ToolBar>
            <main className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
                <div className="flex min-w-0 flex-col max-lg:contents lg:min-h-0 lg:flex-1">
                    {tour && stop && <Tour press={stop.press && [stop.press({ sent: rounds.length })]} keep="[data-bench]" at={tour.stop} count={TOUR.length} title={stop.title} task={stop.task} did={tour.did ? stop.did : undefined} onGo={lead} onClose={() => setTour(null)}>{stop.text}</Tour>}
                    <div data-bench className={`relative h-[min(23rem,44dvh)] shrink-0 touch-pan-y lg:h-auto lg:min-h-0 lg:flex-1 ${lit("bench")}`}>
                        <Stage {...stage} flat={flat} view={view} onGrab={() => { if (view === "follow") setView("whole"); }} />
                        <div className="absolute right-3 top-3 flex items-center gap-2">
                            {!flat && <Menu align="end" name="View" className="flex h-10 items-center gap-1.5 rounded-lg bg-surface/90 px-3 text-base font-medium shadow-sm" label={<><Eye size={17} aria-hidden="true" className="text-muted" />{VIEWS.find((v) => v[0] === view)![1]}</>}
                                items={VIEWS.filter((v) => v[0] !== "eve" || tapped).map(([value, label, note]) => ({ label, note, selected: view === value, onSelect: () => setView(value) }))} />}
                            <Slide current={flat ? "2D" : "3D"} role="group" aria-label="Show the bench in" pill={<span className="absolute inset-0 rounded-md bg-tint" />} className="flex rounded-lg bg-surface/90 p-0.5 shadow-sm">
                                {["2D", "3D"].map((name) => <button key={name} aria-pressed={flat === (name === "2D")} onClick={() => setFlat(name === "2D")} className={`h-9 min-w-11 rounded-md px-2.5 text-base font-medium transition-colors ${flat === (name === "2D") ? "text-action" : "text-muted hover:text-ink"}`}>{name}</button>)}
                            </Slide>
                        </div>
                    </div>
                    <div className={`z-10 shrink-0 border-t bg-surface px-4 py-3 md:px-6 ${lit("run")}`}>
                        <p aria-live="polite" className="min-h-12 text-base leading-6 sm:min-h-6">{says}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            <button onClick={run} disabled={full && over} aria-label={auto && playing ? "Pause" : "Keep sending"} title={auto && playing ? "Pause" : "Keep sending"} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-[scale] active:scale-90 disabled:opacity-40">{auto && playing ? <Pause size={19} fill="currentColor" /> : <Play size={19} fill="currentColor" className="ml-0.5" />}</button>
                            <button data-tour="one" onClick={one} disabled={(playing && !auto) || (full && over)} className={small}><Send size={17} aria-hidden="true" />Send one</button>
                            <button data-tour="hundred" onClick={() => many(100)} disabled={full} className={small}><FastForward size={17} aria-hidden="true" />Send 100</button>
                            <button onClick={() => setSpeed(speed === 4 ? 1 : speed * 2)} aria-label={`Speed: ${speed} times`} title="Speed" className={`${small} tabular-nums`}>{speed}×</button>
                        </div>
                    </div>
                    <Log rounds={rounds} live={over ? null : live} part={part} step={step} result={result} className={`relative shrink-0 border-t max-lg:order-3 ${lit("log")}`} />
                </div>

                {theory && <Theory onClose={() => { setTheory(false); reader.current?.focus(); }} />}
                <aside className={`${theory ? "lg:hidden" : ""} flex shrink-0 flex-col bg-surface max-lg:border-t lg:w-104 lg:border-l ${lit("steps")}`}>
                    <Slide current={String(step)} role="group" aria-label="Steps of the protocol" pill={<span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-action" />} className="flex shrink-0 border-b px-2">
                        {STEPS.map((name, i) => <button key={name} aria-pressed={step === i} disabled={i > 0 && !rounds.length} onClick={() => { setStep(i); if (i) { setAuto(false); } }} className={`h-12 flex-1 px-1 text-base max-[379px]:text-sm disabled:opacity-40 ${step === i ? "font-semibold text-action" : "text-muted enabled:hover:text-ink"}`}>{name}</button>)}
                    </Slide>
                    <section aria-label={STEPS[step]} className="p-4 md:p-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        {step === 0 && <SendPanel setup={setup} choice={choice} onSetup={tap} onChoice={setChoice} lit={lit("eve")} />}
                        {step === 1 && <ComparePanel rounds={rounds} result={result} />}
                        {step === 2 && <CheckPanel result={result} setup={setup} />}
                        {step === 3 && <KeyPanel result={result} />}
                        {step === 4 && <MessagePanel result={result} />}
                    </section>
                    {step < 4 && (
                        <div className="shrink-0 border-t p-4 md:px-5">
                            {step === 0 && result.kept.length < ENOUGH * 2 && rounds.length > 0 && <p className="mb-2.5 text-sm text-muted">{result.kept.length} photons can be used so far. {ENOUGH * 2} or more make a fair check.</p>}
                            <button onClick={() => { setAuto(false); setStep(step + 1); }} disabled={!ready} className="btn btn-primary w-full disabled:opacity-40">{NEXT[step]} <ArrowRight size={18} aria-hidden="true" /></button>
                        </div>
                    )}
                </aside>
            </main>
        </div>
    );
}
