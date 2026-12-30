import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { Check, ChevronDown, RotateCcw, X } from "lucide-react";
import { Markdown } from "../common/Notebook";
import GoArrow from "../common/GoArrow";
import { normalizeMath } from "../../lib/notebook";
import { bestScore, correct, draw, saveScore, type Asked, type Quiz as Questions } from "../../lib/quiz";

const Text = ({ children, className = "" }: { children: string; className?: string }) => <div className={`quiz-text min-w-0 ${className}`}><Markdown source={normalizeMath(children)} /></div>;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/** One option: a tick box or a round button that shows, once checked, whether it was right */
function Choice({ asked, i, picked, checked, onPick }: { asked: Asked; i: number; picked: boolean; checked: boolean; onPick: () => void }) {
    const { text, right } = asked.options[i];
    const many = asked.type === "MSQ";
    const tone = !checked ? (picked ? "border-action bg-tint" : "hover:border-action") : right ? "border-action bg-tint" : picked ? "border-danger bg-danger/10" : "opacity-60";
    const missed = checked && many && right && !picked;
    const verdict = !checked ? "" : right ? (picked ? "Right" : many ? "Missed" : "Right answer") : picked ? "Not right" : "";
    return (
        <label className={`relative flex min-h-13 items-center gap-3.5 rounded-xl border px-4 py-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-action ${checked ? "" : "cursor-pointer"} ${tone}`}>
            <input type={many ? "checkbox" : "radio"} name={`question-${asked.id}`} checked={picked} disabled={checked} onChange={onPick} className="sr-only" />
            <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center border-2 transition-colors ${many ? "rounded-md" : "rounded-full"} ${checked && !right && picked ? "border-danger bg-danger text-surface" : missed ? "border-dashed border-action text-action" : picked || (checked && right) ? "border-action bg-action text-on-action" : "border-wire"}`}>
                {checked && !right && picked ? <X size={15} strokeWidth={3} /> : (picked && (many || checked)) || (checked && right) ? <Check size={15} strokeWidth={3} /> : picked && <span className="size-2 rounded-full bg-on-action" />}
            </span>
            {/* On a phone the verdict goes under the option */}
            <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3.5"><Text className="flex-1">{text}</Text>
            {verdict && <span className={`shrink-0 text-sm font-semibold ${right ? "text-action" : "text-danger"}`}>{verdict}</span>}</span>
        </label>
    );
}

/** A few questions drawn at random from the notebook's own list, one at a time. */
export default function Quiz({ quiz, course }: { quiz: Questions; course: string }) {
    const [round, setRound] = useState<Asked[] | null>(null);
    const [seen, setSeen] = useState<number[]>([]);
    const [at, setAt] = useState(0);
    const [answers, setAnswers] = useState<number[][]>([]);
    const [checked, setChecked] = useState(false);
    const [best, setBest] = useState(() => bestScore(course));
    const reduced = useReducedMotion();
    const top = useRef<HTMLDivElement>(null);
    // Each new question is read out, and is where the keyboard goes on from
    useEffect(() => {
        const box = top.current;
        if (!round || !box) return;
        box.focus({ preventScroll: true });
        const { top: a, bottom: b } = box.getBoundingClientRect();
        if (a < 100 || b > innerHeight - 80) box.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    }, [round, at, reduced]);

    const start = () => {
        const next = draw(quiz, seen);
        // Once every question has had its turn, the count starts over
        setSeen(seen.length + next.length >= quiz.questions.length ? next.map((q) => q.id) : [...seen, ...next.map((q) => q.id)]);
        setRound(next); setAt(0); setAnswers(next.map(() => [])); setChecked(false);
    };
    const total = round?.length ?? quiz.show;
    const marks = round?.map((q, i) => correct(q, answers[i])) ?? [];
    const asked = round?.[at];
    const done = !!round && at === total;
    const right = marks.filter(Boolean).length;
    const pick = (i: number) => {
        const now = answers[at];
        setAnswers(answers.map((a, n) => (n !== at ? a : asked!.type === "MCQ" ? [i] : now.includes(i) ? now.filter((x) => x !== i) : [...now, i])));
    };
    const next = () => {
        if (at + 1 === total) { saveScore(course, right, total); setBest(bestScore(course)); }
        setAt(at + 1); setChecked(false);
    };
    const mixed = quiz.questions.some((q) => q.type === "MSQ");

    return (
        <section aria-labelledby="quiz-title" data-asking={!!asked || undefined} className="quiz mt-14 overflow-hidden rounded-3xl border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 pt-6 md:px-8 md:pt-8">
                <h2 id="quiz-title" className="scroll-mt-28 text-2xl md:text-3xl">Quick quiz</h2>
                {round && !done && <span className="text-base tabular-nums text-muted">Question {at + 1} of {total}</span>}
            </div>
            {round && (
                <ol aria-hidden="true" className="mt-4 flex gap-1.5 px-5 md:px-8">
                    {round.map((q, i) => <li key={q.id} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i < at || (i === at && checked) ? (marks[i] ? "bg-action" : "bg-danger") : i === at ? "bg-wire" : "bg-sunken"}`} />)}
                </ol>
            )}

            <div ref={top} tabIndex={-1} className="scroll-mt-40 px-5 pb-6 pt-4 outline-none md:px-8 md:pb-8">
                {!round && (
                    <>
                        <p className="max-w-xl text-lg text-muted">See what stayed with you: {plural(quiz.show, "question")} on this notebook{quiz.questions.length > quiz.show ? ", different ones each time" : ""}.{mixed && " Some have more than one right answer."}</p>
                        {best && <p className="mt-2 text-base">Your best so far: <b className="font-semibold tabular-nums">{best.right} of {best.of}</b></p>}
                        <button onClick={start} className="btn btn-primary mt-6">Start the quiz <GoArrow size={18} /></button>
                    </>
                )}

                {asked && (
                    <form key={asked.id} onSubmit={(e) => { e.preventDefault(); if (checked) next(); else if (answers[at].length) setChecked(true); }}>
                        <fieldset>
                            <legend className="w-full"><Text className="text-xl font-medium leading-snug">{asked.question}</Text><span className="mt-1.5 block text-base text-muted">{asked.type === "MSQ" ? "Choose all that are right" : "Choose one"}</span></legend>
                            <div className="mt-4 grid gap-2.5">{asked.options.map((o, i) => <Choice key={o.text} asked={asked} i={i} picked={answers[at].includes(i)} checked={checked} onPick={() => pick(i)} />)}</div>
                        </fieldset>
                        <div role="status">
                            {checked && (
                                <div className={`mt-4 rounded-xl p-4 ${marks[at] ? "bg-tint" : "bg-sunken"}`}>
                                    <b className="font-semibold">{marks[at] ? "That’s right." : asked.type === "MSQ" && answers[at].some((i) => asked.options[i].right) ? "Partly right." : "Not quite."}</b>
                                    {asked.explain && <Text className="mt-1 text-base">{asked.explain}</Text>}
                                </div>
                            )}
                        </div>
                        <button disabled={!answers[at].length} className="btn btn-primary mt-5 max-md:w-full disabled:opacity-40">{!checked ? "Check answer" : at + 1 === total ? "See your score" : "Next question"}</button>
                    </form>
                )}

                {done && (
                    <>
                        <div className="flex items-center gap-6">
                            <svg viewBox="0 0 100 100" className="size-28 shrink-0 md:size-32" role="img" aria-label={`${right} of ${total} right`}>
                                <circle cx="50" cy="50" r="43" fill="none" className="stroke-sunken" strokeWidth="9" />
                                {right > 0 && <circle cx="50" cy="50" r="43" fill="none" className="quiz-ring stroke-action" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${(right / total) * 100} 100`} transform="rotate(-90 50 50)" />}
                                <text x="50" y="51" textAnchor="middle" dominantBaseline="central" className="fill-ink font-display text-[1.65rem] font-semibold">{right}/{total}</text>
                            </svg>
                            <div>
                                <p className="font-display text-2xl font-medium">{right === total ? "Every one right" : right / total >= 0.6 ? "Well done" : right ? "A good start" : "Have another read"}</p>
                                <p className="mt-1 max-w-sm text-base text-muted">{right === total ? "You know this notebook well." : "Open a question below to see its answer, then try again."}{quiz.questions.length > quiz.show && " The next round brings other questions."}</p>
                            </div>
                        </div>
                        <ul className="mt-6 divide-y border-y">
                            {round.map((q, i) => (
                                <li key={q.id}>
                                    <details className="group">
                                        <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3.5 py-3 [&::-webkit-details-marker]:hidden">
                                            <span role="img" aria-label={marks[i] ? "Right" : "Wrong"} className={`flex size-6 shrink-0 items-center justify-center rounded-full ${marks[i] ? "bg-action text-on-action" : "bg-danger text-surface"}`}>{marks[i] ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}</span>
                                            <Text className="flex-1">{q.question}</Text>
                                            <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                                        </summary>
                                        <div className="pb-4 pl-9.5 text-base">
                                            <ul className="space-y-1 font-medium">{q.options.filter((o) => o.right).map((o) => <li key={o.text}><Text>{o.text}</Text></li>)}</ul>
                                            {q.explain && <Text className="mt-1.5 text-muted">{q.explain}</Text>}
                                        </div>
                                    </details>
                                </li>
                            ))}
                        </ul>
                        <button onClick={start} className="btn btn-primary mt-6 max-md:w-full"><RotateCcw size={18} aria-hidden="true" /> Try {quiz.questions.length > quiz.show ? "other questions" : "again"}</button>
                    </>
                )}
            </div>
        </section>
    );
}
