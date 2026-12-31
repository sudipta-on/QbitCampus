import { useMemo, useState } from "react";
import { chances, draw, gcd, judge, qubitsFor, type Verdict } from "../../lib/shor";

/** The locks on offer, easiest first */
export const LOCKS = [15, 21, 35, 77];
const BEST = "qbitcampus-shor-best";
export type Bests = Record<string, number>;
export function bests(): Bests {
    try { const saved = JSON.parse(localStorage.getItem(BEST) ?? "{}"); return saved && typeof saved === "object" ? saved : {}; } catch { return {}; }
}
function keep(n: number, runs: number) {
    const all = bests();
    if (!LOCKS.includes(n) || (all[n] && all[n] <= runs)) return;
    try { localStorage.setItem(BEST, JSON.stringify({ ...all, [n]: runs })); } catch { /* storage blocked */ }
}

export interface Tried { guess: number; verdict: Verdict }
interface Game {
    n: number;
    /** The number to multiply by */
    a: number;
    /** Where the marker has been on the dial. It starts on 1 */
    trail: number[];
    /** What the quantum computer answered */
    hits: number[];
    /** Runs of the quantum computer since the lock was picked, whatever `a` was */
    runs: number;
    guess: number;
    tried: Tried[];
    /** Opened by a found period, or because `a` shares a factor */
    open: null | "period" | "luck";
    factors: [number, number] | null;
}

const first = (n: number) => (n === 15 ? 7 : 2);
const fresh = (n: number, a: number, runs = 0): Game => ({ n, a, trail: [1], hits: [], runs, guess: 2, tried: [], open: null, factors: null });

export function useShor() {
    const [game, setGame] = useState<Game>(() => fresh(15, first(15)));
    const { n, a, trail, hits, guess, open } = game;
    const t = qubitsFor(n);
    const shared = gcd(a, n);
    // The computer works this out by brute force to act as a quantum one. A real one doesn't have to
    const odds = useMemo(() => {
        if (gcd(a, n) > 1) return null;
        let [x, r] = [a % n, 1];
        while (x !== 1) { x = (x * a) % n; r++; }
        return chances(r, qubitsFor(n));
    }, [a, n]);
    const last = game.tried.at(-1);
    return {
        ...game, t, shared, odds, last: last?.guess === guess ? last : null,
        /** The marker came back to 1 */
        home: trail.length > 1 && trail.at(-1) === 1,
        pick: (next: number) => setGame(fresh(next, first(next))),
        base: (next: number) => {
            if (next === a || next < 2 || next > n - 2) return;
            const g = gcd(next, n);
            setGame({ ...fresh(n, next, game.runs), ...(g > 1 && { open: "luck", factors: [g, n / g].sort((x, y) => x - y) as [number, number] }) });
        },
        hop: () => setGame({ ...game, trail: trail.length > 1 && trail.at(-1) === 1 ? [1, a % n] : [...trail, (trail.at(-1)! * a) % n] }),
        ask: () => { if (odds && !open) setGame({ ...game, hits: [...hits, draw(odds, Math.random())], runs: game.runs + 1 }); },
        aim: (next: number) => { if (!open) setGame({ ...game, guess: Math.max(1, Math.min(n - 1, next)) }); },
        attempt: () => {
            const verdict = judge(a, n, guess);
            const won = verdict.is === "open";
            // Found without asking, by walking round the dial, it isn't a quantum best
            if (won && game.runs) keep(n, game.runs);
            setGame({ ...game, tried: [...game.tried, { guess, verdict }], ...(won && { open: "period", factors: verdict.factors }) });
        },
        again: () => setGame(fresh(n, first(n))),
    };
}
export type Play = ReturnType<typeof useShor>;
