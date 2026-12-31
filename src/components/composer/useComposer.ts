import { useEffect, useReducer } from "react";
import {
    addControl, addWhen, arrange, classical, decode, defaultParams, dropControl, encode, EXAMPLES, group, insert, MAX_OPS, settle, shiftAll, total, ungroup,
    type Doc, type GateId, type Op,
} from "../../lib/composer";

const SAVED = "qbitcampus-circuit-2";

interface State {
    past: Doc[];
    doc: Doc;
    future: Doc[];
    selected: number[];
    /** Consecutive changes with the same tag, like turning a knob, are one undo step */
    tag: string | null;
}

type Action =
    | { type: "add"; gate: GateId; controls?: number; wires: number[]; col: number; power?: string }
    | { type: "move"; id: number; wires: number[]; col: number }
    | { type: "shift"; columns: number; rows: number }
    | { type: "pick"; ids: number[] }
    | { type: "edit"; id: number; change: Partial<Pick<Op, "wires" | "params" | "bit" | "power" | "when">>; tag?: string }
    | { type: "control"; wire: number; col: number }
    | { type: "when"; wire: number; col: number }
    | { type: "uncontrol"; id: number; wire: number }
    | { type: "remove" }
    | { type: "duplicate" }
    | { type: "all" }
    | { type: "registers"; doc: Doc }
    | { type: "load"; doc: Doc; ids?: number[] }
    /** A change worked out elsewhere. Consecutive ones with the same tag are one undo step */
    | { type: "write"; doc: Doc; tag: string }
    | { type: "align"; free: boolean }
    | { type: "group" }
    | { type: "ungroup"; box: number }
    | { type: "rename"; box: number; label: string }
    | { type: "select"; id: number | null; more?: boolean }
    | { type: "undo" }
    | { type: "redo" };

function commit(s: State, doc: Doc, selected: number[] = [], tag: string | null = null): State {
    const merge = tag !== null && tag === s.tag;
    return { past: merge ? s.past : [...s.past, s.doc].slice(-100), doc, future: [], selected, tag };
}

const nextId = (doc: Doc) => Math.max(0, ...doc.ops.map((o) => o.id)) + 1;

function reduce(s: State, a: Action): State {
    const { doc, selected } = s;
    switch (a.type) {
        case "add": {
            if (doc.ops.length >= MAX_OPS) return s;
            const id = nextId(doc);
            // With classical registers of your own, a new measurement takes a bit nothing writes to yet
            let bit: number | undefined;
            if (a.gate === "M" && doc.c) {
                const used = new Set(arrange(doc).map((o) => o.bit));
                const open = Array.from({ length: total(classical(doc)) }, (_, i) => i).filter((i) => !used.has(i));
                bit = open.includes(a.wires[0]) ? a.wires[0] : open[0];
            }
            return commit(s, insert(doc, { id, gate: a.gate, controls: a.controls, wires: a.wires, params: defaultParams(a.gate), bit, power: a.power }, a.col), [id]);
        }
        case "move": {
            const op = doc.ops.find((o) => o.id === a.id);
            if (!op) return s;
            // Mark its place first, so removing it can't shift the column it is headed for
            const placed = insert(doc, { ...op, id: -1, wires: a.wires }, a.col);
            const ops = placed.ops.filter((o) => o.id !== a.id).map((o) => (o.id === -1 ? { ...o, id: a.id } : o));
            return commit(s, { ...doc, ops }, [a.id]);
        }
        case "shift": {
            const moved = shiftAll(doc, selected, a.columns, a.rows);
            return commit(s, moved.doc, moved.ids);
        }
        case "pick":
            return { ...s, selected: a.ids, tag: null };
        case "edit":
            return commit(s, { ...doc, ops: doc.ops.map((o) => (o.id === a.id ? { ...o, ...a.change } : o)) }, [a.id], a.tag);
        case "control": {
            const next = addControl(doc, a.wire, a.col);
            return typeof next === "string" ? s : commit(s, next.doc, [next.id]);
        }
        case "when": {
            const next = addWhen(doc, a.wire, a.col);
            return typeof next === "string" ? s : commit(s, next.doc, [next.id]);
        }
        case "uncontrol":
            return commit(s, dropControl(doc, a.id, a.wire), [a.id]);
        case "remove":
            return selected.length ? commit(s, { ...doc, ops: doc.ops.filter((o) => !selected.includes(o.id)) }) : s;
        case "duplicate": {
            if (selected.length > 1) {
                const cols = arrange(doc).filter((o) => selected.includes(o.id)).map((o) => o.col);
                const copies = shiftAll(doc, selected, Math.max(...cols) - Math.min(...cols) + 1, 0, true);
                return copies.doc === doc ? s : commit(s, copies.doc, copies.ids);
            }
            const op = doc.ops.find((o) => o.id === selected[0]);
            const col = arrange(doc).find((o) => o.id === selected[0])?.col ?? 0;
            if (!op || doc.ops.length >= MAX_OPS) return s;
            const id = nextId(doc);
            return commit(s, insert(doc, { ...op, id }, col + 1), [id]);
        }
        case "all":
            return { ...s, selected: doc.ops.map((o) => o.id), tag: null };
        case "registers":
            return commit(s, a.doc);
        case "load":
            return commit(s, a.doc, a.ids);
        case "write":
            return commit(s, a.doc, selected.filter((id) => a.doc.ops.some((o) => o.id === id)), a.tag);
        case "align":
            // What is on screen stays put when switching to freeform
            return commit(s, { ...doc, free: a.free, ops: a.free ? settle(doc) : doc.ops }, selected);
        case "group":
            return selected.length ? commit(s, group(doc, selected, "Box"), selected.slice(0, 1)) : s;
        case "ungroup":
            return commit(s, ungroup(doc, a.box), selected);
        case "rename":
            return commit(s, { ...doc, boxes: { ...doc.boxes, [a.box]: a.label } }, selected, `name${a.box}`);
        case "select": {
            const { id } = a;
            const next = id === null ? [] : !a.more ? [id] : selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
            return { ...s, selected: next, tag: null };
        }
        case "undo":
            return s.past.length ? { past: s.past.slice(0, -1), doc: s.past[s.past.length - 1], future: [doc, ...s.future], selected: [], tag: null } : s;
        case "redo":
            return s.future.length ? { past: [...s.past, doc], doc: s.future[0], future: s.future.slice(1), selected: [], tag: null } : s;
    }
}

function start(): State {
    let saved: string | null = null;
    try { saved = localStorage.getItem(SAVED); } catch { /* storage blocked */ }
    return { past: [], doc: decode(saved) ?? decode(EXAMPLES[0].code)!, future: [], selected: [], tag: null };
}

export function useComposer() {
    const [state, dispatch] = useReducer(reduce, null, start);
    useEffect(() => {
        try { localStorage.setItem(SAVED, encode(state.doc)); } catch { /* storage blocked */ }
    }, [state.doc]);
    return [state, dispatch] as const;
}
