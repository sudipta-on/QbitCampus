import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { angleOf, matches, wrong, type Basis, type Bit, type Outcome, type Round } from "../../lib/bb84";
import type { Part } from "./flight";

export function BasisMark({ basis, size = 16 }: { basis: Basis; size?: number }) {
    return <svg viewBox="0 0 16 16" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" role="img" aria-label={basis === "+" ? "plus basis" : "cross basis"}><path d={basis === "+" ? "M8 2V14M2 8H14" : "M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5"} /></svg>;
}
/** How the light swings: a line with a head at both ends */
function Swing({ bit, basis }: { bit: Bit; basis: Basis }) {
    return <svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={`${angleOf(bit, basis)} degrees`}><path transform={`rotate(${-angleOf(bit, basis)} 10 10)`} d="M2 10H18M5 7L2 10L5 13M15 7L18 10L15 13" /></svg>;
}
export const BitMark = ({ bit }: { bit: Bit }) => <span className={`font-semibold tabular-nums ${bit ? "text-excited-ink" : "text-action"}`}>{bit}</span>;

const ORDER: Part[] = ["ready", "flying", "eve", "onward", "split", "click"];
interface Props { rounds: Round[]; live: Round | null; part: Part; step: number; result: Outcome; className?: string }

/** The notebook of the experiment, one column a photon. It keeps only the columns still in play at each step. */
export default function Log({ rounds, live, part, step, result, className = "" }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const [fit, setFit] = useState(12);
    const [back, setBack] = useState(0); // pages back from the newest
    useEffect(() => {
        const watch = new ResizeObserver(([e]) => setFit(Math.max(4, Math.floor((e.contentRect.width - 112) / 34))));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);

    const pool = step < 2 ? (live ? [...rounds, live] : rounds) : step === 2 ? result.kept : result.rest;
    const pages = Math.max(1, Math.ceil(pool.length / fit));
    const page = Math.min(back, pages - 1);
    const end = pool.length - page * fit;
    const shown = pool.slice(Math.max(0, end - fit), end);
    const tapped = pool.some((r) => r.eve);
    /** The photon in flight fills its column in as it goes */
    const past = (r: Round, p: Part) => r !== live || ORDER.indexOf(part) >= ORDER.indexOf(p);

    const rows: [string, (r: Round) => React.ReactNode][] = step < 2 ? [
        ["Alice’s bit", (r) => <BitMark bit={r.bit} />],
        ["Her basis", (r) => <BasisMark basis={r.basis} />],
        ["Photon", (r) => past(r, "flying") && <Swing bit={r.bit} basis={r.basis} />],
        ...(tapped ? [["Eve sends", (r: Round) => r.eve && past(r, "eve") ? <span className="text-danger"><Swing bit={r.eve.bit} basis={r.eve.basis} /></span> : null] as [string, (r: Round) => React.ReactNode]] : []),
        ["Bob’s basis", (r) => past(r, "split") && <BasisMark basis={r.bobBasis} />],
        ["Bob’s bit", (r) => past(r, "click") && <BitMark bit={r.bobBit} />],
        ...(step === 1 ? [["Same basis", (r: Round) => (matches(r) ? <Check size={17} className="text-action" role="img" aria-label="yes" /> : <X size={16} className="text-muted" role="img" aria-label="no" />)] as [string, (r: Round) => React.ReactNode]] : []),
    ] : [
        ["Alice’s bit", (r) => <BitMark bit={r.bit} />],
        ["Bob’s bit", (r) => <BitMark bit={step > 2 ? r.bit : r.bobBit} />],
        step === 2
            ? ["Compared", (r) => (!result.shown.has(r.id) ? <span className="text-muted" role="img" aria-label="kept secret">–</span> : wrong(r) ? <X size={17} strokeWidth={2.6} className="text-danger" role="img" aria-label="different" /> : <Check size={17} className="text-action" role="img" aria-label="same" />)]
            : ["Corrected", (r) => (wrong(r) ? <Check size={17} className="text-action" role="img" aria-label="corrected" /> : null)],
    ];
    const arrow = "flex size-9 items-center justify-center rounded-md hover:bg-sunken disabled:opacity-30 max-lg:size-10";
    return (
        <section aria-label="Photon log" ref={box} className={`bg-surface px-4 pb-3 pt-1.5 md:px-6 ${className}`}>
            <div className="flex h-10 items-center">
                <h2 className="font-sans text-base font-semibold tracking-normal">{["Every photon", "Every photon", "Same basis", "The secret half", "The secret half"][step]}</h2>
                {pool.length > 0 && <span className="ml-auto text-sm tabular-nums text-muted">{(Math.max(0, end - fit) + 1).toLocaleString("en")} to {end.toLocaleString("en")} of {pool.length.toLocaleString("en")}</span>}
                {pages > 1 && <span className="ml-1 flex"><button className={arrow} aria-label="Earlier photons" disabled={page >= pages - 1} onClick={() => setBack(page + 1)}><ChevronLeft size={18} /></button><button className={arrow} aria-label="Later photons" disabled={!page} onClick={() => setBack(page - 1)}><ChevronRight size={18} /></button></span>}
            </div>
            <table className="border-separate border-spacing-0 text-base">
                <tbody>
                    {rows.map(([name, cell]) => (
                        <tr key={name}>
                            <th scope="row" className="h-7 w-28 min-w-28 text-left text-sm font-normal text-muted">{name}</th>
                            {shown.map((r) => (
                                <td key={r.id} className={`h-7 w-[34px] min-w-[34px] p-0 transition-opacity duration-300 ${step === 1 && !matches(r) ? "opacity-25" : ""} ${r === live ? "bg-tint/60" : ""} ${step === 2 && result.shown.has(r.id) ? "bg-sunken" : ""}`}><span className="flex items-center justify-center">{cell(r)}</span></td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            {!pool.length && <p className="absolute left-32 mt-[-6.5rem] max-w-64 text-base text-muted md:left-40">{step < 2 ? "Each photon adds a column here." : "Nothing left at this step yet."}</p>}
        </section>
    );
}
