"use client";

import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Diamond } from "@/components/diamond";
import { ModelViewer } from "@/components/model-viewer/model-viewer";

/**
 * Reached only when saving failed. The happy path navigates straight to the
 * project page, so there is no success state here and no celebratory beam —
 * this exists so a finished model survives a failed database write long
 * enough to be retried or downloaded.
 */
function ModelPanel({
  modelUrl,
  renderDataUri,
  saveState,
  onRetrySave,
  onReset,
}: {
  modelUrl: string;
  renderDataUri: string;
  saveState: "idle" | "saving" | "save_error";
  onRetrySave: () => void;
  onReset: () => void;
}) {
  function download(href: string, filename: string) {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = filename;
    anchor.click();
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="aspect-square w-full overflow-hidden rounded-lg border border-line bg-ink-4 shadow-stage">
        <ModelViewer src={modelUrl} alt="Generated 3D model" className="h-full w-full" />
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => download(modelUrl, "model.glb")}>
            <Download />
            Download .glb
          </Button>
          <Button size="lg" variant="outline" onClick={() => download(renderDataUri, `render.${renderDataUri.split(";")[0].split("/")[1] ?? "png"}`)}>
            <Download />
            Download image
          </Button>
          <Button size="icon-lg" variant="ghost" className="ml-auto" onClick={onReset} aria-label="New brief">
            <RotateCcw />
          </Button>
        </div>
        <div className="flex items-center gap-3 border-t border-line-subtle pt-4">
          {saveState === "saving" && (
            <>
              <Diamond variant="spin" className="size-4 text-paper-1" />
              <p className="font-mono text-label uppercase text-paper-3">Saving project</p>
            </>
          )}
          {saveState === "save_error" && (
            <>
              <p className="text-body-sm text-destructive">Saving failed. The model is still here.</p>
              <Button size="sm" variant="outline" className="ml-auto" onClick={onRetrySave}>
                Retry save
              </Button>
            </>
          )}
        </div>
        <p className="font-mono text-label uppercase text-paper-3">Download it now if the retry keeps failing</p>
      </div>
    </div>
  );
}

export { ModelPanel };
