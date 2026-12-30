/** Placeholders shaped like the screens they stand in for. */
export function Skeleton({ className = "" }: { className?: string }) {
    return <div className={`skeleton ${className}`} />;
}

function Page({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
    return (
        <div role="status" aria-busy="true" className={`skeleton-page ${className}`}>
            <span className="sr-only">{label}</span>
            {children}
        </div>
    );
}

export function HomeSkeleton() {
    return (
        <Page label="Loading home" className="page pb-16 pt-8 md:pt-14">
            <Skeleton className="h-12 w-11/12 max-w-xl" />
            <Skeleton className="mt-3 h-12 w-2/3 max-w-md" />
            <Skeleton className="mt-6 h-5 w-full max-w-md" />
            <div className="mt-10 rounded-2xl border bg-surface p-4 md:p-6">
                <div className="flex gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-11 w-24" />)}</div>
                <div className="mt-6 grid gap-8 lg:grid-cols-[1.45fr_1fr]">
                    <div className="space-y-9 py-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-5" />)}</div>
                    <div className="space-y-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-5" />)}</div>
                </div>
            </div>
        </Page>
    );
}

export function CatalogSkeleton() {
    return (
        <Page label="Loading" className="page py-8 md:py-14">
            <Skeleton className="h-11 w-56" />
            <Skeleton className="mt-5 h-5 w-full max-w-md" />
            <div className="mt-10 grid gap-5 lg:grid-cols-2">
                {[0, 1].map((i) => (
                    <div key={i} className="overflow-hidden rounded-3xl bg-surface">
                        <Skeleton className="h-52 rounded-none md:h-64" />
                        <div className="space-y-4 p-6 md:p-8">
                            <Skeleton className="h-7 w-4/5" />
                            <Skeleton className="h-5 w-full" />
                            <Skeleton className="h-5 w-1/2" />
                        </div>
                    </div>
                ))}
            </div>
        </Page>
    );
}

export function PlaygroundSkeleton() {
    return (
        <Page label="Loading playground" className="page py-8 md:py-14">
            <Skeleton className="h-11 w-56" />
            <Skeleton className="mt-5 h-5 w-full max-w-md" />
            <div className="mt-10 grid gap-5 md:grid-cols-6">
                {[0, 1].map((i) => <Skeleton key={i} className="h-96 rounded-3xl md:col-span-3" />)}
                {[2, 3, 4].map((i) => <Skeleton key={i} className="h-72 rounded-3xl md:col-span-2" />)}
            </div>
        </Page>
    );
}

export function ComposerSkeleton() {
    return (
        <Page label="Loading composer" className="flex h-dvh flex-col bg-surface">
            <div className="flex h-14 items-center gap-3 border-b px-3"><Skeleton className="h-9 w-24 rounded-full" /><Skeleton className="h-5 w-72 max-sm:w-40" /><Skeleton className="ml-auto h-9 w-24 rounded-full" /></div>
            <div className="flex min-h-0 flex-1 max-lg:flex-col">
                <div className="flex shrink-0 gap-1.5 overflow-hidden border-line p-3 lg:w-76 lg:flex-wrap lg:content-start lg:border-r">{Array.from({ length: 30 }, (_, i) => <Skeleton key={i} className="size-10 shrink-0" />)}</div>
                <div className="flex-1 space-y-12 p-10">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-1" />)}</div>
                <div className="w-90 space-y-3 border-l p-5 max-lg:hidden">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-4 w-4/5" />)}</div>
            </div>
            <div className="grid h-2/5 gap-6 border-t p-6 lg:grid-cols-2"><Skeleton /><Skeleton className="max-lg:hidden" /></div>
        </Page>
    );
}

export function NotebookSkeleton() {
    return (
        <Page label="Loading notebook" className="space-y-5">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-11/12" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/5" />
            <Skeleton className="h-28 w-full rounded-2xl" />
        </Page>
    );
}

export function CourseSkeleton() {
    return (
        <div className="page pb-8 pt-7 md:pt-14">
            <div className="max-w-3xl">
                <div className="skeleton-page mb-10 space-y-4">
                    <Skeleton className="mb-7 h-11 w-36 rounded-full max-md:hidden" />
                    <Skeleton className="h-11 w-4/5" />
                    <Skeleton className="h-5 w-3/5" />
                </div>
                <NotebookSkeleton />
            </div>
        </div>
    );
}

export function ToolSkeleton() {
    return (
        <Page label="Loading simulator" className="fixed inset-0 z-50 flex flex-col bg-bg">
            <div className="flex h-16 items-center justify-between border-b px-4">
                <Skeleton className="h-8 w-40" />
                <Skeleton className="h-10 w-28 rounded-full" />
            </div>
            <div className="flex flex-1 items-center justify-center p-8">
                <Skeleton className="aspect-square w-full max-w-xs rounded-full" />
            </div>
            <div className="space-y-3 border-t p-5 md:hidden">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-2/3" />
            </div>
        </Page>
    );
}
