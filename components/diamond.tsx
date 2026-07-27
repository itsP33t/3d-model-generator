type DiamondVariant = "spin" | "solid" | "outline";
type DiamondGlyph = "diamond" | "frame" | "gem";

/**
 * A 4×4 pixel on the 20×20 grid. `sparse` marks the pixels the `outline`
 * state keeps, so an upcoming step is legible by shape alone rather than
 * by telling two greys apart.
 */
type Pixel = { x: number; y: number; sparse: boolean };

/**
 * Three glyphs, one pixel language, reading as a progression:
 * a hollow idea, then something framed and judged, then a solid object.
 * Each step of the rail owns one, so no two steps ever share a silhouette.
 */
const GLYPHS: Record<DiamondGlyph, Pixel[]> = {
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
};

/** One full chase cycle, in seconds. Matches the CSS animation duration. */
const CHASE_SECONDS = 0.8;

function Diamond({
  variant = "spin",
  glyph = "diamond",
  ...props
}: React.ComponentProps<"svg"> & {
  variant?: DiamondVariant;
  glyph?: DiamondGlyph;
}) {
  const all = GLYPHS[glyph];
  const pixels = variant === "outline" ? all.filter((pixel) => pixel.sparse) : all;
  const isSpinning = variant === "spin";

  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      {...(isSpinning
        ? { role: "status", "aria-label": "Loading" }
        : { "aria-hidden": true })}
      {...props}
    >
      {isSpinning && (
        <style>
          {`
            @keyframes diamond-chase {
              0% { opacity: 0; }
              1% { opacity: 1; }
              100% { opacity: 0; }
            }
            @keyframes diamond-pulse {
              0%, 100% { opacity: 0.25; }
              50% { opacity: 1; }
            }
            .diamond-pixel {
              animation: diamond-chase ${CHASE_SECONDS}s ease-in-out infinite;
            }
            @media (prefers-reduced-motion: reduce) {
              .diamond-pixel {
                animation: diamond-pulse 1.6s ease-in-out infinite;
                animation-delay: 0s !important;
              }
            }
          `}
        </style>
      )}
      {pixels.map((pixel, index) => (
        <rect
          key={`${pixel.x}-${pixel.y}`}
          className={isSpinning ? "diamond-pixel" : undefined}
          // Normalised by pixel count so every glyph completes one cycle in
          // CHASE_SECONDS, however many pixels it has.
          style={
            isSpinning
              ? { animationDelay: `${((index / pixels.length) * CHASE_SECONDS).toFixed(3)}s` }
              : undefined
          }
          x={pixel.x}
          y={pixel.y}
          width="4"
          height="4"
        />
      ))}
    </svg>
  );
}

export { Diamond };
export type { DiamondVariant, DiamondGlyph };
