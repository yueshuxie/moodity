import { lazy, useEffect, useState } from "react";
import { createBrowserRouter, Navigate, isRouteErrorResponse, useRouteError } from "react-router";
import { Root } from "./pages/Root";

const RETRY_DELAYS = [300, 700, 1200] as const;

const isImportRetryableError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("Failed to fetch dynamically imported module") || message.includes("ERR_EMPTY_RESPONSE");
};

const createResilientLazy = <T,>(loader: () => Promise<{ default: T }>) =>
  lazy(async () => {
    let lastError: unknown = null;

    for (const delay of RETRY_DELAYS) {
      try {
        return await loader();
      } catch (error) {
        lastError = error;
        if (!isImportRetryableError(error)) {
          throw error;
        }
        await new Promise((resolve) => {
          setTimeout(resolve, delay);
        });
      }
    }

    throw lastError;
  });

const Play = createResilientLazy(() =>
  import("./pages/Play").then((module) => ({ default: module.Play })),
);
const Create = createResilientLazy(() =>
  import("./pages/Create").then((module) => ({ default: module.Create })),
);
const CreateFormSimple = createResilientLazy(() =>
  import("./pages/CreateFormSimple").then((module) => ({
    default: module.CreateFormSimple,
  })),
);
const CreateFormAdvanced = createResilientLazy(() =>
  import("./pages/CreateFormAdvanced").then((module) => ({
    default: module.CreateFormAdvanced,
  })),
);
const Discover = createResilientLazy(() =>
  import("./pages/Discover").then((module) => ({ default: module.Discover })),
);
const Profile = createResilientLazy(() =>
  import("./pages/Profile").then((module) => ({ default: module.Profile })),
);
const MusicDetail = createResilientLazy(() =>
  import("./pages/MusicDetail").then((module) => ({ default: module.MusicDetail })),
);
const CopyrightFlow = createResilientLazy(() =>
  import("./pages/CopyrightFlowRoute").then((module) => ({
    default: module.default,
  })),
);
const MyMusicList = createResilientLazy(() =>
  import("./pages/MyMusicList").then((module) => ({ default: module.MyMusicList })),
);
const UserProfile = createResilientLazy(() =>
  import("./pages/UserProfile").then((module) => ({ default: module.UserProfile })),
);
const FollowList = createResilientLazy(() =>
  import("./pages/FollowList").then((module) => ({ default: module.FollowList })),
);
const CreatorInfo = createResilientLazy(() =>
  import("./pages/CreatorInfo").then((module) => ({ default: module.CreatorInfo })),
);
const CopyrightManagement = createResilientLazy(() =>
  import("./pages/CopyrightManagement").then((module) => ({
    default: module.CopyrightManagement,
  })),
);
const Login = createResilientLazy(() =>
  import("./pages/Login").then((module) => ({ default: module.Login })),
);
const CreditsTaskCenter = createResilientLazy(() =>
  import("./pages/CreditsTaskCenter").then((module) => ({
    default: module.CreditsTaskCenter,
  })),
);
const CreditsHistory = createResilientLazy(() =>
  import("./pages/CreditsHistory").then((module) => ({
    default: module.CreditsHistory,
  })),
);
const FirstShareGuide = createResilientLazy(() =>
  import("./pages/FirstShareGuide").then((module) => ({
    default: module.FirstShareGuide,
  })),
);
const ReferralInput = createResilientLazy(() =>
  import("./pages/ReferralInput").then((module) => ({
    default: module.ReferralInput,
  })),
);
const ReferralShare = createResilientLazy(() =>
  import("./pages/ReferralShare").then((module) => ({
    default: module.ReferralShare,
  })),
);
const About = createResilientLazy(() =>
  import("./pages/About").then((module) => ({
    default: module.About,
  })),
);

function RouteErrorElement() {
  const error = useRouteError();
  const [didAutoRetry, setDidAutoRetry] = useState(false);

  const messageText = isRouteErrorResponse(error)
    ? `页面资源加载失败 (${error.status}: ${error.statusText || "未知错误"})`
    : "页面资源加载失败，请检查网络后重试";

  const isChunkError =
    error instanceof Error &&
    (error.message.includes("Failed to fetch dynamically imported module") ||
      error.message.includes("ERR_EMPTY_RESPONSE"));

  useEffect(() => {
    if (!isChunkError || didAutoRetry) return;
    if (sessionStorage.getItem("route-chunk-error-retry") === "1") return;

    sessionStorage.setItem("route-chunk-error-retry", "1");
    setDidAutoRetry(true);

    const timeout = window.setTimeout(() => {
      sessionStorage.removeItem("route-chunk-error-retry");
      window.location.reload();
    }, 500);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [didAutoRetry, isChunkError]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4 bg-gray-50 text-center">
      <h1 className="text-lg font-bold text-gray-900">页面加载失败</h1>
      <p className="text-sm text-gray-600 max-w-sm">{messageText}</p>
      {isChunkError && (
        <p className="text-xs text-gray-500 max-w-sm">
          检测到页面分块加载失败，将在 0.5 秒后尝试自动重载
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => {
            window.location.reload();
          }}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium"
        >
          重新加载
        </button>
        <button
          type="button"
          onClick={() => {
            window.location.href = "/";
          }}
          className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium"
        >
          返回首页
        </button>
      </div>
    </div>
  );
}

const preloadTabRoutes = [
  () => import("./pages/Create"),
  () => import("./pages/Play"),
  () => import("./pages/Discover"),
  () => import("./pages/Profile"),
];

let prefetchPromise: Promise<void> | null = null;

export const prefetchTabChunks = () => {
  if (!prefetchPromise) {
    prefetchPromise = Promise.all(preloadTabRoutes.map((loader) => loader().catch(() => {}))).then(
      () => undefined,
    );
  }
  return prefetchPromise;
};

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Root />,
    errorElement: <RouteErrorElement />,
    children: [
      { index: true, element: <Play /> },
      { path: "play", element: <Play /> },
      { path: "recommend", element: <Navigate to="/play" replace /> },
      { path: "create", element: <Create /> },
      { path: "create/new", element: <CreateFormSimple /> },
      { path: "create/advanced", element: <CreateFormAdvanced /> },
      { path: "discover", element: <Discover /> },
      { path: "profile", element: <Profile /> },
      { path: "profile/music/:type", element: <MyMusicList /> },
      { path: "profile/creator-info", element: <CreatorInfo /> },
      { path: "profile/copyright", element: <CopyrightManagement /> },
      { path: "music/:id", element: <MusicDetail /> },
      { path: "copyright/:id", element: <CopyrightFlow /> },
      { path: "user/:userId", element: <UserProfile /> },
      { path: "user/:userId/:type", element: <FollowList /> },
      { path: "credits/tasks", element: <CreditsTaskCenter /> },
      { path: "credits/history", element: <CreditsHistory /> },
      { path: "credits/first-share", element: <FirstShareGuide /> },
      { path: "credits/referral/input", element: <ReferralInput /> },
      { path: "credits/referral/share", element: <ReferralShare /> },
      { path: "about", element: <About /> },
    ],
  },
  // 登录页面（独立路由，不在 Root 布局内）
  {
    path: "/login",
    element: <Login />,
    errorElement: <RouteErrorElement />,
  },
  {
    path: "/share/:token",
    element: <MusicDetail />,
    errorElement: <RouteErrorElement />,
  },
]);
