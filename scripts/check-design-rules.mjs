#!/usr/bin/env node
// Enforces the Peter Imagine colour and geometry rules.
// Spec: docs/superpowers/specs/2026-07-27-peter-imagine-design-system-design.md
//
// What this guard does NOT check: contrast pairings. A surface class (e.g.
// `bg-ink-4`) and the text class painted on top of it (e.g. `text-paper-3`)
// routinely live on different elements and different lines — sometimes in
// different files entirely — so there is no static-analysis shortcut here.
// (`model-viewer.tsx` had `bg-ink-4` on one line and the text class on the
// next.) Contrast must be checked by hand against spec §3.3. A passing run
// of this script is not evidence that contrast is safe.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["app", "components", "config", "lib"];
const SKIP = new Set(["node_modules", ".next", ".git", "fonts"]);
const BEAM_WRAPPER = join("components", "beam.tsx");
const TOKENS_FILE = join("app", "globals.css");

const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path);
    else if (/\.(tsx?|css)$/.test(entry.name)) files.push(path);
  }
}
for (const root of ROOTS) walk(root);

// Gradient colour-stop utilities (`from-*` / `via-*` / `to-*`) are always a
// colour value in Tailwind — these words are the exceptions we let through
// because they show up in non-colour utilities that share the same prefix
// (Radix/tw-animate-css direction utilities like `slide-in-from-top-2`).
const GRADIENT_STOP_SAFE = new Set([
  "transparent",
  "current",
  "inherit",
  "top",
  "bottom",
  "left",
  "right",
  "start",
  "end",
  "inline-start",
  "inline-end",
]);
const GRADIENT_STOP_TOKEN = /\b(?:from|via|to)-((?:\(--[\w-]+\))|(?:\[[^\]]*\])|[\w.%/-]+)/g;

function hasBannedGradientStop(line) {
  for (const match of line.matchAll(GRADIENT_STOP_TOKEN)) {
    const token = match[1];
    if (/^\(--[\w-]+\)$/.test(token)) return true; // CSS-variable shorthand: from-(--brand)
    if (/^\[.*\]$/.test(token)) {
      if (/#|--|oklch|rgb|hsl/i.test(token)) return true; // arbitrary colour value
      continue;
    }
    const bareWord = token.split("-")[0].toLowerCase();
    if (GRADIENT_STOP_SAFE.has(token.toLowerCase()) || GRADIENT_STOP_SAFE.has(bareWord)) continue;
    return true; // named-palette form: from-blue-500, to-paper-1, from-primary
  }
  return false;
}

const ROUNDED_FULL = /\brounded(?:-[a-z]{1,2})?-full\b/; // bare + per-side/per-corner (rounded-t-full, rounded-tl-full, rounded-s-full, ...)
const ROUNDED_PILL_ARBITRARY = /\brounded(?:-[a-z]{1,2})?-\[(?:9999px|50%)\]/; // arbitrary radii that are effectively pills

const GRADIENT_UTILITY = /\bbg-(?:gradient|linear|radial|conic)\b/; // covers bare bg-radial/bg-conic and hyphenated bg-linear-to-r etc.
const GRADIENT_ARBITRARY_BG = /\bbg-\[[^\]]*(?:linear|radial|conic)-gradient\(/i; // bg-[radial-gradient(...)]
const GRADIENT_RAW_CSS = /\bbackground(?:-image)?\s*:\s*[^;]*(?:linear|radial|conic)-gradient\(/i; // raw CSS

const HEX_LITERAL = /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/; // 3/4/6/8-digit hex
const FUNCTIONAL_COLOR_LITERAL = /\b(?:rgb|rgba|hsl|hsla)\(/;

const BORDER_BEAM_IMPORT =
  /\b(?:from|import|require)\s*\(?\s*["']border-beam(?:\/[^"']*)?["']/; // static/dynamic import, require, deep paths

const failures = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    if (BORDER_BEAM_IMPORT.test(line) && file !== BEAM_WRAPPER) {
      failures.push(`${at}  border-beam may only be imported by components/beam.tsx`);
    }
    if (ROUNDED_FULL.test(line) || ROUNDED_PILL_ARBITRARY.test(line)) {
      failures.push(`${at}  rounded-full is banned — geometry is architectural (max 12px)`);
    }
    if (GRADIENT_UTILITY.test(line) || GRADIENT_ARBITRARY_BG.test(line) || GRADIENT_RAW_CSS.test(line)) {
      failures.push(`${at}  gradient utilities are banned as decoration`);
    }
    if (file !== BEAM_WRAPPER && hasBannedGradientStop(line)) {
      failures.push(`${at}  gradient colour stops are banned outside components/beam.tsx`);
    }
    if (file !== TOKENS_FILE && (HEX_LITERAL.test(line) || FUNCTIONAL_COLOR_LITERAL.test(line))) {
      failures.push(`${at}  hardcoded colour literal — use a token from globals.css`);
    }
  });
}

if (failures.length > 0) {
  console.error(`\n✗ ${failures.length} design-rule violation(s):\n`);
  for (const failure of failures) console.error(`  ${failure}`);
  console.error("");
  process.exit(1);
}
console.log(`✓ design rules pass (${files.length} files checked)`);
