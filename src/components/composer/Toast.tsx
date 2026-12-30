import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X, type LucideIcon } from "lucide-react";
import type { Doc } from "../../lib/composer";

export interface Said {
    id: number;
    icon: LucideIcon;
    title: string;
    note?: string;
    /** Something went wrong, so it stays longer */
    bad?: boolean;
    /** The circuit as it was before. The alert offers the way back, for as long as nothing else has changed */
    from?: Doc;
    /** Its time is up */
    over?: boolean;
}
interface Props { said: Said | null; onBack: () => void; /** Closes that alert only, never one that has taken its place */ onClose: (id: number) => void; className?: string }

function Alert({ said, onBack, onClose }: { said: Said; onBack: Props["onBack"]; onClose: Props["onClose"] }) {
    const reduced = useReducedMotion();
    const [held, setHeld] = useState(false); // the mouse or the keyboard is on it, so it waits
    const { id, icon: Icon, title, note, bad, from } = said;
    const life = bad ? 6000 : from ? 4000 : 2400;
    useEffect(() => {
        if (held) return;
        const timer = setTimeout(() => onClose(id), life);
        return () => clearTimeout(timer);
    }, [held, life, id, onClose]);
    return (
        <motion.div
            className={`toast pointer-events-auto relative col-start-1 row-start-1 flex min-h-14 max-w-full items-center gap-3 overflow-hidden rounded-2xl py-2 pl-2 pr-2 ${bad ? "toast-bad" : ""}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97, transition: { duration: 0.16 } }}
            transition={reduced ? { duration: 0.1 } : { type: "spring", stiffness: 480, damping: 32 }}
            onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
            onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(id); } }}
        >
            <motion.span
                className="toast-tile flex size-10 shrink-0 items-center justify-center rounded-[10px]"
                initial={reduced ? false : { scale: 0.4, rotate: -25 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 420, damping: 18, delay: 0.06 }}
            ><Icon size={20} aria-hidden="true" /></motion.span>
            <span className="min-w-0 flex-1 pr-2 leading-snug">
                <b className="block text-base font-semibold">{title}</b>
                {note && <span className="toast-note block text-sm [overflow-wrap:anywhere]">{note}</span>}
            </span>
            {from && <button onClick={onBack} aria-label={`Undo: ${title}`} className="toast-back h-10 shrink-0 rounded-[10px] px-3.5 text-base font-semibold">Undo</button>}
            <button onClick={() => onClose(id)} aria-label="Close this alert" title="Close" className="toast-back flex size-10 shrink-0 items-center justify-center rounded-[10px]"><X size={18} /></button>
            {/* A photon crosses the wire while the alert lasts */}
            {!held && !reduced && <span aria-hidden="true" className="toast-wire" style={{ animationDuration: `${life}ms` }} />}
        </motion.div>
    );
}

/** One floating alert at a time. A new one takes the place of the last. */
export default function Toast({ said, onBack, onClose, className = "" }: Props) {
    return (
        <div role="status" aria-label="Alerts" className={`pointer-events-none fixed inset-x-3 z-50 grid justify-items-center ${className}`}>
            <AnimatePresence>{said && <Alert key={said.id} said={said} onBack={onBack} onClose={onClose} />}</AnimatePresence>
        </div>
    );
}
