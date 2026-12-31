/** √X drawn as one sign, its roof covering the X. In a font the root and the letter don’t join */
export default function Root({ dagger, ...size }: { dagger?: boolean } & Pick<React.SVGProps<SVGSVGElement>, "x" | "y" | "width" | "height" | "className">) {
    return (
        <svg viewBox={dagger ? "0 0 40 28" : "0 0 32 28"} fill="none" stroke="none" aria-hidden="true" {...size}>
            <path d="M1.5 15.5l3.6-1.9 5 11L15.2 3.5H30.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M17.8 10l9.4 14M27.2 10l-9.4 14" stroke="currentColor" strokeWidth="2.7" />
            {dagger && <path d="M36 2.5v12M32.6 6.2h6.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        </svg>
    );
}
