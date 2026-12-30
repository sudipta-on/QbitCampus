import { motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "./ThemeProvider";

/** Sun slides across and turns into the moon. */
export default function ThemeSwitch({ compact = false }: { /** Only the icon, for the narrow bar of a tool */ compact?: boolean }) {
    const { theme, toggleTheme } = useTheme();
    const dark = theme === "dark";
    if (compact) return (
        <button role="switch" aria-checked={dark} aria-label="Dark theme" title={dark ? "Light theme" : "Dark theme"} onClick={toggleTheme} className="flex size-10 items-center justify-center rounded-md hover:bg-sunken">
            <motion.span initial={false} animate={{ rotate: dark ? 360 : 0 }} transition={{ type: "spring", stiffness: 380, damping: 28 }}>{dark ? <Moon size={18} /> : <Sun size={19} />}</motion.span>
        </button>
    );
    return (
        <button role="switch" aria-checked={dark} aria-label="Dark theme" onClick={toggleTheme} className="group flex h-11 items-center rounded-full px-1.5">
            <span className={`block h-8 w-14 rounded-full p-1 transition-colors ${dark ? "bg-tint" : "bg-line"}`}>
                <motion.span
                    initial={false} animate={{ x: dark ? 24 : 0, rotate: dark ? 360 : 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    className="flex size-6 items-center justify-center rounded-full bg-surface text-ink shadow-sm"
                >
                    {dark ? <Moon size={14} fill="currentColor" /> : <Sun size={15} className="transition-transform duration-500 group-hover:rotate-90" />}
                </motion.span>
            </span>
        </button>
    );
}
