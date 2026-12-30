import { ArrowLeft, Check, MousePointerClick, X } from "lucide-react";

interface Props {
    at: number;
    count: number;
    title: string;
    children: React.ReactNode;
    /** Something to try. The guide never does it for you, and never waits for it either */
    task?: React.ReactNode;
    /** What to say once it has been tried */
    did?: React.ReactNode;
    /** One step on or back; past either end closes the guide */
    onGo: (to: number) => void;
    onClose: () => void;
    className?: string;
    /** A handle to move it by */
    grip?: React.ReactNode;
}

/** One stop of a tool's tour. The tool marks the part it is about with the class `guided`. */
export default function Guide({ at, count, title, children, task, did, onGo, onClose, className = "", grip }: Props) {
    const last = at === count - 1;
    return (
        <section
            aria-label="Tour" className={`shrink-0 bg-surface px-4 py-2.5 ${className}`}
            onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
        >
            <div className="flex items-center gap-1.5">
                {grip}
                <span aria-hidden="true" className="flex flex-1 gap-1">{Array.from({ length: count }, (_, i) => <span key={i} className={`h-1 max-w-8 flex-1 rounded-full transition-colors duration-300 ${i <= at ? "bg-action" : "bg-line"}`} />)}</span>
                <span className="whitespace-nowrap px-1.5 text-sm tabular-nums text-muted">{at + 1} of {count}</span>
                {at > 0 && <button onClick={() => onGo(at - 1)} aria-label="Back one stop" title="Back" className="flex size-10 items-center justify-center rounded-lg bg-sunken hover:bg-line"><ArrowLeft size={18} /></button>}
                <button autoFocus onClick={() => (last ? onClose() : onGo(at + 1))} className={`h-10 rounded-lg bg-action px-4 text-base font-medium text-on-action transition-colors hover:bg-action-hover ${did ? "tour-next" : ""}`}>{last ? "Finish" : "Next"}</button>
                <button onClick={onClose} aria-label="End the tour" title="End the tour" className="-mr-1 flex size-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><X size={18} /></button>
            </div>
            <div aria-live="polite" className="mt-1.5">
                <h2 className="font-sans text-base font-semibold tracking-normal">{title}</h2>
                <p className="text-sm leading-snug text-muted">{children}</p>
                {task && (
                    <p className={`mt-1 flex items-start gap-1.5 text-sm font-medium leading-snug ${did ? "text-ink" : "text-action"}`}>
                        {did ? <Check size={16} aria-hidden="true" className="mt-px shrink-0 text-action" /> : <MousePointerClick size={16} aria-hidden="true" className="mt-px shrink-0" />}
                        <span>{did ?? task}</span>
                    </p>
                )}
            </div>
        </section>
    );
}
