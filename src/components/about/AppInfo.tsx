import { Link } from "react-router-dom";
import { ChevronRight, RefreshCw } from "lucide-react";
import { applyUpdate, checkUpdate, useOnline, useUpdate, type Update } from "../../lib/app";
import { LEGAL } from "../../content/legal";
import ThemePicker from "../common/ThemePicker";

const SAYS: Record<Update, [text: string, button: string]> = {
    none: ["You have the latest version.", "Check again"], checking: ["Looking for a newer version…", "Checking"], ready: ["A new version is ready.", "Update"], offline: ["Updates need a connection.", "Try again"],
};
const row = "flex min-h-14 items-center justify-between gap-4 px-5 py-2";

/** What the website keeps in its footer, for the installed app on a phone, which has none */
export default function AppInfo() {
    const [found, online] = [useUpdate(), useOnline()];
    const update = found === "ready" && !online ? "offline" : found;
    const [text, button] = SAYS[update];
    return (
        <section aria-label="This app" className="mt-10 md:hidden">
            <h2 className="text-2xl">This app</h2>
            <div className="mt-4 divide-y overflow-hidden rounded-3xl border bg-surface text-base">
                <div className={row}>
                    <span role="status">{text}</span>
                    <button onClick={update === "ready" ? applyUpdate : checkUpdate} aria-disabled={update === "checking"} className={`btn ${update === "ready" ? "btn-primary" : "btn-quiet"} !min-h-11 shrink-0 !px-4 text-base`}><RefreshCw size={16} aria-hidden="true" className={update === "checking" ? "animate-spin" : ""} /> {button}</button>
                </div>
                <div className="px-5 py-4"><p aria-hidden="true" className="mb-2.5 font-medium">Theme</p><ThemePicker /></div>
                <ul className="divide-y">
                    {LEGAL.map((p) => <li key={p.path}><Link to={p.path} className={`${row} font-medium outline-offset-[-4px] transition-colors hover:bg-sunken`}>{p.name}<ChevronRight size={19} aria-hidden="true" className="text-muted" /></Link></li>)}
                </ul>
            </div>
            <p className="mt-5 text-center text-base text-muted">© {new Date().getFullYear()} QbitCampus. Free and open source.<br />Designed and developed by Sudipta Majumder.</p>
        </section>
    );
}
