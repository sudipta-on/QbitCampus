import { Pause, Play, StepBack, StepForward } from "lucide-react";

interface Props { step: number; depth: number; playing: boolean; onPlay: () => void; onStep: (step: number) => void }

/** Goes through the circuit: one step at a time, on its own, or straight to any step. */
export default function Playhead({ step, depth, playing, onPlay, onStep }: Props) {
    // Kept focusable at either end, so the keyboard doesn't lose its place there
    const move = (by: 1 | -1, name: string, key: string, Icon: typeof StepBack) => {
        const ends = step + by < 0 || step + by > depth;
        return (
            <button onClick={() => { if (!ends) onStep(step + by); }} aria-disabled={ends} aria-label={name} title={`${name} (${key})`} className="flex size-10 shrink-0 items-center justify-center rounded-full transition-[scale,background-color] aria-disabled:cursor-default aria-disabled:opacity-35 not-aria-disabled:hover:bg-sunken not-aria-disabled:active:scale-90">
                <Icon size={19} aria-hidden="true" />
            </button>
        );
    };
    return (
        <div className="flex min-w-72 flex-1 items-center gap-3 px-3 py-1">
            <div role="group" aria-label="Steps" className="-ml-1 flex shrink-0 items-center gap-0.5">
                {move(-1, "One step back", ",", StepBack)}
                <button onClick={onPlay} disabled={!depth} aria-label={playing ? "Pause" : "Play through the circuit"} title={playing ? "Pause" : "Play through the circuit"} className="flex size-10 shrink-0 items-center justify-center rounded-full bg-action text-on-action transition-[scale,background-color] hover:bg-action-hover active:scale-90 disabled:opacity-40">
                    {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                </button>
                {move(1, "One step forward", ".", StepForward)}
            </div>
            <input type="range" className="range min-w-10 flex-1" min={0} max={depth} value={step} disabled={!depth} onChange={(e) => onStep(Number(e.target.value))} aria-label="Step through the circuit" />
            <span className={`${depth > 9 ? "w-26" : "w-21"} shrink-0 whitespace-nowrap text-right text-base tabular-nums text-muted max-[379px]:w-15`} aria-live={playing ? "off" : "polite"}>{step === 0 ? "Start" : <><span className="max-[379px]:sr-only">Step </span>{step} of {depth}</>}</span>
        </div>
    );
}
