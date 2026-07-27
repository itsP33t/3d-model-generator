"use client";

import { useSyncExternalStore } from "react";
import { BorderBeam } from "border-beam";

type BeamVariant = "line" | "pulse" | "flash";

/**
 * The only sanctioned gradient in Peter Imagine.
 *
 * A beam means the system is working. Three appearances, no others:
 *   rendering  -> variant="line"   on the brief card
 *   modeling   -> variant="pulse"  on the build stage
 *   complete   -> variant="flash"  one cycle on the model stage, then quiet
 *
 * Never on buttons at rest, cards at rest, the rail, or input focus.
 * Focus is a ring, not a beam.
 */
const VARIANTS: Record<BeamVariant, { size: "line" | "pulse-inner" | "md"; duration?: number }> = {
  line: { size: "line" },
  pulse: { size: "pulse-inner" },
  flash: { size: "md", duration: 2 },
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

function Beam({
  variant,
  active = true,
  className,
  children,
}: {
  variant: BeamVariant;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const { size, duration } = VARIANTS[variant];

  return (
    <BorderBeam
      size={size}
      duration={duration}
      theme="dark"
      colorVariant="colorful"
      strength={0.65}
      active={active && !reducedMotion}
      className={className}
    >
      {children}
    </BorderBeam>
  );
}

export { Beam };
export type { BeamVariant };
