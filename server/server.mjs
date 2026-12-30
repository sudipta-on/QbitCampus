/**
 * Serves the built site when you host it yourself. Several copies of this run side by side
 * behind nginx, and share compressed files through Redis, so each file is compressed only once.
 * If Redis is away, the site keeps working and each copy compresses for itself.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import { createClient } from "redis";

const SECURITY = JSON.parse(await readFile(new URL("headers.json", import.meta.url), "utf8"));
const PORT = Number(process.env.PORT ?? 3000);
const DIST = resolve(process.env.DIST ?? "../dist");
const BASE = new URL(process.env.SITE_URL || "http://localhost/").pathname.replace(/\/*$/, "/");
const KEEP = 60 * 60 * 24 * 30; // seconds

const TYPES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
    ".json": "application/json", ".ipynb": "application/json", ".webmanifest": "application/manifest+json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8",
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
};
const SQUEEZE = /text|json|xml|javascript|font\/ttf/;

// Only files found here can ever be sent, so no address can reach outside the folder
const files = new Map();
for (const entry of await readdir(DIST, { recursive: true, withFileTypes: true })) {
    const full = resolve(entry.parentPath, entry.name);
    // _headers is for Cloudflare. Hidden files stay hidden, but for the one that says where to report a weakness
    if (!entry.isFile() || entry.name.startsWith("_headers") || (/[\\/]\./.test(full.slice(DIST.length)) && entry.name !== "security.txt")) continue;
    const body = await readFile(full);
    files.set(full.slice(DIST.length + 1).replaceAll("\\", "/"), { body, type: TYPES[extname(full)] ?? "application/octet-stream", hash: createHash("sha256").update(body).digest("hex").slice(0, 24) });
}

const redis = process.env.REDIS_URL
    ? createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true, commandOptions: { timeout: 500 }, socket: { connectTimeout: 2000, reconnectStrategy: (tries) => Math.min(tries * 200, 5000) } })
    : null;
let last = "";
redis?.on("error", (e) => { const why = e.code ?? e.message; if (why !== last) console.error(`Redis: ${last = why}`); });
redis?.on("ready", () => { last = ""; console.log("Redis: connected"); warm(); });
redis?.connect().catch(() => { /* reported above; it keeps trying */ });

const ENCODERS = {
    br: (body) => promisify(brotliCompress)(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } }),
    gzip: (body) => promisify(gzip)(body, { level: 8 }),
};
const working = new Map();

const squeezable = (file) => SQUEEZE.test(file.type) && file.body.length >= 1024;

/** The compressed file, from Redis if any copy of the server has made it before */
async function compressed(file, how) {
    // Named after the contents, so a new version of the site can never get an old file
    const key = `qbitcampus:${how}:${file.hash}`;
    if (redis?.isReady) {
        const hit = await redis.get(key).catch(() => null);
        if (hit) return { body: Buffer.from(hit, "base64"), from: "redis" };
    }
    // Many visitors asking at once wait for the same piece of work
    if (!working.has(key)) working.set(key, ENCODERS[how](file.body).then(async (body) => {
        if (redis?.isReady) await redis.set(key, body.toString("base64"), { expiration: { type: "EX", value: KEEP } }).catch(() => {});
        return body;
    }).finally(() => working.delete(key)));
    return { body: await working.get(key), from: "made" };
}

/** Fills Redis one file at a time after a start, so that no visitor waits for the first compression */
let warming = false;
async function warm() {
    if (warming) return;
    warming = true;
    let made = 0;
    for (const file of files.values()) {
        if (!redis.isReady) break;
        if (squeezable(file)) made += (await compressed(file, "br").catch(() => ({}))).from === "made";
    }
    warming = false;
    console.log(`Redis: ${made} files added`);
}

function find(pathname) {
    let path;
    try { path = decodeURIComponent(pathname); } catch { return { status: 404 }; }
    if (!path.startsWith(BASE)) return path === "/" || `${path}/` === BASE ? { to: BASE } : { status: 404 };
    const name = path.slice(BASE.length);
    if (name === "" || name.endsWith("/")) return files.has(`${name}index.html`) ? { name: `${name}index.html` } : { status: 404 };
    if (files.has(name)) return { name };
    return files.has(`${name}/index.html`) ? { to: `${BASE}${name}/` } : { status: 404 };
}

const server = createServer(async (req, res) => {
    try {
        const url = new URL(req.url, "http://site");
        if (url.pathname === "/healthz") return void res.writeHead(200, { "Content-Type": "text/plain", "Cache-Control": "no-store" }).end(redis?.isReady ? "ok, redis on" : "ok, redis off");
        if (req.method !== "GET" && req.method !== "HEAD") return void res.writeHead(405, { Allow: "GET, HEAD", ...SECURITY }).end();

        const { status = 200, to, name = "404.html" } = find(url.pathname);
        if (to) return void res.writeHead(301, { Location: encodeURI(to) + url.search, ...SECURITY }).end();
        const file = files.get(name);
        if (!file) return void res.writeHead(404).end();

        const accepts = String(req.headers["accept-encoding"] ?? "");
        const how = !squeezable(file) ? null : /\bbr\b/.test(accepts) ? "br" : /\bgzip\b/.test(accepts) ? "gzip" : null;
        const etag = `W/"${file.hash}"`;
        const headers = {
            "Content-Type": file.type, ETag: etag, Vary: "Accept-Encoding",
            // Names in assets/ change with their contents, so those can be kept for good
            "Cache-Control": name.startsWith("assets/") ? "public, max-age=31536000, immutable" : "no-cache",
            ...SECURITY,
        };
        if (status === 200 && req.headers["if-none-match"]?.includes(etag)) return void res.writeHead(304, headers).end();

        const { body, from } = how ? await compressed(file, how) : { body: file.body, from: "plain" };
        if (how) headers["Content-Encoding"] = how;
        res.writeHead(status, { ...headers, "Content-Length": body.length, "X-Cache": from }).end(req.method === "HEAD" ? undefined : body);
    } catch (e) {
        console.error(e);
        if (!res.headersSent) res.writeHead(500);
        res.end();
    }
});
// A visitor who sends a request drop by drop can't hold a connection open
server.headersTimeout = 10_000;
server.requestTimeout = 15_000;
server.maxHeadersCount = 60;
server.listen(PORT, () => console.log(`${files.size} files at http://localhost:${PORT}${BASE}`));

for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => {
    server.close(() => process.exit(0)); // finish what is being sent
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
});
