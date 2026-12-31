import { useEffect, useRef, useState } from "react";
import { BookOpen, Eye, EyeOff, Footprints, KeyRound, LockOpen, RotateCcw, Signpost, Sparkles } from "lucide-react";
import ThemeSwitch from "../../components/common/ThemeSwitch";
import Answers from "../../components/shor/Answers";
import Lock from "../../components/shor/Lock";
import { Choose, Side } from "../../components/shor/Panels";
import Theory from "../../components/shor/Theory";
import { bests, LOCKS, useShor, type Play } from "../../components/shor/useShor";
import Tour from "../../components/tools/Tour";
import ToolBar from "../../components/tools/ToolBar";
import { onTooth } from "../../lib/shor";

/** One sentence on where things stand and what to do next */
function says({ n, a, open, shared, last, hits, guess, t, trail, home, runs }: Play): string {
    if (open === "luck") return `${a} already shares the factor ${shared} with ${n}, so you never needed the quantum computer. With 617 digits nobody gets that lucky.`;
    if (open) return runs ? "A key of 617 digits falls the same way, once a quantum computer is big enough." : "You got there on foot. On a real lock that walk never ends.";
    if (last?.verdict.is === "wrong") return `${guess} hops from 1 you are on ${last.verdict.left}, not back on 1. ${hits.length < 3 ? "Ask the quantum computer again, then fit the comb to every answer." : "Try another comb that fits every answer."}`;
    if (last?.verdict.is === "odd") return `The period is ${last.verdict.period}. It is odd, so it can’t be halved. Multiply by another number.`;
    if (last?.verdict.is === "mirror") return `The period is right, but halfway round you get ${n - 1}, which gives nothing away. Multiply by another number.`;
    if (home) return `Back on 1 after ${trail.length - 1} hops. Set the period to ${trail.length - 1} and try it, or see what the quantum computer says.`;
    if (!hits.length) return trail.length > 1 ? "Keep hopping, or ask the quantum computer, which takes every hop at once." : `Multiplying by ${a} goes round the dial in a loop. How many hops is it, all the way back to 1?`;
    const fits = hits.filter((c) => onTooth(c, t, guess)).length;
    if (hits.every((c) => c === 0)) return "It answered 0, which fits every comb and tells you nothing. Ask again.";
    if (fits < hits.length) return "Slide the period until every answer hangs under a tooth.";
    return hits.length < 3 ? "The comb fits. Other combs may fit too, so ask again to be surer, or try it." : "The comb fits every answer. Try this period on the lock.";
}

type Place = "lock" | "dial" | "answers";
interface Now { hops: number; runs: number; guess: number; tries: number }
const TOUR: { about: Place; press?: string; title: string; text: string; task?: string; did?: string; done?: (now: Now, then: Now) => boolean }[] = [
    { about: "dial", title: "Go round the dial", text: "The marker starts on 1. Each hop multiplies by the copper number, and the count starts over whenever it passes the number on the lock.", press: "[data-tour=hop]", task: "Press Hop.", did: "Follow the line. After a few hops it comes back to 1.", done: (now, then) => now.hops !== then.hops },
    { about: "answers", title: "Ask the quantum computer", text: "It takes every hop at once. What you get back is a single number, close to one of several evenly spaced peaks.", press: "[data-tour=ask]", task: "Press Ask the quantum computer.", did: "One more answer. A few of them show the spacing.", done: (now, then) => now.runs > then.runs },
    { about: "answers", title: "Fit the comb", text: "The blue comb has as many teeth as the period you guess. With the right one, every answer hangs under a tooth.", press: "[data-tour=comb] input", task: "Slide the period.", did: "Answers under a tooth turn gold.", done: (now, then) => now.guess !== then.guess },
    { about: "answers", title: "Try it on the lock", text: "If the period is right, the lock works out two numbers beside the halfway point, and they give up the factors. Some numbers lead nowhere. Then pick another.", press: "[data-tour=try]", task: "Press Try this period.", did: "Your notes explain what happened.", done: (now, then) => now.tries > then.tries },
];

export default function ShorTool() {
    const play = useShor();
    const { n, a, open, factors, runs, hits, trail, guess, tried, home } = play;
    const [picked, setPicked] = useState(false);
    const [every, setEvery] = useState(false);
    const [theory, setTheory] = useState(false);
    const reader = useRef<HTMLButtonElement>(null);

    const now: Now = { hops: trail.length, runs, guess, tries: tried.length };
    const [tour, setTour] = useState<(Now & { stop: number; did: boolean }) | null>(null);
    const stop = tour && TOUR[tour.stop];
    if (tour && !tour.did && stop?.done?.(now, tour)) setTour({ ...tour, did: true });
    const lead = (at: number) => { setPicked(true); setTheory(false); setTour({ ...now, stop: at, did: false }); };
    const lit = (about: string) => (stop?.about === about ? "guided" : "");
    const start = (next: number) => { play.pick(next); setEvery(false); setPicked(true); };
    const following = LOCKS[LOCKS.indexOf(n) + 1];

    // Bring the news into view on a phone, where the lock may have scrolled away
    const stage = useRef<HTMLDivElement>(null);
    useEffect(() => { if (open && window.innerWidth < 1024) stage.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [open]);

    const small = "flex h-11 shrink-0 items-center gap-2 rounded-lg bg-sunken px-3.5 text-base font-medium transition-colors enabled:hover:bg-line disabled:opacity-40";
    const top = "flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base hover:bg-sunken aria-pressed:bg-tint aria-pressed:text-action md:px-3";

    return (
        <div data-window className="shor flex h-dvh flex-col bg-bg">
            <ToolBar name="Break a key (Shor)" short="Shor">
                {picked && <button ref={reader} aria-pressed={theory} aria-label="Theory" title="Theory" onClick={() => setTheory(!theory)} className={top}><BookOpen size={18} aria-hidden="true" /><span className="max-md:hidden">Theory</span></button>}
                <button aria-pressed={!!tour} aria-label="Tour" title="Tour" onClick={() => (tour ? setTour(null) : lead(0))} className={top}><Signpost size={18} aria-hidden="true" /><span className="max-md:hidden">Tour</span></button>
                {picked && <button onClick={play.again} aria-label="Start again" title="Start again" className={top}><RotateCcw size={18} aria-hidden="true" /><span className="max-md:hidden">Start again</span></button>}
                <span className="max-md:hidden"><ThemeSwitch /></span><span className="md:hidden"><ThemeSwitch compact /></span>
            </ToolBar>
            {!picked ? <main className="flex min-h-0 flex-1 flex-col"><Choose best={bests()} onPick={start} /></main> : (
                <main className="flex min-h-0 flex-1 flex-col max-lg:overflow-y-auto lg:flex-row">
                    <div ref={stage} className="flex min-w-0 flex-col max-lg:shrink-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        {tour && stop && <Tour press={stop.press ? [stop.press] : undefined} keep="[data-dial], [data-answers]" at={tour.stop} count={TOUR.length} title={stop.title} task={stop.task} did={tour.did ? stop.did : undefined} onGo={lead} onClose={() => setTour(null)}>{stop.text}</Tour>}
                        <div data-dial className={`relative flex shrink-0 justify-center px-4 py-3 lg:min-h-64 lg:flex-1 lg:shrink ${lit("dial")}`}>
                            <Lock play={play} onBase={play.base} className="h-[min(24rem,46dvh)] w-full max-w-xl touch-pan-y select-none lg:h-full" />
                            <p className="pointer-events-none absolute left-3 top-3 rounded-lg bg-surface/90 px-3 py-2 text-base shadow-sm"><b className="font-semibold tabular-nums">{runs}</b> <span className="text-muted">quantum {runs === 1 ? "run" : "runs"}</span></p>
                        </div>
                        <div data-answers className={`shrink-0 border-t bg-surface px-4 py-3 md:px-6 ${lit("answers")}`}>
                            {open && <p role="status" className="mb-1.5 flex items-center gap-2 text-lg font-semibold"><LockOpen size={20} aria-hidden="true" className="shrink-0 text-excited-ink" />{open === "luck" ? "A lucky pick" : runs ? `Open, in ${runs} quantum ${runs === 1 ? "run" : "runs"}` : "Open"}: {n} = {factors!.join(" × ")}</p>}
                            <p aria-live="polite" className="min-h-12 text-base leading-6 xl:min-h-6">{says(play)}</p>
                            <div className="mb-3 mt-2.5 flex flex-wrap items-center gap-2">
                                {open ? <>
                                    {open === "luck" ? <button onClick={() => play.again()} className="btn btn-primary !min-h-11">Do it the quantum way</button>
                                        : following ? <button onClick={() => start(following)} className="btn btn-primary !min-h-11">Next lock: {following}</button> : <button onClick={() => setPicked(false)} className="btn btn-primary !min-h-11">Pick another lock</button>}
                                    {open !== "luck" && <button onClick={play.again} className={small}><RotateCcw size={17} aria-hidden="true" />Play again</button>}
                                </> : <>
                                    <button data-tour="ask" onClick={play.ask} className="btn btn-primary !min-h-11"><Sparkles size={18} aria-hidden="true" />Ask the quantum computer</button>
                                    <button data-tour="hop" onClick={play.hop} aria-label={home ? "Hop round again" : `Hop: multiply by ${a}`} className={small}><Footprints size={18} aria-hidden="true" />Hop</button>
                                    <button data-tour="try" onClick={play.attempt} disabled={!!play.last} className={small}><KeyRound size={18} aria-hidden="true" />Try this period</button>
                                </>}
                                {play.odds && <button aria-pressed={every} onClick={() => setEvery(!every)} className={small}>{every ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}{every ? "Hide the chances" : "Show the chances"}</button>}
                            </div>
                            {(open !== "luck" || hits.length > 0) && <Answers play={play} every={every} />}
                        </div>
                    </div>
                    {theory && <Theory n={n} a={a} onClose={() => { setTheory(false); reader.current?.focus(); }} />}
                    <aside className={`${theory ? "lg:hidden" : ""} shrink-0 bg-surface max-lg:border-t lg:w-104 lg:overflow-y-auto lg:border-l`}>
                        <Side play={play} lit={lit} onLeave={() => { setPicked(false); setTour(null); }} />
                    </aside>
                </main>
            )}
        </div>
    );
}
