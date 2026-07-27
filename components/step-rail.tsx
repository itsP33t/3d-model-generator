import Link from "next/link";
import { Diamond, type DiamondGlyph, type DiamondVariant } from "@/components/diamond";
import type { GeneratorPhase } from "@/types/generator";

/**
 * Each step owns a distinct glyph. Without this they collide: the diamond
 * encodes *state*, so two upcoming steps rendered an identical silhouette.
 */
const STEPS: { id: "brief" | "review" | "model"; label: string; glyph: DiamondGlyph }[] = [
  { id: "brief", label: "01 BRIEF", glyph: "diamond" },
  { id: "review", label: "02 REVIEW", glyph: "frame" },
  { id: "model", label: "03 MODEL", glyph: "gem" },
];

type StepId = (typeof STEPS)[number]["id"];
type StepState = "upcoming" | "current" | "working" | "done" | "error";

/** Which step each phase is sitting on. */
const PHASE_STEP: Record<GeneratorPhase, StepId> = {
  idle: "brief",
  rendering: "brief",
  review: "review",
  modeling: "model",
  complete: "model",
  error: "brief", // overridden by hasRender — see below
};

const WORKING_PHASES: ReadonlySet<GeneratorPhase> = new Set(["rendering", "modeling"]);

function stepStates(phase: GeneratorPhase, hasRender: boolean): Record<StepId, StepState> {
  // `error` is terminal and does not record the failed step; derive it.
  const activeStep: StepId = phase === "error" ? (hasRender ? "model" : "brief") : PHASE_STEP[phase];
  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);

  const states = {} as Record<StepId, StepState>;
  STEPS.forEach((step, index) => {
    if (phase === "complete") {
      states[step.id] = "done";
    } else if (index < activeIndex) {
      states[step.id] = "done";
    } else if (index > activeIndex) {
      states[step.id] = "upcoming";
    } else if (phase === "error") {
      states[step.id] = "error";
    } else if (WORKING_PHASES.has(phase)) {
      states[step.id] = "working";
    } else {
      states[step.id] = "current";
    }
  });
  return states;
}

const STATE_STYLE: Record<StepState, { variant: DiamondVariant; diamond: string; text: string }> = {
  upcoming: { variant: "outline", diamond: "text-paper-4", text: "text-paper-3" },
  current: { variant: "solid", diamond: "text-paper-1", text: "text-paper-1" },
  working: { variant: "spin", diamond: "text-paper-1", text: "text-paper-1" },
  done: { variant: "solid", diamond: "text-paper-3", text: "text-paper-3" },
  error: { variant: "solid", diamond: "text-destructive", text: "text-destructive" },
};

function StepRail({ phase, hasRender }: { phase: GeneratorPhase; hasRender: boolean }) {
  const states = stepStates(phase, hasRender);

  return (
    <nav
      aria-label="Progress"
      className="flex shrink-0 gap-8 border-line-subtle bg-ink-0 border-b px-8 py-6 md:h-screen md:sticky md:top-0 md:w-60 md:flex-col md:justify-between md:gap-0 md:border-r md:border-b-0 md:px-8 md:py-8"
    >
      <div className="flex items-center gap-2.5 md:mb-16">
        <Diamond variant="solid" className="size-5 shrink-0 text-paper-1" />
        <span className="font-semibold text-paper-1 text-body leading-tight">Peter Imagine</span>
      </div>

      <ol className="flex items-center gap-6 md:flex-1 md:flex-col md:items-start md:gap-4">
        {STEPS.map((step) => {
          const style = STATE_STYLE[states[step.id]];
          return (
            <li key={step.id} className="flex items-center gap-2.5">
              <Diamond variant={style.variant} glyph={step.glyph} className={`size-3 shrink-0 ${style.diamond}`} />
              <span className={`font-mono text-label uppercase ${style.text}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <p className="hidden font-mono text-label text-paper-3 uppercase md:block">
        <Link href="https://peterkoukal.com" className="transition-colors hover:text-paper-1">
          Petr Koukal
        </Link>
      </p>
    </nav>
  );
}

export { StepRail };
