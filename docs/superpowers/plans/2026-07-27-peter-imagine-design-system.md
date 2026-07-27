# Peter Imagine Design System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the visual system of `model-gen` with the Peter Imagine design system — a two-layer token architecture on `#070707`/`#121212`, vendored Gambarino/Switzer/Fragment Mono, architectural 4px geometry, physical button shadows, a numbered rail + stage shell, and a full copy rewrite.

**Architecture:** Layer 1 is a raw documented value scale (`--ink-*`, `--paper-*`, `--line-*`) in `:root`; Layer 2 maps it onto the semantic names shadcn expects, so all 13 `ui/` components and the `shadcn add` CLI keep working. The single-page `useReducer` state machine is untouched; its four phase components are replaced by five panels rendered inside a new `AppShell`.

**Tech Stack:** Next.js 16.1.6, React 19.2.3, TypeScript, Tailwind v4 (CSS-first `@theme`), shadcn (`radix-mira` style), `border-beam@^1.3.0`, `next/font`.

**Spec:** `docs/superpowers/specs/2026-07-27-peter-imagine-design-system-design.md`

**Branch:** `redesign/peter-imagine` (already created; the spec commit is `9976ba5`)

---

## Global Constraints

Every task's requirements implicitly include this section.

- **Dark theme only.** No light theme. `:root` carries the dark values directly. The `dark` class must not be set on `<body>`.
- **Preserve all three `globals.css` imports**, in order: `tailwindcss`, `tw-animate-css`, `shadcn/tailwind.css`. The third supplies the `data-open:` / `data-checked:` / `data-disabled:` custom variants and accordion keyframes that the `ui/` components depend on. It contains no colour values. Deleting it silently breaks dialogs and selects.
- **Colour budget.** Only three things may carry chroma above `0.01`: the generated render/model, anything rendered by `components/beam.tsx`, and `--destructive`. Enforced by `scripts/check-design-rules.mjs` from Task 4 onward.
- **No gradients as decoration.** No gradient fills, gradient text, gradient borders, or colour-stop utilities anywhere outside `components/beam.tsx`.
- **`border-beam` is imported in exactly one file:** `components/beam.tsx`.
- **No `rounded-full` anywhere.** Max radius is 12px (`--radius-4xl`).
- **No hardcoded hex colours** outside `app/globals.css`.
- **`--paper-3` may only sit on `--ink-0`, `--ink-1`, or `--ink-2`.** On `--ink-3` it measures 4.43:1 and fails WCAG AA for 11px text.
- **`--destructive` text may only sit on `--ink-0` or `--ink-1`** (4.47:1 on `--ink-2` fails AA).
- **Fragment Mono renders machine facts only** — `01 BRIEF`, `.GLB`, `PNG · JPG · WEBP`. Never a sentence.
- **Gambarino is never used below `1.375rem`** (`text-display-md`). Its thin strokes go fragile at small sizes on near-black.
- **Do not modify:** `app/actions/generate-render.ts`, `app/actions/generate-model.ts`, `types/generator.ts`, `lib/utils.ts`, `lib/prompt-scan-rules.ts`, or the dynamic-import logic inside `components/model-viewer/model-viewer.tsx`.
- **Do not change the reducer's phase logic** in `app/page.tsx`. Phases stay `idle | rendering | review | modeling | complete | error`.

### Verification model — read this before Task 1

This repository has **no test framework**, and the spec deliberately does not add one for a visual redesign. The test cycle for every task is therefore:

```bash
npx tsc --noEmit          # authoritative correctness check
npm run lint              # no new violations
npm run check:design      # design-rule guard (exists from Task 4)
```

**Known lint baseline.** `npm run lint` fails at the start of this work with exactly one pre-existing error:

```
components/prompt-form.tsx:47  react-hooks/set-state-in-effect
```

`useEffect(() => setPendingImage(null), [inputMode])` — React 19's rule against synchronous `setState` in an effect body. Treat **one** error as the passing baseline for Tasks 2–9. It must not grow, and it disappears in Task 10 when `prompt-form.tsx` is deleted. From Task 10 onward, `npm run lint` must be **completely clean** — Task 10 replaces this pattern rather than porting it (see Task 10's note on `UploadSection`).

**`npm run build` is not a verification step.** It emits ~2142 pre-existing Turbopack errors originating inside Next.js internals, unrelated to this code. Use `tsc --noEmit` instead.

Tasks that change rendered output also carry a **visual check**: run `npm run dev`, open `http://localhost:3000`, and confirm the stated appearance. Where a task cannot be verified any other way, the visual check *is* the test and the expected result is written out explicitly.

---

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `app/fonts/*.woff2` | 4 vendored font binaries | 1 |
| `app/globals.css` | Both token layers, type scale, shadows, phase animation | 2 |
| `app/layout.tsx` | Font loading, metadata, root element | 3 |
| `scripts/check-design-rules.mjs` | Executable enforcement of the colour/geometry rules | 4 |
| `components/ui/button.tsx` | Physical control recipe as CVA variants | 5 |
| `components/ui/{input,textarea,badge}.tsx` | Explicit surface fills, square geometry | 6 |
| `components/diamond.tsx` | The shape system: logo, step bullet, spinner | 7 |
| `components/beam.tsx` | Sole importer of `border-beam`; pins the colour budget | 8 |
| `components/app-shell.tsx` | Rail + stage frame, stage header, phase headings | 9 |
| `components/step-rail.tsx` | Wordmark, three steps, attribution | 9 |
| `components/image-drop.tsx` | Dropzone, extracted from `prompt-form.tsx` | 10 |
| `components/panels/brief-panel.tsx` | Phase `idle` / `rendering` | 10 |
| `components/panels/review-panel.tsx` | Phase `review` | 11 |
| `components/panels/build-panel.tsx` | Phase `modeling` | 11 |
| `components/panels/model-panel.tsx` | Phase `complete` | 12 |
| `components/panels/error-panel.tsx` | Phase `error` | 12 |
| `app/page.tsx` | Pure state machine + orchestration | 9, 10, 11, 12 |
| `config/presets.ts` | Starting-point prompts | 10 |
| `config/rules.ts` | Prompt-scan warning copy | 10 |

**Deleted** in Tasks 10–12: `components/prompt-form.tsx`, `render-preview.tsx`, `generation-status.tsx`, `model-result.tsx`.

Task 9 rewires `page.tsx` to render the **existing** components inside the new shell, so every task from 9 onward has a visible, independently checkable deliverable rather than accumulating unrendered code.

---

## Task 1: Dependencies and vendored fonts

**Files:**
- Create: `app/fonts/Gambarino-Regular.woff2`
- Create: `app/fonts/Switzer-Regular.woff2`
- Create: `app/fonts/Switzer-Medium.woff2`
- Create: `app/fonts/Switzer-Semibold.woff2`
- Modify: `package.json` (adds `border-beam`)

**Interfaces:**
- Consumes: nothing
- Produces: four `.woff2` files at the exact paths above (Task 3 loads them by name); `border-beam` resolvable as a module (Task 8 imports it)

Gambarino and Switzer are Fontshare faces — free for commercial use, self-hosting permitted. Fontshare's CDN hashes can rotate, so derive the URLs from their API rather than trusting a hardcoded list.

- [ ] **Step 1: Install `border-beam`**

```bash
npm install border-beam@^1.3.0
```

- [ ] **Step 2: Verify the package resolves and is the expected shape**

```bash
node -e "const p=require('border-beam/package.json'); console.log(p.version, p.license, p.dependencies ?? 'no-deps')"
```

Expected: `1.3.0 MIT no-deps`

- [ ] **Step 3: Fetch the four woff2 files**

```bash
mkdir -p app/fonts
sw=$(curl -sL "https://api.fontshare.com/v2/css?f%5B%5D=switzer@400,500,600" | grep -oE "//cdn[^']*\.woff2")
gb=$(curl -sL "https://api.fontshare.com/v2/css?f%5B%5D=gambarino@400" | grep -oE "//cdn[^']*\.woff2")
set -- $sw
curl -sL "https:$1" -o app/fonts/Switzer-Regular.woff2
curl -sL "https:$2" -o app/fonts/Switzer-Medium.woff2
curl -sL "https:$3" -o app/fonts/Switzer-Semibold.woff2
curl -sL "https:$gb" -o app/fonts/Gambarino-Regular.woff2
```

The Fontshare CSS lists `@font-face` blocks in ascending weight order, so `$1 $2 $3` are 400, 500, 600 respectively.

- [ ] **Step 4: Verify all four files are real woff2 binaries, not HTML error pages**

```bash
ls -l app/fonts/
file app/fonts/*.woff2
```

Expected: four files, each **> 15 KB**, each reported as `Web Open Font Format (Version 2)`. If any file is under 1 KB it is an error page — re-run Step 3.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json app/fonts/
git commit -m "build: add border-beam and vendor Gambarino/Switzer woff2"
```

---

## Task 2: Token layers in `globals.css`

**Files:**
- Modify: `app/globals.css` (full rewrite, 126 lines → new content below)

**Interfaces:**
- Consumes: nothing
- Produces: utility classes every later task uses — `bg-ink-0..4`, `text-paper-1..4`, `border-line`, `border-line-subtle`, `border-line-strong`, `shadow-control`, `shadow-control-active`, `shadow-control-primary`, `shadow-control-primary-active`, `shadow-card`, `shadow-stage`, `text-display-xl`, `text-display-lg`, `text-display-md`, `text-body`, `text-body-sm`, `text-label`, `font-display`, `font-sans`, `font-mono`, and the `.phase-enter` class. Also produces the CSS custom properties `--font-gambarino`, `--font-switzer`, `--font-fragment-mono` as *consumed* names — Task 3 defines them.

Note on structure: var-references go in `@theme inline`, literals go in a plain `@theme` block. Shadow tokens are named `--elev-*` in `:root` and exposed as `--shadow-*` in `@theme` to avoid a self-referential `--shadow-control: var(--shadow-control)`.

Note on `--input`: shadcn uses `--input` for *both* border colour (`border-input`) and a translucent fill (`bg-input/30`). It is mapped to an alpha white here to serve the border duty. Task 6 replaces the fill usages with explicit `bg-ink-2`, because `bg-input/30` of a 12%-alpha white composites to roughly 3% and is invisible.

- [ ] **Step 1: Replace the entire contents of `app/globals.css`**

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

/* ═══════════════════════════════════════════════════════════════════════
   PETER IMAGINE — DESIGN TOKENS
   Spec: docs/superpowers/specs/2026-07-27-peter-imagine-design-system-design.md

   COLOUR BUDGET — enforced by `npm run check:design`
   Only three things in this app may carry chroma above 0.01:
     1. the generated render / 3D model itself
     2. anything rendered by components/beam.tsx
     3. --destructive
   No gradients as decoration. Beams are the only sanctioned gradient.

   CONTRAST CONSTRAINTS — measured, not estimated
     --paper-3 may sit ONLY on --ink-0/1/2  (4.43:1 on --ink-3 fails AA)
     --destructive text may sit ONLY on --ink-0/1  (4.47:1 on --ink-2 fails)
   ═══════════════════════════════════════════════════════════════════════ */

:root {
  /* ── LAYER 1: RAW SCALE ────────────────────────────────────────────── */

  /* Surfaces — pure neutral, zero chroma */
  --ink-0: oklch(0.128 0 0); /* #070707  canvas, rail */
  --ink-1: oklch(0.182 0 0); /* #121212  cards on the stage */
  --ink-2: oklch(0.215 0 0); /* #191919  inputs, chips, hover */
  --ink-3: oklch(0.248 0 0); /* #212121  pressed, popovers, dialogs */
  --ink-4: oklch(0.285 0 0); /* #2A2A2A  viewer stage backdrop */

  /* Text — warm (chroma 0.004 @ hue 85): ink on paper, not LED on glass */
  --paper-1: oklch(0.965 0.004 85); /* #F5F3F0  primary text, display */
  --paper-2: oklch(0.72 0.003 85);  /* #A5A4A2  secondary, helper copy */
  --paper-3: oklch(0.62 0.003 85);  /* #878684  mono micro-labels */
  --paper-4: oklch(0.42 0 0);       /* #4D4D4D  disabled ONLY */

  /* Hairlines — alpha, so they stay correct on every surface */
  --line-subtle: oklch(1 0 0 / 6%);
  --line: oklch(1 0 0 / 10%);
  --line-strong: oklch(1 0 0 / 18%);

  /* Elevation — the physical control model.
     The press must do TWO things: translate AND collapse the contact
     shadow. Doing only one is why most buttons feel dead. */
  --elev-control:
    inset 0 1px 0 0 oklch(1 0 0 / 0.1),
    inset 0 -1px 0 0 oklch(0 0 0 / 0.25),
    0 1px 2px 0 oklch(0 0 0 / 0.6),
    0 0 0 1px oklch(0 0 0 / 0.4);
  --elev-control-active:
    inset 0 1px 0 0 oklch(1 0 0 / 0.06),
    inset 0 1px 3px 0 oklch(0 0 0 / 0.4),
    0 0 0 1px oklch(0 0 0 / 0.4);
  --elev-control-primary:
    inset 0 1px 0 0 oklch(1 0 0 / 0.5),
    inset 0 -1px 1px 0 oklch(0.128 0 0 / 0.18),
    0 1px 2px 0 oklch(0 0 0 / 0.7),
    0 2px 8px -3px oklch(0 0 0 / 0.55);
  --elev-control-primary-active:
    inset 0 1px 2px 0 oklch(0.128 0 0 / 0.25),
    0 0 0 1px oklch(0 0 0 / 0.5);
  --elev-card:
    inset 0 1px 0 0 oklch(1 0 0 / 0.04),
    0 20px 40px -24px oklch(0 0 0 / 0.8);
  --elev-stage:
    inset 0 0 0 1px oklch(1 0 0 / 0.06),
    inset 0 40px 80px -40px oklch(0 0 0 / 0.6);

  /* ── LAYER 2: SEMANTIC MAP onto shadcn's vocabulary ─────────────────
     Everything below exists so the 13 ui/ components and the shadcn CLI
     keep working untouched. Do not reference these from app code —
     use the raw scale above. */

  --background: var(--ink-0);
  --foreground: var(--paper-1);
  --card: var(--ink-1);
  --card-foreground: var(--paper-1);
  --popover: var(--ink-3);
  --popover-foreground: var(--paper-1);
  --primary: oklch(0.955 0.004 85); /* #F1F0ED — 17.68:1 with --ink-0 text */
  --primary-foreground: var(--ink-0);
  --secondary: var(--ink-2);
  --secondary-foreground: var(--paper-1);
  --muted: var(--ink-2);
  /* paper-2, NOT paper-3: shadcn uses this for helper sentences that must
     clear AA comfortably. paper-3 is applied explicitly via text-label. */
  --muted-foreground: var(--paper-2);
  --accent: var(--ink-2);
  --accent-foreground: var(--paper-1);
  --destructive: oklch(0.62 0.16 22); /* #D55759 — brick, not candy */
  --border: var(--line);
  --input: oklch(1 0 0 / 12%); /* border duty only — see Task 6 */
  --ring: oklch(0.965 0.004 85);

  --sidebar: var(--ink-0);
  --sidebar-foreground: var(--paper-2);
  --sidebar-primary: var(--paper-1);
  --sidebar-primary-foreground: var(--ink-0);
  --sidebar-accent: var(--ink-2);
  --sidebar-accent-foreground: var(--paper-1);
  --sidebar-border: var(--line-subtle);
  --sidebar-ring: var(--ring);

  /* Charts are unused. Mapped to real values only so ui/ components
     cannot resolve to nothing. */
  --chart-1: var(--paper-1);
  --chart-2: var(--paper-2);
  --chart-3: var(--paper-3);
  --chart-4: var(--paper-4);
  --chart-5: var(--ink-3);

  --radius: 0.25rem; /* 4px — architectural */
}

@theme inline {
  --font-display: var(--font-gambarino);
  --font-sans: var(--font-switzer);
  --font-mono: var(--font-fragment-mono);

  /* Raw scale, exposed as utilities: bg-ink-2, text-paper-3, border-line */
  --color-ink-0: var(--ink-0);
  --color-ink-1: var(--ink-1);
  --color-ink-2: var(--ink-2);
  --color-ink-3: var(--ink-3);
  --color-ink-4: var(--ink-4);
  --color-paper-1: var(--paper-1);
  --color-paper-2: var(--paper-2);
  --color-paper-3: var(--paper-3);
  --color-paper-4: var(--paper-4);
  --color-line-subtle: var(--line-subtle);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);

  /* Semantic, for the ui/ components */
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
}

@theme {
  /* Radius — EXPLICIT, not subtractive. shadcn's stock chain
     calc(var(--radius) - 4px) evaluates to 0 at a 4px base and negative
     below it. Do not restore the chain. */
  --radius-sm: 0.125rem; /*  2px */
  --radius-md: 0.1875rem; /*  3px */
  --radius-lg: 0.25rem; /*  4px */
  --radius-xl: 0.375rem; /*  6px */
  --radius-2xl: 0.5rem; /*  8px */
  --radius-3xl: 0.625rem; /* 10px */
  --radius-4xl: 0.75rem; /* 12px */

  --shadow-control: var(--elev-control);
  --shadow-control-active: var(--elev-control-active);
  --shadow-control-primary: var(--elev-control-primary);
  --shadow-control-primary-active: var(--elev-control-primary-active);
  --shadow-card: var(--elev-card);
  --shadow-stage: var(--elev-stage);

  /* Type scale. Gambarino for display-*, Switzer for body-*,
     Fragment Mono for label. Gambarino never below display-md. */
  --text-display-xl: 3.5rem;
  --text-display-xl--line-height: 1.02;
  --text-display-xl--letter-spacing: -0.02em;
  --text-display-lg: 2rem;
  --text-display-lg--line-height: 1.1;
  --text-display-lg--letter-spacing: -0.02em;
  --text-display-md: 1.375rem;
  --text-display-md--line-height: 1.2;
  --text-display-md--letter-spacing: -0.01em;
  --text-body: 0.9375rem; /* 15px */
  --text-body--line-height: 1.6;
  --text-body-sm: 0.8125rem; /* 13px */
  --text-body-sm--line-height: 1.5;
  --text-label: 0.6875rem; /* 11px */
  --text-label--line-height: 1;
  --text-label--letter-spacing: 0.08em;
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans text-body;
  }
  ::selection {
    background: var(--paper-1);
    color: var(--ink-0);
  }
}

/* Phase transitions — 180ms, opacity + 4px rise. No scale, no bounce. */
@keyframes phase-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@keyframes phase-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.phase-enter {
  animation: phase-in 180ms cubic-bezier(0.2, 0, 0, 1) both;
}

@media (prefers-reduced-motion: reduce) {
  .phase-enter {
    animation-name: phase-fade;
  }
}
```

- [ ] **Step 2: Verify the stylesheet compiles**

```bash
npx tsc --noEmit && npm run lint
```

Expected: both clean. (`tsc` does not parse CSS, but a broken `@theme` block breaks the dev server in Step 3 — that is the real check here.)

- [ ] **Step 3: Visual check — the palette is live, the fonts are not yet**

Run `npm run dev` and open `http://localhost:3000`.

Expected: page background is now near-black `#070707`; the card is `#121212` with a hairline edge; corners are visibly near-square rather than rounded; text is a warm off-white. Type is still the browser default sans and the layout is still the old centred card — **that is correct at this stage.** Fonts land in Task 3.

Expected *not* to see: any console error mentioning `@theme`, `--radius`, or an unresolved custom property.

- [ ] **Step 4: Commit**

```bash
git add app/globals.css
git commit -m "feat(design): two-layer token system, dark-only, architectural geometry"
```

---

## Task 3: Load the fonts and rename the app

**Files:**
- Modify: `app/layout.tsx` (full rewrite, 30 lines)

**Interfaces:**
- Consumes: the four `.woff2` files from Task 1; `--font-*` names expected by Task 2's `@theme inline`
- Produces: `--font-gambarino`, `--font-switzer`, `--font-fragment-mono` on the `<body>` element, which activates `font-display` / `font-sans` / `font-mono` everywhere

`app/fonts/` sits inside the `app/` directory, so `localFont` paths are relative to `layout.tsx` as `./fonts/…`. `.woff2` files are not treated as routes.

The `dark` class is removed from `<body>`: dark is now the root theme, and leaving the class would make `dark:` variants inside the `ui/` components double-apply.

- [ ] **Step 1: Replace the entire contents of `app/layout.tsx`**

```tsx
import type { Metadata } from "next";
import localFont from "next/font/local";
import { Fragment_Mono } from "next/font/google";
import "./globals.css";

const gambarino = localFont({
  src: [{ path: "./fonts/Gambarino-Regular.woff2", weight: "400", style: "normal" }],
  variable: "--font-gambarino",
  display: "swap",
});

const switzer = localFont({
  src: [
    { path: "./fonts/Switzer-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Switzer-Medium.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Switzer-Semibold.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-switzer",
  display: "swap",
});

const fragmentMono = Fragment_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-fragment-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Peter Imagine",
  description: "Turn a description into a 3D model you can hand to a creative team.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${gambarino.variable} ${switzer.variable} ${fragmentMono.variable} antialiased`}>{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Verify types and lint**

```bash
npx tsc --noEmit && npm run lint
```

Expected: both clean. A wrong font filename fails here with `Cannot find module './fonts/…'`.

- [ ] **Step 3: Visual check — all three faces render**

Run `npm run dev`. In DevTools, inspect the `<body>` and confirm the computed `font-family` resolves to `Switzer`. Then in the console:

```js
document.fonts.check("400 1rem Switzer") && document.fonts.check("400 1rem Gambarino")
```

Expected: `true`. Browser tab title reads **Peter Imagine**. Body text is visibly a geometric grotesk, not Arial/Helvetica.

- [ ] **Step 4: Commit**

```bash
git add app/layout.tsx
git commit -m "feat(design): load Gambarino/Switzer/Fragment Mono, rename to Peter Imagine"
```

---

## Task 4: Design-rule guard

**Files:**
- Create: `scripts/check-design-rules.mjs`
- Modify: `package.json` (adds the `check:design` script)
- Modify: `components/ui/badge.tsx:8` (removes `rounded-full`)
- Modify: `components/prompt-form.tsx:148` (removes `rounded-full`)

**Interfaces:**
- Consumes: nothing
- Produces: `npm run check:design`, exit code 0 on pass and 1 on violation. Every subsequent task runs it.

This is the one genuinely automatable test in this plan, and it is written before the code it guards. It currently fails on two known violations, which this task then fixes.

- [ ] **Step 1: Write the guard**

Create `scripts/check-design-rules.mjs`:

```js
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
```

- [ ] **Step 2: Register the script**

In `package.json`, add to `"scripts"` after `"lint": "eslint"`:

```json
"check:design": "node scripts/check-design-rules.mjs"
```

- [ ] **Step 3: Run it to verify it FAILS on the two known violations**

```bash
npm run check:design
```

Expected: exit code 1, and exactly these two violations:

```
components\prompt-form.tsx:148  rounded-full is banned — geometry is architectural (max 12px)
components\ui\badge.tsx:8  rounded-full is banned — geometry is architectural (max 12px)
```

If more appear, the extra ones are real and must be fixed too. If none appear, the walker is not finding files — check that the script is being run from the repository root.

- [ ] **Step 4: Fix the two violations**

In `components/ui/badge.tsx` line 8, change `rounded-full` to `rounded-sm`.

In `components/prompt-form.tsx` line 148, change:

```tsx
<div className="bg-muted p-3 rounded-full">
```

to:

```tsx
<div className="bg-ink-2 p-3 rounded-sm">
```

- [ ] **Step 5: Run it again to verify it PASSES**

```bash
npm run check:design && npx tsc --noEmit && npm run lint
```

Expected: `✓ design rules pass (N files checked)`, then both other checks clean.

- [ ] **Step 6: Commit**

```bash
git add scripts/check-design-rules.mjs package.json components/ui/badge.tsx components/prompt-form.tsx
git commit -m "test(design): add design-rule guard, fix rounded-full violations"
```

---

## Task 5: The physical button

**Files:**
- Modify: `components/ui/button.tsx` (the `cva` call — base string, `variant`, `size`, lines 7–35)

**Interfaces:**
- Consumes: `shadow-control*` and colour utilities from Task 2
- Produces: `Button` with an **unchanged public API** — `variant: "default" | "outline" | "secondary" | "ghost" | "destructive" | "link"`, `size: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg"`, plus `asChild`. Every existing call site keeps compiling. Sizes get taller; `default` goes `h-7` → `h-9`.

The press must translate **and** collapse the contact shadow. Both, together, every time.

- [ ] **Step 1: Replace the `buttonVariants` definition (lines 7–35)**

```tsx
const buttonVariants = cva(
  "focus-visible:ring-ring/45 focus-visible:border-line-strong aria-invalid:ring-destructive/30 aria-invalid:border-destructive rounded-md border border-transparent bg-clip-padding font-medium focus-visible:ring-[3px] aria-invalid:ring-2 [&_svg:not([class*='size-'])]:size-4 inline-flex items-center justify-center whitespace-nowrap transition-[background-color,box-shadow,color] duration-[120ms] disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none [&_svg]:pointer-events-none shrink-0 [&_svg]:shrink-0 outline-none group/button select-none active:translate-y-[0.5px]",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-control-primary hover:bg-paper-1 active:shadow-control-primary-active",
        outline:
          "border-line bg-ink-2 text-paper-1 shadow-control hover:bg-ink-3 hover:border-line-strong active:shadow-control-active aria-expanded:bg-ink-3",
        secondary:
          "bg-ink-2 text-paper-2 shadow-control hover:bg-ink-3 hover:text-paper-1 active:shadow-control-active aria-expanded:bg-ink-3",
        ghost:
          "text-paper-2 hover:bg-ink-2 hover:text-paper-1 active:translate-y-0 aria-expanded:bg-ink-2 aria-expanded:text-paper-1",
        destructive:
          "border-destructive/30 bg-ink-1 text-destructive shadow-control hover:bg-ink-1 hover:border-destructive/50 focus-visible:ring-destructive/30 active:shadow-control-active",
        link: "text-paper-1 underline-offset-4 hover:underline active:translate-y-0",
      },
      size: {
        default: "h-9 gap-2 px-3.5 text-body-sm has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&_svg:not([class*='size-'])]:size-4",
        xs: "h-6 gap-1 rounded-sm px-2 text-label font-mono uppercase [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 px-3 text-body-sm has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 px-5 text-body has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 [&_svg:not([class*='size-'])]:size-4",
        icon: "size-9 [&_svg:not([class*='size-'])]:size-4",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-10 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)
```

Three details that matter:
- `ghost` and `link` carry `active:translate-y-0` to cancel the base `active:translate-y-[0.5px]` — a flat button that sinks looks broken because there is no shadow to collapse alongside it.
- `destructive` uses an `--ink-1` fill, never `--ink-2`, because `--destructive` text fails AA on `--ink-2`.
- `transition-[background-color,box-shadow,color]` rather than `transition-all`: `transition-all` would animate the `translate`, destroying the instant-press feel.

- [ ] **Step 2: Verify types, lint, and design rules**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all three clean.

- [ ] **Step 3: Visual check — the button feels physical**

Run `npm run dev`. On the still-old centred card, inspect the "Generate render" button:

Expected at rest: near-white `#F1F0ED` fill, near-black text, a bright 1px highlight along the **top** inner edge only, and a tight dark shadow beneath. Expected on hover: fill brightens. Expected on press (hold the mouse down): the button visibly drops by a hair **and** the shadow beneath it disappears. Expected on keyboard focus: a 3px soft white ring.

The four preset buttons (`variant="secondary"`) should read as recessed dark chips with the same top highlight, clearly distinct from the primary.

- [ ] **Step 4: Commit**

```bash
git add components/ui/button.tsx
git commit -m "feat(design): physical button — layered light, real press displacement"
```

---

## Task 6: Surface fills for inputs and dense controls

**Files:**
- Modify: `components/ui/textarea.tsx:10`
- Modify: `components/ui/input.tsx:11`

**Interfaces:**
- Consumes: `bg-ink-2`, `border-line`, `text-body`, `focus-visible:ring-ring/45` from Task 2
- Produces: `Textarea` and `Input` with unchanged public APIs, sitting on an explicit `--ink-2` fill

`--input` is a 12%-alpha white, so shadcn's stock `bg-input/20 dark:bg-input/30` composites to roughly 3% white — effectively invisible on `#121212`. Both components need the surface stated explicitly. The `dark:` variants are dropped because dark is now the root theme.

- [ ] **Step 1: Replace the `className` string in `components/ui/textarea.tsx`**

```tsx
      className={cn(
        "border-line bg-ink-2 text-paper-1 focus-visible:border-line-strong focus-visible:ring-ring/45 aria-invalid:ring-destructive/30 aria-invalid:border-destructive resize-none rounded-md border px-3 py-2.5 text-body transition-colors focus-visible:ring-[3px] aria-invalid:ring-2 placeholder:text-paper-3 flex field-sizing-content min-h-24 w-full outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
```

- [ ] **Step 2: Replace the `className` string in `components/ui/input.tsx`**

```tsx
      className={cn(
        "border-line bg-ink-2 text-paper-1 focus-visible:border-line-strong focus-visible:ring-ring/45 aria-invalid:ring-destructive/30 aria-invalid:border-destructive h-9 rounded-md border px-3 py-1 text-body transition-colors file:h-7 file:text-body-sm file:font-medium focus-visible:ring-[3px] aria-invalid:ring-2 file:text-foreground placeholder:text-paper-3 w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
```

- [ ] **Step 3: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean.

- [ ] **Step 4: Visual check**

Run `npm run dev`. Expected: the prompt textarea now reads as a distinctly raised `#191919` well against the `#121212` card, with a visible hairline border, ~15px text, and a taller minimum height. The placeholder is dim (`--paper-4`) but the typed text is bright. On focus, a 3px soft white ring appears and the border brightens.

- [ ] **Step 5: Commit**

```bash
git add components/ui/textarea.tsx components/ui/input.tsx
git commit -m "feat(design): explicit ink-2 surfaces for input and textarea"
```

---

## Task 7: The diamond shape system

**Files:**
- Modify: `components/diamond.tsx` (full rewrite, 47 lines)

**Interfaces:**
- Consumes: nothing
- Produces:

```ts
type DiamondVariant = "spin" | "solid" | "outline";
function Diamond(
  props: React.ComponentProps<"svg"> & { variant?: DiamondVariant }
): JSX.Element;
```

Default `variant` is `"spin"`, which preserves the current behaviour for any existing call site. Colour comes from `currentColor`, so callers set it with a text utility (`text-paper-1`, `text-paper-4`, `text-destructive`). Tasks 9 and 11 consume this.

Variants differ in **which pixels draw**, so state is legible from shape alone and never depends on colour perception:

| `variant` | Pixels | Animation | `role` / `aria-label` |
|---|---|---|---|
| `outline` | 4 cardinal (top, right, bottom, left) | none | none — decorative, `aria-hidden` |
| `solid` | all 8 | none | none — decorative, `aria-hidden` |
| `spin` | all 8 | 0.8s staggered opacity chase | `status` / `"Loading"` |

Under `prefers-reduced-motion: reduce`, `spin` becomes a 1.6s collective opacity pulse on all eight pixels rather than a chase — it still communicates activity without chasing movement.

- [ ] **Step 1: Replace the entire contents of `components/diamond.tsx`**

```tsx
type DiamondVariant = "spin" | "solid" | "outline";

/** x, y of each 4×4 pixel on the 20×20 grid, clockwise from top. */
const PIXELS = [
  { x: 8, y: 0, cardinal: true }, // top
  { x: 12, y: 4, cardinal: false }, // top right
  { x: 16, y: 8, cardinal: true }, // right
  { x: 12, y: 12, cardinal: false }, // bottom right
  { x: 8, y: 16, cardinal: true }, // bottom
  { x: 4, y: 12, cardinal: false }, // bottom left
  { x: 0, y: 8, cardinal: true }, // left
  { x: 4, y: 4, cardinal: false }, // top left
];

function Diamond({
  variant = "spin",
  ...props
}: React.ComponentProps<"svg"> & { variant?: DiamondVariant }) {
  const pixels = variant === "outline" ? PIXELS.filter((p) => p.cardinal) : PIXELS;
  const isSpinning = variant === "spin";

  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      {...(isSpinning
        ? { role: "status", "aria-label": "Loading" }
        : { "aria-hidden": true })}
      {...props}
    >
      {isSpinning && (
        <style>
          {`
            @keyframes diamond-chase {
              0% { opacity: 0; }
              1% { opacity: 1; }
              100% { opacity: 0; }
            }
            @keyframes diamond-pulse {
              0%, 100% { opacity: 0.25; }
              50% { opacity: 1; }
            }
            .diamond-pixel {
              animation: diamond-chase 0.8s ease-in-out infinite;
            }
            @media (prefers-reduced-motion: reduce) {
              .diamond-pixel {
                animation: diamond-pulse 1.6s ease-in-out infinite;
                animation-delay: 0s !important;
              }
            }
          `}
        </style>
      )}
      {pixels.map((pixel, index) => (
        <rect
          key={`${pixel.x}-${pixel.y}`}
          className={isSpinning ? "diamond-pixel" : undefined}
          style={isSpinning ? { animationDelay: `${index * 0.1}s` } : undefined}
          x={pixel.x}
          y={pixel.y}
          width="4"
          height="4"
        />
      ))}
    </svg>
  );
}

export { Diamond };
export type { DiamondVariant };
```

The per-pixel delay moves from eight hardcoded CSS classes to an inline `animationDelay`, so the stagger and the pixel list share one source of truth. The reduced-motion block overrides that inline delay with `!important` — necessary because inline styles otherwise win over the stylesheet.

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean.

- [ ] **Step 3: Visual check — render all three variants temporarily**

The diamond has no call site until Task 9, so verify it directly. Temporarily add to the top of the `<main>` in `app/page.tsx`:

```tsx
<div className="fixed top-4 left-4 z-50 flex gap-4">
  <Diamond variant="spin" className="size-5 text-paper-1" />
  <Diamond variant="solid" className="size-5 text-paper-1" />
  <Diamond variant="outline" className="size-5 text-paper-4" />
</div>
```

with `import { Diamond } from "@/components/diamond";`.

Expected: a chasing 8-pixel ring, a static 8-pixel ring, and a static sparse 4-pixel diamond in dim grey. Then enable OS reduced-motion (Windows: Settings → Accessibility → Visual effects → Animation effects **off**), hard-reload, and confirm the first one now fades all eight pixels in unison instead of chasing.

**Remove the temporary block and the import before committing.**

- [ ] **Step 4: Commit**

```bash
git add components/diamond.tsx
git commit -m "feat(design): diamond variants — logo, step bullet, and spinner in one shape"
```

---

## Task 8: The beam wrapper

**Files:**
- Create: `components/beam.tsx`

**Interfaces:**
- Consumes: `border-beam` from Task 1
- Produces:

```ts
type BeamVariant = "line" | "pulse" | "flash";
function Beam(props: {
  variant: BeamVariant;
  active?: boolean;         // default true
  className?: string;
  children: React.ReactNode; // exactly one element — see below
}): JSX.Element;
```

Tasks 10, 11, and 12 consume this. This file is the **only** place in the repository allowed to import `border-beam`, and the guard from Task 4 enforces it.

`children` must be a **single element**, because `BorderBeam` auto-detects its border radius from its child. Callers that also need siblings (as `BriefPanel` does with its dialog) put those outside the `Beam`.

Variant mapping, pinned so no call site can widen the colour budget:

| `variant` | Library props |
|---|---|
| `line` | `size="line"` |
| `pulse` | `size="pulse-inner"` |
| `flash` | `size="md"`, `duration={2}` |

All variants pin `theme="dark"`, `colorVariant="colorful"`, `strength={0.65}` — light, not paint. None of the library's other 13 props are exposed; anything needed later gets added here deliberately.

- [ ] **Step 1: Create `components/beam.tsx`**

```tsx
"use client";

import { useSyncExternalStore } from "react";
import { BorderBeam } from "border-beam";

type BeamVariant = "line" | "pulse" | "flash";

/**
 * The only sanctioned gradient in Peter Imagine.
 *
 * A beam means the system is working. Three appearances, no others:
 *   rendering  -> variant="line"   on the brief card
 *   modeling   -> variant="pulse"  on the build stage
 *   complete   -> variant="flash"  one cycle on the model stage, then quiet
 *
 * Never on buttons at rest, cards at rest, the rail, or input focus.
 * Focus is a ring, not a beam.
 */
const VARIANTS: Record<BeamVariant, { size: "line" | "pulse-inner" | "md"; duration?: number }> = {
  line: { size: "line" },
  pulse: { size: "pulse-inner" },
  flash: { size: "md", duration: 2 },
};

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotionSnapshot() {
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getReducedMotionServerSnapshot() {
  return false;
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );
}

function Beam({
  variant,
  active = true,
  className,
  children,
}: {
  variant: BeamVariant;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const { size, duration } = VARIANTS[variant];

  return (
    <BorderBeam
      size={size}
      duration={duration}
      theme="dark"
      colorVariant="colorful"
      strength={0.65}
      active={active && !reducedMotion}
      className={className}
    >
      {children}
    </BorderBeam>
  );
}

export { Beam };
export type { BeamVariant };
```

`usePrefersReducedMotion` uses `useSyncExternalStore`, which is the React-canonical way to subscribe to a browser media query under SSR. `getReducedMotionServerSnapshot` returns `false` without touching `window`, so the server render and first hydration pass cannot throw. The three store functions are declared at **module scope** deliberately — inline definitions would be new references every render and cause resubscribe churn. `getSnapshot` returns a boolean primitive, so `Object.is` comparison is stable and there is no re-render loop.

**Amended 2026-07-27, during implementation.** This hook was first specified as `useState(false)` plus a `useEffect` calling `setPrefers(query.matches)`. That trips `react-hooks/set-state-in-effect` under `eslint-plugin-react-hooks@7.0.1` — the same rule that produces this repo's one pre-existing lint error — so it collided with the constraint that lint must not grow. `useSyncExternalStore` satisfies both, and additionally checks store consistency synchronously before paint, so reduced-motion users cannot get a one-frame flash of an active beam.

- [ ] **Step 2: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean. In particular `check:design` must still pass — `components/beam.tsx` is the exempt file, so its `border-beam` import is allowed.

- [ ] **Step 3: Verify the guard actually catches a violation**

Temporarily add `import { BorderBeam } from "border-beam";` to the top of `app/page.tsx`, then:

```bash
npm run check:design
```

Expected: exit 1 with `app\page.tsx:1  border-beam may only be imported by components/beam.tsx`.

**Remove that import line**, then re-run and expect a pass. This confirms the chokepoint is real and not merely documented.

- [ ] **Step 4: Commit**

```bash
git add components/beam.tsx
git commit -m "feat(design): beam wrapper as the sole border-beam chokepoint"
```

---

## Task 9: The rail and stage shell

**Files:**
- Create: `components/step-rail.tsx`
- Create: `components/app-shell.tsx`
- Modify: `app/page.tsx` (the returned JSX only — lines 127–157)

**Interfaces:**
- Consumes: `Diamond` and `DiamondVariant` (Task 7); `GeneratorPhase` from `@/types/generator`
- Produces:

```ts
function StepRail(props: { phase: GeneratorPhase; hasRender: boolean }): JSX.Element;
function AppShell(props: {
  phase: GeneratorPhase;
  hasRender: boolean;
  children: React.ReactNode;
}): JSX.Element;
```

`AppShell` owns the stage header (mono eyebrow + Gambarino title + hairline rule) and derives both strings from `phase`, so the panels in Tasks 10–12 render content only and never a heading.

`hasRender` is `state.renderDataUri !== null`. It exists because `error` is a terminal phase that does not record which step failed: if a render exists the failure was in `03 MODEL`, otherwise in `01 BRIEF`. **No change to the state shape.**

This task deliberately keeps rendering the four *existing* components inside the new shell, so the result is immediately visible. Tasks 10–12 then swap them one at a time.

- [ ] **Step 1: Create `components/step-rail.tsx`**

```tsx
import Link from "next/link";
import { Diamond, type DiamondVariant } from "@/components/diamond";
import type { GeneratorPhase } from "@/types/generator";

const STEPS = [
  { id: "brief", label: "01 BRIEF" },
  { id: "review", label: "02 REVIEW" },
  { id: "model", label: "03 MODEL" },
] as const;

type StepId = (typeof STEPS)[number]["id"];
type StepState = "upcoming" | "current" | "working" | "done" | "error";

/** Which step each phase is sitting on. */
const PHASE_STEP: Record<GeneratorPhase, StepId> = {
  idle: "brief",
  rendering: "brief",
  review: "review",
  modeling: "model",
  complete: "model",
  error: "brief", // overridden by hasRender — see below
};

const WORKING_PHASES: ReadonlySet<GeneratorPhase> = new Set(["rendering", "modeling"]);

function stepStates(phase: GeneratorPhase, hasRender: boolean): Record<StepId, StepState> {
  // `error` is terminal and does not record the failed step; derive it.
  const activeStep: StepId = phase === "error" ? (hasRender ? "model" : "brief") : PHASE_STEP[phase];
  const activeIndex = STEPS.findIndex((step) => step.id === activeStep);

  const states = {} as Record<StepId, StepState>;
  STEPS.forEach((step, index) => {
    if (phase === "complete") {
      states[step.id] = "done";
    } else if (index < activeIndex) {
      states[step.id] = "done";
    } else if (index > activeIndex) {
      states[step.id] = "upcoming";
    } else if (phase === "error") {
      states[step.id] = "error";
    } else if (WORKING_PHASES.has(phase)) {
      states[step.id] = "working";
    } else {
      states[step.id] = "current";
    }
  });
  return states;
}

const STATE_STYLE: Record<StepState, { variant: DiamondVariant; diamond: string; text: string }> = {
  upcoming: { variant: "outline", diamond: "text-paper-4", text: "text-paper-3" },
  current: { variant: "solid", diamond: "text-paper-1", text: "text-paper-1" },
  working: { variant: "spin", diamond: "text-paper-1", text: "text-paper-1" },
  done: { variant: "solid", diamond: "text-paper-3", text: "text-paper-3" },
  error: { variant: "solid", diamond: "text-destructive", text: "text-destructive" },
};

function StepRail({ phase, hasRender }: { phase: GeneratorPhase; hasRender: boolean }) {
  const states = stepStates(phase, hasRender);

  return (
    <nav
      aria-label="Progress"
      className="flex shrink-0 gap-8 border-line-subtle bg-ink-0 border-b px-8 py-6 md:h-screen md:w-60 md:flex-col md:justify-between md:gap-0 md:border-r md:border-b-0 md:px-8 md:py-8"
    >
      <div className="flex items-center gap-2.5 md:mb-16">
        <Diamond variant="solid" className="size-5 shrink-0 text-paper-1" />
        <span className="font-semibold text-paper-1 text-body leading-tight">Peter Imagine</span>
      </div>

      <ol className="flex items-center gap-6 md:flex-1 md:flex-col md:items-start md:gap-4">
        {STEPS.map((step) => {
          const style = STATE_STYLE[states[step.id]];
          return (
            <li key={step.id} className="flex items-center gap-2.5">
              <Diamond variant={style.variant} className={`size-3 shrink-0 ${style.diamond}`} />
              <span className={`font-mono text-label uppercase ${style.text}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <p className="hidden font-mono text-label text-paper-3 uppercase md:block">
        <Link href="https://peterkoukal.com" className="transition-colors hover:text-paper-1">
          Petr Koukal
        </Link>
      </p>
    </nav>
  );
}

export { StepRail };
```

- [ ] **Step 2: Create `components/app-shell.tsx`**

```tsx
import { StepRail } from "@/components/step-rail";
import type { GeneratorPhase } from "@/types/generator";

/** Stage heading per phase. Panels render content only, never a heading. */
const HEADINGS: Record<GeneratorPhase, { eyebrow: string; title: string }> = {
  idle: { eyebrow: "01 BRIEF", title: "Write the brief" },
  rendering: { eyebrow: "01 BRIEF", title: "Write the brief" },
  review: { eyebrow: "02 REVIEW", title: "Does this look right?" },
  modeling: { eyebrow: "03 MODEL", title: "Building the model" },
  complete: { eyebrow: "03 MODEL", title: "Your model" },
  error: { eyebrow: "ERROR", title: "That didn't work." },
};

/**
 * Phases that share a stage identity must not remount the stage. `rendering`
 * is the same stage as `idle` — the brief card must not tear down mid-submit,
 * which would replay the entrance animation and recreate the beam already-active.
 * Every other phase is its own stage, so the transition still animates.
 */
const STAGE_KEY: Record<GeneratorPhase, string> = {
  idle: "brief",
  rendering: "brief",
  review: "review",
  modeling: "modeling",
  complete: "complete",
  error: "error",
};

function AppShell({
  phase,
  hasRender,
  children,
}: {
  phase: GeneratorPhase;
  hasRender: boolean;
  children: React.ReactNode;
}) {
  const { eyebrow, title } = HEADINGS[phase];

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <StepRail phase={phase} hasRender={hasRender} />

      <main className="flex flex-1 items-start justify-center px-6 py-10 md:px-16 md:py-16">
        <div className="w-full max-w-[720px]">
          <header className="mb-8">
            <p className="mb-4 font-mono text-label text-paper-3 uppercase">{eyebrow}</p>
            <h1 className="font-display text-display-lg text-paper-1">{title}</h1>
            <hr className="mt-8 border-line-subtle" />
          </header>

          <div key={STAGE_KEY[phase]} className="phase-enter">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}

export { AppShell };
```

`key={STAGE_KEY[phase]}` on the inner div forces React to remount only when the *stage* changes, which re-triggers the `.phase-enter` animation. `idle` and `rendering` share the `"brief"` stage key, so pressing "Render this" does not tear down and rebuild the brief card mid-submit — that would replay the entrance animation and recreate the beam already-active, defeating its own fade-in. Every other phase maps to its own stage key, so those transitions still animate. (Do not key on `HEADINGS[phase].eyebrow` instead — `modeling` and `complete` share the eyebrow `"03 MODEL"`, which would suppress the animation on the one transition most worth animating: the finished model arriving.)

- [ ] **Step 3: Rewire the JSX in `app/page.tsx`**

Replace everything from `return (` to the closing `);` of the component (currently lines 127–157) with:

```tsx
  return (
    <AppShell phase={state.phase} hasRender={state.renderDataUri !== null}>
      {(state.phase === "idle" || state.phase === "rendering") && <PromptForm prompt={state.prompt} feedbackText={state.feedbackText} showFeedback={state.showFeedback} isLoading={state.phase === "rendering"} inputMode={state.inputMode} onPromptChange={(prompt) => dispatch({ type: "SET_PROMPT", payload: { prompt } })} onFeedbackChange={(feedbackText) => dispatch({ type: "SET_FEEDBACK", payload: { feedbackText } })} onSubmit={handleGenerateRender} onInputModeChange={(inputMode) => dispatch({ type: "SET_INPUT_MODE", payload: { inputMode } })} onImageUpload={handleImageUpload} />}

      {state.phase === "review" && state.renderDataUri && <RenderPreview renderDataUri={state.renderDataUri} title={reviewTitle} onAccept={handleAcceptRender} onDeny={handleDenyRender} onDownload={handleDownloadRender} />}

      {state.phase === "modeling" && <GenerationStatus message="Generating 3D model…" />}

      {state.phase === "complete" && state.modelUrl && state.renderDataUri && <ModelResult modelUrl={state.modelUrl} renderDataUri={state.renderDataUri} onReset={() => dispatch({ type: "RESET" })} />}

      {state.phase === "error" && (
        <div className="flex flex-col items-start gap-4">
          <p className="text-paper-2 text-body">{state.errorMessage}</p>
          <div className="flex gap-2">
            {state.renderDataUri && (
              <Button variant="outline" onClick={() => dispatch({ type: "RETURN_TO_REVIEW" })}>
                Back to review
              </Button>
            )}
            <Button variant="outline" onClick={() => dispatch({ type: "RESET" })}>
              Start again
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  );
```

Add `import { AppShell } from "@/components/app-shell";` to the imports, and remove the now-unused `import Link from "next/link";` (the attribution moved into `StepRail`).

- [ ] **Step 4: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean. `tsc` catches a stale `Link` import as an unused-variable lint error rather than a type error, so watch the `lint` output specifically.

- [ ] **Step 5: Visual check — the shell is real**

Run `npm run dev`.

Expected at ≥768px: a 240px left rail on `#070707`, separated from the stage by a single hairline (**not** a filled `#121212` panel). At the top of the rail, a solid 8-pixel diamond beside "Peter Imagine". Below it three mono rows — `01 BRIEF` bright with a solid diamond, `02 REVIEW` and `03 MODEL` dim with sparse 4-pixel diamonds. At the rail's foot, "Petr Koukal" in dim mono. On the stage: `01 BRIEF` in mono, then "Write the brief" large in Gambarino, then a hairline rule, then the old card.

Expected at 375px: the rail becomes a horizontal strip above the stage — wordmark and the three steps in a row, attribution hidden.

Now click through: submit a prompt and confirm `01 BRIEF`'s diamond starts chasing, then on review `01` goes dim-solid and `02` lights up, and the stage title changes to "Does this look right?" with a brief upward fade.

- [ ] **Step 6: Commit**

```bash
git add components/app-shell.tsx components/step-rail.tsx app/page.tsx
git commit -m "feat(design): numbered rail + stage shell"
```

---

## Task 10: Brief panel, image drop, and new prompt content

**Files:**
- Create: `components/image-drop.tsx`
- Create: `components/panels/brief-panel.tsx`
- Delete: `components/prompt-form.tsx`
- Modify: `config/presets.ts` (full rewrite)
- Modify: `config/rules.ts:9` (message string)
- Modify: `app/page.tsx` (swap `PromptForm` → `BriefPanel`)

**Interfaces:**
- Consumes: `Beam` (Task 8), `Button` (Task 5), `Textarea` (Task 6), `scanPrompt` from `@/lib/prompt-scan-rules`, `promptPresets` from `@/config/presets`, `InputMode` from `@/types/generator`
- Produces:

```ts
interface PendingImage { base64: string; mimeType: string; preview: string }

function ImageDrop(props: {
  value: PendingImage | null;
  onChange: (image: PendingImage | null) => void;
  disabled?: boolean;
}): JSX.Element;

function BriefPanel(props: {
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
}): JSX.Element;
```

`BriefPanel`'s props are identical to the current `PromptForm`'s, so the call site in `page.tsx` changes by name only.

`UploadSection` is a file-local component in `brief-panel.tsx`, not exported. It exists to hold the pending image where unmounting resets it — see the doc comment on it.

- [ ] **Step 1: Rewrite `config/presets.ts`**

```ts
export const promptPresets = [
  {
    name: "Desk lamp",
    prompt: "A brushed aluminium desk lamp with a matte black shade, soft studio lighting",
  },
  {
    name: "Ceramic vase",
    prompt: "A hand-thrown ceramic vase with a crackled celadon glaze, neutral background",
  },
  {
    name: "Armchair",
    prompt: "A mid-century leather armchair, tan patina, walnut legs",
  },
  {
    name: "Running shoe",
    prompt: "A minimal running shoe in off-white knit with a translucent sole",
  },
];
```

- [ ] **Step 2: Reword the rule message in `config/rules.ts`**

Replace the `message` value on line 9 with:

```ts
    message: "Text on models doesn't survive the 3D step — you'll get shapes that look like letters but aren't.",
```

- [ ] **Step 3: Create `components/image-drop.tsx`**

```tsx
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
```

The dropzone gains `role="button"`, `tabIndex`, and Enter/Space handling — the current version is mouse-only and unreachable by keyboard.

- [ ] **Step 4: Create `components/panels/brief-panel.tsx`**

```tsx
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
```

Two details:
- The loading spinner is the `Diamond`, not `Loader2` — the shape language stays consistent and an icon import disappears.
- `Beam` wraps **only** the card, with the `AlertDialog` as a sibling. `BorderBeam` auto-detects its border radius from its child, so it must be given exactly one element child.

- [ ] **Step 5: Swap the call site in `app/page.tsx`**

Replace the import `import { PromptForm } from "@/components/prompt-form";` with `import { BriefPanel } from "@/components/panels/brief-panel";`, and rename the JSX element `<PromptForm … />` to `<BriefPanel … />`. All props stay identical.

- [ ] **Step 6: Delete the old component**

```bash
git rm components/prompt-form.tsx
```

- [ ] **Step 7: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean. **`npm run lint` must now report zero errors** — this is the task where the pre-existing `react-hooks/set-state-in-effect` baseline goes away, because `prompt-form.tsx` is deleted and `UploadSection` replaces the effect with an unmount. If lint still reports that rule against `brief-panel.tsx`, the `UploadSection` extraction was not done as specified.

If `check:design` reports a `rounded-full` in `prompt-form.tsx`, the delete did not take effect.

- [ ] **Step 8: Visual check**

Run `npm run dev`.

Expected: the brief sits on a `#121212` card with a hairline border and a soft drop shadow. A square-cornered two-segment Write/Upload control (no pills). Mono uppercase labels `DESCRIBE THE OBJECT` and `STARTING POINTS`. Four preset chips reading "Desk lamp / Ceramic vase / Armchair / Running shoe". A tall near-white "Render this" button.

Click Render this. Expected: an iridescent beam sweeps the card's border, the button shows a chasing diamond and "Rendering…", and the rail's `01 BRIEF` diamond chases. The beam must **not** shift the card's layout when it activates.

Type "a sign with text on it" and submit. Expected: the dialog titled "One thing first" in Gambarino, with the reworded message and buttons "Let me edit" / "Do it anyway".

Switch to Upload. Expected: a dashed dropzone reading "Drop an image, or click to choose" with `PNG · JPG · WEBP` in mono beneath. Tab to it and press Enter — the file picker must open.

- [ ] **Step 9: Commit**

```bash
git add components/image-drop.tsx components/panels/brief-panel.tsx config/presets.ts config/rules.ts app/page.tsx
git commit -m "feat(design): brief panel, extracted image drop, new prompt content"
```

---

## Task 11: Review and build panels

**Files:**
- Create: `components/panels/review-panel.tsx`
- Create: `components/panels/build-panel.tsx`
- Delete: `components/render-preview.tsx`
- Delete: `components/generation-status.tsx`
- Modify: `app/page.tsx` (swap both call sites; remove the `reviewTitle` variable)

**Interfaces:**
- Consumes: `Beam` (Task 8), `Diamond` (Task 7), `Button` (Task 5)
- Produces:

```ts
function ReviewPanel(props: {
  renderDataUri: string;
  onAccept: () => void;
  onDeny: () => void;
  onDownload: () => void;
}): JSX.Element;

function BuildPanel(): JSX.Element;
```

`ReviewPanel` drops the `title` prop that `RenderPreview` had. The heading now lives in `AppShell` and reads "Does this look right?" for both input modes, so the `reviewTitle` variable in `page.tsx` (line 125) becomes dead and must be deleted.

`BuildPanel` takes no props — the old `message` prop was always the same string, which now lives in `AppShell`'s `HEADINGS`.

- [ ] **Step 1: Create `components/panels/review-panel.tsx`**

```tsx
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

function ReviewPanel({
  renderDataUri,
  onAccept,
  onDeny,
  onDownload,
}: {
  renderDataUri: string;
  onAccept: () => void;
  onDeny: () => void;
  onDownload: () => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="overflow-hidden rounded-lg border-line bg-ink-4 shadow-stage border">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={renderDataUri} alt="Generated render awaiting review" className="w-full object-contain" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={onAccept}>
          Yes — build it
        </Button>
        <Button size="lg" variant="outline" onClick={onDeny}>
          No — try again
        </Button>
        <Button size="icon-lg" variant="ghost" className="ml-auto" onClick={onDownload} aria-label="Download image">
          <Download />
        </Button>
      </div>
    </div>
  );
}

export { ReviewPanel };
```

- [ ] **Step 2: Create `components/panels/build-panel.tsx`**

```tsx
import { Beam } from "@/components/beam";
import { Diamond } from "@/components/diamond";

function BuildPanel() {
  return (
    <Beam variant="pulse">
      <div className="flex flex-col items-center justify-center gap-6 rounded-lg border-line bg-ink-1 px-8 py-24 shadow-card border">
        <Diamond variant="spin" className="size-8 text-paper-1" />
        <p className="text-paper-2 text-body-sm">Usually a minute or two.</p>
      </div>
    </Beam>
  );
}

export { BuildPanel };
```

- [ ] **Step 3: Swap both call sites in `app/page.tsx`**

Replace the two imports:

```tsx
import { ReviewPanel } from "@/components/panels/review-panel";
import { BuildPanel } from "@/components/panels/build-panel";
```

Delete the `reviewTitle` variable (line 125):

```tsx
const reviewTitle = state.inputMode === "image" ? "Review Image" : "Review Render";
```

Replace the two JSX blocks:

```tsx
      {state.phase === "review" && state.renderDataUri && <ReviewPanel renderDataUri={state.renderDataUri} onAccept={handleAcceptRender} onDeny={handleDenyRender} onDownload={handleDownloadRender} />}

      {state.phase === "modeling" && <BuildPanel />}
```

- [ ] **Step 4: Delete the old components**

```bash
git rm components/render-preview.tsx components/generation-status.tsx
```

- [ ] **Step 5: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean. A leftover `reviewTitle` surfaces here as an unused-variable lint error.

- [ ] **Step 6: Visual check**

Run `npm run dev` and generate a render.

Expected on review: the image sits in a `#2A2A2A` stage with an inset vignette. Below it, "Yes — build it" (near-white, physical), "No — try again" (recessed outline), and a ghost download icon pushed to the right edge. The stage title reads "Does this look right?"

Click "Yes — build it". Expected: the title becomes "Building the model", the panel shows a soft iridescent pulse around its inner border with a chasing diamond centred and "Usually a minute or two." beneath. The rail shows `01`/`02` dim-solid and `03 MODEL` chasing.

With OS reduced-motion enabled, reload and repeat: **no beam at all** on either panel, and the diamond pulses in unison rather than chasing.

- [ ] **Step 7: Commit**

```bash
git add components/panels/review-panel.tsx components/panels/build-panel.tsx app/page.tsx
git commit -m "feat(design): review and build panels with sanctioned beams"
```

---

## Task 12: Model and error panels

**Files:**
- Create: `components/panels/model-panel.tsx`
- Create: `components/panels/error-panel.tsx`
- Delete: `components/model-result.tsx`
- Modify: `components/model-viewer/model-viewer.tsx:23-24` (loading placeholder styling only)
- Modify: `app/page.tsx` (swap `ModelResult`, replace the inline error block)

**Interfaces:**
- Consumes: `Beam` (Task 8), `Diamond` (Task 7), `Button` (Task 5), `ModelViewer`
- Produces:

```ts
function ModelPanel(props: {
  modelUrl: string;
  renderDataUri: string;
  onReset: () => void;
}): JSX.Element;

function ErrorPanel(props: {
  message: string | null;
  canReturnToReview: boolean;
  onReturnToReview: () => void;
  onReset: () => void;
}): JSX.Element;
```

After this task `page.tsx` contains no JSX beyond `AppShell` and five conditional panels.

The `flash` beam mechanic: `ModelPanel` holds `beamActive` initialised to `true` and an effect that clears it after 2000ms, matching `flash`'s `duration={2}`. The library fades the beam out and stops animating, so nothing moves on an idle finished model.

**The `Beam` wrapper stays mounted for the panel's whole life.** The spec's §7.1 originally described unmounting it via `onDeactivate`, but doing so removes a wrapper element from the tree above `ModelViewer`, which React treats as a different tree position — it would unmount and remount the viewer, re-downloading and re-initialising the `.glb` two seconds after it appeared. Toggling `active` achieves the same visual result with none of that. This is a deliberate deviation from the spec, recorded in the spec's §7.1.

`ErrorPanel` uses an `--ink-1` fill, never `--ink-2` — `--destructive` text measures 4.47:1 on `--ink-2` and fails AA.

- [ ] **Step 1: Create `components/panels/model-panel.tsx`**

```tsx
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
```

`.glb` is the primary action and comes first — it is the deliverable. The download helper replaces the two near-identical functions in the old `ModelResult`.

- [ ] **Step 2: Create `components/panels/error-panel.tsx`**

```tsx
import { Button } from "@/components/ui/button";

function ErrorPanel({
  message,
  canReturnToReview,
  onReturnToReview,
  onReset,
}: {
  message: string | null;
  canReturnToReview: boolean;
  onReturnToReview: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="rounded-lg border-destructive/30 bg-ink-1 p-8 border shadow-card">
        <p className="mb-3 font-mono text-label text-destructive uppercase">Failed</p>
        <p className="text-paper-2 text-body-sm break-words">{message ?? "No further detail was reported."}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {canReturnToReview && (
          <Button size="lg" variant="outline" onClick={onReturnToReview}>
            Back to review
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={onReset}>
          Start again
        </Button>
      </div>
    </div>
  );
}

export { ErrorPanel };
```

- [ ] **Step 3: Restyle the `ModelViewer` loading placeholder**

In `components/model-viewer/model-viewer.tsx`, replace lines 23–24:

```tsx
      <div className={`flex items-center justify-center bg-ink-4 rounded-md ${className ?? ''}`}>
        <span className="font-mono text-label text-paper-2 uppercase">Loading viewer</span>
```

Nothing else in this file changes — the dynamic-import logic is untouched.

- [ ] **Step 4: Rewire `app/page.tsx`**

Replace the `ModelResult` import with:

```tsx
import { ModelPanel } from "@/components/panels/model-panel";
import { ErrorPanel } from "@/components/panels/error-panel";
```

Remove the now-unused `import { Button } from "@/components/ui/button";`.

Replace the `complete` block and the whole inline `error` block with:

```tsx
      {state.phase === "complete" && state.modelUrl && state.renderDataUri && <ModelPanel modelUrl={state.modelUrl} renderDataUri={state.renderDataUri} onReset={() => dispatch({ type: "RESET" })} />}

      {state.phase === "error" && <ErrorPanel message={state.errorMessage} canReturnToReview={state.renderDataUri !== null} onReturnToReview={() => dispatch({ type: "RETURN_TO_REVIEW" })} onReset={() => dispatch({ type: "RESET" })} />}
```

- [ ] **Step 5: Delete the old component**

```bash
git rm components/model-result.tsx
```

- [ ] **Step 6: Verify**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all clean.

- [ ] **Step 7: Visual check**

Run `npm run dev` and complete a full generation.

Expected on arrival: one iridescent beam cycle sweeps the model stage, then fades and does not return. The viewer sits in a `#2A2A2A` square stage. Below: "Download .glb" (near-white, primary, first), "Download image" (outline), a ghost reset icon at the right, and `SEND THE .GLB TO YOUR TEAM` in dim mono beneath. The rail shows all three diamonds dim-solid.

Wait 5 seconds and confirm the beam is completely gone, with no residual glow or animation.

For the error state, temporarily unset `GOOGLE_GENERATIVE_AI_API_KEY` and submit a prompt. Expected: the stage title reads "That didn't work.", a `#121212` card with a dim red border, `FAILED` in red mono, the error detail in grey below it, and a "Start again" button. Long error strings must wrap, not overflow. Restore the key afterwards.

- [ ] **Step 8: Commit**

```bash
git add components/panels/model-panel.tsx components/panels/error-panel.tsx components/model-viewer/model-viewer.tsx app/page.tsx
git commit -m "feat(design): model and error panels, page.tsx reduced to orchestration"
```

---

## Task 13: Full verification sweep

**Files:**
- Modify: whichever files the checks below turn up defects in

**Interfaces:**
- Consumes: everything
- Produces: nothing new — this task's deliverable is a signed-off checklist

Each check has an explicit expected result. Anything that does not match is a defect to fix in this task, not a note to file.

- [ ] **Step 1: Mechanical checks**

```bash
npx tsc --noEmit && npm run lint && npm run check:design
```

Expected: all three clean.

- [ ] **Step 2: Confirm the deleted files are gone and nothing references them**

```bash
git status --short
grep -rn "prompt-form\|render-preview\|generation-status\|model-result" app components --include=*.tsx || echo "no stale references"
```

Expected: `no stale references`, and no unexpected untracked files.

- [ ] **Step 3: All six phases render correctly**

Run `npm run dev` and walk the full flow, confirming each:

| Phase | Expected |
|---|---|
| `idle` | Rail: `01` solid bright, `02`/`03` sparse dim. Title "Write the brief". Four preset chips. |
| `rendering` | Line beam on the brief card. Chasing diamond in the button and in rail `01`. |
| `review` | Title "Does this look right?". Image on an `#2A2A2A` stage. `01` dim-solid, `02` bright. |
| `modeling` | Title "Building the model". Pulse beam, centred chasing diamond, "Usually a minute or two." |
| `complete` | Title "Your model". One beam cycle then quiet. `.glb` button first. Mono caption beneath. |
| `error` | Title "That didn't work.". Red-bordered `#121212` card, `FAILED` mono, wrapped detail. |

- [ ] **Step 4: Keyboard and focus pass**

Tab through every phase with the mouse untouched.

Expected: every button, the textarea, the Write/Upload segments, and the dropzone are reachable. The focus ring is a visible 3px soft white and is clearly discernible on all three surfaces it appears over — `#070707`, `#121212`, and `#191919`. Enter activates the focused control. Enter on the dropzone opens the file picker. Inside the "One thing first" dialog, focus is trapped and Escape closes it.

- [ ] **Step 5: Reduced-motion pass**

Enable OS reduced-motion (Windows: Settings → Accessibility → Visual effects → Animation effects **off**), hard-reload, and walk the flow again.

Expected: **no beam appears in any phase.** Every diamond in a `spin` state pulses all eight pixels in unison rather than chasing. Phase changes fade without the 4px rise. Nothing else changes and nothing is broken by the absence of the beams — in particular the brief card and model stage must not shift position or lose their border.

- [ ] **Step 6: Responsive pass at 375px**

Set the DevTools viewport to 375×667.

Expected: the rail is a horizontal strip above the stage carrying the wordmark and all three steps in a row, with the attribution hidden. No horizontal page scroll in any phase. The preset chips wrap rather than overflow. The review and model stages stay square and fully visible. Buttons wrap onto multiple rows rather than shrinking below `h-10`.

- [ ] **Step 7: Surface-separation judgement call**

`#121212` on `#070707` is only 1.08:1 — separation is carried entirely by the hairline border and the inset top highlight in `--shadow-card`.

Look at the `idle` and `complete` phases on the real monitor and decide: does the card read as a distinct raised surface? If it does not, raise `--ink-1` to `oklch(0.20 0 0)` (`#161616`) in `app/globals.css` and re-check. Do not exceed `oklch(0.21 0 0)` — beyond that it collides with `--ink-2` and the input wells stop reading as recessed.

This is the single most likely thing to look wrong, and it is a deliberate decision point rather than a defect.

- [ ] **Step 8: Commit any fixes**

```bash
git add -A
git commit -m "fix(design): verification sweep corrections"
```

If Steps 1–7 all passed with no changes, skip the commit and note that no corrections were needed.

---

## Appendix: Spec coverage

| Spec section | Task |
|---|---|
| §3.1 Theme handling | 3 |
| §3.2 Surfaces | 2 |
| §3.3 Text + contrast constraints | 2, and enforced in 5, 12 |
| §3.4 Borders | 2 |
| §3.5 Colour budget | 2 (comment), 4 (guard), 8 (chokepoint) |
| §3.6 Geometry | 2, 4 |
| §3.7 Shadows / physical button | 2, 5 |
| §3.8 Semantic map | 2 |
| §4.1 Vendoring | 1, 3 |
| §4.2 Type scale | 2 |
| §4.3 Mono rule | 9, 10, 11, 12 |
| §5.1 Rail + stage | 9 |
| §5.2 Diamond system | 7, 9 |
| §5.3 Phase → panel mapping | 9, 10, 11, 12 |
| §6.1–6.3 Files changed/created/deleted | 1–12 |
| §6.5 Structural improvements | 10 (`ImageDrop`), 12 (`ErrorPanel`) |
| §6.6 Beam wrapper | 8 |
| §7.1 Beam rule | 8, 10, 11, 12 |
| §7.2 Transitions | 2, 5, 9 |
| §7.3 Reduced motion | 7, 8, 13 |
| §8 Copy | 3, 9, 10, 11, 12 |
| §8.1 Presets | 10 |
| §9 Verification | every task; sweep in 13 |
| §10 Risks | 1 (font fetch), 10 (beam layout shift), 13 (surface separation, density regressions) |
