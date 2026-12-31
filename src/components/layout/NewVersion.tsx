import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { applyUpdate, useOnline, useUpdate } from "../../lib/app";
import Logo from "../common/Logo";
import Sheet from "../common/Sheet";

/** How long "Remind me later" lasts if the app is never closed. Opening it afresh reminds straight away */
const LATER = 4 * 60 * 60_000;

/** In the installed app, an alert when a newer version is waiting and there is a connection to fetch it */
export default function NewVersion() {
    const [ready, online] = [useUpdate() === "ready", useOnline()];
    const [started, setStarted] = useState(false); // the opening animation is over
    const [later, setLater] = useState<number | null>(null);
    const [going, setGoing] = useState(false);
    useEffect(() => {
        if (!ready || started) return;
        const timer = setInterval(() => { if (!document.getElementById("splash")) setStarted(true); }, 250);
        return () => clearInterval(timer);
    }, [ready, started]);
    // Asks again when the app is brought back after a while
    useEffect(() => {
        if (later === null) return;
        const back = () => { if (document.visibilityState === "visible" && Date.now() - later > LATER) setLater(null); };
        document.addEventListener("visibilitychange", back);
        return () => document.removeEventListener("visibilitychange", back);
    }, [later]);
    // Losing the connection also closes the sheet, and that is not an answer: it comes back with the connection
    const remind = () => { if (!going && navigator.onLine) setLater(Date.now()); };
    return (
        <Sheet open={ready && online && started && later === null} onClose={remind} title="Update available">
            <div className="flex items-start gap-4 pt-1">
                <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-sunken"><Logo size={34} /></span>
                <p className="text-base text-muted">A new version of QbitCampus is ready. It takes a few seconds, and your circuits and progress stay as they are.</p>
            </div>
            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                <button onClick={() => { setGoing(true); applyUpdate(); }} disabled={going} className="btn btn-primary w-full sm:order-2"><RefreshCw size={17} aria-hidden="true" className={going ? "animate-spin" : ""} /> {going ? "Updating" : "Update now"}</button>
                <button onClick={remind} disabled={going} className="btn btn-quiet w-full">Remind me later</button>
            </div>
        </Sheet>
    );
}
