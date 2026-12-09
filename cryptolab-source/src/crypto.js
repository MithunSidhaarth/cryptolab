export const enc = new TextEncoder();
export const dec = new TextDecoder();
export const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
export const b64 = (b) => {
  let s = "";
  new Uint8Array(b).forEach((c) => (s += String.fromCharCode(c)));
  return btoa(s);
};
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const rnd = (n) => crypto.getRandomValues(new Uint8Array(n));
export const ITER = 150000;
export const ALGS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"];

export async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export function bitDiff(a, b) {
  const bits = new Uint8Array(256);
  let count = 0;
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 8; j++) {
      const d = ((a[i] ^ b[i]) >> (7 - j)) & 1;
      bits[i * 8 + j] = d;
      count += d;
    }
  }
  return { bits, count };
}

export function entropy(pw) {
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
  return pw.length * Math.log2(pool || 1);
}

export const shortStr = (s, n = 10) => (s.length > n * 2 + 1 ? s.slice(0, n) + "…" + s.slice(-n) : s);
