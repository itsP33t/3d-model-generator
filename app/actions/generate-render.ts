"use server";

import { generateText } from "ai";
import { google } from "@ai-sdk/google";
import { nanoBananaPrompt } from "@/config/prompt";

export async function generateRenderAction(prompt: string): Promise<{ base64: string; mimeType: string }> {
  const result = await generateText({
    model: google("gemini-3-pro-image-preview"),
    system: nanoBananaPrompt,
    prompt,
    providerOptions: {
      google: {
        responseModalities: ["TEXT", "IMAGE"],
      },
    },
  });

  const file = result.files?.[0];
  if (!file) throw new Error("No image returned from model");

  const base64 = Buffer.from(file.uint8Array).toString("base64");
  return { base64, mimeType: file.mediaType };
}
