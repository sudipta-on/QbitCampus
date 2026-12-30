import { useEffect, useId, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronsUpDown, LayoutGrid } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Brand } from "../common/Logo";
import { lastPage } from "../../lib/lastPage";
import { countUse, favourites, TOOLS } from "../../lib/tools";
import ToolArt from "./ToolArt";

/** The arrow opens to say where it leads, and the window folds back into it on the way out. */
function Leave() {
    const navigate = useNavigate();
    const reduced = useReducedMotion();
    const button = useRef<HTMLButtonElement>(null);
    const leave = () => {
        const page = button.current!.closest<HTMLElement>("[data-window]");
        const go = () => navigate(lastPage.path);
        if (!page || reduced) { go(); return; }
        const box = button.current!.getBoundingClientRect();
        const [x, y] = [box.x + 20, box.y + box.height / 2];
        page.animate(
            { clipPath: [`circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`] },
            { duration: 420, easing: "cubic-bezier(0.6, 0, 0.2, 1)", fill: "forwards" }
        ).finished.then(go, go);
    };
    return (
        <button ref={button} onClick={leave} aria-label={`Back to ${lastPage.name}`} className="group flex h-10 shrink-0 items-center rounded-full bg-sunken text-base font-medium transition-colors hover:bg-ink hover:text-bg focus-visible:bg-ink focus-visible:text-bg">
            <span className="flex size-10 items-center justify-center"><ArrowLeft size={19} aria-hidden="true" className="transition-transform duration-300 group-hover:-translate-x-0.5" /></span>
            <span aria-hidden="true" className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-300 ease-[cubic-bezier(0.3,0,0.1,1)] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]">
                <span className="overflow-hidden whitespace-nowrap"><span className="block pr-4">{lastPage.name}</span></span>
            </span>
        </button>
    );
}

/** Names the open tool, and opens a short list: the two other tools used most, then the playground. */
function Switcher({ current, short }: { current: string; short?: string }) {
    const id = useId();
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const button = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    useEffect(() => { countUse(pathname); }, [pathname]);
    const go = (path: string) => { panel.current?.hidePopover(); if (path !== pathname) navigate(path); };
    const onKey = (e: React.KeyboardEvent) => {
        e.stopPropagation(); // the tools have letter shortcuts of their own
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const all = [...panel.current!.querySelectorAll("button")];
        all[(all.indexOf(document.activeElement as HTMLButtonElement) + step + all.length) % all.length].focus();
    };
    const Icon = TOOLS.find((t) => t.path === pathname)?.icon ?? LayoutGrid;
    return (
        <>
            <button ref={button} popoverTarget={id} aria-expanded={open} aria-label={`${current}. Switch tool`} className="flex h-10 min-w-0 items-center gap-2 rounded-lg border bg-surface pl-1.5 pr-2 max-[359px]:pl-3 text-base font-semibold transition-colors hover:border-wire hover:bg-sunken aria-expanded:border-action">
                <span className="flex size-7 shrink-0 items-center max-[359px]:hidden justify-center rounded-md bg-tint text-action"><Icon size={17} aria-hidden="true" /></span>
                {short ? <><span className="sm:hidden">{short}</span><span className="max-sm:hidden">{current}</span></> : <span className="truncate">{current}</span>}
                <ChevronsUpDown size={16} aria-hidden="true" className="shrink-0 text-muted" />
            </button>
            <div
                ref={panel} id={id} popover="auto" role="dialog" aria-label="Switch tool" className="menu !w-[min(20rem,calc(100vw-1rem))]" onKeyDown={onKey}
                onBeforeToggle={(e) => {
                    if (e.newState !== "open") return;
                    const box = button.current!.getBoundingClientRect();
                    Object.assign(e.currentTarget.style, { left: `${Math.max(8, Math.min(box.left, innerWidth - 328))}px`, top: `${box.bottom + 8}px`, transformOrigin: "left top" });
                }}
                onToggle={(e) => {
                    setOpen(e.newState === "open");
                    if (e.newState === "open") e.currentTarget.querySelector("button")?.focus({ preventScroll: true });
                }}
            >
                {favourites(pathname).map(({ path, name, text }) => (
                    <button key={path} onClick={() => go(path)} className="group flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-sunken">
                        <ToolArt path={path} className="w-18 shrink-0 rounded-md bg-sunken p-1 transition-colors group-hover:bg-tint" />
                        <span className="min-w-0"><span className="block text-base font-semibold leading-tight">{name}</span><span className="mt-0.5 block text-sm text-muted">{text}</span></span>
                    </button>
                ))}
                <button onClick={() => go("/playground")} className="mt-1.5 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-sunken text-base font-medium transition-colors hover:bg-tint hover:text-action"><LayoutGrid size={18} aria-hidden="true" /> Open playground</button>
            </div>
        </>
    );
}

/** The bar every tool shares: the way back, the logo, the tool switcher, then whatever the tool adds. */
export default function ToolBar({ name, short, alone = false, menus, middle, children }: { name: string; /** For narrow screens */ short?: string; /** Only the name, with no way to switch tools */ alone?: boolean; menus?: React.ReactNode; /** Next to the tool's name; on a row of its own where space is short */ middle?: React.ReactNode; children?: React.ReactNode }) {
    return (
        <header className="flex shrink-0 flex-wrap items-center gap-x-2 border-b bg-surface px-3 pt-[var(--safe-t)] max-lg:sticky max-lg:top-0 max-lg:z-30">
            <h1 className="sr-only">{name}</h1>
            <div className="flex h-14 min-w-0 items-center gap-2 max-md:flex-1"><Leave /><Brand compact className="flex shrink-0 max-[359px]:hidden" />{alone
                ? <span aria-hidden="true" className="truncate px-1 font-display text-lg font-medium">{short ? <><span className="sm:hidden">{short}</span><span className="max-sm:hidden">{name}</span></> : name}</span>
                : <Switcher current={name} short={short} />}</div>
            {middle && <div className="flex min-w-0 items-center max-lg:order-4 max-lg:w-full max-lg:pb-2 lg:w-40 xl:w-60">{middle}</div>}
            {menus && <nav aria-label="Menus" className="flex overflow-x-auto max-md:order-3 max-md:-mx-1 max-md:w-full max-md:pb-1">{menus}</nav>}
            <div className="ml-auto flex shrink-0 items-center">{children}</div>
        </header>
    );
}
