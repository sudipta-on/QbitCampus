import { Camera, Grid3x3, RotateCcw, Snowflake, Sparkles } from "lucide-react";
import { fillGrid, flash, NEED, sort, startLoading, tale, toggleCool, toggleHold, useLoad } from "./loading";

export function LoadStory() {
    return <p role="status" className="absolute inset-x-3 top-3 z-10 mx-auto w-fit max-w-md rounded-2xl bg-ink px-4 py-2.5 text-center text-base text-bg">{tale(useLoad())}</p>;
}

const key = "flex h-11 items-center gap-2 rounded-xl px-3 text-left text-base font-medium transition-colors disabled:opacity-45";
const next = "outline-2 outline-offset-1 outline-action";

/** Gather atoms, hold them, thin them out, then sort them by hand or let the machine do it */
export function LoadControls() {
    const load = useLoad();
    const { stage, cool, hold, ready, count, filled, busy } = load;
    const short = stage === "sorting" && count < NEED;
    const lamp = (on: boolean) => <span aria-hidden="true" className={`ml-auto size-2.5 shrink-0 rounded-full ${on ? "bg-action" : "bg-wire"}`} />;
    const tone = (on: boolean) => (on ? "bg-tint text-action" : "bg-sunken enabled:hover:bg-line");
    return (
        <div className="w-full rounded-2xl bg-surface p-2 shadow-sm">
            {stage !== "full" && (
                <div role="group" aria-label="Loading the grid" className="mb-1.5 grid grid-cols-2 gap-1.5 xl:grid-cols-4">
                    <button role="switch" aria-checked={cool} aria-label="Cooling light" disabled={stage !== "loading"} onClick={toggleCool} className={`${key} ${tone(cool)} ${stage === "loading" && !cool ? next : ""}`}><Snowflake size={17} aria-hidden="true" className="shrink-0" /> Cooling {lamp(cool)}</button>
                    <button role="switch" aria-checked={hold} onClick={toggleHold} className={`${key} ${tone(hold)} ${stage === "loading" && ready && !hold ? next : ""}`}><Grid3x3 size={17} aria-hidden="true" className="shrink-0" /> Tweezers {lamp(hold)}</button>
                    <button disabled={stage !== "loading" || !hold || !ready} onClick={flash} className={`${key} ${tone(false)} ${stage === "loading" && hold && ready ? next : ""}`}><Camera size={17} aria-hidden="true" className="shrink-0" /> Flash</button>
                    <button disabled={stage !== "sorting" || short || busy || filled === NEED} onClick={sort} className={`${key} ${tone(false)}`}><Sparkles size={17} aria-hidden="true" className="shrink-0" /> Sort for me</button>
                </div>
            )}
            <div className="flex items-center justify-between gap-3 pl-2">
                <span className="text-base tabular-nums text-muted">{stage === "sorting" ? <><b className="font-semibold text-ink">{filled}</b> of {NEED} in the block</> : stage === "full" ? "All spots filled" : `${count} spots taken`}</span>
                {stage === "full" || short || (stage === "sorting" && filled === NEED)
                    ? <button onClick={startLoading} className="btn btn-primary !min-h-11 !px-4 text-base">{stage === "full" ? "Fill it yourself" : "Load again"}</button>
                    : <button onClick={fillGrid} className="btn btn-quiet !min-h-11 !px-4 text-base"><RotateCcw size={16} aria-hidden="true" /> Full grid</button>}
            </div>
        </div>
    );
}
