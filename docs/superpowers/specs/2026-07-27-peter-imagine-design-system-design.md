# Peter Imagine — Design System

**Date:** 2026-07-27
**Status:** Approved
**Scope:** Design system only. No new functionality.

---

## 1. Context

`model-gen` is a single-page tool: prompt → Gemini render → review gate → 3D model (`.glb`). It works, and none of that changes here.

What changes is everything visible. The app becomes **Peter Imagine**, framed around a new product story: Peter generates a 3D model and hands it to a creative team as a visual brief. The team's job is to *look, understand, and download assets* — so the design emphasises the model as a deliverable and `.glb` download as a first-class action.

That story is **tone and emphasis only**. This spec adds no persistence, no share links, no auth, no comments. Models remain ephemeral base64 in memory.

### Explicitly out of scope

- Blob storage, database, share URLs, galleries, comments
- Light theme (dark only — see §3)
- Any change to `app/actions/generate-render.ts` or `app/actions/generate-model.ts`
- Any change to the reducer's phase logic or `types/generator.ts`

---

## 2. Design direction

Decided with the user, in order:

| Axis | Decision |
|---|---|
| Personality | **Creative brief / editorial** — typographically driven, generous asymmetric space, steps that read like a document |
| Colour | **Near-monochrome.** The only colour in the app is the generated model and the beam |
| Gradients | **Banned as decoration, sanctioned as motion.** No gradient fills, text, or hero blobs. Beams are the exception |
| Theme | **Dark only** |
| Typography | **Gambarino + Switzer + Fragment Mono** |
| Geometry | **Architectural** — 4px base radius, no pills |
| Buttons | **Physical** — layered inner light, contact shadow, real press displacement |
| Layout | **Numbered rail + stage** |
| Copy | **Full rewrite** |
| Density | **Opened up** — 15px body, `h-9` controls, 4px spacing base |

### Token architecture: two layers

Rejected: overwriting shadcn's `:root` values in place. shadcn's vocabulary has no concept of elevation — one `--card`, one `--muted` — so a surface hierarchy has to be faked with scattered `bg-white/5` utilities. That absence of system is precisely what makes a design read as generated rather than designed.

Rejected: a bespoke system replacing shadcn tokens. It breaks all 13 `ui/` components and the `@loading-ui` registry for no benefit — the components are fine, the *values* and the *shell* are wrong.

**Adopted:** Layer 1 is a documented raw scale (`--ink-*`, `--paper-*`, `--line-*`, `--shadow-*`). Layer 2 maps that scale onto the semantic names shadcn expects, so every `ui/` component and the `shadcn add` CLI keep working untouched. The win is that elevation, text hierarchy, and the colour budget become named things with rules, so future components compose correctly instead of being eyeballed.

---

## 3. Foundations

### 3.1 Theme handling

Dark is the only theme. The `dark` class comes off `<body>` in `app/layout.tsx`, and these values are authored directly on `:root`. `@custom-variant dark` stays declared (shadcn components reference `dark:` variants internally) but nothing sets the class, so those branches are inert.

### 3.2 Surfaces — pure neutral, zero chroma

Anchored to the two hexes the user specified. Both round-trip exactly.

| Token | OKLCH | Hex | Use |
|---|---|---|---|
| `--ink-0` | `oklch(0.128 0 0)` | `#070707` | canvas, rail |
| `--ink-1` | `oklch(0.182 0 0)` | `#121212` | cards on the stage |
| `--ink-2` | `oklch(0.215 0 0)` | `#191919` | inputs, chips, hover |
| `--ink-3` | `oklch(0.248 0 0)` | `#212121` | pressed, popovers, dialogs |
| `--ink-4` | `oklch(0.285 0 0)` | `#2A2A2A` | viewer stage backdrop |

### 3.3 Text — warm, against neutral surfaces

Text carries `chroma 0.004 @ hue 85`. Imperceptible as colour; the effect is ink-on-paper rather than LED-on-glass. This is the mood-setting decision of the palette. Reverting is a one-character change (`chroma → 0`).

| Token | OKLCH | Hex | Use |
|---|---|---|---|
| `--paper-1` | `oklch(0.965 0.004 85)` | `#F5F3F0` | primary text, display |
| `--paper-2` | `oklch(0.72 0.003 85)` | `#A5A4A2` | secondary text, helper copy |
| `--paper-3` | `oklch(0.62 0.003 85)` | `#878684` | mono micro-labels |
| `--paper-4` | `oklch(0.42 0 0)` | `#4D4D4D` | disabled only — never text that must be read |

Measured contrast, computed from the final sRGB values (not estimated):

| | `ink-0` | `ink-1` | `ink-2` | `ink-3` | `ink-4` |
|---|---|---|---|---|---|
| `paper-1` | 18.19 | 16.91 | 15.87 | 14.54 | 12.96 |
| `paper-2` | 8.09 | 7.52 | 7.06 | 6.47 | 5.76 |
| `paper-3` | 5.54 | 5.15 | **4.83** | 4.43 ✗ | 3.95 ✗ |
| `paper-4` | 2.38 | 2.22 | 2.08 | 1.90 | 1.70 |
| `destructive` | 5.12 | **4.76** | 4.47 ✗ | 4.09 ✗ | 3.65 ✗ |

Primary button: `#F1F0ED` fill with `#070707` text = **17.68:1**.

Two placement constraints follow from this table and must be respected:

- **`--paper-3` (mono labels) may only sit on `--ink-0`, `--ink-1`, or `--ink-2`.** On `--ink-3` it measures 4.43:1 and fails AA for 11px text. `L 0.62` is the lowest lightness that clears 4.5:1 across those three surfaces; an earlier pick of `L 0.55` measured 3.86:1 on `--ink-1`. Do not darken it.
- **`--destructive` text may only sit on `--ink-0` or `--ink-1`.** The error panel therefore uses an `--ink-1` card with a `--destructive / 30%` border, not an `--ink-2` fill.

`--paper-4` is used only for disabled controls and upcoming-step diamonds, both exempt from contrast minimums as non-essential.

### 3.4 Borders — alpha, not solid

Alpha keeps hairlines correct on every surface without a per-surface variant.

```css
--line-subtle: oklch(1 0 0 / 6%);   /* rail divider, internal rules */
--line:        oklch(1 0 0 / 10%);  /* default component border */
--line-strong: oklch(1 0 0 / 18%);  /* hover, focus */
```

### 3.5 Colour budget — the enforced rule

Exactly three things may carry chroma above `0.01`:

1. The generated render and the 3D model itself
2. Anything rendered by `components/beam.tsx`
3. `--destructive: oklch(0.62 0.16 22)` → `#D55759` — a brick red, not a candy red. An error you cannot see is worse than a monochrome violation.

This rule is written as a comment block at the top of the `:root` declaration, and enforced structurally: `border-beam` is imported in exactly one file (§6.3), so no component can reach a spectral colour without going through the wrapper.

No `--spectral-*` tokens are defined. `border-beam` computes its own palette from `colorVariant`/`hueRange`, so such tokens would be dead CSS.

### 3.6 Geometry

`--radius: 0.25rem` (4px). shadcn's subtractive chain must be **replaced**, not re-based — `calc(var(--radius) - 4px)` evaluates to `0` at this base and negative for anything smaller. Author explicit values in `@theme inline`:

```
--radius-sm:  0.125rem   /*  2px */
--radius-md:  0.1875rem  /*  3px */
--radius-lg:  0.25rem    /*  4px */
--radius-xl:  0.375rem   /*  6px */
--radius-2xl: 0.5rem     /*  8px */
--radius-3xl: 0.625rem   /* 10px */
--radius-4xl: 0.75rem    /* 12px */
```

No `rounded-full` anywhere. The Write/Upload segmented control becomes two square-cornered halves divided by a hairline.

### 3.7 Shadows — the physical button

Four layers, and the order is the point: light catches the top edge, the bottom edge falls into shade, a tight contact shadow lifts it off the surface, and a dark seat ring beds it back in.

```css
--shadow-control:
  inset 0 1px 0 0 oklch(1 0 0 / 0.10),
  inset 0 -1px 0 0 oklch(0 0 0 / 0.25),
  0 1px 2px 0 oklch(0 0 0 / 0.60),
  0 0 0 1px oklch(0 0 0 / 0.40);

--shadow-control-active:
  inset 0 1px 0 0 oklch(1 0 0 / 0.06),
  inset 0 1px 3px 0 oklch(0 0 0 / 0.40),
  0 0 0 1px oklch(0 0 0 / 0.40);

--shadow-control-primary:
  inset 0 1px 0 0 oklch(1 0 0 / 0.50),
  inset 0 -1px 1px 0 oklch(0.128 0 0 / 0.18),
  0 1px 2px 0 oklch(0 0 0 / 0.70),
  0 2px 8px -3px oklch(0 0 0 / 0.55);

--shadow-control-primary-active:
  inset 0 1px 2px 0 oklch(0.128 0 0 / 0.25),
  0 0 0 1px oklch(0 0 0 / 0.50);

--shadow-card:
  inset 0 1px 0 0 oklch(1 0 0 / 0.04),
  0 20px 40px -24px oklch(0 0 0 / 0.80);

--shadow-stage:
  inset 0 0 0 1px oklch(1 0 0 / 0.06),
  inset 0 40px 80px -40px oklch(0 0 0 / 0.60);
```

**The press must do two things at once:** `active:translate-y-[0.5px]` *and* swap to the `-active` shadow, which collapses the contact shadow. Doing only one is why most buttons feel dead.

Primary inverts the model — `#F1F0ED` fill, `#070707` text (17.7:1), top inner highlight pushed to `/50%`.

### 3.8 Semantic map (Layer 2)

```
--background          → --ink-0
--foreground          → --paper-1
--card                → --ink-1
--card-foreground     → --paper-1
--popover             → --ink-3
--popover-foreground  → --paper-1
--primary             → oklch(0.955 0.004 85)   /* #F1F0ED */
--primary-foreground  → --ink-0
--secondary           → --ink-2
--secondary-foreground→ --paper-1
--muted               → --ink-2
--muted-foreground    → --paper-2               /* NOT paper-3 — this carries helper sentences */
--accent              → --ink-2
--accent-foreground   → --paper-1
--destructive         → oklch(0.62 0.16 22)
--border              → --line
--input               → --line
--ring                → oklch(0.965 0.004 85)
--sidebar             → --ink-0
--sidebar-foreground  → --paper-2
--sidebar-border      → --line-subtle
--chart-1 → --paper-1   --chart-2 → --paper-2   --chart-3 → --paper-3
--chart-4 → --paper-4   --chart-5 → --ink-3
/* charts are unused; mapped to real values only so ui/ components can't resolve to nothing */
```

`--muted-foreground` maps to `--paper-2`, not `--paper-3`, because shadcn components use it for helper sentences that must clear AA comfortably. `--paper-3` is applied explicitly via the mono label class, never through a semantic token.

Focus is a **ring, never a beam**: `focus-visible:ring-[3px] focus-visible:ring-ring/45` plus `focus-visible:border-line-strong`, with a 2px offset in `--ink-0`.

---

## 4. Typography

| Role | Face | Weights | Loading |
|---|---|---|---|
| Display | **Gambarino** | 400 only | vendored woff2 → `next/font/local` |
| UI / body | **Switzer** | 400 · 500 · 600 | vendored woff2 → `next/font/local` |
| Micro-label | **Fragment Mono** | 400 | `next/font/google` |

Gambarino ships a single weight. This is a welcome constraint: display hierarchy comes from **size**, never from bolding a serif.

### 4.1 Vendoring

Gambarino and Switzer are Fontshare faces — free for commercial use, self-hosting permitted. Download the `woff2` files into `app/fonts/` and commit them. Benefit over the Fontshare CDN `<link>`: no external request, no FOUT, no layout shift, and `next/font` handles `size-adjust` fallback metrics.

Derive current URLs at setup time rather than trusting hardcoded ones (Fontshare hashes can rotate):

```bash
curl -sL "https://api.fontshare.com/v2/css?f%5B%5D=switzer@400,500,600" | grep -o "[^']*\.woff2"
curl -sL "https://api.fontshare.com/v2/css?f%5B%5D=gambarino@400"      | grep -o "[^']*\.woff2"
```

URLs are protocol-relative (`//cdn.fontshare.com/...`); prefix `https:` when fetching. Verified reachable 2026-07-27.

Expose as `--font-gambarino`, `--font-switzer`, `--font-fragment-mono`, mapped in `@theme inline` to `--font-display`, `--font-sans`, `--font-mono`.

### 4.2 Scale

| Name | Size | Line height | Tracking | Face | Use |
|---|---|---|---|---|---|
| `display-xl` | 3.5rem | 1.02 | −0.02em | Gambarino | wordmark |
| `display-lg` | 2rem | 1.10 | −0.02em | Gambarino | stage step titles |
| `display-md` | 1.375rem | 1.20 | −0.01em | Gambarino | card titles |
| `body` | 0.9375rem (15px) | 1.6 | — | Switzer | copy, inputs |
| `body-sm` | 0.8125rem (13px) | 1.5 | — | Switzer | helper text |
| `label` | 0.6875rem (11px) | 1 | 0.08em | Fragment Mono | UPPERCASE micro-labels |

Authored as `--text-*` entries with `--line-height` / `--letter-spacing` sub-properties in `@theme` (Tailwind v4 syntax). `body` sets the `<body>` font-size, replacing the current de facto 12px.

Controls move from `h-5/6/7/8` to **`h-8` / `h-9` / `h-10`**. Spacing on a 4px base using `8 · 12 · 16 · 24 · 32 · 48 · 64`; the rail↔stage gutter is 64.

### 4.3 The mono rule

Fragment Mono is the instrument voice and speaks **only machine facts**: `01 BRIEF`, `.GLB`, `2.4 MB`, `00:42`, `STARTING POINTS`. Never a sentence, never body copy.

---

## 5. Shell and layout

### 5.1 Structure

Rail is **240px wide, filled `--ink-0` — the same value as the canvas — separated by a single `--line-subtle` hairline.** Not a filled sidebar. This keeps `#121212` meaning exactly one thing: *a card on the stage*. Sticky, full viewport height.

```
┌─ 240px ────────┬─ hairline ──────────────────────────────────┐
│  ◆  Peter      │                                             │
│     Imagine    │   01 BRIEF          ← mono, --paper-3        │
│                │                                             │
│                │   Write the brief   ← Gambarino display-lg   │
│  ◆ 01 BRIEF    │   ───────────────────────────────────       │
│  ◇ 02 REVIEW   │                                             │
│  ◇ 03 MODEL    │   [ Write │ Upload ]  ← square, hairline     │
│                │   ┌───────────────────────────────┐         │
│                │   │  textarea         --ink-1      │         │
│                │   └───────────────────────────────┘         │
│                │   STARTING POINTS                           │
│                │   ◇ chip  ◇ chip  ◇ chip  ◇ chip             │
│                │                          [ Render this ]     │
│  Petr Koukal   │                                             │
└────────────────┴─────────────────────────────────────────────┘
```

Stage: `max-w-[720px]`, centred in the remaining space, 64px padding (32px below `md`). Every phase renders the same header structure — mono eyebrow → Gambarino title → hairline rule → content.

Below `md`, the rail flattens into a horizontal step strip above the stage.

### 5.2 The diamond as system spine

`components/diamond.tsx` currently renders an always-animating 8-pixel chase. It grows a `variant` prop and becomes the logo mark, the step bullet, and the spinner — one shape, three renders, four meanings.

The silhouette is eight 4×4 pixels forming a ring on a 20×20 grid. The variants differ in **which pixels draw**, so state is legible from shape alone and does not rely on colour:

| `variant` | Renders | Animation |
|---|---|---|
| `outline` | the 4 cardinal pixels only (top, right, bottom, left) — a sparse diamond | none |
| `solid` | all 8 pixels | none |
| `spin` | all 8 pixels | the existing 0.8s staggered opacity chase |

Colour comes from `currentColor`, so callers set it with a text utility.

| Step state | `variant` | Colour |
|---|---|---|
| upcoming | `outline` | `--paper-4` |
| current, waiting on the user | `solid` | `--paper-1` |
| current, system working | `spin` | `--paper-1` |
| done | `solid` | `--paper-3` |
| current, errored | `solid` | `--destructive` |

Sparse → dense as steps complete. The wordmark uses `variant="solid"` at 20px in `--paper-1`, left of "Peter Imagine" set in Switzer 600.

Reduced-motion handling lives inside this component (§7).

### 5.3 Phase → panel mapping

The reducer and its phases are unchanged.

| Phase | Panel | Rail state |
|---|---|---|
| `idle` | `BriefPanel` | 01 solid, 02–03 outline |
| `rendering` | `BriefPanel` (loading) | 01 spin |
| `review` | `ReviewPanel` | 01 done, 02 solid |
| `modeling` | `BuildPanel` | 01–02 done, 03 spin |
| `complete` | `ModelPanel` | all done |
| `error` | `ErrorPanel` | step that failed: `solid` in `--destructive` |

`error` is a terminal phase in the reducer and does not record which step failed. The rail derives it: if `renderDataUri` is set the failure was in `03 MODEL`, otherwise `01 BRIEF`. No state shape changes.

---

## 6. Component work

### 6.1 Files changed

| File | Change |
|---|---|
| `app/globals.css` | Rewritten — two-layer tokens, dark-only, explicit radius chain, shadow tokens, type scale |
| `app/layout.tsx` | Three fonts, new metadata, remove `dark` class |
| `app/fonts/` | **New** — 4 vendored woff2 |
| `app/page.tsx` | Reduced to pure orchestration; error UI extracted; renders `AppShell` |
| `components/ui/button.tsx` | Physical shadow recipe as CVA variants; sizes to `h-8/9/10`. Public API unchanged |
| `components/ui/*.tsx` (12 others) | Inherit tokens automatically. Targeted edits only where radius or height is hardcoded |
| `components/diamond.tsx` | `variant` prop + reduced-motion |
| `config/presets.ts` | New content (§8.1) |
| `config/rules.ts` | Reworded message (§8) |
| `package.json` | `+ border-beam@^1.3.0` |

### 6.2 Files created

| File | Purpose |
|---|---|
| `components/app-shell.tsx` | Rail + stage frame, stage header |
| `components/step-rail.tsx` | Wordmark, three steps, attribution |
| `components/beam.tsx` | The only importer of `border-beam` |
| `components/image-drop.tsx` | Dropzone, extracted from `prompt-form.tsx` |
| `components/panels/brief-panel.tsx` | ← `prompt-form.tsx` |
| `components/panels/review-panel.tsx` | ← `render-preview.tsx` |
| `components/panels/build-panel.tsx` | ← `generation-status.tsx` |
| `components/panels/model-panel.tsx` | ← `model-result.tsx` |
| `components/panels/error-panel.tsx` | ← inline block in `page.tsx` |

### 6.3 Files deleted

`prompt-form.tsx`, `render-preview.tsx`, `generation-status.tsx`, `model-result.tsx` — superseded by `components/panels/*`.

### 6.4 Untouched

`app/actions/generate-render.ts`, `app/actions/generate-model.ts`, `types/generator.ts`, `lib/utils.ts`, `lib/prompt-scan-rules.ts`, and the internals of `components/model-viewer/model-viewer.tsx` (its container is restyled; the dynamic-import logic is not touched).

### 6.5 Structural improvements taken on the way

Two existing problems are fixed because this work touches the same code:

- `page.tsx` holds the error UI inline and threads 10 props into `PromptForm`. Extracting `ErrorPanel` and grouping the brief props returns `page.tsx` to being just a state machine.
- `prompt-form.tsx` is 200 lines doing four jobs: tab state, file upload, presets, and the warning dialog. The dropzone moves to `image-drop.tsx`.

No unrelated refactoring.

### 6.6 `components/beam.tsx`

The single chokepoint for `border-beam`, which exists so the colour rule is structural rather than remembered. `"use client"`.

Pins `theme="dark"`, `colorVariant="colorful"`, `strength={0.65}` — light, not paint. Exposes exactly two props, `variant` and `active`:

| `variant` | Library props |
|---|---|
| `line` | `size="line"` |
| `pulse` | `size="pulse-inner"` |
| `flash` | `size="md"` (the rotate preset), `duration={2}` |

Reads `prefers-reduced-motion` and forces `active={false}` when set. No other prop from the library's 17 is exposed — anything else needed later gets added here deliberately.

`border-beam@1.3.0` — MIT, zero runtime dependencies, `react >=18` peer (satisfied by React 19.2.3).

---

## 7. Motion

### 7.1 The beam rule

**A beam means the system is working.** Three sanctioned appearances, and no others:

| Trigger | Variant | Target |
|---|---|---|
| `phase === "rendering"` | `line` | brief card |
| `phase === "modeling"` | `pulse` | build stage, animated diamond centred inside |
| transition into `complete` | `flash` | model stage — one cycle, then goes quiet permanently |

**Never** on: buttons at rest, cards at rest, the rail, or input focus.

The `flash` mechanic, concretely: `ModelPanel` holds local `beamActive` state initialised to `true`, and an effect sets it to `false` after 2000ms (matching `flash`'s `duration={2}`). The library fades the beam out and stops animating. Remounting the panel is the only way to see it again — which is correct, since it marks the arrival.

**Amended 2026-07-27, during planning.** This section first specified unmounting the beam via the library's `onDeactivate` callback. That is wrong: removing the `Beam` wrapper changes the tree position of `ModelViewer`, so React unmounts and remounts it, re-downloading and re-initialising the `.glb` two seconds after it appeared. The wrapper therefore stays mounted for the panel's whole life and only `active` toggles. Visually identical, and the model is not reloaded.

### 7.2 Everything else

- Phase transitions: 180ms, opacity + 4px rise, `cubic-bezier(0.2, 0, 0, 1)`. No scale, no bounce.
- Buttons: 120ms on fill and shadow; the press translate is instant.
- Diamond `spin`: the existing 0.8s eight-step chase, unchanged.

### 7.3 Reduced motion

Under `prefers-reduced-motion: reduce`:

- All beams `active={false}`
- Diamond `spin` becomes a 1.6s collective opacity pulse on all eight pixels rather than the chase — still communicates activity, no chasing movement
- Phase transitions drop to opacity only

---

## 8. Copy

Full rewrite. Editorial voice: second person, no exclamation marks, no "AI magic" language.

| Where | Now | New |
|---|---|---|
| Page title | 3D Model Generator | **Peter Imagine** |
| Meta description | Generate 3D models from text prompts using AI | Turn a description into a 3D model you can hand to a creative team. |
| Rail steps | — | `01 BRIEF` · `02 REVIEW` · `03 MODEL` |
| Step 1 title | Generate 3D Model | Write the brief |
| Mode tabs | Prompt / Image | Write / Upload |
| Prompt label | Prompt | Describe the object |
| Placeholder | Describe the object you want to generate… | A brushed aluminium desk lamp, matte black shade, soft studio light |
| Presets label | — | `STARTING POINTS` |
| Submit | Generate render | **Render this** / Rendering… |
| Upload submit | Convert to 3D | Build the model |
| Dropzone | Click to upload or drag & drop | Drop an image, or click to choose |
| Dropzone sub | PNG, JPG, WebP supported | `PNG · JPG · WEBP` |
| Step 2 title | Review Render / Review Image | Does this look right? |
| Accept | Accept — Generate 3D | **Yes — build it** |
| Deny | Deny | No — try again |
| Revision label | Revision notes | What should change? |
| Revision placeholder | What would you like changed in the next render? | Lower the shade, warmer metal… |
| Download render (icon) | Download render | Download image |
| Step 3 loading | Generating 3D model… | Building the model |
| Step 3 loading sub | This may take up to 2 minutes | Usually a minute or two. |
| Step 3 title | 3D Model | Your model |
| Downloads | Download render / Download model (.glb) | Download image / **Download .glb** |
| Download caption | — | `SEND THE .GLB TO YOUR TEAM` |
| Reset | Start over | New brief |
| Error title | Something went wrong | That didn't work. |
| Error buttons | Back to review / Start over | Back to review / Start again |
| Warning title | Review your prompt | One thing first |
| Warning buttons | Go back / Proceed anyway | Let me edit / Do it anyway |
| Text-rule message | The model generator cannot generate text on models, you will end up with a weird thing that looks it should be text but is not. | Text on models doesn't survive the 3D step — you'll get shapes that look like letters but aren't. |

Strings live inline in their components. No `config/copy.ts` — single locale, and indirection would cost readability for no gain.

`SEND THE .GLB TO YOUR TEAM` is the one string that gestures at functionality which does not exist. It is accurate as written (the user downloads and sends it themselves) and the user confirmed it, on the basis that more will be built here later.

### 8.1 Presets

Replaced. The current set (`Toy car`, `Gold Donut`, `Egg`, `Cat`) reads as test fixtures. The new set teaches material + finish + lighting language, which is what actually produces good Trellis input, and each is a single object — which is what the pipeline handles well.

| Name | Prompt |
|---|---|
| Desk lamp | A brushed aluminium desk lamp with a matte black shade, soft studio lighting |
| Ceramic vase | A hand-thrown ceramic vase with a crackled celadon glaze, neutral background |
| Armchair | A mid-century leather armchair, tan patina, walnut legs |
| Running shoe | A minimal running shoe in off-white knit with a translucent sole |

---

## 9. Verification

The repo has no test framework, and adding one for a visual redesign would not earn its keep. Verification is therefore mechanical checks plus a deliberate visual pass.

**Mechanical**

1. `npx tsc --noEmit` — must be clean. This is the authoritative check; `npm run build` has ~2142 pre-existing Turbopack errors inside Next.js internals that are unrelated to this code.
2. `npm run lint` — no new violations.
3. Grep guard: `border-beam` is imported in exactly one file (`components/beam.tsx`).
4. Grep guard: no `rounded-full`, no `bg-gradient`, no `from-`/`via-`/`to-` colour-stop utilities outside `beam.tsx`.

**Visual** — run `npm run dev` and confirm each of the six states renders correctly: `idle`, `rendering` (line beam), `review`, `modeling` (pulse beam + spinning diamond), `complete` (flash then quiet), `error`.

**Accessibility**

5. Keyboard pass: every control reachable, focus ring visible on `--ink-0`, `--ink-1`, and `--ink-2`.
6. Contrast: values in §3.3 are computed, not estimated. Re-verify only if a lightness changes.
7. Reduced-motion pass with the OS setting enabled: no beams, diamond pulses rather than chases.

**Responsive** — confirm the rail collapses to a horizontal strip below `md` and the stage stays readable at 375px.

---

## 10. Risks

| Risk | Mitigation |
|---|---|
| Fontshare hashes rotate, vendored fetch fails | Derive URLs from the API at setup time (§4.1) rather than hardcoding; files are committed, so this only affects initial setup |
| Gambarino's thin strokes get fragile at small sizes on near-black | Gambarino is restricted to `display-md` and larger (≥1.375rem). Never used below that |
| `border-beam` renders a wrapper element that could disturb layout | It wraps children in a container; `borderRadius` is auto-detected but can be pinned. Verify the brief card and model stage do not shift when a beam activates |
| Opening the density scale breaks a `ui/` component that assumed `h-7` | Caught by the visual pass across all six states; `ui/` components are edited only where they hardcode dimensions |
| `#121212` cards on `#070707` is only 1.08:1 of separation | Intentional — separation comes from the hairline border and the `--shadow-card` inset top light, not from fill contrast. Verify cards read as distinct surfaces before signing off |
