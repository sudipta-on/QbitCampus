const element = import.meta.env.SSR ? null : document.getElementById("splash");
// Kept as it was before playing, so the logo can start it again
const fresh = element?.cloneNode(true) as HTMLElement | undefined;

const MOVE = { duration: 640, easing: "cubic-bezier(0.7, 0, 0.15, 1)", fill: "forwards" } as const;

/** Shrinks the big logo onto the one in the top bar while the page fades in behind it. */
function land(splash: HTMLElement) {
    const done = () => splash.remove();
    const brand = [...document.querySelectorAll<HTMLElement>("header .brand")].find((b) => b.getClientRects().length);
    const svg = splash.querySelector("svg")!;
    const mark = splash.querySelector<SVGGElement>(".mark")!;
    const word = splash.querySelector<SVGPathElement>(".word")!;
    const page = getComputedStyle(splash).backgroundColor;

    splash.animate({ backgroundColor: [page, "transparent"] }, { ...MOVE, duration: 420, delay: brand ? 160 : 0, fill: "both" });
    if (!brand) {
        svg.animate({ opacity: 0 }, { ...MOVE, duration: 300 });
        setTimeout(done, 440);
        return;
    }
    // Everything inside the drawing is measured in its own units, not pixels
    const box = svg.getBoundingClientRect();
    const unit = box.width / svg.viewBox.baseVal.width;
    const place = (from: { x: number; y: number; width: number; height: number }, to: DOMRect, scale: number) =>
        `translate(${(to.x + to.width / 2 - box.x) / unit - scale * (from.x + from.width / 2)}px, ${(to.y + to.height / 2 - box.y) / unit - scale * (from.y + from.height / 2)}px) scale(${scale})`;

    const logo = brand.querySelector(".logo")!.getBoundingClientRect();
    const name = brand.querySelector("span")?.getBoundingClientRect();
    // A press can come early: the drawing completes as it leaves
    splash.querySelectorAll(".ring, .qubit, .core").forEach((el) => el.getAnimations().forEach((a) => a.finish()));
    const seen = { x: 3, y: 3, width: 55, height: 55 }; // the part of the mark Logo.tsx shows
    mark.animate({ transform: place(seen, logo, logo.width / unit / seen.width) }, MOVE);
    const letters = word.getBBox();
    if (name) word.animate({ transform: place(letters, name, name.width / unit / letters.width), opacity: 1 }, MOVE);
    else word.animate({ opacity: 0 }, { ...MOVE, duration: 220 });
    // The bar's own logo steps in at the moment this one arrives
    brand.style.opacity = "0";
    setTimeout(() => { brand.style.opacity = ""; done(); }, MOVE.duration);
}

/**
 * Ends the opening animation in index.html once it has played and the app is on
 * screen: the logo settles into the top bar. Any press or key skips ahead to that.
 */
export function endSplash(splash = element) {
    if (!splash?.isConnected) return;
    let leaving = false;
    const leave = () => {
        window.removeEventListener("keydown", leave);
        if (leaving) return;
        leaving = true;
        splash.style.pointerEvents = "none";
        land(splash);
    };
    splash.addEventListener("pointerdown", leave);
    window.addEventListener("keydown", leave);

    const playing = splash.getAnimations({ subtree: true }).map((a) => a.finished);
    Promise.allSettled(playing).then(() => setTimeout(leave, 220));
}

/** Starts the app again from its icon: the opening screen spreads out from (x, y) and plays. */
export function replaySplash(x: number, y: number) {
    if (!fresh || document.getElementById("splash") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const splash = fresh.cloneNode(true) as HTMLElement;
    document.body.append(splash);
    splash.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`] },
        { duration: 380, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
    );
    endSplash(splash);
}
