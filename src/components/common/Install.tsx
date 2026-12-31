import { useState } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
import { install, useInstall } from "../../lib/app";
import Sheet from "./Sheet";

const STEPS = {
    ios: [<>Tap <b>Share</b> <Share size={18} aria-hidden="true" className="inline align-[-3px]" /> in your browser’s bar.</>, <>Scroll down and tap <b>Add to Home Screen</b> <SquarePlus size={18} aria-hidden="true" className="inline align-[-3px]" />.</>, <>Tap <b>Add</b>. Qbit Campus is now with your other apps.</>],
    android: [<>Open your browser’s menu, usually three dots in a corner.</>, <>Tap <b>Install app</b> or <b>Add to Home screen</b>.</>, <>Confirm. Qbit Campus is now with your other apps.</>],
    mac: [<>In the menu bar, open <b>File</b>.</>, <>Choose <b>Add to Dock</b>.</>, <>Click <b>Add</b>. Qbit Campus is now in your Dock.</>],
};

/** Installs the site as an app, or explains how where the browser doesn't allow a button. Shows nothing where neither works. */
export default function Install({ className = "btn btn-primary" }: { className?: string }) {
    const way = useInstall();
    const [open, setOpen] = useState(false);
    if (!way) return null;
    return (
        <>
            <button onClick={() => (way === "ask" ? install() : setOpen(true))} aria-haspopup="dialog" className={className}><Download size={18} aria-hidden="true" /> Install the app</button>
            {way !== "ask" && (
                <Sheet open={open} onClose={() => setOpen(false)} title="Install the app">
                    <ol className="space-y-4 pb-2 pt-1">
                        {STEPS[way].map((step, i) => (
                            <li key={i} className="flex gap-4 text-lg">
                                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-tint text-base font-semibold text-action">{i + 1}</span>
                                <span className="pt-0.5">{step}</span>
                            </li>
                        ))}
                    </ol>
                </Sheet>
            )}
        </>
    );
}
