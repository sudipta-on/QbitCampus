import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "./components/common/ThemeProvider";

import App from "./App";
import { inApp, keepOffline, watchUpdates } from "./lib/app";
import { endSplash } from "./lib/splash";
import { loadNotebook } from "./lib/notebook";
import { preloadScreen } from "./router/screens";
import { courses } from "./lib/courses";
import "katex/dist/katex.min.css";
import "./styles/globals.css";

const base = import.meta.env.BASE_URL;
// Links from before pages had real addresses looked like /#/courses, and servers add a slash at the end
const fromHash = () => (location.hash.startsWith("#/") ? base.slice(0, -1) + location.hash.slice(1) : null);
const old = fromHash();
const slash = location.pathname !== base && location.pathname.endsWith("/") ? location.pathname.slice(0, -1) + location.search + location.hash : null;
if (old ?? slash) history.replaceState(null, "", old ?? slash);

// The installed app has no landing page
if (inApp && location.pathname === base) history.replaceState(null, "", `${base}courses`);

// The same kind of link opened while the site is already showing
addEventListener("hashchange", () => { const to = fromHash(); if (to) location.replace(to); });

// The page already shows its finished HTML, so fetch what it needs before the app takes over from it
const path = `/${location.pathname.slice(base.length)}`;
const file = courses.find((c) => path === `/courses/${c.id}`)?.notebookFile;
await Promise.race([
    Promise.allSettled([preloadScreen(path), file && loadNotebook(file)]),
    new Promise((done) => setTimeout(done, 4000)),
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
            <ThemeProvider>
                <App />
            </ThemeProvider>
        </BrowserRouter>
    </React.StrictMode>
);

endSplash();

// Keeps files in the browser, so the next visit opens faster. It waits until this one has loaded
if (import.meta.env.PROD && "serviceWorker" in navigator) {
    const register = () => navigator.serviceWorker.register(`${base}sw.js`).then((r) => { keepOffline(r); watchUpdates(r); }).catch(() => { /* blocked or private window */ });
    if (document.readyState === "complete") register();
    else addEventListener("load", register, { once: true });
}
