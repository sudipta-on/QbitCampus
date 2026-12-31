import { useSyncExternalStore } from "react";

/** Whether the landing page and the footer offer the app as well. About always does */
export const OFFER_APP: boolean = false;

/** Chrome and Edge hand this over when the site can be installed. Safari has nothing like it. */
interface InstallEvent extends Event { prompt: () => Promise<{ outcome: "accepted" | "dismissed" }> }

const agent = import.meta.env.SSR ? "" : navigator.userAgent;
const touchMac = agent.includes("Mac") && !import.meta.env.SSR && navigator.maxTouchPoints > 1; // how an iPad describes itself

/** Opened from its own icon, as an installed app, rather than in a browser tab. */
export const inApp = !import.meta.env.SSR && (
    ["standalone", "minimal-ui", "window-controls-overlay"].some((mode) => matchMedia(`(display-mode: ${mode})`).matches)
    || (navigator as Navigator & { standalone?: boolean }).standalone === true
);

/** The app has no landing page, so it starts with the courses. */
export const HOME = inApp ? "/courses" : "/";

/** Browsers that install only from their own menu, and need the steps explained */
const byHand = /iPhone|iPad|iPod/.test(agent) || touchMac ? "ios"
    : agent.includes("Android") ? "android"
    : agent.includes("Mac") && agent.includes("Safari") && !/Chrome|Chromium|Edg|Firefox/.test(agent) ? "mac"
    : null;

export type InstallWay = "ask" | "ios" | "android" | "mac" | null;

let offer: InstallEvent | null = null;
let installed = inApp;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());

if (!import.meta.env.SSR) {
    addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); offer = e as InstallEvent; tell(); });
    addEventListener("appinstalled", () => { offer = null; installed = true; tell(); });
}

/** How this browser can install the site, or null when it can't or already has. */
export const useInstall = () => useSyncExternalStore(
    (f) => { listeners.add(f); return () => { listeners.delete(f); }; },
    (): InstallWay => (installed ? null : offer ? "ask" : byHand),
    () => null,
);

/** Shows the browser's own install window. Each offer works once; the browser sends another if it was turned down. */
export async function install() {
    const event = offer;
    offer = null;
    await event?.prompt().catch(() => { /* already used */ });
    tell();
}

/** Has the service worker keep every page and file, so the app also opens without a connection. */
export function keepOffline(registration: ServiceWorkerRegistration) {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    // The newest worker knows the newest files
    const ask = () => { if (installed && !saver && navigator.onLine) (registration.installing ?? registration.waiting ?? registration.active)?.postMessage("keep-all"); };
    ask();
    registration.addEventListener("updatefound", ask);
    addEventListener("appinstalled", ask);
}

/* ----------------------------------------------------------------- Updates
 * A new version is fetched beside the one in use and waits. The installed app can stay open for
 * days, so it looks for one now and then, says so, and changes over when asked to. */
export type Update = "none" | "checking" | "ready" | "offline";
let update: Update = "none";
let known: ServiceWorkerRegistration | null = null;
let asked = false; // changing over because someone pressed Update, not because another window did
const watchers = new Set<() => void>();
const set = (next: Update) => { if (next !== update) { update = next; watchers.forEach((f) => f()); } };
export const useUpdate = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => update, () => "none" as Update);

/** Whether there is a connection. Changing versions needs one, to fetch the new pages */
export const useOnline = () => useSyncExternalStore(
    (f) => { addEventListener("online", f); addEventListener("offline", f); return () => { removeEventListener("online", f); removeEventListener("offline", f); }; },
    () => navigator.onLine, () => true,
);

/** Tells when a newer version has arrived. Without a controller this is the very first visit, so nothing is new */
export function watchUpdates(registration: ServiceWorkerRegistration) {
    known = registration;
    const look = () => { if (registration.waiting && navigator.serviceWorker.controller) set("ready"); };
    const follow = () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", () => { if (worker.state === "installed" && navigator.serviceWorker.controller) set("ready"); });
    };
    look();
    follow();
    registration.addEventListener("updatefound", follow);
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (asked) location.reload(); });
    if (!inApp) return;
    let last = Date.now();
    const again = (wait: number) => { if (document.visibilityState === "visible" && navigator.onLine && Date.now() - last > wait) { last = Date.now(); registration.update().catch(() => { /* no connection */ }); } };
    document.addEventListener("visibilitychange", () => again(60_000)); // opened again from the background
    addEventListener("online", () => again(0));
    setInterval(() => again(30 * 60_000), 10 * 60_000);
}

/** Looks for a newer version right now */
export async function checkUpdate() {
    if (update === "ready" || update === "checking") return;
    if (!navigator.onLine) { set("offline"); return; }
    set("checking");
    try {
        await known?.update();
        const worker = known?.installing;
        if (worker) await new Promise<void>((done) => { worker.addEventListener("statechange", () => done(), { once: true }); setTimeout(done, 20_000); });
        // `ready` may have been set while this waited, and stays
        if ((update as Update) !== "ready") set(known?.waiting && navigator.serviceWorker.controller ? "ready" : "none");
    } catch { set("offline"); }
}

/** Changes to the waiting version. The page opens again by itself once it has taken over */
export function applyUpdate() {
    asked = true;
    if (known?.waiting) known.waiting.postMessage("take-over");
    else location.reload();
}
