export interface NotebookOutput {
    text?: string | string[];
    data?: Record<string, string | string[]>;
}
export interface NotebookCell {
    cell_type: string;
    source: string | string[];
    outputs?: NotebookOutput[];
}

const kept = new Map<string, NotebookCell[]>();
/** Cells already on hand for a notebook, if any */
export const notebookOnHand = (file?: string) => (file ? kept.get(file) ?? null : null);
export const keepNotebook = (file: string, cells: NotebookCell[]) => { kept.set(file, cells); };

export async function loadNotebook(file: string, signal?: AbortSignal): Promise<NotebookCell[]> {
    const ready = kept.get(file);
    if (ready) return ready;
    const res = await fetch(import.meta.env.BASE_URL + file.replace(/^\/+/, ""), { signal });
    if (!res.ok) throw new Error(String(res.status));
    const cells = ((await res.json()).cells ?? []) as NotebookCell[];
    keepNotebook(file, cells);
    return cells;
}

export const joined = (v?: string | string[]) => (Array.isArray(v) ? v.join("") : v ?? "");

/** The size of a PNG, read from its first bytes, so its place on the page is kept free before it is drawn */
export function pngSize(base64: string): { width: number; height: number } | undefined {
    try {
        const head = atob(base64.trimStart().slice(0, 32));
        const at = (i: number) => [0, 1, 2, 3].reduce((n, k) => n * 256 + head.charCodeAt(i + k), 0);
        return head.startsWith("PNG", 1) ? { width: at(16), height: at(20) } : undefined;
    } catch { return undefined; }
}

/** Convert \[..\] and \(..\) to the $ delimiters remark-math understands. */
export function normalizeMath(source: string): string {
    return source
        .replace(/(^|\n)[ \t]*\\\[([\s\S]*?)\\\][ \t]*(?=\n|$)/g, (_m, lead, expr) => `${lead}\n$$\n${expr}\n$$\n`)
        .replace(/\\\[([\s\S]*?)\\\]/g, (_m, expr) => `$${expr}$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_m, expr) => `$${expr}$`);
}

interface HastNode {
    type: string;
    tagName?: string;
    properties?: Record<string, unknown>;
    children?: HastNode[];
}

/**
 * Notebooks hard-code light-mode colours, fonts and sizes inline. Drop those so
 * the site's type and both themes apply; keep alignment, and turn coloured
 * boxes into callouts.
 */
export function rehypeCleanStyles() {
    const visit = (node: HastNode) => {
        const style = node.properties?.style;
        if (node.properties && typeof style === "string") {
            const keep = style.match(/(?:^|;)\s*text-align\s*:\s*[a-z]+/i)?.[0].replace(/^;/, "");
            if (keep) node.properties.style = keep.trim();
            else delete node.properties.style;
            if (node.tagName === "div" && /background/i.test(style)) node.properties.className = ["nb-callout"];
            if (/display\s*:\s*none/i.test(style)) node.properties.hidden = true;
        }
        node.children?.forEach(visit);
    };
    return visit;
}
