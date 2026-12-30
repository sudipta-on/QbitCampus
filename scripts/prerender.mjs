/**
 * Last step of the build: writes one finished HTML file per page, so search engines and link
 * previews get real content at a real address, then the sitemap, robots.txt, llms.txt, security.txt,
 * 404 page, sw.js, and the headers that Cloudflare sends along. It stops if a notebook holds a password.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";

const dist = new URL("../dist/", import.meta.url);
const server = new URL("../dist-server/", import.meta.url);

// A few modules look at the browser as they load. They get a plain light-mode one with nothing saved.
const nothing = () => {};
const media = () => ({ matches: false, addEventListener: nothing, removeEventListener: nothing });
Object.assign(globalThis, { window: globalThis, matchMedia: media, addEventListener: nothing, removeEventListener: nothing, innerWidth: 1280, innerHeight: 800 });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null, setItem: nothing, removeItem: nothing } });

const site = await import(new URL("entry-server.js", server));
const template = await readFile(new URL("index.html", dist), "utf8");
for (const file of site.notebooks) site.keepNotebook(file, JSON.parse(await readFile(new URL(file, dist), "utf8")).cells);

// A mistake in a quiz stops the build here, so readers never meet a broken question
const inNotebooks = await readdir(new URL("notebooks/", dist));
const wrong = [];
for (const name of inNotebooks.filter((n) => /\.quiz\.json$/i.test(n))) {
    if (!inNotebooks.some((n) => site.quizFile(n) === name && n !== name)) wrong.push(`${name}: there is no notebook with the same name`);
    try { wrong.push(...site.problems(JSON.parse(await readFile(new URL(`notebooks/${name}`, dist), "utf8"))).map((what) => `${name}: ${what}`)); }
    catch (e) { wrong.push(`${name}: not valid JSON. ${e.message}`); }
}
// Anyone can download a notebook, so a key or token in one would be public
const SECRETS = [
    /(?:token|api_?key|password|secret)\s*[=:]\s*\\?["'](?=[^"'\\]*\d)[\w.~+/=-]{20,}/i, // token="…", long and with digits
    /crn:v1:[\w-]+:[^\s"'\\]{20,}/, // an IBM Cloud account
    /\b(?:ghp_|github_pat_|hf_|sk-|AKIA|AIza)[\w-]{16,}/, // GitHub, Hugging Face, OpenAI, AWS, Google
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
for (const name of inNotebooks.filter((n) => n.endsWith(".ipynb"))) {
    JSON.parse(await readFile(new URL(`notebooks/${name}`, dist), "utf8")).cells.forEach((cell, i) => {
        // Plots are long random-looking text, so they are left out
        const text = [cell.source, ...(cell.outputs ?? []).flatMap((o) => [o.text, o.data?.["text/plain"], o.data?.["text/html"], o.traceback])].flat().join("\n");
        if (SECRETS.some((s) => s.test(text))) wrong.push(`${name}: cell ${i + 1} seems to hold a token, password or account id. Take it out, and revoke it if it was ever published`);
    });
}
if (wrong.length) { console.error(`\nFix these in public/notebooks/ and build again:\n  ${wrong.join("\n  ")}\n`); process.exit(1); }

const base = new URL(site.SITE).pathname;
const pages = new Set(site.PAGES.map((p) => p.path));
/** Links between pages point straight at the final address, so crawlers follow no redirects */
const direct = (html) => html.replace(/href="([^"#?]+)"/g, (all, href) => {
    const path = href.startsWith(base) ? `/${href.slice(base.length)}` : null;
    return path && path !== "/" && pages.has(path) ? `href="${href}/"` : all;
});
/** Notebooks carry their plots inside them. The app draws those, so the static copy stays light */
const light = (html) => html.replace(/<img[^>]*src="data:[^"]{2000,}"[^>]*>/g, "");
const build = (path, body) => {
    const html = template
        .replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => site.headHtml(path))
        .replace(/<div id="root">[\s\S]*<\/div>(?=\s*(<script|<\/body>))/, () => `<div id="root">${direct(light(body))}</div>`);
    if (!html.includes("<title>") || !html.includes(body.slice(0, 40))) throw new Error(`index.html has lost the places that ${path || "404"} is written into`);
    return html;
};

for (const { path } of site.PAGES) {
    const html = build(path, await site.render(path));
    if (path === "/") { await writeFile(new URL("index.html", dist), html); continue; }
    const folder = new URL(`${path.slice(1)}/`, dist);
    await mkdir(folder, { recursive: true });
    await writeFile(new URL("index.html", folder), html);
}
// GitHub Pages sends this, with a 404 status, for any address it doesn't know
await writeFile(new URL("404.html", dist), build("", await site.render("/nothing-here")));

const urls = site.PAGES.map((p) => `  <url><loc>${site.address(p.path)}</loc></url>`).join("\n");
await writeFile(new URL("sitemap.xml", dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
await writeFile(new URL("robots.txt", dist), `User-agent: *\nAllow: /\n\nSitemap: ${site.SITE}sitemap.xml\n`);
// The same list in plain words, for AI assistants that look for it
await writeFile(new URL("llms.txt", dist), `# QbitCampus\n\n> ${site.PAGES[0].description}\n\n## Pages\n\n${site.PAGES.slice(1).map((p) => `- [${p.name}](${site.address(p.path)}): ${p.description}`).join("\n")}\n`);
// Where to report a weakness privately (securitytxt.org). It has to carry an end date
await mkdir(new URL(".well-known/", dist), { recursive: true });
await writeFile(new URL(".well-known/security.txt", dist), `Contact: ${site.address("/about")}#contact\nExpires: ${new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 10)}T00:00:00.000Z\nPreferred-Languages: en\nCanonical: ${site.SITE}.well-known/security.txt\n`);
// Cloudflare Pages reads _headers. GitHub Pages can't send any, so there the policy in each page has to do
const headers = JSON.parse(await readFile(new URL("../server/headers.json", import.meta.url), "utf8"));
await writeFile(new URL("_headers", dist), `/*\n${Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`).join("\n")}\n${base}assets/*\n  Cache-Control: public, max-age=31536000, immutable\n`);
const assets = (await readdir(new URL("assets/", dist))).map((name) => `assets/${name}`);
const listed = JSON.parse(await readFile(new URL("../src/content/courses.json", import.meta.url), "utf8")).map((c) => c.notebookFile.replace(/^.*\/|\.ipynb$/g, ""));
const notebooks = inNotebooks.filter((name) => listed.includes(name.replace(/(\.quiz\.json|\.ipynb)$/, ""))).map((name) => `notebooks/${name}`);
const kept = [...site.PAGES.map((p) => (p.path === "/" ? "" : `${p.path.slice(1)}/`)), ...notebooks];
const worker = await readFile(new URL("sw.js", import.meta.url), "utf8");
await writeFile(new URL("sw.js", dist), worker.replace("new Set(__FILES__)", () => `new Set(${JSON.stringify(assets)})`).replace("= __PAGES__", () => `= ${JSON.stringify(kept)}`));
await rm(server, { recursive: true });
console.log(`Wrote ${site.PAGES.length} pages, 404.html, sitemap.xml, robots.txt, llms.txt, security.txt, _headers and sw.js`);
if (new URL(site.SITE).hostname === "localhost") console.log("Addresses in this build point to localhost. To publish it, build with SITE_URL set to the site's address.");
