"use client";

import { useRef, useState } from "react";
import { ImageIcon, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PendingImage {
  base64: string;
  mimeType: string;
  preview: string;
}

function ImageDrop({
  value,
  onChange,
  disabled = false,
}: {
  value: PendingImage | null;
  onChange: (image: PendingImage | null) => void;
  disabled?: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function processFile(file: File) {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUri = event.target?.result as string;
      const [header, base64] = dataUri.split(",");
      const mimeType = header.match(/:(.*?);/)?.[1] ?? "image/png";
      onChange({ base64, mimeType, preview: dataUri });
    };
    reader.readAsDataURL(file);
  }

  if (value) {
    return (
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value.preview} alt="Selected image" className="max-h-80 w-full rounded-md bg-ink-2 object-contain" />
        <Button variant="outline" size="icon-sm" className="absolute top-2 right-2" onClick={() => onChange(null)} aria-label="Remove image">
          <X />
        </Button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Drop an image, or click to choose"
      className={`flex cursor-pointer flex-col items-center justify-center gap-4 rounded-md border border-dashed p-12 transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/45 focus-visible:outline-none ${
        isDragging ? "border-line-strong bg-ink-2" : "border-line bg-ink-1 hover:border-line-strong hover:bg-ink-2"
      }`}
      onClick={() => fileInputRef.current?.click()}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          fileInputRef.current?.click();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        const file = event.dataTransfer.files?.[0];
        if (file) processFile(file);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) processFile(file);
          event.target.value = "";
        }}
      />
      <ImageIcon className="size-6 text-paper-3" aria-hidden />
      <div className="text-center">
        <p className="text-paper-1 text-body">Drop an image, or click to choose</p>
        <p className="mt-2 font-mono text-label text-paper-3 uppercase">PNG · JPG · WEBP</p>
      </div>
    </div>
  );
}

export { ImageDrop };
export type { PendingImage };
