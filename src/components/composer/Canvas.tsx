import { useRef, useState } from "react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { motion, useReducedMotion } from "framer-motion";
import Menu, { type MenuItem } from "../common/Menu";
import { nameOf, touches, whenText, wholeTurn, wireNames, type Frame, type Placed, type Reg } from "../../lib/composer";
import type { Readout } from "../../lib/engine";
import { powerAt, pretty } from "../../lib/power";
import { CELL_H, CELL_W, OpFigure } from "./Glyph";
import { TurnDial } from "./PowerEditor";
import PhaseDisk, { StudyDisk, type Probe } from "./PhaseDisk";

export const BIT_H = 30;
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

function Cell({ wire, col, tabbable, armed, onPress }: { wire: number; col: number; tabbable: boolean; armed: boolean; onPress: () => void }) {
    const { setNodeRef, isOver } = useDroppable({ id: `${col}:${wire}`, data: { wire, col } });
    return (
        <button
            ref={setNodeRef} onClick={onPress} tabIndex={tabbable ? 0 : -1}
            aria-label={`Qubit ${wire}, step ${col + 1}`}
            data-cell className="group flex shrink-0 items-center justify-center outline-offset-[-4px]"
            style={{ width: CELL_W, height: CELL_H }}
        >
            <span className={`size-11 rounded-lg border-2 border-dashed transition-colors ${isOver ? "border-action bg-tint" : `border-transparent ${armed ? "group-hover:border-action group-hover:bg-surface" : ""}`}`} />
        </button>
    );
}

/** One disc on each wire, on a band that marks them as a single thing */
function DiscColumn({ probes, names }: { probes: Probe[]; names?: string[] }) {
    return (
        <span className="relative flex flex-col">
            <span aria-hidden="true" className="absolute inset-x-[22px] inset-y-2 rounded bg-ink/10" />
            {probes.map((p, q) => (
                <span key={q} className="relative flex items-center justify-center" style={{ width: CELL_W, height: CELL_H }}>
                    {names ? <StudyDisk q={q} name={names[q]} {...p} className="size-12" /> : <span className="rounded-full bg-surface"><PhaseDisk q={q} {...p} className="size-12" /></span>}
                </span>
            ))}
        </span>
    );
}

function Operation({ op, t, probes, names, waits, selected, later, onSelect }: { op: Placed; t: number; probes?: Probe[]; names: string[]; /** What it waits for, in words */ waits?: string; selected: boolean; later: boolean; onSelect: (more: boolean, wire: number) => void }) {
    const { setNodeRef, listeners, isDragging } = useDraggable({ id: `op:${op.id}`, data: { op } });
    const reduced = useReducedMotion();
    const lo = Math.min(...op.wires);
    const span = Math.max(...op.wires) - lo + 1;
    const place = { x: op.col * CELL_W, y: lo * CELL_H };
    return (
        <motion.div
            className={`absolute left-0 top-0 transition-opacity duration-300 ${isDragging ? "opacity-30" : later ? "opacity-35" : ""}`}
            style={{ width: CELL_W, height: span * CELL_H }}
            initial={{ ...place, scale: reduced ? 1 : 0.6 }}
            animate={{ ...place, scale: 1 }}
            transition={reduced ? { duration: 0 } : spring}
        >
            <button
                ref={setNodeRef} {...listeners} onClick={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    const row = Math.floor(((e.clientY - box.top) / box.height) * span);
                    onSelect(e.shiftKey || e.metaKey || e.ctrlKey, lo + Math.max(0, Math.min(span - 1, row)));
                }} aria-pressed={selected}
                aria-label={`${nameOf(op)} on qubit ${op.wires.join(" and ")}, step ${op.col + 1}${waits ? `, if ${waits}` : ""}${op.power ? `, to the power ${pretty(op.power)}` : ""}${probes ? `: ${probes.map((p) => `${Math.round(p.r.one * 100)}%`).join(", ")} chance of 1` : ""}`}
                className={`flex size-full select-none items-center justify-center rounded-xl outline-offset-[-3px] ${selected ? "bg-tint shadow-[inset_0_0_0_2px_var(--action)]" : "hover:bg-sunken/70"}`}
            >
                {probes ? <DiscColumn probes={probes} names={names} /> : <OpFigure op={op} />}
                {op.when && <span aria-hidden="true" className="absolute bottom-0 left-0 rounded bg-excited px-1 font-mono text-xs font-semibold leading-4 text-[#16191a]">if</span>}
                {op.power && <TurnDial turn={powerAt(op.power, t) * wholeTurn(op)} className="absolute right-0 top-0 size-5" />}
            </button>
        </motion.div>
    );
}

/** A box is drawn as a pair of brackets with its name on top. */
function Brackets({ f }: { f: Frame }) {
    const w = (f.right - f.left + 1) * CELL_W - 4;
    const h = (f.bottom - f.top + 1) * CELL_H - 2;
    return (
        <div className="pointer-events-none absolute left-0 top-0 transition-transform duration-300" style={{ width: w, height: h, transform: `translate(${f.left * CELL_W + 2}px, ${f.top * CELL_H + 1}px)` }}>
            <svg width={w} height={h} fill="none" aria-hidden="true" className="absolute inset-0">
                <rect width={w} height={h} rx="10" fill="var(--excited)" fillOpacity="0.13" />
                <path d={`M12 1H9A8 8 0 0 0 1 9V${h - 9}A8 8 0 0 0 9 ${h - 1}H12M${w - 12} 1H${w - 9}A8 8 0 0 1 ${w - 1} 9V${h - 9}A8 8 0 0 1 ${w - 9} ${h - 1}H${w - 12}`} stroke="var(--excited-ink)" strokeWidth="2" />
            </svg>
        </div>
    );
}

interface Props {
    qubits: number;
    names: string[];
    /** Every classical register, and those to draw */
    regs: Reg[];
    bits: Reg[];
    /** One line for each bit instead of one for each register */
    split: boolean;
    zoom: number;
    disks: boolean;
    placed: Placed[];
    boxes: Frame[];
    depth: number;
    step: number;
    readouts: Readout[];
    /** What each phase disc on the circuit sees, qubit by qubit */
    probes: Map<number, Probe[]>;
    /** What a phase disc being dragged would see where it is now */
    trial: { col: number; probes: Probe[] } | null;
    linked: number[];
    selected: number[];
    armed: boolean;
    /** The time, for gates that change with it */
    t: number;
    onCell: (wire: number, col: number) => void;
    /** What pressing a wire's name offers. For a bit, `at` counts through every register */
    wireMenu: (kind: "qubit" | "bit", at: number) => MenuItem[];
    /** `wire` is the one pressed, for a gate that covers several */
    /** Gates caught by dragging a rectangle around them */
    onCatch: (ids: number[]) => void;
    onSelect: (op: Placed, more: boolean, wire: number) => void;
}

export default function Canvas({ qubits, names, regs, bits, split, zoom, disks, placed, boxes, depth, step, readouts, probes, trial, linked, selected, armed, t, onCell, wireMenu, onCatch, onSelect }: Props) {
    const grid = useRef<HTMLDivElement>(null);
    const [net, setNet] = useState<{ x: number; y: number; w: number; h: number; ids: number[] } | null>(null);
    const caught = useRef(false); // the click that ends a drag isn't a press on a cell

    // Dragging the mouse from an empty spot draws a rectangle, and every gate it touches is chosen
    const cast = (e: React.PointerEvent<HTMLDivElement>) => {
        caught.current = false;
        const from = e.target as HTMLElement;
        const pane = e.currentTarget.getBoundingClientRect();
        const onBar = e.clientX - pane.left > e.currentTarget.clientWidth || e.clientY - pane.top > e.currentTarget.clientHeight;
        if (e.pointerType !== "mouse" || e.button || armed || onBar || from.closest(".sticky") || (from.closest("button") && !from.closest("[data-cell]"))) return;
        const before = e.shiftKey || e.metaKey || e.ctrlKey ? selected : [];
        const spot = (p: { clientX: number; clientY: number }) => { const box = grid.current!.getBoundingClientRect(); return [(p.clientX - box.left) / zoom, (p.clientY - box.top) / zoom]; };
        const [x0, y0] = spot(e);
        let ids: number[] = [];
        const move = (p: PointerEvent) => {
            const [x1, y1] = spot(p);
            if (!caught.current && Math.hypot(x1 - x0, y1 - y0) < 5) return;
            caught.current = true;
            const [x, y, w, h] = [Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0)];
            const inside = placed.filter((o) => {
                const [left, top] = [o.col * CELL_W + 8, Math.min(...o.wires) * CELL_H + 8];
                return left < x + w && left + CELL_W - 16 > x && top < y + h && (Math.max(...o.wires) + 1) * CELL_H - 8 > y;
            }).map((o) => o.id);
            ids = [...new Set([...before, ...inside])];
            setNet({ x, y, w, h, ids });
        };
        const end = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", end);
            window.removeEventListener("pointercancel", end);
            if (caught.current) onCatch(ids);
            setNet(null);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
    };
    const chosen = net?.ids ?? selected;
    const columns = Math.max(depth + 2, 10);
    // Keyboard users get one stop per wire: the first free step after its last gate
    const free = readouts.map((_, w) => placed.reduce((c, o) => (touches(o, w) ? Math.max(c, o.col + 1) : c), 0));
    const readings = placed.filter((o) => o.gate === "M");
    const starts = bits.map((_, i) => bits.slice(0, i).reduce((sum, r) => sum + r.size, 0));
    const single = wireNames(bits);
    const lines = split ? single.map((name, at) => ({ name, at, size: 1 })) : bits.map((r, i) => ({ name: r.name, at: starts[i], size: r.size }));
    const lineOf = (bit: number) => lines.findIndex((l) => bit < l.at + l.size);
    const label = "flex h-8 items-center rounded-md px-2 -ml-2 transition-colors hover:bg-tint hover:text-action aria-expanded:bg-tint aria-expanded:text-action";

    return (
        <div
            className={`h-full overflow-auto overscroll-x-contain ${net ? "select-none" : ""}`} role="group" aria-label="Circuit" onPointerDown={cast}
            onClickCapture={(e) => { if (caught.current) { caught.current = false; e.stopPropagation(); } }}
        >
        <div className="flex w-max min-w-full pb-3 pt-4" style={{ zoom }}>
            <div className="sticky left-0 z-20 shrink-0 bg-surface pl-4 pr-2 text-base tabular-nums text-muted">
                {readouts.map((_, w) => <div key={w} className="flex items-center" style={{ height: CELL_H }}><Menu bare label={names[w]} name={`${names[w]}, quantum register`} items={wireMenu("qubit", w)} className={label} /></div>)}
                {lines.map((l) => <div key={l.name} className="flex items-center" style={{ height: BIT_H }}><Menu bare label={l.name} name={`${l.name}, classical register`} items={wireMenu("bit", split ? l.at : l.at + l.size - 1)} className={`${label} !h-7`} /></div>)}
            </div>
            <div ref={grid} className="relative shrink-0 grow" style={{ width: columns * CELL_W, height: qubits * CELL_H + lines.length * BIT_H }}>
                {readouts.map((_, w) => <span key={w} className="absolute inset-x-0 h-0.5 bg-wire" style={{ top: w * CELL_H + CELL_H / 2 - 1 }} />)}
                {boxes.map((f) => <Brackets key={f.id} f={f} />)}
                {bits.length > 0 && (
                    <svg className="absolute inset-0 size-full" fill="none" stroke="var(--wire)" strokeWidth="1.5" aria-hidden="true">
                        {lines.map((l, i) => {
                            const y = qubits * CELL_H + (i + 0.5) * BIT_H;
                            return <g key={l.name}><path d={`M0 ${y - 1.5}H6000M0 ${y + 1.5}H6000`} />{!split && <><path d={`M3 ${y + 6}l7 -12`} /><text x="12" y={y - 6} fontSize="12" fill="var(--muted)" stroke="none">{l.size}</text></>}</g>;
                        })}
                        {placed.filter((o) => o.test).map((o) => {
                            const x = o.col * CELL_W + CELL_W / 2;
                            const read = lines.map((l, i) => ({ ...l, y: qubits * CELL_H + (i + 0.5) * BIT_H })).filter((l) => o.test!.mask & ((2 ** l.size - 1) << l.at));
                            const from = (Math.max(...o.wires) + 1) * CELL_H - 9;
                            return (
                                <g key={o.id}>
                                    <path d={`M${x - 2} ${from}V${read.at(-1)!.y}M${x + 2} ${from}V${read.at(-1)!.y}`} stroke="var(--excited-ink)" />
                                    {read.map((l) => (
                                        <g key={l.at} stroke="none">
                                            <circle cx={x} cy={l.y} r="5" fill="var(--excited-ink)" />
                                            {/* On a line of its own a bit needs no name. On a register’s line, a long name is left out */}
                                            <text x={x + 9} y={l.y - 5} fontSize="12" fill="var(--ink)">{split ? `=${(o.test!.want >> l.at) & 1}` : o.when!.on === "reg" ? `=${o.when!.value}` : `${l.name.length > 3 ? `[${o.when!.at - l.at}]` : single[o.when!.at]}=${o.when!.value}`}</text>
                                        </g>
                                    ))}
                                </g>
                            );
                        })}
                        {readings.map((o) => {
                            const x = o.col * CELL_W + CELL_W / 2;
                            const line = lineOf(o.bit!);
                            const end = qubits * CELL_H + (line + 0.5) * BIT_H - 1;
                            return (
                                <g key={o.id}>
                                    <path d={`M${x - 2} ${o.wires[0] * CELL_H + 52}V${end - 4}M${x + 2} ${o.wires[0] * CELL_H + 52}V${end - 4}`} />
                                    <path d={`M${x - 6} ${end - 7}h12l-6 8z`} fill="var(--ink)" stroke="none" />
                                    {!split && <text x={x + 9} y={end - 2} fontSize="12" fill="var(--muted)" stroke="none">{o.bit! - lines[line].at}</text>}
                                </g>
                            );
                        })}
                    </svg>
                )}
                {readouts.map((_, w) => (
                    <div key={w} className="relative flex" style={{ height: CELL_H }}>
                        {Array.from({ length: columns }, (_, col) => (
                            <Cell key={col} wire={w} col={col} tabbable={col === free[w]} armed={armed} onPress={() => onCell(w, col)} />
                        ))}
                    </div>
                ))}
                {placed.map((op) => (
                    <Operation key={op.id} op={op} t={op.power ? t : 0} probes={probes.get(op.id)} names={names} waits={op.when && whenText(op.when, regs)} selected={chosen.includes(op.id)} later={op.col >= step} onSelect={(more, wire) => onSelect(op, more, wire)} />
                ))}
                {net && <div data-net aria-hidden="true" className="pointer-events-none absolute z-10 rounded-sm border-[1.5px] border-action bg-action/10" style={{ left: net.x, top: net.y, width: net.w, height: net.h }} />}
                {trial && <div className="pointer-events-none absolute left-0 top-0 z-10 rounded-xl bg-surface shadow-lg outline-2 outline-dashed outline-action" data-trial style={{ transform: `translateX(${trial.col * CELL_W}px)` }}><DiscColumn probes={trial.probes} /></div>}
                {boxes.map((f) => f.label && (
                    <span key={f.id} className="pointer-events-none absolute left-0 top-0 z-10 truncate rounded bg-excited px-1.5 text-xs font-semibold leading-5 text-[#16191a] transition-transform duration-300" style={{ maxWidth: (f.right - f.left + 1) * CELL_W - 8, transform: `translate(${f.left * CELL_W + 6}px, ${f.top * CELL_H - 13}px)` }}>{f.label}</span>
                ))}
                <span
                    aria-hidden="true"
                    data-playhead className={`pointer-events-none absolute -bottom-2 -top-2 left-0 w-[3px] rounded-full bg-action transition-[transform,opacity] duration-300 ${step < depth ? "" : "opacity-0"}`}
                    style={{ transform: `translateX(${step * CELL_W - 1}px)` }}
                />
            </div>
            {disks && <div className="sticky right-0 z-20 shrink-0 border-l bg-surface px-3">
                {readouts.map((r, q) => (
                    <div key={q} className="flex items-center" style={{ height: CELL_H }}><StudyDisk q={q} name={`${names[q]} ${step < depth ? "at this step" : "at the end"}`} r={r} linked={linked.includes(q)} focusable /></div>
                ))}
            </div>}
        </div>
        </div>
    );
}
