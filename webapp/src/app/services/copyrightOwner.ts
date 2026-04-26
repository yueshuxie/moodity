import { keccak256, stringToHex } from "viem";
import { getAccessToken } from "./api";

export const COPYRIGHT_OWNER_SCHEMA_VERSION = "app_cn_copyright_owner_v1";
const COPYRIGHT_OWNER_STORAGE_KEY = "gm_copyright_owner_profile_v1";
const COPYRIGHT_OWNER_ACTIVATED_KEY = "gm_copyright_owner_activated_v1";
const COPYRIGHT_OWNER_DRAFT_KEY = "gm_copyright_owner_draft_v1";

export interface CopyrightOwnerFormData {
  ownerName: string;
  ownerRegion: string;
  idNumber: string;
}

export interface StoredCopyrightOwnerProfile extends CopyrightOwnerFormData {
  schemaVersion: string;
  identityHash: string;
  updatedAt: string;
}

function base64UrlDecode(raw: string): string | null {
  if (!raw) {
    return null;
  }

  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    return atob(padded);
  } catch {
    return null;
  }
}

function getCopyrightOwnerScope(): string {
  const token = getAccessToken();
  if (!token) {
    return "guest";
  }

  const parts = token.split(".");
  if (parts.length < 2) {
    return "guest";
  }

  const payloadRaw = base64UrlDecode(parts[1]);
  if (!payloadRaw) {
    return "guest";
  }

  try {
    const payload = JSON.parse(payloadRaw) as {
      sub?: string;
      userId?: string;
      id?: string;
      uid?: string;
      email?: string;
    };
    const rawScope =
      payload.sub ||
      payload.userId ||
      payload.id ||
      payload.uid ||
      payload.email ||
      "guest";
    return rawScope.trim().replace(/[^a-zA-Z0-9_.-]/g, "_") || "guest";
  } catch {
    return "guest";
  }
}

function getProfileStorageKey(): string {
  return `${COPYRIGHT_OWNER_STORAGE_KEY}_${getCopyrightOwnerScope()}`;
}

function getDraftStorageKey(): string {
  return `${COPYRIGHT_OWNER_DRAFT_KEY}_${getCopyrightOwnerScope()}`;
}

function getActivatedStorageKey(): string {
  return `${COPYRIGHT_OWNER_ACTIVATED_KEY}_${getCopyrightOwnerScope()}`;
}

function normalizeValue(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function canonicalizeCopyrightOwner(data: CopyrightOwnerFormData) {
  return [
    `schema=${COPYRIGHT_OWNER_SCHEMA_VERSION}`,
    `ownerName=${normalizeValue(data.ownerName)}`,
    `idNumber=${normalizeValue(data.idNumber)}`,
    `ownerRegion=${normalizeValue(data.ownerRegion)}`,
  ].join("\n");
}

async function sha256Hex(input: string) {
  const webCrypto = globalThis.crypto;
  if (webCrypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await webCrypto.subtle.digest("SHA-256", encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return `0x${hashArray.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
  }

  return keccak256(stringToHex(input));
}

export async function saveCopyrightOwnerProfile(
  data: CopyrightOwnerFormData,
): Promise<StoredCopyrightOwnerProfile> {
  const normalizedData: CopyrightOwnerFormData = {
    ownerName: normalizeValue(data.ownerName),
    ownerRegion: normalizeValue(data.ownerRegion),
    idNumber: normalizeValue(data.idNumber),
  };

  const identityHash = await sha256Hex(
    canonicalizeCopyrightOwner(normalizedData),
  );

  const payload: StoredCopyrightOwnerProfile = {
    ...normalizedData,
    schemaVersion: COPYRIGHT_OWNER_SCHEMA_VERSION,
    identityHash,
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(getProfileStorageKey(), JSON.stringify(payload));
  return payload;
}

export function loadCopyrightOwnerProfile(): StoredCopyrightOwnerProfile | null {
  const raw = localStorage.getItem(getProfileStorageKey());
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as StoredCopyrightOwnerProfile;
    if (!parsed.identityHash || !parsed.schemaVersion) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCopyrightOwnerDraft(data: CopyrightOwnerFormData) {
  localStorage.setItem(
    getDraftStorageKey(),
    JSON.stringify({
      ownerName: data.ownerName,
      idNumber: data.idNumber,
      ownerRegion: data.ownerRegion,
    }),
  );
}

export function loadCopyrightOwnerDraft(): CopyrightOwnerFormData | null {
  const raw = localStorage.getItem(getDraftStorageKey());
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as CopyrightOwnerFormData;
    return {
      ownerName: parsed.ownerName || "",
      idNumber: parsed.idNumber || "",
      ownerRegion: parsed.ownerRegion || "",
    };
  } catch {
    return null;
  }
}

export function clearCopyrightOwnerDraft() {
  localStorage.removeItem(getDraftStorageKey());
}

export function hasActivatedCopyrightOwnerProfile() {
  return localStorage.getItem(getActivatedStorageKey()) === "1";
}

export function markCopyrightOwnerProfileActivated() {
  localStorage.setItem(getActivatedStorageKey(), "1");
}
