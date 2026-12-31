import { Link } from "react-router-dom";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { Brand } from "../common/Logo";
import Install from "../common/Install";
import ThemePicker from "../common/ThemePicker";
import { inApp, OFFER_APP } from "../../lib/app";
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

const legal = LEGAL.map((p) => <li key={p.path}><Link to={p.path} className={link}>{p.name}</Link></li>);
const profiles = PROFILES.map(({ href, label, icon: Icon }) => <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className="flex size-11 md:size-10 items-center justify-center rounded-lg text-xl text-muted transition-colors hover:bg-sunken hover:text-ink"><Icon aria-hidden="true" /></a>);
const rights = `© ${new Date().getFullYear()} QbitCampus. Designed and developed by Sudipta Majumder.`;

/** Wide screens: everything in two short lines. The navbar has the rest */
const Wide = () => (
    <div className="page py-5 max-md:hidden">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
            <Brand className="inline-flex" />
            <ul className="flex flex-wrap gap-x-6">
                {!inApp && EXPLORE.map((l) => <li key={l.to}><Link to={l.to} className={link}>{l.label}</Link></li>)}
                <li><Link to="/about#contact" className={link}>Contact us</Link></li>
            </ul>
            <div className="ml-auto flex items-center gap-1">
                {OFFER_APP && <Install className="btn btn-quiet mr-2" />}
                {profiles}
                <span className="ml-3"><ThemePicker small /></span>
            </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8">
            <p className="text-base text-muted">{rights}</p>
            <ul className="flex flex-wrap gap-x-6">{legal}</ul>
        </div>
    </div>
);

/** Phones: three short rows, as the bottom bar has the pages.
    The installed app does without it there: About holds the same things (see about/AppInfo) */
export default function Footer() {
    return (
        <footer className={`border-t pb-[var(--tabbar)] ${inApp ? "max-md:hidden" : ""}`}>
            <Wide />
            <div className="page py-3 md:hidden">
                <div className="flex items-center justify-between gap-2">
                    <Brand className="inline-flex" />
                    <ThemePicker small />
                </div>
                {OFFER_APP && <Install className="btn btn-quiet mt-3" />}
                <ul className="mt-1 flex flex-wrap justify-between gap-x-3 [&_a]:text-sm"><li><Link to="/about#contact" className={link}>Contact</Link></li>{legal}</ul>
                <div className="flex items-center justify-between gap-4">
                    <p className="text-sm text-muted">{rights}</p>
                    <div className="-mr-2.5 flex shrink-0">{profiles}</div>
                </div>
            </div>
        </footer>
    );
}
