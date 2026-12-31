import { Fragment, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { animate, useReducedMotion } from "framer-motion";
import { AudioLines, Copy, Download, Gauge, Grid2x2, ImageDown, LayoutDashboard, Maximize2, Minimize2, Redo2, Sigma, Rotate3d, RotateCcw, Signpost, SlidersHorizontal, Undo2 } from "lucide-react";
import Ket from "../../components/common/Ket";
import Menu from "../../components/common/Menu";
import Root from "../../components/common/Root";
import Slide from "../../components/common/Slide";
import ThemeSwitch from "../../components/common/ThemeSwitch";
import { useTheme } from "../../components/common/ThemeProvider";
import AngleDial from "../../components/composer/AngleDial";
import Sphere, { type Look, type Room, type Shot } from "../../components/bloch/Sphere";
import Waves from "../../components/bloch/Waves";
import { COLORS } from "../../components/bloch/colors";
import Float from "../../components/tools/Float";
import Tour from "../../components/tools/Tour";
import { useDesk, type Desk } from "../../components/tools/useDesk";
import ToolBar from "../../components/tools/ToolBar";
import { angles, apply, arc, BASES, between, chance, complexText, fromVec, GATES, toVec, uTurn, type BasisName, type Qubit, type Turn } from "../../lib/bloch";
import { angleText, type GateId } from "../../lib/composer";
import { matrix } from "../../lib/engine";
import { download } from "../../lib/download";
import { drawFigure } from "../../lib/figure";
import { norm, type Vec } from "../../lib/qubit";

/** One thing that happened to the qubit */
interface Step { label: string; turn: Turn; from: Qubit; to: Qubit; kind: "gate" | "set" | "read" }

/** Where the qubit can start: either state of any basis */
const STARTS: { label: string; says: string; at: Vec }[] = [
    { label: "0", says: "zero", at: [0, 0, 1] }, { label: "+", says: "plus", at: [1, 0, 0] }, { label: "+i", says: "plus i", at: [0, 1, 0] },
    { label: "1", says: "one", at: [0, 0, -1] }, { label: "−", says: "minus", at: [-1, 0, 0] }, { label: "−i", says: "minus i", at: [0, -1, 0] },
];
const SETTINGS = "qbitcampus-bloch-settings-2";
const USUAL: { look: Look; start: number } = { look: { trail: true, angles: true, axis: true, thickness: 0.006, length: 10, arrow: null, path: null }, start: 0 };
/** What was chosen last time, as far as it still makes sense */
function remembered(): typeof USUAL {
    try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS) ?? "{}");
        const look = { ...USUAL.look };
        for (const key of ["trail", "angles", "axis"] as const) if (typeof saved.look?.[key] === "boolean") look[key] = saved.look[key];
        for (const [key, low, high] of [["thickness", 0.002, 0.04], ["length", 1, 40]] as const) if (saved.look?.[key] >= low && saved.look[key] <= high) look[key] = saved.look[key];
        for (const key of ["arrow", "path"] as const) if (/^#[\da-f]{6}$/i.test(saved.look?.[key])) look[key] = saved.look[key];
        return { look, start: STARTS[saved.start] ? saved.start : 0 };
    } catch { return USUAL; }
}
const TABS = [["gates", "Gates", Grid2x2], ["rotate", "Rotate", Rotate3d], ["measure", "Measure", Gauge], ["waves", "Waves", AudioLines], ["view", "Settings", SlidersHorizontal]] as const;
const RAIL = [["state", "State", Sigma], ["measure", "Measure", Gauge], ["gates", "Gates", Grid2x2], ["rotate", "Rotate", Rotate3d], ["waves", "Waves", AudioLines], ["view", "Settings", SlidersHorizontal]] as const;
type Tab = (typeof TABS)[number][0];
type Pane = Tab | "state";

/** On wide screens every panel is a window of its own. The ball keeps the middle, between a column of windows on each side. */
const PANES: Record<Pane, { title: string; side: "left" | "right" }> = {
    state: { title: "State", side: "left" }, measure: { title: "Measurement", side: "left" }, gates: { title: "Gates", side: "right" },
    rotate: { title: "Rotate", side: "right" }, waves: { title: "Amplitude waves", side: "left" }, view: { title: "Settings", side: "right" },
};
const WIDTH = { left: 372, right: 332 };
const SLIM = 300; // both sides, below 1200px
const layout = (): Desk<Pane> => {
    const roomy = innerWidth >= 1200;
    const at = (side: "left" | "right", y: number, z: number, open: boolean) => ({ open, folded: false, side, x: 12, y, z });
    const second = roomy ? 236 : 264;
    return {
        state: at("left", 12, 1, true), measure: at("left", second, 2, true), waves: at("left", second, 3, false),
        gates: at("right", 12, 4, true), rotate: at("right", 396, 5, roomy && innerHeight >= 800), view: at("right", 396, 6, false),
    };
};
const wideScreen = matchMedia("(min-width: 960px)");
const roomyScreen = matchMedia("(min-width: 1200px)");
const useMatch = (m: MediaQueryList) => useSyncExternalStore((f) => { m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, () => m.matches);

/** Two bars for the two answers a basis can give */
function Histogram({ basis, chance: p }: { basis: BasisName; chance: number }) {
    const { labels } = BASES[basis];
    const H = 96;
    return (
        <div role="img" aria-label={`${basis} basis: ket ${labels[0]} ${(p * 100).toFixed(1)}%, ket ${labels[1]} ${((1 - p) * 100).toFixed(1)}%`}>
            <div className="relative mt-6" style={{ height: H }}>
                {[0, 0.5, 1].map((m) => <span key={m} className={`absolute inset-x-0 border-t ${m ? "border-line" : "border-wire"}`} style={{ bottom: m * H }} />)}
                <div className="absolute inset-0 flex justify-evenly">
                    {[p, 1 - p].map((x, i) => (
                        <span key={i} className="relative h-full w-7">
                            <span className={`absolute inset-x-0 bottom-0 h-full origin-bottom rounded-t ${i ? "bg-excited" : "bg-action"}`} style={{ transform: `scaleY(${x})` }} />
                            <span className="absolute left-1/2 -translate-x-1/2 text-sm font-medium tabular-nums" style={{ bottom: x * H + 2 }}>{Math.round(x * 100)}%</span>
                        </span>
                    ))}
                </div>
            </div>
            <div className="mt-1 flex justify-evenly text-base"><span className="w-10 text-center"><Ket>{labels[0]}</Ket></span><span className="w-10 text-center"><Ket>{labels[1]}</Ket></span></div>
        </div>
    );
}

/** The state as you would write it by hand: no term for an amplitude of 0, and no 1 in front of a ket */
const written = (qubit: Qubit) => qubit.map((c, i) => ({ c, i })).filter(({ c }) => Math.hypot(...c) > 5e-4).map(({ c, i }, k) => {
    const text = complexText(c);
    const both = Math.abs(c[0]) > 5e-4 && Math.abs(c[1]) > 5e-4;
    const minus = !both && text.startsWith("−");
    const size = both ? `(${text})` : minus ? text.slice(1) : text;
    return { ket: String(i), before: `${k ? (minus ? "− " : "+ ") : minus ? "−" : ""}${size === "1" ? "" : size}` };
});
function Written({ qubit }: { qubit: Qubit }) {
    // The space before a sign is where a long state may break onto a second line
    return written(qubit).map(({ ket, before }, k) => <Fragment key={ket}>{k ? " " : ""}<span className="whitespace-nowrap">{before}<Ket>{ket}</Ket></span></Fragment>);
}
/** Half turns first, then the phase gates, each beside the one that undoes it. √X sits above √X† */
const PAD = ["H", "X", "Y", "Z", "√X", "S", "S†", "T", "T†", "√X†"];
const sign = (id: string) => (id.startsWith("√X") ? <><Root dagger={id.endsWith("†")} className="mx-auto h-6" /><span className="sr-only">{id}</span></> : id);
// The kinds of gate, as a tint rather than a solid block
const [MIX, FLIP, PHASE] = ["bg-action/12 text-action hover:bg-action/20 dark:bg-ink/7 dark:hover:bg-action/20", "bg-ink/9 text-ink hover:bg-ink/15 dark:bg-ink/7 dark:hover:bg-ink/12", "bg-phase/12 text-phase hover:bg-phase/20 dark:bg-ink/7 dark:hover:bg-phase/20"];
const TINT: Record<string, string> = { H: MIX, X: FLIP, Y: FLIP, "√X": MIX, "√X†": MIX };
const MATRIX: Record<string, GateId> = { H: "H", X: "X", Y: "Y", Z: "Z", S: "S", "S†": "SDG", T: "T", "T†": "TDG", "√X": "SX", "√X†": "SXDG" };
/** The tour: what each part is for, with something to try. Nothing moves unless the learner moves it */
interface Stop { about: Pane | "ball" | "steps"; /** The button to light up inside that part */ press?: string; title: string; text: React.ReactNode; task?: string; /** What to say once a step of the right kind has happened */ did?: (last: Step | null, wentBack: boolean) => React.ReactNode }
const TOUR: Stop[] = [
    { about: "ball", title: "The arrow is your qubit", text: <>Up is <Ket>0</Ket>, down is <Ket>1</Ket>, and everything between is a mix of the two.</>, task: "Drag the tip of the arrow somewhere new.", did: (s) => s?.kind === "set" && "The state followed the arrow. Drag anywhere else to look around." },
    { about: "gates", title: "Add a gate", text: "A gate turns the arrow, always about the same line and by the same amount.", press: "[aria-label='Hadamard gate']", task: "Press H.", did: (s) => s?.kind === "gate" && GATES[s.label] && `${s.label} turned the arrow, and it is now a step in the bar at the bottom.` },
    { about: "state", title: "Read the state", text: <>The numbers in front of <Ket>0</Ket> and <Ket>1</Ket> are amplitudes: the square of their size is the chance of that answer. θ is how far the arrow leans from <Ket>0</Ket>, φ how far round it has gone.</> },
    { about: "rotate", title: "Turn by any angle", text: "Pick an axis and an angle. With π the angle is in radians; a plain number is in degrees.", press: "[data-tour=turn]", task: "Set an angle, then press Turn.", did: (s) => s?.kind === "gate" && !GATES[s.label] && `${s.label} is done. The line through the ball is the axis it turned about.` },
    { about: "measure", title: "Measure", text: "The bars give the chance of each answer in three bases.", press: "[aria-label='Measure Z']", task: "Press Measure under one of them.", did: (s) => s?.kind === "read" && <>The answer was <Ket>{s.label.slice(3)}</Ket>, and the arrow collapsed onto it.</> },
    { about: "waves", title: "See the phase", text: "Each amplitude is a wave. In step they add up; opposite, they cancel.", press: "[data-tour=opposite]", task: "Press Opposite, or drag the waves sideways.", did: (s) => s?.kind === "set" && "The shift between the waves is φ, and the odds below follow it." },
    { about: "steps", title: "Go back a step", text: "Everything you do is kept here in order. Press any step to return to it, or use undo and redo.", press: "[aria-label='What happened to the qubit'] button[aria-pressed=false]", task: "Press an earlier step.", did: (_, back) => back && "You are back there. Later steps stay until you do something new." },
    { about: "view", title: "Set it up your way", text: "Choose the state to start from, hide the axis or the path, and change the colours. Then try H, Z, H and compare it with X." },
];
// Put away on short phones while the tour needs the room
const SPARE = "[@media(max-width:959px)_and_(max-height:700px)]:hidden";
const button = "flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-colors enabled:hover:bg-sunken enabled:hover:text-ink disabled:opacity-35";
const pill = <span className="absolute inset-0 rounded-md bg-surface shadow-sm" />;

export default function BlochSphereTool() {
    const { theme } = useTheme();
    const reduced = useReducedMotion();
    const [steps, setSteps] = useState<Step[]>([]);
    const [at, setAt] = useState(0); // how many steps have happened
    const [done, setDone] = useState(1); // how far the last one has turned
    const [held, setHeld] = useState<Vec | null>(null); // while the arrow is being dragged
    const [tab, setTab] = useState<Tab>("gates");
    const [open, setOpen] = useState(true);
    const [about, setAbout] = useState<"X" | "Y" | "Z" | "n" | "U">("X");
    const [turnBy, setTurnBy] = useState(0.5); // in units of pi
    const [axis, setAxis] = useState<Vec>([1, 1, 0]);
    const [u, setU] = useState<Vec>([0.5, 0, 1]);
    const wide = useMatch(wideScreen);
    const roomy = useMatch(roomyScreen);
    const paneWidth = (id: Pane) => (roomy ? WIDTH[PANES[id].side] : SLIM);
    const { desk, change, raise, toggle, tidy } = useDesk<Pane>("qbitcampus-bloch-windows-3", layout);
    const [clear, setClear] = useState(false); // windows put aside for a moment
    const [aiming, setAiming] = useState(false); // the rotation controls are in use
    const [first] = useState(remembered);
    const [look, setLook] = useState(first.look);
    const [start, setStart] = useState(first.start);
    const origin = useMemo(() => fromVec(STARTS[start].at), [start]);
    useEffect(() => { try { localStorage.setItem(SETTINGS, JSON.stringify({ look, start })); } catch { /* storage blocked */ } }, [look, start]);
    const strip = useRef<HTMLDivElement>(null);
    const swipe = useRef<number | null>(null);

    const last = at ? steps[at - 1] : null;
    const settled = last?.to ?? origin;
    const qubit = useMemo(() => (held ? fromVec(held) : last && done < 1 ? apply(last.turn, last.from, done) : settled), [held, last, done, settled]);
    const vector = useMemo(() => toVec(qubit), [qubit]);
    const { theta, phi } = angles(vector);
    const moving = done < 1;

    useEffect(() => {
        if (!last || done > 0) return;
        const run = animate(0, 1, { duration: reduced ? 0 : 0.35 + Math.min(0.75, Math.abs(last.turn.angle) / 4), ease: [0.45, 0, 0.2, 1], onUpdate: setDone, onComplete: () => setDone(1) });
        return () => run.stop();
        // Runs once per step, from its start; `done` itself only marks that start
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [last]);
    useEffect(() => { strip.current?.scrollTo({ left: 1e5, behavior: "smooth" }); }, [steps.length]);

    const push = useCallback((label: string, turn: Turn, kind: Step["kind"] = "gate", to?: Qubit) => {
        setSteps((all) => {
            const from = at ? all[at - 1].to : origin;
            return [...all.slice(0, at), { label, turn, from, to: to ?? apply(turn, from), kind }];
        });
        setAt(at + 1);
        setDone(0);
        navigator.vibrate?.(8); // a small tick under the thumb, where phones allow it
    }, [at, origin]);
    const gate = (id: string) => push(id, GATES[id]);
    const goTo = (n: number) => { setAt(n); setDone(1); };
    const place = (v: Vec) => { push("Set", between(toVec(settled), v), "set", fromVec(v)); };

    /** The arrow, or a wave, let go after being dragged */
    const letGo = () => { if (held) { setHeld(null); push("Set", between(toVec(settled), held), "set", fromVec(held)); setDone(1); } };

    const chosen = useMemo((): Turn | null => {
        if (about === "U") return uTurn(u[0] * Math.PI, u[1] * Math.PI, u[2] * Math.PI);
        if (about === "n") return Math.hypot(...axis) < 1e-6 ? null : { axis: norm(axis), angle: turnBy * Math.PI, phase: 0 };
        return { axis: BASES[about].axis, angle: turnBy * Math.PI, phase: 0 };
    }, [about, u, axis, turnBy]);
    const preview = useMemo(() => ((wide ? desk.rotate.open && aiming : tab === "rotate" && open) && !moving && !held && chosen ? { from: toVec(settled), turn: chosen } : null), [wide, desk.rotate.open, aiming, tab, open, moving, held, chosen, settled]);

    const trail = useMemo(() => {
        if (!look.trail) return [];
        return steps.slice(Math.max(0, at - look.length), at).flatMap((s, i, all) => {
            const points = arc(toVec(s.from), s.turn, i === all.length - 1 ? done : 1);
            return i ? points.slice(1) : points;
        }).filter((p, i, all) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1], p[2] - all[i - 1][2]) > 1e-4);
    }, [steps, at, done, look.trail, look.length]);

    const measure = (basis: BasisName) => {
        const first = Math.random() < chance(vector, basis);
        const pole = BASES[basis].axis.map((x) => (first ? x : -x)) as Vec;
        push(`${basis}: ${BASES[basis].labels[first ? 0 : 1]}`, between(toVec(settled), pole), "read", fromVec(pole));
    };
    const stage = useRef<HTMLDivElement>(null);
    const free = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState<Room | null>(null);
    useEffect(() => {
        const refit = () => {
            if (!stage.current || !free.current) return; // on the way out
            const [all, part] = [stage.current.getBoundingClientRect(), free.current.getBoundingClientRect()];
            const next = { left: part.left - all.left, right: all.right - part.right, top: part.top - all.top, bottom: all.bottom - part.bottom };
            setRoom((was) => (was && (Object.keys(next) as (keyof Room)[]).every((k) => Math.abs(was[k] - next[k]) < 0.5) ? was : next));
        };
        const watch = new ResizeObserver(refit);
        watch.observe(stage.current!);
        watch.observe(free.current!);
        return () => watch.disconnect();
    }, []);
    const shot = useRef<(() => Shot) | null>(null);
    const [note, setNote] = useState("");
    useEffect(() => { if (!note) return; const timer = setTimeout(() => setNote(""), 2600); return () => clearTimeout(timer); }, [note]);
    const figure = () => {
        const css = getComputedStyle(document.querySelector(".bloch")!);
        return drawFigure(shot.current!(), [
            { text: "|ψ⟩", ket: true }, { text: " = " },
            ...written(qubit).flatMap(({ ket, before }, k) => [{ text: `${k ? " " : ""}${before}` }, { text: `|${ket}⟩`, ket: true }]),
        ], [
            { text: "θ", color: css.getPropertyValue("--excited-ink") }, { text: ` ${theta.toFixed(0)}°      ` }, { text: "φ", color: css.getPropertyValue("--phase") }, { text: ` ${phi.toFixed(0)}°` },
        ], at ? [
            // The last six, after the state they started from, or dots when there were more
            at > 6 ? { text: "…" } : { text: `|${STARTS[start].label}⟩`, ket: true }, ...steps.slice(Math.max(0, at - 6), at).map(({ label }) => ({ text: label })),
        ] : []);
    };
    const save = async () => { try { download("bloch-sphere.png", await figure()); setNote("Picture downloaded"); } catch { setNote("The picture could not be made"); } };
    const copy = async () => {
        try {
            // Handed over unfinished, because Safari only allows copying straight after a press
            await navigator.clipboard.write([new ClipboardItem({ "image/png": figure() })]);
            setNote("Picture copied");
        } catch { setNote("This browser doesn’t allow copying pictures. Use Download."); }
    };

    const [tour, setTour] = useState<{ stop: number; last: Step | null; at: number; did: React.ReactNode } | null>(null);
    const tourButton = useRef<HTMLButtonElement>(null);
    const stop = tour && TOUR[tour.stop];
    const tried = tour && !tour.did && !moving && !held && last !== tour.last && stop!.did?.(last, at < tour.at || at < steps.length);
    if (tried) setTour({ ...tour, did: tried });
    const lead = (n: number) => {
        const { about } = TOUR[n];
        const pane = about === "ball" || about === "steps" ? null : about;
        if (wide) {
            setClear(false);
            // A closed window stays closed: its button lights up, so the learner finds out how to open it
            if (pane && desk[pane].open) { change(pane, { folded: false }); raise(pane); }
        } else if (pane && pane !== "state") { setTab(pane); setOpen(true); }
        else setOpen(false); // the ball gets the room
        setTour({ stop: n, last, at, did: null });
    };
    const endTour = () => { setOpen(true); setTour(null); tourButton.current?.focus(); };
    const lit = (about: Stop["about"]) => (stop?.about === about ? "guided" : "");
    // On the desk, the button that opens the window lights up too, and comes first while the window is closed
    const pane = wide && stop && stop.about !== "ball" && stop.about !== "steps" ? stop.about : null;
    const shut = pane && !desk[pane].open ? RAIL.find((r) => r[0] === pane)![1] : null;
    const guide = tour && stop && (
        <Tour press={[...(pane ? [`[data-rail=${pane}]`] : []), ...(stop.press && !shut ? [stop.press] : [])]} keep={stop.about === "ball" ? undefined : "[data-ball]"} docked={!wide}
            at={tour.stop} count={TOUR.length} title={stop.title} task={shut ? `Press ${shut} in the bar on the left to open its window.` : stop.task} did={tour.did || undefined} onGo={lead} onClose={endTour}>{stop.text}</Tour>
    );

    const keys = useRef<(e: KeyboardEvent) => void>(() => { });
    useEffect(() => {
        keys.current = (e) => {
            if (e.altKey || (e.target as HTMLElement).matches?.("input:not([type=range]):not([type=checkbox])")) return;
            const key = e.key.toLowerCase();
            const held = e.metaKey || e.ctrlKey;
            const does = held
                ? key === "z" ? () => (e.shiftKey ? at < steps.length && goTo(at + 1) : at && goTo(at - 1)) : null
                : GATES[key.toUpperCase()] ? () => gate(key.toUpperCase()) : key === "backspace" ? () => at && goTo(at - 1) : null;
            if (does) { e.preventDefault(); does(); }
        };
    });
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => keys.current(e);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const setting = (key: "trail" | "angles" | "axis", name: string) => (
        <label className="flex min-h-11 items-center justify-between text-base">{name}<input type="checkbox" checked={look[key]} onChange={(e) => setLook({ ...look, [key]: e.target.checked })} className="size-5 accent-[var(--action)]" /></label>
    );
    const slider = (key: "length" | "thickness", name: string, min: number, max: number, step: number, shown: string) => (
        <label className="flex min-h-11 items-center gap-3 text-base"><span className="w-28 shrink-0">{name}</span><input type="range" className="range min-w-0 flex-1" min={min} max={max} step={step} value={look[key]} onChange={(e) => setLook({ ...look, [key]: Number(e.target.value) })} /><span className="w-10 text-right tabular-nums text-muted">{shown}</span></label>
    );
    const colour = (key: "arrow" | "path", name: string, usual: string) => (
        <label className="flex min-h-11 items-center justify-between text-base">{name}<input type="color" value={look[key] ?? usual} onChange={(e) => setLook({ ...look, [key]: e.target.value })} className="h-8 w-12 cursor-pointer rounded-md border bg-transparent p-0.5" /></label>
    );

    const panels: Record<Tab, React.ReactNode> = {
        gates: (
            <>
                <div className="grid grid-cols-5 gap-1.5 min-[960px]:gap-2">
                    {PAD.map((id) => (
                        <button key={id} onClick={() => gate(id)} title={GATES[id].name} aria-label={`${GATES[id].name} gate`} className={`h-11 rounded-lg font-display text-lg font-semibold transition-[scale,background-color] duration-150 active:scale-92 ${TINT[id] ?? PHASE}`}>{sign(id)}</button>
                    ))}
                </div>
                <p aria-live="polite" className="mt-2.5 min-h-12 text-base leading-6 text-muted min-[960px]:mt-4">
                    {last?.kind === "gate" && GATES[last.label] ? <><b className="font-semibold text-ink">{GATES[last.label].name}.</b> {GATES[last.label].does}</> : "Each gate turns the arrow. Press one, or drag the arrow’s tip."}
                </p>
                {last?.kind === "gate" && MATRIX[last.label] && (
                    <div className="mt-4 max-[959px]:hidden">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                            <div className="grid shrink-0 grid-cols-2 gap-x-4 gap-y-1 rounded-md border-x-2 border-ink px-3 py-1.5 text-center text-base tabular-nums">
                                {matrix(MATRIX[last.label]).map((x, i) => <span key={i}>{complexText(x as [number, number])}</span>)}
                            </div>
                            <p className="min-w-28 flex-1 text-base text-muted">{Math.round((last.turn.angle * 180) / Math.PI)}° about the {last.label === "H" ? "line halfway between X and Z" : `${last.turn.axis[0] ? "X" : last.turn.axis[1] ? "Y" : "Z"} axis`}</p>
                        </div>
                    </div>
                )}
            </>
        ),
        rotate: (
            <>
                <Slide current={about} role="group" aria-label="Turn about" pill={pill} className="flex rounded-lg bg-sunken p-1">
                    {([["X", "X"], ["Y", "Y"], ["Z", "Z"], ["n", "Any axis"], ["U", "U gate"]] as const).map(([id, name]) => (
                        <button key={id} aria-pressed={about === id} onClick={() => setAbout(id)} className={`h-10 flex-1 whitespace-nowrap px-2 text-base ${about === id ? "font-medium" : "text-muted hover:text-ink"}`}>{name}</button>
                    ))}
                </Slide>
                {about === "n" && (
                    <div className="mt-4 grid grid-cols-3 gap-2">
                        {(["x", "y", "z"] as const).map((name, i) => (
                            <label key={name} className="flex items-center gap-2 text-base">{name}<input type="number" step="0.1" value={axis[i]} onChange={(e) => setAxis(axis.map((x, k) => (k === i ? Number(e.target.value) || 0 : x)) as Vec)} className="h-10 w-full min-w-0 rounded-md border bg-surface px-2 tabular-nums" /></label>
                        ))}
                    </div>
                )}
                <div className="mt-4 space-y-3 max-[959px]:mt-3">
                    {about === "U"
                        ? ["θ", "φ", "λ"].map((name, i) => <AngleDial key={name} name={name} value={u[i]} onChange={(x) => setU(u.map((v, k) => (k === i ? x : v)) as Vec)} />)
                        : <AngleDial name="θ" value={turnBy} onChange={setTurnBy} />}
                </div>
                <button data-tour="turn" disabled={!chosen} onClick={() => { push(about === "U" ? "U" : `R${about}(${angleText(turnBy)})`, chosen!); }} className="btn btn-primary mt-4 w-full max-[959px]:mt-3 disabled:opacity-40">
                    {about === "U" ? "Apply U" : `Turn ${Math.round(turnBy * 180)}° about ${about === "n" ? "this axis" : about}`}
                </button>
            </>
        ),
        measure: (
            <>
                <div className="grid grid-cols-3 divide-x">
                    {(Object.keys(BASES) as BasisName[]).map((basis) => (
                        <section key={basis} aria-label={`${basis} basis`} className="min-w-0 px-2 first:pl-0 last:pr-0">
                            <h3 className="text-center font-sans text-base font-semibold tracking-normal">{basis} basis</h3>
                            <Histogram basis={basis} chance={chance(vector, basis)} />
                            <button onClick={() => measure(basis)} disabled={moving} aria-label={`Measure ${basis}`} className="mt-3 h-10 w-full rounded-md bg-sunken text-base font-medium transition-colors enabled:hover:bg-action enabled:hover:text-on-action">Measure</button>
                        </section>
                    ))}
                </div>
                <p aria-live="polite" className="mt-3 min-h-10 text-sm text-muted">
                    {last?.kind === "read" && !held ? <>The answer was <b className="font-semibold text-ink"><Ket>{last.label.slice(3)}</Ket></b>. The qubit has collapsed onto it, so measuring {last.label[0]} again gives the same.</> : "A measurement gives one answer, and the arrow collapses onto it."}
                </p>
            </>
        ),
        waves: (
            <Waves vector={vector} onDrag={setHeld} onDrop={letGo} onPlace={place} />
        ),
        view: (
            <>
                <h3 id="start-at" className="font-sans text-base font-semibold tracking-normal">Starting state</h3>
                <div role="group" aria-labelledby="start-at" className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {STARTS.map(({ label, says }, i) => <button key={label} aria-pressed={i === start} aria-label={`Start at ket ${says}`} onClick={() => { goTo(0); setSteps([]); setStart(i); }} className={`h-10 rounded-md text-lg font-bold transition-colors ${i === start ? "bg-tint text-action" : "bg-sunken hover:bg-line"}`}><Ket>{label}</Ket></button>)}
                </div>
                <p className="mb-2 mt-1.5 text-sm text-muted">Choosing one starts the steps again from there.</p>
                {setting("trail", "Path of the arrow")}
                {setting("axis", "Rotation axis")}
                {setting("angles", "Angles θ and φ")}
                {slider("length", "Steps shown", 1, 40, 1, String(look.length))}
                {slider("thickness", "Path width", 0.002, 0.04, 0.002, String(Math.round(look.thickness * 500)))}
                {colour("arrow", "Arrow colour", COLORS[theme === "dark" ? "dark" : "light"].arrow)}
                {colour("path", "Path colour", COLORS[theme === "dark" ? "dark" : "light"].path)}
            </>
        ),
    };

    const chip = (here: boolean, past: boolean) => `h-10 shrink-0 rounded-lg px-3 text-base font-medium transition-colors ${here ? "bg-ink text-bg" : past ? "bg-surface hover:bg-line" : "bg-transparent text-muted hover:bg-line"}`;

    const readout = (
        <>
            <p className="text-lg font-bold tabular-nums [@media(max-width:959px)_and_(max-height:640px)]:text-base min-[960px]:min-h-14 min-[960px]:text-xl"><Ket>ψ</Ket> = <Written qubit={qubit} /></p>
            <p className="mt-0.5 flex flex-wrap gap-x-4 text-base tabular-nums min-[960px]:mt-2"><span><b className="font-semibold text-excited-ink">θ</b> {theta.toFixed(0)}°</span><span><b className="font-semibold text-phase">φ</b> {phi.toFixed(0)}°</span></p>
        </>
    );
    const windows: Record<Pane, React.ReactNode> = {
        ...panels,
        rotate: <div onPointerEnter={() => setAiming(true)} onPointerLeave={() => setAiming(false)} onFocus={() => setAiming(true)} onBlur={() => setAiming(false)}>{panels.rotate}</div>,
        state: (
            <>
                {readout}
                <dl className="mt-2 grid grid-cols-3 gap-2 text-base tabular-nums">
                    {(["x", "y", "z"] as const).map((name, i) => <div key={name} className="flex gap-2 rounded-md bg-sunken px-2.5 py-1"><dt className="text-muted">{name}</dt><dd>{(Math.abs(vector[i]) < 5e-4 ? 0 : vector[i]).toFixed(3)}</dd></div>)}
                </dl>
            </>
        ),
    };
    const railButton = "relative flex h-15 w-full flex-col items-center justify-center gap-1 text-sm font-medium outline-offset-[-4px] transition-colors";

    return (
        <div data-window className="bloch flex h-dvh flex-col bg-bg">
            <ToolBar name="Bloch sphere" short="Bloch">
                <button ref={tourButton} aria-pressed={!!tour} aria-label="Tour" title="Tour" onClick={() => (tour ? endTour() : lead(0))} className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md px-2 text-base hover:bg-sunken md:px-3 aria-pressed:bg-tint aria-pressed:text-action"><Signpost size={18} aria-hidden="true" /><span className="max-[379px]:hidden">Tour</span></button>
                <Menu
                    name="Save picture" bare align="end" className="flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-md text-base hover:bg-sunken aria-expanded:bg-sunken md:px-3"
                    label={<><ImageDown size={18} aria-hidden="true" /><span className="max-md:hidden">Save picture</span></>}
                    items={[{ label: "Copy picture", note: "To paste into a document or chat", icon: <Copy size={18} />, onSelect: copy }, { label: "Download picture", note: "As a PNG file", icon: <Download size={18} />, onSelect: save }]}
                />
                <span className="max-md:hidden"><ThemeSwitch /></span><span className="md:hidden"><ThemeSwitch compact /></span>
            </ToolBar>

            <main className="flex min-h-0 flex-1 flex-col min-[960px]:flex-row">
                {wide && (
                    <div className="flex w-18 shrink-0 flex-col overflow-y-auto border-r bg-surface" role="group" aria-label="Windows">
                        {RAIL.map(([id, name, Icon]) => {
                            const on = desk[id].open && !clear;
                            return (
                                <button key={id} data-rail={id} aria-pressed={on} title={`${on ? "Close" : "Open"} ${PANES[id].title.toLowerCase()}`} onClick={() => { if (clear) { setClear(false); if (!desk[id].open) toggle(id); } else toggle(id); }} className={`${railButton} ${on ? "text-action" : "text-muted hover:text-ink"}`}>
                                    <span aria-hidden="true" className={`absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-action transition-[scale] duration-200 ${on ? "" : "scale-y-0"}`} />
                                    <Icon size={20} aria-hidden="true" />{name}
                                </button>
                            );
                        })}
                        <button onClick={() => { setClear(false); tidy(); }} title="Put the windows back where they started" className={`${railButton} mt-auto border-t text-muted hover:text-ink`}><LayoutDashboard size={20} aria-hidden="true" />Tidy</button>
                    </div>
                )}
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                    {guide}
                    <div ref={stage} className="relative min-h-0 flex-1 touch-none overflow-hidden">
                        <div className="absolute inset-0 isolate">
                            {room && <Sphere room={room} shot={shot} dark={theme === "dark"} vector={vector} trail={trail} axis={moving && last?.kind === "gate" ? last.turn.axis : null} preview={preview} look={look}
                                onPole={place} onDrag={setHeld} onDrop={letGo} />}
                        </div>
                        {/* The part no window covers: the ball goes here, though it may grow past it when zoomed */}
                        <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-[1] flex flex-col min-[960px]:top-0 ${stop?.about === "ball" ? "top-[4.5rem]" : tour && stop?.about !== "state" ? "top-12 [@media(max-width:959px)_and_(max-height:700px)]:top-0" : "top-12 [@media(max-width:959px)_and_(max-height:640px)]:top-16"}`} style={wide && !clear ? { left: (roomy ? WIDTH.left : SLIM) + 24, right: (roomy ? WIDTH.right : SLIM) + 24 } : undefined}>
                            <div ref={free} data-ball className={`min-h-0 flex-1 rounded-2xl ${lit("ball")}`} />
                        </div>
                        {wide
                            ? !clear && (Object.keys(PANES) as Pane[]).filter((id) => desk[id].open).map((id) => (
                                <Float key={id} title={PANES[id].title} width={paneWidth(id)} spot={desk[id]} onChange={(to) => change(id, to)} onRaise={() => raise(id)} lit={stop?.about === id}>{windows[id]}</Float>
                            ))
                            : <div className={`pointer-events-none absolute inset-x-4 top-3 ${stop?.about === "state" ? "guided rounded-sm !outline-offset-6" : tour && stop?.about !== "ball" ? SPARE : ""}`}>{readout}</div>}
                        <p role="status" className={`pointer-events-none absolute bottom-18 left-1/2 z-50 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-center text-base text-bg transition-opacity duration-200 ${note ? "" : "opacity-0"}`}>{note}</p>
                        {(() => {
                            const hidden = wide ? clear : !open;
                            const says = wide ? (hidden ? "Show the windows" : "Hide the windows") : hidden ? "Show the controls" : "Hide the controls";
                            return (
                                <button onClick={() => (wide ? setClear(!clear) : setOpen(!open))} aria-pressed={hidden} aria-label={says} title={says} className={`absolute bottom-3 flex size-11 items-center justify-center rounded-full bg-surface text-muted shadow-sm hover:text-ink ${wide ? "" : "right-3"}`} style={wide ? { left: `calc(50% + ${clear || !roomy ? 0 : (WIDTH.left - WIDTH.right) / 2}px - 1.375rem)` } : undefined}>
                                    {hidden ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                                </button>
                            );
                        })()}
                    </div>

                    <div className={`flex shrink-0 items-center gap-1 bg-sunken px-2 py-1.5 ${lit("steps")} ${tour && !lit("steps") ? SPARE : ""}`}>
                        <div ref={strip} className="flex min-w-0 flex-1 gap-1 overflow-x-auto" role="group" aria-label="What happened to the qubit">
                            <button onClick={() => goTo(0)} aria-pressed={at === 0} aria-label={`Start, ket ${STARTS[start].says}`} className={chip(at === 0, true)}><Ket>{STARTS[start].label}</Ket></button>
                            {steps.map((s, i) => <button key={i} onClick={() => goTo(i + 1)} aria-pressed={at === i + 1} title="Go back to here" className={chip(at === i + 1, i < at)}>{sign(s.label)}</button>)}
                        </div>
                        <button className={button} aria-label="Undo" title="Undo" disabled={!at} onClick={() => goTo(at - 1)}><Undo2 size={19} /></button>
                        <button className={button} aria-label="Redo" title="Redo" disabled={at === steps.length} onClick={() => goTo(at + 1)}><Redo2 size={19} /></button>
                        <button className={button} aria-label="Start again" title="Start again" disabled={!steps.length} onClick={() => { goTo(0); setSteps([]); }}><RotateCcw size={18} /></button>
                    </div>
                </div>

                {!wide && <div className="flex shrink-0 flex-col rounded-t-3xl bg-surface">
                    <button
                        aria-label={open ? "Fold the controls away" : "Open the controls"} aria-expanded={open} className="flex h-6 touch-none items-center justify-center"
                        onPointerDown={(e) => { swipe.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
                        onPointerUp={(e) => { const by = e.clientY - (swipe.current ?? e.clientY); swipe.current = null; if (Math.abs(by) > 24) setOpen(by < 0); else setOpen(!open); }}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(!open); } }}
                    ><span className="h-1 w-10 rounded-full bg-wire" /></button>
                    <Slide current={tab} role="group" aria-label="Controls" pill={<span className="absolute inset-1 rounded-lg bg-tint" />} className={`flex border-t px-1 pb-[var(--safe-b)] order-3 ${tour ? SPARE : ""}`}>
                        {TABS.map(([id, name, Icon]) => (
                            <button key={id} aria-pressed={tab === id} onClick={() => { setOpen(tab !== id || !open); setTab(id); }} className={`flex h-15 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-medium outline-offset-[-4px] transition-colors ${tab === id ? "text-action" : "text-muted hover:text-ink"}`}><Icon size={20} aria-hidden="true" />{name}</button>
                        ))}
                    </Slide>
                    <section aria-label={TABS.find((t) => t[0] === tab)![1]} className={`grid ${lit(tab)} transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.2,0.8,0.3,1)] ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`} inert={!open}>
                        <div className="min-h-0 overflow-hidden"><div className={`${tour ? "max-h-[min(20rem,32dvh)]" : "max-h-[min(20rem,37dvh)]"} ${tab === "waves" && !tour ? "[@media(min-height:740px)]:max-h-[min(24rem,46dvh)]" : ""} overflow-y-auto overscroll-contain px-4 pb-3 pt-1`}>{panels[tab]}</div></div>
                    </section>
                </div>}
            </main>
        </div>
    );
}
