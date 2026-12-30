import { Pause, Play } from "lucide-react";
import Slide from "../common/Slide";
import { CYCLE } from "../../lib/power";
import { SPEEDS, type Clock } from "./useClock";

export function PlayClock({ clock, className = "" }: { clock: Clock; className?: string }) {
    return (
        <button onClick={clock.toggle} aria-label={clock.running ? "Pause time" : "Run time"} title={clock.running ? "Pause (T)" : "Run (T)"} className={`flex size-10 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-[scale,background-color] hover:bg-action-hover active:scale-90 ${className}`}>
            {clock.running ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" className="ml-0.5" />}
        </button>
    );
}

/** Runs, stops and sets the time that every changing gate follows */
export default function ClockBar({ clock }: { clock: Clock }) {
    return (
        <div role="group" aria-label="Time" className="flex min-w-0 flex-[1_1_22rem] items-center gap-3 px-3 py-1">
            <PlayClock clock={clock} />
            <span className="w-18 shrink-0 text-base tabular-nums"><i className="font-serif">t</i> = <b className="font-semibold">{clock.t.toFixed(2)}</b></span>
            <input type="range" className="range min-w-10 flex-1" min={0} max={CYCLE} step={0.01} value={clock.t} aria-label="Time" aria-valuetext={`${clock.t.toFixed(2)} of ${CYCLE}`} onChange={(e) => clock.seek(Number(e.target.value))} />
            <Slide current={clock.speed} role="group" aria-label="Speed" pill={<span className="absolute inset-0 rounded-md bg-surface shadow-sm" />} className="flex shrink-0 rounded-lg bg-sunken p-0.5">
                {SPEEDS.map(([id, name, seconds]) => (
                    <button key={id} aria-pressed={clock.speed === id} aria-label={`${name} speed`} title={`${seconds} seconds a cycle`} onClick={() => clock.setSpeed(id)} className={`h-9 px-2.5 text-base transition-colors max-sm:px-2 ${clock.speed === id ? "font-medium text-ink" : "text-muted hover:text-ink"}`}>{name}</button>
                ))}
            </Slide>
        </div>
    );
}
