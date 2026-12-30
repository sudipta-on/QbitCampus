import { useLayoutEffect, useRef, type ReactNode } from "react";

const ON = '[aria-current="page"], [aria-pressed="true"], [data-on]';

interface Props extends React.HTMLAttributes<HTMLElement> {
    as?: "div" | "nav" | "fieldset";
    /** Changes whenever the chosen item does */
    current: string;
    /** Drawn behind the chosen item, and slides to the next one */
    pill: ReactNode;
    /** The highlight glides to the item under the mouse, and back when it leaves */
    follow?: boolean;
    children: ReactNode;
}

/** A row of choices whose highlight slides between them instead of jumping. */
export default function Slide({ as: Tag = "div", current, pill, follow = false, className = "", children, ...rest }: Props) {
    const box = useRef<HTMLElement>(null);
    const marker = useRef<HTMLSpanElement>(null);
    const placed = useRef(false);

    useLayoutEffect(() => {
        const place = (smooth: boolean) => {
            const on = box.current?.querySelector<HTMLElement>(ON);
            const el = marker.current;
            if (!el) return;
            el.style.opacity = on ? "1" : "0";
            if (!on) { placed.current = false; return; }
            const item = on.closest<HTMLElement>("[data-item]") ?? on;
            // Already there, or on its way: don't cut the glide short
            if (!smooth && el.style.width === `${item.offsetWidth}px` && el.style.transform === spot(item)) return;
            el.style.transitionDuration = smooth && placed.current ? "" : "0s";
            move(el, item);
            placed.current = on.offsetWidth > 0;
        };
        place(true);
        // Fonts arriving or the window changing size moves the items
        const watch = new ResizeObserver(() => place(false));
        box.current!.querySelectorAll("a, label, :not(.menu) > button").forEach((el) => watch.observe(el));
        return () => watch.disconnect();
    }, [current]);

    const over = (e: React.PointerEvent) => {
        const target = e.target as HTMLElement;
        // An open dropdown is still a child here, so moving into it keeps the line where it is
        const item = target.closest(".menu") ? null : target.closest<HTMLElement>("[data-item], a, button, label");
        const el = marker.current;
        if (!el || !item || e.pointerType !== "mouse") return;
        el.style.transitionDuration = el.style.opacity === "1" ? "" : "0s, 0s, 0.25s"; // nothing to glide from: fade in place
        move(el, item);
        el.style.opacity = "1";
    };
    const home = () => {
        const on = box.current?.querySelector<HTMLElement>(ON);
        const el = marker.current;
        if (!el) return;
        el.style.transitionDuration = "";
        if (on) move(el, on.closest<HTMLElement>("[data-item]") ?? on);
        else el.style.opacity = "0";
    };

    return (
        // @ts-expect-error one ref serves the three plain tags this can be
        <Tag ref={box} className={`relative isolate ${className}`} onPointerOver={follow ? over : undefined} onPointerLeave={follow ? home : undefined} {...rest}>
            <span ref={marker} aria-hidden="true" className={`${follow ? "slide-line" : "slide-pill"} pointer-events-none absolute left-0 top-0 -z-10 opacity-0`}>{pill}</span>
            {children}
        </Tag>
    );
}

const spot = (to: HTMLElement) => `translate(${to.offsetLeft}px, ${to.offsetTop}px)`;

function move(el: HTMLElement, to: HTMLElement) {
    el.style.width = `${to.offsetWidth}px`;
    el.style.height = `${to.offsetHeight}px`;
    el.style.transform = spot(to);
}
