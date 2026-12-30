import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import CourseCard from "../components/common/CourseCard";
import Slide from "../components/common/Slide";
import { courses } from "../lib/courses";
import { allProgress } from "../lib/progress";

const LEVELS = ["All", ...["Beginner", "Intermediate", "Advanced"].filter((l) => courses.some((c) => c.category === l))];

export default function Courses() {
    const [term, setTerm] = useState("");
    const [level, setLevel] = useState("All");
    const [progress] = useState(allProgress);

    const found = useMemo(() => {
        const q = term.toLowerCase().trim();
        return courses.filter(
            (c) =>
                (level === "All" || c.category === level) &&
                [c.title, c.description, ...(c.tags ?? [])].some((t) => t.toLowerCase().includes(q))
        );
    }, [term, level]);

    return (
        <div className="page pb-16 pt-7 md:pb-24 md:pt-14">
            <h1 className="text-4xl md:text-6xl">Courses</h1>
            <p className="mt-3 max-w-lg text-lg text-muted">
                Start with the introduction if you’re new. Your place is saved in this browser.
            </p>

            <div className="mt-7 flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative md:w-96">
                    <Search size={20} aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                    <input
                        type="text"
                        inputMode="search"
                        enterKeyHint="search"
                        aria-label="Search courses"
                        placeholder="Search by topic or title"
                        value={term}
                        onChange={(e) => setTerm(e.target.value)}
                        className="h-12 w-full rounded-full border bg-surface pl-12 pr-12 placeholder:text-muted"
                    />
                    {term && (
                        <button onClick={() => setTerm("")} className="icon-btn absolute right-0.5 top-0.5" aria-label="Clear search">
                            <X size={20} />
                        </button>
                    )}
                </div>
                <Slide current={level} pill={<span className="absolute inset-0 rounded-full bg-ink" />} className="flex self-start rounded-full bg-surface p-1 max-sm:self-stretch" role="group" aria-label="Level">
                    {LEVELS.map((l) => (
                        <button
                            key={l}
                            onClick={() => setLevel(l)}
                            aria-pressed={level === l}
                            className={`h-11 flex-1 rounded-full px-3 font-medium transition-colors sm:px-5 ${level === l ? "text-bg" : "text-muted hover:text-ink"}`}
                        >
                            {l}
                        </button>
                    ))}
                </Slide>
            </div>

            <h2 className="sr-only">Results</h2>
            <div className="mt-8 grid gap-5 lg:grid-cols-2">
                {found.map((c) => <CourseCard key={c.id} course={c} progress={progress[c.id]} />)}
            </div>
            {found.length === 0 && (
                <div className="py-14">
                    <p className="text-xl font-semibold">No course matches that search.</p>
                    <button onClick={() => { setTerm(""); setLevel("All"); }} className="btn btn-quiet mt-4">Show all courses</button>
                </div>
            )}
        </div>
    );
}
