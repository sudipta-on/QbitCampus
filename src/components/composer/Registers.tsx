import { useId, useRef, useState } from "react";
import { Minus, Plus, Rows3, X } from "lucide-react";
import { classical, freeName, MAX_BITS, MAX_QUBITS, nameProblem, quantum, setClassical, setQuantum, total, type Doc, type Reg } from "../../lib/composer";

const small = "flex size-9 shrink-0 items-center justify-center rounded-md text-muted enabled:hover:bg-sunken enabled:hover:text-ink disabled:opacity-35";

function Name({ value, others, onChange }: { value: string; others: string[]; onChange: (name: string) => void }) {
    const [draft, setDraft] = useState<string | null>(null);
    const problem = draft === null ? null : nameProblem(draft, others);
    const id = useId();
    const commit = () => { if (draft !== null && !problem && draft !== value) onChange(draft); setDraft(null); };
    return (
        <span className="min-w-0 flex-1">
            <input
                value={draft ?? value} maxLength={12} spellCheck={false} autoComplete="off" aria-label={`Name of register ${value}`} aria-invalid={!!problem} aria-describedby={problem ? id : undefined}
                onChange={(e) => setDraft(e.target.value)} onBlur={commit}
                onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape" && draft !== null) { setDraft(null); e.preventDefault(); } e.stopPropagation(); }}
                className={`h-9 w-full rounded-md border bg-surface px-2 font-mono text-base ${problem ? "border-danger" : ""}`}
            />
            {problem && <span id={id} role="alert" className="mt-1 block text-sm text-danger">{problem}</span>}
        </span>
    );
}

interface ListProps { title: string; unit: [one: string, many: string]; regs: Reg[]; taken: string[]; room: number; onChange: (next: (Reg & { was?: number })[]) => void; onAdd: () => void }

function List({ title, unit, regs, taken, room, onChange, onAdd }: ListProps) {
    const same = regs.map((r, was) => ({ ...r, was }));
    const put = (i: number, change: Partial<Reg>) => onChange(same.map((r, k) => (k === i ? { ...r, ...change } : r)));
    return (
        <section aria-label={title}>
            <div className="flex items-baseline justify-between">
                <h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3>
                <span className="text-sm tabular-nums text-muted">{total(regs)} of {total(regs) + room} {unit[1]}</span>
            </div>
            <ul className="mt-2 space-y-2">
                {regs.map((r, i) => (
                    <li key={i} className="flex items-start gap-1">
                        <Name value={r.name} others={taken.filter((n) => n !== r.name)} onChange={(name) => put(i, { name })} />
                        <button className={small} aria-label={`Shrink ${r.name}`} disabled={r.size === 1} onClick={() => put(i, { size: r.size - 1 })}><Minus size={16} /></button>
                        <span className="w-5 text-center text-base leading-9 tabular-nums" aria-label={`${r.name} has ${r.size} ${unit[r.size === 1 ? 0 : 1]}`}>{r.size}</span>
                        <button className={small} aria-label={`Grow ${r.name}`} disabled={!room} onClick={() => put(i, { size: r.size + 1 })}><Plus size={16} /></button>
                        <button className={small} aria-label={`Remove register ${r.name}`} disabled={regs.length === 1} onClick={() => onChange(same.filter((_, k) => k !== i))}><X size={16} /></button>
                    </li>
                ))}
            </ul>
            <button onClick={onAdd} disabled={!room} className="mt-2 flex h-10 items-center gap-2 rounded-md px-2 text-base font-medium text-action enabled:hover:bg-sunken disabled:opacity-40"><Plus size={16} aria-hidden="true" /> Add register</button>
        </section>
    );
}

/** Quantum and classical registers: names, sizes, and how many there are. */
export const REGISTERS = "registers";
export default function Registers({ doc, onChange }: { doc: Doc; onChange: (doc: Doc) => void }) {
    const id = REGISTERS;
    const button = useRef<HTMLButtonElement>(null);
    const [open, setOpen] = useState(false);
    const [qs, cs] = [quantum(doc), classical(doc)];
    const taken = [...qs, ...cs].map((r) => r.name);

    return (
        <>
            <button
                ref={button} popoverTarget={id} aria-expanded={open}
                className={`flex h-10 items-center gap-2 rounded-md px-3 text-base transition-colors hover:bg-sunken ${open ? "bg-sunken" : ""}`}
            >
                <Rows3 size={17} aria-hidden="true" /> Registers
            </button>
            <div
                id={id} popover="auto" role="dialog" aria-label="Registers" className="menu !w-80 !p-4"
                onBeforeToggle={(e) => {
                    if (e.newState !== "open") return;
                    const box = button.current!.getBoundingClientRect();
                    Object.assign(e.currentTarget.style, { left: `${Math.max(8, Math.min(box.left, innerWidth - 328))}px`, top: `${box.bottom + 8}px`, maxHeight: `${Math.max(280, innerHeight - box.bottom - 24)}px` });
                }}
                onToggle={(e) => setOpen(e.newState === "open")}
            >
                <List title="Quantum" unit={["qubit", "qubits"]} regs={qs} taken={taken} room={MAX_QUBITS - doc.qubits} onChange={(next) => onChange(setQuantum(doc, next))}
                    onAdd={() => onChange(setQuantum(doc, [...qs.map((r, was) => ({ ...r, was })), { name: freeName(doc, ["a", "b", "d", "e", "f", "g"]), size: 1 }]))} />
                <hr className="my-4" />
                <List title="Classical" unit={["bit", "bits"]} regs={cs} taken={taken} room={MAX_BITS - total(cs)} onChange={(next) => onChange(setClassical(doc, next))}
                    onAdd={() => onChange(setClassical(doc, [...cs.map((r, was) => ({ ...r, was })), { name: freeName(doc, ["m", "k", "n", "r", "v", "w"]), size: 1 }]))} />
                <p className="mt-3 text-sm text-muted">Measurements write to the classical bits. Choose which one in the gate’s settings.</p>
            </div>
        </>
    );
}
