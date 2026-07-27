import { describe, expect, it } from "vitest";
import { isNavActive, needsLeaveConfirm } from "../lib/nav";

describe("isNavActive", () => {
  it("matches the exact path", () => {
    expect(isNavActive("/dashboard", "/dashboard")).toBe(true);
  });

  it("matches a nested path under the href", () => {
    expect(isNavActive("/projects/abc123", "/projects")).toBe(true);
  });

  it("does not match a sibling that merely shares a prefix", () => {
    expect(isNavActive("/peoplezone", "/people")).toBe(false);
  });

  it("does not match an unrelated path", () => {
    expect(isNavActive("/people", "/dashboard")).toBe(false);
  });

  it("ignores a trailing slash on the pathname", () => {
    expect(isNavActive("/dashboard/", "/dashboard")).toBe(true);
  });
});

describe("needsLeaveConfirm", () => {
  it("confirms while a render is in flight", () => {
    expect(needsLeaveConfirm("rendering")).toBe(true);
  });

  it("confirms while a model is building", () => {
    expect(needsLeaveConfirm("modeling")).toBe(true);
  });

  it("does not confirm when idle", () => {
    expect(needsLeaveConfirm("idle")).toBe(false);
  });

  it("does not confirm at review, complete or error", () => {
    expect(needsLeaveConfirm("review")).toBe(false);
    expect(needsLeaveConfirm("complete")).toBe(false);
    expect(needsLeaveConfirm("error")).toBe(false);
  });
});
