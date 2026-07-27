/**
 * Single authorization rule for /api/assets/[id]. Pure so it is testable:
 * the route handler gathers the inputs, this decides.
 */
export function canAccessAsset(input: {
  hasSession: boolean;
  share: { enabled: boolean; passwordHash: string | null } | null;
  shareCookieValid: boolean;
}): boolean {
  if (input.hasSession) return true;
  if (!input.share?.enabled) return false;
  if (!input.share.passwordHash) return true;
  return input.shareCookieValid;
}
