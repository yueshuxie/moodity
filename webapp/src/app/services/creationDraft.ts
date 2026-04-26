export interface CreationDraft {
  input: string;
  presetId: string | null;
  customConfig: {
    input: string;
    emotion: string | null;
    scenario: string | null;
    style: string | null;
    instruments: string[];
    instrument?: string | null;
    vocalStyle: string | null;
    tempo: string | null;
  } | null;
  updatedAt: number;
}

const CREATION_DRAFT_PREFIX = "gm_creation_draft_v1";

function getCreationDraftKey(userId?: string | null): string {
  return `${CREATION_DRAFT_PREFIX}_${userId || "anonymous"}`;
}

export function loadCreationDraft(userId?: string | null): CreationDraft | null {
  try {
    const raw = localStorage.getItem(getCreationDraftKey(userId));
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<CreationDraft>;
    if (!parsed || typeof parsed !== "object") {
      return null;
    }

    const customConfig =
      parsed.customConfig && typeof parsed.customConfig === "object"
        ? {
            input: typeof parsed.customConfig.input === "string" ? parsed.customConfig.input : "",
            emotion: typeof parsed.customConfig.emotion === "string" ? parsed.customConfig.emotion : null,
            scenario: typeof parsed.customConfig.scenario === "string" ? parsed.customConfig.scenario : null,
            style: typeof parsed.customConfig.style === "string" ? parsed.customConfig.style : null,
            instruments: Array.isArray(parsed.customConfig.instruments)
              ? parsed.customConfig.instruments.filter(
                  (instrument): instrument is string => typeof instrument === "string",
                )
              : typeof parsed.customConfig.instrument === "string"
                ? [parsed.customConfig.instrument]
                : [],
            instrument:
              typeof parsed.customConfig.instrument === "string"
                ? parsed.customConfig.instrument
                : null,
            vocalStyle:
              typeof parsed.customConfig.vocalStyle === "string"
                ? parsed.customConfig.vocalStyle
                : null,
            tempo: typeof parsed.customConfig.tempo === "string" ? parsed.customConfig.tempo : null,
          }
        : null;

    return {
      input: typeof parsed.input === "string" ? parsed.input : "",
      presetId: typeof parsed.presetId === "string" ? parsed.presetId : null,
      customConfig,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function saveCreationDraft(draft: Omit<CreationDraft, "updatedAt">, userId?: string | null): void {
  try {
    localStorage.setItem(
      getCreationDraftKey(userId),
      JSON.stringify({
        ...draft,
        updatedAt: Date.now(),
      }),
    );
  } catch {
    // Ignore storage failures so creation flow is never blocked by browser quota/privacy mode.
  }
}

export function clearCreationDraft(userId?: string | null): void {
  try {
    localStorage.removeItem(getCreationDraftKey(userId));
  } catch {
    // Ignore storage failures.
  }
}
