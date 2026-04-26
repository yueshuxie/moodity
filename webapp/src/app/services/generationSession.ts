export type ActiveGenerationRoute = "/create/new" | "/create/advanced";

export interface ActiveGenerationSession {
  jobId: string;
  startedAt: number;
  route: ActiveGenerationRoute;
  displayTitle: string;
  templateName: string;
  themeGradient?: string | null;
  updatedAt: number;
}

interface ActiveGenerationSessionChangeDetail {
  session: ActiveGenerationSession | null;
}

const ACTIVE_GENERATION_SESSION_PREFIX = "gm_active_generation_v1";
export const ACTIVE_GENERATION_SESSION_CHANGE_EVENT =
  "gm:active-generation-session-change";

function getActiveGenerationSessionKey(userId?: string | null): string {
  return `${ACTIVE_GENERATION_SESSION_PREFIX}_${userId || "anonymous"}`;
}

function normalizeRoute(
  route: unknown,
): ActiveGenerationRoute {
  return route === "/create/advanced" ? "/create/advanced" : "/create/new";
}

function emitActiveGenerationSessionChange(
  session: ActiveGenerationSession | null,
): void {
  window.dispatchEvent(
    new CustomEvent<ActiveGenerationSessionChangeDetail>(
      ACTIVE_GENERATION_SESSION_CHANGE_EVENT,
      {
        detail: { session },
      },
    ),
  );
}

export function loadActiveGenerationSession(
  userId?: string | null,
): ActiveGenerationSession | null {
  try {
    const raw = localStorage.getItem(getActiveGenerationSessionKey(userId));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<ActiveGenerationSession>;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    if (
      typeof parsed.jobId !== "string" ||
      typeof parsed.startedAt !== "number" ||
      typeof parsed.displayTitle !== "string" ||
      typeof parsed.templateName !== "string"
    ) {
      return null;
    }

    return {
      jobId: parsed.jobId,
      startedAt: parsed.startedAt,
      route: normalizeRoute(parsed.route),
      displayTitle: parsed.displayTitle,
      templateName: parsed.templateName,
      themeGradient:
        typeof parsed.themeGradient === "string" ? parsed.themeGradient : null,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveActiveGenerationSession(
  session: Omit<ActiveGenerationSession, "updatedAt">,
  userId?: string | null,
): ActiveGenerationSession {
  const nextSession: ActiveGenerationSession = {
    ...session,
    route: normalizeRoute(session.route),
    updatedAt: Date.now(),
  };

  try {
    localStorage.setItem(
      getActiveGenerationSessionKey(userId),
      JSON.stringify(nextSession),
    );
  } catch {
    // Ignore storage failures so music generation is never blocked by quota/privacy mode.
  }

  emitActiveGenerationSessionChange(nextSession);
  return nextSession;
}

export function clearActiveGenerationSession(userId?: string | null): void {
  try {
    localStorage.removeItem(getActiveGenerationSessionKey(userId));
  } catch {
    // Ignore storage failures.
  }

  emitActiveGenerationSessionChange(null);
}
