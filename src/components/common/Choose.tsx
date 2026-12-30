import { useId, type ReactNode } from "react";
import Menu from "./Menu";

export interface Choice<T extends string> { value: T; name: string; note?: string; picture?: ReactNode; heading?: string }
interface Props<T extends string> {
    label: string;
    value: T;
    options: readonly Choice<T>[];
    onChange: (value: T) => void;
    /** The option being looked at while the list is open, so the page can show what it would do */
    onPeek?: (value: T | null) => void;
    /** Label beside the field instead of above it */
    inline?: boolean;
    className?: string;
}

/** A form field that opens its list right where it was pressed. */
export default function Choose<T extends string>({ label, value, options, onChange, onPeek, inline = false, className = "" }: Props<T>) {
    const id = useId();
    const now = options.find((o) => o.value === value)!;
    return (
        <div className={`min-w-0 text-base ${inline ? "flex items-center gap-2" : ""} ${className}`}>
            <span id={id} className={inline ? "shrink-0 text-muted" : "block font-medium"}>{label}</span>
            <Menu
                fit name={`${label}: ${now.name}`}
                label={<>{now.picture && <span className="flex size-7 shrink-0 items-center justify-center text-action">{now.picture}</span>}<span className="min-w-0 flex-1 truncate text-left">{now.name}</span></>}
                items={options.map((o) => ({ label: o.name, note: o.note, icon: o.picture, heading: o.heading, selected: o.value === value, onSelect: () => onChange(o.value) }))}
                onPeek={onPeek && ((item) => onPeek(item ? options.find((o) => o.name === item.label)!.value : null))}
                className={`flex items-center gap-2 rounded-md border bg-surface pl-3 pr-2.5 text-base transition-colors hover:border-action aria-expanded:border-action ${inline ? "h-10 min-w-0 flex-1 max-lg:h-11" : "mt-1 h-11 w-full"}`}
            />
        </div>
    );
}
