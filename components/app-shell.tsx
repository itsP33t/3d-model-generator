import { StepRail } from "@/components/step-rail";
import type { GeneratorPhase } from "@/types/generator";

/** Stage heading per phase. Panels render content only, never a heading. */
const HEADINGS: Record<GeneratorPhase, { eyebrow: string; title: string }> = {
  idle: { eyebrow: "01 BRIEF", title: "Write the brief" },
  rendering: { eyebrow: "01 BRIEF", title: "Write the brief" },
  review: { eyebrow: "02 REVIEW", title: "Does this look right?" },
  modeling: { eyebrow: "03 MODEL", title: "Building the model" },
  complete: { eyebrow: "03 MODEL", title: "Your model" },
  error: { eyebrow: "ERROR", title: "That didn't work." },
};

function AppShell({
  phase,
  hasRender,
  children,
}: {
  phase: GeneratorPhase;
  hasRender: boolean;
  children: React.ReactNode;
}) {
  const { eyebrow, title } = HEADINGS[phase];

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <StepRail phase={phase} hasRender={hasRender} />

      <main className="flex flex-1 items-start justify-center px-6 py-10 md:px-16 md:py-16">
        <div className="w-full max-w-[720px]">
          <header className="mb-8">
            <p className="mb-4 font-mono text-label text-paper-3 uppercase">{eyebrow}</p>
            <h1 className="font-display text-display-lg text-paper-1">{title}</h1>
            <hr className="mt-8 border-line-subtle" />
          </header>

          <div key={phase} className="phase-enter">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export { AppShell };
