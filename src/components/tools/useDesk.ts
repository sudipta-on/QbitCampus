import { useCallback, useEffect, useState } from "react";

/** Where a window sits. Its distance is kept from the nearer side, so it stays put when the browser is resized. */
export interface Spot { open: boolean; folded: boolean; side: "left" | "right"; x: number; y: number; z: number }
export type Desk<Id extends string> = Record<Id, Spot>;

const good = (s: unknown): s is Spot => {
    const v = s as Spot;
    return !!v && typeof v.open === "boolean" && typeof v.folded === "boolean" && (v.side === "left" || v.side === "right") && [v.x, v.y, v.z].every(Number.isFinite);
};

/** Open windows and their places, remembered in this browser. */
export function useDesk<Id extends string>(key: string, usual: () => Desk<Id>) {
    const [desk, setDesk] = useState<Desk<Id>>(() => {
        const start = usual();
        try {
            const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
            for (const id of Object.keys(start) as Id[]) if (good(saved[id])) start[id] = saved[id];
        } catch { /* nothing saved, or storage blocked */ }
        return start;
    });
    useEffect(() => {
        try { localStorage.setItem(key, JSON.stringify(desk)); } catch { /* storage blocked */ }
    }, [key, desk]);

    const change = useCallback((id: Id, to: Partial<Spot>) => setDesk((d) => ({ ...d, [id]: { ...d[id], ...to } })), []);
    /** In front of the others */
    const raise = useCallback((id: Id) => setDesk((d) => {
        const top = Math.max(...Object.values<Spot>(d).map((s) => s.z));
        return d[id].z === top ? d : { ...d, [id]: { ...d[id], z: top + 1 } };
    }), []);
    const toggle = useCallback((id: Id) => setDesk((d) => ({
        ...d, [id]: { ...d[id], open: !d[id].open, folded: false, z: Math.max(...Object.values<Spot>(d).map((s) => s.z)) + 1 },
    })), []);
    const tidy = () => setDesk(usual());
    return { desk, change, raise, toggle, tidy };
}
