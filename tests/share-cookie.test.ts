import { describe, expect, it } from "vitest";
import { shareCookieName, shareCookieValue, verifyShareCookie } from "../lib/share-cookie";

const SECRET = "test-secret-at-least-32-characters!!";

describe("share unlock cookie", () => {
  it("round-trips", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok123", "salt:hash", SECRET)).toBe(true);
  });

  it("is invalidated by a password change (different hash)", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok123", "other:hash", SECRET)).toBe(false);
  });

  it("is invalidated by token regeneration", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok456", "salt:hash", SECRET)).toBe(false);
  });

  it("rejects garbage values without throwing", () => {
    expect(verifyShareCookie("garbage", "tok123", "salt:hash", SECRET)).toBe(false);
    expect(verifyShareCookie("", "tok123", "salt:hash", SECRET)).toBe(false);
  });

  it("namespaces the cookie by token", () => {
    expect(shareCookieName("abc")).toContain("abc");
    expect(shareCookieName("abc")).not.toBe(shareCookieName("def"));
  });
});
