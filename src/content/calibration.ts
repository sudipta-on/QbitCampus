import saved from "./calibration.json";

export type Metric = "t1" | "t2" | "gate1" | "gate2" | "readout";
interface Figures {
    /** The machine these were measured on, and when */
    machine: string;
    when: string;
    /** Middle value over the whole chip: microseconds, or the chance of an error */
    median: Record<Metric, number>;
    /** Nanoseconds */
    gateTime: { one?: number; two: number };
    /** One value per qubit, or per link for gate2. null: switched off or not measured that day */
    each?: Record<Metric, (number | null)[]>;
}

export const METRICS: { id: Metric; name: string; short: string; what: string }[] = [
    { id: "t1", name: "T1", short: "T1", what: "T1 is how long a qubit holds a 1 before it falls to 0. Longer is better." },
    { id: "t2", name: "T2", short: "T2", what: "T2 is how long a superposition keeps its phase. Longer is better." },
    { id: "gate1", name: "One-qubit gate error", short: "1-qubit gate", what: "How often a √X gate on one qubit goes wrong. Lower is better." },
    { id: "gate2", name: "Two-qubit gate error", short: "2-qubit gate", what: "How often a gate between two neighbours goes wrong. Lower is better, and it limits most circuits." },
    { id: "readout", name: "Readout error", short: "Readout", what: "How often measuring gives the wrong bit. Lower is better." },
];
export const isTime = (m: Metric) => m === "t1" || m === "t2";
export const show = (m: Metric, v: number) => (isTime(m) ? `${Math.round(v)} µs` : `${Number((v * 100).toPrecision(2))}%`);

const middle = (all: (number | null)[]) => {
    const s = all.filter((v) => v !== null).sort((a, b) => a - b);
    return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2;
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * calibration.json holds snapshots IBM saved from its own machines, qubit by qubit, taken from
 * qiskit-ibm-runtime (Apache 2.0). Qubits and links are in the order of the maps in lib/lattice.ts.
 */
const snapshots = Object.fromEntries(Object.entries(saved).map(([id, { machine, date, ns1, ns2, ...each }]): [string, Figures] => [id, {
    machine, when: day(date), each, gateTime: { one: ns1, two: ns2 },
    median: { t1: middle(each.t1), t2: middle(each.t2), gate1: middle(each.gate1), gate2: middle(each.gate2), readout: middle(each.readout) },
}]));

/** By chip id. Condor is missing: no measurements of it have been published. */
export const calibration: Record<string, Figures | undefined> = {
    ...snapshots,
    // AbuGhanem, arXiv:2410.00916, table XIX
    osprey: { machine: "ibm_seattle", when: "29 June 2023", median: { t1: 88.35, t2: 58.73, gate1: 6.256e-4, gate2: 2.155e-2, readout: 4.91e-2 }, gateTime: { two: 660 } },
};
