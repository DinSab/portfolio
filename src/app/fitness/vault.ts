const utf8 = new TextEncoder();
const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join("");

export async function deviceKey(input: string) {
  const value = input.toUpperCase().replace(/[\s-]/g, "");
  if (!/^[A-Z2-7]{32}$/.test(value)) throw new Error("Schlüssel ungültig. Verwende deine persönliche Schlüsseldatei.");
  return crypto.subtle.importKey("raw", utf8.encode(value), "HKDF", false, ["deriveKey", "deriveBits"]);
}

// The bearer token authenticates requests but cannot decrypt a fitness journal.
export async function fitnessKeys(device: CryptoKey) {
  const params = (label: string) => ({
    name: "HKDF", hash: "SHA-256", salt: utf8.encode("fitness:v1"), info: utf8.encode(label),
  });
  const token = hex(await crypto.subtle.deriveBits(params("auth"), device, 256));
  const cipher = await crypto.subtle.deriveKey(params("encryption"), device, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  async function seal(label: string, bytes: ArrayBuffer) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8.encode(label) }, cipher, bytes);
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encrypted), iv.length);
    return result.buffer;
  }
  function unseal(label: string, bytes: ArrayBuffer) {
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: utf8.encode(label) }, cipher, bytes.slice(12));
  }
  const encode = (label: string, data: unknown) => seal(label, utf8.encode(JSON.stringify(data)).buffer);
  async function decode<T>(label: string, body: ArrayBuffer): Promise<T> {
    return JSON.parse(new TextDecoder().decode(await unseal(label, body)));
  }
  return { token, encode, decode };
}

export type Keys = Awaited<ReturnType<typeof fitnessKeys>>;
