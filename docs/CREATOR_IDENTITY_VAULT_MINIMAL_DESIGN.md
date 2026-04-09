# Creator Identity Vault Minimal Design

## Purpose

This document defines the minimal landing design for the creator identity vault in the Emotion Music app.

The goal at the current stage is not to standardize a universal identity schema on the backend.
Instead:

- The frontend owns identity data normalization, field ordering, and identity hash generation.
- The backend owns vault storage, recovery APIs, lifecycle management, and compatibility-friendly persistence.

This keeps the current app implementation decoupled from any future RMC official identity schema.

## Current Stage Principles

### Frontend responsibilities

The frontend app is responsible for:

- Collecting creator identity fields
- Deciding field order
- Building canonical payload content
- Handling special-character normalization rules
- Calculating `identityHash`
- Encrypting the recovery payload before upload

The backend should treat the encrypted payload as opaque content.

### Backend responsibilities

The backend is responsible for:

- Storing vault metadata and encrypted payload
- Returning vault status
- Returning encrypted payload for recovery when the user requests it
- Deleting vault backup on user request
- Exposing `identityHash` and `schemaVersion` as top-level metadata for copyright workflows

### Why this split is recommended now

At the current stage, forcing the backend to define:

- canonical field list
- canonical order
- punctuation rules
- locale-specific normalization rules
- schema migration rules

would create unnecessary coupling and rework.

If RMC publishes an official schema later, the frontend can start producing a new `schemaVersion`, while the backend remains a stable storage layer.

## Minimum Backend Table Design

Current table: `creator_identity_vault`

Existing fields:

- `id`
- `userId`
- `storageMode`
- `encryptedPayload`
- `identityHash`
- `createdAt`
- `deletedAt`

Recommended minimum additions:

- `schemaVersion`
- `payloadChecksum`
- `updatedAt`

Recommended table shape:

```ts
interface CreatorIdentityVaultRecord {
  id: string;
  userId: string;
  storageMode: 'local_only' | 'server_encrypted';

  // Frontend-defined schema identifier
  schemaVersion?: string | null;

  // Opaque ciphertext produced by the frontend
  encryptedPayload?: string | null;

  // Frontend-calculated identity hash, stored in plaintext for business usage
  identityHash?: string | null;

  // Optional checksum of encryptedPayload for transfer/storage integrity checks
  payloadChecksum?: string | null;

  createdAt: string;
  updatedAt?: string | null;
  deletedAt?: string | null;
}
```

### Column meanings

- `storageMode`
  Controls whether the user wants only local storage or encrypted server backup.

- `schemaVersion`
  Declares which frontend-side schema/canonicalization rule produced this vault record.
  Example: `app_cn_identity_v1`

- `encryptedPayload`
  The backend must not parse it for business meaning.
  It is only stored and returned.

- `identityHash`
  The backend can safely use this field for copyright subject linkage and future PUID derivation.

- `payloadChecksum`
  Used only to detect accidental corruption or transfer issues.

## API Design

### Current implemented API

Current backend only has:

```text
PUT /api/users/me/creator-info-storage
GET /api/users/me/creator-identity-vault
PUT /api/users/me/creator-identity-vault
POST /api/users/me/creator-identity-vault/recover
DELETE /api/users/me/creator-identity-vault
```

Purpose:

- `creator-info-storage` switches between `local_only` and `server_encrypted`
- vault endpoints provide minimal status / upsert / recover / delete support
- the frontend still owns canonicalization, field order, and `identityHash` generation

### Implemented minimal vault APIs

These are the minimum APIs implemented for the current phase.

#### 1. Get vault status

```text
GET /api/users/me/creator-identity-vault
```

Response example:

```json
{
  "enabled": true,
  "storageMode": "server_encrypted",
  "hasBackup": true,
  "schemaVersion": "app_cn_identity_v1",
  "identityHash": "0xabc123...",
  "payloadChecksum": "sha256:3b0d...",
  "updatedAt": "2026-03-30T00:00:00.000Z"
}
```

Notes:

- This endpoint should return metadata only.
- It should not return `encryptedPayload` by default.

#### 2. Create or update vault backup

```text
PUT /api/users/me/creator-identity-vault
```

Request example:

```json
{
  "storageMode": "server_encrypted",
  "schemaVersion": "app_cn_identity_v1",
  "identityHash": "0xabc123...",
  "payloadChecksum": "sha256:3b0d...",
  "encryptedPayload": "base64-or-armor-ciphertext"
}
```

Backend behavior:

- save or update vault record
- set `storageMode=server_encrypted`
- store `identityHash`, `schemaVersion`, `payloadChecksum`, `encryptedPayload`
- update backup timestamp

#### 3. Recover encrypted payload

```text
POST /api/users/me/creator-identity-vault/recover
```

Response example:

```json
{
  "storageMode": "server_encrypted",
  "schemaVersion": "app_cn_identity_v1",
  "identityHash": "0xabc123...",
  "payloadChecksum": "sha256:3b0d...",
  "encryptedPayload": "base64-or-armor-ciphertext"
}
```

Reason to use `POST` instead of public `GET`:

- recovery is a more sensitive action
- easier to attach additional audit or secondary confirmation later

#### 4. Delete vault backup

```text
DELETE /api/users/me/creator-identity-vault
```

Backend behavior:

- set `encryptedPayload = null`
- set `identityHash = null`
- set `schemaVersion = null`
- set `payloadChecksum = null`
- set `storageMode = local_only`
- set `deletedAt = now()`

## Recommended encryptedPayload Format

The backend should store `encryptedPayload` as an opaque string.
The following is a recommended plaintext structure before frontend encryption.

```json
{
  "schemaVersion": "app_cn_identity_v1",
  "producer": {
    "app": "emotion-music-h5",
    "version": "1.2.0"
  },
  "subjectType": "natural_person",
  "locale": "zh-CN",
  "fieldOrder": [
    "countryCode",
    "legalName",
    "idType",
    "idNumber",
    "region"
  ],
  "canonicalization": {
    "rule": "frontend-defined",
    "notes": "Current stage frontend-owned canonicalization"
  },
  "canonicalPayload": "countryCode=CN\nlegalName=张三\nidType=resident_id\nidNumber=110101199001011234\nregion=CN-110000",
  "identityHash": "0xabc123...",
  "sourceData": {
    "countryCode": "CN",
    "legalName": "张三",
    "idType": "resident_id",
    "idNumber": "110101199001011234",
    "region": "CN-110000"
  },
  "generatedAt": "2026-03-30T00:00:00.000Z"
}
```

### Important rules

- `fieldOrder` is frontend-defined and must be preserved
- `canonicalPayload` is the exact input used for `identityHash`
- `identityHash` inside the encrypted payload should match the top-level plaintext `identityHash`
- `sourceData` is for user recovery and editing, not backend interpretation

## Backend/Frontend Contract

### Backend must not assume

- what fields are required
- what exact field order is correct
- what canonical separator is used
- what special-character handling rules are applied

### Backend may safely assume

- `schemaVersion` identifies the frontend rule set
- `identityHash` is the business-facing identifier
- `encryptedPayload` can be stored and returned without semantic parsing

## Upgrade Path

### Current stage

- frontend owns canonicalization
- backend owns vault storage and recovery

### Future stage if RMC publishes an official schema

Frontend can switch from:

- `app_cn_identity_v1`

to something like:

- `rmc_identity_cn_v1`

Backend changes should stay minimal:

- continue storing `schemaVersion`
- continue storing opaque `encryptedPayload`
- continue using top-level `identityHash`

This keeps backward compatibility for old backups.

## Recommended Next Steps

1. Keep `PUT /api/users/me/creator-info-storage` as the policy switch endpoint
2. Use `GET /api/users/me/creator-identity-vault` for status-driven UI rendering
3. Use `PUT /api/users/me/creator-identity-vault` to upload encrypted backup data
4. Use `POST /api/users/me/creator-identity-vault/recover` for new-device restoration
5. Use `DELETE /api/users/me/creator-identity-vault` for explicit cloud-backup deletion
6. Later, migrate copyright PUID derivation to use `identityHash` instead of the temporary `email:userId` approach

## Quick Integration Guidance For Frontend Developers

### Current phase

- Do not wait for backend-side normalization rules
- The frontend should build and version its own schema now
- Always upload:
  - `schemaVersion`
  - `identityHash`
  - `encryptedPayload`
  - `payloadChecksum`

### Recovery flow

1. User logs in on a new device
2. Frontend checks vault status
3. If `hasBackup=true`, call recovery endpoint
4. Frontend decrypts payload locally
5. Frontend restores original identity fields, field order, and canonical payload

### AI tool guidance

When an AI coding tool integrates this module, treat:

- `encryptedPayload` as opaque storage
- `schemaVersion` as version routing metadata
- `identityHash` as business-facing stable identifier

Do not invent backend-side parsing logic unless the schema has been officially standardized.
