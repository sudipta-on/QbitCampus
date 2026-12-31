import { Minus, Plus } from "lucide-react";
import { onTooth } from "../../lib/shor";
import type { Play } from "./useShor";

const [W, H] = [600, 118];

/** Every answer of the quantum computer on one line, with a comb to lay over them: teeth that fit give the period */
export default function Answers({ play, every }: { play: Play; /** Draw the chance of every answer */ every: boolean }) {
    const { t, hits, guess, odds, n, open, aim } = play;
    const Q = 2 ** t;
    const x = (c: number) => (c / Q) * W;
    const fits = hits.filter((c) => onTooth(c, t, guess)).length;
    const [columns, most] = odds && every ? squash(odds) : [[], 1];
    const step = "flex size-11 shrink-0 items-center justify-center rounded-lg bg-sunken transition-colors enabled:hover:bg-line disabled:opacity-40";
    return (
        <section aria-label="Answers from the quantum computer">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 className="font-sans text-base font-semibold tracking-normal">What the quantum computer answers</h2>
                <p className="text-sm tabular-nums text-muted">{hits.length ? <><b className="font-semibold text-ink">{fits} of {hits.length}</b> under a tooth</> : `A number from 0 to ${(Q - 1).toLocaleString("en")}`}</p>
            </div>
            <div className="relative mt-1.5">
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-28 w-full overflow-visible" fill="none" role="img" aria-label={`${hits.length} answers. A comb of ${guess} teeth covers ${fits} of them.`}>
                    <rect width={W} height={H} rx="4" fill="var(--sunken)" />
                    {columns.map((p, i) => p > 0.004 * most && <path key={i} d={`M${(i + 0.5) * (W / columns.length)} ${H}v${-(p / most) * (H - 34)}`} stroke="var(--wire)" strokeWidth="3" strokeOpacity="0.7" vectorEffect="non-scaling-stroke" />)}
                    {/* The comb hangs from above */}
                    <path d={`M0 7H${W}`} stroke="var(--action)" strokeWidth="6" vectorEffect="non-scaling-stroke" />
                    {Array.from({ length: guess + 1 }, (_, s) => <path key={s} d={`M${(s / guess) * W} 7V${H - 26}`} stroke="var(--action)" strokeWidth={guess > 40 ? 1 : 2} strokeOpacity="0.75" vectorEffect="non-scaling-stroke" />)}
                    <path d={`M0 ${H}H${W}`} stroke="var(--wire)" vectorEffect="non-scaling-stroke" />
                    {hits.map((c, i) => { const under = onTooth(c, t, guess); return <g key={i}><path d={`M${x(c)} ${H}V${H - 30}`} stroke={under ? "var(--excited)" : "var(--phase)"} strokeWidth="2.5" vectorEffect="non-scaling-stroke" /><path d={`M${x(c)} ${H - 32}h0.01`} stroke={under ? "var(--excited)" : "var(--phase)"} strokeWidth={i === hits.length - 1 ? 14 : 10} strokeLinecap="round" vectorEffect="non-scaling-stroke" /></g>; })}
                </svg>
                {!hits.length && <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-base text-muted"><span className="rounded bg-sunken px-2">No answers yet</span></p>}
            </div>
            <div data-tour="comb" className="mt-1 flex items-center gap-2">
                <button aria-label="One tooth fewer" disabled={!!open || guess <= 1} onClick={() => aim(guess - 1)} className={step}><Minus size={18} /></button>
                <input type="range" aria-label="Period: teeth on the comb" className="range w-full" min={1} max={n - 1} value={guess} disabled={!!open} onChange={(e) => aim(Number(e.target.value))} />
                <button aria-label="One tooth more" disabled={!!open || guess >= n - 1} onClick={() => aim(guess + 1)} className={step}><Plus size={18} /></button>
                <output className="w-24 shrink-0 text-right text-base">Period <b className="font-semibold tabular-nums">{guess}</b></output>
            </div>
        </section>
    );
}

/** The tallest chance in each of 300 columns, since a screen has no room for thousands */
function squash(odds: Float64Array): [number[], number] {
    const out = new Array<number>(300).fill(0);
    odds.forEach((p, c) => { const i = Math.floor((c / odds.length) * 300); out[i] = Math.max(out[i], p); });
    return [out, Math.max(...out)];
}
