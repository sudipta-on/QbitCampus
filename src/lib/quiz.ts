/**
 * Quizzes live next to their notebook: notebooks/name.ipynb is followed by notebooks/name.quiz.json.
 * COURSES.md explains how to write one.
 */
export interface Question {
    /** MCQ has one right option, MSQ can have several */
    type: "MCQ" | "MSQ";
    question: string;
    right: string[];
    wrong: string[];
    explain?: string;
}
export interface Quiz { show: number; questions: Question[] }
export interface Option { text: string; right: boolean }
export interface Asked { id: number; type: Question["type"]; question: string; explain?: string; options: Option[] }

const SHOW = 5; // when the file doesn't say
export const quizFile = (notebook: string) => notebook.replace(/\.ipynb$/i, ".quiz.json");

const texts = (x: unknown): x is string[] => Array.isArray(x) && x.every((t) => typeof t === "string" && t.trim());
/** What is wrong with one question, in words for whoever wrote it. Null if it is fine */
function fault(q: Partial<Question> | null): string | null {
    if (!q || typeof q !== "object") return "is not a question";
    if (typeof q.question !== "string" || !q.question.trim()) return "has no \"question\" text";
    if (!texts(q.right) || !q.right.length) return "needs at least one option in \"right\"";
    if (!texts(q.wrong) || !q.wrong.length) return "needs at least one option in \"wrong\"";
    if (new Set([...q.right, ...q.wrong]).size < q.right.length + q.wrong.length) return "has the same option twice";
    if (q.type !== undefined && q.type !== "MCQ" && q.type !== "MSQ") return "has a \"type\" other than MCQ or MSQ";
    if (q.type === "MCQ" && q.right.length > 1) return "is an MCQ with more than one right option. Make it an MSQ";
    return null;
}
/** Everything wrong with a quiz file. The build stops on these, so a mistake never reaches the site */
export function problems(data: unknown): string[] {
    const quiz = data as { show?: unknown; questions?: unknown } | null;
    if (!quiz || !Array.isArray(quiz.questions)) return ["has no \"questions\" list"];
    const all = quiz.questions.flatMap((q, i) => { const what = fault(q); return what ? [`question ${i + 1} ${what}`] : []; });
    if (quiz.show !== undefined && !(Number.isInteger(quiz.show) && (quiz.show as number) > 0)) all.unshift("\"show\" must be a whole number above 0");
    return all;
}

/** The quiz of a notebook, or null when it has none */
export async function loadQuiz(notebook: string, signal?: AbortSignal): Promise<Quiz | null> {
    const res = await fetch(import.meta.env.BASE_URL + quizFile(notebook).replace(/^\/+/, ""), { signal });
    if (!res.ok) return null;
    // Some servers answer a missing file with a web page
    const data = await res.json().catch(() => null) as { show?: number; questions?: Partial<Question>[] } | null;
    if (!Array.isArray(data?.questions)) return null;
    const questions = data.questions.filter((q) => !fault(q)).map((q) => ({ ...q, type: q.type ?? (q.right!.length > 1 ? "MSQ" : "MCQ") }) as Question);
    if (!questions.length) return null;
    const show = Number.isInteger(data.show) && data.show! > 0 ? data.show! : SHOW;
    return { questions, show: Math.min(show, questions.length) };
}

function shuffled<T>(list: T[]): T[] {
    const all = [...list];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
}
/** Picks the questions for one round. Ones that were asked already come back only when the new ones run out. */
export function draw({ questions, show }: Quiz, before: number[] = []): Asked[] {
    const ids = questions.map((_, i) => i);
    const picked = [...shuffled(ids.filter((i) => !before.includes(i))), ...shuffled(ids.filter((i) => before.includes(i)))].slice(0, show);
    return shuffled(picked).map((id) => {
        const { type, question, explain, right, wrong } = questions[id];
        return { id, type, question, explain, options: shuffled([...right.map((text) => ({ text, right: true })), ...wrong.map((text) => ({ text, right: false }))]) };
    });
}
export const correct = (asked: Asked, picked: number[]) => asked.options.every((o, i) => o.right === picked.includes(i));

const KEY = "qbitcampus-quiz";
interface Best { right: number; of: number }
const all = (): Record<string, Best> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
export const bestScore = (course: string): Best | undefined => all()[course];
export function saveScore(course: string, right: number, of: number) {
    const old = bestScore(course);
    if (old && old.right / old.of >= right / of) return;
    try { localStorage.setItem(KEY, JSON.stringify({ ...all(), [course]: { right, of } })); } catch { /* storage blocked */ }
}
