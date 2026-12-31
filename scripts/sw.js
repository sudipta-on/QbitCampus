/**
 * Keeps copies of files in the visitor's browser, so later visits open quickly and still work
 * offline. The build fills in __FILES__ and __PAGES__ and writes this to dist/sw.js (see prerender.mjs).
 */
const STORE = "qbitcampus-files";
const BUILT = new Set(__FILES__); // this build's assets; their names change whenever their contents do
const PAGES = __PAGES__; // pages and notebooks, which keep their names
const root = new URL(self.registration.scope).pathname;

// A new version takes over once every tab with the old one is closed, or when someone presses Update, then clears what the old one left
self.addEventListener("activate", (event) => event.waitUntil((async () => {
    const store = await caches.open(STORE);
    for (const request of await store.keys()) {
        const name = new URL(request.url).pathname.slice(root.length);
        if (name.startsWith("assets/") && !BUILT.has(name)) await store.delete(request);
    }
})()));

const keep = async (request, response) => {
    // Storage can be full or blocked. The page still gets its file
    if (response.ok && !response.redirected) await caches.open(STORE).then((s) => s.put(request, response)).catch(() => {});
};
// Some servers send Vary: Origin, which would hide a copy from the scripts that ask for it
const kept = (request) => caches.open(STORE).then((s) => s.match(request, { ignoreVary: true })).catch(() => undefined);

// The installed app asks for everything at once, so all of it opens without a connection. A few at a time, to leave
// room for what is on screen. Files that never change are fetched once, the rest again in case they are newer
self.addEventListener("message", (event) => {
    if (event.data === "take-over") self.skipWaiting(); // someone pressed Update
    if (event.data !== "keep-all") return;
    const wanted = [...BUILT].filter((name) => !/cyrillic|vietnamese/.test(name)).concat(PAGES);
    const next = async () => {
        for (let name = wanted.shift(); name !== undefined; name = wanted.shift()) {
            const request = new Request(root + name);
            if (BUILT.has(name) && await kept(request)) continue;
            await fetch(request).then((response) => keep(request, response)).catch(() => {});
        }
    };
    event.waitUntil(Promise.all([next(), next(), next(), next()]));
});

self.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(root) || request.headers.has("range")) return;
    const fresh = async (key = request) => {
        const response = await fetch(request);
        event.waitUntil(keep(key, response.clone()));
        return response;
    };

    // Pages: always the newest, and the kept copy only when there is no connection.
    // Kept without what follows the ?, which can hold someone's whole circuit
    if (request.mode === "navigate") {
        const page = url.origin + url.pathname;
        event.respondWith(fresh(page).catch(async () => (await kept(page)) ?? (await kept(page.replace(/\/?$/, "/"))) ?? (await kept(url.origin + root)) ?? Response.error()));
        return;
    }
    // Assets never change under the same name, so a kept copy is always right
    if (url.pathname.startsWith(`${root}assets/`)) {
        event.respondWith(kept(request).then((copy) => copy ?? fresh()));
        return;
    }
    // Notebooks and icons: the kept copy now, a newer one for next time
    event.respondWith(kept(request).then((copy) => {
        const next = fresh();
        if (!copy) return next;
        event.waitUntil(next.catch(() => {}));
        return copy;
    }));
});
