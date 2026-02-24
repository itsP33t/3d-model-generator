export interface PromptScanRule {
  keywords: string[];
  message: string;
}

export const promptRules: PromptScanRule[] = [
  {
    keywords: ["text", "writing", "description"],
    message: "The model generator cannot generate text on models, you will end up with a weird thing that looks it should be text but is not.",
  },
];
