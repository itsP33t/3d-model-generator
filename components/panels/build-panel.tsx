import { Beam } from "@/components/beam";
import { Diamond } from "@/components/diamond";

function BuildPanel() {
  return (
    <Beam variant="pulse">
      <div className="flex flex-col items-center justify-center gap-6 rounded-lg border-line bg-ink-1 px-8 py-24 shadow-card border">
        <Diamond variant="spin" className="size-8 text-paper-1" />
        <p className="text-paper-2 text-body-sm">Usually a minute or two.</p>
      </div>
    </Beam>
  );
}

export { BuildPanel };
