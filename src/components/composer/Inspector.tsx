import { ArrowRight, Copy, Plus, SquareDashed, Trash2, Ungroup, X } from "lucide-react";
import Menu from "../common/Menu";
import AngleDial from "./AngleDial";
import { Tile } from "./Glyph";
import PowerEditor, { type Study } from "./PowerEditor";
import type { Clock } from "./useClock";
import type { Tool } from "./Palette";
import PhaseDisk, { type Probe } from "./PhaseDisk";
import { matrix, part, type Readout } from "../../lib/engine";
import { powerAt } from "../../lib/power";
import { turnOf } from "../../lib/phase";
import { canControl, canPower, canWhen, CONTROL, CONTROL_DOES, doesOf, GATES, IF, IF_DOES, isTimed, nameOf, pieceOf, spans, TIMED, whenText, type Op, type Placed, type Reg, type When } from "../../lib/composer";

const WAITS = [1, 5, 20, 50, 100, 200];

/** Matrix entries the way a textbook prints them, where that is short */
function entry([re, im]: [number, number]): string {
    const n = (x: number) => (Math.abs(Math.abs(x) - Math.SQRT1_2) < 1e-6 ? "1/√2" : String(Number(Math.abs(x).toFixed(2))));
    const [r, i] = [Math.abs(re) > 5e-4, Math.abs(im) > 5e-4];
    if (!r && !i) return "0";
    const real = r ? `${re < 0 ? "-" : ""}${n(re)}` : "";
    const imag = i ? `${im < 0 ? "-" : r ? "+" : ""}${Math.abs(Math.abs(im) - 1) < 1e-6 ? "" : n(im)}i` : "";
    return real + imag;
}

function Matrix({ op, t }: { op: Op; t: number }) {
    return (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-base text-muted">{op.controls ? "Matrix on the target" : "Matrix"}</span>
            <div className="ml-auto grid grid-cols-2 gap-x-3 gap-y-1 rounded-md border-x-2 border-ink px-2.5 py-1 text-center text-sm tabular-nums">
                {(op.power ? part(op.gate, op.params, powerAt(op.power, t)) : matrix(op.gate, op.params)).map((x, i) => <span key={i} className={op.power && "min-w-22"}>{entry(x)}</span>)}
            </div>
        </div>
    );
}

/** When the gate runs: always, or only if a classical bit or register was read as something */
function Waits({ op, bits, regs, read, onWhen }: { op: Placed; bits: string[]; regs: Reg[]; read: boolean; onWhen: (when: When | undefined) => void }) {
    const { when } = op;
    const size = when?.on === "reg" ? regs[when.at].size : 1;
    const wide = regs.map((r, at) => ({ ...r, at })).filter((r) => r.size > 1);
    const what = when ? (when.on === "bit" ? bits[when.at] : regs[when.at].name) : "Always";
    return (
        <div className="mt-3">
            <h3 className="mb-1 font-sans text-sm font-normal tracking-normal text-muted">{when ? "Runs only if" : "Runs"}</h3>
            <div className="flex items-center gap-2">
                <Menu
                    name={`Runs: ${when ? `if ${whenText(when, regs)}` : "always"}`} className={picker} label={<span className="truncate font-semibold">{what}</span>}
                    items={[
                        { label: "Always", selected: !when, onSelect: () => onWhen(undefined) },
                        ...bits.map((b, at) => ({ label: `If ${b}`, note: at ? undefined : "One classical bit", divider: !at, selected: when?.on === "bit" && when.at === at, onSelect: () => onWhen({ on: "bit", at, value: when?.on === "bit" ? when.value : 1 }) })),
                        ...wide.map((r, i) => ({ label: `If ${r.name}`, note: `All ${r.size} bits, as a number`, divider: !i, selected: when?.on === "reg" && when.at === r.at, onSelect: () => onWhen({ on: "reg", at: r.at, value: when?.on === "reg" ? when.value & (2 ** r.size - 1) : 1 }) })),
                    ]}
                />
                {when && <span className="text-base text-muted">is</span>}
                {when?.on === "bit" && (
                    <div role="group" aria-label="Value of the bit" className="flex shrink-0 gap-1">
                        {[0, 1].map((v) => <button key={v} aria-pressed={when.value === v} onClick={() => onWhen({ ...when, value: v })} className={`size-10 rounded-md text-base tabular-nums ${when.value === v ? "bg-ink font-semibold text-bg" : "bg-sunken hover:bg-line"}`}>{v}</button>)}
                    </div>
                )}
                {when?.on === "reg" && (
                    <Menu
                        name={`Value of the register: ${when.value}`} className={`${picker} max-w-24 tabular-nums`} label={<span className="font-semibold">{when.value}</span>}
                        items={Array.from({ length: 2 ** size }, (_, v) => ({ label: String(v), hint: v.toString(2).padStart(size, "0"), selected: v === when.value, onSelect: () => onWhen({ ...when, value: v }) }))}
                    />
                )}
            </div>
            {when && !read && <p className="mt-2 text-sm text-muted">Nothing is measured into {when.on === "bit" ? "this bit" : "this register"} before the gate, so it still holds 0.</p>}
        </div>
    );
}

interface Props {
    op: Placed | null;
    /** What it sees on each qubit, if it is a phase disc */
    probes?: Probe[];
    /** Its qubit over a cycle and at this moment, if it has a power */
    study: Study | null;
    now: { before: Readout; after: Readout } | null;
    clock: Clock;
    /** The chance of reading 1, if it is a measurement */
    chance: number | null;
    /** Marks this panel while the tour is on it */
    lit?: string;
    chosen: number;
    armed: Tool | null;
    note: string;
    names: string[];
    bits: string[];
    regs: Reg[];
    /** Whether a measurement before it writes to a bit it waits for */
    read: boolean;
    box: { id: number; label: string } | null;
    onWires: (wires: number[]) => void;
    onBit: (bit: number) => void;
    onParams: (params: number[]) => void;
    onWhen: (when: When | undefined) => void;
    onPower: (power: string | undefined) => void;
    onControl: (on: boolean, wire: number) => void;
    onRemove: () => void;
    onDuplicate: () => void;
    onGroup: () => void;
    onUngroup: () => void;
    onRename: (label: string) => void;
    onClose: () => void;
}

const icon = "flex size-10 items-center justify-center rounded-md transition-colors hover:bg-sunken";
const picker = "flex h-10 w-full items-center gap-2 rounded-md border bg-surface px-3 text-base text-ink transition-colors hover:border-action [&>svg]:ml-auto";

/** The gate editor, docked under the gates: what the chosen gate does, with every setting it has. */
export default function Inspector({ op, probes, study, now, clock, chance, lit = "", chosen, armed, note, names, bits, regs, read, box, onWires, onBit, onWhen, onParams, onPower, onControl, onRemove, onDuplicate, onGroup, onUngroup, onRename, onClose }: Props) {
    const dock = `shrink-0 border-t p-4 max-lg:order-3 lg:max-h-[62%] lg:overflow-y-auto lg:px-3 lg:py-2.5 ${lit}`;
    if (armed === "BOX" || chosen > 1) {
        return (
            <section aria-label="Gate settings" className={dock}>
                <p aria-live="polite" className="text-base text-muted">
                    {chosen ? <><b className="font-semibold text-ink">{chosen} {chosen === 1 ? "gate" : "gates"} chosen.</b> {chosen > 1 ? "Drag any of them to move them all. Boxing also takes in anything between them." : "Tap more gates to add them."}</> : <><b className="font-semibold text-ink">Box.</b> Tap the gates you want to group.</>}
                </p>
                <div className="mt-3 flex items-center gap-2">
                    <button onClick={onGroup} disabled={!chosen} className="btn btn-primary !min-h-10 !px-4 text-base disabled:opacity-40"><SquareDashed size={17} aria-hidden="true" /> Box them</button>
                    {chosen > 1 && <button onClick={onDuplicate} aria-label="Duplicate" title="Duplicate" className={icon}><Copy size={18} /></button>}
                    {chosen > 0 && <button onClick={onRemove} aria-label="Delete" title="Delete" className={`${icon} text-danger`}><Trash2 size={18} /></button>}
                </div>
            </section>
        );
    }
    if (!op) {
        return (
            <section aria-label="Gate settings" className={dock}>
                <p aria-live="polite" className="text-base text-muted">
                    {armed === CONTROL ? <><b className="font-semibold text-ink">Control.</b> {CONTROL_DOES} Drop it on a gate, or on another qubit in the gate’s column.</>
                        : armed === IF ? <><b className="font-semibold text-ink">If.</b> {IF_DOES} Drop it on a gate, or on an empty spot for a NOT that waits.</>
                        : armed && isTimed(armed) ? <><b className="font-semibold text-ink">{armed}.</b> {`${TIMED[armed]} gate`} that keeps turning as time runs. Tap a wire to place it, then choose it to study it.</>
                            : armed ? <><b className="font-semibold text-ink">{nameOf(pieceOf(armed))}.</b> {doesOf(pieceOf(armed))} {armed === "DISC" ? "Drag it along the circuit to read any spot. Tap a wire to leave it there, or a gate to see every qubit just before it." : "Tap a wire to place it."}</> : note}
                </p>
            </section>
        );
    }

    const gate = GATES[op.gate];
    const { controls = 0 } = op;
    const several = op.wires.length > 1;
    const role = (i: number) =>
        !several ? "Qubit" : i < controls ? (controls > 1 ? `Control ${i + 1}` : "Control") : op.wires.length - controls > 1 ? (i === controls ? "First" : "Second") : "Target";
    // Choosing a qubit this gate already uses trades places with it
    const assign = (i: number, wire: number) => {
        const wires = [...op.wires];
        const other = wires.indexOf(wire);
        if (other >= 0) wires[other] = wires[i];
        wires[i] = wire;
        onWires(wires);
    };
    // A gate that changes is there to be watched, so that comes first
    const over = canPower(op) && <PowerEditor key={op.id} op={op} study={study} now={now} clock={clock} onChange={onPower} />;
    const setParam = (i: number, x: number) => onParams(op.params!.map((p, k) => (k === i ? x : p)));

    return (
        <section aria-label="Gate settings" className={dock}>
            <div className="flex items-center gap-3">
                <Tile gate={op.gate} power={op.power && "t"} className="!size-10 shrink-0" />
                <h2 className="min-w-0 flex-1 text-lg leading-tight">{nameOf(op)}{op.power && " over time"}</h2>
                <button onClick={onClose} aria-label="Close settings" title="Close" className={`${icon} -mr-2 text-muted`}><X size={18} /></button>
            </div>
            {op.power ? over : <p className="mt-2 text-base text-muted">{doesOf(op)}</p>}

            {op.gate === "M" && (
                <>
                    {/* The qubit, and the bit its answer is written to */}
                    <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
                        <span className="text-sm text-muted">Qubit</span>
                        <span className="col-start-3 truncate text-sm text-muted">Classical bit</span>
                        <Menu name={`Qubit: ${names[op.wires[0]]}`} className={picker} label={<span className="truncate font-semibold">{names[op.wires[0]]}</span>} items={names.map((q, k) => ({ label: q, selected: k === op.wires[0], onSelect: () => assign(0, k) }))} />
                        <ArrowRight size={18} aria-hidden="true" className="text-muted" />
                        <Menu name={`Classical bit: ${bits[op.bit!]}`} className={picker} label={<span className="truncate font-semibold">{bits[op.bit!]}</span>} items={bits.map((b, k) => ({ label: b, selected: k === op.bit, onSelect: () => onBit(k) }))} />
                    </div>
                    {chance !== null && (
                        <div role="group" aria-label="Chance of each reading" className="mt-4">
                            <h3 className="font-sans text-sm font-normal tracking-normal text-muted">Chance of each reading</h3>
                            {[1 - chance, chance].map((p, value) => (
                                <div key={value} className="mt-1 flex h-6 items-center gap-3 text-base tabular-nums">
                                    <span className="w-3 font-semibold">{value}</span>
                                    <span aria-hidden="true" className="h-2.5 flex-1 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-action transition-[width] duration-300" style={{ width: `${p * 100}%` }} /></span>
                                    <span className="w-14 text-right">{Number((p * 100).toFixed(1))}%</span>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
            {!spans(op.gate) && op.gate !== "M" && (
                <div className={`mt-3 grid gap-2 ${op.wires.length > 1 ? "grid-cols-2" : ""}`}>
                    {op.wires.map((wire, i) => (
                        <div key={i} className="text-sm text-muted">
                            <span className="flex h-7 items-center justify-between">
                                {role(i)}
                                {i < controls && <button onClick={() => onControl(false, wire)} aria-label={`Remove the control on ${names[wire]}`} title="Remove this control" className="-mr-1 flex size-7 items-center justify-center rounded-md hover:bg-sunken hover:text-danger max-lg:size-10"><X size={15} /></button>}
                            </span>
                            <Menu
                                name={`${role(i)}: ${names[wire]}`} className={picker} label={<span className="truncate font-semibold">{names[wire]}</span>}
                                items={names.map((q, k) => ({ label: q, note: op.wires.includes(k) && k !== wire ? "Trades places" : undefined, selected: k === wire, onSelect: () => assign(i, k) }))}
                            />
                        </div>
                    ))}
                </div>
            )}

            {canControl(op.gate) && op.wires.length < names.length && (
                <button onClick={() => onControl(true, op.wires[op.wires.length - 1])} className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-md border border-dashed border-wire text-base font-medium transition-colors hover:border-action hover:text-action"><Plus size={17} aria-hidden="true" /> Add a control</button>
            )}

            {canWhen(op.gate) && <Waits op={op} bits={bits} regs={regs} read={read} onWhen={onWhen} />}

            {probes && (
                <>
                    <table className="mt-3 w-full text-base tabular-nums">
                        <thead className="text-sm text-muted"><tr>{["Qubit", "Chance of 1", "Phase"].map((h, i) => <th key={h} scope="col" className={`pb-1 font-normal ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                        <tbody>
                            {probes.map((p, q) => (
                                <tr key={q} className="border-t">
                                    <th scope="row" className="py-1 text-left font-medium"><span className="flex items-center gap-2"><PhaseDisk q={q} {...p} className="size-9 shrink-0" /><span className="truncate">{names[q]}</span></span></th>
                                    <td className="text-right">{Math.round(p.r.one * 100)}%</td>
                                    <td className="text-right">{p.linked ? "Entangled" : p.r.coherence > 0.01 ? `${turnOf(p.r.phase)}°` : "None"}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <p className="mt-2 text-sm text-muted">Blue is the chance of 1. The hand points along the phase, and shortens as it is lost. A thick rim means entangled. Discs are left out of the code.</p>
                </>
            )}

            {op.params && op.gate !== "DELAY" && (
                <div className="mt-4 space-y-3">
                    {op.params.map((x, i) => <AngleDial key={i} name={gate.params![i]} value={x} onChange={(v) => setParam(i, v)} />)}
                </div>
            )}
            {op.gate === "DELAY" && (
                <div className="mt-3 grid grid-cols-3 gap-1.5" role="group" aria-label="Length of the delay">
                    {WAITS.map((t) => (
                        <button key={t} aria-pressed={op.params![0] === t} onClick={() => setParam(0, t)} className={`h-10 rounded-md text-base tabular-nums ${op.params![0] === t ? "bg-ink font-semibold text-bg" : "bg-sunken hover:bg-line"}`}>{t} µs</button>
                    ))}
                </div>
            )}
            {gate.family !== "tool" && gate.wires < 2 && <div className="mt-4"><Matrix op={op} t={clock.t} /></div>}
            {!op.power && over}

            {box && (
                <div className="mt-3 flex items-center gap-2 text-base">
                    <label className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="text-muted">Box</span>
                        <input value={box.label} maxLength={24} placeholder="Name" onChange={(e) => onRename(e.target.value)} className="h-10 min-w-0 flex-1 rounded-md border bg-surface px-3" />
                    </label>
                    <button onClick={onUngroup} aria-label="Unbox" title="Unbox" className={icon}><Ungroup size={18} /></button>
                </div>
            )}
            <div className="mt-4 flex gap-2">
                <button onClick={onDuplicate} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-sunken text-base font-medium hover:bg-line"><Copy size={17} aria-hidden="true" /> Duplicate</button>
                <button onClick={onRemove} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-sunken text-base font-medium text-danger hover:bg-line"><Trash2 size={17} aria-hidden="true" /> Delete</button>
            </div>
        </section>
    );
}
