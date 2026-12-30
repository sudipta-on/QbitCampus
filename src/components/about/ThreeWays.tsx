import { useState } from "react";
import { Link } from "react-router-dom";
import GoArrow from "../common/GoArrow";
import Ket from "../common/Ket";
import { BlochArt } from "../playground/art";

const ease = "transition-all duration-700 ease-[cubic-bezier(0.3,0.9,0.3,1)] motion-reduce:transition-none";

/** One wire with room for the gate, and the chance of each answer below it */
function Wire({ on }: { on: boolean }) {
    return (
        <div className="flex h-full w-full max-w-72 flex-col justify-center gap-8">
            <svg viewBox="0 0 280 64" className="w-full overflow-visible" fill="none" aria-hidden="true">
                <path d="M34 32H280" stroke="var(--wire)" strokeWidth="2" />
                <text x="0" y="39" className="fill-ink font-mono text-[1.25rem]">|0⟩</text>
                <rect x="88" y="6" width="52" height="52" rx="8" stroke="var(--wire)" strokeWidth="2" strokeDasharray="5 5" fill="var(--surface)" />
                <g className={ease} style={{ opacity: on ? 1 : 0, transform: `translateY(${on ? 0 : -34}px)` }}>
                    <rect x="87" y="5" width="54" height="54" rx="8" fill="var(--action)" /><path d="M105 20v24M123 20v24M105 32h18" stroke="var(--on-action)" strokeWidth="3.6" strokeLinecap="round" />
                </g>
                <rect x="204" y="6" width="52" height="52" rx="8" fill="var(--surface)" stroke="var(--ink)" strokeWidth="2" /><path d="M215 42a15 15 0 0 1 30 0M230 42l10-19" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <div className="grid gap-3" aria-hidden="true">
                {[on ? 50 : 100, on ? 50 : 0].map((chance, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <span className="w-7 text-lg"><Ket>{i}</Ket></span>
                        <span className="h-4 flex-1 overflow-hidden rounded bg-sunken"><span className={`block h-full rounded bg-action ${ease}`} style={{ width: `${chance}%` }} /></span>
                        <span className="w-12 text-right font-medium tabular-nums">{chance}%</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

/** The same step as a notebook has it: the maths, then the code */
function Page({ on }: { on: boolean }) {
    return (
        <div className="flex h-full w-full max-w-72 flex-col justify-center gap-3" aria-hidden="true">
            <div className="relative h-18 rounded-xl border bg-surface text-xl">
                {[false, true].map((after) => (
                    <span key={String(after)} className={`absolute inset-0 flex items-center justify-center gap-2 ${ease} ${after === on ? "" : after ? "translate-y-3 opacity-0" : "-translate-y-3 opacity-0"}`}>
                        <span className="ket">|ψ⟩</span>=
                        {after ? <span className="ket flex items-center gap-2"><span className="flex flex-col items-center leading-tight"><span className="border-b border-current px-1 pb-0.5">|0⟩ + |1⟩</span><span>√2</span></span></span> : <span className="ket">|0⟩</span>}
                    </span>
                ))}
            </div>
            <div className="overflow-hidden rounded-xl border bg-[var(--code-bg)] py-3 font-mono text-[0.8125rem] leading-7 text-[var(--code-ink)]">
                <div className="px-4">qc = <span className="text-[var(--code-name)]">QuantumCircuit</span>(<span className="text-[var(--code-num)]">1</span>)</div>
                <div className={`overflow-hidden px-4 ${ease} ${on ? "h-7 bg-tint" : "h-0 bg-transparent opacity-0"}`}>qc.<span className="text-[var(--code-name)]">h</span>(<span className="text-[var(--code-num)]">0</span>)</div>
                <div className="px-4">qc.<span className="text-[var(--code-name)]">measure_all</span>()</div>
            </div>
        </div>
    );
}

const WAYS = [
    { to: "/playground", title: "See it", body: "The arrow is the qubit’s state. Watch where each gate takes it.", cta: "Playground", Art: ({ on }: { on: boolean }) => <BlochArt active={on} /> },
    { to: "/composer", title: "Build it", body: "Put the gate on a wire and read off the chances. Take the Qiskit code with you.", cta: "Circuit composer", Art: Wire },
    { to: "/courses", title: "Work through it", body: "Read the theory next to the code, here on the site or running in Colab.", cta: "Courses", Art: Page },
];

/** The point of the site, shown instead of told: one gate, pressed once, changes all three pictures of it. */
export default function ThreeWays() {
    const [on, setOn] = useState(false);
    return (
        <section aria-labelledby="ways" className="mt-16 md:mt-28">
            <h2 id="ways" className="text-3xl md:text-5xl">One idea, three ways</h2>
            <p className="mt-4 max-w-xl text-lg text-muted">Every idea here comes as a picture, a circuit and a page of theory. Press the button and watch all three change together.</p>
            <div className="mt-8 rounded-3xl border bg-surface md:mt-10">
                {/* Stays in reach on a phone, where the pictures are one below the other */}
                <div className="sticky top-[var(--topbar)] z-10 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-t-3xl border-b bg-surface px-5 py-4 md:static md:px-8 md:py-5">
                    <button onClick={() => setOn(!on)} className="btn btn-primary min-w-44">{on ? "Take it away" : "Apply an H gate"}</button>
                    <p role="status" className="min-w-0 flex-1 text-base text-muted max-md:basis-full md:text-lg">{on ? "The qubit is now in an equal mix of 0 and 1." : "The qubit starts at 0, and measuring it always gives 0."}</p>
                </div>
                <ul className="grid divide-y lg:grid-cols-3 lg:divide-x lg:divide-y-0">
                    {WAYS.map(({ to, title, body, cta, Art }) => (
                        <li key={to} className="grid grid-rows-[auto_1fr] md:max-lg:grid-cols-2 md:max-lg:grid-rows-1 md:max-lg:items-center">
                            <div className="inks flex h-64 items-center justify-center p-6 lg:h-76 lg:p-7"><Art on={on} /></div>
                            <Link to={to} className="group flex flex-col items-start px-5 pb-7 md:px-8 md:max-lg:py-8">
                                <span className="font-display text-2xl font-medium md:text-[1.75rem]">{title}</span>
                                <span className="mt-2 flex-1 text-muted">{body}</span>
                                <span className="mt-4 flex items-center gap-2 font-medium text-action">{cta} <GoArrow size={18} /></span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
