/** Reading progress per course, kept in this browser only. */
export interface Progress {
    read: number; // furthest fraction reached, 0..1
    at?: string; // id of the last heading seen
}

const KEY = "quantumverse-progress"; // pre-rename key, kept so readers keep their place

export function allProgress(): Record<string, Progress> {
    try {
        return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
    } catch {
        return {};
    }
}

export function saveProgress(slug: string, read: number, at?: string) {
    try {
        const all = allProgress();
        all[slug] = { read: Math.max(read, all[slug]?.read ?? 0), at: at || all[slug]?.at };
        localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
        // Private mode or full storage: progress is a convenience, carry on.
    }
}
