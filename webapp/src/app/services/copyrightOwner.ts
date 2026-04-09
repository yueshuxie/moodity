import { keccak256, stringToHex } from "viem";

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

  localStorage.setItem(COPYRIGHT_OWNER_STORAGE_KEY, JSON.stringify(payload));
  return payload;
}

export function loadCopyrightOwnerProfile(): StoredCopyrightOwnerProfile | null {
  const raw = localStorage.getItem(COPYRIGHT_OWNER_STORAGE_KEY);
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
    COPYRIGHT_OWNER_DRAFT_KEY,
    JSON.stringify({
      ownerName: data.ownerName,
      idNumber: data.idNumber,
      ownerRegion: data.ownerRegion,
    }),
  );
}

export function loadCopyrightOwnerDraft(): CopyrightOwnerFormData | null {
  const raw = localStorage.getItem(COPYRIGHT_OWNER_DRAFT_KEY);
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
  localStorage.removeItem(COPYRIGHT_OWNER_DRAFT_KEY);
}

export function hasActivatedCopyrightOwnerProfile() {
  return localStorage.getItem(COPYRIGHT_OWNER_ACTIVATED_KEY) === "1";
}

export function markCopyrightOwnerProfileActivated() {
  localStorage.setItem(COPYRIGHT_OWNER_ACTIVATED_KEY, "1");
}
