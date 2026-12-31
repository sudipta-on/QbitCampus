import { useState } from "react";
import { createPortal } from "react-dom";
import { useDraggable } from "@dnd-kit/core";
import { LayoutGrid, List, PanelLeftClose, Search, SquareDashed, X } from "lucide-react";
import { CONTROL, GATES, GROUPS, IF, isMade, isTimed, MADE, pieceOf, TIMED, type Piece } from "../../lib/composer";
import { PieceTile } from "./Glyph";

export type Tool = Piece | "BOX";
const nameOf = (id: Piece) => (id === CONTROL ? "Control" : id === IF ? "If" : isMade(id) ? MADE[id][2] : isTimed(id) ? `${TIMED[id]} to the power t` : GATES[id].name);
const wiresOf = (id: Piece) => { if (id === CONTROL) return 2; if (id === IF) return 1; const { gate, controls = 0 } = pieceOf(id); return GATES[gate].wires + controls; };
/** Other words people look for */
const ALSO: Partial<Record<Piece, string>> = {
    [CONTROL]: "controlled gates cy cz ch cp cswap", [IF]: "condition conditional classical register if_test c_if", CX: "cx controlled not", CCX: "ccx controlled controlled not",
    X: "pauli x", Z: "phase flip", SX: "half not sqrt", SXDG: "sxdg", SDG: "sdg", TDG: "tdg", DELAY: "delay idle",
};
const tool = "flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink";
const ring = "outline-3 outline-offset-2 outline-action";

/** Shows a name while the mouse rests on a tile, or the keyboard is on it */
const hover = (onName: (over: HTMLElement | null) => void) => ({
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => { if (e.pointerType === "mouse" && !e.buttons) onName(e.currentTarget); },
    onPointerLeave: () => onName(null),
    onPointerDownCapture: () => onName(null),
    onFocus: (e: React.FocusEvent<HTMLElement>) => { if (e.currentTarget.matches(":focus-visible")) onName(e.currentTarget); },
    onBlur: () => onName(null),
});

interface GateProps { id: Piece; lit: boolean; armed: boolean; disabled: boolean; list: boolean; onPick: () => void; onName: (over: HTMLElement | null) => void }
function PaletteGate({ id, lit, armed, disabled, list, onPick, onName }: GateProps) {
    const { setNodeRef, listeners, isDragging } = useDraggable({ id: `new:${id}`, data: { gate: id }, disabled });
    return (
        <button
            ref={setNodeRef} {...listeners} {...hover(onName)} onClick={onPick} disabled={disabled}
            aria-pressed={armed} aria-label={id === CONTROL || id === IF ? nameOf(id) : `${nameOf(id)} gate`}
            className={`shrink-0 select-none rounded-lg transition-[scale,opacity,background-color] duration-150 disabled:opacity-30 ${lit ? "guided !outline-offset-2" : ""} ${isDragging ? "opacity-40" : ""} ${list
                ? `lg:flex lg:w-full lg:items-center lg:gap-3 lg:p-1 lg:text-left ${armed ? "lg:bg-tint max-lg:outline-3 max-lg:outline-offset-2 max-lg:outline-action" : "lg:enabled:hover:bg-sunken"}`
                : `active:scale-90 ${armed ? ring : "enabled:hover:scale-108"}`}`}
        >
            <PieceTile id={id} className={list ? "lg:!size-9" : "lg:!size-10"} />
            {list && <span className="truncate text-base max-lg:hidden">{nameOf(id)}</span>}
        </button>
    );
}

interface Props { /** What the tour points at: one gate, or all of them */ lit?: Piece | "all"; armed: Tool | null; qubits: number; list: boolean; onList: () => void; onHide: () => void; onPick: (g: Tool) => void }

/** Every operation, by kind. Wide screens can search them, or read them as a list. */
export default function Palette({ lit, armed, qubits, list, onList, onHide, onPick }: Props) {
    const [term, setTerm] = useState("");
    const [tip, setTip] = useState<{ name: string; x: number; y: number } | null>(null);
    const naming = (name: string) => (over: HTMLElement | null) => {
        if (!over || (list && window.innerWidth >= 1024)) return setTip(null); // the list already says it
        const { left, width, bottom } = over.getBoundingClientRect();
        setTip({ name, x: left + width / 2, y: bottom + 7 });
    };
    const q = term.trim().toLowerCase();
    const matches = (...words: string[]) => !q || words.some((w) => w.toLowerCase().includes(q));
    const groups = GROUPS.map((g) => ({
        ...g, gates: g.gates.filter((id) => matches(nameOf(id), id, g.name, ALSO[id] ?? "", ...(isTimed(id) ? ["power", "evolve", "pulse"] : Object.hasOwn(GATES, id) ? [GATES[id as keyof typeof GATES].label] : []))), box: g.name === "Circuit" && matches("Box", "group", g.name),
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
            <div className={`flex gap-6 overflow-x-auto p-4 max-lg:order-1 max-lg:border-b lg:min-h-0 lg:flex-1 lg:content-start lg:overflow-y-auto lg:overflow-x-hidden lg:p-3 ${lit === "all" ? "guided" : ""} ${list ? "lg:block lg:space-y-4" : "lg:flex-wrap lg:gap-1.5"}`} onScroll={() => setTip(null)} tabIndex={0} role="region" aria-label="Gates" data-gates>
                {groups.map((group) => (
                    <div key={group.name} role="group" aria-label={`${group.name} gates`} className={`shrink-0 ${list ? "" : "lg:contents"}`}>
                        <h2 className={`mb-1.5 font-sans text-sm font-medium tracking-normal text-muted ${list ? "" : "lg:sr-only"}`}>{group.name}</h2>
                        <div className={`flex gap-2 ${list ? "lg:block" : "lg:contents"}`}>
                            {group.gates.map((id) => (
                                <PaletteGate key={id} id={id} lit={lit === id} list={list} armed={armed === id} disabled={wiresOf(id) > qubits} onPick={() => onPick(id)} onName={naming(nameOf(id))} />
                            ))}
                            {group.box && (
                                <button {...hover(naming("Box"))} onClick={() => onPick("BOX")} aria-pressed={armed === "BOX"} aria-label="Box" className={`flex shrink-0 items-center rounded-lg transition-[scale,background-color] ${list ? `lg:w-full lg:gap-3 lg:p-1 ${armed === "BOX" ? "lg:bg-tint" : "lg:hover:bg-sunken"}` : `active:scale-90 ${armed === "BOX" ? ring : "hover:scale-108"}`}`}>
                                    <span className={`flex size-11 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-dashed border-ink ${list ? "lg:size-9" : "lg:size-10"}`}><SquareDashed size={20} aria-hidden="true" /></span>
                                    {list && <span className="text-base max-lg:hidden">Box</span>}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
                {!groups.length && <p className="text-base text-muted">No gate matches “{term.trim()}”.</p>}
            </div>
            {tip && createPortal(<span role="tooltip" style={{ left: `clamp(3.5rem, ${tip.x}px, calc(100vw - 3.5rem))`, top: tip.y }} className="pointer-events-none fixed z-50 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2.5 py-1 text-base font-medium text-bg shadow-md">{tip.name}</span>, document.body)}
        </>
    );
}
