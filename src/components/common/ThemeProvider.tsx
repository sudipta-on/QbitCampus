import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import { flushSync } from "react-dom";

/** What is on screen */
export type Theme = "light" | "dark";
/** What the visitor asked for; "system" follows their device */
export type ThemeChoice = "system" | Theme;

interface ThemeContextType {
    theme: Theme;
    choice: ThemeChoice;
    setChoice: (choice: ThemeChoice) => void;
    toggleTheme: () => void;
}

// Keep in step with the script in index.html, which runs before first paint
const STORAGE_KEY = "qbitcampus-appearance";
const deviceDark = window.matchMedia("(prefers-color-scheme: dark)");

const watchDevice = (update: () => void) => {
    deviceDark.addEventListener("change", update);
    return () => deviceDark.removeEventListener("change", update);
};

const parse = (value: string | null): ThemeChoice => (value === "light" || value === "dark" ? value : "system");

function readChoice(): ThemeChoice {
    try {
        return parse(localStorage.getItem(STORAGE_KEY));
    } catch {
        return "system"; // storage blocked
    }
}

function saveChoice(choice: ThemeChoice) {
    try {
        if (choice === "system") localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, choice);
    } catch {
        // Storage blocked: the choice still lasts for this visit
    }
}

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Where the last press was, so the new theme can spread out from it
let press: { x: number; y: number; at: number } | null = null;
window.addEventListener("pointerdown", (e) => { press = { x: e.clientX, y: e.clientY, at: performance.now() }; }, { capture: true, passive: true });

function origin() {
    if (press && performance.now() - press.at < 1000) return press;
    const box = document.activeElement?.getBoundingClientRect(); // keyboard: the focused control
    return box?.width ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : { x: innerWidth / 2, y: 0 };
}

const POINTS = 160;
const FRAMES = 30;
const CREST = 7; // px

/**
 * One frame of the wave: a circle whose edge ripples, calmer as it spreads. Two unrelated
 * ripples running opposite ways keep it from looking like a flower.
 */
function wave(x: number, y: number, radius: number, t: number, inner = false) {
    const ripple = Math.min(34, radius * 0.16) * (1 - t) ** 0.7;
    const edge = (k: number, extra: number) => {
        const a = (k / POINTS) * 2 * Math.PI;
        const r = Math.max(0, radius + extra + ripple * (0.6 * Math.sin(7 * a + 9 * t) + 0.4 * Math.sin(11 * a - 13 * t)));
        return `${(x + r * Math.cos(a)).toFixed(1)}px ${(y + r * Math.sin(a)).toFixed(1)}px`;
    };
    const ring = (extra: number) => Array.from({ length: POINTS + 1 }, (_, k) => edge(k, extra));
    // The crest is the band between two such edges
    return inner ? `polygon(evenodd, ${[...ring(radius ? CREST : 0), ...ring(0)].join(", ")})` : `polygon(${ring(0).join(", ")})`;
}

/** Repaints the page in one go, then washes the new theme over the old one from the last press. */
function reveal(update: () => void) {
    if (!document.startViewTransition || reducedMotion.matches || document.hidden) {
        update();
        return;
    }
    const { x, y } = origin();
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 45;
    const root = document.documentElement;
    const crest = Object.assign(document.createElement("div"), { className: "theme-crest" });
    root.classList.add("theme-reveal");
    const transition = document.startViewTransition(() => {
        flushSync(update);
        document.querySelector(".theme-crest")?.remove();
        document.body.append(crest);
    });
    transition.ready
        .then(() => {
            const frames = Array.from({ length: FRAMES + 1 }, (_, i) => {
                const t = i / FRAMES;
                const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
                return { t, radius: reach * eased };
            });
            const play = (element: string, keyframes: Keyframe[] | PropertyIndexedKeyframes) =>
                root.animate(keyframes, { duration: 850, easing: "linear", fill: "both", pseudoElement: `::view-transition-${element}` });
            play("new(root)", { clipPath: frames.map((f) => wave(x, y, f.radius, f.t)) });
            play("new(theme-crest)", { clipPath: frames.map((f) => wave(x, y, f.radius, f.t, true)) }).onfinish = () => crest.remove();
            // The old page sinks back a little as it is covered
            play("old(root)", { transform: ["scale(1)", "scale(0.965)"], opacity: [1, 0.75], transformOrigin: [`${x}px ${y}px`, `${x}px ${y}px`] });
        })
        .catch(() => { /* skipped, for example by a second press: the theme has still changed */ });
    transition.finished.finally(() => {
        crest.remove();
        if (!document.querySelector(".theme-crest")) root.classList.remove("theme-reveal");
    });
}

const ThemeContext = createContext<ThemeContextType | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
    const [choice, setChoiceState] = useState<ThemeChoice>(readChoice);
    const device: Theme = useSyncExternalStore(watchDevice, () => deviceDark.matches, () => false) ? "dark" : "light";
    const theme = choice === "system" ? device : choice;

    // Layout effect, so the page is already repainted when the reveal takes its picture
    useLayoutEffect(() => {
        const root = document.documentElement;
        root.classList.remove("light", "dark");
        root.classList.add(theme);
        root.setAttribute("data-theme", theme);
        document
            .querySelector('meta[name="theme-color"]')
            ?.setAttribute("content", theme === "dark" ? "#1e1e1e" : "#f4f5f7");
    }, [theme]);

    // Other open tabs follow along
    useEffect(() => {
        const sync = (e: StorageEvent) => {
            if (e.key === STORAGE_KEY || e.key === null) setChoiceState(readChoice());
        };
        window.addEventListener("storage", sync);
        return () => window.removeEventListener("storage", sync);
    }, []);

    const setChoice = useCallback((next: ThemeChoice) => {
        saveChoice(next);
        const shown = document.documentElement.classList.contains("dark") ? "dark" : "light";
        const wanted = next === "system" ? (deviceDark.matches ? "dark" : "light") : next;
        if (wanted === shown) setChoiceState(next);
        else reveal(() => setChoiceState(next));
    }, []);

    const value = useMemo(
        () => ({ theme, choice, setChoice, toggleTheme: () => setChoice(theme === "dark" ? "light" : "dark") }),
        [theme, choice, setChoice]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const context = useContext(ThemeContext);
    if (!context) throw new Error("useTheme must be used inside ThemeProvider");
    return context;
}
