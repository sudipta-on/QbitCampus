import { useState } from "react";
import { heavyHex } from "../../lib/lattice";

const { qubits, links } = heavyHex;
const at = (i: number) => ({ x: qubits[i].col * 10, y: qubits[i].row * 10 });
const neighbours = (i: number) => links.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []));

/** Heron's qubit map. Point at a qubit to see which others it can talk to. */
export default function ChipMap() {
    const [active, setActive] = useState(67);
    const near = neighbours(active);

    const follow = (e: React.PointerEvent<SVGSVGElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - box.left) / box.width) * 162 - 6;
        const y = ((e.clientY - box.top) / box.height) * 152 - 6;
        let best = active;
        let distance = Infinity;
        qubits.forEach((q, i) => {
            const d = Math.hypot(q.col * 10 - x, q.row * 10 - y);
            if (d < distance) [best, distance] = [i, d];
        });
        setActive(best);
    };

    return (
        <figure>
            <svg viewBox="-6 -6 162 152" className="w-full" onPointerMove={follow} onPointerDown={follow} role="img" aria-label="Map of the 156 qubits on an IBM Heron chip and the links between them">
                {links.map(([a, b]) => {
                    const hot = a === active || b === active;
                    return <line key={`${a}-${b}`} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} stroke={hot ? "var(--excited)" : "var(--wire)"} strokeWidth={hot ? 2 : 1} />;
                })}
                {qubits.map((_, i) => (
                    <circle
                        key={i} cx={at(i).x} cy={at(i).y} r={i === active ? 4.2 : near.includes(i) ? 3.4 : 2.5}
                        fill={near.includes(i) ? "var(--excited)" : i === active ? "var(--ink)" : "var(--action)"}
                    />
                ))}
            </svg>
            <figcaption className="mt-4 text-base tabular-nums text-muted">
                Qubit {active} links directly to {near.length === 1 ? "one other" : `${near.length} others`}: {near.join(", ")}
            </figcaption>
        </figure>
    );
}
