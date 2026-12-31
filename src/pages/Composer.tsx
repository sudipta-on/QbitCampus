import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DndContext, DragOverlay, MouseSensor, pointerWithin, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { AlignStartVertical, Check, CircuitBoard, Copy, Download, Eraser, FileCode2, FilePlus, FolderOpen, Hourglass, Library, Link2, Maximize, Minus, Move, PanelLeftOpen, Pencil, PanelRightOpen, Play, Plus, Redo2, Rows3, ScanSearch, Share2, Signpost, TriangleAlert, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import Menu, { type MenuItem } from "../components/common/Menu";
import Slide from "../components/common/Slide";
import { useTheme } from "../components/common/ThemeProvider";
import Canvas, { BIT_H } from "../components/composer/Canvas";
import CodePanel from "../components/composer/CodePanel";
import { CELL_H, CELL_W, PieceTile, Tile } from "../components/composer/Glyph";
import ClockBar from "../components/composer/ClockBar";
import { useClock } from "../components/composer/useClock";
import Expectation from "../components/composer/Expectation";
import ImportSheet, { type Source } from "../components/composer/ImportSheet";
import Inspector from "../components/composer/Inspector";
import NoiseControls from "../components/composer/NoiseControls";
import Optimise, { type Start } from "../components/composer/Optimise";
import Palette, { type Tool } from "../components/composer/Palette";
import { Dials, QSphere, StateNote, StateTable } from "../components/composer/Panels";
import Playhead from "../components/composer/Playhead";
import { Amplitudes, Chances, type ChanceMode } from "../components/composer/Plots";
import Registers, { REGISTERS } from "../components/composer/Registers";
import Resizer from "../components/composer/Resizer";
import Toast, { type Said } from "../components/composer/Toast";
import { useComposer } from "../components/composer/useComposer";
import { useOptimiser } from "../components/composer/useOptimiser";
import { clampHeight, CODE_W, GATES_W, SMALLEST, slugOf, UNTITLED, useView, ZOOMS } from "../components/composer/useView";
import { STOPS, type Moment } from "../components/composer/tour";
import Tour from "../components/tools/Tour";
import ToolBar from "../components/tools/ToolBar";
import ToolFooter from "../components/tools/ToolFooter";
import { entangledQubits } from "../lib/circuit";
import {
    addBit, addControl, addQubit, addWhen, arrange, classical, CONTROL, decode, defaultWires, depthOf, encode, EXAMPLES, frames, GATES, holder, IF, layers, MAX_BITS, MAX_QUBITS, nameOf, pieceOf, quantum, reading,
    removeBit, removeQubit, spans, toCode, total, touches, whenText, wireNames,
    type Doc, type Language, type Piece, type Placed,
} from "../lib/composer";
import { download, toPng } from "../lib/download";
import { circuitSvg } from "../lib/drawing";
import { readQasm } from "../lib/qasm";
import { parseObservable } from "../lib/observable";
import { moves, TIMES } from "../lib/power";
import { readQiskit, type Origin, type Reading } from "../lib/qiskit";
import { atMoment, densities, outcomes, readAlong, readouts, run, sample, signOf, study, toAmps, type Noise } from "../lib/engine";

const VIEWS = [["results", "Results"], ["state", "State"], ["code", "Code"]] as const;
const LEFT = [["odds", "Outcomes"], ["mean", "Expectation"], ["tune", "Optimise"]] as const;
const RIGHT = [["sphere", "Q-sphere"], ["plot", "Statevector"], ["dials", "Phase dials"], ["table", "Table"]] as const;
const HINT = "Pick a gate, then tap a wire. Tap a gate on the circuit to change it here, or drag around several to choose them.";
/** Least widths of the gates panel, the code and the circuit between them */
const [GATES_MIN, CODE_MIN, CIRCUIT_MIN] = [240, 256, 416];
type Dragged = { gate?: Piece; op?: Placed };

const mac = /Mac|iPhone|iPad/.test(navigator.userAgent);
const cmd = (key: string, shift = false) => (mac ? `${shift ? "⇧" : ""}⌘${key}` : `Ctrl+${shift ? "Shift+" : ""}${key}`);
const tool = "flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-colors enabled:hover:bg-sunken enabled:hover:text-ink disabled:opacity-35";
const rail = "hidden w-12 shrink-0 flex-col items-center gap-3 pt-4 text-base font-medium text-muted outline-offset-[-3px] transition-colors hover:bg-sunken hover:text-ink lg:flex";
const rule = <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-line @max-[735px]:hidden" />;
const chooseFile = () => document.getElementById("circuit-file")?.click();
const underline = <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-action" />;

function Tabs<T extends string>({ name, tabs, current, onPick, bare }: { bare?: boolean; name: string; tabs: readonly (readonly [T, string])[]; current: T; onPick: (id: T) => void }) {
    return (
        <Slide current={current} role="group" aria-label={name} pill={underline} className={`flex shrink-0 overflow-x-auto px-1 ${bare ? "" : "border-b bg-bg"}`}>
            {tabs.map(([id, label]) => (
                <button key={id} aria-pressed={current === id} onClick={() => onPick(id)} className={`min-h-11 shrink-0 px-3 @max-md:px-2 text-base font-medium outline-offset-[-3px] transition-colors ${current === id ? "text-ink" : "text-muted hover:text-ink"}`}>{label}</button>
            ))}
        </Slide>
    );
}

export default function Composer() {
    const [{ doc, past, future, selected }, dispatch] = useComposer();
    const { view: arranged, change, flip, zoomBy } = useView();
    const [tour, setTour] = useState<{ at: number; then: Moment; did: boolean } | null>(null);
    const guide = tour && STOPS[tour.at];
    // The tour can point at a panel that is hidden, so it shows for as long as that stop lasts
    const opens = guide && ({ gates: "gates", settings: "gates", results: "results", state: "state", code: "code" } as const)[guide.about as "gates"];
    const view = opens ? { ...arranged, [opens]: true } : arranged;
    const { theme, toggleTheme } = useTheme();
    const [said, setSaid] = useState<Said | null>(null); // the floating alert
    const tell = (icon: Said["icon"], title: string, more: Partial<Said> = {}) => setSaid((last) => ({ id: (last?.id ?? 0) + 1, icon, title, ...more }));
    const hush = useCallback((id: number) => setSaid((last) => (last?.id === id ? { ...last, over: true } : last)), []);
    /** For a new circuit taking the place of the old: offers to undo it. Smaller edits can be seen on the wires, so they say nothing */
    const changed = (icon: Said["icon"], title: string, note?: string) => tell(icon, title, { note, from: doc });
    const failed = (title: string, note?: string) => tell(TriangleAlert, title, { note, bad: true });
    // Once something else has changed, going back would undo the wrong thing, so the alert leaves
    const alert = said && !said.over && (!said.from || past.at(-1) === said.from) ? said : null;
    const [params, setParams] = useSearchParams();
    const [armed, setArmed] = useState<Tool | null>(null);
    const [note, setNote] = useState(HINT);
    const [stop, setStop] = useState<number | null>(null); // null keeps the playhead at the end
    const [playing, setPlaying] = useState(false);
    const [noisy, setNoisy] = useState(false);
    const [times, setTimes] = useState<Noise>({ t1: 100, t2: 80, error: 0.01 });
    const [seed, setSeed] = useState(1);
    const [shots, setShots] = useState(1024);
    const [batch, setBatch] = useState(1); // each run of the shots draws afresh
    const [mode, setMode] = useState<ChanceMode>("exact");
    const [values, setValues] = useState(false);
    const [hot, setHot] = useState<number | null>(null);
    const [hotBits, setHotBits] = useState<number | null>(null);
    const [phoneView, setPhoneView] = useState<(typeof VIEWS)[number][0]>("results");
    const [left, setLeft] = useState<(typeof LEFT)[number][0]>("odds");
    const [observable, setObservable] = useState<string | null>(null); // null follows the number of qubits
    const [right, setRight] = useState<(typeof RIGHT)[number][0]>("sphere");
    const [language, setLanguage] = useState<Language>("qiskit");
    const [dragged, setDragged] = useState<Dragged | null>(null);
    const [under, setUnder] = useState<{ wire: number; col: number } | null>(null); // the cell a dragged gate is over
    const [shared, setShared] = useState(false);
    const [draft, setDraft] = useState<{ text: string; origin: Origin; reading: Reading } | null>(null); // Qiskit as typed
    const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null); // the button the import sheet opens from
    const writing = useRef({ at: 0, session: 0 });
    const [source, setSource] = useState<Source | null>(null); // what the import sheet is open on
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }));

    const n = doc.qubits;
    const settled = useDeferredValue(times); // keeps the T1 and T2 sliders smooth on big circuits
    const noise = noisy ? settled : null;
    const [qregs, cregs] = [quantum(doc), classical(doc)];
    const [names, bits] = [wireNames(qregs), wireNames(cregs)];
    const placed = useMemo(() => arrange(doc), [doc]);
    const changing = placed.some((o) => moves(o.power));
    const clock = useClock(changing);
    // What everything below is worked out from: the circuit at this moment
    const live = useMemo(() => atMoment(placed, clock.t), [placed, clock.t]);
    const boxes = useMemo(() => frames(doc, placed), [doc, placed]);
    const depth = depthOf(placed);
    const depths = useMemo((): [string, number, string][] => {
        const bits = total(classical(doc));
        const [whole, together] = [layers(placed, n, bits, true), layers(placed, n, bits, false)];
        const differs = whole !== together && !placed.some((o) => o.box !== undefined);
        return [
            ["Depth", whole, `Layers of operations, one after another. Each measurement takes its own.${differs ? ` Qiskit’s depth() gives ${together}, because it measures different qubits at once.` : ""}`],
            ["2q depth", layers(placed, n, bits, false, (o) => o.wires.length > 1), "Layers with gates on two or more qubits, which cause most of the errors on real chips"],
        ];
    }, [placed, n, doc]);
    const step = Math.min(stop ?? depth, depth);
    const history = useMemo(() => densities(live, n, noise), [live, n, noise]);
    const now = useMemo(() => readouts(history[step], n), [history, step, n]);
    const results = useMemo(() => outcomes(live.filter((o) => o.col < step), n, noise, total(classical(doc))), [live, step, n, noise, doc]);
    // Dashed in the plot: the same circuit with perfect gates and qubits that last
    const ideal = useMemo(() => (noise ? outcomes(live.filter((o) => o.col < step), n, null, total(classical(doc))).probs : null), [live, step, n, noise, doc]);
    const clean = useMemo(() => (left !== "odds" && ideal ? densities(live.filter((o) => o.col < step), n, null).at(-1)! : null), [left, ideal, live, step, n]);
    const counts = useMemo(() => sample(results.probs, shots, batch), [results, shots, batch]);
    const one = useMemo(() => run(live.filter((o) => o.col < step), n, seed), [live, step, n, seed]);
    const state = useMemo(() => toAmps(one.states[one.states.length - 1]), [one]);
    const linked = useMemo(() => entangledQubits(state, n), [state, n]);
    // A phase disc shows every qubit as it arrives at the disc's column
    const probe = useMemo(() => {
        const { states } = run(live, n, seed);
        return (col: number) => {
            const at = Math.min(col, depth);
            const together = entangledQubits(toAmps(states[at]), n);
            return readouts(history[at], n).map((r, q) => ({ r, linked: together.includes(q) }));
        };
    }, [live, n, seed, depth, history]);
    const probes = useMemo(() => new Map(placed.filter((o) => o.gate === "DISC").map((o) => [o.id, probe(o.col)])), [placed, probe]);
    const qiskit = useMemo(() => toCode(doc, placed, "qiskit"), [doc, placed]);
    const code = useMemo(() => (language === "qiskit" ? qiskit : toCode(doc, placed, language)), [doc, placed, language, qiskit]);
    const rest = () => { setPlaying(false); setStop(null); };
    // What was typed stays on show for as long as the circuit is the one it made
    const typed = draft && draft.reading.doc === doc ? draft : null;
    const question = observable ?? "Z".repeat(n);
    const asked = useMemo(() => parseObservable(question, n), [question, n]);
    const terms = typeof asked === "string" ? null : asked;
    const tuner = useOptimiser(doc, names, terms, noise, left === "tune", clock, (next) => { rest(); dispatch({ type: "write", doc: next, tag: "optimise" }); });
    const average = useMemo(() => (left !== "tune" || !terms ? null : terms.reduce((sum, t) => sum + t.weight * readAlong(history[depth], n, t.axes).reduce((s, p, i) => s + signOf(i) * p, 0), 0)), [left, terms, history, depth, n]);
    const likely = useMemo(() => {
        if (left !== "tune") return null;
        const chances = Array.from({ length: 2 ** n }, (_, i) => history[depth].re[i + i * 2 ** n]);
        const top = Math.max(...chances);
        return { reading: chances.findIndex((c) => c > top - 1e-9).toString(2).padStart(n, "0"), chance: top };
    }, [left, history, depth, n]);
    const basis = Array.from({ length: 2 ** n }, (_, i) => i.toString(2).padStart(n, "0"));
    const readings = results.measured ? results.probs.map((_, i) => reading(i, cregs)) : basis;
    const focus = hot !== null && hot < 2 ** n ? hot : null;
    const chosen = selected.length === 1 && armed !== "BOX" ? placed.find((o) => o.id === selected[0]) ?? null : null;
    const target = chosen?.power ? chosen.wires[chosen.wires.length - 1] : null;
    const course = useMemo(() => (chosen?.power && target !== null ? study(placed, chosen, target, n, noise, TIMES) : null), [chosen, target, placed, n, noise]);
    const present = chosen && target !== null ? { before: readouts(history[chosen.col], n)[target], after: readouts(history[chosen.col + 1], n)[target] } : null;
    const box = boxes.find((f) => f.id === chosen?.box) ?? null;

    /* ------------------------------------------------- The tour */
    const recent = placed.reduce<(typeof placed)[number] | null>((a, o) => (a && a.id > o.id ? a : o), null);
    const newest = recent && { wire: recent.wires[recent.wires.length - 1], col: recent.col };
    const moment: Moment = {
        armed, ops: doc.ops.length, controls: doc.ops.reduce((sum, o) => sum + (o.controls ?? 0), 0), measures: doc.ops.filter((o) => o.gate === "M").length,
        chosen: selected.length, runs: batch, stateView: right, shared, end: depth,
        newest,
    };
    if (tour && !tour.did && guide?.done?.(moment, tour.then)) setTour({ ...tour, did: true });
    const lead = (at: number) => {
        const { about } = STOPS[at];
        if (about === "results" || about === "state" || about === "code") setPhoneView(about);
        if (about === "results") setLeft("odds");
        if (about === "gates") setArmed(null); // so the only ring is the tour’s
        if (about === "settings") select(null); // so that there is a gate left to choose
        setTour({ at, then: moment, did: false });
    };
    const lit = (about: (typeof STOPS)[number]["about"]) => (guide?.about === about ? "guided" : "");
    const touring = tour?.at;
    useEffect(() => {
        if (touring === undefined) return;
        const part = [...document.querySelectorAll<HTMLElement>(".guided")].find((e) => e.offsetParent);
        if (!part) return;
        const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
        const gates = part.closest<HTMLElement>("[data-gates]");
        if (gates && gates !== part) {
            const [a, b] = [part.getBoundingClientRect(), gates.getBoundingClientRect()];
            gates.scrollBy({ left: a.left - b.left - (b.width - a.width) / 2, top: a.top - b.top - (b.height - a.height) / 2, behavior });
        }
        // On a small screen the page itself scrolls: bring the part up under the bar, above the tour
        const { about } = STOPS[touring];
        if (innerWidth >= 1024 || about === "share") return;
        const from = about === "settings" ? document.getElementById("circuit-area")! : gates ?? part;
        window.scrollTo({ top: from.getBoundingClientRect().top + scrollY - document.querySelector("header")!.offsetHeight - 8, behavior });
    }, [touring]);

    const arrived = useRef(() => {});
    useEffect(() => { arrived.current = () => changed(Link2, "Shared circuit opened", "Undo brings yours back"); });
    // A shared link loads as an ordinary change, so undo brings your own circuit back
    const link = params.get("c");
    useEffect(() => {
        if (link === null) return;
        const found = decode(link);
        if (found) { dispatch({ type: "load", doc: found }); arrived.current(); }
        setParams({}, { replace: true });
    }, [link, dispatch, setParams]);

    useEffect(() => {
        if (!playing) return;
        const timer = setTimeout(() => {
            if (step + 1 >= depth) { setPlaying(false); setStop(null); }
            else setStop(step + 1);
        }, 750);
        return () => clearTimeout(timer);
    }, [playing, step, depth]);

    // A long circuit follows along, so the step being looked at is never out of sight
    useEffect(() => {
        if (!view.inspect) return;
        const line = [...document.querySelectorAll<HTMLElement>("[data-playhead]")].find((e) => e.offsetParent);
        const box = line?.closest<HTMLElement>('[role=group][aria-label="Circuit"]');
        if (!line || !box) return;
        const [edge, wide] = [box.getBoundingClientRect().left, box.clientWidth];
        const x = line.offsetParent!.getBoundingClientRect().left + step * CELL_W * view.zoom - edge;
        if (x < 100 || x > wide - 110) box.scrollBy({ left: x - wide / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, [step, view.inspect, view.zoom]);

    // The results give way when the circuit needs the room, so no wire starts out hidden behind them.
    // Dragging them taller afterwards still works. The numbers are the bars above and below the circuit
    const lines = !view.bits ? 0 : view.eachBit ? bits.length : cregs.length;
    const taken = 56 + 41 + Math.ceil((28 + n * CELL_H + lines * BIT_H) * view.zoom);
    const bar = useRef<HTMLDivElement>(null);
    const extra = useRef<HTMLDivElement>(null);
    const settings = view.gates || selected.length > 0 || armed !== null;
    // The side panels give way on a narrower window, so the circuit always keeps a workable width
    const [screen, setScreen] = useState(innerWidth);
    const gatesMax = Math.max(GATES_MIN, Math.min(560, screen - (view.code ? CODE_MIN : 48) - CIRCUIT_MIN));
    const gatesWidth = Math.min(view.gatesWidth, gatesMax);
    const codeMax = Math.max(CODE_MIN, Math.min(860, screen - (settings ? gatesWidth : 48) - CIRCUIT_MIN));
    const codeWidth = Math.min(view.codeWidth, codeMax);
    useEffect(() => {
        const measure = () => setScreen(innerWidth);
        window.addEventListener("resize", measure);
        return () => window.removeEventListener("resize", measure);
    }, []);
    useLayoutEffect(() => {
        const fit = () => change((v) => ({ height: Math.min(v.height, clampHeight(innerHeight - taken - bar.current!.offsetHeight - (extra.current?.offsetHeight ?? 0))) }));
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, [taken, gatesWidth, codeWidth, view.inspect, noisy, changing, change]);

    /** As large as the whole circuit can be drawn without scrolling */
    const fit = () => {
        const box = [...document.querySelectorAll<HTMLElement>('[role=group][aria-label="Circuit"]')].find((e) => e.offsetParent);
        const row = box?.firstElementChild;
        if (!box || !row) return;
        const [first, , ...after] = [...row.children].map((e) => e.getBoundingClientRect().width / view.zoom);
        const wide = first + Math.max(depth + 2, 10) * CELL_W + after.reduce((sum, w) => sum + w, 0) + 4;
        const tall = 32 + n * CELL_H + lines * BIT_H;
        // On a small screen the page grows with the circuit, so only its width counts
        const zoom = Math.min(box.clientWidth / wide, innerWidth >= 1024 ? box.clientHeight / tall : Infinity);
        change({ zoom: Math.max(SMALLEST, Math.min(ZOOMS[ZOOMS.length - 1], Math.floor(zoom * 100) / 100)) });
        box.scrollTo(0, 0);
    };
    /** Qiskit typed into the code window becomes the circuit, line by line */
    const type = (text: string, time: number) => {
        const origin = typed?.origin ?? { doc, lines: toCode(doc, placed, "qiskit") };
        const reading = readQiskit(text, origin);
        // A pause starts a new undo step
        if (time - writing.current.at > 1500) writing.current.session++;
        writing.current.at = time;
        setDraft(text === origin.lines.map((l) => l.text).join("\n") ? null : { text, origin, reading });
        if (reading.doc !== doc) { rest(); setArmed(null); dispatch({ type: "write", doc: reading.doc, tag: `code${writing.current.session}` }); }
    };
    const begin = (start: Start) => {
        const found = decode(start.code);
        if (!found) return;
        rest(); setArmed(null); setNote(start.note); change({ name: start.name }); setObservable(start.text); tuner.change({ aim: 1, together: null });
        dispatch({ type: "load", doc: found });
        changed(CircuitBoard, `${start.name} is ready`, "Press Run the optimiser to begin");
    };
    const undo = (type: "undo" | "redo") => {
        if (!(type === "undo" ? past : future).length) return;
        rest();
        dispatch({ type });
    };
    const remove = () => { if (!selected.length) return; dispatch({ type: "remove" }); };
    const duplicate = () => { if (!selected.length) return; rest(); dispatch({ type: "duplicate" }); };
    const boxUp = () => { if (!selected.length) return; setArmed(null); dispatch({ type: "group" }); };
    const clear = () => { rest(); changed(Eraser, "Circuit cleared"); setNote("Empty circuit. Pick a gate, then tap a wire."); dispatch({ type: "load", doc: { ...doc, ops: [], boxes: undefined } }); };
    const add = (gate: Piece, wire: number, col: number) => {
        if (gate === CONTROL) {
            const next = addControl(doc, wire, col);
            if (typeof next === "string") { setArmed(null); dispatch({ type: "select", id: null }); setNote(next); failed("The control can’t go there", next); return; }
            rest();
            dispatch({ type: "control", wire, col });
            return;
        }
        if (gate === IF) {
            const next = addWhen(doc, wire, col);
            if (typeof next === "string") { setArmed(null); dispatch({ type: "select", id: null }); setNote(next); failed("“If” can’t go there", next); return; }
            rest(); setArmed(null);
            dispatch({ type: "when", wire, col });
            return;
        }
        const { gate: plain, controls = 0, power } = pieceOf(gate);
        if (GATES[plain].wires + controls > n) return;
        rest();
        dispatch({ type: "add", gate: plain, controls: controls || undefined, wires: defaultWires(plain, wire, n, controls), col, power });
    };
    const select = (id: number | null, more = false) => {
        const many = more || armed === "BOX";
        if (armed !== "BOX") setArmed(null);
        dispatch({ type: "select", id, more: many });
    };
    const pick = (g: Tool) => {
        // The box tool starts from whatever is already chosen
        if (g !== "BOX") dispatch({ type: "select", id: null });
        setArmed(armed === g ? null : g);
    };

    const drop = ({ active, over }: DragEndEvent) => {
        setDragged(null);
        const to = over?.data.current as { wire: number; col: number } | undefined;
        const from = active.data.current as Dragged | undefined;
        if (!to || !from) return;
        if (from.gate) { setArmed(null); add(from.gate, to.wire, to.col); return; }
        if (!from.op) return;
        rest();
        // Keep a wide gate's shape and stop it at the edges
        const { wires, id } = from.op;
        const lo = Math.min(...wires);
        const shift = Math.min(to.wire, n - 1 - (Math.max(...wires) - lo)) - lo;
        // Dragging one of several chosen gates takes the others along
        if (selected.length > 1 && selected.includes(id)) { dispatch({ type: "shift", columns: to.col - from.op.col, rows: to.wire - lo }); return; }
        dispatch({ type: "move", id, wires: wires.map((w) => w + shift), col: to.col });
    };

    const shoot = () => { setMode("counts"); setBatch((b) => b + 1); };
    // Leaving the steps goes back to the whole circuit, so nothing stays half run out of sight
    const inspect = () => { if (view.inspect) rest(); flip("inspect"); };

    const goTo = (to: number) => { setPlaying(false); setStop(to >= depth ? null : Math.max(0, to)); };
    const play = () => {
        if (playing) { setPlaying(false); return; }
        if (step === depth) setStop(0);
        setPlaying(true);
    };

    // While a control is held over the circuit, say what letting go would make
    const held = dragged ? dragged.gate ?? dragged.op!.gate : null;
    const trial = held === "DISC" && under && !(dragged?.op && selected.length > 1 && selected.includes(dragged.op.id)) ? { col: under.col, probes: probe(under.col) } : null;
    const would = (held === CONTROL || held === IF) && under && under.wire < n ? (held === IF ? addWhen : addControl)(doc, under.wire, under.col) : null;
    const together = dragged?.op && selected.length > 1 && selected.includes(dragged.op.id) ? selected.length : 0;
    const outcome = would && (typeof would === "string" ? would : [would.doc.ops.find((o) => o.id === would.id)!].map((o) => `${nameOf(o)}${held === IF ? ` if ${whenText(o.when!, cregs)}` : ""}`)[0]);

    /* ------------------------------------------------- Files and exports */
    const share = async () => {
        const url = `${location.origin}${location.pathname}?c=${encodeURIComponent(encode(doc))}`;
        try {
            await navigator.clipboard.writeText(url);
            setShared(true);
            tell(Link2, "Link copied", { note: "Anyone who opens it gets this circuit" });
            setTimeout(() => setShared(false), 1800);
        } catch {
            window.prompt("Copy this link", url);
        }
    };
    const slug = slugOf(view.name);
    const file = (usual: string) => (!slug ? usual : usual.startsWith("circuit.") ? usual.replace("circuit", slug) : `${slug}-${usual}`);
    /** Saves a file, and says so */
    const give = (name: string, data: Parameters<typeof download>[1], type?: string) => { download(name, data, type); tell(Download, "Sent to your downloads", { note: name }); };
    const save = () => give(file("circuit.json"), JSON.stringify({ app: "QbitCampus", name: view.name, circuit: encode(doc) }, null, 2), "application/json");
    const open = async (from: File) => {
        let found: Doc | null = null;
        let name: unknown;
        if (/\.qasm$/i.test(from.name)) {
            const read = readQasm(await from.text());
            if (typeof read === "string") { select(null); setNote(`${from.name} can’t be opened. ${read}`); failed(`${from.name} can’t be opened`, read); return; }
            [found, name] = [read, from.name.replace(/\.qasm$/i, "")];
        } else try { if (from.size < 1e5) { const data = JSON.parse(await from.text()); found = decode(data.circuit); name = data.name; } } catch { /* not a circuit file */ }
        if (!found) { select(null); setNote(`${from.name} isn’t a circuit saved from the composer or an OpenQASM file.`); failed(`${from.name} can’t be opened`, "It isn’t a circuit saved here or an OpenQASM file"); return; }
        rest();
        setNote(`Opened ${from.name}.`);
        changed(FolderOpen, `${from.name} opened`);
        change({ name: typeof name === "string" && name.trim() ? name.trim().slice(0, 60) : UNTITLED });
        dispatch({ type: "load", doc: found });
    };
    const text = (to: Language) => to === "qiskit" && typed ? typed.text.replace(/\n*$/, "\n") : toCode(doc, placed, to).map((l) => l.text).join("\n") + "\n";
    const drawing = () => circuitSvg(doc, placed, boxes, depth, new Map([...probes].map(([id, p]) => [id, p.map((x) => x.r)])));
    const png = async () => {
        try { give(file("circuit.png"), await toPng(drawing()), "image/png"); } catch { setNote("The picture couldn’t be drawn here. Export SVG instead."); failed("The picture couldn’t be drawn", "Choose Drawing in the Export menu instead"); }
    };
    const resultsCsv = () => `result,probability,counts (${shots} shots)\n` + results.probs.map((p, i) => `"${readings[i]}",${p.toFixed(8)},${counts[i]}`).join("\n") + "\n";
    const stateCsv = () => "state,real,imaginary,probability\n" + state.map(([re, im], i) => `"${basis[i]}",${re.toFixed(8)},${im.toFixed(8)},${(re * re + im * im).toFixed(8)}`).join("\n") + "\n";
    const fullScreen = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { /* not allowed here */ }); };

    const shortcuts = (e: KeyboardEvent) => {
        if ((e.target as HTMLElement).matches?.("input:not([type=range]):not([type=checkbox]), textarea")) return; // typing a name or an angle
        if (document.querySelector("dialog[open]")) return; // the circuit is behind a sheet
        const key = e.key.toLowerCase();
        const held = e.metaKey || e.ctrlKey;
        const does = held
            ? { z: () => undo(e.shiftKey ? "redo" : "undo"), y: () => undo("redo"), a: () => dispatch({ type: "all" }), s: save, o: () => chooseFile() }[key]
            : e.altKey ? undefined : {
                delete: remove, backspace: remove,
                escape: () => { setArmed(null); dispatch({ type: "select", id: null }); },
                d: duplicate, g: () => flip("gates"), c: () => flip("code"), r: () => flip("results"), s: () => flip("state"), i: () => inspect(), f: fit, ...(changing && { t: clock.toggle }), ...(view.inspect && { ",": () => goTo(step - 1), ".": () => goTo(step + 1) }),
                "+": () => zoomBy(1), "=": () => zoomBy(1), "-": () => zoomBy(-1), 0: () => change({ zoom: 1 }),
            }[key];
        if (!does) return;
        e.preventDefault();
        does();
    };
    const latest = useRef(shortcuts);
    useEffect(() => { latest.current = shortcuts; });
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => latest.current(e);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    // The menu hands the focus back to its button first, which is where the sheet should open
    const bring = (from: Source) => {
        const box = document.activeElement?.getBoundingClientRect();
        setAnchor(box?.width ? { x: box.left + box.width / 2, y: box.bottom } : null);
        setSource(from);
    };
    const menus: [string, MenuItem[]][] = [
        ["File", [
            { label: "New circuit", onSelect: () => { rest(); setNote(HINT); change({ name: UNTITLED }); changed(FilePlus, "New circuit started"); dispatch({ type: "load", doc: { qubits: 2, ops: [] } }); } },
            { label: "Open…", hint: cmd("O"), onSelect: () => chooseFile() },
            { label: "Save", note: file("circuit.json"), hint: cmd("S"), onSelect: save },
            { label: "Rename…", onSelect: () => { const field = document.getElementById("circuit-name") as HTMLInputElement | null; field?.focus(); } },
            { label: "Copy link", divider: true, onSelect: share },
        ]],
        ["Edit", [
            { label: "Undo", hint: cmd("Z"), disabled: !past.length, onSelect: () => undo("undo") },
            { label: "Redo", hint: cmd("Z", true), disabled: !future.length, onSelect: () => undo("redo") },
            { label: "Select all", hint: cmd("A"), divider: true, disabled: !doc.ops.length, onSelect: () => dispatch({ type: "all" }) },
            { label: "Duplicate", hint: "D", disabled: !selected.length, onSelect: duplicate },
            { label: "Box", disabled: !selected.length, onSelect: boxUp },
            { label: "Delete", hint: "Del", disabled: !selected.length, onSelect: remove },
            { label: "Clear circuit", divider: true, disabled: !doc.ops.length, onSelect: clear },
        ]],
        ["View", [
            { label: "Gates", hint: "G", toggle: true, selected: view.gates, onSelect: () => flip("gates") },
            { label: "Code", hint: "C", toggle: true, selected: view.code, onSelect: () => flip("code") },
            { label: "Results", hint: "R", toggle: true, selected: view.results, onSelect: () => flip("results") },
            { label: "State", hint: "S", toggle: true, selected: view.state, onSelect: () => flip("state") },
            { label: "Step controls", hint: "I", toggle: true, divider: true, selected: view.inspect, onSelect: inspect },
            { label: "Phase discs at the end", toggle: true, selected: view.disks, onSelect: () => flip("disks") },
            { label: "Classical registers", toggle: true, selected: view.bits, onSelect: () => flip("bits") },
            { label: "Separate line for each bit", toggle: true, disabled: !view.bits, selected: view.eachBit, onSelect: () => flip("eachBit") },
            { label: "Dark theme", toggle: true, selected: theme === "dark", onSelect: toggleTheme },
            { label: "Full screen", divider: true, disabled: !document.fullscreenEnabled, onSelect: fullScreen },
        ]],
        ["Import", [
            { label: "Circuit library…", note: "TwoLocal, QAOA, GHZ, Fourier transform", icon: <Library size={18} />, onSelect: () => bring("library") },
            { label: "OpenQASM code…", note: "Paste it or open a file", icon: <FileCode2 size={18} />, onSelect: () => bring("qasm") },
            { label: "Saved circuit…", note: "A .json file from this composer", icon: <FolderOpen size={18} />, onSelect: () => chooseFile() },
        ]],
        ["Export", [
            { label: "Picture", note: file("circuit.png"), disabled: !depth, onSelect: png },
            { label: "Drawing", note: file("circuit.svg"), disabled: !depth, onSelect: () => give(file("circuit.svg"), drawing(), "image/svg+xml") },
            { label: "Qiskit", note: file("circuit.py"), divider: true, onSelect: () => give(file("circuit.py"), text("qiskit")) },
            { label: "OpenQASM 3", note: file("circuit.qasm"), onSelect: () => give(file("circuit.qasm"), text("qasm")) },
            { label: "Results", note: file("results.csv"), divider: true, onSelect: () => give(file("results.csv"), resultsCsv(), "text/csv") },
            { label: "Amplitudes", note: file("statevector.csv"), onSelect: () => give(file("statevector.csv"), stateCsv(), "text/csv") },
        ]],
        ["Examples", EXAMPLES.map((x) => ({
            label: x.name, note: x.about, icon: <CircuitBoard size={18} />,
            onSelect: () => {
                rest(); setArmed(null); setNote(x.note); setNoisy(false); change({ name: x.name });
                changed(CircuitBoard, `${x.name} loaded`);
                dispatch({ type: "load", doc: decode(x.code)! });
            },
        }))],
    ];

    /* ------------------------------------------------- Pressing a wire's name */
    const registers = (next: Doc) => { rest(); dispatch({ type: "registers", doc: next }); };
    const wireMenu = (kind: "qubit" | "bit", at: number): MenuItem[] => {
        const quantumWire = kind === "qubit";
        const regs = quantumWire ? qregs : cregs;
        const reg = holder(regs, at);
        const name = (quantumWire ? names : bits)[at];
        const lost = quantumWire ? placed.filter((o) => !spans(o.gate) && touches(o, at) && o.wires.includes(at)).length : 0;
        const full = quantumWire ? n === MAX_QUBITS : bits.length === MAX_BITS;
        return [
            { label: `Add a ${kind}`, note: full ? `${quantumWire ? MAX_QUBITS : MAX_BITS} is the most there can be` : `At the end of register ${regs[reg].name}`, icon: <Plus size={18} />, disabled: full, onSelect: () => { registers((quantumWire ? addQubit : addBit)(doc, reg)); } },
            { label: `Remove ${name}`, note: lost ? `${lost} ${lost === 1 ? "gate goes" : "gates go"} with it` : undefined, icon: <Minus size={18} />, disabled: total(regs) === 1, onSelect: () => { registers((quantumWire ? removeQubit : removeBit)(doc, at)); } },
            { label: "Edit registers…", note: "Names, sizes and new registers", icon: <Rows3 size={18} />, divider: true, onSelect: () => document.getElementById(REGISTERS)?.showPopover() },
        ];
    };

    const stateProps = { n, state, hot: focus, onHot: setHot };
    const panel = (id: "results" | "state") => `${phoneView === id ? "" : "max-lg:hidden"} ${view[id] ? "" : "lg:hidden"}`;
    const codePanel = (onClose: () => void) => <CodePanel
        lines={code} language={language} selected={selected}
        writing={{
            text: typed?.text ?? qiskit.map((l) => l.text).join("\n"), made: typed?.reading.made ?? qiskit.map((l) => (l.op === undefined ? [] : [l.op])),
            troubles: typed?.reading.troubles ?? [], missing: typed?.reading.missing ?? [], own: !!typed,
            onText: type, onTidy: () => setDraft(null), onPick: (ids) => { setArmed(null); dispatch({ type: "pick", ids }); },
        }}
        onLanguage={setLanguage} onSelect={select} onClose={onClose} file={slug || "circuit"}
        onSaid={(what, name) => (what === "copied" ? tell(Copy, `${name} code copied`) : tell(Download, "Sent to your downloads", { note: name }))} />;

    return (
        <div data-window className={`composer workbench flex min-h-dvh flex-col bg-surface lg:h-dvh lg:overflow-hidden ${tour ? "max-lg:pb-56" : ""}`} style={{ "--results": `${view.height}px`, "--gates": `${settings ? gatesWidth : 48}px`, "--code": `${view.code ? codeWidth : 48}px` } as React.CSSProperties} data-ticking={clock.running || undefined}>
            <ToolBar name="Composer" short="Composer" alone menus={menus.map(([name, items]) => (
                <Menu key={name} label={name} bare items={items} className="flex h-10 shrink-0 items-center rounded-md px-3 max-md:flex-1 max-md:justify-center max-md:px-1 lg:max-xl:px-1.5 text-base transition-colors hover:bg-sunken aria-expanded:bg-sunken" />
            ))} middle={(
                <label title={`Saved as ${file("circuit.json")}`} className="group flex h-10 w-full min-w-0 items-center gap-2 rounded-md border bg-bg px-2.5 transition-colors focus-within:border-action hover:border-action">
                    <Pencil size={15} aria-hidden="true" className="shrink-0 text-muted group-focus-within:text-action" />
                    <input
                        id="circuit-name" value={view.name} aria-label="Name of the circuit" placeholder="Name this circuit" maxLength={60} spellCheck={false} autoComplete="off"
                        onChange={(e) => change({ name: e.target.value })} onBlur={(e) => change({ name: e.target.value.trim() || UNTITLED })} onFocus={(e) => e.target.select()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur(); }}
                        className="h-full min-w-0 flex-1 truncate bg-transparent text-base font-medium outline-none"
                    />
                    <span aria-hidden="true" className="shrink-0 text-sm text-muted lg:hidden">{file("circuit.json")}</span>
                </label>
            )}>
                <button aria-pressed={!!tour} aria-label="Tour" title="Tour" onClick={() => (tour ? setTour(null) : lead(0))} className="flex h-10 items-center justify-center gap-2 rounded-md px-3 text-base font-medium transition-colors hover:bg-sunken aria-pressed:bg-tint aria-pressed:text-action max-sm:w-10 max-sm:px-0 lg:max-xl:w-10 lg:max-xl:px-0">
                    <Signpost size={18} aria-hidden="true" /> <span className="max-sm:hidden lg:max-xl:hidden">Tour</span>
                </button>
                <button onClick={share} aria-label={shared ? "Link copied" : "Share"} className={`${lit("share")} flex h-10 items-center justify-center gap-2 rounded-md px-3 text-base font-medium transition-colors hover:bg-sunken max-sm:w-10 max-sm:px-0`}>
                    {shared ? <Check size={17} /> : <Share2 size={17} />} <span className="max-sm:hidden">{shared ? "Link copied" : "Share"}</span>
                </button>
                <button onClick={() => { shoot(); setLeft("odds"); change({ results: true }); }} title={`Run ${shots.toLocaleString("en")} shots`} aria-label="Run the circuit" className="btn btn-primary ml-2 !min-h-10 !gap-2 !px-5 text-base max-lg:hidden"><Play size={15} fill="currentColor" aria-hidden="true" /> Run</button>
                <input id="circuit-file" type="file" accept=".json,application/json,.qasm" hidden aria-label="Open a circuit" onChange={(e) => { const from = e.target.files?.[0]; if (from) open(from); e.target.value = ""; }} />
            </ToolBar>

            {source && <ImportSheet source={source} from={anchor} doc={doc} onSource={setSource} onClose={() => setSource(null)} onDone={(next, name, ids) => {
                rest(); setArmed(null); setSource(null);
                if (!ids) change({ name });
                if (!ids) changed(Library, `${name} loaded`);
                setNote(`${name} is in.${ids ? "" : " Undo brings your circuit back."}`);
                dispatch({ type: "load", doc: next, ids: ids ?? undefined });
            }} />}

            <DndContext
                sensors={sensors} collisionDetection={pointerWithin}
                onDragStart={(e) => { setUnder(null); setDragged(e.active.data.current as Dragged); }} onDragOver={(e) => setUnder((e.over?.data.current as typeof under) ?? null)} onDragEnd={drop} onDragCancel={() => setDragged(null)}
            >
                <main className="flex min-h-0 flex-1 flex-col lg:flex-row">
                    {settings && (
                        <div className="relative min-h-0 shrink-0 flex-col border-r max-lg:contents lg:flex" style={{ width: gatesWidth }}>
                            {view.gates && <Palette lit={guide?.about === "gates" ? guide.gate ?? "all" : undefined} armed={armed} qubits={n} list={view.list} onList={() => flip("list")} onHide={() => flip("gates")} onPick={pick} />}
                            <Inspector
                                op={chosen} probes={chosen ? probes.get(chosen.id) : undefined} study={course && { name: names[target!], course }} now={present} clock={clock} chance={chosen?.gate === "M" ? readouts(history[chosen.col], n)[chosen.wires[0]].one : null} lit={lit("settings")} chosen={selected.length} armed={armed} note={note} names={names} bits={bits} regs={cregs} box={box}
                                read={!!chosen?.test && placed.some((o) => o.gate === "M" && o.col < chosen.col && (chosen.test!.mask >> o.bit!) & 1)}
                                onWires={(wires) => chosen && dispatch({ type: "edit", id: chosen.id, change: { wires } })}
                                onBit={(bit) => chosen && dispatch({ type: "edit", id: chosen.id, change: { bit } })}
                                onParams={(p) => chosen && dispatch({ type: "edit", id: chosen.id, change: { params: p }, tag: `turn${chosen.id}` })}
                                onWhen={(when) => { if (!chosen) return; rest(); dispatch({ type: "edit", id: chosen.id, change: { when } }); }}
                                onPower={(power) => chosen && dispatch({ type: "edit", id: chosen.id, change: { power }, tag: power && chosen.power ? `power${chosen.id}` : undefined })}
                                onControl={(on, wire) => { if (!chosen) return; if (on) add(CONTROL, wire, chosen.col); else { rest(); dispatch({ type: "uncontrol", id: chosen.id, wire }); } }}
                                onRemove={remove}
                                onDuplicate={duplicate}
                                onGroup={boxUp}
                                onUngroup={() => { if (!box) return; dispatch({ type: "ungroup", box: box.id }); }}
                                onRename={(label) => box && dispatch({ type: "rename", box: box.id, label })}
                                onClose={() => select(null)}
                            />
                            <Resizer name="gates" edge="right" value={gatesWidth} min={GATES_MIN} max={gatesMax} onSize={(px) => change({ gatesWidth: px })} onReset={() => change({ gatesWidth: GATES_W })} />
                        </div>
                    )}
                    {!view.gates && !settings && (
                        <button onClick={() => flip("gates")} aria-expanded={false} className={`${rail} border-r`}><PanelLeftOpen size={19} aria-hidden="true" /><span className="[writing-mode:vertical-rl]">Gates</span></button>
                    )}

                    <div className="min-h-0 min-w-0 flex-1 flex-col max-lg:contents lg:flex">
                        <div className="min-h-0 min-w-0 flex-1 max-lg:contents lg:flex">
                            <div className="@container min-h-0 min-w-0 flex-1 flex-col max-lg:contents lg:flex">
                                <div ref={bar} className="flex shrink-0 flex-wrap items-center gap-x-1 border-b bg-bg px-1 py-1 lg:min-h-12 lg:py-[3px]" role="toolbar" aria-label="Circuit">
                                    <button className={tool} aria-label="Undo" title="Undo" disabled={!past.length} onClick={() => undo("undo")}><Undo2 size={19} /></button>
                                    <button className={tool} aria-label="Redo" title="Redo" disabled={!future.length} onClick={() => undo("redo")}><Redo2 size={19} /></button>
                                    {rule}
                                    <Registers doc={doc} onChange={(next) => { rest(); dispatch({ type: "registers", doc: next }); }} />
                                    <Slide current={doc.free ? "free" : "left"} role="group" aria-label="Alignment" pill={<span className="absolute inset-0 rounded-md bg-surface shadow-sm" />} className="ml-1 flex shrink-0 rounded-lg bg-sunken p-0.5">
                                        {([[false, "Left", AlignStartVertical, "Slide every gate as far left as it goes"], [true, "Freeform", Move, "Leave gates where you put them"]] as const).map(([free, name, Icon, title]) => (
                                            <button key={name} title={title} aria-pressed={!!doc.free === free} onClick={() => { rest(); if (!!doc.free !== free) dispatch({ type: "align", free }); }} className={`flex h-9 items-center gap-2 px-3 text-base @max-[735px]:px-2.5 transition-colors ${!!doc.free === free ? "font-medium text-ink" : "text-muted hover:text-ink"}`}>
                                                <Icon size={16} aria-hidden="true" /> <span className="@max-[735px]:sr-only">{name}</span>
                                            </button>
                                        ))}
                                    </Slide>
                                    {rule}
                                    {([["Inspect", view.inspect, inspect, ScanSearch, "Step through the circuit (I)"], ["Noise", noisy, () => { setNoisy(!noisy); tell(Hourglass, noisy ? "Noise is off" : "Noise is on", { note: noisy ? "Results are exact again" : "Results now include gate errors and relaxation" }); }, Hourglass, "Real qubits forget, and real gates miss. Set how much"]] as const).map(([name, on, press, Icon, title]) => (
                                        <button key={name} role="switch" aria-checked={on} onClick={press} title={title} className={`flex h-9 shrink-0 items-center gap-2 rounded-md px-2.5 text-base transition-colors ${on ? "bg-tint font-medium text-action" : "text-ink hover:bg-sunken"}`}>
                                            <Icon size={17} aria-hidden="true" className="@max-[871px]:hidden" /> {name}
                                        </button>
                                    ))}
                                    <div className="ml-auto flex shrink-0 items-center" role="group" aria-label="Zoom">
                                        <button className={tool} aria-label="Zoom out" title="Zoom out (-)" disabled={view.zoom <= ZOOMS[0]} onClick={() => zoomBy(-1)}><ZoomOut size={18} /></button>
                                        <button className="h-10 w-13 rounded-md text-base tabular-nums hover:bg-sunken" title="Actual size (0)" onClick={() => change({ zoom: 1 })}>{Math.round(view.zoom * 100)}%</button>
                                        <button className={tool} aria-label="Zoom in" title="Zoom in (+)" disabled={view.zoom >= ZOOMS[ZOOMS.length - 1]} onClick={() => zoomBy(1)}><ZoomIn size={18} /></button>
                                        <button className={tool} aria-label="Fit the circuit to the window" title="Fit the circuit to the window (F)" onClick={fit}><Maximize size={17} /></button>
                                    </div>
                                </div>

                                {(view.inspect || noisy || changing) && (
                                    <div ref={extra} role="group" aria-label="Time, steps and noise" className="flex shrink-0 flex-wrap items-center border-b bg-bg max-lg:order-2 max-lg:border-t lg:min-h-12">
                                        {changing && <ClockBar clock={clock} />}
                                        {view.inspect && <Playhead step={step} depth={depth} playing={playing} onPlay={play} onStep={goTo} />}
                                        {noisy && <NoiseControls noise={times} onNoise={setTimes} />}
                                    </div>
                                )}

                                <div id="circuit-area" className={`min-h-0 min-w-0 max-lg:order-2 lg:flex-1 ${lit("circuit")}`}>
                                    <Canvas
                                        regs={cregs}
                                        qubits={n} names={names} bits={view.bits ? cregs : []} split={view.eachBit} zoom={view.zoom} disks={view.disks} t={clock.t}
                                        placed={placed} boxes={boxes} depth={depth} step={step} readouts={now} probes={probes} trial={trial} linked={linked}
                                        selected={selected} armed={armed !== null && armed !== "BOX"} wireMenu={wireMenu}
                                        onSelect={(op, more, wire) => { if (armed === "DISC" || armed === CONTROL || armed === IF) add(armed, wire, op.col); else select(op.id, more); }}
                                        onCatch={(ids) => dispatch({ type: "pick", ids })}
                                        onCell={(wire, col) => { if (armed && armed !== "BOX") add(armed, wire, col); else if (!armed) select(null); }}
                                    />
                                </div>
                            </div>

                            {view.code
                                ? <div className={`relative hidden min-h-0 shrink-0 border-l lg:block ${lit("code")}`} style={{ width: codeWidth }}>
                                    {codePanel(() => flip("code"))}
                                    <Resizer name="code" edge="left" value={codeWidth} min={CODE_MIN} max={codeMax} onSize={(px) => change({ codeWidth: px })} onReset={() => change({ codeWidth: CODE_W })} />
                                </div>
                                : <button onClick={() => flip("code")} aria-expanded={false} className={`${rail} border-l`}><PanelRightOpen size={19} aria-hidden="true" /><span className="[writing-mode:vertical-rl]">Code</span></button>}
                        </div>

                        <Slide current={phoneView} pill={<span className="absolute inset-0 rounded-md bg-tint" />} className="order-5 flex gap-1 border-t p-2 lg:hidden" role="group" aria-label="Show">
                            {VIEWS.map(([id, name]) => (
                                <button key={id} aria-pressed={phoneView === id} onClick={() => setPhoneView(id)} className={`min-h-11 flex-1 rounded-md text-base font-medium transition-colors ${phoneView === id ? "text-action" : "text-muted"}`}>{name}</button>
                            ))}
                        </Slide>

                        <div className={`relative min-w-0 shrink-0 border-t max-lg:order-6 lg:h-[var(--results)] lg:divide-x ${view.results || view.state ? "lg:flex" : "lg:hidden"}`}>
                            <Resizer name="results" edge="top" value={view.height} min={clampHeight(0)} max={clampHeight(1e5)} onSize={(height) => change({ height })} onReset={() => change({ height: clampHeight(innerHeight * 0.4) })} />
                            <section aria-label="Results" className={`@container flex min-w-0 flex-1 flex-col ${lit("results")} ${panel("results")}`}>
                                <div className="flex shrink-0 flex-wrap items-center border-b bg-bg pr-4">
                                    <Tabs name="Results view" tabs={LEFT} current={left} onPick={(id) => { setLeft(id); if (id === "tune") clock.pause(); }} bare />
                                    <dl className="ml-auto flex gap-x-4 py-1 pl-4 text-sm tabular-nums text-muted">
                                        {depths.map(([name, value, title]) => <div key={name} title={title} className="flex gap-1.5"><dt>{name}</dt><dd className="font-semibold text-ink">{value}</dd></div>)}
                                    </dl>
                                </div>
                                <div className="@container min-h-0 flex-1 overflow-y-auto p-4 lg:py-3">
                                    {left === "odds" ? (
                                        <Chances
                                            probs={results.probs} ideal={ideal} names={readings} mode={mode} whole={changing} counts={counts} shots={shots} values={values}
                                            source={`${results.measured ? `Reading ${cregs.map((r) => r.name).reverse().join(", ")}` : "Reading every qubit at the end"}${noisy ? ", noise included." : "."}`}
                                            hot={results.measured ? hotBits : focus} onHot={results.measured ? setHotBits : setHot}
                                            onMode={setMode} onShots={(s) => { setShots(s); setMode("counts"); }} onRun={shoot} onValues={setValues}
                                        />
                                    ) : left === "tune" ? (
                                        <Optimise
                                            tuner={tuner} doc={doc} names={names} text={question} problem={typeof asked === "string" ? asked : null} collapsed={placed.some((o) => o.gate === "M")} noisy={noisy}
                                            value={average} likely={likely} onText={setObservable} onStart={begin}
                                        />
                                    ) : <Expectation state={history[step]} ideal={clean} qubits={n} names={names} shots={shots} collapsed={placed.some((o) => o.gate === "M" && o.col < step)} text={observable} onText={setObservable} />}
                                </div>
                            </section>
                            <section aria-label="State" style={{ "--note": one.random || noisy ? "4rem" : "0px" } as React.CSSProperties} className={`@container flex min-w-0 flex-1 flex-col ${lit("state")} ${panel("state")}`}>
                                <Tabs name="State view" tabs={RIGHT} current={right} onPick={setRight} />
                                <div className="@container min-h-0 flex-1 overflow-y-auto p-4 lg:py-3">
                                    <StateNote random={one.random} noisy={noisy} onRerun={() => setSeed((s) => s + 1)} />
                                    {right === "sphere" ? <QSphere {...stateProps} labels={{ names: view.sphereNames, phases: view.spherePhases }} onLabels={(l) => change({ ...(l.names !== undefined && { sphereNames: l.names }), ...(l.phases !== undefined && { spherePhases: l.phases }) })} /> : right === "plot" ? <Amplitudes state={state} names={basis} hot={focus} onHot={setHot} /> : right === "dials" ? <Dials {...stateProps} /> : <StateTable {...stateProps} />}
                                </div>
                            </section>
                            <div className={`lg:hidden ${lit("code")} ${phoneView === "code" ? "" : "hidden"}`}>{codePanel(() => setPhoneView("results"))}</div>
                        </div>
                    </div>
                </main>

                <DragOverlay dropAnimation={null}>
                    {dragged && (
                        <span className="flex flex-col items-center gap-1">
                            {/* Over the circuit, a phase disc is drawn there instead, already reading that spot */}
                            {dragged.gate ? !trial && <PieceTile id={dragged.gate} className="shadow-lg" /> : !trial && <Tile gate={dragged.op!.gate} power={dragged.op!.power} className="shadow-lg" />}
                            {together > 0 && <span className="rounded-md bg-ink px-2 py-1 text-sm font-medium text-bg shadow-lg">{together} gates</span>}
                            {outcome && <span className="whitespace-nowrap rounded-md bg-ink px-2 py-1 text-sm font-medium text-bg shadow-lg">{outcome}</span>}
                        </span>
                    )}
                </DragOverlay>
            </DndContext>
            <ToolFooter />
            {tour && guide && (
                <Tour press={guide.press?.(moment)} keep="[data-gates] button, #circuit-area button[aria-label*=' on qubit ']" at={tour.at} count={STOPS.length} title={guide.title} task={guide.task} did={tour.did ? guide.did : undefined} onGo={lead} onClose={() => setTour(null)}>{guide.text}</Tour>
            )}
            <Toast said={alert} onBack={() => undo("undo")} onClose={hush} className={`lg:left-[calc(var(--gates)+0.75rem)] lg:right-[calc(var(--code)+0.75rem)] ${view.results || view.state ? "lg:bottom-[calc(var(--results)+3.5rem)]" : "lg:bottom-14"} max-lg:bottom-[max(1rem,env(safe-area-inset-bottom))]`} />
        </div>
    );
}
