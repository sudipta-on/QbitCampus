import type { Readout } from "./engine";
import { pretty } from "./power";
import { tileAngle, classical, GATES, labelRow, quantum, wireNames, type Doc, type Family, type Frame, type Placed } from "./composer";

const CELL = 60;
const FILL: Record<Family, string> = { mix: "#0b57d0", flip: "#17191c", phase: "#9c4a22", pair: "#a8327f", tool: "#ffffff" };
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** The circuit as a stand-alone picture on white, for papers and slides. */
export function circuitSvg(doc: Doc, placed: Placed[], boxes: Frame[], depth: number, discs: Map<number, Readout[]> = new Map()): string {
    const wires = wireNames(quantum(doc));
    const regs = classical(doc);
    const readings = placed.filter((o) => o.gate === "M");
    const left = 26 + Math.max(...[...wires, ...regs.map((r) => r.name)].map((w) => w.length)) * 9;
    const width = left + Math.max(depth, 1) * CELL + 30;
    const bottom = 24 + doc.qubits * CELL;
    const height = bottom + (readings.length ? regs.length * 30 + 6 : 0) + 16;
    const x = (col: number) => left + col * CELL + CELL / 2;
    const y = (w: number) => 24 + w * CELL + CELL / 2;
    const text = (tx: number, ty: number, s: string, more = "") => `<text x="${tx}" y="${ty}" ${more}>${safe(s)}</text>`;
    const tile = (cx: number, cy: number, label: string, family: Family, sub?: string | null) =>
        `<rect x="${cx - 21}" y="${cy - 21}" width="42" height="42" rx="4" fill="${FILL[family]}"${family === "tool" ? ' stroke="#17191c" stroke-width="1.5"' : ""}/>`
        + text(cx, cy + (sub ? 1 : 5.5), label, `text-anchor="middle" font-weight="600" font-size="${label.length > 3 ? 11 : 16}" fill="${family === "tool" ? "#17191c" : "#fff"}"`)
        + (sub ? text(cx, cy + 15, sub, `text-anchor="middle" font-size="11" fill="${family === "tool" ? "#17191c" : "#fff"}"`) : "");
    const out: string[] = [];

    wires.forEach((name, w) => out.push(text(left - 12, y(w) + 5, name, 'text-anchor="end" font-size="15" fill="#50565e"'), `<path d="M${left - 4} ${y(w)}H${width - 10}" stroke="#a2a8b0" stroke-width="1.6"/>`));
    const regY = (r: number) => bottom + 16 + r * 30;
    if (readings.length) {
        regs.forEach(({ name, size }, r) => out.push(
            text(left - 12, regY(r) + 5, name, 'text-anchor="end" font-size="15" fill="#50565e"'),
            `<path d="M${left - 4} ${regY(r) - 2}H${width - 10}M${left - 4} ${regY(r) + 2}H${width - 10}M${left + 2} ${regY(r) + 6}l7 -12" stroke="#a2a8b0" stroke-width="1.3"/>`,
            text(left + 11, regY(r) - 6, String(size), 'font-size="11" fill="#50565e"')));
    }
    for (const f of boxes) {
        const [bx, by] = [left + f.left * CELL + 3, 24 + f.top * CELL + 3];
        out.push(`<rect x="${bx}" y="${by}" width="${(f.right - f.left + 1) * CELL - 6}" height="${(f.bottom - f.top + 1) * CELL - 6}" rx="9" fill="#e5a32e" fill-opacity=".13" stroke="#7a5200" stroke-width="1.5"/>`);
        if (f.label) out.push(text(bx + 6, by - 3, f.label, 'font-size="12" font-weight="600" fill="#7a5200"'));
    }
    for (const o of placed) {
        const { family, label } = GATES[o.gate];
        const controls = o.controls ?? 0;
        const cx = x(o.col);
        const angles = !o.params ? null : o.gate === "DELAY" ? `${o.params[0]}µs` : o.params.map(tileAngle).join(",");
        const [lo, hi] = [Math.min(...o.wires), Math.max(...o.wires)];
        const ink = FILL[family === "tool" ? "flip" : family];
        if (o.gate === "BARRIER") { out.push(`<path d="M${cx} ${y(lo) - 26}V${y(hi) + 26}" stroke="#17191c" stroke-width="2" stroke-dasharray="6 5"/>`); continue; }
        if (o.gate === "M") {
            let from = 0;
            const r = regs.findIndex(({ size }) => { if (o.bit! < from + size) return true; from += size; return false; });
            out.push(`<path d="M${cx - 2} ${y(o.wires[0])}V${regY(r) - 9}M${cx + 2} ${y(o.wires[0])}V${regY(r) - 9}" stroke="#a2a8b0" stroke-width="1.3"/><path d="M${cx - 6} ${regY(r) - 11}h12l-6 9z" fill="#17191c"/>`,
                text(cx + 9, regY(r) - 6, String(o.bit! - from), 'font-size="11" fill="#50565e"'), tile(cx, y(o.wires[0]), "", "tool"),
                `<path d="M${cx - 11} ${y(o.wires[0]) + 7}a11 11 0 0 1 22 0M${cx} ${y(o.wires[0]) + 7}l7 -13" fill="none" stroke="#17191c" stroke-width="2"/>`);
            continue;
        }
        if (o.gate === "DISC") {
            out.push(`<path d="M${cx} ${y(lo) - 22}V${y(hi) + 22}" stroke="#17191c" stroke-opacity=".1" stroke-width="16"/>`);
            (discs.get(o.id) ?? []).forEach((seen, w) => {
                const [r, cy, up] = [17, y(w), 1 - 2 * seen.one]; // the blue starts `up` radii above the middle
                const half = Math.sqrt(Math.max(0, 1 - up * up)) * r;
                const reach = 15 * seen.coherence;
                const hand = `M${cx} ${cy}l${reach * Math.cos(seen.phase)} ${-reach * Math.sin(seen.phase)}`;
                out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`,
                    seen.one > 0.995 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${FILL.mix}"/>` : seen.one > 0.005 ? `<path d="M${cx - half} ${cy + up * r}A${r} ${r} 0 ${seen.one > 0.5 ? 1 : 0} 0 ${cx + half} ${cy + up * r}Z" fill="${FILL.mix}"/>` : "",
                    `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="#17191c" stroke-width="1.6"/>`,
                    seen.coherence > 0.01 ? `<path d="${hand}" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="${hand}" stroke="#17191c" stroke-width="3" stroke-linecap="round"/>` : "");
            });
            continue;
        }
        if (o.power) out.push(text(cx, y(hi) + 30, `^ ${pretty(o.power)}`, 'text-anchor="middle" font-size="10" fill="#50565e"'));
        if (o.wires.length === 1) {
            out.push(tile(cx, y(lo), label, family, angles));
            continue;
        }
        out.push(`<path d="M${cx} ${y(lo)}V${y(hi)}" stroke="${ink}" stroke-width="2.4"/>`);
        o.wires.forEach((w, i) => {
            const dot = `<circle cx="${cx}" cy="${y(w)}" r="6.5" fill="${ink}"/>`;
            if (i < controls || (!o.power && ["Z", "P"].includes(o.gate))) out.push(dot);
            else if (family === "pair") out.push(`<rect x="${cx - 13}" y="${y(w) - 13}" width="26" height="26" rx="5" fill="${ink}"/>`, text(cx, y(w) + 5, o.gate === "RXX" ? "X" : "Z", 'text-anchor="middle" font-size="14" font-weight="600" fill="#fff"'));
            else if (o.gate === "SWAP") out.push(`<path d="M${cx - 8} ${y(w) - 8}l16 16m0 -16l-16 16" stroke="${ink}" stroke-width="2.8"/>`);
            else if (o.gate === "X" && !o.power) out.push(`<circle cx="${cx}" cy="${y(w)}" r="14" fill="#fff" stroke="${ink}" stroke-width="2.4"/><path d="M${cx - 14} ${y(w)}h28M${cx} ${y(w) - 14}v28" stroke="${ink}" stroke-width="2.4"/>`);
            else out.push(tile(cx, y(w), label, family, angles));
        });
        if (angles && ((o.gate === "P" && !o.power) || family === "pair")) out.push(text(cx + 9, y(labelRow(o)) + 4, angles, `font-size="13" font-weight="600" fill="${ink}"`));
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" font-family="Helvetica, Arial, sans-serif"><rect width="${width}" height="${height}" fill="#fff"/>${out.join("")}</svg>`;
}
