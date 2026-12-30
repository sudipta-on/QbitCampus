import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import CourseCard from "../common/CourseCard";
import { courses } from "../../lib/courses";
import { allProgress } from "../../lib/progress";

const wide = import.meta.env.SSR ? null : window.matchMedia("(min-width: 1024px)");

/** One of a pair: it starts tucked against its partner, like cards in a hand, and scrolling deals it out. */
function Dealt({ side, progress, children }: { side: -1 | 1; progress: MotionValue<number>; children: React.ReactNode }) {
    const off = useReducedMotion() || !wide?.matches;
    const x = useTransform(progress, [0, 1], [off ? "0%" : `${-side * 38}%`, "0%"]);
    const rotate = useTransform(progress, [0, 1], [off ? 0 : side * 5, 0]);
    return <motion.div style={{ x, rotate }} className="grid origin-bottom">{children}</motion.div>;
}

export default function CourseFan() {
    const row = useRef<HTMLDivElement>(null);
    const { scrollYProgress } = useScroll({ target: row, offset: ["start 0.95", "start 0.4"] });
    const progress = allProgress();
    return (
        <div ref={row} className="mt-8 grid gap-6 lg:grid-cols-2">
            {courses.map((c, i) => <Dealt key={c.id} side={i % 2 ? 1 : -1} progress={scrollYProgress}><CourseCard course={c} progress={progress[c.id]} /></Dealt>)}
        </div>
    );
}
