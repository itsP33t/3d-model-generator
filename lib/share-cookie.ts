import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Unlock cookie for a password-protected share. The value commits to BOTH
 * the token and the current passwordHash, so regenerating the token or
 * changing the password invalidates every cookie in the wild.
 */
export function shareCookieName(token: string): string {
  return `pi_share_${token}`;
}

export function shareCookieValue(token: string, passwordHash: string, secret: string): string {
  return createHmac("sha256", secret).update(`${token}:${passwordHash}`).digest("base64url");
}

export function verifyShareCookie(value: string, token: string, passwordHash: string, secret: string): boolean {
  const expected = shareCookieValue(token, passwordHash, secret);
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
