# Nav shell redesign — dashboard, people, back-to-dashboard

Date: 2026-07-27
Branch: `redesign/peter-imagine`

## Problem

`/new` and `/dashboard` look like two different products.

`/new` renders through `AppShell`: a sticky 240px left rail (wordmark → `01 BRIEF` / `02 REVIEW` / `03 MODEL` glyphs → credit) beside a stage that opens with a mono eyebrow, a Gambarino display heading, and a hairline rule.

`/dashboard` is a centred `max-w-[1200px]` column with an inline `<h1>` wordmark, a card grid, and — for admins only — a `People` section bolted onto the bottom. There is no rail, no eyebrow, and no way back to the dashboard from `/new` short of the browser's back button.

## Goals

1. Dashboard adopts the `/new` shell so the two read as one product.
2. People moves out of the dashboard onto its own route.
3. `/new` gets an explicit way back to the dashboard that cannot silently discard an in-flight generation.
4. A motion pass over the new chrome, within the existing motion budget.

## Non-goals

- No change to the generator state machine, server actions, Prisma schema, or auth.
- No change to any URL. The new route group is parenthesised.
- Next's experimental `viewTransition` flag stays off.

## Architecture

### The rail seam

`components/step-rail.tsx` currently fuses two responsibilities: the chrome (sticky column, wordmark, credit, responsive collapse) and the step-state logic. Only the chrome is reusable. Split it:

**`components/rail/rail-frame.tsx`** — chrome only, no client boundary.

```ts
type RailFrameProps = {
  children: React.ReactNode;  // middle slot: nav items or step list
  back?: React.ReactNode;     // optional slot under the wordmark
  footer?: React.ReactNode;   // optional slot above the credit line
};
```

It owns the wordmark, the credit link, and every responsive/sticky class currently written out in `StepRail` — horizontal bar with a bottom hairline below `md`, sticky full-height column with a right hairline at `md` and up. Three slots, so neither consumer has to reach into the chrome: `back` under the wordmark, `children` in the flexible middle, `footer` above the credit.

**`components/rail/nav-rail.tsx`** — nav mode. `"use client"` for `usePathname()`. Renders `RailFrame` with `NavItem`s as `children` and the primary `+ New` button as `footer`. Props: `{ isAdmin: boolean }`. `StepRail` passes no `footer`; `NavRail` passes no `back`.

**`components/rail/nav-item.tsx`** — one nav row: glyph + mono uppercase label + active state.

| Item | href | glyph | visible to |
|---|---|---|---|
| `PROJECTS` | `/dashboard` | `diamond` | everyone |
| `PEOPLE` | `/people` | `pair` (new) | admins only |

Active is `pathname === href || pathname.startsWith(href + "/")`, so `/projects/[id]` keeps `PROJECTS` lit.

### New glyph: `pair`

`components/diamond.tsx` gains a fourth glyph rather than borrowing `frame` from `02 REVIEW`. The file's own rule is that each rail entry owns one silhouette; nav mode and step mode never render together, but reuse would still make the language ambiguous.

```
solid            outline
. X . X .        . X . X .
X . X . X        X . . . X
. X . X .        . . . . .
```

Two rings sharing a centre pixel — the only glyph in the set with two lobes, and chain-continuous along the diagonal the way `diamond` is.

```ts
pair: [
  { x: 4,  y: 4,  sparse: true  },
  { x: 12, y: 4,  sparse: true  },
  { x: 0,  y: 8,  sparse: true  },
  { x: 8,  y: 8,  sparse: false },
  { x: 16, y: 8,  sparse: true  },
  { x: 4,  y: 12, sparse: false },
  { x: 12, y: 12, sparse: false },
]
```

The outline subset was checked against the existing three: it is not `frame`'s corner set (those sit at the extremes, `pair`'s are inset by one cell) and not a subset of `gem`'s outline (which has no pixels on row 4). `pair` spans rows 4–12 rather than the full 0–16, so it renders visibly shorter than `diamond` beside it in the nav — intended, since it reads as a pair rather than as an object.

`DiamondGlyph` widens to `"diamond" | "frame" | "gem" | "pair"`. The `Diamond` component itself is unchanged; its `CHASE_SECONDS` normalisation already handles any pixel count.

The `Pixel` type, `DiamondGlyph` and the `GLYPHS` table move to `lib/glyphs.ts`, with `components/diamond.tsx` importing them and re-exporting `DiamondGlyph` so existing import sites are untouched. The reason is the test runner: `vitest.config.ts` is `environment: "node"` and every existing suite imports from `lib/`, so pulling a `.tsx` file into that run would drag the JSX transform in to reach what is pure data.

**`components/step-rail.tsx`** — keeps `STEPS`, `stepStates()`, and `STATE_STYLE` exactly as they are. Only its return statement changes: the `<ol>` becomes `RailFrame`'s children and `<LeaveGuard>` fills the `back` slot. It gains a `phase` pass-through to `LeaveGuard` (it already receives `phase`).

### Stage header

`components/stage-header.tsx`, extracted from `AppShell`:

```ts
type StageHeaderProps = {
  eyebrow: string;
  title: React.ReactNode;   // node, so the detail page can wrap it in RenameDialog
  action?: React.ReactNode; // right-aligned control
};
```

Markup is the block `AppShell` renders today — `mb-4 font-mono text-label text-paper-3 uppercase`, `font-display text-display-lg text-paper-1`, `mt-8 border-line-subtle` rule — plus a flex row so `action` sits at `ml-auto`. `AppShell` is rewritten to consume it. That is the mechanism that makes the pages match: one component, not copied markup.

### Route group

`app/(app)/(shell)/` — parenthesised, so no URL changes.

```
app/(app)/
├── layout.tsx                    unchanged (session + mustChangePassword gate)
├── new/page.tsx                  unchanged — keeps AppShell + StepRail
└── (shell)/
    ├── layout.tsx                NEW — NavRail + <main>
    ├── dashboard/page.tsx        MOVED, rewritten
    ├── people/page.tsx           NEW
    └── projects/[id]/page.tsx    MOVED, header rewritten
```

`(shell)/layout.tsx` is a server component:

```tsx
const session = await requireSession();
return (
  <div className="flex min-h-screen flex-col md:flex-row">
    <NavRail isAdmin={session.user.role === "admin"} />
    <main className="flex-1 px-6 py-10 md:px-16 md:py-16">
      <div className="mx-auto w-full max-w-[1100px]">{children}</div>
    </main>
  </div>
);
```

Pages keep their own `requireSession()` call. A layout guard is not a substitute for a page guard, and the Better Auth session lookup is cheap.

### Pages

**Dashboard.** Drops the inline `<Diamond>` + `<h1>Peter imagine</h1>` — the rail owns the wordmark now — and drops `<PeopleSection />`. Header becomes `StageHeader` with eyebrow `PROJECTS · {n}` and title `Everything you've made`. The `+ New` button moves to the rail, where it is reachable from every shell route; the empty state keeps its own `Start your first brief` CTA. Grid stays `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`.

**People.** `requireSession()`, then `notFound()` when `session.user.role !== "admin"` — a 404 rather than a redirect, so the surface is not discoverable by probing. Eyebrow `PEOPLE · {n}`, title `Who can sign in`, action `<InviteDialog>` trigger. Body is the `<ul>` of `PersonRow` lifted out of `PeopleSection`.

**Project detail.** Loses the `← Dashboard` button — `PROJECTS` in the rail does that job. Its header becomes `StageHeader` with the created date as eyebrow, the `RenameDialog`-wrapped title, and `Re-generate` as the action. Body grid is untouched.

### File moves

| From | To |
|---|---|
| `components/dashboard/person-row.tsx` | `components/people/person-row.tsx` |
| `components/dashboard/invite-dialog.tsx` | `components/people/invite-dialog.tsx` |

`components/dashboard/people-section.tsx` is deleted; its body moves into the People page. `project-card.tsx` and `rename-dialog.tsx` stay in `components/dashboard/`.

`invite-dialog.tsx` also exports `TempPasswordReveal`, which `person-row.tsx` imports — both move together, so only the import path changes.

### Leave guard

`components/rail/leave-guard.tsx`, `"use client"`, props `{ phase: GeneratorPhase }`.

- `idle`, `review`, `complete`, `error` → a plain `<Link href="/dashboard">`.
- `rendering`, `modeling` → a `<button>` opening `AlertDialog`: title *"Leave this generation?"*, description *"The render in progress won't be saved."*, cancel `Stay`, action `Leave` calling `router.push("/dashboard")`.

Both forms render identical visuals — `ArrowLeft` + `Dashboard`, `Button` `size="sm"` `variant="ghost"` — so the affordance never appears to change state mid-generation.

## Motion

The existing budget is 180ms, `cubic-bezier(0.2, 0, 0, 1)`, opacity plus a 4px rise. No scale, no bounce. Every addition below stays inside it.

1. **Nav active state.** `NavItem` stacks `<Diamond variant="outline">` and `<Diamond variant="solid">` in one relative box and cross-fades their opacity over 150ms. Chosen over a sliding indicator bar because it needs no measurement and reuses the glyph language the rail already speaks — `outline` is a genuine sparse subset of `solid`, so the transition reads as pixels filling in. Label colour transitions `text-paper-3 → text-paper-1` on the same curve; hover moves an inactive label to `text-paper-1`.
2. **Card hover.** `project-card.tsx` gains `hover:-translate-y-1` (4px — on the grid) and a hairline lift from `border-line` to `border-line-strong`, both over 180ms on the shared curve. `shadow-card` is unchanged; the existing `group-hover:opacity-90` on the image stays.
3. **Card actions.** Rename / share / delete fade in on `group-hover` and `focus-within` at `md:` and up, and stay permanently visible below `md:` so touch is never trapped.
4. **People rows.** `PersonRow` takes an `index` prop and uses the existing `.stagger-enter` with the same 40ms cadence and 12-row cap as the cards.
5. **Reduced motion.** Every new transition carries `motion-reduce:transition-none`. The existing `.phase-enter` / `.stagger-enter` reduced-motion overrides in `globals.css` already handle the keyframe animations and are not touched.

No new keyframes are required, so `globals.css` is unchanged.

## Error handling

- Non-admin hitting `/people` → `notFound()`.
- Signed-out user on any shell route → `redirect("/login")` from the existing `app/(app)/layout.tsx`.
- Leaving `/new` mid-generation → confirmed via `AlertDialog`; the in-flight server action is abandoned. Nothing was persisted yet, so there is no partial record to clean up.

## Testing

`vitest` runs `environment: "node"` over `tests/**/*.test.ts` — pure logic only, no jsdom and no component rendering. So the decision rules this redesign introduces are extracted into `lib/nav.ts` and unit-tested there, rather than being written inline in JSX where they would be untestable:

```ts
isNavActive(pathname: string, href: string): boolean
needsLeaveConfirm(phase: GeneratorPhase): boolean
```

`lib/glyphs.ts` exports `GLYPHS` so a test can assert the invariant the pixel table documents in prose — that no two glyphs share a silhouette, in either the solid or the sparse set, and that no outline is a subset of another. That rule is the reason `pair` exists; it should not rely on review to stay true.

Everything else is layout, verified by:

- `npx tsc --noEmit` — clean.
- `npm run test` — all suites green, including the new `tests/nav.test.ts` and `tests/glyphs.test.ts`.
- `npm run check:design` — passes. Note the `to-` / `from-` / `via-` gradient-stop rule when naming classes.
- `npm run lint` — clean.
- `npm run build` is **not** a gate: it carries 2142 pre-existing Turbopack errors inside Next internals, unrelated to this code.

Manual pass:

| Check | Expected |
|---|---|
| `/dashboard` as admin | rail shows `PROJECTS` + `PEOPLE`, `PROJECTS` lit |
| `/dashboard` as collaborator | no `PEOPLE` item |
| `/people` as collaborator | 404 |
| `/projects/[id]` | `PROJECTS` still lit, no `← Dashboard` button |
| `/new` idle → back | navigates immediately |
| `/new` mid-render → back | dialog; `Stay` cancels, `Leave` navigates |
| Viewport < 768px | rail is a horizontal bar — wordmark left, nav items inline, `+ New` right; card actions visible |
| `prefers-reduced-motion` | no hover translate, no cross-fade, rows appear via opacity |
