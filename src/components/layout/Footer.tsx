import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { Brand } from "../common/Logo";
import Install from "../common/Install";
import ThemePicker from "../common/ThemePicker";
import { inApp } from "../../lib/app";
import { LEGAL } from "../../content/legal";

const EXPLORE = [
    { to: "/courses", label: "Courses" },
    { to: "/composer", label: "Circuit composer" },
    { to: "/playground", label: "Playground" },
    { to: "/hardware", label: "Hardware" },
];

const PROFILES = [
    { href: "https://github.com/sudipta-on", label: "GitHub", icon: FaGithub },
    { href: "https://linkedin.com/in/sudipta-majumder", label: "LinkedIn", icon: FaLinkedin },
];

const link = "inline-flex min-h-11 items-center gap-2 text-base text-muted transition-colors hover:text-ink md:min-h-9";

function Column({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div>
            <h2 className="mb-1 font-sans text-base font-semibold tracking-normal">{title}</h2>
            <ul>{children}</ul>
        </div>
    );
}

export default function Footer() {
    return (
        <footer className="border-t pb-[var(--tabbar)]">
            <div className="page">
                <div className="grid grid-cols-2 gap-x-6 gap-y-8 py-12 md:grid-cols-[1fr_auto_auto] md:gap-x-24 md:py-16">
                    <div className="max-md:col-span-2">
                        <Brand className="inline-flex" />
                        <p className="mt-2 max-w-64 text-base text-muted">Learn quantum computing by building it. Free and open source.</p>
                        <Install className="btn btn-quiet mt-5" />
                    </div>
                    {/* The installed app already has these as tabs */}
                    {!inApp && (
                        <Column title="Explore">
                            {EXPLORE.map((l) => <li key={l.to}><Link to={l.to} className={link}>{l.label}</Link></li>)}
                        </Column>
                    )}
                    <Column title="Contact">
                        <li><Link to="/about#contact" className={link}>Contact us</Link></li>
                        {PROFILES.map(({ href, label, icon: Icon }) => (
                            <li key={label}>
                                <a href={href} target="_blank" rel="noopener noreferrer" className={link}><Icon aria-hidden="true" /> {label}</a>
                            </li>
                        ))}
                    </Column>
                </div>
                <div className="flex flex-col gap-5 border-t py-6 sm:flex-row-reverse sm:items-center sm:justify-between">
                    <ThemePicker />
                    <div>
                        <ul className="flex flex-wrap gap-x-6">{LEGAL.map((p) => <li key={p.path}><Link to={p.path} className={link}>{p.name}</Link></li>)}</ul>
                        <p className="text-base text-muted">© {new Date().getFullYear()} QbitCampus. Designed and developed by Sudipta Majumder.</p>
                    </div>
                </div>
            </div>
        </footer>
    );
}
