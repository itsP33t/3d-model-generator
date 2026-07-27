import { describe, expect, it } from "vitest";
import { titleFromPrompt } from "../lib/project-title";

describe("titleFromPrompt", () => {
  it("uses the prompt as-is when short", () => {
    expect(titleFromPrompt("a ceramic vase")).toBe("a ceramic vase");
  });

  it("truncates at 60 chars on a word boundary with ellipsis", () => {
    const long = "a very detailed ceramic vase with intricate blue glaze patterns from the ming dynasty";
    const title = titleFromPrompt(long);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith("…")).toBe(true);
    expect(title).not.toContain("  ");
  });

  it("falls back for empty/whitespace prompts (image-upload mode)", () => {
    expect(titleFromPrompt("")).toBe("Untitled model");
    expect(titleFromPrompt("   ")).toBe("Untitled model");
  });

  it("collapses newlines and repeated whitespace", () => {
    expect(titleFromPrompt("a\n  vase")).toBe("a vase");
  });
});
