import { useId, useRef } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { HOME } from "../../lib/app";
import { replaySplash } from "../../lib/splash";

/**
 * QbitCampus mark: a gold qubit orbits a core, and the path it leaves is the ring of a Q.
 * Same drawing as public/brand/qbitcampus-mark.svg and the opening animation in index.html.
 */
export default function Logo({ size = 36 }: { size?: number }) {
    const id = useId();
    return (
        <svg viewBox="3 3 55 55" width={size} height={size} aria-hidden="true" className="logo overflow-visible">
            <defs>
                <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="8" y1="14" x2="50" y2="46">
                    <stop style={{ stopColor: "var(--mark-1)" }} />
                    <stop offset="0.55" style={{ stopColor: "var(--mark-2)" }} />
                    <stop offset="1" style={{ stopColor: "var(--mark-3)" }} />
                </linearGradient>
            </defs>
            <g className="logo-orbit">
                <path d="M33.82 49.63A20 20 0 1 1 49.63 33.82" fill="none" stroke={`url(#${id})`} strokeWidth="9" strokeLinecap="round" />
                <circle cx="48.4" cy="48.4" r="7" fill="var(--excited)" />
            </g>
            <circle className="logo-core" cx="30" cy="30" r="6.5" fill="var(--ink)" />
        </svg>
    );
}

/** Logo and name. The core leans towards the pointer, hovering sends the qubit round, and a press starts the app again. */
export function Brand({ className = "", compact = false }: { className?: string; compact?: boolean }) {
    const link = useRef<HTMLAnchorElement>(null);
    const reduced = useReducedMotion();

    const lean = (e: React.PointerEvent) => {
        const svg = link.current?.querySelector<SVGSVGElement>(".logo");
        if (!svg || reduced || e.pointerType !== "mouse") return;
        const box = svg.getBoundingClientRect();
        const x = e.clientX - (box.x + box.width / 2);
        const y = e.clientY - (box.y + box.height / 2);
        const reach = Math.min(4, Math.hypot(x, y) / 5) / (Math.hypot(x, y) || 1);
        svg.style.setProperty("--lean", `${(x * reach).toFixed(2)}px ${(y * reach).toFixed(2)}px`);
    };

    // Like opening the app again: the first page, at the top, starting from the icon
    const restart = (e: React.MouseEvent) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opening another tab
        const box = link.current!.querySelector(".logo")!.getBoundingClientRect();
        replaySplash(box.x + box.width / 2, box.y + box.height / 2);
        window.scrollTo(0, 0);
    };

    return (
        <Link
            ref={link} to={HOME} aria-label="QbitCampus home" onClick={restart} onPointerMove={lean}
            onPointerLeave={() => link.current?.querySelector<SVGSVGElement>(".logo")?.style.removeProperty("--lean")}
            className={`brand min-h-11 items-center gap-2.5 ${className}`}
        >
            <Logo size={compact ? 32 : 36} />
            {!compact && <span className="font-display text-xl tracking-tight"><b className="font-bold">Qbit</b>Campus</span>}
        </Link>
    );
}
