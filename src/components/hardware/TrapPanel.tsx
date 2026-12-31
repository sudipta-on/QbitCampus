import { useEffect, useRef } from "react";
import { Flame, Magnet, RotateCcw, Snowflake, Zap, type LucideIcon } from "lucide-react";
import { empty, fill, flip, FULL, phase, story, upNext, useTrap, world, type Switch } from "./trapping";

const SWITCHES: { id: Switch; name: string; icon: LucideIcon }[] = [
    { id: "oven", name: "Oven", icon: Flame }, { id: "ionise", name: "Ioniser", icon: Zap }, { id: "field", name: "Field", icon: Magnet }, { id: "cool", name: "Laser", icon: Snowflake },
];

/** What is happening in the trap, given the switches */
export function TrapStory() {
    return <p role="status" className="absolute inset-x-3 top-3 z-10 mx-auto w-fit max-w-md rounded-2xl bg-ink px-4 py-2.5 text-center text-base text-bg max-md:top-16 md:top-18">{story(useTrap())}</p>;
}

/** The four things that make a trap work, each with its own switch */
export function TrapControls() {
    const trap = useTrap();
    const next = upNext(trap);
    return (
            <div className="w-full rounded-2xl bg-surface p-2 shadow-sm">
                <div role="group" aria-label="Trap switches" className="grid grid-cols-2 gap-1.5 xl:grid-cols-4">
                    {SWITCHES.map(({ id, name, icon: Icon }) => (
                        <button key={id} role="switch" aria-checked={trap[id]} aria-label={id === "cool" ? "Cooling laser" : name} disabled={(id === "oven" || id === "ionise") && !trap[id] && trap.count >= FULL} onClick={() => flip(id)}
                            className={`flex h-11 items-center gap-2 rounded-xl px-3 text-left text-base font-medium transition-colors disabled:opacity-45 ${trap[id] ? "bg-tint text-action" : "bg-sunken enabled:hover:bg-line"} ${next === id ? "outline-2 outline-offset-1 outline-action" : ""}`}>
                            <Icon size={17} aria-hidden="true" className="shrink-0" /><span className="truncate">{name}</span>
                            <span aria-hidden="true" className={`ml-auto size-2.5 shrink-0 rounded-full ${trap[id] ? "bg-action" : "bg-wire"}`} />
                        </button>
                    ))}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-3 pl-2">
                    <span className="flex items-center gap-1.5" role="img" aria-label={`${trap.count} of ${FULL} ions held`}>
                        {Array.from({ length: FULL }, (_, i) => <span key={i} className={`size-3 rounded-full transition-colors ${i < trap.count ? "bg-action" : "bg-line"}`} />)}
                    </span>
                    {trap.count && !trap.own
                        ? <button onClick={empty} className="btn btn-primary !min-h-11 !px-4 text-base">Catch your own</button>
                        : <button onClick={fill} className="btn btn-quiet !min-h-11 !px-4 text-base"><RotateCcw size={16} aria-hidden="true" /> Full row</button>}
                </div>
            </div>
    );
}

const N = 8;
const RUN = Array.from({ length: 13 }, (_, i) => i / 6 - 1);
const spot = (u: number, v: number, lift: number) => [180 + (u - v) * 78, 66 + (u + v) * 25 - lift * (u * u - v * v) * 26];
const sheet = (lift: number) => Array.from({ length: N + 1 }, (_, k) => (k / N) * 2 - 1).flatMap((c) => [RUN.map((s) => spot(c, s, lift)), RUN.map((s) => spot(s, c, lift))])
    .map((line) => `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`).join("");

/** The field seen from the end of the row: a saddle that turns over before the ion can roll off it */
export function Saddle({ still }: { still: boolean }) {
    const lines = useRef<SVGPathElement>(null);
    const ball = useRef<SVGCircleElement>(null);
    const { field } = useTrap();
    useEffect(() => {
        let frame = 0;
        const draw = () => {
            const lift = still ? Number(field) : phase();
            lines.current?.setAttribute("d", sheet(lift));
            const ion = world.ions.filter((o) => !o.lost).sort((a, b) => Math.abs(a.p[0]) - Math.abs(b.p[0]))[0];
            ball.current?.setAttribute("opacity", ion ? "1" : "0");
            if (ion) {
                const [u, v] = [ion.p[1], ion.p[2]].map((x) => Math.max(-1, Math.min(1, x / 0.26)));
                const [x, y] = spot(u, v, lift);
                ball.current?.setAttribute("cx", String(x));
                ball.current?.setAttribute("cy", String(y - 8));
            }
            if (!still) frame = requestAnimationFrame(draw);
        };
        draw();
        return () => cancelAnimationFrame(frame);
    }, [still, field]);
    return (
        <svg viewBox="0 0 360 132" fill="none" className="w-full" role="img" aria-label="The trapping field, drawn as a saddle with the ion in the middle">
            <path ref={lines} stroke="var(--wire)" strokeWidth="1.5" strokeLinejoin="round" />
            <circle ref={ball} r="8" fill="var(--action)" stroke="var(--surface)" strokeWidth="2" />
        </svg>
    );
}
