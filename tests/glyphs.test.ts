import { describe, expect, it } from "vitest";
import { GLYPHS, type Pixel } from "../lib/glyphs";

/** A stable, order-independent fingerprint of a pixel set. */
function silhouette(pixels: Pixel[]): string {
  return pixels.map((p) => `${p.x},${p.y}`).sort().join(" ");
}

const names = Object.keys(GLYPHS) as (keyof typeof GLYPHS)[];

describe("glyph silhouettes", () => {
  it("includes a dedicated glyph for People", () => {
    expect(names).toContain("pair");
  });

  it("gives every glyph a unique solid silhouette", () => {
    const seen = new Map<string, string>();
    for (const name of names) {
      const key = silhouette(GLYPHS[name]);
      expect(seen.get(key), `${name} collides with ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  it("gives every glyph a unique outline silhouette", () => {
    const seen = new Map<string, string>();
    for (const name of names) {
      const key = silhouette(GLYPHS[name].filter((p) => p.sparse));
      expect(seen.get(key), `${name} collides with ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  /**
   * Scoped to `pair` on purpose. `diamond`'s outline is already a subset of
   * `gem`'s — they differ only by gem's centre pixel — and that predates the
   * nav work. Those two are still told apart by pixel count at render size,
   * so it is accepted rather than fixed; changing either would alter how the
   * generator rail looks today. What `pair` must not do is repeat that, since
   * it sits directly beside `diamond` in the nav.
   */
  it("keeps the pair outline independent of every other outline", () => {
    const outline = (name: keyof typeof GLYPHS) =>
      GLYPHS[name].filter((p) => p.sparse).map((p) => `${p.x},${p.y}`);

    const pair = new Set(outline("pair"));
    for (const other of names) {
      if (other === "pair") continue;
      const theirs = outline(other);
      expect(
        theirs.every((k) => pair.has(k)),
        `${other} outline is a subset of pair outline`,
      ).toBe(false);
      expect(
        outline("pair").every((k) => new Set(theirs).has(k)),
        `pair outline is a subset of ${other} outline`,
      ).toBe(false);
    }
  });

  it("keeps every pixel on the 4px grid inside the 20x20 box", () => {
    for (const name of names) {
      for (const pixel of GLYPHS[name]) {
        expect(pixel.x % 4, `${name} x off-grid`).toBe(0);
        expect(pixel.y % 4, `${name} y off-grid`).toBe(0);
        expect(pixel.x).toBeGreaterThanOrEqual(0);
        expect(pixel.x).toBeLessThanOrEqual(16);
        expect(pixel.y).toBeGreaterThanOrEqual(0);
        expect(pixel.y).toBeLessThanOrEqual(16);
      }
    }
  });

  it("gives every glyph at least one outline pixel", () => {
    for (const name of names) {
      expect(GLYPHS[name].some((p) => p.sparse), `${name} has no sparse pixels`).toBe(true);
    }
  });
});
