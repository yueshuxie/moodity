/**
 * Crypto Service - PBKDF2 + AES-256-GCM encryption
 * Per WALLET_INTEGRATION.md specification
 */

export interface EncryptedPayload {
  salt: string;        // base64
  iv: string;          // base64 (12 bytes for GCM)
  ciphertext: string;  // base64
  checksum: string;    // hex (SHA-256 of plaintext)
}

/**
 * Derive encryption key from password using PBKDF2-SHA256
 */
async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordData = encoder.encode(password);

  const baseKey = await crypto.subtle.importKey(
    'raw',
    passwordData,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Calculate SHA-256 checksum of data
 */
async function calculateChecksum(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Encrypt plaintext using AES-256-GCM with PBKDF2 key derivation
 */
export async function encryptWithPassword(
  plaintext: string,
  password: string
): Promise<EncryptedPayload> {
  // Generate random salt (32 bytes) and IV (12 bytes for GCM)
  const salt = crypto.getRandomValues(new Uint8Array(32));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  // Derive key
  const key = await deriveKey(password, salt);

  // Encrypt
  const encoder = new TextEncoder();
  const plaintextData = encoder.encode(plaintext);

  const ciphertextBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintextData
  );

  // Calculate checksum
  const checksum = await calculateChecksum(plaintext);

  // Convert to base64
  const toBase64 = (buffer: ArrayBuffer | Uint8Array): string => {
    const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer;
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  return {
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertextBuffer),
    checksum,
  };
}

/**
 * Decrypt ciphertext using AES-256-GCM with PBKDF2 key derivation
 */
export async function decryptWithPassword(
  payload: EncryptedPayload,
  password: string
): Promise<string> {
  // Decode base64
  const fromBase64 = (base64: string): Uint8Array => {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  };

  const salt = fromBase64(payload.salt);
  const iv = fromBase64(payload.iv);
  const ciphertext = fromBase64(payload.ciphertext);

  // Derive key
  const key = await deriveKey(password, salt);

  // Decrypt
  const plaintextBuffer = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );

  // Decode plaintext
  const decoder = new TextDecoder();
  const plaintext = decoder.decode(plaintextBuffer);

  // Verify checksum
  const calculatedChecksum = await calculateChecksum(plaintext);
  if (calculatedChecksum !== payload.checksum) {
    throw new Error('Decryption failed: checksum mismatch (wrong password?)');
  }

  return plaintext;
}

/**
 * Check if Web Crypto API is available
 */
export function isCryptoAvailable(): boolean {
  return typeof crypto !== 'undefined' &&
    typeof crypto.subtle !== 'undefined' &&
    typeof crypto.getRandomValues !== 'undefined';
}
