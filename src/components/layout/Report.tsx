import { useEffect, useRef, useState } from "react";
import { Bug, Check, ChevronDown, LoaderCircle, Send } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { field } from "../common/field";
import Sheet from "../common/Sheet";
import { ISSUES } from "../../content/legal";
import { isAddress, post, TROUBLE, type Outcome } from "../../lib/contact";

/** What helps us find the problem, so nobody has to describe their own device */
const about = (path: string) => [
    ["Page", path],
    ["Window", `${innerWidth} by ${innerHeight}, ${document.documentElement.classList.contains("dark") ? "dark" : "light"} theme`],
    ["Browser", navigator.userAgent],
];

/** Tells us about a problem from the page it is on. What was typed stays when the window is closed. */
export default function Report() {
    const { pathname } = useLocation();
    const [open, setOpen] = useState(false);
    const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
    const [message, setMessage] = useState("");
    const [email, setEmail] = useState("");
    const [checked, setChecked] = useState(false); // Send was pressed, so mistakes may show
    const [state, setState] = useState<"writing" | "sending" | Outcome>("writing");
    const area = useRef<HTMLTextAreaElement>(null);
    const address = useRef<HTMLInputElement>(null);
    const bait = useRef<HTMLInputElement>(null);
    const thanks = useRef<HTMLParagraphElement>(null);
    const empty = !message.trim();
    const wrong = !!email.trim() && !isAddress(email);
    useEffect(() => { if (open) (state === "sent" ? thanks.current : state === "writing" ? area.current : null)?.focus(); }, [open, state]);

    const show = (e: React.MouseEvent) => {
        const box = e.currentTarget.getBoundingClientRect();
        setFrom({ x: box.left, y: box.bottom + 8 });
        if (state !== "sending") { setState("writing"); setChecked(false); }
        setOpen(true);
    };
    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (state === "sending") return;
        setChecked(true);
        if (empty) { area.current?.focus(); return; }
        if (wrong) { address.current?.focus(); return; }
        setState("sending");
        const text = message.trim();
        const outcome = await post({ topic: "Problem", subject: text.split("\n")[0].slice(0, 60), message: `${text}\n\n${about(pathname).map((d) => d.join(": ")).join("\n")}`, name: "", email: email.trim() }, bait.current?.checked ?? false);
        if (outcome === "sent") setMessage("");
        setState(outcome);
    };

    return (
        <>
            <button onClick={show} aria-haspopup="dialog" aria-label="Report a bug" title="Report a bug" className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-base font-medium text-muted transition-colors hover:bg-sunken hover:text-ink lg:px-3.5">
                <Bug size={20} aria-hidden="true" /><span className="max-lg:hidden">Report a bug</span>
            </button>
            <Sheet open={open} onClose={() => setOpen(false)} title="Report a bug" from={from}>
                {!open ? null : state === "sent" ? (
                    <div className="pb-1 pt-2">
                        <span className="flex size-12 items-center justify-center rounded-full bg-tint text-action"><Check size={25} aria-hidden="true" /></span>
                        <p ref={thanks} tabIndex={-1} className="mt-4 text-lg font-medium outline-none">Report sent. Thank you.</p>
                        <p className="mt-1 text-base text-muted">{email.trim() ? "If we have a question, we’ll write to you." : "We’ll look into it."}</p>
                        <button onClick={() => setOpen(false)} className="btn btn-primary mt-5">Done</button>
                    </div>
                ) : (
                    <form noValidate onSubmit={send} aria-label="Report a bug" className="relative">
                        <label htmlFor="bug-message" className="block text-base font-medium">What went wrong?</label>
                        <p id="bug-hint" className="text-base text-muted">What did you do, and what happened instead?</p>
                        <textarea ref={area} id="bug-message" value={message} rows={4} maxLength={2000} onChange={(e) => setMessage(e.target.value)} aria-invalid={checked && empty} aria-describedby={checked && empty ? "bug-missing" : "bug-hint"} className={`${field} min-h-28 resize-y py-3 ${checked && empty ? "border-danger" : ""}`} />
                        {checked && empty && <p id="bug-missing" role="alert" className="mt-1.5 text-base font-medium text-danger">Write what went wrong first.</p>}
                        <label className="mt-4 block text-base font-medium">Email <span className="font-normal text-muted">(if you want an answer)</span>
                            <input ref={address} type="email" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={checked && wrong} aria-describedby={checked && wrong ? "bug-address" : undefined} className={`${field} h-12 font-normal ${checked && wrong ? "border-danger" : ""}`} />
                        </label>
                        {checked && wrong && <p id="bug-address" role="alert" className="mt-1.5 text-base font-medium text-danger">Check the address, for example name@example.com.</p>}
                        {/* Nobody sees or reaches this one, so whatever ticks it is a program */}
                        <input ref={bait} type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" className="hidden" />
                        <details className="group mt-4 text-base">
                            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-muted hover:text-ink [&::-webkit-details-marker]:hidden">Your page, window size and browser are sent too<ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" /></summary>
                            <dl className="space-y-1 rounded-xl bg-sunken px-4 py-3">{about(pathname).map(([k, v]) => <div key={k} className="flex gap-3"><dt className="w-16 shrink-0 text-muted">{k}</dt><dd className="min-w-0 [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>
                        </details>
                        {(state === "wait" || state === "failed") && <p role="alert" className="mt-3 rounded-xl border border-danger px-4 py-3 text-base">{TROUBLE[state]}{state === "failed" && <> You can also <a href={ISSUES} target="_blank" rel="noopener noreferrer" className="text-link">report it on GitHub</a>, where everyone can read it.</>}</p>}
                        <button aria-disabled={state === "sending"} className="btn btn-primary mt-3 w-full aria-disabled:opacity-70">{state === "sending" ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <Send size={17} aria-hidden="true" />} {state === "sending" ? "Sending…" : "Send report"}</button>
                        <p className="mt-4 text-base text-muted">A question or an idea instead? <Link to="/about#contact" onClick={() => setOpen(false)} className="text-link">Contact us</Link>. How we use messages is in <Link to="/privacy" onClick={() => setOpen(false)} className="text-link">Privacy</Link>.</p>
                    </form>
                )}
            </Sheet>
        </>
    );
}
