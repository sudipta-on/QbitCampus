import { motion, useReducedMotion } from "framer-motion";

/** Cover figure per course, drawn on as it scrolls into view. Sits on a dark gradient. */
export default function CourseArt({ id }: { id: string }) {
    const still = useReducedMotion();
    const draw = (delay = 0, duration = 0.9) => ({
        initial: still ? false : ({ pathLength: 0, opacity: 0 } as const),
        whileInView: { pathLength: 1, opacity: 1 },
        viewport: { once: true, amount: 0.5 },
        transition: { pathLength: { delay, duration, ease: "easeInOut" as const }, opacity: { delay, duration: 0.01 } },
    });
    const pop = (delay: number) => ({
        initial: still ? false : ({ opacity: 0, scale: 0.6 } as const),
        whileInView: { opacity: 1, scale: 1 },
        viewport: { once: true, amount: 0.5 },
        transition: { delay, duration: 0.25 },
    });

    if (id === "vqe") {
        // An energy landscape seen from above, and the optimiser's walk down to its lowest point
        const walk = Array.from({ length: 9 }, (_, i) => {
            const r = Math.exp(-i * 0.42);
            const a = 2.5 + i * 0.5;
            return { x: 196 + 168 * r * Math.cos(a), y: 92 + 74 * r * Math.sin(a) };
        });
        return (
            <svg viewBox="0 0 360 180" className="size-full" fill="none" aria-hidden="true">
                <g transform="translate(196 92) rotate(-14)" stroke="#fff" strokeWidth="1.5">
                    {Array.from({ length: 9 }, (_, i) => (
                        <ellipse key={i} rx={14 + i * 25} ry={8 + i * 14.5} strokeOpacity={0.62 - i * 0.055} />
                    ))}
                </g>
                <motion.path
                    d={walk.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("")}
                    stroke="#ffd27a" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" {...draw(0.1, 1.3)}
                />
                {walk.map((p, i) => (
                    <motion.circle key={i} cx={p.x} cy={p.y} r={i === walk.length - 1 ? 8 : 5} fill={i === walk.length - 1 ? "#fff" : "#ffd27a"} {...pop(0.1 + i * 0.15)} />
                ))}
            </svg>
        );
    }

    // Bell-state circuit: H, CNOT, measure both
    return (
        <svg viewBox="0 0 360 180" className="size-full" fill="none" aria-hidden="true">
            <g stroke="#fff" strokeWidth="2.5">
                <motion.path d="M0 58H360" strokeOpacity="0.75" {...draw(0, 1)} />
                <motion.path d="M0 124H360" strokeOpacity="0.75" {...draw(0.1, 1)} />
                <motion.path d="M184 58V141" {...draw(0.8, 0.4)} />
            </g>
            <motion.g {...pop(0.5)}>
                <rect x="72" y="33" width="50" height="50" rx="9" fill="#fff" />
                <path d="M88 46v24M106 46v24M88 58h18" stroke="#0b57d0" strokeWidth="4" strokeLinecap="round" />
            </motion.g>
            <motion.circle cx="184" cy="58" r="9" fill="#fff" {...pop(0.8)} />
            <motion.circle cx="184" cy="124" r="18" stroke="#fff" strokeWidth="2.5" {...pop(1.1)} />
            {[58, 124].map((y, i) => (
                <motion.g key={y} {...pop(1.25 + i * 0.1)}>
                    <rect x="246" y={y - 25} width="50" height="50" rx="9" fill="#ffd27a" />
                    <path d={`M257 ${y + 10}a14 14 0 0 1 28 0M271 ${y + 10}l9-18`} stroke="#16191a" strokeWidth="3" strokeLinecap="round" />
                </motion.g>
            ))}
        </svg>
    );
}
