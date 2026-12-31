/** What each tool does, as a small moving picture. It runs while its tile is pointed at (globals.css, .tool-art). */
const ART: Record<string, React.ReactNode> = {
    "/playground/bloch-sphere": (
        <>
            <circle cx="48" cy="31" r="24" fill="var(--surface)" stroke="var(--wire)" />
            <path d="M24 31a24 7.5 0 0 0 48 0" stroke="var(--wire)" />
            <path d="M24 31a24 7.5 0 0 1 48 0M48 7v48" stroke="var(--wire)" strokeDasharray="2 3" />
            <g className="art-arrow"><path d="M48 31V12" stroke="var(--action)" strokeWidth="3" strokeLinecap="round" /><path d="M43 15l5-9 5 9z" fill="var(--action)" /></g>
            <circle cx="48" cy="31" r="2.5" fill="var(--ink)" />
        </>
    ),
    "/playground/bb84": (
        <>
            <path d="M8 31H88" stroke="var(--wire)" strokeDasharray="2 3" />
            {[[32, 45], [66, 0]].map(([x, turn]) => <g key={x}><ellipse cx={x} cy="31" rx="7" ry="19" fill="var(--surface)" stroke="var(--action)" strokeWidth="2" /><path transform={`rotate(${turn} ${x} 31)`} d={`M${x} 17V45`} stroke="var(--action)" strokeWidth="2.5" strokeLinecap="round" /></g>)}
            <circle className="art-photon" cx="10" cy="31" r="5" fill="var(--excited)" stroke="var(--surface)" strokeWidth="1.5" />
        </>
    ),
    "/playground/qft": (
        <>
            <path d="M8 22H88" stroke="var(--wire)" />
            <path d="M8 22C12 6 18 6 22 22S32 38 36 22 46 6 50 22 60 38 64 22 74 6 78 22L82 32" stroke="var(--action)" strokeWidth="2.5" strokeLinecap="round" />
            {[0, 1, 2, 3, 4, 5].map((k) => <path key={k} d={`M${23 + k * 10} 56V${k === 3 ? 41 : 53}`} stroke={k === 3 ? "var(--action)" : "var(--wire)"} strokeWidth="6" />)}
            <circle className="art-photon" cx="10" cy="22" r="4.5" fill="var(--excited)" stroke="var(--surface)" strokeWidth="1.5" />
        </>
    ),
    "/playground/shor": (
        <>
            <path className="art-shackle" d="M38 28V18a10 10 0 0 1 20 0v10" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
            <circle cx="48" cy="38" r="19" fill="var(--surface)" stroke="var(--wire)" strokeWidth="1.5" />
            <path d="M52 24L59 28 60 43 38 48Z" stroke="var(--action)" strokeWidth="2" strokeLinejoin="round" />
            {[[52, 24], [59, 28], [60, 43], [38, 48]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="3" fill="var(--action)" />)}
        </>
    ),
};

export default function ToolArt({ path, className = "" }: { path: string; className?: string }) {
    return <svg viewBox="0 0 96 62" fill="none" aria-hidden="true" className={`tool-art ${className}`}>{ART[path]}</svg>;
}
