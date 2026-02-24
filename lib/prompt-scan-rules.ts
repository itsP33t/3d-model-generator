import { promptRules } from "@/config/rules";

export function scanPrompt(prompt: string): string[] {
  const lower = prompt.toLowerCase();
  return promptRules.filter((rule) => rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))).map((rule) => rule.message);
}
