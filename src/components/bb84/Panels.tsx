import { useState } from "react";
import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import Slide from "../common/Slide";
import { encrypt, ENOUGH, LIMIT, secret, wrong, type Basis, type Bit, type Choice, type Outcome, type Round, type Setup } from "../../lib/bb84";
import { BitMark } from "./Log";

const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;
const percent = (x: number, d = 0) => `${(x * 100).toFixed(d)}%`;

/** One thing left to chance or fixed by the learner */
function Pick<T extends string | number>({ name, value, options, onPick }: { name: string; value: T | undefined; options: T[]; onPick: (v: T | undefined) => void }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-base">{name}</span>
            <Slide current={String(value)} role="group" aria-label={name} pill={pill} className="flex rounded-lg bg-sunken p-0.5">
                {[undefined, ...options].map((o) => <button key={String(o)} aria-pressed={value === o} onClick={() => onPick(o)} className={`h-9 px-3 text-base max-lg:h-10 ${value === o ? "font-medium" : "text-muted hover:text-ink"}`}>{o ?? "Random"}</button>)}
            </Slide>
        </div>
    );
}

export function SendPanel({ setup, choice, onSetup, onChoice, lit }: { setup: Setup; choice: Choice; onSetup: (s: Setup) => void; onChoice: (c: Choice) => void; lit: string }) {
    const tapped = setup.eve > 0;
    return (
        <>
            <p className="text-base text-muted">Alice puts one bit on each photon, by the way its light swings. She picks one of two bases each time, <b className="font-semibold text-ink">+</b> or <b className="font-semibold text-ink">×</b>. Bob has to guess which.</p>
            <div className={`mt-4 rounded-xl border p-3.5 ${lit}`}>
                <div className="flex items-center justify-between gap-3">
                    <span><b className="block text-base font-semibold">Eve is listening</b><span className="text-sm text-muted">She measures photons and sends on copies</span></span>
                    <button role="switch" aria-checked={tapped} aria-label="Eve is listening" onClick={() => onSetup({ ...setup, eve: tapped ? 0 : 1 })} className="flex h-11 shrink-0 items-center"><span className={`block h-7 w-12 rounded-full p-1 transition-colors ${tapped ? "bg-danger" : "bg-wire"}`}><span className={`block size-5 rounded-full bg-surface transition-transform duration-200 ${tapped ? "translate-x-5" : ""}`} /></span></button>
                </div>
                {tapped && <label className="mt-1 flex items-center gap-3 text-base"><span className="shrink-0">Catches</span><input type="range" className="range min-w-0 flex-1" min={0.1} max={1} step={0.1} value={setup.eve} onChange={(e) => onSetup({ ...setup, eve: Number(e.target.value) })} aria-valuetext={percent(setup.eve)} /><span className="w-12 text-right tabular-nums">{percent(setup.eve)}</span></label>}
            </div>
            <label className="mt-3 flex items-center gap-3 text-base"><span className="shrink-0">Channel noise</span><input type="range" className="range min-w-0 flex-1" min={0} max={0.15} step={0.01} value={setup.noise} onChange={(e) => onSetup({ ...setup, noise: Number(e.target.value) })} aria-valuetext={percent(setup.noise)} /><span className="w-10 text-right tabular-nums">{percent(setup.noise)}</span></label>
            <h3 className="mt-4 font-sans text-base font-semibold tracking-normal">The next photons</h3>
            <div className="mt-2 space-y-2">
                <Pick<Bit> name="Alice’s bit" value={choice.bit} options={[0, 1]} onPick={(bit) => onChoice({ ...choice, bit })} />
                <Pick<Basis> name="Alice’s basis" value={choice.basis} options={["+", "×"]} onPick={(basis) => onChoice({ ...choice, basis })} />
                {tapped && <Pick<Basis> name="Eve’s basis" value={choice.eveBasis} options={["+", "×"]} onPick={(eveBasis) => onChoice({ ...choice, eveBasis })} />}
                <Pick<Basis> name="Bob’s basis" value={choice.bobBasis} options={["+", "×"]} onPick={(bobBasis) => onChoice({ ...choice, bobBasis })} />
            </div>
        </>
    );
}

const Figure = ({ big, children }: { big: string; children: React.ReactNode }) => <p className="mt-4 flex items-baseline gap-3"><b className="font-display text-4xl font-medium tabular-nums tracking-tight">{big}</b><span className="text-base text-muted">{children}</span></p>;

export function ComparePanel({ rounds, result }: { rounds: Round[]; result: Outcome }) {
    const share = rounds.length ? result.kept.length / rounds.length : 0;
    return (
        <>
            <p className="text-base text-muted">Over an open line, Alice and Bob say which <b className="font-semibold text-ink">basis</b> they used for each photon, never which bit. They keep the photons where the bases agree.</p>
            <Figure big={result.kept.length.toLocaleString("en")}>of {rounds.length.toLocaleString("en")} kept</Figure>
            <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-sunken" role="img" aria-label={`${percent(share)} kept`}><span className="bg-action transition-[width] duration-700" style={{ width: percent(share, 1) }} /></div>
            <p className="mt-3 text-base text-muted">Bob guesses right about half the time, so about half of the photons survive. In the others his answer was a coin toss, and it says nothing about Alice’s bit.</p>
        </>
    );
}

const TOP = 0.3; // end of the scale
export function CheckPanel({ result, setup }: { result: Outcome; setup: Setup }) {
    const { shown, errors, error, verdict, kept } = result;
    const caught = kept.filter((r) => r.eve);
    const known = caught.filter((r) => r.eve!.bit === r.bit).length;
    const Icon = { few: ShieldQuestion, safe: ShieldCheck, stop: ShieldAlert }[verdict];
    return (
        <>
            <p className="text-base text-muted">They read half of the kept bits out loud, chosen at random, and count the ones that differ. Those bits are no longer secret, so they are thrown away.</p>
            <Figure big={shown.size ? percent(error, 1) : "–"}>{errors} of {shown.size} differ</Figure>
            <div className="relative mt-7" role="img" aria-label={`Error rate ${percent(error, 1)}. The limit is ${percent(LIMIT)}`}>
                <div className="flex h-3 overflow-hidden rounded-full"><span className="bg-action/35" style={{ width: percent(LIMIT / TOP, 1) }} /><span className="flex-1 bg-danger/30" /></div>
                <span className="absolute -top-6 -translate-x-1/2 text-sm text-muted" style={{ left: percent(LIMIT / TOP, 1) }}>limit 11%</span>
                <span className="absolute -top-1 h-5 w-px bg-ink" style={{ left: percent(LIMIT / TOP, 1) }} />
                {shown.size > 0 && <span className={`absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface shadow-sm transition-[left] duration-700 ${verdict === "stop" ? "bg-danger" : "bg-action"}`} style={{ left: percent(Math.min(0.97, Math.max(0.03, error / TOP)), 1) }} />}
                <p className="mt-2 flex justify-between text-sm tabular-nums text-muted"><span>0%</span><span>30%</span></p>
            </div>
            <div className={`mt-3 flex gap-3 rounded-xl p-3.5 text-base ${verdict === "stop" ? "bg-danger/12" : verdict === "safe" ? "bg-tint" : "bg-sunken"}`} role="status">
                <Icon size={22} aria-hidden="true" className={`mt-0.5 shrink-0 ${verdict === "stop" ? "text-danger" : verdict === "safe" ? "text-action" : "text-muted"}`} />
                <p>{verdict === "few" ? <><b className="font-semibold">Too few to tell.</b> With {shown.size} bits compared, luck decides. Send enough photons to compare at least {ENOUGH}.</>
                    : verdict === "stop" ? <><b className="font-semibold">Stop.</b> So many errors mean somebody may know the key. They throw everything away, and nothing secret is lost.</>
                        : <><b className="font-semibold">Safe to go on.</b> {errors ? "The few errors can be corrected, and whatever Eve may have learned can be squeezed out." : "No errors: there is no sign of anyone listening."}</>}</p>
            </div>
            <p className="mt-3 text-base text-muted">
                {caught.length ? <>Behind the scenes, Eve caught {caught.length.toLocaleString("en")} of the kept photons and got {percent(known / caught.length)} of them right. Each one she catches has a 1 in 4 chance of showing up as an error.</>
                    : setup.noise ? "These errors come from the channel alone. Alice and Bob can’t tell the difference, so they blame every error on Eve." : "Measuring a photon in the wrong basis changes it. That is why Eve can’t listen without leaving errors."}
            </p>
        </>
    );
}

const Bits = ({ bits, most }: { bits: Bit[]; most: number }) => <p className="mt-2 break-all rounded-lg bg-sunken p-3 text-base leading-relaxed tracking-[0.12em]">{bits.slice(0, most).map((b, i) => <BitMark key={i} bit={b} />)}{bits.length > most && <span className="text-muted"> and {(bits.length - most).toLocaleString("en")} more</span>}</p>;

export function KeyPanel({ result }: { result: Outcome }) {
    const { rest, key, error, verdict } = result;
    if (verdict !== "safe") return <p className="text-base text-muted">{verdict === "few" ? "They have compared too few bits to trust the channel. Go back and send more photons." : "The error rate is over the limit, so there is no key. Turn Eve off or lower the noise, start again, and send new photons."}</p>;
    const fixed = rest.filter(wrong).length;
    const bars: [string, number, string][] = [["Secret half", rest.length, "bg-wire"], ["After correcting errors", Math.round(rest.length * (1 + secret(error)) / 2), "bg-action/55"], ["After squeezing", key.length, "bg-action"]];
    return (
        <>
            <p className="text-base text-muted">Two last steps turn the secret half into a key that is the same on both sides and unknown to anyone else.</p>
            <ul className="mt-4 space-y-3">
                {bars.map(([name, n, look]) => <li key={name}><span className="flex justify-between text-base"><span>{name}</span><span className="tabular-nums">{n.toLocaleString("en")} bits</span></span><span className="mt-1 block h-3 overflow-hidden rounded-full bg-sunken"><span className={`block h-full rounded-full transition-[width] duration-700 ${look}`} style={{ width: percent(n / Math.max(1, rest.length), 1) }} /></span></li>)}
            </ul>
            <p className="mt-4 text-base text-muted">{error ? <>Correcting {fixed} wrong {fixed === 1 ? "bit" : "bits"} gives a little away on the open line. Mixing the bits into a shorter key then wipes out what Eve could know. At {percent(error, 1)} errors, {percent(secret(error))} is left.</> : "No errors were found, so nothing has to be corrected or squeezed out here. A real system still keeps a safety margin, because a sample can miss something."}</p>
            <h3 className="mt-4 font-sans text-base font-semibold tracking-normal">The key</h3>
            {key.length ? <Bits bits={key} most={96} /> : <p className="mt-1 text-base text-muted">Nothing is left. Send more photons.</p>}
        </>
    );
}

const byte = (n: number) => n.toString(2).padStart(8, "0");
/** Bytes as somebody without the key would see them */
const noise = (bytes: Uint8Array) => [...bytes].map((b) => String.fromCharCode(b < 33 || (b > 126 && b < 161) ? 0x2591 : b)).join("");

export function MessagePanel({ result }: { result: Outcome }) {
    const [text, setText] = useState("HELLO");
    const { bytes, pad, fits, sent } = encrypt(text, result.key);
    if (!result.key.length) return <p className="text-base text-muted">There is no key yet. A message is only sent once Alice and Bob share one.</p>;
    return (
        <>
            <p className="text-base text-muted">Every bit of the message is flipped, or not, by one bit of the key. Without the key, what travels is pure chance. Each key bit is used once and never again.</p>
            <label className="mt-4 block text-base font-semibold">Alice’s message<input value={text} maxLength={60} onChange={(e) => setText(e.target.value)} className="mt-1.5 h-12 w-full rounded-lg border bg-surface px-3 text-lg font-normal" /></label>
            <p className={`mt-1.5 text-sm tabular-nums ${fits ? "text-muted" : "text-danger"}`}>{fits ? `Uses ${bytes.length * 8} of ${result.key.length.toLocaleString("en")} key bits` : `Needs ${bytes.length * 8} key bits, and the key has ${result.key.length}. Shorten it, or send more photons.`}</p>
            {fits && bytes.length > 0 && (
                <>
                    <div className="mt-4 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 rounded-lg bg-sunken p-3 text-base tabular-nums tracking-[0.1em]">
                        {([["Message", bytes[0]], ["Key", pad[0]], ["Sent", sent[0]]] as const).map(([name, b]) => <div key={name} className="contents"><span className="text-sm tracking-normal text-muted">{name}</span><span>{[...byte(b)].map((x, i) => <BitMark key={i} bit={Number(x) as Bit} />)}</span></div>)}
                        <span className="col-span-2 text-sm tracking-normal text-muted">The first {[...text][0].length < bytes.length || bytes.length === 1 ? "letter" : "byte"}: a 1 in the key flips the bit</span>
                    </div>
                    <dl className="mt-4 space-y-3 text-base">
                        <div><dt className="text-muted">What Eve sees on the line</dt><dd className="break-all text-lg text-danger">{noise(sent)}</dd></div>
                        <div><dt className="text-muted">What Bob reads with his key</dt><dd className="break-words text-lg font-semibold">{new TextDecoder().decode(sent.map((b, i) => b ^ pad[i]))}</dd></div>
                    </dl>
                </>
            )}
        </>
    );
}
