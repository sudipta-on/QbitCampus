import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import Ket from "../common/Ket";

const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t py-4 first:border-0 first:pt-0"><h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3><div className="mt-1.5 space-y-2.5 text-base text-muted [&_b]:font-semibold [&_b]:text-ink">{children}</div></section>
);
const Sum = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg bg-sunken px-3 py-2.5 text-center text-lg text-ink">{children}</p>;

/** 1,234 up to a million, then in words */
const count = (x: number) => (x < 1e6 ? Math.round(x).toLocaleString("en") : x < 1e9 ? `${(x / 1e6).toPrecision(2)} million` : x < 1e12 ? `${(x / 1e9).toPrecision(2)} billion` : `about 10^${Math.floor(Math.log10(x))}`);
function Race() {
    const [n, setN] = useState(10);
    const row = "flex items-baseline justify-between gap-3";
    return (
        <div className="rounded-xl border p-3.5 text-ink">
            <label className="flex items-center gap-3"><span className="shrink-0">Qubits</span><input type="range" className="range min-w-0 flex-1" min={3} max={40} value={n} onChange={(e) => setN(Number(e.target.value))} /><span className="w-6 text-right tabular-nums">{n}</span></label>
            <div className="mt-1 space-y-1" aria-live="polite">
                <p className={row}><span className="text-muted">Numbers in the list</span><span className="tabular-nums">{count(2 ** n)}</span></p>
                <p className={row}><span className="text-muted">Steps, fast Fourier transform</span><span className="tabular-nums">{count(n * 2 ** n)}</span></p>
                <p className={row}><span className="text-muted">Gates, quantum</span><b className="text-xl tabular-nums">{(n * (n + 1)) / 2 + Math.floor(n / 2)}</b></p>
            </div>
        </div>
    );
}

/** The transform in a few minutes' reading, beside the rod so both can be used together. */
export default function Theory({ onClose }: { onClose: () => void }) {
    const close = useRef<HTMLButtonElement>(null);
    useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);
    return (
        <section aria-labelledby="qft-theory" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} className="flex shrink-0 flex-col bg-surface max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:pt-[var(--safe-t)] lg:w-104 lg:border-l">
            <div className="flex h-12 shrink-0 items-center justify-between border-b pl-4 pr-1.5 md:pl-5">
                <h2 id="qft-theory" className="text-lg">How the transform works</h2>
                <button ref={close} onClick={onClose} aria-label="Close the theory" title="Close" className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><X size={19} /></button>
            </div>
            <div tabIndex={0} role="region" aria-label="Theory" className="min-h-0 flex-1 overflow-y-auto p-4 outline-offset-[-3px] md:p-5">
                <Part title="The goal">
                    <p>A <b>Fourier transform</b> finds the rhythms in a signal, the way your ear picks notes out of a chord. The <b>quantum Fourier transform</b>, or QFT, does this to the amplitudes of a quantum state.</p>
                </Part>
                <Part title="Amplitudes are arrows">
                    <p>With n qubits there are N = 2<sup>n</sup> positions, and each has an amplitude x<sub>j</sub>. Draw it as an arrow. Its length squared is the chance of finding j. Its direction is the phase, which a measurement can’t see.</p>
                </Part>
                <Part title="Twist, then add">
                    <p>The new amplitude of answer k is</p>
                    <Sum>y<sub>k</sub> = <span className="whitespace-nowrap">1/√N · Σ<sub>j</sub> x<sub>j</sub> e<sup>2πi jk/N</sup></span></Sum>
                    <p>The factor e<sup>2πi jk/N</sup> only turns an arrow: position j by j·k/N of a full turn. So the formula says <b>twist the rod by k turns, then add</b>. If the arrows end up in line, y<sub>k</sub> is large. If they point every way, it is zero.</p>
                    <p>Here a wave winds clockwise, and the twist goes the other way, so a wave of k turns gives the answer k.</p>
                </Part>
                <Part title="One number becomes a wave">
                    <p>Put in a single number x and every answer gets the same chance, but the arrows wind x times round:</p>
                    <Sum><span className="whitespace-nowrap"><Ket>x</Ket> → 1/√N · Σ<sub>k</sub> e<sup>2πi xk/N</sup> <Ket>k</Ket></span></Sum>
                    <p>This state is not entangled. Each qubit is (<Ket>0</Ket> + e<sup>iφ</sup><Ket>1</Ket>)/√2, a clock hand of its own. The angle φ is 2πx/N for q0, and it doubles from each qubit to the next.</p>
                </Part>
                <Part title="Why so few gates">
                    <p>Each qubit needs one <b>H</b> and a phase gate with every qubit below it. That is n(n + 1)/2 gates, and a few swaps to put the qubits back in order. An ordinary computer has to work through the whole list.</p>
                    <Race />
                </Part>
                <Part title="The catch">
                    <p>The QFT is not a faster way to analyse sound or pictures. The answers are amplitudes, and a measurement gives just one k. It helps only when a <b>few answers hold nearly all the chance</b>, so that a few measurements are enough.</p>
                </Part>
                <Part title="Finding a period">
                    <p>A pattern that repeats every r positions gives peaks near whole multiples of N/r. If it starts somewhere else, only the directions change, not the chances. That is why it works even when each run has a new starting point.</p>
                    <Sum>k ≈ m · N/r</Sum>
                </Part>
                <Part title="Where it is used">
                    <ul className="list-disc space-y-1.5 pl-5 marker:text-ink">
                        <li><b>Shor’s algorithm</b> factors numbers by finding a period.</li>
                        <li><b>Phase estimation</b> reads the energy of a molecule from how fast its phase turns.</li>
                    </ul>
                    <p>Phase estimation uses the <b>inverse</b> QFT: the same gates in reverse order, each one turning the other way.</p>
                </Part>
            </div>
        </section>
    );
}
