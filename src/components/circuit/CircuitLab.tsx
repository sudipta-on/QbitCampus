import { useMemo, useState } from "react";
import Root from "../common/Root";
import { DndContext, DragOverlay, MouseSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Link } from "react-router-dom";
import { Eraser, Play } from "lucide-react";
import GoArrow from "../common/GoArrow";
import Slide from "../common/Slide";
import Ket from "../common/Ket";
import {
    composerLink, emptyCircuit, emptyColumn, entangledQubits, probabilities, sample, simulate,
    type Circuit, type Column, type GateId, type SingleGate,
} from "../../lib/circuit";

const GATES: Record<GateId, { name: string; tone: string; does: string }> = {
    H: { name: "Hadamard", tone: "bg-gate-h text-gate-h-on", does: "H puts a qubit into superposition: equal odds of 0 and 1." },
    X: { name: "NOT", tone: "bg-gate-x text-gate-x-on", does: "X flips a qubit, turning 0 into 1." },
    Z: { name: "Pauli Z", tone: "bg-gate-p text-gate-p-on", does: "Z flips the sign of 1. Put it between two H gates to see it matter." },
    S: { name: "S", tone: "bg-gate-p text-gate-p-on", does: "S turns the phase by 90°. Two of them make a Z." },
    T: { name: "T", tone: "bg-gate-p text-gate-p-on", does: "T turns the phase by 45°. Two of them make an S." },
    CX: { name: "Controlled NOT", tone: "bg-gate-x text-gate-x-on", does: "CX flips the target when the control is 1. Tap a wire for the control, then another wire in that column to move the target." },
};
/** A few of the gates only the composer has */
const MORE = [["RX", "bg-gate-q text-gate-q-on"], ["RZ", "bg-gate-p text-gate-p-on"], ["SWAP", "bg-gate-x text-gate-x-on"], ["RZZ", "bg-gate-p text-gate-p-on"], ["√X", "bg-gate-q text-gate-q-on"]];
const ORDER = Object.keys(GATES) as GateId[];

type Step = Partial<Record<number, SingleGate>> | [control: number, target: number];
const PRESETS: { name: string; note: string; steps: Step[] }[] = [
    { name: "Bell pair", note: "Two qubits that always agree. Each one alone is a coin toss.", steps: [{ 0: "H" }, [0, 1]] },
    { name: "Three-way link", note: "A GHZ state: all zeros or all ones, never a mixture.", steps: [{ 0: "H" }, [0, 1], [1, 2]] },
    { name: "Interference", note: "The two paths to 0 cancel, so the answer is always 1. Remove the Z and it’s always 0.", steps: [{ 0: "H" }, { 0: "Z" }, { 0: "H" }] },
    { name: "All at once", note: "One H on each qubit gives every outcome an equal chance.", steps: [{ 0: "H", 1: "H", 2: "H" }] },
];

function build(steps: Step[], qubits: number, columns: number): Circuit {
    const circuit = emptyCircuit(qubits, columns);
    steps.forEach((step, i) => {
        if (Array.isArray(step)) circuit[i].cx = { control: step[0], target: step[1] };
        else Object.entries(step).forEach(([q, g]) => { circuit[i].gates[Number(q)] = g ?? null; });
    });
    return circuit;
}

function PaletteGate({ id, active, onPick }: { id: GateId; active: boolean; onPick: () => void }) {
    const { setNodeRef, listeners, isDragging } = useDraggable({ id });
    return (
        <button
            ref={setNodeRef}
            {...listeners}
            onClick={onPick}
            aria-pressed={active}
            aria-label={`${GATES[id].name} gate`}
            title={GATES[id].name}
            className={`h-11 min-w-11 select-none rounded-md px-2 text-lg font-semibold ${GATES[id].tone} ${isDragging ? "opacity-40" : ""} ${active ? "outline-3 outline-offset-2 outline-action" : "hover:brightness-110"}`}
        >
            {id}
        </button>
    );
}

function Cell({ col, qubit, column, onPress }: { col: number; qubit: number; column: Column; onPress: () => void }) {
    const { setNodeRef, isOver } = useDroppable({ id: `${col}:${qubit}` });
    const { cx } = column;
    const gate = column.gates[qubit];
    const role = cx?.control === qubit ? "control" : cx?.target === qubit ? "target" : null;
    const lo = cx ? Math.min(cx.control, cx.target) : 0;
    const hi = cx ? Math.max(cx.control, cx.target) : -1;
    const holds = role ? `CX ${role}` : gate ?? "empty";

    return (
        <button
            ref={setNodeRef}
            onClick={onPress}
            aria-label={`Qubit ${qubit}, step ${col + 1}: ${holds}`}
            className="group relative flex h-14 min-w-11 flex-1 items-center justify-center outline-offset-[-3px]"
        >
            <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-wire" />
            {cx && qubit >= lo && qubit < hi && <span className="absolute left-1/2 top-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-gate-x" />}
            {cx && qubit > lo && qubit <= hi && <span className="absolute top-0 left-1/2 h-1/2 w-0.5 -translate-x-1/2 bg-gate-x" />}
            {role === "control" && <span className="relative size-4 rounded-full bg-gate-x" />}
            {role === "target" && (
                <svg viewBox="0 0 32 32" className="relative size-8" aria-hidden="true">
                    <circle cx="16" cy="16" r="15" fill="var(--gate-x)" />
                    <path d="M16 8v16M8 16h16" stroke="var(--gate-x-on)" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
            )}
            {gate && <span className={`relative flex size-10 items-center justify-center rounded-md text-lg font-semibold ${GATES[gate].tone}`}>{gate}</span>}
            {!gate && !role && (
                <span className={`relative size-9 rounded-md border-2 border-dashed transition-colors ${isOver ? "border-action bg-surface" : "border-transparent group-hover:border-action group-hover:bg-surface"}`} />
            )}
        </button>
    );
}

interface Props {
    qubits?: number;
    columns?: number;
}

export default function CircuitLab({ qubits = 3, columns = 6 }: Props) {
    const [circuit, setCircuit] = useState<Circuit>(() => build(PRESETS[0].steps, qubits, columns));
    const [tool, setTool] = useState<GateId | "erase">("H");
    const [note, setNote] = useState(PRESETS[0].note);
    const [preset, setPreset] = useState<string | null>(PRESETS[0].name);
    const [counts, setCounts] = useState<number[] | null>(null);
    const [dragged, setDragged] = useState<GateId | null>(null);
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }));

    const state = useMemo(() => simulate(circuit, qubits), [circuit, qubits]);
    const probs = useMemo(() => probabilities(state), [state]);
    const linked = useMemo(() => entangledQubits(state, qubits), [state, qubits]);

    const change = (next: Circuit) => {
        setCircuit(next);
        setCounts(null);
        setPreset(null);
    };

    const place = (what: GateId | "erase", col: number, q: number, dropping = false) => {
        const now = circuit[col];
        const column: Column = { gates: [...now.gates], cx: now.cx };
        const onCx = now.cx && (now.cx.control === q || now.cx.target === q);

        if (what === "erase" || (!dropping && (what === "CX" ? onCx : now.gates[q] === what))) {
            column.gates[q] = null;
            if (onCx) column.cx = undefined;
        } else if (what === "CX") {
            column.gates = emptyColumn(qubits).gates;
            column.cx = now.cx && !dropping
                ? { control: now.cx.control, target: q }
                : { control: q, target: q + 1 < qubits ? q + 1 : q - 1 };
        } else {
            column.cx = undefined;
            column.gates[q] = what;
        }
        change(circuit.map((c, i) => (i === col ? column : c)));
    };

    const pick = (what: GateId | "erase") => {
        setTool(what);
        setNote(what === "erase" ? "Tap a gate to remove it." : GATES[what].does);
    };

    const drop = ({ active, over }: DragEndEvent) => {
        setDragged(null);
        if (!over) return;
        const [col, q] = String(over.id).split(":").map(Number);
        pick(active.id as GateId);
        place(active.id as GateId, col, q, true);
    };

    const total = counts?.reduce((a, b) => a + b, 0) ?? 0;

    return (
        <DndContext sensors={sensors} onDragStart={(e) => setDragged(e.active.id as GateId)} onDragEnd={drop} onDragCancel={() => setDragged(null)}>
            <div className="overflow-hidden rounded-2xl border bg-surface shadow-[0_24px_60px_-32px_rgb(0_0_0/0.28)]">
                <Slide current={preset ?? ""} pill={<span className="absolute inset-0 rounded-md bg-tint" />} className="flex gap-2 overflow-x-auto border-b px-4 py-3 md:px-6" role="group" aria-label="Example circuits">
                    {PRESETS.map((p) => (
                        <button
                            key={p.name}
                            aria-pressed={preset === p.name}
                            onClick={() => { change(build(p.steps, qubits, columns)); setPreset(p.name); setNote(p.note); }}
                            className={`h-11 shrink-0 rounded-md px-4 text-base font-medium outline-offset-[-3px] transition-colors ${preset === p.name ? "text-action" : "text-muted hover:text-ink"}`}
                        >
                            {p.name}
                        </button>
                    ))}
                </Slide>

                <div className="grid lg:grid-cols-[1.45fr_1fr]">
                    <div className="flex min-w-0 flex-col p-4 md:p-6">
                        <div className="grid grid-cols-4 gap-2 sm:flex" role="group" aria-label="Gates">
                            {ORDER.map((id) => <PaletteGate key={id} id={id} active={tool === id} onPick={() => pick(id)} />)}
                            <button
                                onClick={() => pick("erase")}
                                aria-pressed={tool === "erase"}
                                className={`col-span-2 flex h-11 min-w-11 items-center justify-center gap-2 rounded-md border px-3 font-medium ${tool === "erase" ? "outline-3 outline-offset-2 outline-action" : "hover:bg-sunken"}`}
                            >
                                <Eraser size={20} aria-hidden="true" /> Erase
                            </button>
                        </div>

                        <div className="-mx-4 mt-5 overflow-x-auto px-4 md:mx-0 md:px-0">
                            <div style={{ minWidth: `${2.75 + columns * 2.75}rem` }}>
                                {Array.from({ length: qubits }, (_, q) => (
                                    <div key={q} className="flex items-center">
                                        <span className="w-10 shrink-0 text-lg"><Ket>0</Ket></span>
                                        {circuit.map((column, col) => (
                                            <Cell key={col} col={col} qubit={q} column={column} onPress={() => place(tool, col, q)} />
                                        ))}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <p aria-live="polite" className="mt-4 min-h-[4.8em] text-base text-muted md:min-h-[3.2em]">{note}</p>
                        <div className="flex flex-wrap gap-2 pt-2">
                            <button onClick={() => setCounts(sample(probs, 1000))} className="btn btn-primary">
                                <Play size={17} aria-hidden="true" /> Run 1,000 shots
                            </button>
                            <button onClick={() => { change(emptyCircuit(qubits, columns)); setNote("Empty circuit. Pick a gate, then tap a wire."); }} className="btn btn-quiet">Clear</button>
                        </div>
                    </div>

                    <div className="border-t bg-sunken p-4 md:p-6 lg:border-l lg:border-t-0">
                        <h3 className="flex items-baseline justify-between text-lg">
                            {counts ? "Measured counts" : "Chance of each result"}
                            <span className="font-sans text-sm font-normal tracking-normal text-muted">qubit {qubits - 1} to 0</span>
                        </h3>
                        <ul className="mt-3 space-y-1">
                            {probs.map((p, i) => {
                                const share = counts ? counts[i] / total : p;
                                return (
                                    <li key={i} className={`grid grid-cols-[3.6rem_1fr_3.2rem] items-center gap-3 tabular-nums ${share > 0.0005 ? "" : "text-muted"}`}>
                                        <Ket>{i.toString(2).padStart(qubits, "0")}</Ket>
                                        <span className="h-4 overflow-hidden rounded-sm bg-line/60">
                                            <span className={`block h-full origin-left transition-transform duration-500 ease-out ${counts ? "bg-ink" : "bg-action"}`} style={{ transform: `scaleX(${share})` }} />
                                        </span>
                                        <span className="text-right text-base">{counts ? counts[i] : `${Math.round(p * 1000) / 10}%`}</span>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="mt-4 min-h-[3.2em] text-base text-muted">
                            {linked.length
                                ? `Qubits ${linked.join(" and ").replace(/ and (?=.* and )/g, ", ")} are entangled. ${linked.length === 2 ? "Neither" : "None of them"} has a definite state of its own.`
                                : "No entanglement. Each qubit can be described on its own."}
                        </p>
                    </div>
                </div>

                <Link to={composerLink(circuit, qubits)} className="lab-more group flex flex-wrap items-center gap-x-10 gap-y-5 border-t p-4 outline-offset-[-4px] md:flex-nowrap md:px-6 md:py-5">
                    <span className="min-w-0 flex-[1_1_18rem]">
                        <b className="block font-display text-xl font-semibold md:text-2xl">Take it further in the composer</b>
                        <span className="mt-1 block max-w-lg text-muted">Your circuit comes along. Add more gates and qubits, step through it, switch on real noise, and leave with the code.</span>
                    </span>
                    <span aria-hidden="true" className="flex items-center gap-1.5 max-lg:hidden">
                        {MORE.map(([name, tone], i) => <span key={name} style={{ transitionDelay: `${i * 35}ms` }} className={`lab-gate flex h-10 min-w-10 items-center justify-center rounded-md px-1.5 font-semibold ${tone}`}>{name === "√X" ? <Root className="h-6" /> : name}</span>)}
                    </span>
                    <span className="btn btn-quiet shrink-0 max-md:w-full">Open the composer <GoArrow size={18} /></span>
                </Link>
            </div>
            <DragOverlay dropAnimation={null}>
                {dragged && <span className={`flex h-11 min-w-11 items-center justify-center rounded-md px-2 text-lg font-semibold shadow-lg ${GATES[dragged].tone}`}>{dragged}</span>}
            </DragOverlay>
        </DndContext>
    );
}
