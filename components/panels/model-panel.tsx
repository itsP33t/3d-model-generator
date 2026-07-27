"use client";

import { useEffect, useState } from "react";
import { Download, RotateCcw } from "lucide-react";
import { Beam } from "@/components/beam";
import { Button } from "@/components/ui/button";
import { ModelViewer } from "@/components/model-viewer/model-viewer";

/** Matches Beam's flash duration of 2s. */
const FLASH_MS = 2000;

function ModelPanel({
  modelUrl,
  renderDataUri,
  onReset,
}: {
  modelUrl: string;
  renderDataUri: string;
  onReset: () => void;
}) {
  const [beamActive, setBeamActive] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setBeamActive(false), FLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  function download(href: string, filename: string) {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = filename;
    anchor.click();
  }

  return (
    <div className="flex flex-col gap-8">
      <Beam variant="flash" active={beamActive}>
        <div className="aspect-square w-full overflow-hidden rounded-lg border-line bg-ink-4 shadow-stage border">
          <ModelViewer src={modelUrl} alt="Generated 3D model" className="h-full w-full" />
        </div>
      </Beam>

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
        <p className="font-mono text-label text-paper-3 uppercase">Send the .glb to your team</p>
      </div>
    </div>
  );
}

export { ModelPanel };
