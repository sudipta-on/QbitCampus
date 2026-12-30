import { inApp } from "../../lib/app";
import { BookOpen, CircuitBoard, FlaskConical, Cpu, House, Info } from "lucide-react";

export const NAV = [
    { name: "Home", path: "/", icon: House },
    { name: "Courses", path: "/courses", icon: BookOpen },
    { name: "Hardware", path: "/hardware", icon: Cpu },
    { name: "Playground", path: "/playground", icon: FlaskConical },
    { name: "Composer", path: "/composer", icon: CircuitBoard },
    { name: "About", path: "/about", icon: Info },
];

/** The tabs on a phone. In the browser About is in the top bar instead; the installed app has no landing page, so it fits here */
export const TABS = inApp ? NAV.slice(1) : NAV.slice(0, 5);
