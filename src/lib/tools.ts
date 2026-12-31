import { Atom, AudioWaveform, KeyRound, LockOpen } from "lucide-react";
import { isShown } from "./catalogue";

/** The playground’s tools, in the order they are listed. The composer stands on its own */
export const TOOLS = [
    { path: "/playground/bloch-sphere", name: "Bloch sphere", text: "Turn a single qubit in 3D", icon: Atom },
    { path: "/playground/bb84", name: "BB84", text: "Share a key with photons", icon: KeyRound },
    { path: "/playground/qft", name: "Fourier transform", text: "Find the rhythm in a wave", icon: AudioWaveform },
    { path: "/playground/shor", name: "Break a key (Shor)", text: "Open a lock made of primes", icon: LockOpen },
].filter((t) => isShown(t.path));

const USED = "qbitcampus-tools-used";
/** How often each tool was opened in this browser */
function used(): Record<string, number> {
    try { const saved = JSON.parse(localStorage.getItem(USED) ?? "{}"); return saved && typeof saved === "object" ? saved : {}; } catch { return {}; }
}
export function countUse(path: string) {
    if (!TOOLS.some((t) => t.path === path)) return;
    try { const all = used(); localStorage.setItem(USED, JSON.stringify({ ...all, [path]: (Number(all[path]) || 0) + 1 })); } catch { /* storage blocked */ }
}
/** The two other tools opened most here; until there is a favourite, in the order they are listed */
export function favourites(current: string) {
    const all = used();
    return TOOLS.filter((t) => t.path !== current).sort((a, b) => (Number(all[b.path]) || 0) - (Number(all[a.path]) || 0)).slice(0, 2);
}
