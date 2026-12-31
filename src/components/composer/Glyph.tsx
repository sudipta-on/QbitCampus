import Root from "../common/Root";
import { pretty } from "../../lib/power";
import { CONTROL, ENDS, GATES, IF, kindOf, labelRow, pieceOf, tileAngle, type Family, type GateId, type Op, type Piece } from "../../lib/composer";

export const CELL_W = 60;
export const CELL_H = 60;

const TONE: Record<Family, string> = {
    had: "bg-gate-h text-gate-h-on",
    flip: "bg-gate-x text-gate-x-on",
    phase: "bg-gate-p text-gate-p-on",
    mix: "bg-gate-q text-gate-q-on",
    tool: "bg-gate-m text-gate-m-on",
};
const HUE: Record<Family, string> = { had: "h", flip: "x", phase: "p", mix: "q", tool: "m" };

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
                <circle r="12.5" fill="#fff" />
                <path d="M-12.5 0A12.5 12.5 0 0 0 12.5 0Z" fill="#0b57d0" />
                <circle r="12.5" stroke="currentColor" strokeWidth="1.6" />
                <path d="M0 0L7.8 -7.8" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
            </svg>
        );
    }
    if (gate === "SWAP" || gate === "ISWAP") return <Symbol><path d={`M16 7v18${cross(7)}${cross(25)}`} strokeWidth="2.6" />{gate === "ISWAP" && <><circle cx="16" cy="7" r="5.6" /><circle cx="16" cy="25" r="5.6" /></>}</Symbol>;
    if (gate === "SX" || gate === "SXDG") return <Root dagger={gate === "SXDG"} className="h-[1.45rem]" />;
    return GATES[gate].label;
}

const cross = (y: number, x = 16) => `M${x - 4} ${y - 4}l8 8m0 -8l-8 8`;
const Symbol = ({ children }: { children: React.ReactNode }) => <svg viewBox="0 0 32 32" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{children}</svg>;
const dot = (y: number) => <circle cx="16" cy={y} r="2.6" fill="currentColor" />;
const plus = (y: number) => <><circle cx="16" cy={y} r="6" /><path d={`M10 ${y}h12M16 ${y - 6}v12`} /></>;
/** Joined gates in the palette look as they do on the circuit, where that fits */
const JOINED: Partial<Record<Piece, React.ReactNode>> = {
    CX: <Symbol><path d="M16 6v10" />{dot(6)}{plus(22)}</Symbol>,
    CCX: <Symbol><path d="M16 4v14" />{dot(4)}{dot(11)}{plus(23)}</Symbol>,
};
/** Any tile of the palette, in the colour of its kind */
export function PieceTile({ id, className = "" }: { id: Piece; className?: string }) {
    if (id === CONTROL) return <ControlTile className={className} />;
    if (id === IF) return <span className={`flex size-11 items-center justify-center rounded-lg font-mono text-base font-semibold ${TONE.tool} ${className}`}>if</span>;
    const { gate, controls, power } = pieceOf(id);
    if (!controls) return <Tile gate={gate} power={power} className={className} />;
    return <span className={`flex size-11 items-center justify-center rounded-lg ${TONE[kindOf({ gate, power })]} ${className}`}>{JOINED[id]}</span>;
}

/** The square a gate wears in the palette, under the pointer and on its wire. */
export function Tile({ gate, params, power, className = "" }: { gate: GateId; params?: number[]; power?: string; className?: string }) {
    const { label } = GATES[gate];
    const family = kindOf({ gate, power });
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
    const { label } = GATES[op.gate];
    const { controls = 0 } = op;
    const hue = HUE[kindOf(op)];
    const ends = ENDS[op.gate];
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
    const [ink, on, line] = [`var(--gate-${hue})`, `var(--gate-${hue}-on)`, `var(--gate-${hue}-line, var(--gate-${hue}))`];
    const targets = op.wires.slice(controls);
    const { up, below } = powerText(op);
    const text = paramText(op) ?? below;
    const tag = (at: number, content: string) => (
        <g>
            <rect x={mid - 21} y={at - 12} width="42" height="24" rx="3" fill={ink} stroke="var(--surface)" strokeWidth="1.5" />
            <text x={mid} y={at + 4.5} textAnchor="middle" fontSize="13" fontWeight="600" fill={on} stroke="none">{content}</text>
        </g>
    );
    const target = (w: number) => {
        if (op.gate === "SWAP" || op.gate === "ISWAP") {
            const small = op.gate === "ISWAP" ? 6 : 8;
            return (
                <g key={w} strokeLinecap="round" strokeWidth="3">
                    {op.gate === "ISWAP" && <circle cx={mid} cy={y(w)} r="13" fill="var(--surface)" strokeWidth="2.5" />}
                    <path d={`M${mid - small} ${y(w) - small}l${2 * small} ${2 * small}m0 ${-2 * small}l${-2 * small} ${2 * small}`} />
                </g>
            );
        }
        if (op.gate === "X" && !op.power) {
            return (
                <g key={w}>
                    <circle cx={mid} cy={y(w)} r="16" fill={ink} stroke="none" />
                    <path d={`M${mid - 9} ${y(w)}h18M${mid} ${y(w) - 9}v18`} stroke={on} strokeLinecap="round" />
                </g>
            );
        }
        // Neither qubit controls the other, so both ends wear the same letter instead of a control's dot
        if (ends) {
            return (
                <g key={w} stroke="none">
                    <rect x={mid - 14} y={y(w) - 14} width="28" height="28" rx="6" fill={ink} />
                    <text x={mid} y={y(w) + 5.5} textAnchor="middle" fontSize="15" fontWeight="600" fill={on}>{ends[targets.indexOf(w)]}</text>
                </g>
            );
        }
        if (!op.power && (op.gate === "Z" || op.gate === "P")) return <circle key={w} cx={mid} cy={y(w)} r="7" fill={line} />;
        return (
            <g key={w}>
                <rect x={mid - 20} y={y(w) - 20} width="40" height="40" rx="4" fill={ink} stroke="none" />
                {op.gate === "SX" || op.gate === "SXDG" ? <g color={on}><Root dagger={op.gate === "SXDG"} x={mid - 17} y={y(w) - (text || up ? 18 : 12)} width={34} height={24} />{up && <text x={mid + 13} y={y(w) + 14} textAnchor="middle" fontSize="11" fontStyle="italic" fill={on} stroke="none">{up}</text>}</g>
                    : <text x={mid} y={y(w) + (text ? 0 : 5.5)} textAnchor="middle" fontSize={label.length > 2 ? 13 : 15} fontWeight="600" fill={on} stroke="none">{label}{up && <tspan dy="-6" fontSize="10" fontStyle="italic">{up}</tspan>}</text>}
                {text && <text x={mid} y={y(w) + 14} textAnchor="middle" fontSize={below ? 10 : 12} fontWeight="500" fill={on} stroke="none">{text}</text>}
            </g>
        );
    };

    return (
        <svg width={CELL_W} height={height} stroke={line} strokeWidth="2.5" fill="none" aria-hidden="true">
            <path d={`M${mid} ${CELL_H / 2}V${height - CELL_H / 2}`} />
            {op.wires.slice(0, controls).map((w) => <circle key={w} cx={mid} cy={y(w)} r="7" fill={line} />)}
            {targets.map(target)}
            {text && ((op.gate === "P" && !op.power) || ends) && tag(CELL_H / 2 + (labelRow(op) - lo) * CELL_H, up ? `${text} ${up}` : text)}
        </svg>
    );
}
