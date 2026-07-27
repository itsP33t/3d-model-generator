export type DiamondGlyph = "diamond" | "frame" | "gem" | "pair";

/**
 * A 4×4 pixel on the 20×20 grid. `sparse` marks the pixels the `outline`
 * state keeps, so an upcoming step is legible by shape alone rather than
 * by telling two greys apart.
 */
export type Pixel = { x: number; y: number; sparse: boolean };

/**
 * One pixel language. The three generator glyphs read as a progression:
 * a hollow idea, then something framed and judged, then a solid object.
 * No two glyphs may share a silhouette in either the solid or the sparse
 * set — `tests/glyphs.test.ts` enforces that.
 */
export const GLYPHS: Record<DiamondGlyph, Pixel[]> = {
  // 01 BRIEF — a hollow ring, clockwise from top. Also the wordmark and spinner.
  diamond: [
    { x: 8, y: 0, sparse: true },
    { x: 12, y: 4, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 12, y: 12, sparse: false },
    { x: 8, y: 16, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 0, y: 8, sparse: true },
    { x: 4, y: 4, sparse: false },
  ],
  // 02 REVIEW — crop marks around a focus point.
  frame: [
    { x: 0, y: 0, sparse: true },
    { x: 16, y: 0, sparse: true },
    { x: 8, y: 8, sparse: false },
    { x: 16, y: 16, sparse: true },
    { x: 0, y: 16, sparse: true },
  ],
  // 03 MODEL — a filled volume. The object finally exists.
  gem: [
    { x: 8, y: 0, sparse: true },
    { x: 4, y: 4, sparse: false },
    { x: 8, y: 4, sparse: false },
    { x: 12, y: 4, sparse: false },
    { x: 0, y: 8, sparse: true },
    { x: 4, y: 8, sparse: false },
    { x: 8, y: 8, sparse: true },
    { x: 12, y: 8, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 8, y: 12, sparse: false },
    { x: 12, y: 12, sparse: false },
    { x: 8, y: 16, sparse: true },
  ],
  // PEOPLE — two rings sharing a centre. The only glyph with two lobes, and
  // the only one that does not span the full box: it reads as a pair, not an
  // object. Outline keeps the four shoulders, which no other outline uses.
  pair: [
    { x: 4, y: 4, sparse: true },
    { x: 12, y: 4, sparse: true },
    { x: 0, y: 8, sparse: true },
    { x: 8, y: 8, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 12, y: 12, sparse: false },
  ],
};
