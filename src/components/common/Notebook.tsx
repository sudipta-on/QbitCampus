import { memo, useMemo, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy } from "lucide-react";
import { joined, normalizeMath, pngSize, rehypeCleanStyles, type NotebookCell, type NotebookOutput } from "../../lib/notebook";

// The site uses hash routing, so "#section" links must scroll instead of navigate
const COMPONENTS: Components = {
    a({ href, children, id, className, title }) {
        const props = { id, className, title };
        if (href?.startsWith("#")) {
            return (
                <a
                    {...props}
                    href={href}
                    onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ behavior: "smooth" });
                    }}
                >
                    {children}
                </a>
            );
        }
        return <a {...props} href={href} target={href ? "_blank" : undefined} rel="noopener noreferrer">{children}</a>;
    },
    img({ src, alt, title }) {
        const inside = typeof src === "string" ? src.match(/^data:image\/png;base64,(.*)$/s)?.[1] : undefined;
        return <img src={src} title={title} alt={alt ?? ""} {...(inside && pngSize(inside))} loading="lazy" decoding="async" referrerPolicy="no-referrer" />;
    },
};

// Notebooks are written in raw HTML. Only plain content gets through: no scripts,
// frames, forms or event handlers. rehypeCleanStyles then trims the styles further.
const SAFE: typeof defaultSchema = {
    ...defaultSchema,
    clobber: [], // keep ids as written, because in-page links point at them
    attributes: { ...defaultSchema.attributes, "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "style", "id"], code: ["className"] },
    protocols: { ...defaultSchema.protocols, src: ["http", "https", "data"] },
};

// Notebooks embed figures as data: URLs, which react-markdown strips by default
const urlTransform = (url: string) => (/^(https?:|mailto:|#|data:image\/)/i.test(url) ? url : "");

export function Markdown({ source }: { source: string }) {
    return (
        <div className="nb-md">
            <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeRaw, [rehypeSanitize, SAFE], rehypeCleanStyles, rehypeKatex]}
                components={COMPONENTS}
                urlTransform={urlTransform}
            >
                {source}
            </ReactMarkdown>
        </div>
    );
}

function Output({ output }: { output: NotebookOutput }) {
    const png = joined(output.data?.["image/png"]);
    const latex = joined(output.data?.["text/latex"]);
    const text = joined(output.text) || joined(output.data?.["text/plain"]);
    if (png) return <img src={`data:image/png;base64,${png}`} alt="Plot produced by the code above" {...pngSize(png)} loading="lazy" decoding="async" className="h-auto max-w-full rounded-lg bg-white p-2" />;
    if (latex) return <Markdown source={latex} />;
    return <pre className="overflow-x-auto font-mono text-sm leading-relaxed">{text}</pre>;
}

function CodeCell({ cell }: { cell: NotebookCell }) {
    const [copied, setCopied] = useState(false);
    const code = joined(cell.source);
    // A fence longer than any run of backticks inside the code
    const fence = "`".repeat(Math.max(3, ...(code.match(/`+/g) ?? []).map((m) => m.length + 1)));

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // Clipboard blocked: the code can still be selected by hand
        }
    };

    if (!code.trim()) return null;
    return (
        <div className="overflow-hidden rounded-2xl border bg-surface">
            <div className="nb-code relative border-b bg-[var(--code-bg)] text-[var(--code-ink)] last:border-b-0">
                <div className="flex items-center justify-between pl-[1.15rem] pr-1">
                    <span className="text-sm opacity-75">Python</span>
                    <button
                        onClick={copy}
                        className="flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium outline-offset-[-4px] hover:bg-[color-mix(in_srgb,currentColor_10%,transparent)]"
                    >
                        {copied ? <Check size={16} /> : <Copy size={16} />}
                        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
                    </button>
                </div>
                <ReactMarkdown rehypePlugins={[rehypeHighlight]}>{`${fence}python\n${code}\n${fence}`}</ReactMarkdown>
            </div>
            {!!cell.outputs?.length && (
                <div className="space-y-3 p-4" aria-label="Output">
                    {cell.outputs.map((o, i) => <Output key={i} output={o} />)}
                </div>
            )}
        </div>
    );
}

function Notebook({ cells }: { cells: NotebookCell[] }) {
    const prepared = useMemo(
        () => cells.map((c) => (c.cell_type === "markdown" ? normalizeMath(joined(c.source)) : null)),
        [cells]
    );
    return (
        <div className="notebook">
            {cells.map((cell, i) => {
                const markdown = prepared[i];
                if (markdown !== null) return <Markdown key={i} source={markdown} />;
                return cell.cell_type === "code" ? <CodeCell key={i} cell={cell} /> : null;
            })}
        </div>
    );
}

export default memo(Notebook);
