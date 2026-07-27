import type { GeneratorPhase } from "@/types/generator";

/**
 * A nav item is lit for its own route and anything nested beneath it, so
 * `/projects/[id]` keeps PROJECTS lit. The trailing-slash guard is what stops
 * `/peoplezone` from lighting `/people` — a bare `startsWith` would match it.
 */
export function isNavActive(pathname: string, href: string): boolean {
  const normalised = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return normalised === href || normalised.startsWith(`${href}/`);
}

/**
 * Leaving during these two phases abandons work the user cannot recover:
 * nothing is persisted until the model finishes and `saveProjectAction` runs.
 */
const IN_FLIGHT_PHASES: ReadonlySet<GeneratorPhase> = new Set(["rendering", "modeling"]);

export function needsLeaveConfirm(phase: GeneratorPhase): boolean {
  return IN_FLIGHT_PHASES.has(phase);
}
