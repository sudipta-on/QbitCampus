/** One small drawing per part of the trapped-ion, neutral-atom and photonic machines. They hold still when less motion is asked for. */
const [A, P, E, W, I, S, M] = ["var(--action)", "var(--phase)", "var(--excited)", "var(--wire)", "var(--ink)", "var(--surface)", "var(--muted)"];
const text = (x: number, y: number, s: string, anchor: "start" | "middle" | "end" = "middle") => <text x={x} y={y} textAnchor={anchor} fontSize="13" fill={M}>{s}</text>;
const Move = ({ by, dur, on }: { by: string; dur: number; on: boolean }) => (on ? <animateTransform attributeName="transform" type="translate" values={by} dur={`${dur}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1" /> : null);
const Fade = ({ values, dur, on, attr = "opacity" }: { values: string; dur: number; on: boolean; attr?: string }) => (on ? <animate attributeName={attr} values={values} dur={`${dur}s`} repeatCount="indefinite" /> : null);

const ART: Record<string, (go: boolean) => React.ReactNode> = {
    trap: (go) => <>
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x={40 + i * 41} y="78" width="34" height="16" rx="2" fill={E} />)}
        <g><Move on={go} by="-82 0;82 0;-82 0" dur={5} /><path d="M140 26Q180 78 220 26" stroke={P} strokeWidth="2.5" /><circle cx="180" cy="42" r="8" fill={A} /></g>
        {text(180, 118, "The voltages make a dip that can travel")}
    </>,
    lasers: (go) => <>
        {[120, 240].map((x) => <g key={x}><path d={`M${x} 8V54`} stroke={P} strokeWidth="6" strokeLinecap="round"><Fade on={go} values=".25;1;1;.25" dur={2.4} /></path><circle cx={x} cy="66" r="11" fill={E} /></g>)}
        {[160, 200].map((x) => <circle key={x} cx={x} cy="66" r="9" fill={A} />)}
        <path d="M120 84Q180 112 240 84" stroke={E} strokeWidth="3"><Fade on={go} values="0;0;1;1" dur={2.4} /></path>
        {text(180, 120, "Two lit ions end up linked")}
    </>,
    camera: (go) => <>
        {["1", "0", "1", "0"].map((b, i) => <g key={i}>{b === "1" && <circle cx={75 + i * 70} cy="44" r="26" fill={E} opacity=".35"><Fade on={go} values=".15;.5;.15" dur={1.8} /></circle>}<circle cx={75 + i * 70} cy="44" r="11" fill={b === "1" ? E : W} />{text(75 + i * 70, 92, b)}</g>)}
        {text(180, 118, "Glowing is 1, dark is 0")}
    </>,
    vacuum: (go) => <>
        <circle cx="180" cy="54" r="46" stroke={W} strokeWidth="5" /><circle cx="180" cy="54" r="8" fill={A} />
        {[[60, 30], [90, 74], [38, 66], [300, 28], [276, 72], [326, 60]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill={M}><Move on={go} by={`0 0;${i < 3 ? 14 : -14} ${i % 2 ? -8 : 8};0 0`} dur={1.4 + i * 0.2} /></circle>)}
        {text(180, 120, "Air outside, almost nothing within")}
    </>,
    cooling: (go) => <>
        {[[44, W], [31, P], [18, A]].map(([r, c]) => <path key={r} d={`M${180 - Number(r) * 2.2} 78V${54 - Number(r)}H${180 + Number(r) * 2.2}V78`} stroke={c as string} strokeWidth="4" strokeLinejoin="round" />)}
        <rect x="164" y="52" width="32" height="8" rx="2" fill={E} /><path d="M180 60V96" stroke={P} strokeWidth="8" />
        <path d="M180 66V92" stroke={S} strokeWidth="2.5" strokeDasharray="4 6">{go && <animate attributeName="stroke-dashoffset" values="10;0" dur=".9s" repeatCount="indefinite" />}</path>
        {text(290, 16, "Room", "start")}{text(262, 42, "40 K", "start")}{text(226, 66, "4 K", "start")}{text(180, 120, "Heat runs down and out")}
    </>,
    atoms: (go) => <>
        {Array.from({ length: 27 }, (_, i) => <circle key={i} cx={52 + (i % 9) * 32} cy={18 + Math.floor(i / 9) * 32} r="6" fill={i === 12 ? E : A} />)}
        <path d="M148 50m-13 0a13 13 0 1 0 26 0a13 13 0 1 0-26 0" stroke={E} strokeWidth="2.5"><Fade on={go} values="1;.2;1" dur={2} /></path>
        {text(180, 118, "One atom, one qubit, all alike")}
    </>,
    tweezers: (go) => <g><g><Move on={go} by="-60 0;60 0;-60 0" dur={4} /><path d="M150 4Q178 50 150 98H210Q182 50 210 4Z" fill={P} fillOpacity=".3" /><circle cx="180" cy="51" r="8" fill={A} /></g>{text(180, 120, "Where the light goes, the atom goes")}</g>,
    rydberg: (go) => <>
        <circle cx="150" cy="52" r="44" fill={E} fillOpacity=".28" stroke={E} strokeWidth="2">{go && <animate attributeName="r" values="9;44;44;9" dur="3s" repeatCount="indefinite" />}</circle>
        <circle cx="150" cy="52" r="8" fill={E} /><circle cx="182" cy="52" r="8" fill={A} />{text(212, 57, "blocked", "start")}
        {text(180, 118, "One swells, so its neighbour can’t")}
    </>,
    optics: () => <>
        <path d="M20 52H90" stroke={P} strokeWidth="9" /><rect x="90" y="16" width="16" height="72" fill={I} />{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="93" y={20 + i * 11.4} width="10" height="7" fill={i % 2 ? A : W} />)}
        {[-28, 0, 28].map((y) => <path key={y} d={`M106 52L196 ${52 + y}L308 ${52 - y * 0.9}`} stroke={P} strokeWidth="2.5" />)}<ellipse cx="196" cy="52" rx="10" ry="42" fill={A} fillOpacity=".3" stroke={A} strokeWidth="2" />
        {[-25, 0, 25].map((y) => <circle key={y} cx="312" cy={52 + y} r="6" fill={A} />)}{text(98, 118, "Shaper")}{text(196, 118, "Lens")}{text(312, 118, "Atoms")}
    </>,
    cell: () => <>
        <path d="M110 30l26-18H266l-26 18zM240 30l26-18V74l-26 18z" fill={A} fillOpacity=".12" stroke={W} strokeWidth="2" /><rect x="110" y="30" width="130" height="62" fill={A} fillOpacity=".12" stroke={W} strokeWidth="2" />
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={137 + (i % 4) * 25} cy={46 + Math.floor(i / 4) * 15} r="4" fill={A} />)}
        <path d="M30 61H110M322 61H250" stroke={P} strokeWidth="4" />{text(180, 118, "Light passes straight through the walls")}
    </>,
    source: (go) => <>
        <path d="M30 88H330" stroke={W} strokeWidth="5" /><circle cx="150" cy="50" r="33" stroke={P} strokeWidth="6" />
        <circle cx="150" cy="17" r="6" fill={P}>{go && <animateTransform attributeName="transform" type="rotate" from="0 150 50" to="360 150 50" dur="1.6s" repeatCount="indefinite" />}</circle>
        {[240, 272].map((x) => <circle key={x} cx={x} cy="88" r="8" fill={E}><Fade on={go} values="0;0;1;1" dur={3.2} /></circle>)}{text(180, 120, "Photons are born in pairs")}
    </>,
    guides: (go) => <>
        <path d="M20 24H110C140 24 140 48 170 48H190C220 48 220 24 250 24H340M20 84H110C140 84 140 60 170 60H190C220 60 220 84 250 84H340" stroke={W} strokeWidth="6" />
        <circle r="8" cx={go ? 0 : 60} cy={go ? 0 : 24} fill={E}>{go && <animateMotion dur="2.6s" repeatCount="indefinite" path="M20 24H110C140 24 140 48 170 48" keyPoints="0;1;1" keyTimes="0;.5;1" calcMode="linear" />}<Fade on={go} values="1;1;0;0" dur={2.6} /></circle>
        {[24, 84].map((y) => <circle key={y} r="8" cx={300} cy={y} fill={E} opacity=".5"><Fade on={go} values="0;0;0;.55;.55" dur={2.6} /></circle>)}{text(180, 118, "One photon, both paths at once")}
    </>,
    shifter: (go) => <>
        {[30, 76].map((y, k) => <g key={y}><path d={`M20 ${y}${Array.from({ length: 160 }, (_, i) => `L${20 + i * 2} ${(y - 11 * Math.sin(i / 5 - (k && i > 70 ? Math.min(1, (i - 70) / 20) * Math.PI : 0))).toFixed(1)}`).join("")}`} stroke={k ? P : A} strokeWidth="3" /></g>)}
        <rect x="158" y="56" width="44" height="40" rx="4" fill={E} fillOpacity=".55"><Fade on={go} attr="fill-opacity" values=".25;.75;.25" dur={2} /></rect>{text(180, 118, "The pad holds the lower wave back")}
    </>,
    detector: (go) => <>
        <path d="M60 80V24H92V72H124V24H156V72H188V24H220V80" stroke={A} strokeWidth="6" strokeLinejoin="round" />
        <circle cx="140" cy="24" r="9" fill={E}><Fade on={go} values="0;1;0;0" dur={2} /></circle><path d="M244 70H266L274 24L286 70H336" stroke={P} strokeWidth="3" strokeLinejoin="round"><Fade on={go} values=".2;1;.5;.2" dur={2} /></path>
        {text(140, 116, "One photon in")}{text(290, 116, "a click out")}
    </>,
    fibre: (go) => <>
        <rect x="30" y="34" width="70" height="44" rx="5" fill={A} /><rect x="260" y="34" width="70" height="44" rx="5" fill={A} />
        <path d="M100 56C140 56 130 14 165 14S200 92 180 92S150 14 195 14S220 56 260 56" stroke={E} strokeWidth="4" />
        {go && <circle r="6" fill={I}><animateMotion dur="2.6s" repeatCount="indefinite" path="M100 56C140 56 130 14 165 14S200 92 180 92S150 14 195 14S220 56 260 56" /></circle>}{text(180, 118, "Two chips, one computer")}
    </>,
};
export default function TechArt({ id, still }: { id: string; still: boolean }) {
    return <svg viewBox="0 0 360 126" fill="none" className="w-full" aria-hidden="true">{ART[id]?.(!still)}</svg>;
}
