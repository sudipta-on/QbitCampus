/**
 * The arrow on anything that takes you somewhere: straight on for a page of this site, up and out for another site.
 * When its link is pointed at, the arrow leaves and the next one follows it in.
 */
export default function GoArrow({ out = false, round = false, size = 20, className = "" }: { out?: boolean; round?: boolean; size?: number; className?: string }) {
    const arrow = (
        <span className={`go ${out ? "go-out" : ""} ${round ? "" : className}`} style={{ width: size, height: size }} aria-hidden="true">
            {[0, 1].map((i) => (
                <svg key={i} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={round || size > 20 ? 1.75 : 2}>
                    <path d={out ? "M5.5 18.5L18 6M8 5.75H18.25V16" : "M2.5 12H20.5M14 5.25L20.75 12L14 18.75"} />
                </svg>
            ))}
        </span>
    );
    return round ? <span className={`go-round ${className}`}>{arrow}</span> : arrow;
}
