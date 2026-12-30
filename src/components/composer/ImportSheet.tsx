import { useMemo, useRef, useState, type ReactNode } from "react";
import { FileUp, Minus, Plus, Shuffle } from "lucide-react";
import Choose from "../common/Choose";
import Sheet from "../common/Sheet";
import Slide from "../common/Slide";
import { append, arrange, depthOf, frames, MAX_QUBITS, type Doc } from "../../lib/composer";
import { circuitSvg } from "../../lib/drawing";
import { JOINS, make, pairs, PATTERNS, RECIPES, TURNS, USUAL, type Options, type Pattern, type Recipe } from "../../lib/library";
import { readQasm } from "../../lib/qasm";

export type Source = "library" | "qasm";
const SOURCES = [["library", "Circuit library"], ["qasm", "OpenQASM code"]] as const;
const GROUPS = [...new Set(RECIPES.map((r) => r.group))];
const SAMPLE = "OPENQASM 3.0;\ninclude \"stdgates.inc\";\n\nqubit[2] q;\nh q[0];\ncx q[0], q[1];";
const LAYERS = 8;

const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;
const field = "h-11 w-full rounded-md border bg-surface px-3 text-base";
const small = "flex size-11 shrink-0 items-center justify-center rounded-md text-muted enabled:hover:bg-sunken enabled:hover:text-ink disabled:opacity-35";

/** The links in the order they are made, as they look on the wires */
function Links({ pattern }: { pattern: Pattern }) {
    const all = pairs(4, pattern);
    const x = (i: number) => 4 + (i + 0.5) * (22 / all.length);
    const y = (q: number) => 5 + q * 6.6;
    // Every other pair is made at the same time
    const at = (i: number) => (pattern === "pairwise" ? (i < 2 ? 8 : 22) : x(i));
    return (
        <svg viewBox="0 0 30 30" width="28" height="28" fill="none" aria-hidden="true">
            <path d={[0, 1, 2, 3].map((q) => `M2 ${y(q)}H28`).join("")} stroke="var(--wire)" />
            {all.map(([a, b], i) => <path key={i} d={`M${at(i)} ${y(a)}V${y(b)}`} stroke="currentColor" strokeWidth="1.8" />)}
            {all.flatMap(([a, b], i) => [a, b].map((q) => <circle key={`${i}${q}`} cx={at(i)} cy={y(q)} r="1.9" fill="currentColor" />))}
        </svg>
    );
}
const LINKED: Record<Options["join"], string> = { CX: "Flips one qubit when the other is 1", CZ: "Turns the phase when both are 1", CRX: "Controlled RX, with an angle of its own", CRZ: "Controlled RZ, with an angle of its own", RZZ: "Phase that depends on whether they agree" };

function Stepper({ name, value, min, max, onChange }: { name: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
    return (
        <div role="group" aria-label={name}>
            <span className="block text-base font-medium">{name}</span>
            <div className="mt-1 flex h-11 items-center justify-between rounded-md border bg-surface">
                <button className={small} aria-label={`Fewer ${name.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={17} /></button>
                <output className="text-base font-medium tabular-nums">{value}</output>
                <button className={small} aria-label={`More ${name.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={17} /></button>
            </div>
        </div>
    );
}

function Choice<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
    return (
        <Slide role="group" aria-label={name} current={value} pill={pill} className="flex rounded-lg bg-sunken p-1">
            {options.map(([id, label]) => <button key={id} aria-pressed={value === id} onClick={() => onChange(id)} className={`h-10 flex-1 whitespace-nowrap rounded-md px-3 text-base transition-colors ${value === id ? "font-medium" : "text-muted hover:text-ink"}`}>{label}</button>)}
        </Slide>
    );
}

interface Props {
    source: Source | null;
    /** The button it was opened from */
    from: { x: number; y: number } | null;
    doc: Doc;
    onSource: (s: Source) => void;
    onClose: () => void;
    /** `ids` are the new gates, when they were added to what was there */
    onDone: (doc: Doc, name: string, ids: number[] | null) => void;
}

/** Brings a whole circuit in: one of the well-known ones, or OpenQASM from elsewhere. */
export default function ImportSheet({ source, from, doc, onSource, onClose, onDone }: Props) {
    const [id, setId] = useState(RECIPES[0].id);
    const [options, setOptions] = useState<Options>({ ...USUAL, ...RECIPES[0].usual, qubits: Math.max(2, doc.qubits) });
    const [text, setText] = useState("");
    const [name, setName] = useState("Imported circuit");
    const [place, setPlace] = useState<"end" | "replace">("end");
    const [peek, setPeek] = useState<Partial<Options> | null>(null); // an option being looked at in an open list
    const file = useRef<HTMLInputElement>(null);

    const recipe = RECIPES.find((r) => r.id === id)!;
    const set = (change: Partial<Options>) => setOptions((o) => ({ ...o, ...change }));
    const choose = (next: Recipe) => { setId(next.id); set({ ...USUAL, ...next.usual, qubits: options.qubits, seed: options.seed }); };
    const uses = (k: Recipe["knobs"][number]) => recipe.knobs.includes(k);

    const found = useMemo((): { doc: Doc; angles?: number } | string | null => {
        if (source === "qasm") {
            if (!text.trim()) return null;
            const read = readQasm(text);
            return typeof read === "string" ? read : { doc: read };
        }
        const made = make(RECIPES.find((r) => r.id === id)!, { ...options, ...peek });
        return typeof made === "string" ? made : { doc: { qubits: options.qubits, ops: made.ops }, angles: made.angles };
    }, [source, text, id, options, peek]);
    const ready = found && typeof found !== "string" ? found : null;
    const shown = useMemo(() => {
        if (!ready) return null;
        const placed = arrange(ready.doc);
        const depth = depthOf(placed);
        return { depth, gates: ready.doc.ops.length, picture: `data:image/svg+xml,${encodeURIComponent(circuitSvg(ready.doc, placed, frames(ready.doc, placed), depth))}` };
    }, [ready]);

    const empty = !doc.ops.length;
    const joined = useMemo(() => (ready && !empty && place === "end" ? append(doc, ready.doc) : null), [ready, empty, place, doc]);
    const problem = typeof found === "string" ? found : typeof joined === "string" ? joined : null;
    const title = source === "qasm" ? name : recipe.name;
    const finish = () => {
        if (!ready || problem) return;
        if (joined && typeof joined !== "string") onDone(joined.doc, title, joined.ids);
        else onDone(ready.doc, title, null);
    };
    const read = async (from: File | undefined) => {
        if (!from) return;
        setText(from.size > 100_000 ? "// This file is too big for the composer" : await from.text());
        setName(from.name.replace(/\.\w+$/, "").slice(0, 60) || "Imported circuit");
    };

    const note = joined && typeof joined !== "string" ? [
        joined.doc.qubits > doc.qubits && `Your circuit grows from ${doc.qubits} to ${joined.doc.qubits} qubits.`,
        doc.ops.some((o) => o.gate === "M") && "Your circuit already measures, so these gates come after that.",
    ].filter(Boolean).join(" ") : "";

    const knobs: ReactNode = (
        <div className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-3">
            <Stepper name="Qubits" value={options.qubits} min={1} max={MAX_QUBITS} onChange={(qubits) => set({ qubits })} />
            {uses("reps") && <Stepper name="Layers" value={options.reps} min={1} max={LAYERS} onChange={(reps) => set({ reps })} />}
            {uses("pattern") && (
                <Choose label="Which qubits link" className="max-sm:col-span-2" value={options.pattern} onChange={(pattern) => set({ pattern })} onPeek={(pattern) => setPeek(pattern && { pattern })}
                    options={(Object.keys(PATTERNS) as Pattern[]).map((p) => ({ value: p, name: PATTERNS[p].name, note: PATTERNS[p].does, picture: <Links pattern={p} /> }))} />
            )}
            {uses("join") && (
                <Choose label="Linking gate" className="max-sm:col-span-2" value={options.join} onChange={(join) => set({ join })} onPeek={(join) => setPeek(join && { join })} options={JOINS.map((j) => ({ value: j, name: j, note: LINKED[j] }))} />
            )}
            {uses("turns") && (
                <div role="group" aria-label="Rotations" className="max-sm:col-span-2">
                    <span className="block text-base font-medium">Rotations</span>
                    <div className="mt-1 grid grid-cols-4 gap-1.5">
                        {TURNS.map((t) => { const on = options.turns.includes(t); return <button key={t} aria-pressed={on} onClick={() => set({ turns: on ? options.turns.filter((x) => x !== t) : [...options.turns, t] })} className={`h-11 rounded-md text-base font-medium transition-colors ${on ? "bg-action text-on-action" : "bg-sunken text-muted hover:text-ink"}`}>{t}</button>; })}
                    </div>
                </div>
            )}
            {uses("last") && (
                <label className="flex min-h-11 items-center gap-3 self-end max-sm:col-span-2 text-base"><input type="checkbox" checked={options.last} onChange={(e) => set({ last: e.target.checked })} className="size-5 accent-(--action)" />End with rotations</label>
            )}
            {(uses("angles") || uses("shuffle")) && (
                <div className="col-span-2 lg:col-span-3">
                    <span className="text-base font-medium">{recipe.group === "Loading data" ? "Data" : uses("shuffle") ? "Gates" : "Angles"}</span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                        {uses("angles") && <Choice name="Angles" value={options.angles} onChange={(angles) => set({ angles })} options={[["random", "Random"], ["zero", "Zeros"], ["own", "Your own"]]} />}
                        {(uses("shuffle") || options.angles === "random") && <button onClick={() => set({ seed: options.seed + 1 })} className="flex h-11 items-center gap-2 rounded-md px-3 text-base font-medium text-action hover:bg-sunken"><Shuffle size={17} aria-hidden="true" /> Shuffle</button>}
                        {uses("angles") && options.angles === "own" && <input value={options.own} onChange={(e) => set({ own: e.target.value })} aria-label="Your angles" aria-invalid={!!problem} placeholder="pi/4, 0.3, 90°" maxLength={600} spellCheck={false} autoComplete="off" autoCapitalize="off" className={`${field} min-w-40 flex-1 font-mono sm:w-auto`} />}
                    </div>
                    {uses("angles") && options.angles === "own" && ready && <p className="mt-1.5 text-base text-muted">{ready.angles} {ready.angles === 1 ? "angle is" : "angles are"} needed. A shorter list starts again from the beginning.</p>}
                </div>
            )}
        </div>
    );

    return (
        <Sheet open={source !== null} onClose={onClose} title="Import a circuit" wide from={from}>
            <Choice name="Where from" value={source ?? "library"} onChange={onSource} options={SOURCES} />
            <div className={`mt-4 ${source === "qasm" ? "" : "md:grid md:grid-cols-[15rem_1fr] md:gap-7"}`}>
                {source !== "qasm" && (
                    <div>
                        <Choose label="Circuit" className="md:hidden" value={id} onChange={(next) => choose(RECIPES.find((r) => r.id === next)!)}
                            options={RECIPES.map((r, i) => ({ value: r.id, name: r.name, heading: r.group === RECIPES[i - 1]?.group ? undefined : r.group }))} />
                        <div className="max-md:hidden">
                            {GROUPS.map((g) => (
                                <div key={g} role="group" aria-label={g} className="mb-3">
                                    <h3 className="px-3 font-sans text-sm font-normal tracking-normal text-muted">{g}</h3>
                                    {RECIPES.filter((r) => r.group === g).map((r) => <button key={r.id} aria-pressed={r.id === id} onClick={() => choose(r)} className={`block min-h-10 w-full rounded-md px-3 text-left text-base transition-colors ${r.id === id ? "bg-tint font-medium text-action" : "hover:bg-sunken"}`}>{r.name}</button>)}
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                <div className="min-w-0 max-md:mt-4">
                    {source === "qasm" ? (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-base text-muted">Paste OpenQASM 2 or 3, from Qiskit or anywhere else.</p>
                                <button onClick={() => file.current?.click()} className="flex h-11 items-center gap-2 rounded-md px-3 text-base font-medium text-action hover:bg-sunken"><FileUp size={18} aria-hidden="true" /> Open a file</button>
                                <input ref={file} type="file" accept=".qasm,.txt,text/plain" hidden aria-label="OpenQASM file" onChange={(e) => { read(e.target.files?.[0]); e.target.value = ""; }} />
                            </div>
                            <textarea value={text} onChange={(e) => { setText(e.target.value); setName("Imported circuit"); }} aria-label="OpenQASM code" aria-invalid={!!problem} placeholder={SAMPLE} rows={9} spellCheck={false} autoComplete="off" autoCapitalize="off" className="mt-2 block w-full resize-y rounded-md border bg-surface p-3 font-mono text-sm leading-6" />
                        </>
                    ) : (
                        <>
                            <h3 className="text-2xl max-md:hidden">{recipe.name}</h3>
                            <p className="mb-5 mt-1 max-w-[70ch] text-base text-muted">{recipe.about}</p>
                            {knobs}
                        </>
                    )}
                    <p role="status" className={`mt-4 min-h-6 text-base ${problem ? "text-danger" : "tabular-nums text-muted"}`}>{problem ?? (shown ? `${shown.gates} ${shown.gates === 1 ? "gate" : "gates"} in ${shown.depth} ${shown.depth === 1 ? "column" : "columns"} on ${ready!.doc.qubits} ${ready!.doc.qubits === 1 ? "qubit" : "qubits"}` : "")}</p>
                    {shown && (
                        <div tabIndex={0} role="group" aria-label="Preview" className="mt-2 flex h-56 items-center overflow-auto rounded-md border bg-white">
                            <img src={shown.picture} alt={`Drawing of ${title}`} className="m-auto h-auto max-h-none max-w-none" style={{ zoom: ready!.doc.qubits > 3 ? 0.62 : 0.85 }} />
                        </div>
                    )}
                </div>
            </div>
            <div className="sticky -bottom-6 -mx-5 -mb-6 mt-4 flex flex-wrap items-center justify-end gap-3 border-t bg-surface px-5 py-3">
                {!empty && <Choice name="Where it goes" value={place} onChange={setPlace} options={[["end", "Add to the end"], ["replace", "Replace"]]} />}
                {note && <p className="order-first text-base text-muted max-md:w-full md:mr-auto md:max-w-sm">{note}</p>}
                <button onClick={finish} disabled={!ready || !!problem} className="btn btn-primary !min-h-11 text-base disabled:opacity-40 max-sm:w-full">{!empty && place === "end" ? "Add to the circuit" : empty ? "Import" : "Replace the circuit"}</button>
            </div>
        </Sheet>
    );
}
