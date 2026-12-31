import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";
import { inApp, useInstall } from "../../lib/app";
import Install from "../common/Install";
import Logo from "../common/Logo";

const shot = (name: string) => `${import.meta.env.BASE_URL}app/${name}.jpg`;

/** A phone with QbitCampus among its apps. It opens once by itself when scrolled to, then on every press. */
function Phone() {
    const box = useRef<HTMLButtonElement>(null);
    const seen = useInView(box, { once: true, amount: 0.7 });
    const reduced = useReducedMotion();
    const [stage, setStage] = useState<"home" | "opening" | "open">("home");
    useEffect(() => {
        if (!seen) return;
        const timer = setTimeout(() => setStage("opening"), 500);
        return () => clearTimeout(timer);
    }, [seen]);
    useEffect(() => {
        if (stage !== "opening") return;
        const timer = setTimeout(() => setStage("open"), reduced ? 0 : 1500);
        return () => clearTimeout(timer);
    }, [stage, reduced]);

    const running = stage !== "home";
    return (
        <button ref={box} onClick={() => setStage(running ? "home" : "opening")} aria-label={running ? "Close the app on the phone" : "Open the app on the phone"} className="pocket group">
            <span className="pocket-home">
                {Array.from({ length: 16 }, (_, i) => i === 9
                    ? <span key={i} className="pocket-icon"><img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="192" height="192" loading="lazy" /></span>
                    : <span key={i} className="pocket-other" />)}
            </span>
            <span className="pocket-app" data-stage={stage}>
                <img src={shot("courses")} alt="" width="780" height="1688" loading="lazy" className="pocket-shot dark:hidden" />
                <img src={shot("courses-dark")} alt="" width="780" height="1688" loading="lazy" className="pocket-shot hidden dark:block" />
                <span className="pocket-start"><Logo size={38} /><span className="text-xl tracking-tight text-ink"><b>Qbit</b>Campus</span></span>
            </span>
        </button>
    );
}

export default function Pocket({ className }: { className: string }) {
    const way = useInstall();
    return (
        <section aria-labelledby="app" className={`grid items-center gap-10 md:grid-cols-[1.1fr_1fr] md:gap-16 ${className}`}>
            <div>
                <h2 id="app" className="text-3xl md:text-5xl">Keep it on your phone</h2>
                <p className="mt-4 max-w-md text-lg text-muted">
                    Install QbitCampus and it opens from its own icon, straight to your courses, without the browser around it. The courses and tools work offline too.
                </p>
                <div className="mt-6">
                    {way ? <Install /> : !inApp && <p className="max-w-md text-base text-muted">If you’ve already installed it, open it from your apps. Otherwise open this page in Chrome, Edge or Safari, on a phone or a computer.</p>}
                </div>
            </div>
            <Phone />
        </section>
    );
}
