/* eslint-disable react-refresh/only-export-components -- never runs in the browser */
import { prerenderToNodeStream } from "react-dom/static";
import { Link, StaticRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "./components/common/ThemeProvider";
import Router from "./router";
import { courses } from "./lib/courses";
import { keepNotebook, type NotebookCell } from "./lib/notebook";
import { problems, quizFile } from "./lib/quiz";
import { address, headHtml, pageAt, PAGES } from "./lib/seo";
import { SITE } from "../site.config";

/* Runs once, when the site is built, to write each page's HTML. See scripts/prerender.mjs */
export { address, headHtml, keepNotebook, PAGES, problems, quizFile, SITE };
export const notebooks = courses.flatMap((c) => c.notebookFile ?? []);
export type { NotebookCell };

/** The full-window tools need a browser to draw anything, so their page starts as a description. */
function Introduction({ path }: { path: string }) {
    const page = pageAt(path);
    return (
        <main className="page py-16">
            <h1 className="text-4xl md:text-6xl">{page.name}</h1>
            <p className="mt-4 max-w-2xl text-lg text-muted">{page.description}</p>
            <ul className="mt-6 max-w-2xl list-disc space-y-2 pl-5">{page.points!.map((p) => <li key={p}>{p}</li>)}</ul>
            <nav aria-label="More" className="mt-8 flex flex-wrap gap-x-6">
                {PAGES.filter((p) => p.path !== path).map((p) => <Link key={p.path} to={p.path} className="text-link">{p.name}</Link>)}
            </nav>
        </main>
    );
}

export async function render(path: string): Promise<string> {
    const { prelude } = await prerenderToNodeStream(
        <StaticRouter basename={import.meta.env.BASE_URL} location={import.meta.env.BASE_URL.replace(/\/$/, "") + path}>
            <ThemeProvider>
                <MotionConfig reducedMotion="user">{pageAt(path).points ? <Introduction path={path} /> : <Router />}</MotionConfig>
            </ThemeProvider>
        </StaticRouter>,
        // One finished piece: nothing hidden for a script to move into place later
        { progressiveChunkSize: Infinity, onError: (e) => { throw e; } }
    );
    let html = "";
    for await (const chunk of prelude as AsyncIterable<Uint8Array | string>) html += chunk;
    return html;
}
