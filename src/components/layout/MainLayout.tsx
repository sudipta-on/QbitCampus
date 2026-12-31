import { useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import Navbar from "./Navbar";
import TabBar from "./TabBar";
import Footer from "./Footer";
import { NAV } from "./nav";
import { inApp } from "../../lib/app";
import { lastPage } from "../../lib/lastPage";

export default function MainLayout() {
    const { pathname } = useLocation();
    const navigation = useNavigationType();
    // The course reader has its own bottom toolbar, like a detail screen in an app
    const reading = pathname.startsWith("/courses/");

    useEffect(() => {
        if (navigation !== "POP") window.scrollTo(0, 0);
    }, [pathname, navigation]);

    useEffect(() => {
        Object.assign(lastPage, { path: pathname, name: NAV.find((n) => n.path === pathname)?.name ?? (reading ? "Course" : inApp ? "Courses" : "Home") });
    }, [pathname, reading]);

    return (
        <div className="flex min-h-dvh flex-col">
            <button
                onClick={() => document.getElementById("main")?.focus()}
                className="btn btn-primary fixed left-4 top-2 z-[60] -translate-y-24 focus-visible:translate-y-0"
            >
                Skip to content
            </button>
            <Navbar />
            <main id="main" tabIndex={-1} className={`flex-1 overflow-x-clip pt-[var(--topbar)] outline-none ${inApp ? "max-md:pb-[var(--tabbar)]" : ""}`}>
                <Outlet />
            </main>
            <Footer />
            {!reading && <TabBar />}
        </div>
    );
}
