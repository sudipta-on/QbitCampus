import type { Noise } from "../../lib/engine";

// Sliders are logarithmic: times from 1 to 500 microseconds, errors from 0.01% to 20% with 0 at the start
const toSlider = (us: number) => Math.round((Math.log(us) / Math.log(500)) * 100);
const fromSlider = (x: number) => { const us = 500 ** (x / 100); return us < 10 ? Math.round(us * 10) / 10 : Math.round(us); };
const SPAN = Math.log(2000);
const toError = (x: number) => (x ? Number((0.0001 * Math.exp((SPAN * (x - 1)) / 99)).toPrecision(2)) : 0);
const fromError = (e: number) => (e ? Math.round(1 + (99 * Math.log(e / 0.0001)) / SPAN) : 0);

interface Props { noise: Noise; onNoise: (n: Noise) => void }
const slider = "range w-full min-w-10 max-w-32";
const row = "flex min-h-11 min-w-36 flex-1 items-center gap-2 text-base";

/** How good the pretend qubits are: how long they last, and how often a gate goes wrong */
export default function NoiseControls({ noise, onNoise }: Props) {
    const time = (key: "t1" | "t2", name: string, says: string) => (
        <label className={row} title={`${name}: ${says}`}>
            <span className="shrink-0 font-medium">{name}</span>
            <input type="range" className={slider} min={0} max={100} value={toSlider(noise[key])} aria-label={`${name}, ${says}`} aria-valuetext={`${noise[key]} microseconds`}
                onChange={(e) => {
                    const us = fromSlider(Number(e.target.value));
                    // Phase can't outlive twice the energy: T2 is at most 2 × T1
                    onNoise(key === "t1" ? { ...noise, t1: us, t2: Math.min(noise.t2, 2 * us) } : { ...noise, t1: Math.max(noise.t1, us / 2), t2: us });
                }}
            />
            <span className="w-13 shrink-0 tabular-nums text-muted">{noise[key]} µs</span>
        </label>
    );
    const percent = `${Number((noise.error * 100).toPrecision(2))}%`;
    return (
        <div className="flex min-w-0 flex-[1_1_33rem] flex-wrap items-center gap-x-4 px-4 max-lg:min-w-full">
            {time("t1", "T1", "how long a 1 lasts")}{time("t2", "T2", "how long the phase lasts")}
            <label className={`${row} min-w-48`} title="How often a one-qubit gate goes wrong. Good chips manage about 0.02%">
                <span className="shrink-0 whitespace-nowrap font-medium">Gate error</span>
                <input type="range" className={slider} min={0} max={100} value={fromError(noise.error)} aria-label="Gate error, how often a one-qubit gate goes wrong" aria-valuetext={percent} onChange={(e) => onNoise({ ...noise, error: toError(Number(e.target.value)) })} />
                <span className="w-13 shrink-0 tabular-nums text-muted">{percent}</span>
            </label>
        </div>
    );
}
