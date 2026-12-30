import { useId } from "react";
import Menu from "../common/Menu";
import { presets } from "../../lib/observable";

interface Props {
    text: string;
    qubits: number;
    names: string[];
    problem: string | null;
    /** Something was measured before this point */
    collapsed: boolean;
    onText: (text: string) => void;
    /** Ready-made ones that only fit here */
    more?: { name: string; note: string; text: string }[];
}

/** Where an observable is typed, or picked from a few usual ones. */
export default function ObservableField({ text, qubits: n, names, problem, collapsed, onText, more = [] }: Props) {
    const id = useId();
    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <label className="flex h-10 min-w-48 flex-1 items-center gap-2 rounded-md border bg-surface px-3 focus-within:border-action">
                    <span className="shrink-0 text-base text-muted">Observable</span>
                    <input value={text} onChange={(e) => onText(e.target.value)} maxLength={300} spellCheck={false} autoComplete="off" autoCapitalize="characters" aria-label="Observable" aria-invalid={!!problem} aria-describedby={`${id}-help`} className="h-full min-w-0 flex-1 bg-transparent font-mono text-base outline-none" />
                </label>
                <Menu align="end" name="Ready-made observables" label="Examples" className="flex h-10 items-center gap-1.5 rounded-md px-2.5 text-base hover:bg-sunken" items={[...more, ...presets(n)].map((p) => ({ label: p.name, note: p.note, onSelect: () => onText(p.text) }))} />
            </div>
            <p id={`${id}-help`} aria-live="polite" className={`mt-1.5 text-sm ${problem ? "text-danger" : "text-muted"}`}>{problem ?? <>{n > 1 ? <>Write <span className="font-mono">{"Z".repeat(n - 1)}X</span> with {names[0]} last, or name qubits by number: <span className="font-mono">0.5 Z0 Z1 + X0</span>.</> : <>Add products with + and −, such as <span className="font-mono">Z + 0.5 X</span>.</>}{collapsed && " Measurements on the circuit have already collapsed their qubits."}</>}</p>
        </>
    );
}
