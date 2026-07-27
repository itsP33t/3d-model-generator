import { describe, expect, it } from "vitest";
import { canAccessAsset } from "../lib/asset-access";

describe("asset access", () => {
  it("allows any signed-in user", () => {
    expect(canAccessAsset({ hasSession: true, share: null, shareCookieValid: false })).toBe(true);
  });

  it("denies anonymous when the project is unshared", () => {
    expect(canAccessAsset({ hasSession: false, share: null, shareCookieValid: false })).toBe(false);
  });

  it("denies anonymous when the share is disabled", () => {
    expect(canAccessAsset({ hasSession: false, share: { enabled: false, passwordHash: null }, shareCookieValid: false })).toBe(false);
  });

  it("allows anonymous on an enabled passwordless share", () => {
    expect(canAccessAsset({ hasSession: false, share: { enabled: true, passwordHash: null }, shareCookieValid: false })).toBe(true);
  });

  it("requires a valid unlock cookie on a password-protected share", () => {
    const share = { enabled: true, passwordHash: "salt:hash" };
    expect(canAccessAsset({ hasSession: false, share, shareCookieValid: false })).toBe(false);
    expect(canAccessAsset({ hasSession: false, share, shareCookieValid: true })).toBe(true);
  });
});
