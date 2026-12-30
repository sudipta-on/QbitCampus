import { add, long, type State } from "../../lib/qft";
import { COLORS, tip } from "./look";

const R = 50;
/** The arrows laid tip to tail. All in line, they reach the rim; pointing every way, they end up back in the middle. */
export default function Adding({ dark, state }: { dark: boolean; state: State }) {
    const c = COLORS[dark ? "dark" : "light"];
    const most = state.reduce((sum, a) => sum + long(a), 0) || 1;
    const at = (a: [number, number]) => tip((long(a) / most) * R, Math.atan2(a[1], a[0]));
    const stops = state.reduce<[number, number][]>((all, a) => { const last = all[all.length - 1]; return [...all, [last[0] + a[0], last[1] + a[1]]]; }, [[0, 0]]).map(at);
    const sum = add(state);
    const [x, y] = at(sum);
    const share = long(sum) / most;
    return (
        <figure className="pointer-events-none absolute left-3 top-3 w-21 rounded-xl border bg-surface/92 p-2 text-center shadow-sm md:w-36" role="img" aria-label={`Added tip to tail, the arrows reach ${Math.round(share * 100)}% of the way to the rim`}>
            <svg viewBox="-56 -56 112 112" className="w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <circle r={R} stroke={c.sum} strokeWidth="1.5" strokeOpacity="0.7" />
                <circle r={R} fill={c.sum} fillOpacity={0.12 * share} />
                <path d={stops.map(([a, b], i) => `${i ? "L" : "M"}${a.toFixed(2)} ${b.toFixed(2)}`).join("")} stroke={c.arrow} strokeWidth="2" />
                {stops.slice(1, -1).map(([a, b], i) => <circle key={i} cx={a} cy={b} r="1.9" fill={c.arrow} />)}
                {share > 0.02 && <path d={`M0 0L${x} ${y}`} stroke={c.sum} strokeWidth="4.5" strokeOpacity="0.85" />}
                <circle r="2.6" fill={c.metal} /><circle cx={x} cy={y} r="4.4" fill={c.sum} />
            </svg>
            <figcaption className="text-sm leading-5 text-muted max-md:hidden">Tip to tail</figcaption>
        </figure>
    );
}
