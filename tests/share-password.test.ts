import { describe, expect, it } from "vitest";
import { hashSharePassword, verifySharePassword } from "../lib/share-password";

describe("share password hashing", () => {
  it("verifies the correct password", () => {
    const stored = hashSharePassword("hunter2 with spaces");
    expect(verifySharePassword("hunter2 with spaces", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    const stored = hashSharePassword("correct");
    expect(verifySharePassword("wrong", stored)).toBe(false);
  });

  it("salts: same password hashes differently twice", () => {
    expect(hashSharePassword("abc")).not.toBe(hashSharePassword("abc"));
  });

  it("rejects malformed stored values without throwing", () => {
    expect(verifySharePassword("abc", "not-a-valid-record")).toBe(false);
    expect(verifySharePassword("abc", "")).toBe(false);
  });
});
