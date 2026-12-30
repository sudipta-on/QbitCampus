import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface SheetProps {
    open: boolean;
    onClose: () => void;
    title: string;
    /** Room for two columns on a large screen */
    wide?: boolean;
    /** Where it was opened from, in the window. On a large screen it opens there instead of at the foot */
    from?: { x: number; y: number } | null;
    children: React.ReactNode;
}

/** Bottom sheet on the native dialog element, which brings focus trapping and Esc. */
export default function Sheet({ open, onClose, title, wide = false, from, children }: SheetProps) {
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
        document.documentElement.style.overflow = open ? "hidden" : "";
        return () => {
            document.documentElement.style.overflow = "";
        };
    }, [open]);

    return (
        <dialog
            ref={ref}
            className={`sheet ${wide ? "sheet-wide" : ""} ${from ? "sheet-from" : ""}`}
            style={from ? { "--x": `${Math.round(from.x)}px`, "--y": `${Math.round(from.y)}px` } as React.CSSProperties : undefined}
            aria-label={title}
            onClose={onClose}
            onClick={(e) => e.target === e.currentTarget && onClose()}
        >
            <div className="flex max-h-[inherit] flex-col">
                <div className="flex items-center justify-between py-2 pl-5 pr-2">
                    <h2 className="text-xl">{title}</h2>
                    <button className="icon-btn" onClick={onClose} aria-label="Close">
                        <X size={22} />
                    </button>
                </div>
                <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+var(--safe-b))]">{children}</div>
            </div>
        </dialog>
    );
}
