import table from "../content/h2.json";

/**
 * Hydrogen in the smallest useful basis (STO-3G). Each qubit says which orbital one electron
 * is in: 0 for the low, bonding one and 1 for the high one. The energy, in hartrees, is
 *   c0 + c1 (Z0 + Z1) + c2 Z0 Z1 + c3 X0 X1
 * content/h2.json holds the numbers for each distance, worked out from the integrals.
 */
export interface Molecule { distance: number; c: [number, number, number, number] }
export const MOLECULES: Molecule[] = table.map(([distance, ...c]) => ({ distance, c: c as Molecule["c"] }));
