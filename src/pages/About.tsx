import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import GoArrow from "../components/common/GoArrow";
import { FaGithub, FaGlobe, FaLinkedin } from "react-icons/fa";
import AppInfo from "../components/about/AppInfo";
import Contact from "../components/about/Contact";
import Free from "../components/about/Free";
import Packet from "../components/about/Packet";
import ThreeWays from "../components/about/ThreeWays";
import Pocket from "../components/home/Pocket";
import { inApp } from "../lib/app";

const LINKS = [
    { name: "LinkedIn", note: "For private messages", href: "https://www.linkedin.com/in/sudipta-majumder/", icon: FaLinkedin },
    { name: "Portfolio", note: "Research and projects", href: "https://sudipta-on.github.io/", icon: FaGlobe },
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

            <ThreeWays />
            <Free />
            {!inApp && <Pocket className="mt-16 overflow-hidden rounded-3xl border bg-surface px-5 py-10 md:mt-28 md:px-12 md:py-14" />}

            {/* The maker and the form are one panel, so it is clear who the message goes to */}
            <section id="contact" className="mt-16 scroll-mt-24 overflow-hidden rounded-3xl border bg-surface md:mt-28">
                <div className="dark cover cover-0 text-white">
                    <div className="grid gap-3 px-5 pb-6 pt-7 md:grid-cols-[auto_1fr] md:items-center md:gap-14 md:px-8 md:py-8">
                        <h2 className="text-3xl md:text-5xl">Get in touch</h2>
                        <p className="max-w-2xl text-white/90 md:justify-self-end">
                            QbitCampus is made and looked after by <span className="font-semibold text-white">Sudipta Majumder</span>, a research scholar in physics at IIT Kharagpur working on quantum computing and quantum machine learning.
                        </p>
                    </div>
                    <ul className="grid grid-cols-3 divide-x divide-white/20 border-t border-white/20">
                        {LINKS.map(({ name, note, href, icon: Icon }) => (
                            <li key={name}>
                                <a href={href} target="_blank" rel="noopener noreferrer" className="flex h-full min-h-16 items-center gap-3 px-2 py-3 outline-offset-[-4px] transition-colors hover:bg-white/10 focus-visible:outline-white max-md:flex-col max-md:justify-center max-md:gap-1.5 md:px-8">
                                    <Icon size={22} aria-hidden="true" className="shrink-0" />
                                    <span className="min-w-0 md:flex-1"><b className="block font-medium">{name}</b><span className="hidden text-base leading-snug text-white/85 md:block">{note}</span></span>
                                    <span className="flex max-lg:hidden"><GoArrow out /></span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
                <Contact />
            </section>
            {inApp && <AppInfo />}
        </div>
    );
}
