import { useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { LayoutGrid, List, PanelLeftClose, Search, SquareDashed, X } from "lucide-react";
import { CONTROL, GATES, GROUPS, isTimed, TIMED, type GateId, type Timed } from "../../lib/composer";
import { ControlTile, Tile } from "./Glyph";

type Piece = GateId | typeof CONTROL | Timed;
export type Tool = Piece | "BOX";
const nameOf = (id: Piece) => (id === CONTROL ? "Control" : isTimed(id) ? `${GATES[TIMED[id]].name} over time` : GATES[id].name);
const wiresOf = (id: Piece) => (id === CONTROL ? 2 : isTimed(id) ? 1 : GATES[id].wires);
const tool = "flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink";
const ring = "outline-3 outline-offset-2 outline-action";

interface GateProps { id: Piece; lit: boolean; armed: boolean; disabled: boolean; list: boolean; onPick: () => void }
function PaletteGate({ id, lit, armed, disabled, list, onPick }: GateProps) {
    const { setNodeRef, listeners, isDragging } = useDraggable({ id: `new:${id}`, data: { gate: id }, disabled });
    return (
        <button
            ref={setNodeRef} {...listeners} onClick={onPick} disabled={disabled}
            aria-pressed={armed} aria-label={id === CONTROL ? "Control" : `${nameOf(id)} gate`} title={id === CONTROL ? "Control: drop it on a gate, or on another qubit in its column" : nameOf(id)}
            className={`shrink-0 select-none rounded-lg transition-[scale,opacity,background-color] duration-150 disabled:opacity-30 ${lit ? "guided !outline-offset-2" : ""} ${isDragging ? "opacity-40" : ""} ${list
                ? `lg:flex lg:w-full lg:items-center lg:gap-3 lg:p-1 lg:text-left ${armed ? "lg:bg-tint max-lg:outline-3 max-lg:outline-offset-2 max-lg:outline-action" : "lg:enabled:hover:bg-sunken"}`
                : `active:scale-90 ${armed ? ring : "enabled:hover:scale-108"}`}`}
        >
            {id === CONTROL ? <ControlTile className={list ? "lg:!size-9" : "lg:!size-10"} /> : <Tile gate={isTimed(id) ? TIMED[id] : id} power={isTimed(id) ? "t" : undefined} className={list ? "lg:!size-9" : "lg:!size-10"} />}
            {list && <span className="truncate text-base max-lg:hidden">{nameOf(id)}</span>}
        </button>
    );
}

interface Props { /** What the tour points at: one gate, or all of them */ lit?: Piece | "all"; armed: Tool | null; qubits: number; list: boolean; onList: () => void; onHide: () => void; onPick: (g: Tool) => void }

/** Every operation, by kind. Wide screens can search them, or read them as a list. */
export default function Palette({ lit, armed, qubits, list, onList, onHide, onPick }: Props) {
    const [term, setTerm] = useState("");
    const q = term.trim().toLowerCase();
    const matches = (...words: string[]) => !q || words.some((w) => w.toLowerCase().includes(q));
    const groups = GROUPS.map((g) => ({
        ...g, gates: g.gates.filter((id) => (id === CONTROL ? matches("Controlled gates", "CNOT", "CX", "CZ", "CP", "CCX", "Toffoli", "CSWAP") : isTimed(id) ? matches(nameOf(id), id, "power", "evolve", "pulse") : matches(GATES[id].name, GATES[id].label, id, g.name))), box: g.name === "Circuit" && matches("Box", "group", g.name),
    })).filter((g) => g.gates.length || g.box);
    return (
        <>
            <div className="flex h-12 shrink-0 items-center gap-1 border-b bg-bg pl-3 pr-1 max-lg:hidden">
                <h2 className="text-lg">Gates</h2>
                <label className="ml-2 flex h-9 min-w-0 flex-1 items-center rounded-md border bg-surface pl-2 text-muted focus-within:border-action">
                    <Search size={16} aria-hidden="true" className="shrink-0" />
                    <input
                        value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search" aria-label="Search gates" autoComplete="off" spellCheck={false}
                        onKeyDown={(e) => { if (e.key === "Escape" && term) { setTerm(""); e.stopPropagation(); } }}
                        className="h-full w-full min-w-0 bg-transparent px-1.5 text-base text-ink outline-none placeholder:text-muted"
                    />
                    {term && <button onClick={() => setTerm("")} aria-label="Clear the search" className="flex size-8 shrink-0 items-center justify-center rounded-md hover:text-ink"><X size={16} /></button>}
                </label>
                <button onClick={onList} aria-label={list ? "Show gates as a grid" : "Show gates as a list"} title={list ? "Show as a grid" : "Show as a list"} className={tool}>{list ? <LayoutGrid size={18} /> : <List size={19} />}</button>
                <button onClick={onHide} aria-label="Hide gates" title="Hide gates (G)" className={tool}><PanelLeftClose size={19} /></button>
            </div>
            <div className={`flex gap-6 overflow-x-auto p-4 max-lg:order-1 max-lg:border-b lg:min-h-0 lg:flex-1 lg:content-start lg:overflow-y-auto lg:overflow-x-hidden lg:p-3 ${lit === "all" ? "guided" : ""} ${list ? "lg:block lg:space-y-4" : "lg:flex-wrap lg:gap-1.5"}`} tabIndex={0} role="region" aria-label="Gates" data-gates>
                {groups.map((group) => (
                    <div key={group.name} role="group" aria-label={`${group.name} gates`} className={`shrink-0 ${list ? "" : "lg:contents"}`}>
                        <h2 className={`mb-1.5 font-sans text-sm font-medium tracking-normal text-muted ${list ? "" : "lg:sr-only"}`}>{group.name}</h2>
                        <div className={`flex gap-2 ${list ? "lg:block" : "lg:contents"}`}>
                            {group.gates.map((id) => (
                                <PaletteGate key={id} id={id} lit={lit === id} list={list} armed={armed === id} disabled={wiresOf(id) > qubits} onPick={() => onPick(id)} />
                            ))}
                            {group.box && (
                                <button onClick={() => onPick("BOX")} aria-pressed={armed === "BOX"} aria-label="Box" title="Box: group gates together" className={`flex shrink-0 items-center rounded-lg transition-[scale,background-color] ${list ? `lg:w-full lg:gap-3 lg:p-1 ${armed === "BOX" ? "lg:bg-tint" : "lg:hover:bg-sunken"}` : `active:scale-90 ${armed === "BOX" ? ring : "hover:scale-108"}`}`}>
                                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-dashed border-ink ${list ? "lg:size-9" : "lg:size-10"}`}><SquareDashed size={20} aria-hidden="true" /></span>
                                    {list && <span className="text-base max-lg:hidden">Box</span>}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {!groups.length && <p className="text-base text-muted">No gate matches “{term.trim()}”.</p>}
            </div>
        </>
    );
}
