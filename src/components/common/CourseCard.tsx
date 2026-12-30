import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import GoArrow from "./GoArrow";
import CourseArt from "../quantum/CourseArt";
import { courses, type Course } from "../../lib/courses";
import type { Progress } from "../../lib/progress";

const LEVELS = ["Beginner", "Intermediate", "Advanced"];

export default function CourseCard({ course, progress }: { course: Course; progress?: Progress }) {
    const read = Math.round((progress?.read ?? 0) * 100);
    const started = read >= 2;
    const level = LEVELS.indexOf(course.category) + 1;
    const cover = Math.max(0, courses.indexOf(course)) % 3; // covers repeat after three courses

    return (
        <Link
            to={`/courses/${course.id}`}
            className="group flex flex-col overflow-hidden rounded-3xl bg-surface transition-[scale,box-shadow] duration-300 ease-out hover:shadow-[0_28px_56px_-28px_rgb(0_0_0/0.45)] active:scale-[0.985]"
        >
            <div className={`cover cover-${cover} h-52 overflow-hidden md:h-64`}>
                <div className="size-full p-6 transition-transform duration-700 ease-out group-hover:scale-106 md:p-8">
                    <CourseArt id={course.id} />
                </div>
            </div>
            <div className="flex flex-1 flex-col p-6 md:p-8">
                <h3 className="text-2xl md:text-[1.75rem]">{course.title}</h3>
                <p className="mt-2 text-muted">{course.description}</p>
                {!!course.tags?.length && (
                    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Topics">
                        {course.tags.map((t) => <li key={t} className="rounded-full bg-sunken px-3 py-1 text-sm text-muted">{t}</li>)}
                    </ul>
                )}
                <div className="mt-auto flex items-center justify-between gap-4 pt-6">
                    <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-base font-medium">
                        <span className="flex items-center gap-2">
                            {level > 0 && (
                                <span aria-hidden="true" className="flex items-end gap-[3px]">
                                    {LEVELS.map((_, i) => <span key={i} className={`w-1 rounded-full ${i < level ? "bg-action" : "bg-wire/50"}`} style={{ height: 7 + i * 4 }} />)}
                                </span>
                            )}
                            {course.category}
                        </span>
                        <span className="flex items-center gap-2"><Clock size={17} aria-hidden="true" className="text-muted" /> {course.duration}</span>
                    </p>
                    <GoArrow round />
                </div>
                {started && (
                    <div className="mt-4 flex items-center gap-3 text-base text-muted">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                            <div className="spectrum h-full rounded-full" style={{ width: `${read}%` }} />
                        </div>
                        <span className="tabular-nums">{read}% read</span>
                    </div>
                )}
            </div>
        </Link>
    );
}
