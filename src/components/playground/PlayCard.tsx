import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import GoArrow from "../common/GoArrow";

interface Props { title: string; text: string; to: string; art?: (active: boolean) => ReactNode }

const canHover = window.matchMedia("(hover: hover)");

/** One picture, one title, one line. The picture moves on hover or focus; on touch screens, on scrolling into view. */
export default function PlayCard({ title, text, to, art }: Props) {
    const [active, setActive] = useState(false);
    const events = {
        onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setActive(true); },
        onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setActive(false); },
        onFocus: (e: React.FocusEvent) => { if (e.currentTarget.matches(":focus-visible")) setActive(true); },
        onBlur: () => setActive(false),
    };

    return (
        <motion.div
            viewport={{ amount: 0.75 }}
            onViewportEnter={() => { if (!canHover.matches) setActive(true); }}
            onViewportLeave={() => { if (!canHover.matches) setActive(false); }}
        >
            <Link to={to} className="tile flex h-full w-full flex-col rounded-3xl p-6 transition-[translate,scale,box-shadow] duration-300 ease-out active:scale-[0.98] md:p-7" {...events}>
                <span className="flex items-start justify-between gap-4">
                    <span>
                        <h2 className="text-3xl lg:text-[1.6rem]">{title}</h2>
                        <span className="text-muted mt-2 block text-lg">{text}</span>
                    </span>
                    <GoArrow round />
                </span>
                {art && <span className="mt-6 block h-60 w-full md:mt-8 md:h-80 lg:h-72">{art(active)}</span>}
            </Link>
        </motion.div>
    );
}
