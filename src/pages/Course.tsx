import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, List, PanelRightClose, PanelRightOpen, Play } from "lucide-react";
import Notebook from "../components/common/Notebook";
import GoArrow from "../components/common/GoArrow";
import ToTop from "../components/common/ToTop";
import Sheet from "../components/common/Sheet";
import { NotebookSkeleton } from "../components/common/Skeleton";
import { courses } from "../lib/courses";
import Quiz from "../components/courses/Quiz";
import { loadQuiz, type Quiz as Questions } from "../lib/quiz";
import { allProgress, saveProgress } from "../lib/progress";
import { loadNotebook, notebookOnHand, type NotebookCell } from "../lib/notebook";
import { CATALOGUE } from "../lib/catalogue";

const SIDE = "qbitcampus-contents";
const sideOpen = () => { try { return localStorage.getItem(SIDE) !== "closed"; } catch { return true; } };

interface Heading { id: string; text: string }

const scrollToHeading = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

export default function CoursePage() {
    const { slug = "" } = useParams();
    const course = courses.find((c) => c.id === slug);
    const notebook = course?.notebookFile;
    const file = notebook ? `${import.meta.env.BASE_URL}${notebook.replace(/^\/+/, "")}` : null;

    const article = useRef<HTMLElement>(null);
    const [cells, setCells] = useState<NotebookCell[] | null>(() => notebookOnHand(notebook));
    const [quiz, setQuiz] = useState<Questions | null>(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [headings, setHeadings] = useState<Heading[]>([]);
    const [active, setActive] = useState("");
    const [read, setRead] = useState(0);
    const [contentsOpen, setContentsOpen] = useState(false);
    const [side, setSide] = useState(sideOpen); // the contents beside the text, on wide screens
    const list = useRef<HTMLDivElement>(null);
    const held = useRef<{ el: Element; top: number } | null>(null);
    const [resume] = useState(() => allProgress()[slug]);

    useEffect(() => {
        if (!file) return;
        const abort = new AbortController();
        loadNotebook(notebook!, abort.signal)
            .then(setCells)
            .catch(() => { if (!abort.signal.aborted) setFailed(true); });
        return () => abort.abort();
    }, [file, notebook, attempt]);

    // Not every notebook has a quiz, and one that fails to load is no reason to trouble the reader
    useEffect(() => {
        if (!notebook) return;
        const abort = new AbortController();
        loadQuiz(notebook, abort.signal).then(setQuiz).catch(() => {});
        return () => abort.abort();
    }, [notebook]);

    // Contents come from the rendered headings; reading position follows scroll
    useEffect(() => {
        const root = article.current;
        if (!cells || !root) return;

        const els = [...root.querySelectorAll<HTMLElement>("h1, h2"), ...document.querySelectorAll<HTMLElement>("#quiz-title")].filter((el) => el.textContent?.trim());
        els.forEach((el, i) => { el.id ||= `section-${i + 1}`; });
        setHeadings(els.map((el) => ({
            id: el.id,
            text: el.textContent!.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "").trim(),
        })));

        let queued = 0;
        const update = () => {
            queued = 0;
            const box = root.getBoundingClientRect();
            const fraction = Math.min(1, Math.max(0, (window.innerHeight - box.top) / box.height));
            const passed = els.filter((el) => el.getBoundingClientRect().top < window.innerHeight * 0.35).at(-1);
            setRead(fraction);
            setActive(passed?.id ?? "");
            if (window.scrollY > 200) saveProgress(slug, fraction, passed?.id);
        };
        const onScroll = () => { queued ||= requestAnimationFrame(update); };
        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
            window.removeEventListener("scroll", onScroll);
            cancelAnimationFrame(queued);
        };
    }, [cells, slug, quiz]);

    /** The text gets wider or narrower, so hold on to the line being read */
    const toggleSide = () => {
        const line = [...(article.current?.querySelectorAll("p, li, h1, h2, h3, pre, img") ?? [])].find((el) => el.getBoundingClientRect().top > 80);
        held.current = line ? { el: line, top: line.getBoundingClientRect().top } : null;
        try { localStorage.setItem(SIDE, side ? "closed" : "open"); } catch { /* storage blocked */ }
        setSide(!side);
    };
    useLayoutEffect(() => {
        if (held.current && scrollY > 0) scrollBy({ top: held.current.el.getBoundingClientRect().top - held.current.top, behavior: "instant" });
        held.current = null;
    }, [side]);
    // The contents scroll along, so the current part is always in sight
    useEffect(() => {
        const box = list.current;
        const now = box?.querySelector("[aria-current]");
        if (!box || !now) return;
        const [a, b] = [now.getBoundingClientRect(), box.getBoundingClientRect()];
        if (a.top < b.top + 24 || a.bottom > b.bottom - 24) box.scrollBy({ top: a.top - b.top - b.height / 3, behavior: "smooth" });
    }, [active, side]);

    if (!course) {
        return (
            <div className="page py-16">
                <h1 className="text-4xl">We couldn’t find that course</h1>
                <Link to="/courses" className="btn btn-primary mt-6">Browse courses</Link>
            </div>
        );
    }

    const contents = (onPick?: () => void) => (
        <ol className="border-l-2">
            {headings.map((h) => (
                <li key={h.id}>
                    <button
                        onClick={() => { onPick?.(); scrollToHeading(h.id); }}
                        aria-current={active === h.id ? "location" : undefined}
                        className={`-ml-0.5 min-h-11 w-full border-l-2 py-2 pl-4 text-left text-base leading-snug transition-colors hover:text-action lg:min-h-0 ${active === h.id ? "border-ground font-semibold text-ink" : "border-transparent text-muted"}`}
                    >
                        {h.text}
                    </button>
                </li>
            ))}
        </ol>
    );

    const resumeHeading = headings.find((h) => h.id === resume?.at);
    const percent = Math.round(read * 100);

    return (
        <>
            <div aria-hidden="true" className="fixed inset-x-0 top-[calc(var(--topbar)-3px)] z-40 h-[3px] origin-left bg-ground" style={{ transform: `scaleX(${read})` }} />

            <div className={`page grid gap-12 pb-28 pt-7 md:pt-14 ${side ? "lg:grid-cols-[minmax(0,1fr)_17rem]" : "lg:grid-cols-[minmax(0,1fr)_2.75rem]"} lg:pb-24`}>
                <div className={`mx-auto w-full min-w-0 ${side ? "max-w-3xl" : "max-w-4xl"}`}>
                    <header className="border-b pb-8">
                        {/* On a phone this is the arrow in the top bar */}
                        <Link to="/courses" className="btn btn-quiet mb-7 max-md:hidden"><GoArrow size={18} className="rotate-180" /> All courses</Link>
                        <h1 className="text-4xl md:text-5xl">{course.title}</h1>
                        <p className="mt-3 text-lg text-muted">{course.description}</p>
                        <p className="mt-3 text-base font-medium">{course.category}, about {course.duration}</p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            {resumeHeading && (
                                <button onClick={() => scrollToHeading(resumeHeading.id)} className="btn btn-primary">Continue where you left off</button>
                            )}
                            {course.colabLink && (
                                <a href={course.colabLink} target="_blank" rel="noopener noreferrer" className={`btn ${resumeHeading ? "btn-quiet" : "btn-primary"}`}>
                                    <Play size={18} aria-hidden="true" /> Run in Colab
                                </a>
                            )}
                            {file && (
                                <a href={file} download className="btn btn-quiet"><Download size={18} aria-hidden="true" /> Download notebook</a>
                            )}
                        </div>
                    </header>

                    <article ref={article} className="pt-8">
                        {cells ? (
                            <Notebook cells={cells} />
                        ) : failed || !file ? (
                            <div role="alert" className="rounded-2xl border bg-surface p-6">
                                <h2 className="text-xl">The notebook didn’t load</h2>
                                <p className="mt-2 text-muted">Check your connection and try again.</p>
                                <button onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className="btn btn-primary mt-4">Try again</button>
                            </div>
                        ) : (
                            <NotebookSkeleton />
                        )}
                    </article>
                    {cells && quiz && <Quiz quiz={quiz} course={slug} />}
                </div>

                <aside aria-label="Contents" className="sticky top-[calc(var(--topbar)+1.5rem)] hidden max-h-[calc(100dvh-var(--topbar)-7.5rem)] flex-col self-start lg:flex">
                    <div className={`flex shrink-0 items-center ${side ? "justify-between pb-2" : "justify-center"}`}>
                        {side && <h2 className="text-lg">Contents</h2>}
                        <button onClick={toggleSide} aria-expanded={side} aria-label={side ? "Hide contents" : "Show contents"} title={side ? "Hide contents" : "Show contents"} className={`flex w-11 flex-col items-center gap-3 rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink ${side ? "h-11 justify-center" : "border bg-surface py-3 hover:border-action"}`}>
                            {side ? <PanelRightClose size={20} aria-hidden="true" /> : <PanelRightOpen size={20} aria-hidden="true" />}
                            {/* Closed, every part is a small line, and the one being read stands out */}
                            {!side && <span aria-hidden="true" className="flex flex-col items-end gap-[7px]">{headings.map((h) => <span key={h.id} className={`h-0.5 rounded-full transition-[width,background-color] duration-300 ${active === h.id ? "w-5 bg-action" : "w-3 bg-wire"}`} />)}</span>}
                        </button>
                    </div>
                    {side && (
                        <div ref={list} className="min-h-0 overflow-y-auto overscroll-contain pr-1">
                            {contents()}
                            <h2 className="mb-1 mt-8 text-lg">Try it</h2>
                            {CATALOGUE.map((t) => (
                                <Link key={t.id} to={`/playground/${t.id}`} className="text-link flex min-h-10 w-fit items-center text-base">{t.name}</Link>
                            ))}
                        </div>
                    )}
                </aside>
            </div>

            <div className="bar-surface fixed inset-x-0 bottom-0 z-40 flex items-center justify-between border-t px-3 pb-[calc(0.5rem+var(--safe-b))] pt-2 lg:hidden">
                <button onClick={() => setContentsOpen(true)} disabled={!headings.length} className="flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold active:bg-sunken disabled:opacity-50">
                    <List size={21} aria-hidden="true" /> Contents
                </button>
                <span className="px-4 text-base tabular-nums text-muted">{percent}% read</span>
            </div>
            {headings.length > 0 && <ToTop reading={{ parts: headings.length, at: headings.findIndex((h) => h.id === active), read }} />}
            <Sheet open={contentsOpen} onClose={() => setContentsOpen(false)} title="Contents">
                {contents(() => setContentsOpen(false))}
            </Sheet>
        </>
    );
}
