type DiamondVariant = "spin" | "solid" | "outline";

/** x, y of each 4×4 pixel on the 20×20 grid, clockwise from top. */
const PIXELS = [
  { x: 8, y: 0, cardinal: true }, // top
  { x: 12, y: 4, cardinal: false }, // top right
  { x: 16, y: 8, cardinal: true }, // right
  { x: 12, y: 12, cardinal: false }, // bottom right
  { x: 8, y: 16, cardinal: true }, // bottom
  { x: 4, y: 12, cardinal: false }, // bottom left
  { x: 0, y: 8, cardinal: true }, // left
  { x: 4, y: 4, cardinal: false }, // top left
];

function Diamond({
  variant = "spin",
  ...props
}: React.ComponentProps<"svg"> & { variant?: DiamondVariant }) {
  const pixels = variant === "outline" ? PIXELS.filter((p) => p.cardinal) : PIXELS;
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
              animation: diamond-chase 0.8s ease-in-out infinite;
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
          style={isSpinning ? { animationDelay: `${index * 0.1}s` } : undefined}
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
export type { DiamondVariant };
