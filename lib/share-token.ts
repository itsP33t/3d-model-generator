import { randomBytes } from "node:crypto";

/** 24 random bytes → 32 base64url chars. Unguessable share URL segment. */
export function generateShareToken(): string {
  return randomBytes(24).toString("base64url");
}
