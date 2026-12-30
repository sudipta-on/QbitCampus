import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import NotFound from "./NotFound";
import { FILES, LEGAL, STORED, UPDATED } from "../content/legal";

/** Turns [words](address) into links, inside the site or out of it */
function Rich({ children }: { children: string }) {
    return children.split(/(\[[^\]]+\]\([^)]+\))/).map((part, i) => {
        const [, words, to] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part) ?? [];
        if (!to) return part;
        return to.startsWith("/") ? <Link key={i} to={to} className="text-link">{words}</Link> : <a key={i} href={to} target="_blank" rel="noopener noreferrer" className="text-link">{words}</a>;
    });
}

const saved = () => {
    try { return STORED.filter((s) => localStorage.getItem(s.key) !== null).map((s) => s.key); } catch { return []; }
};

const ROWS = [...STORED, { key: FILES, what: "Copies of this site’s pages and files", when: "As you visit, so they open faster and work offline" }];

/** Everything the site keeps in this browser, with a way to erase it */
function SavedData() {
    const [keys, setKeys] = useState(saved);
    const [asking, setAsking] = useState(false);
    const [done, setDone] = useState(false);
    useEffect(() => {
        if (!("caches" in window)) return;
        caches.has(FILES).then((has) => { if (has) setKeys((k) => [...k, FILES]); }, () => { /* storage blocked */ });
    }, []);
    const erase = () => {
        // The file copies start again on the next page load, as they do on a first visit
        if ("caches" in window) caches.delete(FILES).catch(() => { /* storage blocked */ });
        try { STORED.forEach((s) => localStorage.removeItem(s.key)); } catch { /* storage blocked, so nothing was kept */ }
        setKeys(saved());
        setAsking(false);
        setDone(true);
    };
    return (
        <section id="saved-data">
            <h2 className="text-2xl md:text-3xl">What is saved in your browser</h2>
            <ul className="mt-5 border-t">
                {ROWS.map((s) => (
                    <li key={s.key} className="grid gap-x-6 border-b py-3.5 sm:grid-cols-[1fr_auto]">
                        <span className="font-medium">{s.what}</span>
                        <span className={`sm:text-right ${keys.includes(s.key) ? "font-medium text-action" : "text-muted"}`}>{keys.includes(s.key) ? "Saved now" : "Not saved"}</span>
                        <span className="text-base text-muted sm:col-span-2">{s.when}. Stored as <code className="break-all font-mono text-sm">{s.key}</code></span>
                    </li>
                ))}
            </ul>
            <p className="mt-4 text-muted">It stays until you erase it here or clear your browser’s data.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3" aria-live="polite">
                {asking ? (
                    <>
                        <p className="w-full font-medium">Erase your circuit, settings and reading progress? This can’t be undone.</p>
                        <button onClick={erase} className="btn bg-danger text-white dark:text-bg">Erase everything</button>
                        <button onClick={() => setAsking(false)} className="btn btn-quiet">Keep it</button>
                    </>
                ) : keys.length ? <button onClick={() => setAsking(true)} className="btn btn-quiet">Erase saved data</button> : <p className="text-muted">{done ? "Erased. Nothing is saved now. Copies of files are kept again when you next load a page." : "Nothing is saved in this browser."}</p>}
            </div>
        </section>
    );
}

export default function Legal() {
    const { pathname } = useLocation();
    const policy = LEGAL.find((p) => p.path === pathname.replace(/\/$/, ""));
    if (!policy) return <NotFound />;
    return (
        <div className="page grid gap-x-16 gap-y-8 pb-16 pt-8 md:grid-cols-[13rem_1fr] md:pb-24 md:pt-16">
            <nav aria-label="Policies" className="self-start max-md:-mx-1 md:sticky md:top-[calc(var(--topbar)+2rem)]">
                <ul className="flex flex-wrap gap-1 md:flex-col">
                    {LEGAL.map((p) => (
                        <li key={p.path}><Link to={p.path} aria-current={p === policy ? "page" : undefined} className={`flex min-h-11 items-center rounded-lg px-3 transition-colors ${p === policy ? "bg-tint font-medium text-action" : "text-muted hover:bg-sunken hover:text-ink"}`}>{p.name}</Link></li>
                    ))}
                </ul>
            </nav>
            <article className="min-w-0 max-w-2xl">
                <h1 className="text-4xl md:text-6xl">{policy.title}</h1>
                <p className="mt-3 text-base text-muted">Last updated {UPDATED}</p>
                <p className="mt-6 text-xl leading-relaxed md:text-2xl md:leading-relaxed">{policy.short}</p>
                <div className="mt-10 space-y-10 md:mt-14 md:space-y-12">
                    {policy.path === "/cookies" && <SavedData />}
                    {policy.sections.map((s) => (
                        <section key={s.title}>
                            <h2 className="text-2xl md:text-3xl">{s.title}</h2>
                            {s.text?.map((t) => <p key={t} className="mt-3 text-muted"><Rich>{t}</Rich></p>)}
                            {s.list && <ul className="mt-3 list-disc space-y-2 pl-5 text-muted marker:text-wire">{s.list.map((t) => <li key={t}><Rich>{t}</Rich></li>)}</ul>}
                        </section>
                    ))}
                </div>
            </article>
        </div>
    );
}
