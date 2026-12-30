import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useInView } from "framer-motion";
import GoArrow from "../common/GoArrow";
import { BenchScene, BlochScene } from "./scenes";

/** The composer has its own way in, under the circuit at the top of the page. */
const TOOLS = [
    { to: "/playground/bloch-sphere", title: "Bloch sphere", text: "One qubit is an arrow in a ball. Turn it with gates, then measure it.", Scene: BlochScene },
    { to: "/playground/bb84", title: "BB84", text: "Send a secret key on single photons, and catch whoever listens in.", Scene: BenchScene },
];
const touch = import.meta.env.SSR ? false : window.matchMedia("(hover: none)").matches;

/** One half of the panel. Its scene plays when pointed at, focused, or on touch scrolled into view, and leans a little with the mouse. */
function Tool({ tool: { to, title, text, Scene } }: { tool: (typeof TOOLS)[number] }) {
    const box = useRef<HTMLLIElement>(null);
    const seen = useInView(box, { amount: 0.6 });
    const lean = useRef({ x: 0, y: 0 });
    const [play, setPlay] = useState(0);
    const [over, setOver] = useState(false);
    useEffect(() => {
        if (!touch || !seen) return;
        const timer = setTimeout(() => setPlay((n) => n + 1), 200);
        return () => clearTimeout(timer);
    }, [seen]);
    const follow = (e: React.PointerEvent) => {
        const at = box.current!.getBoundingClientRect();
        lean.current = { x: ((e.clientX - at.left) / at.width) * 2 - 1, y: ((e.clientY - at.top) / at.height) * 2 - 1 };
    };
    return (
        <li ref={box}>
            <Link
                to={to} className="tool group flex h-full flex-col p-6 outline-offset-[-6px] md:p-9"
                onPointerEnter={(e) => { if (e.pointerType === "mouse") { follow(e); setOver(true); setPlay(play + 1); } }} onPointerMove={follow} onPointerLeave={() => setOver(false)}
                onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPlay(play + 1); }}
            >
                <span className="flex items-center justify-between gap-4">
                    <h3 className="text-2xl md:text-3xl">{title}</h3>
                    <GoArrow round />
                </span>
                <span className="mt-2 block max-w-sm text-base text-muted md:text-lg">{text}</span>
                <span className="mt-auto block h-56 pt-6 md:h-80 md:pt-8"><Scene play={play} lean={lean} awake={over} /></span>
            </Link>
        </li>
    );
}

export default function ToolGrid() {
    return (
        <section className="page py-16 md:py-24" aria-labelledby="tools-title">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="tools-title" className="max-w-xl text-3xl md:text-5xl">Tools to think with</h2>
                <Link to="/playground" className="text-link inline-flex min-h-11 items-center font-medium">Open the playground</Link>
            </div>
            <ul className="mt-8 grid overflow-hidden rounded-3xl border bg-surface max-md:divide-y md:grid-cols-2 md:divide-x">
                {TOOLS.map((t) => <Tool key={t.to} tool={t} />)}
            </ul>
        </section>
    );
}
