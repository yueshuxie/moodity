import { keccak256, stringToHex } from "viem";

export const CREATOR_IDENTITY_SCHEMA_VERSION = "app_cn_identity_v1";
const CREATOR_IDENTITY_STORAGE_KEY = "gm_creator_identity_v1";

export interface CreatorIdentityFormData {
  name: string;
  bio: string;
  realName: string;
  realAddr: string;
  idNumber: string;
  phone: string;
  email: string;
}

export interface StoredCreatorIdentity extends CreatorIdentityFormData {
  schemaVersion: string;
  identityHash: string;
  updatedAt: string;
}

function normalizeValue(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

function canonicalizeCreatorIdentity(data: CreatorIdentityFormData) {
  return [
    `schema=${CREATOR_IDENTITY_SCHEMA_VERSION}`,
    `realName=${normalizeValue(data.realName)}`,
    `realAddr=${normalizeValue(data.realAddr)}`,
    `idNumber=${normalizeValue(data.idNumber)}`,
    `phone=${normalizeValue(data.phone)}`,
    `email=${normalizeValue(data.email).toLowerCase()}`,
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

export async function saveCreatorIdentity(
  data: CreatorIdentityFormData,
): Promise<StoredCreatorIdentity> {
  const normalizedData: CreatorIdentityFormData = {
    name: normalizeValue(data.name),
    bio: data.bio.trim(),
    realName: normalizeValue(data.realName),
    realAddr: normalizeValue(data.realAddr),
    idNumber: normalizeValue(data.idNumber),
    phone: normalizeValue(data.phone),
    email: normalizeValue(data.email).toLowerCase(),
  };

  const identityHash = await sha256Hex(
    canonicalizeCreatorIdentity(normalizedData),
  );

  const payload: StoredCreatorIdentity = {
    ...normalizedData,
    schemaVersion: CREATOR_IDENTITY_SCHEMA_VERSION,
    identityHash,
    updatedAt: new Date().toISOString(),
  };

  localStorage.setItem(
    CREATOR_IDENTITY_STORAGE_KEY,
    JSON.stringify(payload),
  );

  return payload;
}

export function loadCreatorIdentity(): StoredCreatorIdentity | null {
  const raw = localStorage.getItem(CREATOR_IDENTITY_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as StoredCreatorIdentity;
    if (!parsed.identityHash || !parsed.schemaVersion) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCreatorIdentity() {
  localStorage.removeItem(CREATOR_IDENTITY_STORAGE_KEY);
}
