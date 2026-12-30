import { Suspense, type ReactNode } from "react";
import { Navigate, Routes, Route, useLocation } from "react-router-dom";

import MainLayout from "../components/layout/MainLayout";
import { CatalogSkeleton, ComposerSkeleton, CourseSkeleton, HomeSkeleton, PlaygroundSkeleton, ToolSkeleton } from "../components/common/Skeleton";
import { inApp } from "../lib/app";
import { LEGAL } from "../content/legal";
import NotFound from "../pages/NotFound";
import { About, Composer, Course, Courses, Hardware, Home, Legal, Playground, Tool } from "./screens";

/** Keyed by path so every screen shows its own skeleton and entrance. */
function Screen({ skeleton, children }: { skeleton: ReactNode; children: ReactNode }) {
    const { pathname } = useLocation();
    return (
        <Suspense key={pathname} fallback={skeleton}>
            <div className="screen">{children}</div>
        </Suspense>
    );
}

export default function AppRouter() {
    return (
        <Routes>
            <Route element={<MainLayout />}>
                <Route path="/" element={inApp ? <Navigate to="/courses" replace /> : <Screen skeleton={<HomeSkeleton />}><Home /></Screen>} />
                <Route path="/courses" element={<Screen skeleton={<CatalogSkeleton />}><Courses /></Screen>} />
                <Route path="/courses/:slug" element={<Screen skeleton={<CourseSkeleton />}><Course /></Screen>} />
                <Route path="/playground" element={<Screen skeleton={<PlaygroundSkeleton />}><Playground /></Screen>} />
                <Route path="/hardware" element={<Screen skeleton={<CatalogSkeleton />}><Hardware /></Screen>} />
                <Route path="/about" element={<Screen skeleton={<CatalogSkeleton />}><About /></Screen>} />
                {LEGAL.map((p) => <Route key={p.path} path={p.path} element={<Screen skeleton={<CatalogSkeleton />}><Legal /></Screen>} />)}
                <Route path="*" element={<NotFound />} />
            </Route>
            {/* Full-window tools, without the site's bars */}
            <Route path="/composer" element={<Suspense fallback={<ComposerSkeleton />}><Composer /></Suspense>} />
            <Route path="/playground/:tool" element={<Suspense fallback={<ToolSkeleton />}><Tool /></Suspense>} />
        </Routes>
    );
}
