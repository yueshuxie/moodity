import { useEffect, Suspense } from "react";
import { RouterProvider } from 'react-router';
import { prefetchTabChunks, router } from './routes';
import { PlayerProvider } from './contexts/PlayerContext';
import { AuthProvider } from './contexts/AuthContext';
import { CreditsProvider } from './contexts/CreditsContext';
import { ConfigProvider } from './config/ConfigContext';
import { Provider as JotaiProvider } from 'jotai';
import { Toaster } from "sonner";

export default function App() {
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const schedulePrefetch = () => {
      prefetchTabChunks();
    };

    if ("requestIdleCallback" in window) {
      const idleHandle = window.requestIdleCallback(schedulePrefetch, { timeout: 2000 });
      return () => window.cancelIdleCallback(idleHandle);
    }

    const timerId = window.setTimeout(schedulePrefetch, 800);
    return () => window.clearTimeout(timerId);
  }, []);

  return (
    <JotaiProvider>
      <AuthProvider>
        <ConfigProvider>
          <CreditsProvider>
            <PlayerProvider>
              <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-gray-500">页面加载中...</div>}>
                <RouterProvider router={router} />
              </Suspense>
            </PlayerProvider>
            <Toaster
              position="bottom-center"
              offset={{ bottom: 88 }}
              mobileOffset={{ bottom: 88 }}
              toastOptions={{
                className: "!w-2/3 !max-w-[66vw] !mx-auto !bg-black/70 !backdrop-blur-sm !text-white",
              }}
            />
          </CreditsProvider>
        </ConfigProvider>
      </AuthProvider>
    </JotaiProvider>
  );
}
