import PlayCard from "../components/playground/PlayCard";
import { BlochArt, Bb84Art, QftArt, ShorArt } from "../components/playground/art";
import { CATALOGUE } from "../lib/catalogue";

/** The picture on each tool's card. A tool added to tools.json shows up without one until it has a picture here */
const ART: Record<string, (active: boolean) => React.ReactNode> = {
    "bloch-sphere": (active) => <BlochArt active={active} />,
    bb84: (active) => <Bb84Art active={active} />,
    qft: (active) => <QftArt active={active} />,
    shor: (active) => <ShorArt active={active} />,
};

export default function Playground() {
    return (
        <div className="page pb-16 pt-7 md:pb-24 md:pt-14">
            <h1 className="text-4xl md:text-6xl">Playground</h1>
            <p className="mt-3 max-w-lg text-lg text-muted">Quantum ideas you can see and touch.</p>
            <div className="mt-8 grid gap-4 md:mt-10 md:grid-cols-2 md:gap-6">
                {/* Two in a row. A tool left over at the end gets the whole row */}
                {CATALOGUE.map((t, i) => <PlayCard key={t.id} wide={i % 2 === 0 && i === CATALOGUE.length - 1} to={`/playground/${t.id}`} title={t.name} text={t.description} art={ART[t.id]} />)}
            </div>
        </div>
    );
}
