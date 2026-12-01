/** Cifrado de bóveda en el cliente (AES-256-GCM + PBKDF2). El hub solo guarda ciphertext. */

const PBKDF2_ITERATIONS = 310_000;
const VERIFIER_PLAIN = "finext-vault-v1-ok";

function toB64(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < view.length; i += 1) binary += String.fromCharCode(view[i]!);
  return btoa(binary);
}

function fromB64(value: string) {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export function newSalt() {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return toB64(salt);
}

export async function deriveVaultKey(passphrase: string, saltB64: string) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: fromB64(saltB64),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealJson(key: CryptoKey, data: unknown) {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return `${toB64(iv)}.${toB64(cipher)}`;
}

export async function openJson<T>(key: CryptoKey, payload: string): Promise<T> {
  const [ivB64, dataB64] = String(payload || "").split(".");
  if (!ivB64 || !dataB64) throw new Error("Secreto corrupto");
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromB64(ivB64) },
    key,
    fromB64(dataB64),
  );
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

export async function makeVerifier(key: CryptoKey) {
  return sealJson(key, { ok: VERIFIER_PLAIN, at: Date.now() });
}

export async function checkVerifier(key: CryptoKey, verifier: string) {
  try {
    const data = await openJson<{ ok?: string }>(key, verifier);
    return data.ok === VERIFIER_PLAIN;
  } catch {
    return false;
  }
}

export type VaultSecret = { password: string; notes: string };

export function generatePassword(length = 20) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
