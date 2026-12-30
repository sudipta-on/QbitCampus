import { compared, systems } from "../../content/hardware";

const [LOW, HIGH] = [-8, 2]; // powers of ten, in seconds
const at = (s: number) => ((Math.log10(s) - LOW) / (HIGH - LOW)) * 100;
const TICKS: [number, string][] = [[1e-6, "1 µs"], [1e-3, "1 ms"], [1, "1 s"]];

/** Every approach side by side. The bar runs from one gate to the end of a qubit's memory. */
export default function Approaches({ id, onPick }: { id: string; onPick: (id: string) => void }) {
    return (
        <section aria-labelledby="approaches" className="mt-16 md:mt-24">
            <h2 id="approaches" className="text-3xl md:text-4xl">How they compare</h2>
            <p className="mt-2 max-w-4xl text-lg text-muted">Each bar starts at the time one two-qubit gate takes and ends when the qubit forgets. A longer bar leaves room for more gates.</p>
            <ul className="mt-7 grid gap-3">
                {compared.map((c) => {
                    const name = systems.find((s) => s.id === c.id)!.name;
                    const on = c.id === id;
                    return (
                        <li key={c.id} className={`rounded-2xl border bg-surface p-4 md:p-6 ${on ? "border-action" : ""}`}>
                            <div className="grid gap-x-8 gap-y-3 md:grid-cols-[10rem_1fr]">
                                <h3 className="text-xl"><button onClick={() => onPick(c.id)} aria-pressed={on} className="min-h-11 text-left hover:text-action aria-pressed:text-action">{name}</button></h3>
                                {c.hold ? (
                                    <div className="relative h-14 text-sm tabular-nums">
                                        {TICKS.map(([s, t]) => <span key={t} aria-hidden="true" className="absolute inset-y-0 border-l border-line pl-1 pt-9 text-muted" style={{ left: `${at(s)}%` }}>{t}</span>)}
                                        <span className="absolute top-1 h-6 rounded-md bg-action" style={{ left: `${at(c.gate)}%`, right: `${100 - at(c.hold)}%` }}>
                                            <span className="flex h-full items-center justify-between gap-2 overflow-hidden whitespace-nowrap px-2 font-medium text-on-action"><span><span className="sr-only">One gate takes </span>{c.gateText}</span><span><span className="sr-only">and the state lasts </span>{c.holdText}</span></span>
                                        </span>
                                    </div>
                                ) : <p className="self-center text-base text-muted">Photons don’t wait, so there is no memory time to draw. They keep their state as they fly, until one is lost.</p>}
                            </div>
                            <dl className="mt-3 grid gap-x-8 gap-y-2 text-base sm:grid-cols-3">
                                {[["Two-qubit error", `${c.error}%${c.id === "photon" ? ", lost light aside" : ""}`], ["Can link", c.links], ["Kept at", c.cold]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}
                            </dl>
                        </li>
                    );
                })}
            </ul>
            <p className="mt-4 max-w-4xl text-base text-muted">
                Single examples, not averages: IBM’s Nighthawk (<a className="text-link" href="https://arxiv.org/abs/2611.14114" target="_blank" rel="noopener noreferrer">2026</a>), Quantinuum’s Helios (<a className="text-link" href="https://arxiv.org/abs/2511.05465" target="_blank" rel="noopener noreferrer">2025</a>), neutral atoms at Harvard (<a className="text-link" href="https://arxiv.org/abs/2304.05420" target="_blank" rel="noopener noreferrer">gates, 2023</a>) and Caltech (<a className="text-link" href="https://arxiv.org/abs/2403.12021" target="_blank" rel="noopener noreferrer">memory, 2025</a>), and PsiQuantum (<a className="text-link" href="https://arxiv.org/abs/2404.17570" target="_blank" rel="noopener noreferrer">2025</a>). The time axis grows by powers of ten, and moving ions or atoms takes extra time that isn’t shown.
            </p>
        </section>
    );
}
