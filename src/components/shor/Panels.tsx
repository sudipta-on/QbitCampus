import { useState } from "react";
import { ArrowLeft, ArrowRight, Dices, Minus, Plus } from "lucide-react";
import { fraction, gcd, MOST, onTooth, refuse } from "../../lib/shor";
import Lock from "./Lock";
import { LOCKS, type Bests, type Play, type Tried } from "./useShor";

const HOW: Record<number, string> = { 15: "The first number a quantum computer split, in 2001.", 21: "Longer loops, and a few numbers that lead nowhere.", 35: "The dial fills up. Walking round it gets slow.", 77: "Loops of up to 30 hops. You’ll want help." };

/** The first thing shown: which number to break */
export function Choose({ best, onPick }: { best: Bests; onPick: (n: number) => void }) {
    const [own, setOwn] = useState("");
    const [told, setTold] = useState<string | null>(null);
    const go = (e: React.FormEvent) => { e.preventDefault(); const n = Number(own); const no = own.trim() ? refuse(n) : "Type a number first."; if (no) setTold(no); else onPick(n); };
    return (
        <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-6xl px-4 py-8 md:px-8 lg:py-12">
                <h2 className="text-3xl md:text-4xl">Which lock do you want to break?</h2>
                <p className="mt-3 max-w-2xl text-base text-muted md:text-lg">Each lock is two primes multiplied together. Find them and it opens. The locks on the internet work the same way, with numbers of 617 digits.</p>
                <ul className="mt-7 grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4">
                    {LOCKS.map((n) => (
                        <li key={n}>
                            <button onClick={() => onPick(n)} aria-label={`Break ${n}`} className="group flex h-full w-full flex-col rounded-2xl border bg-surface p-3 text-left transition-colors hover:border-action md:p-5">
                                <Lock play={{ n, a: -1, trail: [1], open: null, factors: null }} className="mx-auto w-full max-w-48" />
                                <span className="mt-3 text-base text-muted">{HOW[n]}</span>
                                <span className="mt-auto flex flex-wrap items-center justify-between gap-x-3 pt-4 text-base"><span className="flex items-center gap-1.5 font-semibold text-action">Start <ArrowRight size={18} aria-hidden="true" className="transition-transform group-hover:translate-x-1" /></span>{best[n] && <span className="text-sm text-muted">Your best: {best[n]} {best[n] === 1 ? "run" : "runs"}</span>}</span>
                            </button>
                        </li>
                    ))}
                </ul>
                <form onSubmit={go} className="mt-7 flex flex-wrap items-center gap-3">
                    <label htmlFor="own-lock" className="text-base">Or a number of your own</label>
                    <input id="own-lock" inputMode="numeric" autoComplete="off" value={own} maxLength={4} placeholder={`15 to ${MOST}`} onChange={(e) => { setOwn(e.target.value.replace(/\D/g, "")); setTold(null); }} aria-describedby="own-note" className="h-11 w-32 rounded-lg border bg-surface px-3 text-base tabular-nums outline-none placeholder:text-muted focus:border-action" />
                    <button className="btn btn-quiet !min-h-11">Make the lock</button>
                    <p id="own-note" role="status" className="w-full text-base text-muted">{told}</p>
                </form>
            </div>
        </div>
    );
}

const Power = ({ a, k }: { a: number; k: number | string }) => <>{a}<sup>{k}</sup></>;

/** What came of a period that was tried, with the sum that shows it */
function Outcome({ a, n, tried: { guess, verdict } }: { a: number; n: number; tried: Tried }) {
    if (verdict.is === "wrong") return <><b><Power a={a} k={guess} /></b> leaves {verdict.left}, not 1. The loop isn’t {guess} long.</>;
    if (verdict.is === "odd") return <>The loop is <b>{verdict.period}</b> long, but an odd number can’t be halved. {a} doesn’t open this lock.</>;
    if (verdict.is === "mirror") return <>The loop is <b>{verdict.period}</b> long, but halfway round sits {n - 1}, which only gives back {n} itself. {a} doesn’t open this lock.</>;
    const { period, root, factors: [p, q] } = verdict;
    return (
        <>The loop is <b>{period}</b> long. Halfway round, <Power a={a} k={period / 2} /> leaves {root}. Its neighbours share a factor with {n}:
            <span className="mt-1.5 block tabular-nums text-ink">gcd({root} − 1, {n}) = <b>{gcd(root - 1, n)}</b><br />gcd({root} + 1, {n}) = <b>{gcd(root + 1, n)}</b></span>
            <span className="mt-1.5 block">{p} × {q} = {n}.</span></>
    );
}

export function Side({ play, lit, onLeave }: { play: Play; lit: (about: string) => string; onLeave: () => void }) {
    const { n, a, open, trail, hits, t, tried, shared, guess, base } = play;
    const [hint, setHint] = useState(false);
    const step = "flex size-11 shrink-0 items-center justify-center rounded-lg bg-sunken transition-colors enabled:hover:bg-line disabled:opacity-40";
    const roll = () => { let next = a; while (next === a) next = 2 + Math.floor(Math.random() * (n - 3)); base(next); };
    const heading = "font-sans text-base font-semibold tracking-normal";
    return (
        <>
            <div role="group" aria-label="The lock" className={`p-4 md:p-5 ${lit("lock")}`}>
                <button onClick={onLeave} className="-ml-2 mb-1 flex h-10 items-center gap-1.5 rounded-md px-2 text-base text-muted hover:bg-sunken hover:text-ink"><ArrowLeft size={17} aria-hidden="true" /> All locks</button>
                <h2 className="text-xl leading-snug">Which two numbers make {n}?</h2>
                <p className="mt-1.5 text-base text-muted">Start at 1 and keep multiplying by a number you pick, going round the dial whenever you pass {n}. Sooner or later you land on 1 again. The length of that loop gives the factors away.</p>
                <h3 className={`mt-4 ${heading}`}>Multiply by</h3>
                <div className="mt-1.5 flex items-center gap-2">
                    <button aria-label="Multiply by one less" disabled={a <= 2} onClick={() => base(a - 1)} className={step}><Minus size={18} /></button>
                    <output aria-live="polite" className="min-w-14 text-center text-2xl font-semibold tabular-nums text-phase">{a}</output>
                    <button aria-label="Multiply by one more" disabled={a >= n - 2} onClick={() => base(a + 1)} className={step}><Plus size={18} /></button>
                    <button onClick={roll} className="ml-1 flex h-11 items-center gap-2 rounded-lg bg-sunken px-3.5 text-base font-medium transition-colors hover:bg-line"><Dices size={18} aria-hidden="true" />Surprise me</button>
                </div>
                <p className="mt-2 text-sm text-muted">Or tap a number on the dial.</p>
                {trail.length > 1 && <p className="mt-3 break-words text-base tabular-nums text-muted">{trail.slice(-9).length < trail.length && "… "}{trail.slice(-9).join(" → ")} <span className="whitespace-nowrap">({trail.length - 1} {trail.length === 2 ? "hop" : "hops"})</span></p>}
            </div>
            {(hits.length > 0 || tried.length > 0) && shared === 1 && (
                <div role="group" aria-label="Notes" className="border-t p-4 md:p-5">
                    {tried.length > 0 && <><h3 className={heading}>Periods you tried</h3><ol className="mt-1.5 space-y-2 text-base text-muted [&_b]:font-semibold [&_b]:text-ink">{tried.slice(-4).reverse().map((x, i) => <li key={tried.length - i}><Outcome a={a} n={n} tried={x} /></li>)}</ol></>}
                    {hits.length > 0 && (
                        <>
                            <div className={`flex items-center justify-between gap-3 ${tried.length ? "mt-4" : ""}`}><h3 className={heading}>Answers so far</h3><button aria-pressed={hint} onClick={() => setHint(!hint)} className="h-10 rounded-md px-2 text-base font-medium text-action hover:underline">{hint ? "Hide the fractions" : "Show the fractions"}</button></div>
                            {hint && <p className="mb-1.5 text-base text-muted">Each answer is close to a fraction of {(2 ** t).toLocaleString("en")}. The period is a number that all the bottoms divide.</p>}
                            <ul className="flex flex-wrap gap-1.5">
                                {hits.slice(-24).map((c, i) => { const [p, q] = fraction(c, t, n); return <li key={i} className={`rounded-md border px-2 py-0.5 text-base tabular-nums ${onTooth(c, t, guess) ? "border-excited bg-excited/12" : ""}`}>{c.toLocaleString("en")}{hint && <span className="text-muted"> ≈ {q === 1 ? p : <>{p}/<b className="font-semibold text-ink">{q}</b></>}</span>}</li>; })}
                            </ul>
                        </>
                    )}
                </div>
            )}
            {!open && !hits.length && !tried.length && (
                <div className="border-t p-4 text-base md:p-5"><h3 className={heading}>Why not just walk?</h3><p className="mt-1 text-muted">On this dial you can. On a real lock the loop is so long that every computer on Earth, hopping since the Big Bang, would still be near the start. A quantum computer takes every hop at once.</p></div>
            )}
        </>
    );
}
