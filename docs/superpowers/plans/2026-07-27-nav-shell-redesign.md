# Nav Shell Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put `/dashboard`, `/people` and `/projects/[id]` behind the same sticky rail + stage header that `/new` already uses, move People off the dashboard onto its own admin-only route, and give `/new` a back link that cannot silently discard an in-flight generation.

**Architecture:** `components/step-rail.tsx` currently fuses reusable chrome with step-state logic. Split the chrome into `RailFrame` (three slots: `back`, `children`, `footer`) and build a second consumer, `NavRail`, beside the existing `StepRail`. The header block inside `AppShell` becomes `StageHeader`, consumed by both `/new` and every shell page — so the pages match by construction, not by copied markup. Signed-in pages that want the nav rail move into a parenthesised `(shell)` route group, which changes no URLs.

**Tech Stack:** Next.js 16.1.6 (App Router, React 19 server components), TypeScript, Tailwind v4, Radix/shadcn primitives, lucide-react icons, vitest 4 (node environment, pure-logic tests only).

**Spec:** `docs/superpowers/specs/2026-07-27-nav-shell-redesign-design.md`

## Global Constraints

- **No URL changes.** The `(shell)` group is parenthesised; route groups in parentheses do not appear in the URL.
- **Design-rule guard.** `npm run check:design` bans gradients, `rounded-full`, and hardcoded colour literals (`#hex`, `rgb()`, `hsl()`) anywhere outside `app/globals.css`. It also flags any class matching `from-*` / `via-*` / `to-*` with a colour-ish token outside `components/beam.tsx`. Use only the token utilities: `bg-ink-0..4`, `text-paper-1..4`, `border-line-subtle|line|line-strong`.
- **Motion budget.** 180ms, `cubic-bezier(0.2, 0, 0, 1)`, opacity plus a 4px rise. No scale, no bounce. Every new transition carries `motion-reduce:transition-none`.
- **Type scale.** Eyebrows are `font-mono text-label uppercase text-paper-3`. Page titles are `font-display text-display-lg text-paper-1`. Gambarino (`font-display`) is never used below `text-display-md`.
- **Radius.** Max 12px. `--radius` is 4px; use `rounded-lg` (4px) for cards as the existing code does.
- **Contrast.** `text-paper-3` may sit only on `bg-ink-0`, `bg-ink-1`, `bg-ink-2` — never on `bg-ink-3` or `bg-ink-4`. `text-destructive` may sit only on `bg-ink-0` or `bg-ink-1`.
- **`npm run build` is NOT a gate.** It carries 2142 pre-existing Turbopack errors inside Next internals, unrelated to this work. Use `npx tsc --noEmit`.
- **Commit style.** Lowercase `type: subject`, e.g. `feat: add nav rail`. End every commit message with:
  ```
  Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  ```
- **Existing conventions.** Components use a named `function Foo()` declaration with a trailing `export { Foo }`, not `export default`. Server components are the default; add `"use client"` only when hooks or event handlers require it.

---

### Task 1: Navigation rules module

The two decision rules this redesign introduces — which nav item is lit, and which generator phases must confirm before navigating away — are extracted into `lib/nav.ts` so vitest can cover them. Written inline in JSX they would be untestable.

**Files:**
- Create: `lib/nav.ts`
- Test: `tests/nav.test.ts`

**Interfaces:**
- Consumes: `GeneratorPhase` from `types/generator.ts` — the union `"idle" | "rendering" | "review" | "modeling" | "complete" | "error"`.
- Produces:
  - `isNavActive(pathname: string, href: string): boolean`
  - `needsLeaveConfirm(phase: GeneratorPhase): boolean`

- [ ] **Step 1: Write the failing test**

Create `tests/nav.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { isNavActive, needsLeaveConfirm } from "../lib/nav";

describe("isNavActive", () => {
  it("matches the exact path", () => {
    expect(isNavActive("/dashboard", "/dashboard")).toBe(true);
  });

  it("matches a nested path under the href", () => {
    expect(isNavActive("/projects/abc123", "/projects")).toBe(true);
  });

  it("does not match a sibling that merely shares a prefix", () => {
    expect(isNavActive("/peoplezone", "/people")).toBe(false);
  });

  it("does not match an unrelated path", () => {
    expect(isNavActive("/people", "/dashboard")).toBe(false);
  });

  it("ignores a trailing slash on the pathname", () => {
    expect(isNavActive("/dashboard/", "/dashboard")).toBe(true);
  });
});

describe("needsLeaveConfirm", () => {
  it("confirms while a render is in flight", () => {
    expect(needsLeaveConfirm("rendering")).toBe(true);
  });

  it("confirms while a model is building", () => {
    expect(needsLeaveConfirm("modeling")).toBe(true);
  });

  it("does not confirm when idle", () => {
    expect(needsLeaveConfirm("idle")).toBe(false);
  });

  it("does not confirm at review, complete or error", () => {
    expect(needsLeaveConfirm("review")).toBe(false);
    expect(needsLeaveConfirm("complete")).toBe(false);
    expect(needsLeaveConfirm("error")).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/nav.test.ts`
Expected: FAIL — `Failed to resolve import "../lib/nav"`.

- [ ] **Step 3: Write the implementation**

Create `lib/nav.ts`:

```ts
import type { GeneratorPhase } from "@/types/generator";

/**
 * A nav item is lit for its own route and anything nested beneath it, so
 * `/projects/[id]` keeps PROJECTS lit. The trailing-slash guard is what stops
 * `/peoplezone` from lighting `/people` — a bare `startsWith` would match it.
 */
export function isNavActive(pathname: string, href: string): boolean {
  const normalised = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return normalised === href || normalised.startsWith(`${href}/`);
}

/**
 * Leaving during these two phases abandons work the user cannot recover:
 * nothing is persisted until the model finishes and `saveProjectAction` runs.
 */
const IN_FLIGHT_PHASES: ReadonlySet<GeneratorPhase> = new Set(["rendering", "modeling"]);

export function needsLeaveConfirm(phase: GeneratorPhase): boolean {
  return IN_FLIGHT_PHASES.has(phase);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/nav.test.ts`
Expected: PASS — 9 tests.

- [ ] **Step 5: Run the full suite and typecheck**

Run: `npm run test && npx tsc --noEmit`
Expected: all suites green, no TypeScript output.

- [ ] **Step 6: Commit**

```bash
git add lib/nav.ts tests/nav.test.ts
git commit -m "feat: navigation rules module with active-path and leave-guard predicates

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 2: The `pair` glyph

`components/diamond.tsx` documents in prose that each rail entry owns one silhouette so no two collide. `pair` is added for PEOPLE rather than reusing `frame` from `02 REVIEW`, and the invariant becomes a test instead of a comment.

The pixel table moves to `lib/glyphs.ts` first. `vitest.config.ts` runs `environment: "node"` and every existing suite imports from `lib/`; pulling a `.tsx` file into that run drags the JSX transform in for what is pure data. The move keeps the test honest and the data reusable.

**Files:**
- Create: `lib/glyphs.ts` — the `Pixel` type, `DiamondGlyph`, and the `GLYPHS` table including new `pair`
- Modify: `components/diamond.tsx` — import from `lib/glyphs.ts`, re-export `DiamondGlyph`
- Test: `tests/glyphs.test.ts`

**Interfaces:**
- Produces, from `lib/glyphs.ts`:
  - `type Pixel = { x: number; y: number; sparse: boolean }`
  - `type DiamondGlyph = "diamond" | "frame" | "gem" | "pair"`
  - `const GLYPHS: Record<DiamondGlyph, Pixel[]>`
- `components/diamond.tsx` keeps re-exporting `DiamondGlyph` and `DiamondVariant`, so every existing import site (`components/step-rail.tsx`) is untouched.

- [ ] **Step 1: Write the failing test**

Create `tests/glyphs.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { GLYPHS, type Pixel } from "../lib/glyphs";

/** A stable, order-independent fingerprint of a pixel set. */
function silhouette(pixels: Pixel[]): string {
  return pixels.map((p) => `${p.x},${p.y}`).sort().join(" ");
}

const names = Object.keys(GLYPHS) as (keyof typeof GLYPHS)[];

describe("glyph silhouettes", () => {
  it("includes a dedicated glyph for People", () => {
    expect(names).toContain("pair");
  });

  it("gives every glyph a unique solid silhouette", () => {
    const seen = new Map<string, string>();
    for (const name of names) {
      const key = silhouette(GLYPHS[name]);
      expect(seen.get(key), `${name} collides with ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  it("gives every glyph a unique outline silhouette", () => {
    const seen = new Map<string, string>();
    for (const name of names) {
      const key = silhouette(GLYPHS[name].filter((p) => p.sparse));
      expect(seen.get(key), `${name} collides with ${seen.get(key)}`).toBeUndefined();
      seen.set(key, name);
    }
  });

  it("never lets one outline be a subset of another", () => {
    for (const a of names) {
      const outlineA = new Set(GLYPHS[a].filter((p) => p.sparse).map((p) => `${p.x},${p.y}`));
      for (const b of names) {
        if (a === b) continue;
        const outlineB = GLYPHS[b].filter((p) => p.sparse).map((p) => `${p.x},${p.y}`);
        const isSubset = outlineB.every((k) => outlineA.has(k));
        expect(isSubset, `${b} outline is a subset of ${a} outline`).toBe(false);
      }
    }
  });

  it("keeps every pixel on the 4px grid inside the 20x20 box", () => {
    for (const name of names) {
      for (const pixel of GLYPHS[name]) {
        expect(pixel.x % 4, `${name} x off-grid`).toBe(0);
        expect(pixel.y % 4, `${name} y off-grid`).toBe(0);
        expect(pixel.x).toBeGreaterThanOrEqual(0);
        expect(pixel.x).toBeLessThanOrEqual(16);
        expect(pixel.y).toBeGreaterThanOrEqual(0);
        expect(pixel.y).toBeLessThanOrEqual(16);
      }
    }
  });

  it("gives every glyph at least one outline pixel", () => {
    for (const name of names) {
      expect(GLYPHS[name].some((p) => p.sparse), `${name} has no sparse pixels`).toBe(true);
    }
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/glyphs.test.ts`
Expected: FAIL — `Failed to resolve import "../lib/glyphs"`.

- [ ] **Step 3: Create `lib/glyphs.ts`**

Move the `Pixel` type, the `DiamondGlyph` union and the whole `GLYPHS` table out of `components/diamond.tsx` verbatim, and add `pair`:

```ts
export type DiamondGlyph = "diamond" | "frame" | "gem" | "pair";

/**
 * A 4×4 pixel on the 20×20 grid. `sparse` marks the pixels the `outline`
 * state keeps, so an upcoming step is legible by shape alone rather than
 * by telling two greys apart.
 */
export type Pixel = { x: number; y: number; sparse: boolean };

/**
 * One pixel language. The three generator glyphs read as a progression:
 * a hollow idea, then something framed and judged, then a solid object.
 * No two glyphs may share a silhouette in either the solid or the sparse
 * set — `tests/glyphs.test.ts` enforces that.
 */
export const GLYPHS: Record<DiamondGlyph, Pixel[]> = {
  // 01 BRIEF — a hollow ring, clockwise from top. Also the wordmark and spinner.
  diamond: [
    { x: 8, y: 0, sparse: true },
    { x: 12, y: 4, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 12, y: 12, sparse: false },
    { x: 8, y: 16, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 0, y: 8, sparse: true },
    { x: 4, y: 4, sparse: false },
  ],
  // 02 REVIEW — crop marks around a focus point.
  frame: [
    { x: 0, y: 0, sparse: true },
    { x: 16, y: 0, sparse: true },
    { x: 8, y: 8, sparse: false },
    { x: 16, y: 16, sparse: true },
    { x: 0, y: 16, sparse: true },
  ],
  // 03 MODEL — a filled volume. The object finally exists.
  gem: [
    { x: 8, y: 0, sparse: true },
    { x: 4, y: 4, sparse: false },
    { x: 8, y: 4, sparse: false },
    { x: 12, y: 4, sparse: false },
    { x: 0, y: 8, sparse: true },
    { x: 4, y: 8, sparse: false },
    { x: 8, y: 8, sparse: true },
    { x: 12, y: 8, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 8, y: 12, sparse: false },
    { x: 12, y: 12, sparse: false },
    { x: 8, y: 16, sparse: true },
  ],
  // PEOPLE — two rings sharing a centre. The only glyph with two lobes, and
  // the only one that does not span the full box: it reads as a pair, not an
  // object. Outline keeps the four shoulders, which no other outline uses.
  pair: [
    { x: 4, y: 4, sparse: true },
    { x: 12, y: 4, sparse: true },
    { x: 0, y: 8, sparse: true },
    { x: 8, y: 8, sparse: false },
    { x: 16, y: 8, sparse: true },
    { x: 4, y: 12, sparse: false },
    { x: 12, y: 12, sparse: false },
  ],
};
```

- [ ] **Step 4: Point `components/diamond.tsx` at it**

Delete the `Pixel` type, the `DiamondGlyph` type and the `GLYPHS` const from `components/diamond.tsx`. Add at the top:

```ts
import { GLYPHS, type DiamondGlyph } from "@/lib/glyphs";
```

Leave `DiamondVariant`, `CHASE_SECONDS` and the whole `Diamond` function body exactly as they are. Change the final export line to re-export the type, so existing import sites keep working:

```ts
export { Diamond };
export type { DiamondVariant, DiamondGlyph };
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run tests/glyphs.test.ts`
Expected: PASS — 6 tests.

If the subset assertion fails, the outline sets have drifted; do not weaken the test — adjust `pair`'s `sparse` flags.

- [ ] **Step 6: Typecheck, lint and design guard**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: no TypeScript output, no lint errors, `✓ design rules pass`, all suites green.

`components/step-rail.tsx` imports `DiamondGlyph` from `@/components/diamond` — the re-export in Step 4 is what keeps that resolving. If `tsc` complains there, the re-export line is wrong.

- [ ] **Step 7: Commit**

```bash
git add lib/glyphs.ts components/diamond.tsx tests/glyphs.test.ts
git commit -m "feat: pair glyph for People, with a test guarding silhouette uniqueness

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 3: Extract `RailFrame` and `StageHeader`

Pure refactor. `/new` must look and behave exactly as it does now when this task lands — that is the check.

**Files:**
- Create: `components/rail/rail-frame.tsx`
- Create: `components/stage-header.tsx`
- Modify: `components/step-rail.tsx` — render through `RailFrame`
- Modify: `components/app-shell.tsx` — render through `StageHeader`

**Interfaces:**
- Produces:
  - `RailFrame(props: { children: React.ReactNode; back?: React.ReactNode; footer?: React.ReactNode })`
  - `StageHeader(props: { eyebrow: string; title: React.ReactNode; action?: React.ReactNode })`

- [ ] **Step 1: Create `RailFrame`**

Create `components/rail/rail-frame.tsx`. The classes are lifted verbatim from the current `StepRail` `<nav>` so `/new` does not shift by a pixel:

```tsx
import Link from "next/link";
import { Diamond } from "@/components/diamond";

/**
 * The rail chrome, with no opinion about what fills it. Two consumers:
 * StepRail (generator progress, uses `back`) and NavRail (site nav, uses
 * `footer`). Below md it is a horizontal bar; at md and up a sticky column.
 */
function RailFrame({
  children,
  back,
  footer,
}: {
  children: React.ReactNode;
  back?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 items-center gap-8 border-b border-line-subtle bg-ink-0 px-8 py-6 md:sticky md:top-0 md:h-screen md:w-60 md:flex-col md:items-stretch md:justify-between md:gap-0 md:border-r md:border-b-0 md:px-8 md:py-8"
    >
      {/*
        The wordmark is deliberately NOT a link. On /new it would be an
        unguarded route out that bypasses LeaveGuard entirely — one click and
        an in-flight generation is gone with no confirmation. The `back` slot
        is the only way out of that route.
      */}
      <div className="flex shrink-0 flex-col gap-4 md:mb-16">
        <div className="flex items-center gap-2.5">
          <Diamond variant="solid" className="size-5 shrink-0 text-paper-1" />
          <span className="text-body font-semibold leading-tight text-paper-1">Peter Imagine</span>
        </div>
        {back}
      </div>

      <div className="flex flex-1 items-center md:flex-col md:items-stretch md:justify-start">
        {children}
      </div>

      <div className="flex shrink-0 flex-col gap-6 md:gap-4">
        {footer}
        <p className="hidden font-mono text-label uppercase text-paper-3 md:block">
          <Link href="https://peterkoukal.com" className="transition-colors hover:text-paper-1">
            Petr Koukal
          </Link>
        </p>
      </div>
    </nav>
  );
}

export { RailFrame };
```

- [ ] **Step 2: Create `StageHeader`**

Create `components/stage-header.tsx`. The three inner elements are lifted verbatim from `AppShell`'s current `<header>`:

```tsx
/**
 * The opening block of every stage: mono eyebrow, display title, hairline.
 * One component rather than copied markup — this is what keeps /new and the
 * dashboard visually identical.
 */
function StageHeader({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      <p className="mb-4 font-mono text-label uppercase text-paper-3">{eyebrow}</p>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-display text-display-lg text-paper-1">{title}</h1>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <hr className="mt-8 border-line-subtle" />
    </header>
  );
}

export { StageHeader };
```

Note: `title` is a `ReactNode` so Task 7 can pass a `RenameDialog`-wrapped button into it.

- [ ] **Step 3: Point `StepRail` at `RailFrame`**

In `components/step-rail.tsx`, leave `STEPS`, `StepId`, `StepState`, `PHASE_STEP`, `WORKING_PHASES`, `stepStates` and `STATE_STYLE` untouched. Replace only the returned JSX:

```tsx
function StepRail({ phase, hasRender }: { phase: GeneratorPhase; hasRender: boolean }) {
  const states = stepStates(phase, hasRender);

  return (
    <RailFrame>
      <ol
        aria-label="Progress"
        className="flex items-center gap-6 md:flex-1 md:flex-col md:items-start md:gap-4"
      >
        {STEPS.map((step) => {
          const style = STATE_STYLE[states[step.id]];
          return (
            <li key={step.id} className="flex items-center gap-2.5">
              <Diamond variant={style.variant} glyph={step.glyph} className={`size-3 shrink-0 ${style.diamond}`} />
              <span className={`font-mono text-label uppercase ${style.text}`}>{step.label}</span>
            </li>
          );
        })}
      </ol>
    </RailFrame>
  );
}
```

Update imports: drop `Link` (now owned by `RailFrame`), add `import { RailFrame } from "@/components/rail/rail-frame";`. Keep the `Diamond`, `DiamondGlyph`, `DiamondVariant` and `GeneratorPhase` imports.

The `aria-label="Progress"` moves from the `<nav>` onto the `<ol>` — `RailFrame` labels itself `"Main"`, and the progress list keeps its own accessible name.

- [ ] **Step 4: Point `AppShell` at `StageHeader`**

In `components/app-shell.tsx`, keep `HEADINGS` and `STAGE_KEY` exactly as they are. Replace the `<header>` block:

```tsx
      <main className="flex flex-1 items-start justify-center px-6 py-10 md:px-16 md:py-16">
        <div className="w-full max-w-[720px]">
          <StageHeader eyebrow={eyebrow} title={title} />

          <div key={STAGE_KEY[phase]} className="phase-enter">
            {children}
          </div>
        </div>
      </main>
```

Add `import { StageHeader } from "@/components/stage-header";`.

- [ ] **Step 5: Verify `/new` is unchanged**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean.

Then run `npm run dev` and open `/new`. Confirm against the pre-change look:
- Rail is a sticky 240px column at desktop width, horizontal bar below 768px.
- Wordmark, three step rows, `Petr Koukal` credit all present and in the same positions.
- Eyebrow `01 BRIEF`, title `Write the brief`, hairline below.
- Submitting a prompt still advances the steps without the brief card remounting.

This task should produce **no visible change at all** on `/new`. Anything that moves is a regression in the extraction, not an improvement.

- [ ] **Step 6: Commit**

```bash
git add components/rail/rail-frame.tsx components/stage-header.tsx components/step-rail.tsx components/app-shell.tsx
git commit -m "refactor: extract RailFrame and StageHeader from the generator shell

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 4: `NavItem` and `NavRail`

**Files:**
- Create: `components/rail/nav-item.tsx`
- Create: `components/rail/nav-rail.tsx`

**Interfaces:**
- Consumes: `isNavActive` from `lib/nav.ts` (Task 1); `pair` glyph from `components/diamond.tsx` (Task 2); `RailFrame` from `components/rail/rail-frame.tsx` (Task 3).
- Produces:
  - `NavItem(props: { href: string; label: string; glyph: DiamondGlyph; active: boolean })`
  - `NavRail(props: { isAdmin: boolean })`

- [ ] **Step 1: Create `NavItem`**

Create `components/rail/nav-item.tsx`:

```tsx
import Link from "next/link";
import { Diamond, type DiamondGlyph } from "@/components/diamond";

/**
 * Active state cross-fades the outline and solid glyphs stacked on top of one
 * another. `outline` is a genuine sparse subset of `solid`, so the transition
 * reads as pixels filling in — and it needs no measurement, unlike a sliding
 * indicator bar.
 */
function NavItem({
  href,
  label,
  glyph,
  active,
}: {
  href: string;
  label: string;
  glyph: DiamondGlyph;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex items-center gap-2.5 py-1"
    >
      <span className="relative size-3 shrink-0">
        <Diamond
          variant="outline"
          glyph={glyph}
          className={`absolute inset-0 size-3 text-paper-3 transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${active ? "opacity-0" : "opacity-100"}`}
        />
        <Diamond
          variant="solid"
          glyph={glyph}
          className={`absolute inset-0 size-3 text-paper-1 transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${active ? "opacity-100" : "opacity-0"}`}
        />
      </span>
      <span
        className={`font-mono text-label uppercase transition-colors duration-150 motion-reduce:transition-none ${
          active ? "text-paper-1" : "text-paper-3 group-hover:text-paper-1"
        }`}
      >
        {label}
      </span>
    </Link>
  );
}

export { NavItem };
```

- [ ] **Step 2: Create `NavRail`**

Create `components/rail/nav-rail.tsx`:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { isNavActive } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import { RailFrame } from "@/components/rail/rail-frame";
import { NavItem } from "@/components/rail/nav-item";
import type { DiamondGlyph } from "@/components/diamond";

const ITEMS: { href: string; label: string; glyph: DiamondGlyph; adminOnly: boolean }[] = [
  { href: "/dashboard", label: "Projects", glyph: "diamond", adminOnly: false },
  { href: "/people", label: "People", glyph: "pair", adminOnly: true },
];

function NavRail({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const visible = ITEMS.filter((item) => isAdmin || !item.adminOnly);

  return (
    <RailFrame
      footer={
        <Button asChild>
          <Link href="/new">
            <Plus />
            New
          </Link>
        </Button>
      }
    >
      <ul className="flex items-center gap-6 md:w-full md:flex-col md:items-stretch md:gap-3">
        {visible.map((item) => (
          <li key={item.href}>
            <NavItem
              href={item.href}
              label={item.label}
              glyph={item.glyph}
              active={isNavActive(pathname, item.href)}
            />
          </li>
        ))}
      </ul>
    </RailFrame>
  );
}

export { NavRail };
```

`PROJECTS` points at `/dashboard`, so `isNavActive` cannot light it from `/projects/[id]` by path alone. Task 5 handles that.

- [ ] **Step 3: Typecheck and guards**

Run: `npx tsc --noEmit && npm run lint && npm run check:design`
Expected: all clean. Nothing renders `NavRail` yet, which is fine.

- [ ] **Step 4: Commit**

```bash
git add components/rail/nav-item.tsx components/rail/nav-rail.tsx
git commit -m "feat: nav rail with cross-fading glyph active state

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 5: `(shell)` route group and the redesigned dashboard

**Files:**
- Create: `app/(app)/(shell)/layout.tsx`
- Move: `app/(app)/dashboard/page.tsx` → `app/(app)/(shell)/dashboard/page.tsx`, rewritten
- Modify: `components/rail/nav-rail.tsx` — teach `PROJECTS` about `/projects`

**Interfaces:**
- Consumes: `NavRail` (Task 4), `StageHeader` (Task 3), `requireSession` from `lib/session.ts`, `ProjectCard` / `ProjectCardData` from `components/dashboard/project-card.tsx`.

- [ ] **Step 1: Widen `PROJECTS` to cover project detail**

`/projects/[id]` must keep `PROJECTS` lit, but its href is `/dashboard`. Add a second matcher. In `components/rail/nav-rail.tsx`, change the `ITEMS` type and entries:

```tsx
const ITEMS: {
  href: string;
  label: string;
  glyph: DiamondGlyph;
  adminOnly: boolean;
  /** Extra prefixes that also light this item, for routes that live elsewhere. */
  alsoMatches?: string[];
}[] = [
  { href: "/dashboard", label: "Projects", glyph: "diamond", adminOnly: false, alsoMatches: ["/projects"] },
  { href: "/people", label: "People", glyph: "pair", adminOnly: true },
];
```

and change the `active` prop:

```tsx
              active={
                isNavActive(pathname, item.href) ||
                (item.alsoMatches ?? []).some((prefix) => isNavActive(pathname, prefix))
              }
```

- [ ] **Step 2: Create the shell layout**

Create `app/(app)/(shell)/layout.tsx`:

```tsx
import { requireSession } from "@/lib/session";
import { NavRail } from "@/components/rail/nav-rail";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <NavRail isAdmin={session.user.role === "admin"} />
      <main className="flex-1 px-6 py-10 md:px-16 md:py-16">
        <div className="mx-auto w-full max-w-[1100px]">{children}</div>
      </main>
    </div>
  );
}
```

- [ ] **Step 3: Move and rewrite the dashboard**

```bash
mkdir -p "app/(app)/(shell)/dashboard"
git mv "app/(app)/dashboard/page.tsx" "app/(app)/(shell)/dashboard/page.tsx"
rmdir "app/(app)/dashboard"
```

Replace the contents of `app/(app)/(shell)/dashboard/page.tsx`:

```tsx
import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import { StageHeader } from "@/components/stage-header";
import { ProjectCard, type ProjectCardData } from "@/components/dashboard/project-card";

export const metadata = { title: "Dashboard — Peter Imagine" };

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function DashboardPage() {
  await requireSession();

  const projects = await prisma.project.findMany({
    orderBy: { createdAt: "desc" },
    include: { share: { select: { enabled: true } } },
  });

  const cards: ProjectCardData[] = projects.map((p) => ({
    id: p.id,
    title: p.title,
    createdAt: formatDate(p.createdAt),
    renderAssetId: p.renderAssetId,
    shareEnabled: p.share?.enabled ?? false,
  }));

  return (
    <>
      <StageHeader
        eyebrow={`Projects · ${cards.length}`}
        title="Everything you've made"
      />

      {cards.length === 0 ? (
        <div className="phase-enter flex flex-col items-center gap-6 py-24 text-center">
          <Diamond variant="outline" glyph="gem" className="size-10 text-paper-2" />
          <div>
            <p className="text-body text-paper-1">Nothing here yet.</p>
            <p className="mt-1 text-body-sm text-paper-2">Describe something, review the render, get a model.</p>
          </div>
          <Button size="lg" asChild>
            <Link href="/new">Start your first brief</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
        </div>
      )}
    </>
  );
}
```

The wordmark `<h1>`, the header `New` button, the `<hr>` and `<PeopleSection />` are all gone — the rail owns the wordmark and the `New` button, `StageHeader` owns the rule, and Task 6 owns People. `isAdmin` is no longer read here; the layout passes it to the rail.

Note: `components/dashboard/people-section.tsx` is still imported by nothing now but still exists — Task 6 deletes it. Between these two tasks the app compiles fine.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean.

Run `npm run dev` and check `/dashboard`:
- URL is still `/dashboard` — the `(shell)` group must not appear in it.
- Rail on the left, `PROJECTS` lit with a solid glyph, `PEOPLE` present only when signed in as admin.
- `+ New` button at the bottom of the rail, above `Petr Koukal`.
- Eyebrow reads `PROJECTS · n`, title `Everything you've made`.
- Cards still stagger in.
- Below 768px the rail is a horizontal bar with `+ New` on the right.

- [ ] **Step 5: Commit**

```bash
git add -A "app/(app)" components/rail/nav-rail.tsx
git commit -m "feat: shell route group and dashboard on the nav rail

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 6: People page

**Files:**
- Create: `app/(app)/(shell)/people/page.tsx`
- Move: `components/dashboard/person-row.tsx` → `components/people/person-row.tsx`
- Move: `components/dashboard/invite-dialog.tsx` → `components/people/invite-dialog.tsx`
- Delete: `components/dashboard/people-section.tsx`

**Interfaces:**
- Consumes: `StageHeader` (Task 3), `requireSession` from `lib/session.ts`.
- Produces: `PersonRow(props: { user: PersonData; index: number })` — note the added `index`, used by Task 9 for the stagger. `InviteDialog` and `TempPasswordReveal` keep their current signatures, only their import path changes.

- [ ] **Step 1: Move the components**

```bash
mkdir -p components/people
git mv components/dashboard/person-row.tsx components/people/person-row.tsx
git mv components/dashboard/invite-dialog.tsx components/people/invite-dialog.tsx
git rm components/dashboard/people-section.tsx
```

- [ ] **Step 2: Fix the moved imports**

In `components/people/person-row.tsx`, change:

```tsx
import { TempPasswordReveal } from "@/components/dashboard/invite-dialog";
```

to:

```tsx
import { TempPasswordReveal } from "@/components/people/invite-dialog";
```

Also add the `index` prop now, so Task 9 only has to add the class. Change the signature:

```tsx
function PersonRow({ user, index }: { user: PersonData; index: number }) {
```

and leave the body alone for now — `index` is unused until Task 9, which will trip lint. To avoid a red build between tasks, apply the stagger in the same edit; change the opening `<li>` to:

```tsx
    <li
      className="stagger-enter flex items-center gap-4 border-b border-line-subtle py-3"
      style={{ "--stagger-delay": `${Math.min(index, 12) * 40}ms` } as React.CSSProperties}
    >
```

`components/people/invite-dialog.tsx` has no imports that need changing.

- [ ] **Step 3: Create the People page**

Create `app/(app)/(shell)/people/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { StageHeader } from "@/components/stage-header";
import { InviteDialog } from "@/components/people/invite-dialog";
import { PersonRow } from "@/components/people/person-row";

export const metadata = { title: "People — Peter Imagine" };

export default async function PeoplePage() {
  const session = await requireSession();
  // 404 rather than a redirect: an admin-only surface should not be
  // discoverable by probing for a redirect.
  if (session.user.role !== "admin") notFound();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, banned: true, mustChangePassword: true },
  });

  return (
    <>
      <StageHeader
        eyebrow={`People · ${users.length}`}
        title="Who can sign in"
        action={
          <InviteDialog>
            <Button size="sm" variant="outline">
              <UserPlus />
              Invite
            </Button>
          </InviteDialog>
        }
      />

      <ul>
        {users.map((user, index) => (
          <PersonRow key={user.id} user={user} index={index} />
        ))}
      </ul>
    </>
  );
}
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean. If `tsc` reports an unresolved `@/components/dashboard/people-section` or `@/components/dashboard/invite-dialog`, grep for stragglers:

```bash
grep -rn "dashboard/people-section\|dashboard/invite-dialog\|dashboard/person-row" app components lib
```

Expected: no output.

Run `npm run dev`:
- `/people` as admin: rail shows `PEOPLE` lit, eyebrow `PEOPLE · n`, title `Who can sign in`, `Invite` button top-right, rows stagger in.
- Invite still returns a temp password and the copy button still works.
- Reset password on a collaborator row still opens the reveal dialog.
- `/people` signed in as a non-admin: Next's 404 page. `PEOPLE` is absent from that user's rail.
- `/dashboard` no longer shows a People section at the bottom.

- [ ] **Step 5: Commit**

```bash
git add -A app components
git commit -m "feat: People moves to its own admin-only route

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 7: Project detail on the shell

**Files:**
- Move: `app/(app)/projects/[id]/page.tsx` → `app/(app)/(shell)/projects/[id]/page.tsx`, header rewritten

**Interfaces:**
- Consumes: `StageHeader` (Task 3).

- [ ] **Step 1: Move the page**

```bash
mkdir -p "app/(app)/(shell)/projects/[id]"
git mv "app/(app)/projects/[id]/page.tsx" "app/(app)/(shell)/projects/[id]/page.tsx"
rmdir "app/(app)/projects/[id]" "app/(app)/projects"
```

- [ ] **Step 2: Rewrite the header**

In `app/(app)/(shell)/projects/[id]/page.tsx`, replace the imports and the `<main>` wrapper + `<header>` block. The whole file becomes:

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { StageHeader } from "@/components/stage-header";
import { ModelViewer } from "@/components/model-viewer/model-viewer";
import { NotesEditor } from "@/components/markdown/notes-editor";
import { SharePanel } from "@/components/share/share-panel";
import { RenameDialog } from "@/components/dashboard/rename-dialog";

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, include: { share: true } });
  if (!project) notFound();

  return (
    <>
      <StageHeader
        eyebrow={formatDate(project.createdAt)}
        title={
          <RenameDialog projectId={project.id} currentTitle={project.title}>
            <button type="button" className="text-left hover:underline" aria-label="Rename project">
              {project.title}
            </button>
          </RenameDialog>
        }
        action={
          <Button size="sm" variant="outline" asChild>
            <Link href={`/new?from=${project.id}`}>
              <RefreshCw />
              Re-generate
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_420px]">
        <div className="phase-enter flex flex-col gap-8">
          <NotesEditor projectId={project.id} initialNotes={project.notesMd} />
          <SharePanel
            projectId={project.id}
            share={
              project.share
                ? { token: project.share.token, enabled: project.share.enabled, hasPassword: project.share.passwordHash !== null }
                : null
            }
          />
        </div>

        <div className="phase-enter flex flex-col gap-8">
          <div>
            <p className="mb-3 font-mono text-label uppercase text-paper-3">Model</p>
            <div className="aspect-square w-full overflow-hidden rounded-lg border border-line bg-ink-4 shadow-stage">
              <ModelViewer src={`/api/assets/${project.modelAssetId}`} alt={project.title} className="h-full w-full" />
            </div>
          </div>
          <div>
            <p className="mb-3 font-mono text-label uppercase text-paper-3">Reference image</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/assets/${project.renderAssetId}`}
              alt={`Reference render for ${project.title}`}
              className="w-full rounded-lg border border-line"
            />
          </div>
        </div>
      </div>
    </>
  );
}
```

Changes from the original: `ArrowLeft` import and the `← Dashboard` button are gone (the rail replaces them); the `<main>` wrapper is gone (the shell layout provides it); the `<h1>` is gone — `StageHeader` supplies it, so the `RenameDialog` child is now a plain `<button>` inheriting the display type from the `<h1>` around it.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean.

Run `npm run dev` and open a project:
- URL is still `/projects/<id>`.
- `PROJECTS` in the rail is lit — this is what Task 5 Step 1's `alsoMatches` buys.
- Title renders in Gambarino at `display-lg` and still opens the rename dialog on click.
- Eyebrow shows the created date.
- No `← Dashboard` button.
- Notes editor, share panel, model viewer and reference image all still work.

- [ ] **Step 4: Commit**

```bash
git add -A "app/(app)"
git commit -m "feat: project detail on the shared shell

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 8: Leave guard on `/new`

**Files:**
- Create: `components/rail/leave-guard.tsx`
- Modify: `components/step-rail.tsx` — pass `LeaveGuard` into `RailFrame`'s `back` slot

**Interfaces:**
- Consumes: `needsLeaveConfirm` from `lib/nav.ts` (Task 1); `RailFrame`'s `back` slot (Task 3).
- Produces: `LeaveGuard(props: { phase: GeneratorPhase })`

- [ ] **Step 1: Create `LeaveGuard`**

Create `components/rail/leave-guard.tsx`:

```tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { needsLeaveConfirm } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { GeneratorPhase } from "@/types/generator";

const LABEL = (
  <>
    <ArrowLeft />
    Dashboard
  </>
);

/**
 * Both branches render an identical control, so the affordance never appears
 * to change state mid-generation — only what happens on click differs.
 */
function LeaveGuard({ phase }: { phase: GeneratorPhase }) {
  const router = useRouter();

  if (!needsLeaveConfirm(phase)) {
    return (
      <Button size="sm" variant="ghost" className="-ml-2 self-start" asChild>
        <Link href="/dashboard">{LABEL}</Link>
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="-ml-2 self-start">
          {LABEL}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave this generation?</AlertDialogTitle>
          <AlertDialogDescription>
            The render in progress won&apos;t be saved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction onClick={() => router.push("/dashboard")}>Leave</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { LeaveGuard };
```

- [ ] **Step 2: Wire it into `StepRail`**

`StepRail` already receives `phase`. In `components/step-rail.tsx`, add the import:

```tsx
import { LeaveGuard } from "@/components/rail/leave-guard";
```

and change the `RailFrame` opening tag:

```tsx
    <RailFrame back={<LeaveGuard phase={phase} />}>
```

`StepRail` is rendered by `AppShell`, which is imported by the `"use client"` `GeneratorClient`, so the client boundary is already in place.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean.

Run `npm run dev` and open `/new`:
- `← Dashboard` sits under the wordmark, above the step list.
- Click it while idle → navigates to `/dashboard` straight away.
- Enter a prompt, submit, and click it while `01 BRIEF` is spinning → dialog appears. `Stay` dismisses and the render continues. `Leave` goes to `/dashboard`.
- Accept a render so `03 MODEL` is building, click it → same dialog.
- On the review screen and on the completed-model screen → navigates straight away, no dialog.
- Below 768px the back button sits in the horizontal bar under the wordmark.

- [ ] **Step 4: Commit**

```bash
git add components/rail/leave-guard.tsx components/step-rail.tsx
git commit -m "feat: guarded back link so leaving /new mid-generation confirms first

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 9: Card motion pass

**Files:**
- Modify: `components/dashboard/project-card.tsx`

**Interfaces:**
- No signature changes. `ProjectCardData` and the `index` prop stay as they are.

- [ ] **Step 1: Add the hover lift**

In `components/dashboard/project-card.tsx`, change the outer `<div>` className from:

```
"stagger-enter group relative flex flex-col overflow-hidden rounded-lg border border-line bg-ink-1 shadow-card"
```

to:

```
"stagger-enter group relative flex flex-col overflow-hidden rounded-lg border border-line bg-ink-1 shadow-card transition-[transform,border-color] duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] hover:-translate-y-1 hover:border-line-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0"
```

`-translate-y-1` is 4px — the same rise the `.phase-enter` keyframe uses, so the whole app moves by one unit.

- [ ] **Step 2: Fade the row actions in**

The rename / share / delete buttons currently sit at full opacity on every card, which makes the grid noisy. Wrap them so they reveal on hover or keyboard focus at `md` and up, and stay permanently visible below that — touch devices have no hover, and a hidden control there would be unreachable.

Inside the existing `<div className="flex items-start gap-2 p-4">`, the three controls become siblings of the `min-w-0 flex-1` text block. Wrap them in one `<div>`. Replace everything from `<RenameDialog` through the closing `</AlertDialog>` with:

```tsx
        <div className="flex items-center gap-2 transition-opacity duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <RenameDialog projectId={project.id} currentTitle={project.title}>
            <Button size="icon-sm" variant="ghost" aria-label="Rename">
              <Pencil />
            </Button>
          </RenameDialog>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={project.shareEnabled ? "Disable sharing" : "Enable sharing"}
            onClick={() => void setShareEnabledAction(project.id, !project.shareEnabled)}
          >
            {project.shareEnabled ? <Link2Off /> : <Link2 />}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="Delete">
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{project.title}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  The model, render and share link are gone for good.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    await deleteProjectAction(project.id);
                  }}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
```

Every `aria-label`, handler and dialog string above is unchanged from the current file — only the wrapper is new. The curly quotes in the delete title are intentional; keep them.

Note `group-focus-within` works because the outer card already carries `group`, added in Step 1's className.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run lint && npm run check:design && npm run test`
Expected: all clean.

Run `npm run dev` and check `/dashboard`:
- Hovering a card lifts it 4px and brightens its hairline; it settles back on leave.
- Actions fade in on hover at desktop width, and are visible without hover below 768px.
- Tabbing into a card's rename button reveals the action group — this is the `group-focus-within` case, and it must work.
- With `prefers-reduced-motion: reduce` (Chrome DevTools → Rendering → Emulate CSS media feature), hovering produces no movement and no fade.

- [ ] **Step 4: Commit**

```bash
git add components/dashboard/project-card.tsx
git commit -m "feat: card hover lift and focus-aware action reveal

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

---

### Task 10: Full verification sweep

**Files:**
- Modify: `docs/superpowers/plans/2026-07-27-nav-shell-redesign.md` — tick the boxes as you go (optional)

- [ ] **Step 1: Run every gate**

```bash
npx tsc --noEmit && npm run lint && npm run check:design && npm run test
```

Expected: no TypeScript output, no lint errors, `✓ design rules pass`, all vitest suites green.

- [ ] **Step 2: Confirm no dead references remain**

```bash
grep -rn "PeopleSection\|dashboard/people-section\|dashboard/invite-dialog\|dashboard/person-row" app components lib docs/superpowers/plans
```

Expected: no output outside the plan file itself.

```bash
git status --porcelain
```

Expected: clean.

- [ ] **Step 3: Walk the manual matrix**

Run `npm run dev` and confirm each row:

| Check | Expected |
|---|---|
| `/dashboard` as admin | rail shows `PROJECTS` + `PEOPLE`, `PROJECTS` lit solid |
| `/dashboard` as collaborator | no `PEOPLE` item in the rail |
| `/people` as collaborator | 404 |
| `/people` as admin | invite and reset-password dialogs both still work |
| `/projects/[id]` | `PROJECTS` still lit, no `← Dashboard` button, rename still opens |
| `/new` idle → back | navigates immediately |
| `/new` mid-render → back | dialog; `Stay` cancels, `Leave` navigates |
| `/new` full run | brief → review → model still completes and saves |
| Every URL | unchanged — no `(shell)` segment anywhere |
| Viewport < 768px | rail is a horizontal bar — wordmark left, nav inline, `+ New` right; card actions visible |
| `prefers-reduced-motion` | no hover translate, no cross-fade, rows and cards appear by opacity alone |

- [ ] **Step 4: Contrast spot-check**

`npm run check:design` explicitly does not verify contrast pairings. Confirm by eye that the new surfaces obey the rule in `app/globals.css`: `text-paper-3` appears only on `bg-ink-0`, `bg-ink-1` or `bg-ink-2`. The nav labels and eyebrows sit on the rail (`bg-ink-0`) and the page background (`bg-ink-0`), so they pass — verify nothing drifted onto `bg-ink-3` or `bg-ink-4`.

- [ ] **Step 5: Commit any fixes**

```bash
git add -A
git commit -m "fix: verification sweep follow-ups

Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>"
```

Skip this step if nothing needed fixing.
