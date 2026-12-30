import { comb, measure, PERIODS, transform } from "../../lib/qft";

export const SIZE = 16;
export interface Puzzle { every: number; counts: number[]; last: number | null; wrong: number[]; solved: boolean; won: number }
const pick = <T,>(from: T[]) => from[Math.floor(Math.random() * from.length)];

export const hide = (before?: Puzzle): Puzzle => ({ every: pick(PERIODS.filter((p) => p !== before?.every)), counts: Array(SIZE).fill(0), last: null, wrong: [], solved: false, won: before?.won ?? 0 });
/** Each run starts the pattern somewhere else, as it does in Shor's algorithm. The peaks don't mind. */
export function shoot(p: Puzzle, times: number): Puzzle {
    const counts = [...p.counts];
    let last = p.last;
    for (let i = 0; i < times; i++) { last = measure(transform(comb(SIZE, p.every, Math.floor(Math.random() * p.every)))); counts[last]++; }
    return { ...p, counts, last };
}
export const guess = (p: Puzzle, every: number): Puzzle => (every === p.every ? { ...p, solved: true, won: p.won + 1 } : { ...p, wrong: [...p.wrong, every] });
