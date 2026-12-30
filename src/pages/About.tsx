import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check } from "lucide-react";
import GoArrow from "../components/common/GoArrow";
import { FaGithub, FaGlobe, FaLinkedin } from "react-icons/fa";
import Contact from "../components/about/Contact";
import Packet from "../components/about/Packet";
import ToolArt from "../components/tools/ToolArt";

const Circuit = () => (
    <>
        <path d="M6 17H90M6 45H90" stroke="var(--wire)" strokeWidth="1.5" />
        <rect x="16" y="8" width="18" height="18" rx="3" fill="var(--action)" /><path d="M21.5 12v10M28.5 12v10M21.5 17h7" stroke="var(--surface)" strokeWidth="2" />
        <path d="M52 17V52" stroke="var(--ink)" strokeWidth="2" /><circle cx="52" cy="17" r="4" fill="var(--ink)" /><circle cx="52" cy="45" r="7.5" stroke="var(--ink)" strokeWidth="2" /><path d="M44.5 45h15" stroke="var(--ink)" strokeWidth="2" />
        <rect x="70" y="36" width="18" height="18" rx="3" fill="var(--surface)" stroke="var(--ink)" strokeWidth="1.8" /><path d="M74 49a5 5 0 0 1 10 0M79 49l3.5-7" stroke="var(--ink)" strokeWidth="1.6" />
    </>
);
const Pages = () => (
    <>
        <rect x="18" y="5" width="60" height="52" rx="4" fill="var(--surface)" stroke="var(--wire)" strokeWidth="1.5" />
        <path d="M26 15h30M26 22h42" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
        <rect x="26" y="29" width="44" height="20" rx="2.5" fill="var(--tint)" /><path d="M30 36h14M30 42h22" stroke="var(--action)" strokeWidth="2.2" strokeLinecap="round" /><path d="M57 34l5 5-5 5" stroke="var(--excited)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </>
);
const picture = "w-30 shrink-0 rounded-xl bg-sunken p-2 transition-colors group-hover:bg-tint md:w-40 md:p-3";
const WAYS = [
    { to: "/playground", title: "See it", body: "Watch a state move as each gate acts on it, instead of taking the matrix on trust.", cta: "Playground", art: <ToolArt path="/playground/bloch-sphere" className={picture} /> },
    { to: "/composer", title: "Build it", body: "Put circuits together, step through them, and take the Qiskit or OpenQASM code with you.", cta: "Circuit composer", art: <svg viewBox="0 0 96 62" fill="none" aria-hidden="true" className={picture}><Circuit /></svg> },
    { to: "/courses", title: "Work through it", body: "Follow full notebooks with the theory and the code side by side. Read here, or run them in Colab.", cta: "Courses", art: <svg viewBox="0 0 96 62" fill="none" aria-hidden="true" className={picture}><Pages /></svg> },
];

const PROMISES = [
    { title: "No account", body: "Open a page and start. Your progress stays on your own device." },
    { title: "No ads or tracking", body: "The site doesn’t watch what you do, and there is nothing to buy." },
    { title: "Nothing to install", body: "Every simulation runs in your browser, on a phone as well as a laptop." },
    { title: "Yours to reuse", body: "Teach with it, copy the code or build on it, under the MIT licence." },
    { title: "Exact by default", body: "Circuits are worked out from the full quantum state. Noise is there only when you turn it on." },
];

const LINKS = [
    { name: "LinkedIn", note: "Best for a private message", href: "https://www.linkedin.com/in/sudipta-majumder/", icon: FaLinkedin },
    { name: "Portfolio", note: "Research, projects and background", href: "https://sudipta-on.github.io/", icon: FaGlobe },
    { name: "GitHub", note: "The code behind this site", href: "https://github.com/sudipta-on/QbitCampus", icon: FaGithub },
];

export default function About() {
    const { hash, key } = useLocation();
    useEffect(() => {
        if (hash !== "#contact") return;
        // After the page has opened at its top
        const timer = setTimeout(() => document.getElementById("contact")?.scrollIntoView(), 60);
        return () => clearTimeout(timer);
    }, [hash, key]);
    return (
        <div className="page pb-16 pt-7 md:pb-24 md:pt-14">
            <Packet>
                <h1 className="max-w-3xl text-4xl md:text-6xl">Quantum mechanics is easier when you can see it</h1>
                <p className="mt-5 max-w-xl text-lg text-white/90">
                    QbitCampus is a free, open platform for learning quantum computing. It puts something you can move next to the maths that explains it.
                </p>
            </Packet>

            <section className="mt-16 md:mt-24">
                <h2 className="text-3xl md:text-5xl">Three ways to learn</h2>
                <ul className="mt-6 md:mt-10">
                    {WAYS.map((w) => (
                        <li key={w.to} className="border-t last:border-b">
                            <Link to={w.to} className="group flex items-center gap-4 py-5 md:gap-10 md:py-7">
                                {w.art}
                                <span className="grid min-w-0 flex-1 gap-x-8 gap-y-1.5 lg:grid-cols-[1fr_1.7fr_auto] lg:items-center">
                                    <span className="font-display text-2xl font-medium transition-colors group-hover:text-action md:text-3xl">{w.title}</span>
                                    <span className="max-w-lg text-muted">{w.body}</span>
                                    <span className="flex items-center gap-2 font-medium text-action lg:w-44 lg:justify-end">
                                        {w.cta} <GoArrow size={18} />
                                    </span>
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <section className="mt-16 grid gap-x-16 gap-y-8 md:mt-28 lg:grid-cols-[1fr_1.25fr]">
                <div className="lg:sticky lg:top-28 lg:self-start">
                    <h2 className="text-3xl md:text-5xl">Free to use, all of it</h2>
                    <p className="mt-4 max-w-md text-lg text-muted">Every course, tool and 3D model is open to anyone, at home, in a classroom or in a lab. There is no paid version.</p>
                    <a href="https://github.com/sudipta-on/QbitCampus" target="_blank" rel="noopener noreferrer" className="btn btn-quiet mt-6"><FaGithub size={19} aria-hidden="true" /> Get the source code</a>
                </div>
                <ul className="divide-y rounded-3xl bg-surface px-5 md:px-8">
                    {PROMISES.map((p) => (
                        <li key={p.title} className="flex gap-4 py-5">
                            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-tint text-action"><Check size={17} strokeWidth={2.6} aria-hidden="true" /></span>
                            <span><b className="block font-display text-xl font-medium">{p.title}</b><span className="mt-1 block text-muted">{p.body}</span></span>
                        </li>
                    ))}
                </ul>
            </section>

            <section id="contact" className="mt-16 grid scroll-mt-32 gap-x-16 gap-y-8 md:mt-28 lg:grid-cols-[1fr_1.25fr]">
                <div>
                    <h2 className="text-3xl md:text-5xl">Get in touch</h2>
                    <p className="mt-4 max-w-md text-lg text-muted">
                        QbitCampus is made and looked after by <span className="font-medium text-ink">Sudipta Majumder</span>, a research scholar in physics at IIT Kharagpur working on quantum computing and quantum machine learning.
                    </p>
                    <ul className="mt-6 divide-y border-y">
                        {LINKS.map(({ name, note, href, icon: Icon }) => (
                            <li key={name}>
                                <a href={href} target="_blank" rel="noopener noreferrer" className="group flex min-h-16 items-center gap-4 py-2">
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-sunken transition-colors group-hover:bg-tint group-hover:text-action"><Icon size={21} aria-hidden="true" /></span>
                                    <span className="min-w-0 flex-1"><b className="block font-medium">{name}</b><span className="block text-base text-muted">{note}</span></span>
                                    <GoArrow out className="text-muted transition-colors group-hover:text-action" />
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
                <Contact />
            </section>
        </div>
    );
}
