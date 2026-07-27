import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/** Format: `<hex salt>:<hex scrypt key>`. Node scrypt defaults (N=16384). */
export function hashSharePassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH);
  return `${salt}:${key.toString("hex")}`;
}

export function verifySharePassword(password: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex || hex.length !== KEY_LENGTH * 2) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}
