import { Check, X } from "lucide-react";
import Ket from "../common/Ket";
import Slide from "../common/Slide";
import { bits, clock, expected, peaks, PERIODS, type Input, type Kind, type State } from "../../lib/qft";
import { percent } from "./look";
import { SIZE, type Puzzle } from "./puzzle";

const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;
const B = ({ children }: { children: React.ReactNode }) => <b className="font-semibold text-ink">{children}</b>;
const Say = ({ children }: { children: React.ReactNode }) => <p className="text-base text-muted">{children}</p>;
const Figure = ({ big, children }: { big: string; children: React.ReactNode }) => <p className="mt-4 flex items-baseline gap-3"><b className="font-display text-4xl font-medium tabular-nums tracking-tight">{big}</b><span className="text-base text-muted">{children}</span></p>;

function Row<T extends string | number>({ name, value, options, onPick }: { name: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-base">{name}</span>
            <Slide current={String(value)} role="group" aria-label={name} pill={pill} className="flex rounded-lg bg-sunken p-0.5">
                {options.map(([o, label]) => <button key={o} aria-pressed={value === o} onClick={() => onPick(o)} className={`h-9 min-w-10 px-3 text-base max-lg:h-10 ${value === o ? "font-medium" : "text-muted hover:text-ink"}`}>{label}</button>)}
            </Slide>
        </div>
    );
}
const Range = ({ name, value, max, step = 1, says, onChange }: { name: string; value: number; max: number; step?: number; says?: string; onChange: (v: number) => void }) => (
    <label className="flex items-center gap-3 text-base"><span className="shrink-0">{name}</span><input type="range" className="range min-w-0 flex-1" min={0} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={says} /><span className="w-8 text-right tabular-nums">{value}</span></label>
);

const KINDS: [Kind, string, string][] = [["wave", "A wave", "Arrows that turn steadily"], ["number", "One number", "A single arrow"], ["repeat", "A pattern", "The same thing again and again"], ["own", "Your own", "Switch positions on and off"]];

export function WavePanel({ input, onInput, lit }: { input: Input; onInput: (change: Partial<Input>) => void; lit: string }) {
    const size = 2 ** input.qubits;
    return (
        <>
            <Say>{input.qubits} qubits hold {size} numbers at once, one for each position from 0 to {size - 1}. Each is an <B>arrow</B>: its length gives the chance, and its direction is the <B>phase</B>, which measuring never shows.</Say>
            <div role="group" aria-label="What goes in" className={`mt-4 grid grid-cols-2 gap-2 rounded-xl ${lit}`}>
                {KINDS.map(([kind, name, note]) => <button key={kind} aria-pressed={input.kind === kind} onClick={() => onInput({ kind })} className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${input.kind === kind ? "border-action bg-tint" : "hover:border-action"}`}><b className={`block text-base font-semibold ${input.kind === kind ? "text-action" : ""}`}>{name}</b><span className="block text-sm leading-5 text-muted">{note}</span></button>)}
            </div>
            <div className="mt-4 space-y-2">
                {input.kind === "wave" && <Range name="Turns" value={input.turns} max={size - 1} step={0.5} says={`${input.turns} turns`} onChange={(turns) => onInput({ turns })} />}
                {input.kind === "number" && <Range name="Number" value={input.value} max={size - 1} onChange={(value) => onInput({ value })} />}
                {input.kind === "repeat" && <>
                    <Row name="Repeats every" value={input.every} options={(size === 8 ? [2, 3, 4] : PERIODS).map((p) => [p, String(p)])} onPick={(every) => onInput({ every, from: input.from % every })} />
                    <Range name="Starts at" value={input.from} max={input.every - 1} onChange={(from) => onInput({ from })} />
                </>}
                {input.kind === "own" && (
                    <div role="group" aria-label="Positions that are on" className="grid grid-cols-8 gap-1.5">
                        {Array.from({ length: size }, (_, j) => { const on = input.own.includes(j); return <button key={j} aria-pressed={on} disabled={on && input.own.length === 1} onClick={() => onInput({ own: on ? input.own.filter((x) => x !== j) : [...input.own, j] })} className={`h-10 rounded-md text-base tabular-nums transition-colors ${on ? "bg-action font-semibold text-on-action" : "bg-sunken hover:bg-line"}`}>{j}</button>; })}
                    </div>
                )}
                <Row<3 | 4> name="Qubits" value={input.qubits} options={[[3, "3"], [4, "4"]]} onPick={(qubits) => onInput({ qubits })} />
            </div>
            <p className="mt-4 text-base text-muted">{{
                wave: input.turns % 1 ? "Half a turn left over: this rhythm falls between two answers. See how the transform copes with it." : input.turns > size / 2 ? `With only ${size} positions, ${input.turns} turns look just like ${size - input.turns} the other way. The transform keeps to the first name.` : "The rhythm is hidden in the directions. The Fourier transform brings it out as a number.",
                number: "The transform turns one number into a wave. Bigger numbers make faster waves.",
                repeat: "The transform of a repeating pattern peaks at evenly spaced answers. Finding that spacing is how Shor’s algorithm breaks codes.",
                own: "Any set of positions works. Try neighbours, then try positions that are evenly spaced.",
            }[input.kind]}</p>
        </>
    );
}

export function TwistPanel({ k, size, share, p, still }: { k: number; size: number; share: number; p: number; still: boolean }) {
    const step = 360 / size;
    return (
        <>
            <Say>Answer k of the transform asks one question: <B>does the input turn k times?</B> To find out, twist the rod k turns the other way and add up all the arrows.</Say>
            <Figure big={still ? percent(p) : "…"}>is the chance of answer {k}</Figure>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`The arrows reach ${Math.round(share * 100)}% of the way`}><span className="block h-full rounded-full bg-excited" style={{ width: `${share * 100}%` }} /></div>
            <p className="mt-1.5 text-sm text-muted">How far the sum reaches, compared with all the arrows in line</p>
            <div className="mt-4 rounded-xl border p-3.5 text-base">
                <b className="font-semibold">Twist {k}</b>
                <p className="mt-1 text-muted">{k ? <>Each arrow turns {Number((step * k).toFixed(1))}° more than the one before it: position 1 by {Number((step * k).toFixed(1))}°, position 2 by {Number((step * k * 2).toFixed(1))}°, and so on.</> : "No twist at all. The arrows only line up if they already pointed the same way."}</p>
            </div>
            <ul className="mt-4 space-y-2 text-base text-muted">
                <li><B>Right twist:</B> the corkscrew goes straight, and the arrows add up to a long one.</li>
                <li><B>Wrong twist:</B> they point every way and cancel. That is <B>interference</B>.</li>
            </ul>
        </>
    );
}

const Clock = ({ state, q }: { state: State; q: number }) => {
    const { one, sure, angle, pure } = clock(state, q);
    const [x, y] = [-Math.sin(angle) * 34 * sure, -Math.cos(angle) * 34 * sure];
    return (
        <li className="flex min-w-0 flex-1 flex-col items-center text-center">
            <svg viewBox="-44 -44 88 88" className="w-full max-w-22" fill="none" role="img" aria-label={`Qubit ${q}: ${pure ? sure > 0.5 ? `points to ${Math.round(((angle * 180) / Math.PI + 360) % 360)} degrees` : `is ${one > 0.5 ? 1 : 0}` : "is tied to the others"}`}>
                <circle r="38" className="fill-sunken stroke-wire" strokeWidth="1.5" strokeDasharray={pure ? undefined : "4 5"} />
                {[0, 90, 180, 270].map((t) => <path key={t} transform={`rotate(${t})`} d="M0-38V-32" className="stroke-wire" strokeWidth="2" />)}
                {sure > 0.05 ? <path d={`M0 0L${x} ${y}`} className="stroke-action" strokeWidth="5" strokeLinecap="round" /> : pure && <text textAnchor="middle" dominantBaseline="central" fontSize="26" className="fill-ink font-semibold">{one > 0.5 ? 1 : 0}</text>}
                {sure > 0.05 && <circle r="4" className="fill-ink" />}
            </svg>
            <span className="mt-1 text-sm text-muted">q{q}{!pure && <span className="block">tied</span>}</span>
        </li>
    );
};
export function GatesPanel({ input, state, done, count, onNumber }: { input: Input; state: State; done: boolean; count: number; onNumber: (value: number) => void }) {
    const single = input.kind === "number";
    const size = 2 ** input.qubits;
    return (
        <>
            <Say>Trying every twist on paper takes {size} × {size} = {size * size} turns of an arrow. A quantum computer does all of it with <B>{count} gates</B>, because each gate works on every arrow at once.</Say>
            <ul className="mt-3 space-y-2 text-base text-muted">
                <li><span className="mr-1.5 inline-flex size-6 items-center justify-center rounded bg-action align-middle text-sm font-semibold text-on-action">H</span>mixes pairs of arrows: adds them, and takes them away.</li>
                <li><svg viewBox="0 0 24 24" className="mr-1.5 inline size-6 align-middle" aria-hidden="true"><path d="M12 5V19" className="stroke-phase" strokeWidth="2" /><circle cx="12" cy="5" r="4" className="fill-phase" /><circle cx="12" cy="19" r="4" className="fill-phase" /></svg>turns the arrows where both its qubits are 1.</li>
            </ul>
            <h3 className="mt-5 font-sans text-base font-semibold tracking-normal">Each qubit is a clock hand</h3>
            <ul className="mt-2 flex justify-center gap-2">{Array.from({ length: input.qubits }, (_, i) => <Clock key={i} state={state} q={input.qubits - 1 - i} />)}</ul>
            {single ? (
                <>
                    <div className="mt-2"><Range name="Number in" value={input.value} max={size - 1} onChange={onNumber} /></div>
                    <Say>{done ? <>Move the slider. q0 is the slow hand, and every qubit after it turns <B>twice as fast</B>, so together they spell out the number.</> : "Run the circuit to the end, then change the number and watch the hands."}</Say>
                </>
            ) : (
                <>
                    <p className="mt-2 text-base text-muted">This is clearest with a single number going in. Other inputs can leave the qubits entangled, and then none of them has a direction of its own.</p>
                    <button onClick={() => onNumber(input.value)} className="btn btn-quiet mt-3 !min-h-11 w-full text-base">Put in one number</button>
                </>
            )}
        </>
    );
}

export function MeasurePanel({ output, shots, input }: { output: State; shots: number; input: Input }) {
    const best = peaks(output);
    const flat = best.length > output.length / 2;
    return (
        <>
            <Say>The transform is done, but you can’t read the arrows. Each measurement gives <B>one number</B>, and the state is gone. To see more, prepare it again and repeat.</Say>
            <Figure big={shots.toLocaleString("en")}>{shots === 1 ? "measurement" : "measurements"} so far</Figure>
            <h3 className="mt-4 font-sans text-base font-semibold tracking-normal">{flat ? "What to expect" : best.length > 1 ? "Likeliest answers" : "Likeliest answer"}</h3>
            {flat ? <p className="mt-1 text-base text-muted">Every answer has about the same chance. The information is in the directions, so measuring here throws it away. Later gates have to use it first.</p> : (
                <ul className="mt-1.5 divide-y border-y text-base">
                    {best.slice(0, 5).map(({ k, p }) => <li key={k} className="flex items-center justify-between py-2"><span className="flex items-baseline gap-3"><b className="w-5 font-semibold tabular-nums">{k}</b><span className="text-muted"><Ket>{bits(k, input.qubits)}</Ket></span></span><span className="tabular-nums">{percent(p)}</span></li>)}
                </ul>
            )}
            <p className="mt-4 text-base text-muted">{input.kind === "wave" && input.turns % 1 ? `The rhythm of ${input.turns} turns lies between two answers, so the nearest ones share most of the chance. More qubits would pin it down.` : input.kind === "wave" ? "One measurement is enough here: a clean rhythm always gives its own number." : input.kind === "repeat" ? "The answers are evenly spaced. The spacing tells you the period, wherever the pattern starts." : "Dashed bars show the exact chances. The more you measure, the closer you get to them."}</p>
        </>
    );
}

export function PuzzlePanel({ puzzle, onGuess }: { puzzle: Puzzle; onGuess: (every: number) => void }) {
    const shots = puzzle.counts.reduce((a, b) => a + b, 0);
    const missed = puzzle.wrong.at(-1);
    const list = (every: number) => [...new Set(expected(SIZE, every))].join(", ").replace(/, (\d+)$/, " and $1");
    return (
        <>
            <Say>A pattern is hidden on 16 positions. It repeats, but you don’t know how often, and it <B>starts somewhere else every time</B>, so looking at it directly wouldn’t help. Measure its transform instead.</Say>
            <h3 className="mt-5 font-sans text-base font-semibold tracking-normal">It repeats every</h3>
            <div role="group" aria-label="Your answer" className="mt-2 grid grid-cols-5 gap-2">
                {PERIODS.map((p) => { const no = puzzle.wrong.includes(p); const yes = puzzle.solved && p === puzzle.every; return <button key={p} disabled={shots < 3 || no || puzzle.solved} onClick={() => onGuess(p)} aria-label={`${p} positions${no ? ", wrong" : yes ? ", right" : ""}`} className={`flex h-12 items-center justify-center gap-1 rounded-xl border text-lg font-semibold tabular-nums transition-colors ${yes ? "border-action bg-action text-on-action" : no ? "text-danger opacity-60" : "enabled:hover:border-action enabled:hover:bg-tint disabled:opacity-40"}`}>{p}{yes ? <Check size={17} aria-hidden="true" /> : no && <X size={15} aria-hidden="true" />}</button>; })}
            </div>
            <div role="status" className={`mt-4 rounded-xl p-3.5 text-base ${puzzle.solved ? "bg-tint" : "bg-sunken"}`}>
                {puzzle.solved ? <><b className="font-semibold">Right, with {shots} measurements.</b> The peaks are 16 ÷ {puzzle.every}{16 % puzzle.every ? ` ≈ ${(16 / puzzle.every).toFixed(1)}` : ` = ${16 / puzzle.every}`} apart. {puzzle.won > 1 && `That makes ${puzzle.won} solved.`}</>
                    : missed ? <><b className="font-semibold">Not {missed}.</b> That would pile up at {list(missed)}. Compare it with your bars.</>
                        : shots < 3 ? "Measure at least three times first." : <><b className="font-semibold">Look at the spacing.</b> The peaks are 16 ÷ the period apart, and the first is always at 0.</>}
            </div>
            <p className="mt-4 text-base text-muted">Shor’s algorithm factors big numbers just like this. It turns factoring into finding a hidden period, and the Fourier transform reads the period off.</p>
        </>
    );
}
