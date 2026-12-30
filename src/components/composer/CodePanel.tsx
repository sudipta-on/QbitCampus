import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, PanelRightClose, WandSparkles } from "lucide-react";
import Menu from "../common/Menu";
import { download } from "../../lib/download";
import type { CodeLine, Language } from "../../lib/composer";
import type { Trouble } from "../../lib/qiskit";

/** What the Qiskit side needs to be written in */
export interface Writing {
    text: string;
    /** Ids of the operations each line makes */
    made: number[][];
    troubles: Trouble[];
    /** Import lines Qiskit would need */
    missing: string[];
    /** Whether anything differs from the code the composer writes itself */
    own: boolean;
    /** With the time it was typed, in milliseconds */
    onText: (text: string, time: number) => void;
    onTidy: () => void;
    onPick: (ids: number[]) => void;
}
interface Props {
    lines: CodeLine[];
    language: Language;
    selected: number[];
    writing: Writing;
    onLanguage: (l: Language) => void;
    onSelect: (id: number) => void;
    onClose: () => void;
    /** Says what was done in the floating alert */
    onSaid: (what: "copied" | "saved", file: string) => void;
    /** Name for the downloaded file, without its ending */
    file: string;
}

const LANGUAGES: Record<Language, string> = { qiskit: "Qiskit", qasm: "OpenQASM 3" };
const tool = "flex size-10 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink max-lg:size-11";
const small = "flex h-10 shrink-0 items-center gap-2 rounded-md px-2.5 text-sm font-medium text-action transition-colors hover:bg-tint max-lg:h-11";

const PIECES = /(#.*$)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?)|\b(from|import|as|for|in|with|if|else|while|def|return|True|False|None)\b|(\b\d+\.?\d*(?:e[+-]?\d+)?\b)/g;
/** One line with its comments, text, keywords and numbers coloured */
function Painted({ line }: { line: string }) {
    const out: React.ReactNode[] = [];
    let from = 0;
    for (const m of line.matchAll(PIECES)) {
        out.push(line.slice(from, m.index));
        out.push(<span key={m.index} className={m[1] ? "text-muted" : m[2] ? "text-phase" : m[3] ? "text-action" : "text-excited-ink"}>{m[0]}</span>);
        from = m.index + m[0].length;
    }
    return <>{out}{line.slice(from) || (from ? "" : "\u200b")}</>;
}

/** The code to type in: coloured lines underneath, and a clear text field exactly on top */
function Editor({ writing, selected }: { writing: Writing; selected: number[] }) {
    const { text, made, troubles, missing, onText, onPick } = writing;
    const field = useRef<HTMLTextAreaElement>(null);
    const [caret, setCaret] = useState(-1);
    const [typing, setTyping] = useState(0); // counts keystrokes, and falls to 0 after a pause
    useEffect(() => {
        if (!typing) return;
        const timer = setTimeout(() => setTyping(0), 700);
        return () => clearTimeout(timer);
    }, [typing]);

    const lines = text.split("\n");
    const lineAt = (at: number) => text.slice(0, at).split("\n").length - 1;
    // A line being typed is always wrong until it's finished, so it is left in peace meanwhile
    const shown = typing ? troubles.filter((t) => caret < t.line || caret > t.until) : troubles;
    const bad = new Set(shown.flatMap((t) => Array.from({ length: t.until - t.line + 1 }, (_, i) => t.line + i)));

    /** The gates of the line the cursor went to are chosen on the circuit */
    const visit = () => {
        const el = field.current!;
        setCaret(lineAt(el.selectionStart));
        if (el.selectionStart !== el.selectionEnd || matchMedia("(pointer: coarse)").matches) return;
        const ids = made[lineAt(el.selectionStart)] ?? [];
        if (ids.length && ids.join() !== selected.join()) onPick(ids);
    };
    const jump = (line: number) => {
        const el = field.current!;
        const at = lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0);
        el.focus();
        el.setSelectionRange(at, at + lines[line].length);
        setCaret(line);
    };
    const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key !== "Enter" || e.nativeEvent.isComposing || e.metaKey || e.ctrlKey) return;
        const before = text.slice(0, e.currentTarget.selectionStart).split("\n").at(-1)!;
        const indent = /^\s*/.exec(before)![0] + (/:\s*(#.*)?$/.test(before) ? "    " : "");
        if (!indent) return;
        e.preventDefault();
        document.execCommand("insertText", false, `\n${indent}`); // the browser's own undo keeps working
    };

    return (
        <>
            <div className="flex-1 overflow-auto max-lg:min-h-48 lg:min-h-0 pb-3 pt-1 font-mono text-sm leading-7 max-lg:text-base max-lg:leading-7">
                <div className="flex min-h-full w-max min-w-full">
                    <div aria-hidden="true" className="sticky left-0 z-10 w-9 shrink-0 select-none bg-surface pr-2.5 text-right text-muted">
                        {lines.map((_, i) => <div key={i} className={bad.has(i) ? "font-semibold text-danger" : ""}>{i + 1}</div>)}
                    </div>
                    <div className="relative flex-1">
                        <div aria-hidden="true" data-code className="pointer-events-none whitespace-pre">
                            {lines.map((l, i) => (
                                <div key={i} data-bad={bad.has(i) || undefined} className={`rounded-sm pr-6 ${bad.has(i) ? "bg-danger/12" : made[i]?.some((id) => selected.includes(id)) ? "bg-tint" : ""}`}>
                                    <span className={bad.has(i) ? "underline decoration-danger decoration-wavy decoration-1 underline-offset-4" : ""}><Painted line={l} /></span>
                                </div>
                            ))}
                        </div>
                        <textarea
                            ref={field} value={text} wrap="off" spellCheck={false} autoComplete="off" autoCapitalize="off" autoCorrect="off" aria-label="Qiskit code" aria-invalid={troubles.length > 0}
                            onChange={(e) => { setCaret(e.target.value.slice(0, e.target.selectionStart).split("\n").length - 1); setTyping((n) => n + 1); onText(e.target.value, e.timeStamp); }}
                            onKeyDown={onKey} onClick={visit} onKeyUp={(e) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) visit(); }}
                            className="absolute inset-0 block size-full resize-none overflow-hidden whitespace-pre bg-transparent p-0 text-transparent caret-ink outline-none selection:bg-action/25 selection:text-transparent"
                        />
                    </div>
                </div>
            </div>
            <div role="status" className={`max-h-[min(10rem,45%)] shrink-0 overflow-y-auto bg-bg text-sm max-lg:max-h-40 ${shown.length || (missing.length && !typing) ? "border-t" : ""}`}>
                {shown.length > 0 && (
                    <ul aria-label="Lines left out" className="py-1">
                        {shown.map((t) => (
                            <li key={`${t.line}${t.says}`}>
                                <button onClick={() => jump(t.line)} className="block w-full px-4 py-1.5 text-left leading-snug hover:bg-sunken max-lg:min-h-11">
                                    <span className="font-semibold text-danger">Line {t.line + 1}{t.until > t.line ? ` to ${t.until + 1}` : ""} ignored.</span> {t.says}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {missing.length > 0 && !typing && (
                    <div className="flex flex-wrap items-center gap-x-3 px-4 py-1.5">
                        <p className="min-w-0 flex-1 basis-40">Qiskit also needs <code className="font-mono">{missing.join(", ")}</code> at the top.</p>
                        <button onClick={(e) => onText(`${missing.join("\n")}\n${text}`, e.timeStamp)} className="h-9 rounded-md px-2.5 font-medium text-action hover:bg-tint max-lg:h-11">Add {missing.length > 1 ? "them" : "it"}</button>
                    </div>
                )}
            </div>
        </>
    );
}

export default function CodePanel({ lines, language, selected, writing, onLanguage, onSelect, onClose, onSaid, file }: Props) {
    const [copied, setCopied] = useState(false);
    const text = language === "qiskit" ? writing.text.replace(/\n*$/, "\n") : lines.map((l) => l.text).join("\n") + "\n";

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            onSaid("copied", LANGUAGES[language]);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Clipboard blocked: the code can still be selected or downloaded
        }
    };
    const filename = `${file}.${language === "qasm" ? "qasm" : "py"}`;
    const save = () => { download(filename, text); onSaid("saved", filename); };

    return (
        <section className="flex h-full min-w-0 flex-col overflow-hidden" aria-label="Code">
            <div className="flex items-center gap-1 border-b bg-bg px-2 lg:h-12">
                <Menu
                    name={`Code language, ${LANGUAGES[language]}`} label={<span className="truncate">{LANGUAGES[language]}</span>}
                    items={[{ label: LANGUAGES.qiskit, note: "Type here to change the circuit", selected: language === "qiskit", onSelect: () => onLanguage("qiskit") }, { label: LANGUAGES.qasm, note: "To read and copy", selected: language === "qasm", onSelect: () => onLanguage("qasm") }]}
                    className="flex h-10 min-w-0 items-center gap-1.5 rounded-md px-2.5 text-base font-medium transition-colors hover:bg-sunken aria-expanded:bg-sunken max-lg:h-11"
                />
                <button onClick={save} aria-label="Download" title={`Download ${filename}`} className={`${tool} ml-auto`}><Download size={18} /></button>
                <button onClick={onClose} aria-label="Hide code" title="Hide code (C)" className={`${tool} max-lg:hidden`}><PanelRightClose size={19} /></button>
            </div>
            <div className="flex shrink-0 items-center justify-end gap-1 pl-4 pr-2 pt-1.5">
                <span className="mr-auto min-w-0 truncate font-mono text-sm text-muted" title={filename}>{filename}</span>
                {language === "qiskit" && writing.own && <button onClick={writing.onTidy} title="Write the code afresh from the circuit. Comments, loops and ignored lines go" className={small}><WandSparkles size={16} aria-hidden="true" />Tidy</button>}
                <button onClick={copy} className={small}>
                    {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}<span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
                </button>
            </div>
            {language === "qiskit" ? <Editor writing={writing} selected={selected} /> : (
                <ol className="flex-1 overflow-auto max-lg:min-h-48 lg:min-h-0 pb-3 pt-1 font-mono text-sm">
                    {lines.map((l, i) => (
                        <li key={i} className="flex min-w-max">
                            <span aria-hidden="true" className="w-9 shrink-0 select-none pr-2.5 text-right leading-7 text-muted">{i + 1}</span>
                            {l.op === undefined
                                ? <code className="whitespace-pre pr-4 leading-7">{l.text}</code>
                                : (
                                    <button onClick={() => onSelect(l.op!)} aria-pressed={selected.includes(l.op)} className={`flex-1 whitespace-pre rounded-sm pr-4 text-left leading-7 outline-offset-[-2px] ${selected.includes(l.op) ? "bg-tint text-action" : "hover:bg-sunken"}`}>
                                        <code>{l.text}</code>
                                    </button>
                                )}
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
