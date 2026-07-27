#!/usr/bin/env node
// Enforces the Peter Imagine colour and geometry rules.
// Spec: docs/superpowers/specs/2026-07-27-peter-imagine-design-system-design.md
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

const failures = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    if (/from\s+["']border-beam["']/.test(line) && file !== BEAM_WRAPPER) {
      failures.push(`${at}  border-beam may only be imported by components/beam.tsx`);
    }
    if (/\brounded-full\b/.test(line)) {
      failures.push(`${at}  rounded-full is banned — geometry is architectural (max 12px)`);
    }
    if (/\bbg-(gradient|linear|radial|conic)-/.test(line)) {
      failures.push(`${at}  gradient utilities are banned as decoration`);
    }
    if (file !== BEAM_WRAPPER && /\b(from|via|to)-\[?(#|--|oklch|rgb)/.test(line)) {
      failures.push(`${at}  gradient colour stops are banned outside components/beam.tsx`);
    }
    if (file !== TOKENS_FILE && /#[0-9a-fA-F]{6}\b/.test(line)) {
      failures.push(`${at}  hardcoded hex colour — use a token from globals.css`);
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
