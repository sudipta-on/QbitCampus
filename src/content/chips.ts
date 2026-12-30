import { condor, eagle, falcon, heavyHex, hummingbird, osprey, square, type Lattice } from "../lib/lattice";

export interface Chip {
    id: string;
    name: string;
    year: number;
    lattice: Lattice;
    pattern: "heavy-hex" | "square";
    /** How two neighbours are made to interact */
    coupling: "fixed" | "tunable";
    /** From the top down */
    layers: string[];
    what: string;
}

const FLIP = ["Qubits", "Readout and wiring"];
const STACK = ["Qubits", "Readout", "Wiring", "Interposer"];

/** IBM's processor families. To add one, give its map in lib/lattice.ts and a line here. */
export const chips: Chip[] = [
    { id: "falcon", name: "Falcon", year: 2019, lattice: falcon, pattern: "heavy-hex", coupling: "fixed", layers: FLIP, what: "The first heavy-hex chip. Few links per qubit means fewer unwanted conversations between neighbours." },
    { id: "hummingbird", name: "Hummingbird", year: 2020, lattice: hummingbird, pattern: "heavy-hex", coupling: "fixed", layers: FLIP, what: "Groups of qubits share one readout line, so more of them fit without more cables." },
    { id: "eagle", name: "Eagle", year: 2021, lattice: eagle, pattern: "heavy-hex", coupling: "fixed", layers: STACK, what: "The first past 100 qubits. Wiring moved to layers of its own, reaching qubits in the middle from below." },
    { id: "osprey", name: "Osprey", year: 2022, lattice: osprey, pattern: "heavy-hex", coupling: "fixed", layers: STACK, what: "More than three times Eagle. Flat ribbon cables replaced many round ones to get all the signals in." },
    { id: "condor", name: "Condor", year: 2023, lattice: condor, pattern: "heavy-hex", coupling: "fixed", layers: STACK, what: "A test of size: over a thousand qubits on one chip, performing about as well as Osprey." },
    { id: "heron", name: "Heron", year: 2023, lattice: heavyHex, pattern: "heavy-hex", coupling: "tunable", layers: STACK, what: "Quality over size. A coupler between each pair switches their link on and off, which nearly ends crosstalk. This is the 156-qubit version from 2024; the first had 133." },
    { id: "nighthawk", name: "Nighthawk", year: 2025, lattice: square, pattern: "square", coupling: "tunable", layers: STACK, what: "A square grid with 218 couplers. Four neighbours each means less detouring and shorter circuits." },
];
