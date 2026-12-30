interface Props {
    name: string;
    /** The side of the panel that is pulled. The panel is this handle's parent, and must be positioned */
    edge: "top" | "left" | "right";
    value: number;
    min: number;
    max: number;
    onSize: (px: number) => void;
    onReset: () => void;
}
const GROW = { top: "ArrowUp", left: "ArrowLeft", right: "ArrowRight" };
const SHRINK = { top: "ArrowDown", left: "ArrowRight", right: "ArrowLeft" };
const PLACE = { top: "inset-x-0 -top-1.5 h-3 cursor-row-resize", left: "inset-y-0 -left-1.5 w-3 cursor-col-resize", right: "inset-y-0 -right-1.5 w-3 cursor-col-resize" };

/** A panel's edge: drag it, use the arrow keys, or double-click for the usual size. */
export default function Resizer({ name, edge, value, min, max, onSize, onReset }: Props) {
    const set = (px: number) => onSize(Math.round(Math.max(min, Math.min(max, px))));
    const drag = (e: React.PointerEvent) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const box = e.currentTarget.parentElement!.getBoundingClientRect();
        set(edge === "top" ? box.bottom - e.clientY : edge === "left" ? box.right - e.clientX : e.clientX - box.left);
    };
    return (
        <div
            role="separator" aria-orientation={edge === "top" ? "horizontal" : "vertical"} aria-label={`Resize ${name}`} title="Drag to resize, double-click to reset"
            aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} tabIndex={0}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} onDoubleClick={onReset}
            onKeyDown={(e) => { const by = e.key === GROW[edge] ? 24 : e.key === SHRINK[edge] ? -24 : 0; if (by) { e.preventDefault(); set(value + by); } }}
            className={`group absolute z-30 !border-0 hidden touch-none select-none items-center justify-center outline-none lg:flex ${PLACE[edge]}`}
        >
            <span className={`rounded-full bg-wire transition-[width,height,background-color] duration-200 group-hover:bg-action group-focus-visible:bg-action group-active:bg-action ${edge === "top" ? "h-1 w-12 group-hover:w-20 group-focus-visible:w-20" : "h-12 w-1 group-hover:h-20 group-focus-visible:h-20"}`} />
        </div>
    );
}
