import { pretty } from "../../lib/power";
import { tileAngle, GATES, labelRow, type Family, type GateId, type Op } from "../../lib/composer";

export const CELL_W = 60;
export const CELL_H = 60;

const TONE: Record<Family, string> = {
    mix: "bg-action text-on-action",
    flip: "bg-ink text-bg",
    phase: "bg-phase text-on-action",
    pair: "bg-pair text-on-action",
    tool: "border-[1.5px] border-ink bg-surface text-ink",
};
const INK: Record<Family, string> = { mix: "var(--action)", flip: "var(--ink)", phase: "var(--phase)", pair: "var(--pair)", tool: "var(--ink)" };

const paramText = (op: Pick<Op, "gate" | "params">) =>
    !op.params ? null : op.gate === "DELAY" ? `${op.params[0]}µs` : op.params.length > 1 ? null : tileAngle(op.params[0]);

/** A short power goes up beside the name, X^t. A longer one gets the line below, or stands as f(t) */
const powerText = (op: Pick<Op, "power" | "params">) => {
    if (!op.power) return { up: "", below: null };
    const text = pretty(op.power);
    return text.length < 4 ? { up: text, below: null } : text.length < 8 && !op.params ? { up: "", below: text } : { up: "f(t)", below: null };
};

function Icon({ gate }: { gate: GateId }) {
    if (gate === "M") {
        return (
            <svg viewBox="0 0 32 32" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                <path d="M5 22a11 11 0 0 1 22 0M16 22l7-12" />
            </svg>
        );
    }
    if (gate === "BARRIER") {
        return <svg viewBox="0 0 32 32" className="size-7" stroke="currentColor" strokeWidth="2.6" strokeDasharray="5 4" aria-hidden="true"><path d="M16 3v26" /></svg>;
    }
    if (gate === "DISC") {
        return (
            <svg viewBox="-16 -16 32 32" className="size-8" fill="none" aria-hidden="true">
                <path d="M-12.5 0A12.5 12.5 0 0 0 12.5 0Z" fill="var(--action)" />
                <circle r="12.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M0 0L7.8 -7.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
        );
    }
    return GATES[gate].label;
}

/** The square a gate wears in the palette, under the pointer and on its wire. */
export function Tile({ gate, params, power, className = "" }: { gate: GateId; params?: number[]; power?: string; className?: string }) {
    const { label, family } = GATES[gate];
    const { up, below } = powerText({ power, params });
    const text = paramText({ gate, params }) ?? below;
    const size = label.length > 4 ? "text-[0.7rem]" : label.length > 3 ? "text-xs" : label.length > 2 ? "text-sm" : "text-base";
    return (
        <span className={`flex size-11 flex-col items-center justify-center rounded-lg font-semibold leading-none ${size} ${TONE[family]} ${className}`}>
            {up ? <span className="flex items-start whitespace-nowrap"><Icon gate={gate} /><span className="-mt-1 ml-px font-serif text-xs italic">{up}</span></span> : <Icon gate={gate} />}
            {text && <span className={`mt-1 whitespace-nowrap font-medium ${below ? "text-[0.65rem]" : "text-xs"}`}>{text}</span>}
        </span>
    );
}

/** The control as it sits in the palette: the dot it draws on a wire */
export function ControlTile({ className = "" }: { className?: string }) {
    return (
        <span className={`flex size-11 items-center justify-center rounded-lg ${TONE.tool} ${className}`}>
            <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true"><circle cx="16" cy="16" r="6.5" fill="currentColor" /></svg>
        </span>
    );
}

/** An operation as drawn on the circuit: a tile, or symbols joined by a line. */
export function OpFigure({ op }: { op: Op }) {
    const { family, label } = GATES[op.gate];
    const { controls = 0 } = op;
    const lo = Math.min(...op.wires);
    const span = Math.max(...op.wires) - lo;
    const height = (span + 1) * CELL_H;
    const mid = CELL_W / 2;

    if (op.gate === "BARRIER") {
        return (
            <svg width={CELL_W} height={height} aria-hidden="true">
                <rect x={mid - 7} y="4" width="14" height={height - 8} rx="4" fill="var(--ink)" fillOpacity="0.07" />
                <path d={`M${mid} 4V${height - 4}`} stroke="var(--ink)" strokeWidth="2" strokeDasharray="6 5" />
            </svg>
        );
    }
    if (op.wires.length === 1) return <Tile gate={op.gate} params={op.params} power={op.power} />;

    const y = (w: number) => (w - lo) * CELL_H + CELL_H / 2;
    const ink = INK[family];
    const targets = op.wires.slice(controls);
    const { up, below } = powerText(op);
    const text = paramText(op) ?? below;
    const tag = (at: number, content: string) => (
        <g>
            <rect x={mid - 21} y={at - 12} width="42" height="24" rx="3" fill={ink} stroke="var(--surface)" strokeWidth="1.5" />
            <text x={mid} y={at + 4.5} textAnchor="middle" fontSize="13" fontWeight="600" fill={family === "flip" ? "var(--bg)" : "var(--on-action)"} stroke="none">{content}</text>
        </g>
    );
    const target = (w: number) => {
        if (op.gate === "SWAP") return <path key={w} d={`M${mid - 8} ${y(w) - 8}l16 16m0 -16l-16 16`} strokeLinecap="round" strokeWidth="3" />;
        if (op.gate === "X" && !op.power) {
            return (
                <g key={w}>
                    <circle cx={mid} cy={y(w)} r="15" fill="var(--surface)" />
                    <path d={`M${mid - 15} ${y(w)}h30M${mid} ${y(w) - 15}v30`} />
                </g>
            );
        }
        // Neither qubit controls the other, so both ends wear the same letter instead of a control's dot
        if (family === "pair") {
            return (
                <g key={w} stroke="none">
                    <rect x={mid - 14} y={y(w) - 14} width="28" height="28" rx="6" fill={ink} />
                    <text x={mid} y={y(w) + 5.5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--on-action)">{op.gate === "RXX" ? "X" : "Z"}</text>
                </g>
            );
        }
        if (!op.power && (op.gate === "Z" || op.gate === "P")) return <circle key={w} cx={mid} cy={y(w)} r="7" fill={ink} />;
        return (
            <g key={w}>
                <rect x={mid - 20} y={y(w) - 20} width="40" height="40" rx="4" fill={ink} stroke="none" />
                <text x={mid} y={y(w) + (text ? 0 : 5.5)} textAnchor="middle" fontSize={label.length > 2 ? 13 : 15} fontWeight="600" fill={family === "flip" ? "var(--bg)" : "var(--on-action)"} stroke="none">{label}{up && <tspan dy="-6" fontSize="10" fontStyle="italic">{up}</tspan>}</text>
                {text && <text x={mid} y={y(w) + 14} textAnchor="middle" fontSize={below ? 10 : 12} fontWeight="500" fill={family === "flip" ? "var(--bg)" : "var(--on-action)"} stroke="none">{text}</text>}
            </g>
        );
    };

    return (
        <svg width={CELL_W} height={height} stroke={ink} strokeWidth="2.5" fill="none" aria-hidden="true">
            <path d={`M${mid} ${CELL_H / 2}V${height - CELL_H / 2}`} />
            {op.wires.slice(0, controls).map((w) => <circle key={w} cx={mid} cy={y(w)} r="7" fill={ink} />)}
            {targets.map(target)}
            {text && ((op.gate === "P" && !op.power) || family === "pair") && tag(CELL_H / 2 + (labelRow(op) - lo) * CELL_H, up ? `${text} ${up}` : text)}
        </svg>
    );
}
