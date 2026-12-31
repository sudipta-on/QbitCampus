import { Link } from "react-router-dom";
import { Monitor, Moon, Sun } from "lucide-react";
import Slide from "../common/Slide";
import { useTheme } from "../common/ThemeProvider";
import { LEGAL } from "../../content/legal";

const THEMES = [["light", "Light theme", Sun], ["system", "Theme of this device", Monitor], ["dark", "Dark theme", Moon]] as const;

/** A slim strip under a full-window tool: the copyright, the policies, and the theme. */
export default function ToolFooter() {
    const { choice, setChoice } = useTheme();
    return (
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-t bg-bg px-4 max-lg:pt-1.5 lg:h-10">
            <div className="flex items-center gap-x-6 max-lg:contents">
                <p className="text-sm text-muted">© {new Date().getFullYear()} <span className="font-medium text-ink">QbitCampus</span></p>
                <nav aria-label="Policies" className="flex flex-wrap gap-x-5 max-lg:order-1 max-lg:w-full">
                    {LEGAL.map((p) => <Link key={p.path} to={p.path} className="flex items-center text-sm text-muted transition-colors hover:text-ink hover:underline max-lg:min-h-11">{p.name}</Link>)}
                </nav>
            </div>
            <Slide current={choice} role="group" aria-label="Theme" pill={<span className="absolute inset-0 rounded-md bg-surface shadow-sm" />} className="flex rounded-md bg-sunken p-0.5">
                {THEMES.map(([id, name, Icon]) => (
                    <button key={id} aria-pressed={choice === id} aria-label={name} title={name} onClick={() => setChoice(id)} className={`flex h-7 w-9 items-center justify-center transition-colors max-lg:h-10 max-lg:w-12 ${choice === id ? "text-ink" : "text-muted hover:text-ink"}`}><Icon size={15} aria-hidden="true" /></button>
                ))}
            </Slide>
        </footer>
    );
}
