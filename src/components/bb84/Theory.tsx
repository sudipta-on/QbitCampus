import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Ket from "../common/Ket";
import { angleOf, type Basis, type Bit } from "../../lib/bb84";
import { INSTRUMENTS } from "./instruments";
import { BasisMark, BitMark } from "./Log";

const KETS: Record<number, string> = { 0: "0", 90: "1", 45: "+", 135: "−" };
const Swing = ({ bit, basis }: { bit: Bit; basis: Basis }) => (
    <svg viewBox="-12 -12 24 24" className={`size-9 ${bit ? "text-excited" : "text-action"}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path transform={`rotate(${-angleOf(bit, basis)})`} d="M-9 0H9M-5.5-3.5L-9 0L-5.5 3.5M5.5-3.5L9 0L5.5 3.5" />
    </svg>
);
const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t py-4 first:border-0 first:pt-0"><h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3><div className="mt-1.5 space-y-2.5 text-base text-muted [&_b]:font-semibold [&_b]:text-ink">{children}</div></section>
);
const Sum = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg bg-sunken px-3 py-2.5 text-center text-lg text-ink">{children}</p>;

/** The chance that Eve slips through, worked out for a number of compared bits */
function Slip() {
    const [bits, setBits] = useState(10);
    const chance = 0.75 ** bits * 100;
    return (
        <div className="rounded-xl border p-3.5 text-ink">
            <label className="flex items-center gap-3"><span className="shrink-0">Bits compared</span><input type="range" className="range min-w-0 flex-1" min={1} max={50} value={bits} onChange={(e) => setBits(Number(e.target.value))} /><span className="w-6 text-right tabular-nums">{bits}</span></label>
            <p className="mt-2 flex items-baseline justify-between gap-3" aria-live="polite"><span>Eve goes unnoticed</span><b className="text-xl tabular-nums">{chance >= 1 ? chance.toFixed(0) : String(Number(chance.toPrecision(1)))}%</b></p>
        </div>
    );
}

/** The physics and the protocol in a few minutes' reading, beside the bench so both can be used together. */
export default function Theory({ onClose }: { onClose: () => void }) {
    const close = useRef<HTMLButtonElement>(null);
    useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);
    return (
        <section aria-labelledby="bb84-theory" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} className="flex shrink-0 flex-col bg-surface max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:pt-[var(--safe-t)] lg:w-104 lg:border-l">
            <div className="flex h-12 shrink-0 items-center justify-between border-b pl-4 pr-1.5 md:pl-5">
                <h2 id="bb84-theory" className="text-lg">How BB84 works</h2>
                <button ref={close} onClick={onClose} aria-label="Close the theory" title="Close" className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><X size={19} /></button>
            </div>
            <div tabIndex={0} role="region" aria-label="Theory" className="min-h-0 flex-1 overflow-y-auto p-4 outline-offset-[-3px] md:p-5">
                <Part title="The goal">
                    <p>Alice and Bob want the same list of random bits, known to nobody else. With such a <b>key</b> they can lock any message. BB84, published by Charles Bennett and Gilles Brassard in 1984, builds the key from single photons.</p>
                </Part>
                <Part title="One bit on one photon">
                    <p>Light swings in a direction, called its <b>polarisation</b>. Alice uses four directions, in two pairs. Each pair is a <b>basis</b>.</p>
                    <table className="w-full text-center text-ink">
                        <thead className="text-sm text-muted"><tr><th scope="col" className="pb-1 text-left font-normal">Basis</th><th scope="col" className="pb-1 font-normal">Bit <BitMark bit={0} /></th><th scope="col" className="pb-1 font-normal">Bit <BitMark bit={1} /></th></tr></thead>
                        <tbody>
                            {(["+", "×"] as Basis[]).map((basis) => (
                                <tr key={basis} className="border-t">
                                    <th scope="row" className="py-1.5"><span className="flex"><BasisMark basis={basis} size={20} /></span></th>
                                    {([0, 1] as Bit[]).map((bit) => <td key={bit} className="py-1.5"><span className="inline-flex items-center gap-2"><Swing bit={bit} basis={basis} /><span className="w-8 text-left text-lg"><Ket>{KETS[angleOf(bit, basis)]}</Ket></span></span></td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <p>Each × state is an equal superposition of the two + states: <span className="whitespace-nowrap text-ink"><Ket>±</Ket> = (<Ket>0</Ket> ± <Ket>1</Ket>)/√2</span>.</p>
                </Part>
                <Part title="Reading it">
                    <p>Bob must choose a basis before he measures. If θ is the angle between the light and his direction for 0, then</p>
                    <Sum>P(0) = cos² θ</Sum>
                    <p><b>Same basis:</b> θ is 0° or 90°, so he always reads Alice’s bit. <b>Other basis:</b> θ is 45° or 135°, so both answers come up half the time and tell him nothing.</p>
                </Part>
                <Part title="What is on the bench">
                    <dl className="space-y-2.5">
                        {(["laser", "alice", "channel", "cube", "zero", "table"] as const).map((id) => <div key={id}><dt className="font-semibold text-ink">{id === "zero" ? "Single-photon detectors" : INSTRUMENTS[id].name}</dt><dd>{id === "zero" ? "One for each answer. The one that clicks gives Bob his bit." : id === "alice" ? "A half-wave plate that turns the light. Alice sets her bit with one, and Bob picks his basis with another." : INSTRUMENTS[id].does}</dd></div>)}
                    </dl>
                </Part>
                <Part title="Why Eve gets caught">
                    <p>An unknown quantum state can’t be copied. This is the <b>no-cloning theorem</b>. So Eve has to measure the photon and send a new one, and she doesn’t know the basis either.</p>
                    <p>She picks the wrong basis half the time. Then her new photon gives Bob the wrong bit half the time, even where his basis matches Alice’s:</p>
                    <Sum>½ × ½ = ¼, or 25% errors</Sum>
                    <p>Each bit they compare has a ¾ chance of looking fine, so after n bits she is missed with a chance of (¾)<sup>n</sup>. Try it:</p>
                    <Slip />
                </Part>
                <Part title="From photons to a key">
                    <ol className="list-decimal space-y-1.5 pl-5 marker:text-ink">
                        <li><b>Send.</b> Alice sends random bits in random bases. Bob measures in random bases.</li>
                        <li><b>Compare.</b> They announce their bases, never the bits, and keep the half that match.</li>
                        <li><b>Check.</b> They reveal some of the kept bits and count the errors.</li>
                        <li><b>Key.</b> They correct the errors, then shorten the rest until Eve knows nothing about it.</li>
                    </ol>
                    <p>With an error rate e, the share of kept bits that can become key is</p>
                    <Sum>r = 1 − 2h(e)</Sum>
                    <p>Here h(e) = −e log₂ e − (1 − e) log₂(1 − e). The share r falls to zero at about <b>11% errors</b>. Above that they stop and start again.</p>
                </Part>
                <Part title="What it needs in real life">
                    <p>The open line must be <b>authenticated</b>, so that Eve can read it but can’t pretend to be Alice or Bob. Real sources sometimes send two photons at once, which gives Eve a spare one to keep. Real systems guard against this with <b>decoy states</b>: pulses of varied brightness that show up the trick.</p>
                </Part>
            </div>
        </section>
    );
}
