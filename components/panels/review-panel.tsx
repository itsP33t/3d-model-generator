import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

function ReviewPanel({
  renderDataUri,
  onAccept,
  onDeny,
  onDownload,
}: {
  renderDataUri: string;
  onAccept: () => void;
  onDeny: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="overflow-hidden rounded-lg border-line bg-ink-4 shadow-stage border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={renderDataUri} alt="Generated render awaiting review" className="w-full object-contain" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onAccept}>
          Yes — build it
        </Button>
        <Button size="lg" variant="outline" onClick={onDeny}>
          No — try again
        </Button>
        <Button size="icon-lg" variant="ghost" className="ml-auto" onClick={onDownload} aria-label="Download image">
          <Download />
        </Button>
      </div>
    </div>
  );
}

export { ReviewPanel };
