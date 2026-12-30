import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import GoArrow from "../common/GoArrow";

interface Props { title: string; text: string; to: string; /** Takes a whole row, with the words beside the picture */ wide?: boolean; art?: (active: boolean) => ReactNode }

const canHover = window.matchMedia("(hover: hover)");

/** One picture, one title, one line. The picture moves on hover or focus; on touch screens, on scrolling into view. */
export default function PlayCard({ title, text, to, wide = false, art }: Props) {
    const [active, setActive] = useState(false);
    const events = {
        onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setActive(true); },
        onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === "mouse") setActive(false); },
        onFocus: (e: React.FocusEvent) => { if (e.currentTarget.matches(":focus-visible")) setActive(true); },
        onBlur: () => setActive(false),
    };

    return (
        <motion.div
            className={wide ? "md:col-span-2" : ""}
            viewport={{ amount: 0.75 }}
            onViewportEnter={() => { if (!canHover.matches) setActive(true); }}
            onViewportLeave={() => { if (!canHover.matches) setActive(false); }}
        >
            <Link to={to} className={`tile group flex h-full w-full flex-col-reverse overflow-hidden rounded-3xl transition-[translate,scale,box-shadow,border-color] duration-300 ease-out active:scale-[0.985] ${wide ? "md:flex-row" : ""}`} {...events}>
                <span className={`flex gap-4 p-5 md:p-7 ${wide ? "items-center justify-between md:w-[calc(50%-0.75rem)] md:flex-col md:items-start md:p-9" : "flex-1 items-center justify-between"}`}>
                    <span className="min-w-0">
                        <h2 className={`text-2xl lg:text-3xl ${wide ? "md:text-4xl lg:text-5xl" : ""}`}>{title}</h2>
                        <span className="mt-1.5 block text-base text-muted lg:text-lg">{text}</span>
                    </span>
                    <GoArrow round />
                </span>
                {art && (
                    <span className={`play-stage block p-5 md:p-7 ${wide ? "h-60 md:h-80 md:flex-1 lg:h-96" : "h-60 md:h-72 lg:h-88"}`}>{art(active)}</span>
                )}
            </Link>
        </motion.div>
    );
}
