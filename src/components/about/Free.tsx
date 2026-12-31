import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { FaGithub } from "react-icons/fa";
import GoArrow from "../common/GoArrow";
import Ket from "../common/Ket";

const SOURCE = "https://github.com/sudipta-on/QbitCampus";
const CLONE = `git clone ${SOURCE}.git`;
const ZEROS = [
    { what: "accounts", body: "Open a page and start. Your progress stays on your own device." },
    { what: "ads or trackers", body: "The site doesn’t watch what you do, and there is nothing to buy." },
    { what: "installs", body: "Everything runs in your browser, on a phone as well as a laptop. The app is there if you want it." },
];
/** A Bell pair, exact and with a 12% chance that both qubits are scrambled */
const BELL = { exact: [50, 0, 0, 50], noisy: [47, 3, 3, 47] };

export default function Free() {
    const [copied, setCopied] = useState(false);
    const [noise, setNoise] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(CLONE);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch { /* Clipboard blocked: the line can still be selected by hand */ }
    };
    return (
        <section aria-labelledby="free" className="mt-16 md:mt-28">
            <h2 id="free" className="text-3xl md:text-5xl">Free to use, all of it</h2>
            <p className="mt-4 max-w-xl text-lg text-muted">Every course, tool and 3D model is open to anyone, at home, in a classroom or in a lab. There is no paid version.</p>
            <div className="mt-8 overflow-hidden rounded-3xl border bg-surface md:mt-10">
                <ul className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
                    {ZEROS.map((z) => (
                        <li key={z.what} className="flex items-center gap-5 p-5 md:block md:p-8">
                            <b className="block w-16 shrink-0 font-display text-6xl font-medium leading-none text-action md:w-auto md:text-8xl">0</b>
                            <span className="block md:mt-4"><span className="block font-display text-xl font-medium md:text-2xl">{z.what}</span><span className="mt-1 block text-muted">{z.body}</span></span>
                        </li>
                    ))}
                </ul>
                <div className="grid divide-y border-t lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                    <div className="flex min-w-0 flex-col p-5 md:p-8">
                        <h3 className="text-2xl">Yours to reuse</h3>
                        <p className="mt-2 text-muted">Teach with it, copy the code or build on it, under the MIT licence.</p>
                        <div className="mt-5 flex items-center rounded-xl border bg-[var(--code-bg)] text-[var(--code-ink)]">
                            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-3 pl-4 font-mono text-sm">{CLONE}</code>
                            <button onClick={copy} aria-label="Copy the command" className="flex size-12 shrink-0 items-center justify-center rounded-xl text-action outline-offset-[-4px] hover:bg-sunken">{copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}</button>
                            <span role="status" className="sr-only">{copied ? "Copied" : ""}</span>
                        </div>
                        <a href={SOURCE} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-11 w-fit items-center gap-2.5 font-medium text-action lg:mt-auto lg:pt-4"><FaGithub size={19} aria-hidden="true" /> Source code on GitHub <GoArrow out size={18} /></a>
                    </div>
                    <div className="p-5 md:p-8">
                        <div className="flex items-start justify-between gap-4">
                            <h3 className="text-2xl">Exact by default</h3>
                            <button role="switch" aria-checked={noise} onClick={() => setNoise(!noise)} className="-mt-1.5 flex h-11 shrink-0 items-center gap-3 font-medium">
                                Noise <span className={`block h-7 w-12 rounded-full p-1 transition-colors ${noise ? "bg-action" : "bg-wire"}`}><span className={`block size-5 rounded-full bg-surface transition-transform duration-300 ${noise ? "translate-x-5" : ""}`} /></span>
                            </button>
                        </div>
                        <p className="mt-2 text-muted">Circuits are worked out from the full quantum state. Noise is there only when you turn it on, as in this pair of linked qubits.</p>
                        <ul className="mt-5 grid grid-cols-4 gap-3 md:gap-5" aria-label="Chance of each result">
                            {(noise ? BELL.noisy : BELL.exact).map((chance, i) => (
                                <li key={i} className="flex flex-col-reverse text-center">
                                    <span className="mt-1.5 text-lg"><Ket>{i.toString(2).padStart(2, "0")}</Ket></span>
                                    <span className="flex h-32 flex-col justify-end border-b-2 border-wire"><span className="mb-1 text-base font-medium tabular-nums">{chance}%</span><span className="block w-full shrink-0 rounded-t bg-action transition-[height] duration-500 motion-reduce:transition-none" style={{ height: `${chance * 1.4}%` }} /></span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </section>
    );
}
