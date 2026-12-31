import { Suspense, lazy, useEffect, type ComponentType } from "react";
import { Link, useParams } from "react-router-dom";
import { ToolSkeleton } from "../components/common/Skeleton";
import { CATALOGUE } from "../lib/catalogue";

const components: Record<string, ComponentType> = Object.fromEntries(
    CATALOGUE.map((t) => [t.id, lazy(() => import(`../content/tools/${t.componentFile}.tsx`))])
);

export default function Tool() {
    const { tool = "" } = useParams();
    const Simulator = Object.hasOwn(components, tool) ? components[tool] : null;

    useEffect(() => {
        if (!Simulator) return;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = ""; };
    }, [Simulator]);

    if (!Simulator) {
        return (
            <div className="page py-20">
                <h1 className="text-4xl">That simulator doesn’t exist yet</h1>
                <p className="mt-3 text-lg text-muted">The playground lists everything you can open today.</p>
                <Link to="/playground" className="btn btn-primary mt-6">Go to playground</Link>
            </div>
        );
    }

    return (
        <div className="screen fixed inset-0 z-50 overflow-hidden bg-bg">
            <Suspense fallback={<ToolSkeleton />}>
                <Simulator />
            </Suspense>
        </div>
    );
}
