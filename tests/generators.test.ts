import { describe, expect, it } from "vitest";
import { generateTempPassword } from "../lib/temp-password";
import { generateShareToken } from "../lib/share-token";

describe("generators", () => {
  it("temp password is 16 chars and unique", () => {
    const a = generateTempPassword();
    expect(a).toHaveLength(16);
    expect(a).not.toBe(generateTempPassword());
  });

  it("temp password avoids ambiguous characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateTempPassword()).not.toMatch(/[0O1lI]/);
    }
  });

  it("share token is 32 URL-safe chars and unique", () => {
    const t = generateShareToken();
    expect(t).toHaveLength(32);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(t).not.toBe(generateShareToken());
  });
});
