export interface PromptScanRule {
  keywords: string[];
  message: string;
}

export const promptRules: PromptScanRule[] = [
  {
    keywords: ["text", "writing", "description"],
    message: "Text on models doesn't survive the 3D step — you'll get shapes that look like letters but aren't.",
  },
];
