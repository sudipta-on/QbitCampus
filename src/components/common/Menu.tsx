import { Fragment, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";

export interface MenuItem {
    label: string;
    note?: string;
    icon?: ReactNode;
    selected?: boolean;
    disabled?: boolean;
    /** Shortcut or other small text on the right */
    hint?: string;
    /** Small title above this item, for the ones from here on */
    heading?: string;
    /** Line above this item */
    divider?: boolean;
    /** An on/off setting: the menu stays open so several can be changed */
    toggle?: boolean;
    /** Either go somewhere or do something */
    to?: string;
    onSelect?: () => void;
}

interface Props {
    /** What the button shows. Leave it out for a bare arrow, and give `name` instead */
    label?: ReactNode;
    name?: string;
    items: MenuItem[];
    align?: "start" | "end";
    className?: string;
    /** No arrow, as in a menu bar */
    bare?: boolean;
    /** At least as wide as the button, as under a form field */
    fit?: boolean;
    /** Told which item is under the mouse or the arrow keys, and null once it closes */
    onPeek?: (item: MenuItem | null) => void;
}

const GAP = 8;

/**
 * Dropdown on the native popover, so it sits above everything, can't be clipped by a
 * scrolling panel, and closes on Esc or a press outside. Arrow keys, Home and End move.
 */
export default function Menu({ label, name, items, align = "start", className = "", bare = false, fit = false, onPeek }: Props) {
    const id = useId();
    const button = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const typed = useRef({ text: "", at: 0 });
    const navigate = useNavigate();

    const show = useCallback(() => {
        const el = panel.current;
        if (!el || el.matches(":popover-open")) return;
        el.showPopover();
        // Opened from inside something zoomed, the panel still shows at normal size
        el.style.zoom = "";
        const zoom = (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
        if (zoom !== 1) el.style.zoom = String(1 / zoom);
        const from = button.current!.getBoundingClientRect();
        // It opens at the button, on whichever side has room, and scrolls if neither has enough
        const [above, under] = [from.top - GAP - 8, innerHeight - from.bottom - GAP - 8];
        el.style.minWidth = fit ? `${from.width}px` : "";
        el.style.maxHeight = "";
        el.style.maxHeight = `${Math.min(el.offsetHeight, Math.max(above, under))}px`;
        const { offsetWidth: w, offsetHeight: h } = el;
        const right = align === "end" || from.left + w > innerWidth - 8; // lines up with whichever edge has room
        const x = right ? from.right - w : from.left;
        const below = h <= under || under >= above;
        el.style.left = `${Math.max(8, Math.min(x, innerWidth - w - 8))}px`;
        el.style.top = `${below ? from.bottom + GAP : Math.max(8, from.top - GAP - h)}px`;
        el.style.transformOrigin = `${right ? "right" : "left"} ${below ? "top" : "bottom"}`;
    }, [align, fit]);
    const hide = useCallback(() => { if (panel.current?.matches(":popover-open")) panel.current.hidePopover(); }, []);

    useEffect(() => {
        if (!open) return;
        const away = (e: Event) => { if (!panel.current?.contains(e.target as Node)) hide(); };
        window.addEventListener("scroll", away, { capture: true, passive: true });
        window.addEventListener("resize", hide);
        return () => {
            window.removeEventListener("scroll", away, { capture: true });
            window.removeEventListener("resize", hide);
        };
    }, [open, hide]);

    const options = () => [...(panel.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]:not(:disabled)') ?? [])];
    const openAndFocus = (last = false) => {
        typed.current.text = "";
        show();
        const all = options();
        (all.find((o) => o.ariaChecked === "true") ?? all[last ? all.length - 1 : 0])?.focus();
    };

    const onKey = (e: React.KeyboardEvent) => {
        const all = options();
        // Typing goes to the item that starts that way
        if (e.key.length === 1 && e.key !== " " && !e.metaKey && !e.ctrlKey && !e.altKey) {
            typed.current = { text: (e.timeStamp - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase(), at: e.timeStamp };
            all.find((o) => o.innerText.trim().toLowerCase().startsWith(typed.current.text))?.focus();
        }
        const at = all.indexOf(document.activeElement as HTMLButtonElement);
        const next = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
        if (next !== undefined) { e.preventDefault(); all[next]?.focus(); }
        if (e.key === "Tab") hide();
        e.stopPropagation();
    };

    const choose = (item: MenuItem) => {
        if (item.toggle) { item.onSelect?.(); return; }
        hide();
        button.current?.focus({ preventScroll: true });
        if (item.to) navigate(item.to);
        item.onSelect?.();
    };

    return (
        <>
            <button
                ref={button} type="button" aria-haspopup="menu" aria-expanded={open} aria-controls={id} aria-label={name}
                popoverTarget={id}
                onClick={(e) => { e.preventDefault(); if (open) hide(); else openAndFocus(); }}
                onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); openAndFocus(e.key === "ArrowUp"); } }}
                className={className}
            >
                {label}
                {!bare && <ChevronDown size={17} aria-hidden="true" className={`shrink-0 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />}
            </button>
            <div
                ref={panel} id={id} popover="auto" role="menu" aria-label={name ?? (typeof label === "string" ? label : undefined)}
                onToggle={(e) => { setOpen(e.newState === "open"); if (e.newState !== "open") onPeek?.(null); }} onKeyDown={onKey}
                className="menu"
            >
                {items.map((item, i) => (
                    <Fragment key={item.label}>
                    {item.heading && <p role="presentation" className={`px-3 pb-1 text-sm text-muted ${i ? "mt-2 border-t pt-3" : "pt-1.5"}`}>{item.heading}</p>}
                    <button
                        type="button" tabIndex={-1} disabled={item.disabled}
                        role={item.toggle ? "menuitemcheckbox" : item.selected === undefined ? "menuitem" : "menuitemradio"} aria-checked={item.selected}
                        onClick={() => choose(item)} onFocus={() => onPeek?.(item)} onPointerMove={(e) => { if (e.pointerType === "mouse") e.currentTarget.focus({ preventScroll: true }); }}
                        className={`relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base outline-none transition-colors focus:bg-sunken active:scale-[0.985] disabled:opacity-40 ${item.selected && !item.toggle ? "bg-tint/60" : ""} ${item.divider ? "mt-3 before:absolute before:inset-x-2 before:-top-1.5 before:h-px before:bg-line" : ""}`}
                    >
                        {item.icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-tint text-action">{item.icon}</span>}
                        <span className="min-w-0 flex-1">
                            <span className="block font-medium">{item.label}</span>
                            {item.note && <span className="block text-sm text-muted">{item.note}</span>}
                        </span>
                        {item.hint && <kbd className="shrink-0 pl-4 font-sans text-sm text-muted">{item.hint}</kbd>}
                        {item.toggle && !item.selected && <span className="w-[17px] shrink-0" />}
                        {item.selected && <Check size={17} aria-hidden="true" className="shrink-0 text-action" />}
                    </button>
                    </Fragment>
                ))}
            </div>
        </>
    );
}
