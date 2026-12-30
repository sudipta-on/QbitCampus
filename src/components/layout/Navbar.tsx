import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowLeft, Info } from "lucide-react";
import { Brand } from "../common/Logo";
import Slide from "../common/Slide";
import ThemeSwitch from "../common/ThemeSwitch";
import { inApp } from "../../lib/app";
import { courses } from "../../lib/courses";
import { NAV } from "./nav";
import Report from "./Report";

const linkStyle = ({ isActive }: { isActive: boolean }) =>
    `flex h-full items-center px-2 text-base font-medium transition-colors hover:text-ink min-[56rem]:px-4 ${isActive ? "text-ink" : "text-muted"}`;

export default function Navbar() {
    const { pathname } = useLocation();
    const reading = pathname.startsWith("/courses/");
    const course = reading ? courses.find((c) => pathname === `/courses/${c.id}`) : undefined;

    // At the very top the bar is part of the page. Once something slides under it, it turns to glass
    const [under, setUnder] = useState(false);
    useEffect(() => {
        const read = () => setUnder(scrollY > 8);
        read();
        addEventListener("scroll", read, { passive: true });
        return () => removeEventListener("scroll", read);
    }, []);

    return (
        <header data-under={under || undefined} className="topbar fixed inset-x-0 top-0 z-40">
            <div className="page flex h-[var(--topbar)] items-center justify-between gap-3 pt-[var(--safe-t)] max-md:px-3 md:grid md:grid-cols-[1fr_auto_1fr]">
                {reading && (
                    <div className="flex min-w-0 items-center gap-1 md:hidden">
                        <Link to="/courses" className="icon-btn shrink-0" aria-label="Back to courses">
                            <ArrowLeft size={22} />
                        </Link>
                        <span className="truncate font-display text-lg font-semibold">{course?.title ?? "Course"}</span>
                    </div>
                )}
                <Brand className={`max-md:pl-2 ${reading ? "hidden md:flex" : "flex"}`} />

                <Slide
                    as="nav" follow aria-label="Main" current={pathname} className="hidden h-full items-center md:flex"
                    pill={<span className="absolute inset-x-2 bottom-0 h-0.5 bg-excited min-[56rem]:inset-x-4" />}
                >
                    {NAV.slice(1).map((item) => <NavLink key={item.path} to={item.path} className={linkStyle}>{item.name}</NavLink>)}
                </Slide>

                <div className="flex shrink-0 items-center justify-self-end min-[56rem]:gap-2 md:-mr-1.5">
                    {!inApp && (
                        <Link to="/about" className="icon-btn md:hidden" aria-label="About QbitCampus">
                            <Info size={21} />
                        </Link>
                    )}
                    <Report />
                    {/* The narrowest phones have room for the icon only */}
                    <span className="min-[23rem]:hidden [&>button]:size-11"><ThemeSwitch compact /></span>
                    <span className="max-[23rem]:hidden"><ThemeSwitch /></span>
                </div>
            </div>
        </header>
    );
}
