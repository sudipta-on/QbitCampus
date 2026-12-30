import { useSyncExternalStore } from "react";

/** Whether the site offers to install itself: the button in the footer and the phone on the landing page. Hidden for now */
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
    (): InstallWay => (installed || !OFFER_APP ? null : offer ? "ask" : byHand),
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
