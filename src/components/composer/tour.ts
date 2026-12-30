import { CONTROL } from "../../lib/composer";
import type { Tool } from "./Palette";

/** What the tour watches, to notice when a stop's task has been tried */
export interface Moment { armed: Tool | null; ops: number; controls: number; measures: number; chosen: number; runs: number; stateView: string; shared: boolean; /** Where the newest gate sits, and the first free column */ newest: { wire: number; col: number } | null; end: number }

interface Stop {
    /** The part it lights up */
    about: "gates" | "circuit" | "settings" | "results" | "state" | "code" | "share";
    /** One gate to light up, instead of all of them */
    gate?: "M" | typeof CONTROL;
    /** The buttons to light up, the one to press last */
    press?: (now: Moment) => string[];
    title: string;
    text: string;
    task?: string;
    did?: string;
    done?: (now: Moment, then: Moment) => boolean;
}

const gate = (name: string) => `[data-gates] [aria-label="${name}"]`;
const cell = (wire: number, col: number) => `[aria-label="Qubit ${wire}, step ${col + 1}"]`;

export const STOPS: Stop[] = [
    {
        about: "gates", title: "Pick a gate", text: "Each tile is one operation on a qubit. Tap one to pick it up, or drag it with a mouse.",
        press: () => [gate("Hadamard gate")], task: "Tap H, the Hadamard gate.", did: "Picked up. It’s ready to place.", done: (now, then) => now.ops > then.ops || (now.armed !== null && now.armed !== "BOX"),
    },
    {
        about: "circuit", title: "Place it on the circuit", text: "Each line is a qubit, and time runs from left to right.",
        press: (now) => [cell(0, now.end)], task: "Tap the top line to put your gate there.", did: "Placed. Drag it to move it, and use Undo if you change your mind.", done: (now, then) => now.ops > then.ops,
    },
    {
        about: "gates", gate: CONTROL, title: "Link two qubits", text: "The dot turns a gate into a controlled gate. It acts only when the dot’s qubit is 1.",
        press: (now) => [now.armed === CONTROL && now.newest ? cell(now.newest.wire ? 0 : 1, now.newest.col) : gate("Control")], task: "Pick the dot, then tap the second line, right below the gate you placed.", did: "Linked. A dot on an X gate makes the CNOT.", done: (now, then) => now.controls > then.controls,
    },
    {
        about: "gates", gate: "M", title: "Measure", text: "Measuring reads a qubit as 0 or 1 and writes the answer to a classical bit, on the lines at the bottom.",
        press: (now) => [now.armed === "M" ? cell(0, now.end) : gate("Measure gate")], task: "Pick Measure and tap the end of a line.", did: "Added. The results now show what your classical bits read.", done: (now, then) => now.measures > then.measures,
    },
    {
        about: "settings", title: "Change a gate", text: "The gate you choose opens here, with its qubits, its angle and what it does.",
        press: () => ["#circuit-area button[aria-label*=' on qubit ']"], task: "Tap any gate on the circuit.", did: "These are its settings. You can duplicate or delete it here too.", done: (now) => now.chosen === 1,
    },
    {
        about: "results", title: "See the outcomes", text: "Each bar is the chance of one reading. A real computer finds these chances by running the circuit many times, called shots.",
        press: () => ["[aria-label='Run the circuit'], section[aria-label=Results] .btn-primary"], task: "Press Run.", did: "These are counts from a simulated run. Run again and they change a little.", done: (now, then) => now.runs > then.runs,
    },
    {
        about: "state", title: "Look at the state", text: "This is the quantum state itself, which a real computer can’t show you. To follow it, turn on Inspect above the circuit and go one step at a time.",
        press: (now) => [`[aria-label="State view"] button:nth-of-type(${now.stateView === "plot" ? 3 : 2})`], task: "Open Statevector, Phase dials or Table.", did: "The same state, drawn another way.", done: (now, then) => now.stateView !== then.stateView,
    },
    { about: "code", title: "Read the code, or write it", text: "The code follows your circuit as you build. In Qiskit it works the other way too: edit a line and the circuit changes." },
    {
        about: "share", title: "Keep your work", text: "Share copies a link with your whole circuit in it. Save is in the File menu, and pictures and code are in Export.",
        press: () => ["button[aria-label=Share]"], task: "Press Share to copy your link.", did: "Copied. Anyone who opens the link gets this circuit.", done: (now) => now.shared,
    },
];
