/**
 * Web3Forms turns a message into an email to us. Its access key only lets someone send to our inbox:
 * it can't read messages or change anything, and the visitor's browser has to send it, so it can't be secret there.
 * It is still kept out of the repository, in .env.local and in the repository's secrets.
 */
const KEY: string | undefined = import.meta.env.VITE_WEB3FORMS_KEY;
const LAST = "qbitcampus-contact-sent";
const REST = 60_000; // between two messages from one browser

export interface Letter { topic: string; subject: string; message: string; name: string; email: string }
export type Outcome = "sent" | "wait" | "failed";

/** What to tell the writer when it didn't work */
export const TROUBLE: Record<Exclude<Outcome, "sent">, string> = {
    wait: "You’ve just sent a message. Wait a minute, then send this one.",
    failed: "Your message didn’t go through. Check your connection and try again. If you use an ad or tracker blocker, switch it off for this page. Your text is still here.",
};
export const isAddress = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text.trim());

/** Sends a message. `bait` is a box people don't see, so only a program ticks it: that one is dropped quietly. */
export async function post({ topic, subject, message, name, email }: Letter, bait: boolean): Promise<Outcome> {
    if (bait) return "sent";
    if (!KEY) return "failed";
    try { if (Date.now() - Number(localStorage.getItem(LAST)) < REST) return "wait"; } catch { /* storage blocked */ }
    // Sent as plain form data, because the browser would first ask permission to send JSON,
    // and Web3Forms' protection against robots can refuse that question
    const form = new FormData();
    for (const [field, value] of Object.entries({ access_key: KEY, subject: `QbitCampus, ${topic}: ${subject}`, topic, message, name, email })) if (value) form.set(field, value);
    try {
        const answer = await fetch("https://api.web3forms.com/submit", {
            method: "POST", headers: { Accept: "application/json" }, referrerPolicy: "strict-origin", credentials: "omit", signal: AbortSignal.timeout(15_000),
            body: form,
        });
        if (answer.status === 429) return "wait";
        const said = await answer.json();
        if (!answer.ok || !said.success) return "failed";
    } catch { return "failed"; }
    try { localStorage.setItem(LAST, String(Date.now())); } catch { /* storage blocked */ }
    return "sent";
}
