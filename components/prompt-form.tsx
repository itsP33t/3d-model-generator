"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ImageIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { scanPrompt } from "@/lib/prompt-scan-rules";
import type { InputMode } from "@/types/generator";
import { promptPresets } from "@/config/presets";

interface PromptFormProps {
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
}

export function PromptForm({ prompt, feedbackText, showFeedback, isLoading, inputMode, onPromptChange, onFeedbackChange, onSubmit, onInputModeChange, onImageUpload }: PromptFormProps) {
  const [pendingImage, setPendingImage] = useState<{
    base64: string;
    mimeType: string;
    preview: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [warningMessages, setWarningMessages] = useState<string[] | null>(null);

  function handlePromptSubmit() {
    const warnings = scanPrompt(prompt);
    if (warnings.length > 0) {
      setWarningMessages(warnings);
    } else {
      onSubmit();
    }
  }

  useEffect(() => {
    setPendingImage(null);
  }, [inputMode]);

  function processFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUri = e.target?.result as string;
      const [header, base64] = dataUri.split(",");
      const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
      setPendingImage({ base64, mimeType, preview: dataUri });
    };
    reader.readAsDataURL(file);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }

  const canSubmitPrompt = prompt.trim().length > 0 && !isLoading;
  const canSubmitImage = pendingImage !== null && !isLoading;

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardHeader>
        <CardTitle>Generate 3D Model</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex border rounded-md overflow-hidden">
          <button type="button" onClick={() => onInputModeChange("prompt")} className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${inputMode === "prompt" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>
            Prompt
          </button>
          <button type="button" onClick={() => onInputModeChange("image")} className={`flex-1 px-4 py-2 text-sm font-medium transition-colors border-l ${inputMode === "image" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>
            Image
          </button>
        </div>

        {inputMode === "prompt" ? (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="prompt">Prompt</Label>
              <Textarea id="prompt" placeholder="Describe the object you want to generate…" value={prompt} onChange={(e) => onPromptChange(e.target.value)} rows={4} disabled={isLoading} />
              <div className="flex flex-wrap gap-2">
                {promptPresets.map((preset) => (
                  <Button key={preset.name} variant="secondary" size="sm" type="button" disabled={isLoading} onClick={() => onPromptChange(preset.prompt)}>
                    {preset.name}
                  </Button>
                ))}
              </div>
            </div>

            {showFeedback && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="feedback">Revision notes</Label>
                <Textarea id="feedback" placeholder="What would you like changed in the next render?" value={feedbackText} onChange={(e) => onFeedbackChange(e.target.value)} rows={3} disabled={isLoading} />
              </div>
            )}

            <Button onClick={handlePromptSubmit} disabled={!canSubmitPrompt}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                  Generating render…
                </>
              ) : (
                "Generate render"
              )}
            </Button>
          </>
        ) : (
          <>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

            {pendingImage ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pendingImage.preview} alt="Selected image" className="rounded-md w-full max-h-64 object-contain" />
                <Button variant="secondary" size="icon" className="top-2 right-2 absolute" onClick={() => setPendingImage(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <div
                className={`flex flex-col items-center justify-center gap-3 rounded-md border-2 border-dashed p-8 cursor-pointer transition-colors ${isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-muted-foreground/50 hover:bg-muted/50"}`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <div className="bg-muted p-3 rounded-full">
                  <ImageIcon className="w-6 h-6 text-muted-foreground" />
                </div>
                <div className="text-center">
                  <p className="font-medium text-sm">Click to upload or drag & drop</p>
                  <p className="mt-1 text-muted-foreground text-xs">PNG, JPG, WebP supported</p>
                </div>
              </div>
            )}

            <Button onClick={() => pendingImage && onImageUpload(pendingImage.base64, pendingImage.mimeType)} disabled={!canSubmitImage}>
              Convert to 3D
            </Button>
          </>
        )}
      </CardContent>

      <AlertDialog
        open={warningMessages !== null}
        onOpenChange={(open) => {
          if (!open) setWarningMessages(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              Review your prompt
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="flex flex-col gap-2">
                {warningMessages?.map((msg, i) => (
                  <p key={i}>{msg}</p>
                ))}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Go back</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setWarningMessages(null);
                onSubmit();
              }}
            >
              Proceed anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
