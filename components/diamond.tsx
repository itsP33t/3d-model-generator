import { GLYPHS, type DiamondGlyph } from "@/lib/glyphs";

type DiamondVariant = "spin" | "solid" | "outline";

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
