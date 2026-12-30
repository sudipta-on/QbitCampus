import { lazy } from "react";
import { LEGAL } from "../content/legal";

const load = {
    home: () => import("../pages/Home"),
    courses: () => import("../pages/Courses"),
    course: () => import("../pages/Course"),
    playground: () => import("../pages/Playground"),
    hardware: () => import("../pages/Hardware"),
    composer: () => import("../pages/Composer"),
    about: () => import("../pages/About"),
    legal: () => import("../pages/Legal"),
};

export const Home = lazy(load.home);
export const Courses = lazy(load.courses);
export const Course = lazy(load.course);
export const Playground = lazy(load.playground);
export const Hardware = lazy(load.hardware);
export const Composer = lazy(load.composer);
export const About = lazy(load.about);
export const Legal = lazy(load.legal);
export const Tool = lazy(() => import("../pages/Tool"));

/** The screen behind an address, so a first visit doesn't pass through a skeleton */
export function preloadScreen(path: string): Promise<unknown> {
    const [first, second] = path.split("/").filter(Boolean);
    if (first === "playground" && second) return import("../pages/Tool");
    if (first === "courses" && second) return load.course();
    if (LEGAL.some((p) => p.path === `/${first}`)) return load.legal();
    return Object.hasOwn(load, first ?? "home") ? load[(first ?? "home") as keyof typeof load]() : Promise.resolve();
}

/** Tab screens only; the course reader and simulator load on demand. */
export function preloadScreens() {
    for (const screen of [load.home, load.courses, load.hardware, load.playground, load.composer, load.about]) {
        screen().catch(() => { /* retried on navigation */ });
    }
}
