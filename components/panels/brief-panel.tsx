"use client";

import { useState } from "react";
import { Beam } from "@/components/beam";
import { Diamond } from "@/components/diamond";
import { ImageDrop, type PendingImage } from "@/components/image-drop";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { scanPrompt } from "@/lib/prompt-scan-rules";
import { promptPresets } from "@/config/presets";
import type { InputMode } from "@/types/generator";

const MODES: { id: InputMode; label: string }[] = [
  { id: "prompt", label: "Write" },
  { id: "image", label: "Upload" },
];

/**
 * Owns the pending image so that switching input mode unmounts it and the
 * selection resets for free. The old PromptForm instead held this state in the
 * parent and cleared it with `useEffect(() => setPendingImage(null), [inputMode])`,
 * which React 19's react-hooks/set-state-in-effect rule rejects. Unmounting is
 * both the lint-clean and the simpler answer — there is no effect at all.
 */
function UploadSection({
  isLoading,
  onImageUpload,
}: {
  isLoading: boolean;
  onImageUpload: (base64: string, mimeType: string) => void;
}) {
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);

  return (
    <>
      <ImageDrop value={pendingImage} onChange={setPendingImage} disabled={isLoading} />
      <Button size="lg" className="self-start" onClick={() => pendingImage && onImageUpload(pendingImage.base64, pendingImage.mimeType)} disabled={pendingImage === null || isLoading}>
        Build the model
      </Button>
    </>
  );
}

function BriefPanel({
  prompt,
  feedbackText,
  showFeedback,
  isLoading,
  inputMode,
  onPromptChange,
  onFeedbackChange,
  onSubmit,
  onInputModeChange,
  onImageUpload,
}: {
  prompt: string;
  feedbackText: string;
  showFeedback: boolean;
  isLoading: boolean;
  inputMode: InputMode;
  onPromptChange: (value: string) => void;
  onFeedbackChange: (value: string) => void;
  onSubmit: () => void;
  onInputModeChange: (mode: InputMode) => void;
  onImageUpload: (base64: string, mimeType: string) => void;
}) {
  const [warnings, setWarnings] = useState<string[] | null>(null);

  function handleSubmit() {
    const found = scanPrompt(prompt);
    if (found.length > 0) setWarnings(found);
    else onSubmit();
  }

  return (
    <>
      <Beam variant="line" active={isLoading}>
        <div className="flex flex-col gap-8 rounded-lg border-line bg-ink-1 p-8 shadow-card border">
          <div className="flex w-fit overflow-hidden rounded-md border-line border">
            {MODES.map((mode, index) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => onInputModeChange(mode.id)}
                aria-pressed={inputMode === mode.id}
                className={`px-5 py-2 font-medium text-body-sm transition-colors ${index > 0 ? "border-line border-l" : ""} ${
                  inputMode === mode.id ? "bg-ink-3 text-paper-1" : "bg-ink-1 text-paper-3 hover:bg-ink-2 hover:text-paper-2"
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {inputMode === "prompt" ? (
            <>
              <div className="flex flex-col gap-3">
                <Label htmlFor="prompt" className="font-mono text-label text-paper-3 uppercase">
                  Describe the object
                </Label>
                <Textarea id="prompt" placeholder="A brushed aluminium desk lamp, matte black shade, soft studio light" value={prompt} onChange={(event) => onPromptChange(event.target.value)} rows={4} disabled={isLoading} />
              </div>

              <div className="flex flex-col gap-3">
                <p className="font-mono text-label text-paper-3 uppercase">Starting points</p>
                <div className="flex flex-wrap gap-2">
                  {promptPresets.map((preset) => (
                    <Button key={preset.name} variant="secondary" size="sm" type="button" disabled={isLoading} onClick={() => onPromptChange(preset.prompt)}>
                      {preset.name}
                    </Button>
                  ))}
                </div>
              </div>

              {showFeedback && (
                <div className="flex flex-col gap-3">
                  <Label htmlFor="feedback" className="font-mono text-label text-paper-3 uppercase">
                    What should change?
                  </Label>
                  <Textarea id="feedback" placeholder="Lower the shade, warmer metal…" value={feedbackText} onChange={(event) => onFeedbackChange(event.target.value)} rows={3} disabled={isLoading} />
                </div>
              )}

              <Button size="lg" className="self-start" onClick={handleSubmit} disabled={prompt.trim().length === 0 || isLoading}>
                {isLoading ? (
                  <>
                    <Diamond variant="spin" className="size-4" />
                    Rendering…
                  </>
                ) : (
                  "Render this"
                )}
              </Button>
            </>
          ) : (
            <UploadSection isLoading={isLoading} onImageUpload={onImageUpload} />
          )}
        </div>
      </Beam>

      <AlertDialog open={warnings !== null} onOpenChange={(open) => !open && setWarnings(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-display-md">One thing first</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-3 text-paper-2">
                {warnings?.map((message) => (
                  <p key={message}>{message}</p>
                ))}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Let me edit</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setWarnings(null);
                onSubmit();
              }}
            >
              Do it anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export { BriefPanel };
