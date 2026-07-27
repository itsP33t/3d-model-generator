# Peter Imagine — Persistence, Auth & Sharing: Design Spec

**Date:** 2026-07-27
**Status:** Approved by Peter
**Scope:** Turn the stateless generator into a full private app: landing page, auth, project persistence, dashboard CRUD, and public share pages.

## Context

Today the app is a single-page generator (`app/page.tsx`): prompt → Gemini render (human review) → NVIDIA Trellis GLB. Nothing persists; a refresh loses everything. The generation pipeline itself is considered done and must not be redesigned — only relocated and given a persistence hook at the end.

## Decisions (locked with Peter)

- **Hosting:** self-hosted VPS via Docker. Dev Postgres via `docker-compose.yml`.
- **Binary assets:** stored in Postgres `bytea` (Prisma `Bytes`), served by a streaming route handler. No filesystem or S3 dependency.
- **ORM:** Prisma (`@prisma/client`, `prisma migrate`). Better Auth uses its Prisma adapter.
- **Project = completed generation only.** Denied renders and mid-pipeline state are never persisted; the deny/feedback loop in `/new` stays exactly as it works today.
- **Shared workspace:** every signed-in user sees and can edit all projects. Only user management is master-only.
- **Invites:** master creates a user by email; the app generates a temp password shown to the master exactly once; the master delivers it out-of-band. No email sending infrastructure.
- **Master extra powers:** invite, disable (ban), reset password. Master is otherwise a normal user.
- **Sharing:** one share link per project, optional password, prefillable via `?key=`, token regenerable, disableable.
- **Markdown editor:** textarea with toggled live preview (`react-markdown` + `remark-gfm`). No WYSIWYG.
- **Landing:** purely decorative and static; no live data.
- **UI language:** existing design system — pixel-diamond glyphs (`components/diamond.tsx`), Gambarino/Switzer type, step-rail aesthetic, shadcn/Radix, **no gradients**. New surfaces must pass `scripts/check-design-rules.mjs`.

## 1. Routes & architecture

| Route | Access | Purpose |
|---|---|---|
| `/` | public | Static landing: logo, wordmark, text→image→3D animation loop, "Enter" button |
| `/login` | public | Email + password sign-in. No registration UI anywhere in the app |
| `/change-password` | signed in | Forced stop for users with a temp password |
| `/dashboard` | signed in | Project grid with CRUD; master also gets user management |
| `/new` | signed in | Existing pipeline moved verbatim; persists on completion |
| `/projects/[id]` | signed in | Owner view: viewer, reference image, notes editor, share controls |
| `/s/[token]` | public | Share page (mockup layout); optional password gate |
| `/api/assets/[id]` | mixed | Streams PNG/GLB bytes from Postgres |

- All mutations are **server actions** (project preference). The single route handler exists because `<model-viewer>` and `<img>` need URLs.
- **Auth guarding:** middleware performs an optimistic session-cookie check redirecting anonymous users off `/dashboard`, `/new`, `/projects/*`; the authenticated route-group layout does the real `auth.api.getSession()` check (Better Auth's recommended pattern). The layout also redirects to `/change-password` whenever `mustChangePassword` is set.
- Route groups: `(public)` for `/`, `/login`, `/s/[token]`; `(app)` for the authenticated pages sharing the app shell.

## 2. Data model

Better Auth generates `user`, `session`, `account`, `verification` tables via its CLI (`npx @better-auth/cli generate`), with two additional fields on `user`:

- `role: "admin" | "user"` (admin plugin)
- `mustChangePassword: Boolean @default(false)`

App tables (Prisma):

```
Project  id (cuid), title, prompt, notesMd (Text, default ""),
         createdById → User, renderAssetId → Asset, modelAssetId → Asset,
         createdAt, updatedAt

Asset    id (cuid), data (Bytes), mimeType, sizeBytes, createdAt

Share    id (cuid), projectId (unique) → Project (cascade delete),
         token (unique, ≥24 chars URL-safe random), passwordHash (String?),
         enabled (Boolean, default true), createdAt
```

- One share per project. Regenerating `token` invalidates old links. Deleting a project cascades to its share and deletes its assets (explicit transaction, since assets are referenced by ID, not relation-owned).
- `docker-compose.yml` at repo root runs Postgres 17 for dev. `DATABASE_URL` in `.env`.

## 3. Auth (Better Auth)

- `emailAndPassword: { enabled: true, disableSignUp: true }` — self-registration impossible.
- **Admin plugin** (`admin()` server, `adminClient()` client) provides: `createUser` (invite), `banUser`/`unbanUser` (disable — revokes sessions and blocks login), `setUserPassword` (reset).
- **Master seed:** `scripts/seed-admin.ts` (run via `tsx`) reads `ADMIN_EMAIL` / `ADMIN_PASSWORD` from env and idempotently creates the admin user with `role: "admin"`.
- **Invite flow:** master enters email (+ optional name) → server action calls `admin.createUser` with a generated 16-char temp password and `mustChangePassword: true` → dialog shows the temp password once with a copy button → master sends it manually. The password is never stored in plaintext or shown again.
- **Forced password change:** `(app)` layout redirects to `/change-password` while the flag is set; the change-password action verifies the current (temp) password, sets the new one, clears the flag.
- **Reset:** master triggers `setUserPassword` with a fresh temp password + sets `mustChangePassword` again; same one-time reveal dialog.
- Better Auth built-in rate limiting enabled; secure cookies in production; `baseURL` from env.
- Env additions: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

## 4. Pipeline changes (`/new`)

- `app/page.tsx` moves to the `(app)` route group as `/new`, unchanged: same reducer, same panels, same server actions, same deny/feedback loop.
- New `saveProject` server action, called automatically when Trellis returns the GLB: stores render PNG and model GLB as `Asset` rows, creates the `Project` (title defaulted from the prompt's first ~60 chars), all in one transaction. Returns the project ID.
- The complete panel gains an "Open project" action → `/projects/[id]`. Failure to save shows the existing error-panel language with retry (generation results are still in client state, so retrying the save loses nothing).
- **Re-generate:** `/new?from=[id]` prefills the prompt from that project. On completion, `saveProject` updates that project's `renderAssetId`/`modelAssetId` (deleting the replaced assets) instead of creating a new project.
- Guard: reject GLB > 50 MB before insert with a designed error.

## 5. Dashboard (`/dashboard`)

- Header: wordmark, "New" as a prominent tile/button → `/new`.
- Project grid: cards with render thumbnail (`/api/assets/[renderAssetId]`), title, relative date, share-status glyph. Card actions: open (`/projects/[id]`), rename (dialog), delete (existing alert-dialog pattern), quick share toggle.
- Empty state: designed, uses the diamond glyphs, points at "New".
- **Master-only "People" section:** user list (name, email, role, banned state), invite dialog, disable/enable, reset password. Hidden entirely for non-admins; all actions server-side re-check `role === "admin"`.
- Motion: staggered card entrance consistent with the existing step-rail motion language; honors `prefers-reduced-motion`.

## 6. Project detail (`/projects/[id]`)

Owner's mirror of the share page:

- Left: title (inline editable) and markdown notes editor — textarea with a Write/Preview toggle, preview rendered by `react-markdown` + `remark-gfm`, styled to the design system. Explicit save (server action) with dirty-state indicator.
- Right: model viewer (existing `components/model-viewer` wrapper, `src` pointed at the asset URL — no base64 blob conversion needed) and reference image.
- Share panel: enable/disable share, set/change/remove password, copy plain link, copy link-with-key, regenerate token. Share URL format: `{BETTER_AUTH_URL}/s/{token}`.
- "Re-generate" button → `/new?from=[id]`.

## 7. Share page (`/s/[token]`)

- Server component, zero auth. Unknown or disabled token → designed 404 (generic; doesn't reveal whether the token ever existed).
- **Password gate:** if `passwordHash` is set and no valid unlock cookie: centered password form in the app style. Submit via server action → verify against `passwordHash` (scrypt, same hashing family Better Auth uses) → set HttpOnly cookie `share_[token] = HMAC(BETTER_AUTH_SECRET, token + passwordHash)` → render. Changing the password or regenerating the token invalidates all cookies. Cookie max-age 7 days.
- **Prefill:** `/s/[token]?key=<plaintext password>` — server verifies the key, sets the same cookie, and redirects to the clean URL (key never stays in the address bar). Accepted trade-off: the key is plaintext in the shared URL; this is a private app and the feature was explicitly requested.
- Layout per mockup: page title + long-form markdown left column; right column "Model" (viewer) above "Reference image". Single column on mobile (viewer first). Rendered markdown sanitized (no raw HTML pass-through).
- **Asset protection:** `/api/assets/[id]` authorizes if (a) valid app session, or (b) the asset belongs to a project whose share is enabled AND (share has no password OR request carries that share's valid unlock cookie). Protected assets are not hot-linkable.

## 8. Landing (`/`)

- No data dependencies beyond an optimistic session-cookie read. Centered viewport lockup: pixel-diamond logo, "Peter imagine" wordmark (existing Gambarino/Switzer pairing), one "Enter" button — href is `/dashboard` when a session cookie is present, else `/login` (the real auth check still happens on the target page).
- **Hero animation:** looping text→image→3D sequence built from the existing pixel-diamond grammar in `components/diamond.tsx` — a typed prompt fragment morphs into a framed "render" state, then into a rotating solid "gem" state (echoing the BRIEF/REVIEW/MODEL glyph progression). CSS keyframes/springs only, no canvas/WebGL. `prefers-reduced-motion`: static three-glyph lockup.
- No data dependencies, no client fetches.

## 9. Asset streaming (`/api/assets/[id]`)

- Route handler: loads `Asset` row, authorizes per §7, responds with `Content-Type`, `Content-Length`, and `Cache-Control: private, max-age=31536000, immutable` (asset rows are immutable — replacement creates a new row/ID).
- Since replaced assets are deleted and IDs are cuid, cache-poisoning across IDs is not possible.

## 10. Error handling

- All new server actions return the discriminated-union result shape already used by `generate-render.ts` / `generate-model.ts`.
- DB and auth failures surface through the existing error-panel visual language.
- Master cannot ban or reset itself; last-admin cannot be disabled.

## 11. Testing & verification

- `tsc --noEmit` is the type gate (`npm run build` has pre-existing Turbopack-internal errors — not ours).
- `npm run check:design` extended to cover the new routes/components.
- Implementation plan will follow TDD where testable (auth guards, share authorization, asset route authorization, save/update transactions) and manual verification steps for visual work.
- Playwright/E2E: out of scope.

## Out of scope

- Email sending of any kind
- Multiple share links per project, share expiry, view analytics
- Generation history / denied-attempt persistence
- Public registration, OAuth, 2FA
- S3/filesystem asset storage
