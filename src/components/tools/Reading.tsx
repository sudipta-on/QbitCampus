import { useEffect, useRef } from "react";
import { X } from "lucide-react";

/** One question and its answer */
export const Part = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t py-4 first:border-0 first:pt-0"><h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3><div className="mt-1.5 space-y-2.5 text-base text-muted [&_b]:font-semibold [&_b]:text-ink">{children}</div></section>
);
/** A formula or example that stands on its own */
export const Sum = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg bg-sunken px-3 py-2.5 text-center text-lg text-ink">{children}</p>;

/** The theory behind a tool: a panel beside it, or the whole screen on a phone */
export default function Reading({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
    const close = useRef<HTMLButtonElement>(null);
    useEffect(() => { close.current?.focus({ preventScroll: true }); }, []);
    return (
        <section aria-labelledby="theory-title" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }} className="flex shrink-0 flex-col bg-surface max-lg:fixed max-lg:inset-0 max-lg:z-40 max-lg:pt-[var(--safe-t)] lg:w-104 lg:border-l">
            <div className="flex h-12 shrink-0 items-center justify-between border-b pl-4 pr-1.5 md:pl-5">
                <h2 id="theory-title" className="text-lg">What is going on</h2>
                <button ref={close} onClick={onClose} aria-label="Close the theory" title="Close" className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink"><X size={19} /></button>
            </div>
            <div tabIndex={0} role="region" aria-label="Theory" className="min-h-0 flex-1 overflow-y-auto p-4 outline-offset-[-3px] md:p-5">{children}</div>
        </section>
    );
}
