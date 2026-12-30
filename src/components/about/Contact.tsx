import { useEffect, useRef, useState } from "react";
import { Bug, Check, Copy, Handshake, Lightbulb, LoaderCircle, MessageCircleQuestion, Send } from "lucide-react";
import { field } from "../common/field";
import { isAddress, post, TROUBLE, type Outcome } from "../../lib/contact";

const TOPICS = [
    { name: "Question", icon: MessageCircleQuestion, hint: "Something in a course or tool that isn’t clear? Say which page it’s on." },
    { name: "Problem", icon: Bug, hint: "What did you do, what did you expect, and what happened instead?" },
    { name: "Idea", icon: Lightbulb, hint: "What would you like to learn or try here that you can’t yet?" },
    { name: "Work together", icon: Handshake, hint: "Teaching with QbitCampus, or want to add to it? Say what you have in mind." },
];
const MOST = 2000;

/** A message that goes straight to our inbox. */
export default function Contact() {
    const [topic, setTopic] = useState(0);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [checked, setChecked] = useState(false); // Send was pressed, so mistakes may show
    const [state, setState] = useState<"writing" | "sending" | Outcome>("writing");
    const [copied, setCopied] = useState(false);
    const area = useRef<HTMLTextAreaElement>(null);
    const address = useRef<HTMLInputElement>(null);
    const bait = useRef<HTMLInputElement>(null);
    const thanks = useRef<HTMLHeadingElement>(null);
    const { name: about, hint } = TOPICS[topic];
    const empty = !message.trim();
    const wrong = !!email.trim() && !isAddress(email);
    const title = subject.trim() || message.trim().split("\n")[0].slice(0, 60);
    useEffect(() => { if (state === "sent") thanks.current?.focus(); }, [state]);

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (state === "sending") return;
        setChecked(true);
        if (wrong) { address.current?.focus(); return; }
        if (empty) { area.current?.focus(); return; }
        setState("sending");
        setState(await post({ topic: about, subject: title, message: message.trim(), name: name.trim(), email: email.trim() }, bait.current?.checked ?? false));
    };
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(message.trim());
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch { area.current?.select(); }
    };

    if (state === "sent") return (
        <div className="flex min-h-80 flex-col items-start justify-center px-5 py-8 md:p-8">
            <span className="flex size-14 items-center justify-center rounded-full bg-tint text-action"><Check size={28} aria-hidden="true" /></span>
            <h3 ref={thanks} tabIndex={-1} className="mt-5 text-2xl outline-none md:text-3xl">Message sent</h3>
            <p className="mt-2 max-w-md text-lg text-muted">{email.trim() ? <>Thank you. The answer will come to <span className="text-ink [overflow-wrap:anywhere]">{email.trim()}</span>.</> : "Thank you. You left no email address, so we can read it but not answer."}</p>
            <button onClick={() => { setMessage(""); setSubject(""); setChecked(false); setState("writing"); }} className="btn btn-quiet mt-6">Write another</button>
        </div>
    );
    return (
        <form noValidate onSubmit={send} aria-label="Write a message" className="relative grid gap-5 px-5 py-6 md:p-8 lg:grid-cols-2 lg:gap-8">
            <div>
                <fieldset>
                    <legend className="text-base font-medium">What is it about?</legend>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                        {TOPICS.map((t, i) => (
                            <label key={t.name} className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-base leading-tight transition-colors hover:border-wire has-checked:border-action has-checked:bg-tint has-checked:font-medium has-checked:text-action has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-action">
                                <input type="radio" name="topic" checked={i === topic} onChange={() => setTopic(i)} className="sr-only" />
                                <t.icon size={19} aria-hidden="true" className="shrink-0" />{t.name}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2">
                    <label className="block text-base font-medium">Name <span className="font-normal text-muted">(optional)</span>
                        <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="name" className={`${field} h-12 font-normal`} />
                    </label>
                    <div>
                        <label className="block text-base font-medium">Email <span className="font-normal text-muted">(for a reply)</span>
                            <input ref={address} type="email" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={checked && wrong} aria-describedby={checked && wrong ? "contact-address" : undefined} className={`${field} h-12 font-normal ${checked && wrong ? "border-danger" : ""}`} />
                        </label>
                        {checked && wrong && <p id="contact-address" role="alert" className="mt-1.5 text-base font-medium text-danger">Check the address, for example name@example.com.</p>}
                    </div>
                </div>
                <label className="mt-5 block text-base font-medium">
                    Subject <span className="font-normal text-muted">(optional)</span>
                    <input value={subject} maxLength={100} onChange={(e) => setSubject(e.target.value)} autoComplete="off" className={`${field} h-12 font-normal`} />
                </label>
            </div>
            {/* The message takes whatever height the details beside it need */}
            <div className="flex flex-col">
                <label htmlFor="contact-message" className="block text-base font-medium">Message</label>
                <p id="contact-hint" className="text-base text-muted">{hint}</p>
                <textarea
                    ref={area} id="contact-message" value={message} rows={5} maxLength={MOST} aria-invalid={checked && empty} aria-describedby={checked && empty ? "contact-missing" : "contact-hint"}
                    onChange={(e) => setMessage(e.target.value)} className={`${field} min-h-32 flex-1 resize-y py-3 ${checked && empty ? "border-danger" : ""}`}
                />
                {checked && empty && <p id="contact-missing" role="alert" className="mt-1.5 text-base font-medium text-danger">Write your message first.</p>}
                {/* Nobody sees or reaches this one, so whatever ticks it is a program */}
                <input ref={bait} type="checkbox" name="botcheck" tabIndex={-1} aria-hidden="true" className="hidden" />
                {(state === "wait" || state === "failed") && <p role="alert" className="mt-4 rounded-xl border border-danger px-4 py-3 text-base">{TROUBLE[state]}</p>}
                <div className="mt-5 flex flex-wrap gap-2.5">
                    <button aria-disabled={state === "sending"} className="btn btn-primary max-sm:w-full aria-disabled:opacity-70">{state === "sending" ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin" /> : <Send size={17} aria-hidden="true" />} {state === "sending" ? "Sending…" : "Send message"}</button>
                    {state === "failed" && <button type="button" onClick={copy} className="btn btn-quiet max-sm:w-full">{copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}<span aria-live="polite">{copied ? "Copied" : "Copy message"}</span></button>}
                </div>
            </div>
        </form>
    );
}
