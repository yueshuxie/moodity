import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { BottomNav } from "../components/BottomNav";
import { InsufficientCreditsDialog } from "../components/InsufficientCreditsDialog";
import { prefetchRelatedRoutes } from "../routes";

export function Root() {
  const location = useLocation();

  useEffect(() => {
    if (typeof window === "undefined") return;

    const schedule = () => {
      prefetchRelatedRoutes(location.pathname);
    };

    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(schedule, { timeout: 3000 });
      return () => window.cancelIdleCallback(handle);
    }

    const timer = window.setTimeout(schedule, 1000);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-gray-50 overflow-x-hidden">
      {/* Mobile container */}
      <div className="max-w-md mx-auto bg-transparent min-h-dvh relative overflow-x-hidden">
        {/* Main content */}
        <div className="min-h-dvh">
          <Suspense fallback={
            <div className="fixed inset-0 flex items-center justify-center bg-white/60 backdrop-blur-sm z-50">
              <div className="flex flex-col items-center gap-3">
                <div className="w-6 h-6 border-2 border-gray-200 border-t-indigo-500 rounded-full animate-spin" />
                <p className="text-gray-400 text-sm">加载中...</p>
              </div>
            </div>
          }>
            <Outlet />
          </Suspense>
        </div>

        {/* Bottom navigation */}
        <BottomNav />
      </div>

      {/* Global Dialogs */}
      <InsufficientCreditsDialog />
    </div>
  );
}
