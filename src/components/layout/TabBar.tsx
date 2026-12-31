import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { TABS } from "./nav";

/** Phone navigation. Tapping the tab you are on scrolls it back to the top. */
export default function TabBar() {
    return (
        <nav
            aria-label="Main"
            className="bar-surface fixed inset-x-0 bottom-0 z-40 grid h-[var(--tabbar)] auto-cols-fr grid-flow-col border-t pb-[var(--safe-b)] md:hidden"
        >
            {TABS.map(({ name, path, icon: Icon }) => (
                <NavLink key={path} to={path} end={path === "/"} className="outline-offset-[-4px]">
                    {({ isActive }) => (
                        <span
                            onClick={() => isActive && window.scrollTo({ top: 0, behavior: "smooth" })}
                            className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-medium transition-transform active:scale-90 ${isActive ? "text-ink" : "text-muted"}`}
                        >
                            <span className="relative flex h-7 w-14 items-center justify-center">
                                {isActive && (
                                    <motion.span
                                        layoutId="tab"
                                        transition={{ type: "spring", stiffness: 480, damping: 36 }}
                                        className="absolute inset-0 rounded-full spectrum"
                                    />
                                )}
                                <Icon size={21} aria-hidden="true" className={`relative ${isActive ? "text-white" : ""}`} />
                            </span>
                            {name}
                        </span>
                    )}
                </NavLink>
            ))}
        </nav>
    );
}
