import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import NewVersion from "./components/layout/NewVersion";
import Router from "./router";
import { inApp } from "./lib/app";
import { preloadScreens } from "./router/screens";
import { describePage } from "./lib/seo";

export default function App() {
    const { pathname } = useLocation();
    useEffect(() => describePage(pathname), [pathname]);

    // Fetch the other tabs once the first screen is up, so switching feels instant
    useEffect(() => {
        const timer = setTimeout(preloadScreens, 1500);
        return () => clearTimeout(timer);
    }, []);

    return (
        <MotionConfig reducedMotion="user">
            <Router />
            {inApp && <NewVersion />}
        </MotionConfig>
    );
}
