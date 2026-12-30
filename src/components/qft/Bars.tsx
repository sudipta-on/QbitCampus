import { percent } from "./look";

interface Props {
    title: string;
    note?: string;
    /** Share of the chance at each place. Unknown ones are null */
    values: (number | null)[];
    /** Hollow bars behind, for what theory expects */
    ghost?: number[];
    chosen?: number | null;
    /** Places drawn in gold */
    gold?: number[];
    label: (k: number) => string;
    onPick?: (k: number) => void;
    className?: string;
}

/** The chance of each answer. The tallest one fills the height, and its number is written on it. */
export default function Bars({ title, note, values, ghost, chosen, gold = [], label, onPick, className = "" }: Props) {
    const top = Math.max(0.12, ...values.map((v) => v ?? 0), ...(ghost ?? []));
    const close = values.length > 8;
    return (
        <section aria-label={title} className={`bg-surface px-3 pb-3 pt-2 md:px-6 ${className}`}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4"><b className="text-base font-semibold">{title}</b>{note && <span className="text-sm text-muted">{note}</span>}</p>
            <ul className={`mt-1 flex h-32 ${close ? "gap-0.5 md:gap-1.5" : "gap-1.5 md:gap-3"}`}>
                {values.map((v, k) => {
                    const inside = (
                        <>
                            <span className="relative flex w-full flex-1 items-end">
                                <span className="absolute inset-x-0 bottom-0 h-px bg-line" />
                                {ghost && <span className="absolute inset-x-0 bottom-0 rounded-t-[4px] border border-b-0 border-dashed border-wire" style={{ height: `${(ghost[k] / top) * 82}%` }} />}
                                {v === null ? <span className="mx-auto mb-1.5 text-base text-wire">?</span> : <span className={`relative w-full rounded-t-[4px] transition-[height] duration-300 ${gold.includes(k) ? "bg-excited" : "bg-action"}`} style={{ height: `${(v / top) * 82}%`, minHeight: v > 0.0005 ? 2 : 0 }}>{v >= 0.045 && v > top * 0.18 && <span className={`absolute inset-x-0 bottom-full text-center tabular-nums ${close ? "text-xs max-md:hidden" : "text-sm"}`}>{percent(v)}</span>}</span>}
                            </span>
                            <span className={`mt-1 block w-full rounded-md text-center text-sm tabular-nums ${chosen === k ? "bg-tint font-semibold text-action" : "text-muted"}`}>{k}</span>
                        </>
                    );
                    return (
                        <li key={k} className="flex min-w-0 flex-1">
                            {onPick ? <button onClick={() => onPick(k)} aria-pressed={chosen === k} aria-label={label(k)} className="flex w-full flex-col rounded-md outline-offset-[-2px] hover:bg-sunken/70">{inside}</button> : <span role="img" aria-label={label(k)} className="flex w-full flex-col">{inside}</span>}
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
