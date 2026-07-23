const ALGORITHM = "AES-GCM";
const IV_LENGTH = 16;
const KEY_LENGTH = 32;

function hexToUint8Array(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

function uint8ArrayToHex(arr: Uint8Array): string {
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function getKey(): Promise<CryptoKey> {
  const hexKey = process.env.FIELD_ENCRYPTION_KEY || "";
  if (!hexKey) {
    throw new Error("FIELD_ENCRYPTION_KEY environment variable is required");
  }
  const keyData = hexToUint8Array(hexKey);
  return crypto.subtle.importKey("raw", keyData, { name: ALGORITHM }, false, ["encrypt", "decrypt"]);
}

export async function encryptField(plaintext: string): Promise<string> {
  const key = await getKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoder = new TextEncoder();

  const cipher = await crypto.subtle.encrypt({ name: ALGORITHM, iv }, key, encoder.encode(plaintext));

  const authTag = (cipher as ArrayBuffer).slice(-16);
  const encrypted = (cipher as ArrayBuffer).slice(0, -16);

  return `${uint8ArrayToHex(iv)}:${uint8ArrayToHex(new Uint8Array(authTag))}:${uint8ArrayToHex(new Uint8Array(encrypted))}`;
}

export async function decryptField(ciphertext: string): Promise<string> {
  const key = await getKey();
  const parts = ciphertext.split(":");

  if (parts.length !== 3) {
    throw new Error("Invalid ciphertext format");
  }

  const iv = hexToUint8Array(parts[0]);
  const authTag = hexToUint8Array(parts[1]);
  const encrypted = hexToUint8Array(parts[2]);

  const combined = new Uint8Array(encrypted.length + authTag.length);
  combined.set(encrypted);
  combined.set(authTag, encrypted.length);

  const decrypted = await crypto.subtle.decrypt({ name: ALGORITHM, iv }, key, combined);

  return new TextDecoder().decode(decrypted);
}

export async function hashForSearch(plaintext: string): Promise<string> {
  const salt = process.env.SEARCH_HASH_SALT || "default-salt-change-in-production";
  const encoder = new TextEncoder();
  const keyData = encoder.encode(salt);
  const key = await crypto.subtle.importKey("raw", keyData, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(plaintext.toLowerCase().trim()));
  return uint8ArrayToHex(new Uint8Array(signature));
}

export function generateEncryptionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_LENGTH));
  return uint8ArrayToHex(bytes);
}
