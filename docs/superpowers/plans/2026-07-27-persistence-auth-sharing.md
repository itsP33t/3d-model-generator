# Persistence, Auth & Sharing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the stateless generator into a full private app: Postgres persistence, invite-only Better Auth, a dashboard with project CRUD, public password-protectable share pages, and a static landing page.

**Architecture:** Next.js 16 App Router with route groups `(public)` / `(app)` / `(gate)`. All mutations are server actions; exactly three route handlers exist (Better Auth catch-all, asset byte streaming, share-link unlock). Binary assets live in Postgres `bytea` via Prisma. Auth is Better Auth (email/password, signup disabled, admin plugin) with a seeded master account.

**Tech Stack:** Next.js 16.1.6, React 19, TypeScript, Tailwind v4, Prisma 6 + Postgres 17 (Docker), better-auth, react-markdown + remark-gfm, vitest.

**Spec:** `docs/superpowers/specs/2026-07-27-persistence-auth-sharing-design.md` — read it before starting.

## Global Constraints

Every task implicitly includes these. Violating any of them is a task failure.

- **Package manager is npm.** Never use bun/pnpm/yarn.
- **Type gate is `npx tsc --noEmit`.** `npm run build` has ~2000 pre-existing Turbopack-internal errors that are NOT ours — do not try to fix them, do not use `next build` as a verification gate.
- **`npm run check:design` must pass after every task.** It bans: gradients anywhere (only `components/beam.tsx` may use them), `rounded-full` and pill radii, hex/rgb/hsl color literals outside `app/globals.css`, importing `border-beam` outside `components/beam.tsx`.
- **Design tokens only:** surfaces `bg-ink-0..4`, text `text-paper-1..4`, hairlines `border-line-subtle|line|line-strong`, type `font-display text-display-xl|lg|md`, `font-sans text-body|body-sm`, `font-mono text-label` (mono labels always with `uppercase`). Gambarino (`font-display`) never below `text-display-md`. `text-paper-3` may only sit on `ink-0/1/2`. Radius max 12px (`rounded-lg` = 4px is the default).
- **No new UI libraries.** Reuse `components/ui/*` (shadcn) and `components/diamond.tsx`. The only new runtime deps this plan adds: `@prisma/client`, `better-auth`, `react-markdown`, `remark-gfm`.
- **Server actions for all mutations.** The only route handlers allowed: `app/api/auth/[...all]`, `app/api/assets/[id]`, `app/api/share-unlock`.
- **Next 16 async APIs:** `cookies()`, `headers()`, `params`, `searchParams` are all Promises — always `await` them.
- **The generation pipeline is done.** Through the review loop (idle → rendering → review → deny/accept → modeling), do not change behavior, visuals, or the reducer transitions. Only additive changes described in Task 6 are allowed.
- **Commit after every task** (steps say when). Commit messages end with:
  `Co-Authored-By: Claude <noreply@anthropic.com>`
- Windows environment; prefer cross-platform npm scripts. The dev DB runs via `docker compose`.

## File Structure Overview

```
docker-compose.yml                     # dev Postgres (Task 1)
prisma/schema.prisma                   # full schema (Task 1)
vitest.config.ts                       # (Task 2)
proxy.ts                               # optimistic auth redirect (Task 5)
lib/
  db.ts                                # Prisma singleton (Task 1)
  auth.ts                              # Better Auth server config (Task 3)
  auth-client.ts                       # Better Auth react client (Task 3)
  session.ts                           # getSession/requireSession/requireAdmin (Task 3)
  share-password.ts                    # scrypt hash/verify (Task 2)
  share-cookie.ts                      # HMAC unlock cookie (Task 2)
  asset-access.ts                      # pure access predicate (Task 2)
  temp-password.ts                     # invite temp passwords (Task 2)
  share-token.ts                       # share token generator (Task 2)
  project-title.ts                     # title from prompt (Task 2)
tests/*.test.ts                        # vitest unit tests (Task 2)
scripts/seed-admin.ts                  # master account seed (Task 3)
app/
  api/auth/[...all]/route.ts           # (Task 3)
  api/assets/[id]/route.ts             # (Task 7)
  api/share-unlock/route.ts            # (Task 11)
  (public)/page.tsx                    # landing (placeholder Task 5, real Task 12)
  (public)/login/page.tsx              # (Task 4)
  (public)/s/[token]/page.tsx          # share page (Task 11)
  (public)/s/[token]/not-found.tsx     # designed 404 (Task 11)
  (gate)/change-password/page.tsx      # (Task 4)
  (app)/layout.tsx                     # real session guard (Task 5)
  (app)/new/page.tsx                   # generator host (Task 5)
  (app)/dashboard/page.tsx             # (Task 8)
  (app)/projects/[id]/page.tsx         # (Task 10)
  actions/save-project.ts              # (Task 6)
  actions/projects.ts                  # rename/notes/delete (Task 8)
  actions/share.ts                     # share CRUD + unlock (Task 10/11)
  actions/users.ts                     # invite/ban/reset (Task 9)
  actions/account.ts                   # changePassword (Task 4)
components/
  generator/generator-client.tsx       # moved app/page.tsx (Task 5)
  dashboard/project-card.tsx           # (Task 8)
  dashboard/rename-dialog.tsx          # (Task 8)
  dashboard/people-section.tsx         # (Task 9)
  dashboard/invite-dialog.tsx          # (Task 9)
  markdown/markdown-view.tsx           # (Task 10)
  markdown/notes-editor.tsx            # (Task 10)
  share/share-panel.tsx                # (Task 10)
  share/password-gate.tsx              # (Task 11)
  landing/hero-animation.tsx           # (Task 12)
```

---

### Task 1: Postgres + Prisma foundation

**Files:**
- Create: `docker-compose.yml`
- Create: `prisma/schema.prisma`
- Create: `lib/db.ts`
- Create: `.env` additions (and `.env.example`)
- Modify: `package.json` (deps + scripts)
- Modify: `.gitignore` (ensure `.env` ignored)

**Interfaces:**
- Consumes: nothing.
- Produces: `prisma` singleton from `@/lib/db` (typed `PrismaClient`); models `User`, `Session`, `Account`, `Verification`, `Project`, `Asset`, `Share`; running Postgres at `localhost:5432`; npm scripts `db:up`, `db:migrate`.

- [ ] **Step 1: Install dependencies**

```bash
npm install @prisma/client@6 better-auth
npm install -D prisma@6
```

- [ ] **Step 2: Create `docker-compose.yml`**

```yaml
services:
  db:
    image: postgres:17-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: peterimagine
      POSTGRES_PASSWORD: peterimagine
      POSTGRES_DB: peterimagine
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

- [ ] **Step 3: Create `prisma/schema.prisma`**

Do NOT run `prisma init` or `@better-auth/cli generate` — this schema is complete (Better Auth core tables + admin plugin fields + `mustChangePassword` + app tables):

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ── Better Auth core (+ admin plugin fields + mustChangePassword) ──────

model User {
  id                 String    @id
  name               String
  email              String    @unique
  emailVerified      Boolean   @default(false)
  image              String?
  role               String    @default("user")
  banned             Boolean   @default(false)
  banReason          String?
  banExpires         DateTime?
  mustChangePassword Boolean   @default(false)
  createdAt          DateTime  @default(now())
  updatedAt          DateTime  @updatedAt
  sessions           Session[]
  accounts           Account[]
  projects           Project[]
}

model Session {
  id             String   @id
  token          String   @unique
  expiresAt      DateTime
  ipAddress      String?
  userAgent      String?
  impersonatedBy String?
  userId         String
  user           User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([userId])
}

model Account {
  id                    String    @id
  accountId             String
  providerId            String
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt

  @@index([userId])
}

model Verification {
  id         String   @id
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
}

// ── App tables ─────────────────────────────────────────────────────────

model Project {
  id            String   @id @default(cuid())
  title         String
  prompt        String   @default("")
  notesMd       String   @default("")
  renderAssetId String
  modelAssetId  String
  createdById   String
  createdBy     User     @relation(fields: [createdById], references: [id])
  share         Share?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model Asset {
  id        String   @id @default(cuid())
  data      Bytes
  mimeType  String
  sizeBytes Int
  createdAt DateTime @default(now())
}

model Share {
  id           String   @id @default(cuid())
  projectId    String   @unique
  project      Project  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  token        String   @unique
  passwordHash String?
  enabled      Boolean  @default(true)
  createdAt    DateTime @default(now())
}
```

- [ ] **Step 4: Env vars**

Append to `.env` (create it if missing) and mirror the keys with placeholder values into `.env.example`:

```
DATABASE_URL="postgresql://peterimagine:peterimagine@localhost:5432/peterimagine"
BETTER_AUTH_SECRET="<generate: openssl rand -base64 32  (any 32+ char random string)>"
BETTER_AUTH_URL="http://localhost:3000"
ADMIN_EMAIL="p33tcz@gmail.com"
ADMIN_PASSWORD="<choose a strong password>"
```

Verify `.gitignore` contains `.env` (Next.js default does — check, add if missing). `.env.example` IS committed.

- [ ] **Step 5: Create `lib/db.ts`**

```ts
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
```

- [ ] **Step 6: npm scripts**

Add to `package.json` scripts:

```json
"db:up": "docker compose up -d db",
"db:migrate": "prisma migrate dev",
"postinstall": "prisma generate"
```

- [ ] **Step 7: Start DB and migrate**

```bash
npm run db:up
npx prisma migrate dev --name init
```

Expected: migration applied, Prisma Client generated. If port 5432 is taken by a local Postgres, change the compose port mapping to `"5433:5432"` and the `DATABASE_URL` port to match.

- [ ] **Step 8: Verify**

```bash
npx tsc --noEmit && npm run check:design
```

Expected: both pass (design check ignores `prisma/`, `docker-compose.yml`).

- [ ] **Step 9: Commit**

```bash
git add docker-compose.yml prisma lib/db.ts package.json package-lock.json .env.example .gitignore
git commit -m "feat: postgres via docker, prisma schema and client singleton"
```

---

### Task 2: Vitest + pure domain libs (TDD)

Six small pure modules carry all the security-relevant logic, so they get real tests. No DB, no framework — plain Node crypto and string logic.

**Files:**
- Create: `vitest.config.ts`
- Create: `lib/share-password.ts`, `lib/share-cookie.ts`, `lib/asset-access.ts`, `lib/temp-password.ts`, `lib/share-token.ts`, `lib/project-title.ts`
- Test: `tests/share-password.test.ts`, `tests/share-cookie.test.ts`, `tests/asset-access.test.ts`, `tests/generators.test.ts`, `tests/project-title.test.ts`
- Modify: `package.json` (add `"test": "vitest run"`)

**Interfaces:**
- Consumes: nothing.
- Produces (exact signatures — later tasks import these):
  - `hashSharePassword(password: string): string` / `verifySharePassword(password: string, stored: string): boolean`
  - `shareCookieName(token: string): string` / `shareCookieValue(token: string, passwordHash: string, secret: string): string` / `verifyShareCookie(value: string, token: string, passwordHash: string, secret: string): boolean`
  - `canAccessAsset(input: { hasSession: boolean; share: { enabled: boolean; passwordHash: string | null } | null; shareCookieValid: boolean }): boolean`
  - `generateTempPassword(): string` (16 chars, unambiguous alphabet)
  - `generateShareToken(): string` (32-char base64url)
  - `titleFromPrompt(prompt: string): string` (≤60 chars, `"Untitled model"` fallback)

- [ ] **Step 1: Install and configure vitest**

```bash
npm install -D vitest
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
```

Add `"test": "vitest run"` to package.json scripts.

- [ ] **Step 2: Write the failing tests**

`tests/share-password.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { hashSharePassword, verifySharePassword } from "../lib/share-password";

describe("share password hashing", () => {
  it("verifies the correct password", () => {
    const stored = hashSharePassword("hunter2 with spaces");
    expect(verifySharePassword("hunter2 with spaces", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    const stored = hashSharePassword("correct");
    expect(verifySharePassword("wrong", stored)).toBe(false);
  });

  it("salts: same password hashes differently twice", () => {
    expect(hashSharePassword("abc")).not.toBe(hashSharePassword("abc"));
  });

  it("rejects malformed stored values without throwing", () => {
    expect(verifySharePassword("abc", "not-a-valid-record")).toBe(false);
    expect(verifySharePassword("abc", "")).toBe(false);
  });
});
```

`tests/share-cookie.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { shareCookieName, shareCookieValue, verifyShareCookie } from "../lib/share-cookie";

const SECRET = "test-secret-at-least-32-characters!!";

describe("share unlock cookie", () => {
  it("round-trips", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok123", "salt:hash", SECRET)).toBe(true);
  });

  it("is invalidated by a password change (different hash)", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok123", "other:hash", SECRET)).toBe(false);
  });

  it("is invalidated by token regeneration", () => {
    const v = shareCookieValue("tok123", "salt:hash", SECRET);
    expect(verifyShareCookie(v, "tok456", "salt:hash", SECRET)).toBe(false);
  });

  it("rejects garbage values without throwing", () => {
    expect(verifyShareCookie("garbage", "tok123", "salt:hash", SECRET)).toBe(false);
    expect(verifyShareCookie("", "tok123", "salt:hash", SECRET)).toBe(false);
  });

  it("namespaces the cookie by token", () => {
    expect(shareCookieName("abc")).toContain("abc");
    expect(shareCookieName("abc")).not.toBe(shareCookieName("def"));
  });
});
```

`tests/asset-access.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { canAccessAsset } from "../lib/asset-access";

describe("asset access", () => {
  it("allows any signed-in user", () => {
    expect(canAccessAsset({ hasSession: true, share: null, shareCookieValid: false })).toBe(true);
  });

  it("denies anonymous when the project is unshared", () => {
    expect(canAccessAsset({ hasSession: false, share: null, shareCookieValid: false })).toBe(false);
  });

  it("denies anonymous when the share is disabled", () => {
    expect(canAccessAsset({ hasSession: false, share: { enabled: false, passwordHash: null }, shareCookieValid: false })).toBe(false);
  });

  it("allows anonymous on an enabled passwordless share", () => {
    expect(canAccessAsset({ hasSession: false, share: { enabled: true, passwordHash: null }, shareCookieValid: false })).toBe(true);
  });

  it("requires a valid unlock cookie on a password-protected share", () => {
    const share = { enabled: true, passwordHash: "salt:hash" };
    expect(canAccessAsset({ hasSession: false, share, shareCookieValid: false })).toBe(false);
    expect(canAccessAsset({ hasSession: false, share, shareCookieValid: true })).toBe(true);
  });
});
```

`tests/generators.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { generateTempPassword } from "../lib/temp-password";
import { generateShareToken } from "../lib/share-token";

describe("generators", () => {
  it("temp password is 16 chars and unique", () => {
    const a = generateTempPassword();
    expect(a).toHaveLength(16);
    expect(a).not.toBe(generateTempPassword());
  });

  it("temp password avoids ambiguous characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(generateTempPassword()).not.toMatch(/[0O1lI]/);
    }
  });

  it("share token is 32 URL-safe chars and unique", () => {
    const t = generateShareToken();
    expect(t).toHaveLength(32);
    expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(t).not.toBe(generateShareToken());
  });
});
```

`tests/project-title.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { titleFromPrompt } from "../lib/project-title";

describe("titleFromPrompt", () => {
  it("uses the prompt as-is when short", () => {
    expect(titleFromPrompt("a ceramic vase")).toBe("a ceramic vase");
  });

  it("truncates at 60 chars on a word boundary with ellipsis", () => {
    const long = "a very detailed ceramic vase with intricate blue glaze patterns from the ming dynasty";
    const title = titleFromPrompt(long);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith("…")).toBe(true);
    expect(title).not.toContain("  ");
  });

  it("falls back for empty/whitespace prompts (image-upload mode)", () => {
    expect(titleFromPrompt("")).toBe("Untitled model");
    expect(titleFromPrompt("   ")).toBe("Untitled model");
  });

  it("collapses newlines and repeated whitespace", () => {
    expect(titleFromPrompt("a\n  vase")).toBe("a vase");
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL — cannot resolve `../lib/share-password` etc.

- [ ] **Step 4: Implement the six modules**

`lib/share-password.ts`:

```ts
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

/** Format: `<hex salt>:<hex scrypt key>`. Node scrypt defaults (N=16384). */
export function hashSharePassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH);
  return `${salt}:${key.toString("hex")}`;
}

export function verifySharePassword(password: string, stored: string): boolean {
  const [salt, hex] = stored.split(":");
  if (!salt || !hex || hex.length !== KEY_LENGTH * 2) return false;
  const expected = Buffer.from(hex, "hex");
  const actual = scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}
```

`lib/share-cookie.ts`:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Unlock cookie for a password-protected share. The value commits to BOTH
 * the token and the current passwordHash, so regenerating the token or
 * changing the password invalidates every cookie in the wild.
 */
export function shareCookieName(token: string): string {
  return `pi_share_${token}`;
}

export function shareCookieValue(token: string, passwordHash: string, secret: string): string {
  return createHmac("sha256", secret).update(`${token}:${passwordHash}`).digest("base64url");
}

export function verifyShareCookie(value: string, token: string, passwordHash: string, secret: string): boolean {
  const expected = shareCookieValue(token, passwordHash, secret);
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
```

`lib/asset-access.ts`:

```ts
/**
 * Single authorization rule for /api/assets/[id]. Pure so it is testable:
 * the route handler gathers the inputs, this decides.
 */
export function canAccessAsset(input: {
  hasSession: boolean;
  share: { enabled: boolean; passwordHash: string | null } | null;
  shareCookieValid: boolean;
}): boolean {
  if (input.hasSession) return true;
  if (!input.share?.enabled) return false;
  if (!input.share.passwordHash) return true;
  return input.shareCookieValid;
}
```

`lib/temp-password.ts`:

```ts
import { randomInt } from "node:crypto";

/** No 0/O/1/l/I — these get read aloud and retyped by humans. */
const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateTempPassword(): string {
  let out = "";
  for (let i = 0; i < 16; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}
```

`lib/share-token.ts`:

```ts
import { randomBytes } from "node:crypto";

/** 24 random bytes → 32 base64url chars. Unguessable share URL segment. */
export function generateShareToken(): string {
  return randomBytes(24).toString("base64url");
}
```

`lib/project-title.ts`:

```ts
const MAX = 60;

export function titleFromPrompt(prompt: string): string {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (!clean) return "Untitled model";
  if (clean.length <= MAX) return clean;
  const cut = clean.slice(0, MAX - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test`
Expected: all 5 files PASS.

- [ ] **Step 6: Verify gates and commit**

```bash
npx tsc --noEmit && npm run check:design
git add vitest.config.ts lib tests package.json package-lock.json
git commit -m "feat: pure domain libs for share auth, tokens and titles (TDD)"
```

---

### Task 3: Better Auth server, client, and master seed

**Files:**
- Create: `lib/auth.ts`, `lib/auth-client.ts`, `lib/session.ts`
- Create: `app/api/auth/[...all]/route.ts`
- Create: `scripts/seed-admin.ts`
- Modify: `package.json` (add `"seed:admin": "tsx scripts/seed-admin.ts"`)

**Interfaces:**
- Consumes: `prisma` from `@/lib/db`.
- Produces:
  - `auth` (Better Auth instance) from `@/lib/auth`
  - `authClient` from `@/lib/auth-client` (React client with admin plugin; methods used later: `authClient.signIn.email(...)`, `authClient.signOut()`)
  - `getSession(): Promise<Session | null>`, `requireSession(): Promise<Session>` (redirects to `/login`), `requireAdmin(): Promise<Session>` (throws on non-admin), `hasSessionCookie(): Promise<boolean>` from `@/lib/session` — where `Session = typeof auth.$Infer.Session`.

- [ ] **Step 1: Create `lib/auth.ts`**

```ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins/admin";
import { prisma } from "@/lib/db";

export const auth = betterAuth({
  appName: "Peter Imagine",
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 10,
  },
  user: {
    additionalFields: {
      mustChangePassword: {
        type: "boolean",
        defaultValue: false,
        input: false,
      },
    },
  },
  plugins: [admin()],
  rateLimit: {
    enabled: true,
    window: 60,
    max: 20,
  },
});
```

`BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` come from env — do not put them in config.

- [ ] **Step 2: Create `app/api/auth/[...all]/route.ts`**

```ts
import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

export const { GET, POST } = toNextJsHandler(auth.handler);
```

- [ ] **Step 3: Create `lib/auth-client.ts`**

```ts
"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

export const authClient = createAuthClient({
  plugins: [adminClient(), inferAdditionalFields<typeof auth>()],
});
```

- [ ] **Step 4: Create `lib/session.ts`**

```ts
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export type Session = typeof auth.$Infer.Session;

export async function getSession(): Promise<Session | null> {
  return auth.api.getSession({ headers: await headers() });
}

/** For pages/actions that require a signed-in user. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** For admin-only server actions. Throws — actions catch and return errors. */
export async function requireAdmin(): Promise<Session> {
  const session = await requireSession();
  if (session.user.role !== "admin") throw new Error("Admin only");
  return session;
}

/** Optimistic check for public pages (landing button target). Not proof of auth. */
export async function hasSessionCookie(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(
    jar.get("better-auth.session_token") ?? jar.get("__Secure-better-auth.session_token")
  );
}
```

- [ ] **Step 5: Create `scripts/seed-admin.ts`**

Signup is disabled, so the seed writes through Better Auth's internal context (correct scrypt hash, correct account row). Idempotent — safe to re-run.

```ts
import { auth } from "../lib/auth";
import { prisma } from "../lib/db";

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "admin") {
      await prisma.user.update({ where: { id: existing.id }, data: { role: "admin" } });
      console.log(`Promoted ${email} to admin.`);
    } else {
      console.log(`Admin ${email} already exists — nothing to do.`);
    }
    return;
  }

  const ctx = await auth.$context;
  const hash = await ctx.password.hash(password);
  const userId = crypto.randomUUID();

  await prisma.$transaction([
    prisma.user.create({
      data: {
        id: userId,
        email,
        name: "Peter",
        emailVerified: true,
        role: "admin",
      },
    }),
    prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        userId,
        providerId: "credential",
        accountId: userId,
        password: hash,
      },
    }),
  ]);

  console.log(`Created admin ${email}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
```

Add script: `"seed:admin": "tsx --env-file=.env scripts/seed-admin.ts"` (tsx is already a devDependency; `--env-file` loads `.env` outside Next).

- [ ] **Step 6: Run the seed and verify sign-in works end-to-end**

```bash
npm run seed:admin
```

Expected: `Created admin p33tcz@gmail.com.`

Start the dev server in the background (`npm run dev`), then:

```bash
curl -s http://localhost:3000/api/auth/ok
# → {"ok":true}
curl -s -X POST http://localhost:3000/api/auth/sign-in/email -H "Content-Type: application/json" -d "{\"email\":\"<ADMIN_EMAIL>\",\"password\":\"<ADMIN_PASSWORD>\"}" -i | findstr /i "set-cookie HTTP"
```

Expected: `HTTP/1.1 200` and a `set-cookie: better-auth.session_token=...` header. If sign-in returns 401 INVALID_EMAIL_OR_PASSWORD, the account-row shape is wrong — debug `scripts/seed-admin.ts` (check `providerId: "credential"` and that `ctx.password.hash` was used) rather than working around it.

- [ ] **Step 7: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add lib/auth.ts lib/auth-client.ts lib/session.ts app/api/auth scripts/seed-admin.ts package.json
git commit -m "feat: better-auth with admin plugin, disabled signup, master seed"
```

---

### Task 4: Login and forced change-password pages

**Files:**
- Create: `app/(public)/login/page.tsx`
- Create: `app/(gate)/change-password/page.tsx`
- Create: `components/auth/login-form.tsx`, `components/auth/change-password-form.tsx`
- Create: `app/actions/account.ts`

**Interfaces:**
- Consumes: `authClient` from `@/lib/auth-client`; `getSession` from `@/lib/session`; `auth` from `@/lib/auth`; `prisma`.
- Produces: `changePasswordAction(input: { currentPassword: string; newPassword: string }): Promise<{ ok: true } | { ok: false; message: string }>` from `@/app/actions/account`; routes `/login` and `/change-password`.

Note: route group folders `(public)` and `(gate)` are being created here for the first time; the root `app/page.tsx` is NOT moved yet (Task 5 does that). Route groups don't affect URLs, so `/login` works immediately.

- [ ] **Step 1: Create `app/actions/account.ts`**

```ts
"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

export type ActionResult = { ok: true } | { ok: false; message: string };

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult> {
  const session = await getSession();
  if (!session) return { ok: false, message: "Not signed in." };
  if (input.newPassword.length < 10) {
    return { ok: false, message: "New password must be at least 10 characters." };
  }
  try {
    await auth.api.changePassword({
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: true,
      },
      headers: await headers(),
    });
  } catch {
    return { ok: false, message: "Current password is incorrect." };
  }
  await prisma.user.update({
    where: { id: session.user.id },
    data: { mustChangePassword: false },
  });
  return { ok: true };
}
```

- [ ] **Step 2: Create `components/auth/login-form.tsx`**

Design: centered column, `max-w-[360px]`, card on `bg-ink-1` with `shadow-card border border-line rounded-lg p-8`. Mono eyebrow label above the form. Errors in `text-destructive text-body-sm` — never toast.

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Diamond } from "@/components/diamond";

function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const { error: signInError } = await authClient.signIn.email({ email, password });
    if (signInError) {
      setPending(false);
      setError(
        signInError.status === 403 && signInError.code === "BANNED_USER"
          ? "This account has been disabled."
          : "Wrong email or password."
      );
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <p className="text-body-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Diamond variant="spin" className="size-4" /> : null}
        Sign in
      </Button>
    </form>
  );
}

export { LoginForm };
```

- [ ] **Step 3: Create `app/(public)/login/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in — Peter Imagine" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <div className="rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="mb-6 font-mono text-label text-paper-3 uppercase">Sign in</p>
          <LoginForm />
        </div>
        <p className="mt-4 text-body-sm text-paper-2">Private workspace. Accounts are invite-only.</p>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Create `components/auth/change-password-form.tsx`**

Same visual pattern as LoginForm. Fields: current password, new password, confirm new password (client-checks match and ≥10 chars before calling the action). Calls `changePasswordAction`; on `{ ok: true }` → `router.push("/dashboard"); router.refresh()`. On error, show the returned `message` in `text-destructive`. Submit button label: "Set new password", pending state identical to LoginForm (spinner Diamond).

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Diamond } from "@/components/diamond";

function ChangePasswordForm() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (next.length < 10) return setError("New password must be at least 10 characters.");
    if (next !== confirm) return setError("Passwords do not match.");
    setPending(true);
    setError(null);
    const result = await changePasswordAction({ currentPassword: current, newPassword: next });
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="current">Current password</Label>
        <Input id="current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="next">New password</Label>
        <Input id="next" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">Repeat new password</Label>
        <Input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      {error && <p className="text-body-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Diamond variant="spin" className="size-4" /> : null}
        Set new password
      </Button>
    </form>
  );
}

export { ChangePasswordForm };
```

- [ ] **Step 5: Create `app/(gate)/change-password/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata = { title: "Change password — Peter Imagine" };

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <div className="rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="mb-2 font-mono text-label text-paper-3 uppercase">Change password</p>
          <p className="mb-6 text-body-sm text-paper-2">Your password was set by an admin. Choose your own before continuing.</p>
          <ChangePasswordForm />
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 6: Verify manually**

With the dev server running: visit `/login`, sign in with the seeded admin → lands on `/dashboard` (404 for now — that's expected, Task 8 builds it). Visit `/login` again → redirected to `/dashboard`.

- [ ] **Step 7: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add app/(public) app/(gate) components/auth app/actions/account.ts
git commit -m "feat: login and forced change-password pages"
```

---

### Task 5: Route restructure — generator to /new, guards, proxy

**Files:**
- Create: `components/generator/generator-client.tsx` (content moved from `app/page.tsx`)
- Create: `app/(app)/new/page.tsx`
- Create: `app/(app)/layout.tsx`
- Create: `app/(public)/page.tsx` (temporary placeholder landing — Task 12 replaces its content)
- Create: `proxy.ts` (repo root)
- Delete: `app/page.tsx`
- Modify: `types/generator.ts` (additive only)

**Interfaces:**
- Consumes: `getSession` from `@/lib/session`; `prisma`; the untouched panels/actions.
- Produces:
  - `GeneratorClient` component with props `{ initialPrompt?: string; updateProjectId?: string }` — Task 6 extends it.
  - `(app)` layout guarding `/new`, `/dashboard`, `/projects/*`: redirects anonymous → `/login`, flagged users → `/change-password`.
  - Additive `GeneratorState` fields: `saveState: "idle" | "saving" | "saved" | "save_error"`, `projectId: string | null` (wired in Task 6, declared here so the move compiles once).

- [ ] **Step 1: Move the generator client**

Move the entire content of `app/page.tsx` to `components/generator/generator-client.tsx`, then delete `app/page.tsx`. In the new file make exactly these changes:

1. Rename `Page` → `GeneratorClient`, change `export default function` → `function`, and add at the bottom: `export { GeneratorClient };`
2. Give it props and use them:

```tsx
function GeneratorClient({
  initialPrompt = "",
  updateProjectId,
}: {
  initialPrompt?: string;
  updateProjectId?: string;
}) {
  const [state, dispatch] = useReducer(reducer, {
    ...initialState,
    prompt: initialPrompt,
    saveState: "idle",
    projectId: null,
  });
  // ...rest unchanged
```

3. In `types/generator.ts`, extend `GeneratorState` with:

```ts
  saveState: "idle" | "saving" | "saved" | "save_error";
  projectId: string | null;
```

and add to `initialState` in generator-client.tsx: `saveState: "idle", projectId: null`. Add three members to `GeneratorAction`:

```ts
| { type: "SAVE_START" }
| { type: "SAVE_SUCCESS"; payload: { projectId: string } }
| { type: "SAVE_FAILURE" }
```

and three reducer cases (RESET already restores `initialState`, which now includes the new fields):

```ts
case "SAVE_START":
  return { ...state, saveState: "saving" };
case "SAVE_SUCCESS":
  return { ...state, saveState: "saved", projectId: action.payload.projectId };
case "SAVE_FAILURE":
  return { ...state, saveState: "save_error" };
```

Nothing else in the reducer, panels, or handlers changes in this task.

- [ ] **Step 2: Create `app/(app)/layout.tsx`**

```tsx
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.user.mustChangePassword) redirect("/change-password");
  return <>{children}</>;
}
```

No chrome — each page brings its own shell, so `/new` keeps its exact current look.

- [ ] **Step 3: Create `app/(app)/new/page.tsx`**

```tsx
import { prisma } from "@/lib/db";
import { GeneratorClient } from "@/components/generator/generator-client";

export const metadata = { title: "New — Peter Imagine" };

export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  let initialPrompt = "";
  let updateProjectId: string | undefined;

  if (from) {
    const project = await prisma.project.findUnique({ where: { id: from } });
    if (project) {
      initialPrompt = project.prompt;
      updateProjectId = project.id;
    }
  }

  return <GeneratorClient key={updateProjectId ?? "new"} initialPrompt={initialPrompt} updateProjectId={updateProjectId} />;
}
```

- [ ] **Step 4: Create the placeholder landing `app/(public)/page.tsx`**

```tsx
import Link from "next/link";
import { hasSessionCookie } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const signedIn = await hasSessionCookie();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-6">
      <Diamond variant="solid" glyph="diamond" className="size-10 text-paper-1" />
      <h1 className="font-display text-display-xl text-paper-1">Peter imagine</h1>
      <Button size="lg" asChild>
        <Link href={signedIn ? "/dashboard" : "/login"}>Enter</Link>
      </Button>
    </main>
  );
}
```

- [ ] **Step 5: Create `proxy.ts` at the repo root**

Optimistic cookie check only — the `(app)` layout does the real verification.

```ts
import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export default function proxy(request: NextRequest) {
  const sessionCookie = getSessionCookie(request);
  if (!sessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/new/:path*", "/projects/:path*"],
};
```

Contingency: if the dev server does not pick up `proxy.ts` (no redirect happens), rename the file to `middleware.ts` and the function to `export function middleware` — identical body. Next 16.1 accepts proxy.ts; middleware.ts still works with a deprecation warning.

- [ ] **Step 6: Verify manually**

Dev server: anonymous visit to `/new` → redirected to `/login`. Sign in → `/new` shows the generator exactly as it looked at `/` before (run a full generation later; visual check is enough here). `/` shows the placeholder landing; Enter goes to `/dashboard` when signed in, `/login` otherwise.

- [ ] **Step 7: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: route groups, auth guards, generator moved to /new"
```

---

### Task 6: saveProject action + generator persistence

**Files:**
- Create: `app/actions/save-project.ts`
- Modify: `components/generator/generator-client.tsx`
- Modify: `components/panels/model-panel.tsx`

**Interfaces:**
- Consumes: `requireSession`, `prisma`, `titleFromPrompt`.
- Produces: `saveProjectAction(input: SaveProjectInput): Promise<SaveProjectResult>` where:

```ts
type SaveProjectInput = {
  prompt: string;
  renderBase64: string;
  renderMimeType: string;
  modelUrl: string;          // fal.ai result URL, downloaded server-side
  updateProjectId?: string;  // set → replace that project's assets instead of creating
};
type SaveProjectResult = { ok: true; projectId: string } | { ok: false; message: string };
```

- [ ] **Step 1: Create `app/actions/save-project.ts`**

```ts
"use server";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { titleFromPrompt } from "@/lib/project-title";

const MAX_GLB_BYTES = 50 * 1024 * 1024;
/** The model URL comes from client state — only fetch from fal's CDN hosts. */
const ALLOWED_MODEL_HOST_SUFFIXES = [".fal.media", ".fal.ai", ".fal.run"];

export type SaveProjectInput = {
  prompt: string;
  renderBase64: string;
  renderMimeType: string;
  modelUrl: string;
  updateProjectId?: string;
};

export type SaveProjectResult = { ok: true; projectId: string } | { ok: false; message: string };

export async function saveProjectAction(input: SaveProjectInput): Promise<SaveProjectResult> {
  const session = await requireSession();

  let host: string;
  try {
    const url = new URL(input.modelUrl);
    if (url.protocol !== "https:") throw new Error();
    host = url.hostname;
  } catch {
    return { ok: false, message: "Invalid model URL." };
  }
  if (!ALLOWED_MODEL_HOST_SUFFIXES.some((s) => host === s.slice(1) || host.endsWith(s))) {
    return { ok: false, message: "Model URL host not allowed." };
  }

  let glb: Buffer;
  try {
    const res = await fetch(input.modelUrl);
    if (!res.ok) return { ok: false, message: `Model download failed (${res.status}).` };
    glb = Buffer.from(await res.arrayBuffer());
  } catch {
    return { ok: false, message: "Model download failed." };
  }
  if (glb.byteLength > MAX_GLB_BYTES) {
    return { ok: false, message: "Model is larger than 50 MB." };
  }
  if (glb.byteLength === 0) return { ok: false, message: "Model file is empty." };

  const render = Buffer.from(input.renderBase64, "base64");
  if (render.byteLength === 0) return { ok: false, message: "Render image is empty." };

  try {
    const projectId = await prisma.$transaction(async (tx) => {
      const renderAsset = await tx.asset.create({
        data: { data: render, mimeType: input.renderMimeType, sizeBytes: render.byteLength },
      });
      const modelAsset = await tx.asset.create({
        data: { data: glb, mimeType: "model/gltf-binary", sizeBytes: glb.byteLength },
      });

      if (input.updateProjectId) {
        const existing = await tx.project.findUnique({ where: { id: input.updateProjectId } });
        if (!existing) throw new Error("Project to update no longer exists.");
        await tx.project.update({
          where: { id: existing.id },
          data: {
            prompt: input.prompt,
            renderAssetId: renderAsset.id,
            modelAssetId: modelAsset.id,
          },
        });
        await tx.asset.deleteMany({
          where: { id: { in: [existing.renderAssetId, existing.modelAssetId] } },
        });
        return existing.id;
      }

      const project = await tx.project.create({
        data: {
          title: titleFromPrompt(input.prompt),
          prompt: input.prompt,
          renderAssetId: renderAsset.id,
          modelAssetId: modelAsset.id,
          createdById: session.user.id,
        },
      });
      return project.id;
    });
    return { ok: true, projectId };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Saving failed." };
  }
}
```

- [ ] **Step 2: Wire saving into `generator-client.tsx`**

Add a save handler and call it after a successful model generation. Replace `handleGenerateModel` with:

```tsx
  async function handleSaveProject(modelUrl: string) {
    dispatch({ type: "SAVE_START" });
    const result = await saveProjectAction({
      prompt: state.prompt,
      renderBase64: state.renderBase64!,
      renderMimeType: state.renderMimeType!,
      modelUrl,
      updateProjectId,
    });
    if (result.ok) {
      dispatch({ type: "SAVE_SUCCESS", payload: { projectId: result.projectId } });
    } else {
      dispatch({ type: "SAVE_FAILURE" });
    }
  }

  async function handleGenerateModel() {
    dispatch({ type: "START_MODEL" });
    try {
      const { url } = await generateModelAction(state.renderDataUri!);
      dispatch({ type: "MODEL_SUCCESS", payload: { url } });
      void handleSaveProject(url);
    } catch (err) {
      dispatch({ type: "MODEL_FAILURE", payload: { message: String(err) } });
    }
  }
```

Import `saveProjectAction` at the top. Update the ModelPanel usage in the render:

```tsx
{state.phase === "complete" && state.modelUrl && state.renderDataUri && (
  <ModelPanel
    modelUrl={state.modelUrl}
    renderDataUri={state.renderDataUri}
    saveState={state.saveState}
    projectId={state.projectId}
    onRetrySave={() => void handleSaveProject(state.modelUrl!)}
    onReset={() => dispatch({ type: "RESET" })}
  />
)}
```

- [ ] **Step 3: Extend `components/panels/model-panel.tsx`**

Add props `saveState: "idle" | "saving" | "saved" | "save_error"`, `projectId: string | null`, `onRetrySave: () => void`. Below the existing button row (before the "Send the .glb to your team" line), add a save status row. Keep everything already there untouched.

```tsx
      <div className="flex items-center gap-3 border-t border-line-subtle pt-4">
        {saveState === "saving" && (
          <>
            <Diamond variant="spin" className="size-4 text-paper-1" />
            <p className="font-mono text-label text-paper-3 uppercase">Saving project</p>
          </>
        )}
        {saveState === "saved" && projectId && (
          <>
            <p className="font-mono text-label text-paper-3 uppercase">Saved</p>
            <Button size="sm" variant="outline" asChild className="ml-auto">
              <Link href={`/projects/${projectId}`}>Open project</Link>
            </Button>
          </>
        )}
        {saveState === "save_error" && (
          <>
            <p className="text-body-sm text-destructive">Saving failed. The model is still here.</p>
            <Button size="sm" variant="outline" className="ml-auto" onClick={onRetrySave}>
              Retry save
            </Button>
          </>
        )}
      </div>
```

Imports to add: `Link` from `next/link`, `Diamond` from `@/components/diamond`.
Note: `text-destructive` sits on `bg-ink-1` (the panel's card context) — allowed (ink-0/1 only).

- [ ] **Step 4: Verify with a real generation**

Dev server, signed in, `/new`: run a full generation (prompt → approve → model). Expected: after the model appears, "Saving project" then "Saved" + "Open project" button (target 404s until Task 10 — fine). Check the DB:

```bash
npx prisma studio
```

Expected: 1 Project row, 2 Asset rows with plausible `sizeBytes`.

- [ ] **Step 5: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add app/actions/save-project.ts components/generator components/panels/model-panel.tsx types/generator.ts
git commit -m "feat: persist completed generations as projects"
```

---

### Task 7: Asset streaming route

**Files:**
- Create: `app/api/assets/[id]/route.ts`

**Interfaces:**
- Consumes: `prisma`, `getSession`, `canAccessAsset`, `shareCookieName`, `verifyShareCookie`.
- Produces: `GET /api/assets/:id` → asset bytes with `Content-Type`, `Content-Length`, `Cache-Control: private, max-age=31536000, immutable`; 401/404 otherwise. All later UI references assets as `/api/assets/${assetId}`.

- [ ] **Step 1: Create `app/api/assets/[id]/route.ts`**

```ts
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { canAccessAsset } from "@/lib/asset-access";
import { shareCookieName, verifyShareCookie } from "@/lib/share-cookie";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const asset = await prisma.asset.findUnique({ where: { id } });
  if (!asset) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const project = await prisma.project.findFirst({
    where: { OR: [{ renderAssetId: id }, { modelAssetId: id }] },
    include: { share: true },
  });

  const session = await getSession();
  const share = project?.share ?? null;

  let shareCookieValid = false;
  if (share?.enabled && share.passwordHash) {
    const cookie = request.cookies.get(shareCookieName(share.token))?.value;
    shareCookieValid = Boolean(
      cookie && verifyShareCookie(cookie, share.token, share.passwordHash, process.env.BETTER_AUTH_SECRET!)
    );
  }

  const allowed = canAccessAsset({
    hasSession: Boolean(session),
    share: share ? { enabled: share.enabled, passwordHash: share.passwordHash } : null,
    shareCookieValid,
  });
  if (!allowed) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return new NextResponse(new Uint8Array(asset.data), {
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Length": String(asset.sizeBytes),
      // Asset rows are immutable — replacement always creates a new id.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
```

- [ ] **Step 2: Verify manually**

With the project from Task 6 in the DB, grab an asset id from Prisma Studio, then:

- Signed-in browser: `http://localhost:3000/api/assets/<renderAssetId>` renders the PNG.
- `curl -s -o NUL -w "%{http_code}" http://localhost:3000/api/assets/<id>` (no cookie) → `401`.
- Nonexistent id → `404`.

- [ ] **Step 3: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add app/api/assets
git commit -m "feat: authorized asset streaming from postgres"
```

---

### Task 8: Dashboard — project grid + CRUD

**Files:**
- Create: `app/(app)/dashboard/page.tsx`
- Create: `components/dashboard/project-card.tsx`, `components/dashboard/rename-dialog.tsx`
- Create: `app/actions/projects.ts`
- Modify: `app/globals.css` (stagger animation class)

**Interfaces:**
- Consumes: `prisma`, `requireSession`, `getSession`.
- Produces server actions in `@/app/actions/projects`:
  - `renameProjectAction(projectId: string, title: string): Promise<ActionResult>`
  - `deleteProjectAction(projectId: string): Promise<ActionResult>`
  - (`ActionResult` re-exported type: `{ ok: true } | { ok: false; message: string }`)
- Produces `ProjectCard` props contract used by Task 9's page composition:

```ts
type ProjectCardData = {
  id: string;
  title: string;
  createdAt: string;      // preformatted, e.g. "27 Jul 2026"
  renderAssetId: string;
  shareEnabled: boolean;
};
```

- [ ] **Step 1: Create `app/actions/projects.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

export type ActionResult = { ok: true } | { ok: false; message: string };

export async function renameProjectAction(projectId: string, title: string): Promise<ActionResult> {
  await requireSession();
  const clean = title.trim();
  if (!clean) return { ok: false, message: "Title cannot be empty." };
  if (clean.length > 120) return { ok: false, message: "Title is too long (max 120)." };
  try {
    await prisma.project.update({ where: { id: projectId }, data: { title: clean } });
  } catch {
    return { ok: false, message: "Project not found." };
  }
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

export async function updateNotesAction(projectId: string, notesMd: string): Promise<ActionResult> {
  await requireSession();
  if (notesMd.length > 100_000) return { ok: false, message: "Notes are too long." };
  try {
    await prisma.project.update({ where: { id: projectId }, data: { notesMd } });
  } catch {
    return { ok: false, message: "Project not found." };
  }
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

export async function deleteProjectAction(projectId: string): Promise<ActionResult> {
  await requireSession();
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return { ok: false, message: "Project not found." };
  await prisma.$transaction([
    prisma.project.delete({ where: { id: projectId } }), // Share cascades
    prisma.asset.deleteMany({ where: { id: { in: [project.renderAssetId, project.modelAssetId] } } }),
  ]);
  revalidatePath("/dashboard");
  return { ok: true };
}
```

(`updateNotesAction` is consumed by Task 10 — it lives here because it's project CRUD.)

- [ ] **Step 2: Add the stagger entrance to `app/globals.css`**

Append after the `.phase-enter` block:

```css
/* Dashboard card entrance — same 180ms language, staggered by inline delay. */
.stagger-enter {
  animation: phase-in 180ms cubic-bezier(0.2, 0, 0, 1) both;
  animation-delay: var(--stagger-delay, 0ms);
}

@media (prefers-reduced-motion: reduce) {
  .stagger-enter {
    animation-name: phase-fade;
    animation-delay: 0ms;
  }
}
```

- [ ] **Step 3: Create `components/dashboard/rename-dialog.tsx`**

A controlled dialog using the existing `components/ui/alert-dialog.tsx` primitives is the wrong semantic — but there is no `dialog.tsx` in ui/. Add it via shadcn (matches the project's Radix setup):

```bash
npx shadcn@latest add dialog
```

Then check the generated `components/ui/dialog.tsx` for design-rule violations (`npm run check:design`) — if it uses banned classes, replace them with tokens (typical fix: none needed; shadcn dialog is neutral).

```tsx
"use client";

import { useState } from "react";
import { renameProjectAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function RenameDialog({ projectId, currentTitle, children }: {
  projectId: string;
  currentTitle: string;
  children: React.ReactNode; // trigger
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(currentTitle);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setPending(true);
    setError(null);
    const result = await renameProjectAction(projectId, title);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setTitle(currentTitle); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Rename project</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="project-title">Title</Label>
          <Input id="project-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          {error && <p className="text-body-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={pending}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { RenameDialog };
```

- [ ] **Step 4: Create `components/dashboard/project-card.tsx`**

```tsx
"use client";

import Link from "next/link";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteProjectAction } from "@/app/actions/projects";
import { RenameDialog } from "@/components/dashboard/rename-dialog";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type ProjectCardData = {
  id: string;
  title: string;
  createdAt: string;
  renderAssetId: string;
  shareEnabled: boolean;
};

function ProjectCard({ project, index }: { project: ProjectCardData; index: number }) {
  const [deleting, setDeleting] = useState(false);

  return (
    <div
      className="stagger-enter group relative flex flex-col overflow-hidden rounded-lg border border-line bg-ink-1 shadow-card"
      style={{ "--stagger-delay": `${Math.min(index, 12) * 40}ms` } as React.CSSProperties}
    >
      <Link href={`/projects/${project.id}`} className="block">
        <div className="aspect-square w-full bg-ink-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/assets/${project.renderAssetId}`}
            alt={project.title}
            className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
            loading="lazy"
          />
        </div>
      </Link>
      <div className="flex items-start gap-2 p-4">
        <div className="min-w-0 flex-1">
          <Link href={`/projects/${project.id}`} className="block truncate text-body text-paper-1 hover:underline">
            {project.title}
          </Link>
          <div className="mt-1 flex items-center gap-2">
            <p className="font-mono text-label text-paper-3 uppercase">{project.createdAt}</p>
            {project.shareEnabled && (
              <span className="flex items-center gap-1 font-mono text-label text-paper-3 uppercase">
                <Diamond variant="outline" glyph="gem" className="size-3" />
                Shared
              </span>
            )}
          </div>
        </div>
        <RenameDialog projectId={project.id} currentTitle={project.title}>
          <Button size="icon-sm" variant="ghost" aria-label="Rename">
            <Pencil />
          </Button>
        </RenameDialog>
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
    </div>
  );
}

export { ProjectCard };
```

If `Button` has no `icon-sm` size variant, check `components/ui/button.tsx` for the available size keys and use the closest icon size (`icon` or `icon-lg`) — do not add new variants.

- [ ] **Step 5: Create `app/(app)/dashboard/page.tsx`**

```tsx
import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import { ProjectCard, type ProjectCardData } from "@/components/dashboard/project-card";
import { PeopleSection } from "@/components/dashboard/people-section";

export const metadata = { title: "Dashboard — Peter Imagine" };

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function DashboardPage() {
  const session = await requireSession();
  const isAdmin = session.user.role === "admin";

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
    <main className="mx-auto w-full max-w-[1200px] px-6 py-10 md:px-12 md:py-16">
      <header className="mb-10 flex items-center gap-4">
        <Diamond variant="solid" glyph="diamond" className="size-6 text-paper-1" />
        <h1 className="font-display text-display-lg text-paper-1">Peter imagine</h1>
        <Button size="lg" className="ml-auto" asChild>
          <Link href="/new">
            <Plus />
            New
          </Link>
        </Button>
      </header>
      <hr className="mb-10 border-line-subtle" />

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

      {isAdmin && <PeopleSection />}
    </main>
  );
}
```

`PeopleSection` doesn't exist yet — for THIS task create a stub so it compiles, Task 9 fills it:

```tsx
// components/dashboard/people-section.tsx  (stub — replaced in the next task)
function PeopleSection() {
  return null;
}
export { PeopleSection };
```

- [ ] **Step 6: Verify manually**

Signed in, `/dashboard`: the Task 6 project appears with its render thumbnail, staggered entrance plays. Rename works and persists. Delete works (card disappears; Asset rows gone in Prisma Studio). Empty state shows after deleting everything (generate a new one afterwards for later tasks).

- [ ] **Step 7: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: dashboard with project grid, rename and delete"
```

---

### Task 9: People — admin user management

**Files:**
- Create: `app/actions/users.ts`
- Replace: `components/dashboard/people-section.tsx` (the stub)
- Create: `components/dashboard/invite-dialog.tsx`

**Interfaces:**
- Consumes: `auth` API (`auth.api.createUser`, `auth.api.banUser`, `auth.api.unbanUser`, `auth.api.setUserPassword`, `auth.api.revokeUserSessions`), `requireAdmin`, `prisma`, `generateTempPassword`.
- Produces server actions in `@/app/actions/users`:
  - `inviteUserAction(input: { email: string; name: string }): Promise<{ ok: true; tempPassword: string } | { ok: false; message: string }>`
  - `setUserDisabledAction(userId: string, disabled: boolean): Promise<ActionResult>`
  - `resetUserPasswordAction(userId: string): Promise<{ ok: true; tempPassword: string } | { ok: false; message: string }>`
- `PeopleSection` is a server component fetching users itself (no props) — the dashboard already renders it.

- [ ] **Step 1: Create `app/actions/users.ts`**

```ts
"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { generateTempPassword } from "@/lib/temp-password";
import type { ActionResult } from "@/app/actions/projects";

export type InviteResult = { ok: true; tempPassword: string } | { ok: false; message: string };

export async function inviteUserAction(input: { email: string; name: string }): Promise<InviteResult> {
  try {
    await requireAdmin();
  } catch {
    return { ok: false, message: "Admin only." };
  }
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  if (await prisma.user.findUnique({ where: { email } })) {
    return { ok: false, message: "A user with this email already exists." };
  }

  const tempPassword = generateTempPassword();
  try {
    await auth.api.createUser({
      body: {
        email,
        password: tempPassword,
        name: input.name.trim() || email.split("@")[0],
        role: "user",
      },
      headers: await headers(),
    });
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Could not create the user." };
  }
  // Deterministic regardless of plugin data-passthrough behavior:
  await prisma.user.update({ where: { email }, data: { mustChangePassword: true } });
  revalidatePath("/dashboard");
  return { ok: true, tempPassword };
}

export async function setUserDisabledAction(userId: string, disabled: boolean): Promise<ActionResult> {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return { ok: false, message: "Admin only." };
  }
  if (userId === session.user.id) return { ok: false, message: "You cannot disable yourself." };
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "User not found." };
  if (target.role === "admin") return { ok: false, message: "Admins cannot be disabled." };

  try {
    if (disabled) {
      await auth.api.banUser({ body: { userId }, headers: await headers() });
      await auth.api.revokeUserSessions({ body: { userId }, headers: await headers() });
    } else {
      await auth.api.unbanUser({ body: { userId }, headers: await headers() });
    }
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Operation failed." };
  }
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function resetUserPasswordAction(userId: string): Promise<InviteResult> {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return { ok: false, message: "Admin only." };
  }
  if (userId === session.user.id) return { ok: false, message: "Change your own password from /change-password." };
  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) return { ok: false, message: "User not found." };
  if (target.role === "admin") return { ok: false, message: "Admin passwords cannot be reset here." };

  const tempPassword = generateTempPassword();
  try {
    await auth.api.setUserPassword({ body: { userId, newPassword: tempPassword }, headers: await headers() });
    await auth.api.revokeUserSessions({ body: { userId }, headers: await headers() });
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Reset failed." };
  }
  await prisma.user.update({ where: { id: userId }, data: { mustChangePassword: true } });
  return { ok: true, tempPassword };
}
```

- [ ] **Step 2: Create `components/dashboard/invite-dialog.tsx`**

The one-time password reveal: after a successful invite (or reset), the dialog switches to a reveal state showing the temp password in `font-mono` with a copy button. Closing it discards the password forever — say so in the UI.

```tsx
"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { inviteUserAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function TempPasswordReveal({ email, tempPassword, onDone }: {
  email: string;
  tempPassword: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-paper-2">
        Send this password to <span className="text-paper-1">{email}</span> yourself. It is shown only once — they must change it at first sign-in.
      </p>
      <div className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 p-3">
        <code className="flex-1 font-mono text-body text-paper-1">{tempPassword}</code>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(tempPassword);
            setCopied(true);
          }}
        >
          <Copy />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <DialogFooter>
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </div>
  );
}

function InviteDialog({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  function reset() {
    setEmail(""); setName(""); setError(null); setTempPassword(null); setPending(false);
  }

  async function handleInvite() {
    setPending(true);
    setError(null);
    const result = await inviteUserAction({ email, name });
    setPending(false);
    if (!result.ok) return setError(result.message);
    setTempPassword(result.tempPassword);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Invite a collaborator</DialogTitle></DialogHeader>
        {tempPassword ? (
          <TempPasswordReveal email={email} tempPassword={tempPassword} onDone={() => setOpen(false)} />
        ) : (
          <>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-name">Name (optional)</Label>
                <Input id="invite-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              {error && <p className="text-body-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleInvite} disabled={pending}>Create account</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { InviteDialog, TempPasswordReveal };
```

- [ ] **Step 3: Replace `components/dashboard/people-section.tsx`**

Server component + a small client row component in the same file is fine here (one file, one purpose: the people list).

```tsx
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { InviteDialog } from "@/components/dashboard/invite-dialog";
import { PersonRow } from "@/components/dashboard/person-row";

async function PeopleSection() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, banned: true, mustChangePassword: true },
  });

  return (
    <section className="mt-16">
      <div className="mb-6 flex items-center gap-4">
        <h2 className="font-display text-display-md text-paper-1">People</h2>
        <InviteDialog>
          <Button size="sm" variant="outline" className="ml-auto">
            <UserPlus />
            Invite
          </Button>
        </InviteDialog>
      </div>
      <hr className="mb-2 border-line-subtle" />
      <ul>
        {users.map((user) => (
          <PersonRow key={user.id} user={user} />
        ))}
      </ul>
    </section>
  );
}

export { PeopleSection };
```

- [ ] **Step 4: Create `components/dashboard/person-row.tsx`**

```tsx
"use client";

import { useState } from "react";
import { KeyRound, Ban, RotateCcw } from "lucide-react";
import { setUserDisabledAction, resetUserPasswordAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TempPasswordReveal } from "@/components/dashboard/invite-dialog";

type PersonData = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  mustChangePassword: boolean;
};

function PersonRow({ user }: { user: PersonData }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState<string | null>(null);
  const isAdmin = user.role === "admin";

  async function handleToggleDisabled() {
    setPending(true);
    setError(null);
    const result = await setUserDisabledAction(user.id, !user.banned);
    setPending(false);
    if (!result.ok) setError(result.message);
  }

  async function handleReset() {
    setPending(true);
    setError(null);
    const result = await resetUserPasswordAction(user.id);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setResetPassword(result.tempPassword);
  }

  return (
    <li className="flex items-center gap-4 border-b border-line-subtle py-3">
      <div className="min-w-0 flex-1">
        <p className={`truncate text-body ${user.banned ? "text-paper-4" : "text-paper-1"}`}>
          {user.name} <span className="text-paper-2">· {user.email}</span>
        </p>
        <p className="mt-0.5 font-mono text-label text-paper-3 uppercase">
          {isAdmin ? "Master" : user.banned ? "Disabled" : user.mustChangePassword ? "Invited — awaiting first sign-in" : "Collaborator"}
        </p>
      </div>
      {error && <p className="text-body-sm text-destructive">{error}</p>}
      {!isAdmin && (
        <>
          <Button size="sm" variant="ghost" disabled={pending} onClick={handleReset} aria-label={`Reset password for ${user.email}`}>
            <KeyRound />
            Reset password
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={handleToggleDisabled} aria-label={user.banned ? `Enable ${user.email}` : `Disable ${user.email}`}>
            {user.banned ? <RotateCcw /> : <Ban />}
            {user.banned ? "Enable" : "Disable"}
          </Button>
        </>
      )}
      <Dialog open={resetPassword !== null} onOpenChange={(o) => !o && setResetPassword(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>New temporary password</DialogTitle></DialogHeader>
          {resetPassword && (
            <TempPasswordReveal email={user.email} tempPassword={resetPassword} onDone={() => setResetPassword(null)} />
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
}

export { PersonRow };
```

- [ ] **Step 5: Verify the full invite lifecycle manually**

1. As admin on `/dashboard`: Invite with a second email you control conceptually (e.g. `collab@test.local`) → temp password revealed → copy it.
2. Open a private/incognito window → `/login` with the temp password → forced to `/change-password` → set a new password → lands on `/dashboard`, sees the same projects (shared workspace), does NOT see the People section.
3. Back as admin: Disable the collaborator → in the incognito window, any navigation kicks them out (session revoked); `/login` with their password now fails with the disabled message.
4. Enable again, Reset password → new temp works, forced change again.
5. Confirm the Master row has no Disable/Reset buttons.

- [ ] **Step 6: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: admin user management with one-time temp password reveal"
```

---

### Task 10: Project detail page — notes editor + share panel

**Files:**
- Create: `app/(app)/projects/[id]/page.tsx`
- Create: `components/markdown/markdown-view.tsx`, `components/markdown/notes-editor.tsx`
- Create: `components/share/share-panel.tsx`
- Create: `app/actions/share.ts`
- Modify: `app/globals.css` (markdown typography block)

**Interfaces:**
- Consumes: `prisma`, `requireSession`, `updateNotesAction` + `renameProjectAction` from `@/app/actions/projects`, `hashSharePassword`, `generateShareToken`, `ModelViewer` from `@/components/model-viewer/model-viewer`.
- Produces server actions in `@/app/actions/share`:
  - `setShareEnabledAction(projectId: string, enabled: boolean): Promise<{ ok: true; token: string } | { ok: false; message: string }>`
  - `setSharePasswordAction(projectId: string, password: string | null): Promise<ActionResult>` (null removes the password)
  - `regenerateShareTokenAction(projectId: string): Promise<{ ok: true; token: string } | { ok: false; message: string }>`
- Produces `MarkdownView({ markdown: string })` — reused by Task 11.

- [ ] **Step 1: Install markdown deps**

```bash
npm install react-markdown remark-gfm
```

- [ ] **Step 2: Create `app/actions/share.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { hashSharePassword } from "@/lib/share-password";
import { generateShareToken } from "@/lib/share-token";
import type { ActionResult } from "@/app/actions/projects";

export type ShareTokenResult = { ok: true; token: string } | { ok: false; message: string };

export async function setShareEnabledAction(projectId: string, enabled: boolean): Promise<ShareTokenResult> {
  await requireSession();
  const project = await prisma.project.findUnique({ where: { id: projectId }, include: { share: true } });
  if (!project) return { ok: false, message: "Project not found." };

  const share = project.share
    ? await prisma.share.update({ where: { projectId }, data: { enabled } })
    : await prisma.share.create({ data: { projectId, token: generateShareToken(), enabled } });

  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
  return { ok: true, token: share.token };
}

export async function setSharePasswordAction(projectId: string, password: string | null): Promise<ActionResult> {
  await requireSession();
  const share = await prisma.share.findUnique({ where: { projectId } });
  if (!share) return { ok: false, message: "Enable sharing first." };
  if (password !== null && password.length < 4) {
    return { ok: false, message: "Password must be at least 4 characters." };
  }
  await prisma.share.update({
    where: { projectId },
    data: { passwordHash: password === null ? null : hashSharePassword(password) },
  });
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

export async function regenerateShareTokenAction(projectId: string): Promise<ShareTokenResult> {
  await requireSession();
  const share = await prisma.share.findUnique({ where: { projectId } });
  if (!share) return { ok: false, message: "Enable sharing first." };
  const updated = await prisma.share.update({
    where: { projectId },
    data: { token: generateShareToken() },
  });
  revalidatePath(`/projects/${projectId}`);
  return { ok: true, token: updated.token };
}
```

- [ ] **Step 3: Markdown rendering — `components/markdown/markdown-view.tsx` + CSS**

```tsx
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Raw HTML in the markdown is NOT rendered (react-markdown default) — keep it that way. */
function MarkdownView({ markdown }: { markdown: string }) {
  if (!markdown.trim()) {
    return <p className="text-body-sm text-paper-2">No notes yet.</p>;
  }
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{markdown}</ReactMarkdown>
    </div>
  );
}

export { MarkdownView };
```

Append to `app/globals.css` (tokens only — no hex):

```css
/* Long-form markdown (share page + notes preview). Switzer body, tokens only. */
.markdown-body {
  color: var(--paper-2);
  font-size: var(--text-body);
  line-height: 1.7;
}
.markdown-body h1,
.markdown-body h2,
.markdown-body h3 {
  color: var(--paper-1);
  font-weight: 600;
  margin: 1.5em 0 0.5em;
}
.markdown-body h1 { font-size: 1.25rem; }
.markdown-body h2 { font-size: 1.1rem; }
.markdown-body h3 { font-size: 1rem; }
.markdown-body p { margin: 0.75em 0; }
.markdown-body a { color: var(--paper-1); text-decoration: underline; text-underline-offset: 2px; }
.markdown-body strong { color: var(--paper-1); font-weight: 600; }
.markdown-body ul, .markdown-body ol { margin: 0.75em 0; padding-left: 1.25em; }
.markdown-body ul { list-style: square; }
.markdown-body ol { list-style: decimal; }
.markdown-body li { margin: 0.25em 0; }
.markdown-body code {
  font-family: var(--font-fragment-mono);
  font-size: 0.85em;
  background: var(--ink-2);
  border-radius: 0.125rem;
  padding: 0.1em 0.35em;
}
.markdown-body pre {
  background: var(--ink-2);
  border: 1px solid var(--line-subtle);
  border-radius: 0.25rem;
  padding: 1em;
  overflow-x: auto;
  margin: 1em 0;
}
.markdown-body pre code { background: none; padding: 0; }
.markdown-body blockquote {
  border-left: 2px solid var(--line-strong);
  padding-left: 1em;
  margin: 1em 0;
}
.markdown-body hr { border-color: var(--line-subtle); margin: 1.5em 0; }
.markdown-body table { border-collapse: collapse; margin: 1em 0; width: 100%; }
.markdown-body th, .markdown-body td {
  border: 1px solid var(--line);
  padding: 0.4em 0.75em;
  text-align: left;
}
.markdown-body th { color: var(--paper-1); }
```

- [ ] **Step 4: Create `components/markdown/notes-editor.tsx`**

```tsx
"use client";

import { useState } from "react";
import { updateNotesAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownView } from "@/components/markdown/markdown-view";

function NotesEditor({ projectId, initialNotes }: { projectId: string; initialNotes: string }) {
  const [notes, setNotes] = useState(initialNotes);
  const [savedNotes, setSavedNotes] = useState(initialNotes);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = notes !== savedNotes;

  async function handleSave() {
    setPending(true);
    setError(null);
    const result = await updateNotesAction(projectId, notes);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setSavedNotes(notes);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <p className="font-mono text-label text-paper-3 uppercase">Notes · Markdown</p>
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant={mode === "write" ? "secondary" : "ghost"} onClick={() => setMode("write")}>
            Write
          </Button>
          <Button size="sm" variant={mode === "preview" ? "secondary" : "ghost"} onClick={() => setMode("preview")}>
            Preview
          </Button>
        </div>
      </div>
      {mode === "write" ? (
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anything the person opening the share link should know…"
          className="min-h-[280px] font-sans text-body"
        />
      ) : (
        <div className="min-h-[280px] rounded-lg border border-line bg-ink-1 p-4">
          <MarkdownView markdown={notes} />
        </div>
      )}
      <div className="flex items-center gap-3">
        {error && <p className="text-body-sm text-destructive">{error}</p>}
        {dirty && <p className="font-mono text-label text-paper-3 uppercase">Unsaved changes</p>}
        <Button size="sm" className="ml-auto" disabled={!dirty || pending} onClick={handleSave}>
          Save notes
        </Button>
      </div>
    </div>
  );
}

export { NotesEditor };
```

- [ ] **Step 5: Create `components/share/share-panel.tsx`**

The link-with-key can only be composed while the owner's typed password is still in the field — the plaintext is never stored. The UI must make that obvious.

```tsx
"use client";

import { useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import {
  setShareEnabledAction, setSharePasswordAction, regenerateShareTokenAction,
} from "@/app/actions/share";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ShareData = { token: string; enabled: boolean; hasPassword: boolean } | null;

function SharePanel({ projectId, share }: { projectId: string; share: ShareData }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState<"plain" | "key" | null>(null);

  const enabled = share?.enabled ?? false;
  const shareUrl = share ? `${typeof window !== "undefined" ? window.location.origin : ""}/s/${share.token}` : null;

  async function run<T extends { ok: boolean }>(fn: () => Promise<T>): Promise<T> {
    setPending(true);
    setError(null);
    const result = await fn();
    setPending(false);
    if (!result.ok && "message" in result) setError((result as { message: string }).message);
    return result;
  }

  async function copy(url: string, kind: "plain" | "key") {
    await navigator.clipboard.writeText(url);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line bg-ink-1 p-5 shadow-card">
      <div className="flex items-center gap-3">
        <p className="font-mono text-label text-paper-3 uppercase">Sharing</p>
        <Button
          size="sm"
          variant={enabled ? "outline" : "default"}
          className="ml-auto"
          disabled={pending}
          onClick={() => run(() => setShareEnabledAction(projectId, !enabled))}
        >
          {enabled ? "Disable link" : "Enable sharing"}
        </Button>
      </div>

      {enabled && share && shareUrl && (
        <>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 p-2 pl-3">
            <code className="min-w-0 flex-1 truncate font-mono text-body-sm text-paper-1">{shareUrl}</code>
            <Button size="sm" variant="ghost" onClick={() => copy(shareUrl, "plain")}>
              <Copy />
              {copied === "plain" ? "Copied" : "Copy"}
            </Button>
          </div>

          <div className="flex flex-col gap-2 border-t border-line-subtle pt-4">
            <Label htmlFor="share-password">
              {share.hasPassword ? "Password is set — enter a new one to replace it" : "Password (optional)"}
            </Label>
            <div className="flex gap-2">
              <Input
                id="share-password"
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={share.hasPassword ? "New password" : "Leave empty for a public link"}
              />
              <Button
                size="default"
                variant="outline"
                disabled={pending || password.length === 0}
                onClick={async () => {
                  const result = await run(() => setSharePasswordAction(projectId, password));
                  if (result.ok) setCopied(null);
                }}
              >
                Set
              </Button>
              {share.hasPassword && (
                <Button
                  size="default"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => { setPassword(""); void run(() => setSharePasswordAction(projectId, null)); }}
                >
                  Remove
                </Button>
              )}
            </div>
            {share.hasPassword && password.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={() => copy(`${shareUrl}?key=${encodeURIComponent(password)}`, "key")}
              >
                <Copy />
                {copied === "key" ? "Copied" : "Copy link with password prefilled"}
              </Button>
            )}
            {share.hasPassword && password.length === 0 && (
              <p className="text-body-sm text-paper-2">
                To copy a prefilled link, type the password above (it is never stored in plain text).
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-line-subtle pt-4">
            <p className="text-body-sm text-paper-2">New link kills every previously shared URL.</p>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              disabled={pending}
              onClick={() => run(() => regenerateShareTokenAction(projectId))}
            >
              <RefreshCw />
              Regenerate link
            </Button>
          </div>
        </>
      )}

      {error && <p className="text-body-sm text-destructive">{error}</p>}
    </div>
  );
}

export { SharePanel };
```

- [ ] **Step 6: Create `app/(app)/projects/[id]/page.tsx`**

```tsx
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { ModelViewer } from "@/components/model-viewer/model-viewer";
import { NotesEditor } from "@/components/markdown/notes-editor";
import { SharePanel } from "@/components/share/share-panel";
import { RenameDialog } from "@/components/dashboard/rename-dialog";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, include: { share: true } });
  if (!project) notFound();

  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-10 md:px-12 md:py-16">
      <header className="mb-10">
        <Button size="sm" variant="ghost" asChild className="mb-6 -ml-2">
          <Link href="/dashboard">
            <ArrowLeft />
            Dashboard
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-4">
          <RenameDialog projectId={project.id} currentTitle={project.title}>
            <button type="button" className="text-left" aria-label="Rename project">
              <h1 className="font-display text-display-lg text-paper-1 hover:underline">{project.title}</h1>
            </button>
          </RenameDialog>
          <Button size="sm" variant="outline" className="ml-auto" asChild>
            <Link href={`/new?from=${project.id}`}>
              <RefreshCw />
              Re-generate
            </Link>
          </Button>
        </div>
        <hr className="mt-8 border-line-subtle" />
      </header>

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
            <p className="mb-3 font-mono text-label text-paper-3 uppercase">Model</p>
            <div className="aspect-square w-full overflow-hidden rounded-lg border-line bg-ink-4 shadow-stage border">
              <ModelViewer src={`/api/assets/${project.modelAssetId}`} alt={project.title} className="h-full w-full" />
            </div>
          </div>
          <div>
            <p className="mb-3 font-mono text-label text-paper-3 uppercase">Reference image</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/assets/${project.renderAssetId}`}
              alt={`Reference render for ${project.title}`}
              className="w-full rounded-lg border border-line"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 7: Add the quick share toggle to the dashboard card**

The spec's dashboard card actions include a quick share toggle; it lands here because `setShareEnabledAction` only exists as of this task. In `components/dashboard/project-card.tsx`:

1. Import `setShareEnabledAction` from `@/app/actions/share` and `Link2, Link2Off` from `lucide-react`.
2. Add a third icon button between Rename and Delete:

```tsx
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={project.shareEnabled ? "Disable sharing" : "Enable sharing"}
          onClick={() => void setShareEnabledAction(project.id, !project.shareEnabled)}
        >
          {project.shareEnabled ? <Link2Off /> : <Link2 />}
        </Button>
```

The action already calls `revalidatePath("/dashboard")`, so the card's "Shared" badge updates on its own. (Same `icon-sm` caveat as Task 8 Step 4.)

- [ ] **Step 8: Verify manually**

`/projects/<id>` from the dashboard: viewer loads the GLB from `/api/assets/...`, notes editor Write/Preview toggle works, saving persists across reload, dirty indicator behaves. Share: enable → URL appears; set password; type password → "Copy link with password prefilled" appears; regenerate changes the URL. Re-generate opens `/new?from=...` with the prompt prefilled; completing a run replaces the model on this project (check updated assets in Prisma Studio, old Asset rows deleted). Dashboard: the quick share toggle flips the "Shared" badge.

- [ ] **Step 9: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: project detail with markdown notes and share controls"
```

---

### Task 11: Public share page /s/[token]

**Files:**
- Create: `app/(public)/s/[token]/page.tsx`
- Create: `app/(public)/s/[token]/not-found.tsx`
- Create: `components/share/password-gate.tsx`
- Create: `app/api/share-unlock/route.ts`
- Modify: `app/actions/share.ts` (add `unlockShareAction`)

**Interfaces:**
- Consumes: `prisma`, `verifySharePassword`, `shareCookieName`/`shareCookieValue`/`verifyShareCookie`, `MarkdownView`, `ModelViewer`.
- Produces: `unlockShareAction(token: string, password: string): Promise<{ ok: boolean }>`; public routes `/s/:token` and `/api/share-unlock?token=&key=`.

- [ ] **Step 1: Add `unlockShareAction` to `app/actions/share.ts`**

Note: NO session check — this is the public gate.

```ts
export async function unlockShareAction(token: string, password: string): Promise<{ ok: boolean }> {
  const share = await prisma.share.findUnique({ where: { token } });
  if (!share?.enabled || !share.passwordHash) return { ok: false };
  if (!verifySharePassword(password, share.passwordHash)) return { ok: false };

  const jar = await cookies();
  jar.set(shareCookieName(token), shareCookieValue(token, share.passwordHash, process.env.BETTER_AUTH_SECRET!), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
  });
  return { ok: true };
}
```

Add the imports to the top of the file: `cookies` from `next/headers`, `verifySharePassword` from `@/lib/share-password`, `shareCookieName, shareCookieValue` from `@/lib/share-cookie`.

- [ ] **Step 2: Create `app/api/share-unlock/route.ts`**

Handles `?key=` prefill links on a GET: verify → set cookie → redirect to the clean URL. Invalid key falls through to the gate. Never echoes the key back.

```ts
import { type NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifySharePassword } from "@/lib/share-password";
import { shareCookieName, shareCookieValue } from "@/lib/share-cookie";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const key = request.nextUrl.searchParams.get("key") ?? "";

  const response = NextResponse.redirect(new URL(`/s/${encodeURIComponent(token)}`, request.url));

  const share = token ? await prisma.share.findUnique({ where: { token } }) : null;
  if (share?.enabled && share.passwordHash && key && verifySharePassword(key, share.passwordHash)) {
    response.cookies.set(
      shareCookieName(token),
      shareCookieValue(token, share.passwordHash, process.env.BETTER_AUTH_SECRET!),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 60 * 60 * 24 * 7,
        path: "/",
      }
    );
  }
  return response;
}
```

- [ ] **Step 3: Create `components/share/password-gate.tsx`**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { unlockShareAction } from "@/app/actions/share";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Diamond } from "@/components/diamond";

function PasswordGate({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(false);
    const result = await unlockShareAction(token, password);
    if (!result.ok) {
      setPending(false);
      setError(true);
      return;
    }
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="font-mono text-label text-paper-3 uppercase">This share is protected</p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="share-pass">Password</Label>
            <Input id="share-pass" type="password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-body-sm text-destructive">Wrong password.</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Diamond variant="spin" className="size-4" /> : null}
            Open
          </Button>
        </form>
      </div>
    </main>
  );
}

export { PasswordGate };
```

- [ ] **Step 4: Create `app/(public)/s/[token]/not-found.tsx`**

```tsx
import { Diamond } from "@/components/diamond";

export default function ShareNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Diamond variant="outline" glyph="frame" className="size-10 text-paper-2" />
      <div>
        <p className="font-mono text-label text-paper-3 uppercase">Nothing here</p>
        <p className="mt-3 text-body text-paper-1">This link doesn’t lead anywhere anymore.</p>
        <p className="mt-1 text-body-sm text-paper-2">Ask whoever sent it for a fresh one.</p>
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Create `app/(public)/s/[token]/page.tsx`** — the mockup layout

```tsx
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { shareCookieName, verifyShareCookie } from "@/lib/share-cookie";
import { MarkdownView } from "@/components/markdown/markdown-view";
import { ModelViewer } from "@/components/model-viewer/model-viewer";
import { PasswordGate } from "@/components/share/password-gate";
import { Diamond } from "@/components/diamond";

export const metadata = { title: "Shared model — Peter Imagine" };

export default async function SharePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ key?: string }>;
}) {
  const { token } = await params;
  const { key } = await searchParams;

  const share = await prisma.share.findUnique({
    where: { token },
    include: { project: true },
  });
  if (!share?.enabled) notFound();

  if (share.passwordHash) {
    if (key) {
      redirect(`/api/share-unlock?token=${encodeURIComponent(token)}&key=${encodeURIComponent(key)}`);
    }
    const cookieValue = (await cookies()).get(shareCookieName(token))?.value;
    const unlocked = Boolean(
      cookieValue && verifyShareCookie(cookieValue, token, share.passwordHash, process.env.BETTER_AUTH_SECRET!)
    );
    if (!unlocked) return <PasswordGate token={token} />;
  }

  const { project } = share;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-10 md:px-12 md:py-16">
      <header className="mb-10">
        <div className="mb-6 flex items-center gap-2">
          <Diamond variant="solid" glyph="diamond" className="size-4 text-paper-2" />
          <span className="font-mono text-label text-paper-3 uppercase">Peter imagine</span>
        </div>
        <h1 className="font-display text-display-lg text-paper-1">{project.title}</h1>
        <hr className="mt-8 border-line-subtle" />
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_420px]">
        <article className="phase-enter order-2 lg:order-1">
          <MarkdownView markdown={project.notesMd} />
        </article>

        <div className="phase-enter order-1 flex flex-col gap-8 lg:order-2">
          <div>
            <p className="mb-3 font-mono text-label text-paper-3 uppercase">Model</p>
            <div className="aspect-square w-full overflow-hidden rounded-lg border-line bg-ink-4 shadow-stage border">
              <ModelViewer src={`/api/assets/${project.modelAssetId}`} alt={project.title} className="h-full w-full" />
            </div>
          </div>
          <div>
            <p className="mb-3 font-mono text-label text-paper-3 uppercase">Reference image</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/assets/${project.renderAssetId}`}
              alt={`Reference render for ${project.title}`}
              className="w-full rounded-lg border border-line"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
```

(Mobile: the viewer column is `order-1`, so model first, matching the spec.)

- [ ] **Step 6: Verify the full sharing matrix manually**

In an incognito window (no session):

1. Passwordless enabled share → `/s/<token>` renders title, notes markdown, spinning model, reference image. Assets load (no 401 in the network tab).
2. Set a password (as owner) → incognito reload → password gate. Wrong password → "Wrong password.". Right password → page renders; reload keeps it unlocked (cookie).
3. Prefilled link `/s/<token>?key=<password>` in a fresh incognito → lands on the clean `/s/<token>` URL, unlocked, key gone from the address bar.
4. Change the password (as owner) → previously unlocked incognito reload → gate again (cookie invalidated).
5. Regenerate token → old URL → designed 404. New URL works.
6. Disable sharing → new URL → designed 404; asset URLs → 401.
7. Unknown token `/s/garbage` → designed 404.

- [ ] **Step 7: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: public share page with password gate and prefill links"
```

---

### Task 12: Landing page + hero animation

**Files:**
- Create: `components/landing/hero-animation.tsx`
- Replace content: `app/(public)/page.tsx`
- Modify: `app/globals.css` (hero keyframes)

**Interfaces:**
- Consumes: `Diamond` (`glyph`: `"diamond" | "frame" | "gem"`, `variant`: `"spin" | "solid" | "outline"`), `hasSessionCookie`.
- Produces: the final `/` page. Nothing downstream consumes this.

The animation retells the pipeline in the diamond pixel grammar: a typed prompt (text) → the `frame` glyph closes around it (image review) → the `gem` glyph rotates in steps (3D model). One 7.2s loop, CSS-driven, JS only advances the typed characters and the stage index.

- [ ] **Step 1: Add hero keyframes to `app/globals.css`**

```css
/* Landing hero — pixel-stepped rotation keeps the 3D turn on the 4px grid. */
@keyframes hero-gem-turn {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@keyframes hero-caret {
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
}

.hero-gem-turn {
  animation: hero-gem-turn 2.4s steps(8) infinite;
}

.hero-caret {
  animation: hero-caret 1s steps(1) infinite;
}

@media (prefers-reduced-motion: reduce) {
  .hero-gem-turn,
  .hero-caret {
    animation: none;
  }
}
```

- [ ] **Step 2: Create `components/landing/hero-animation.tsx`**

```tsx
"use client";

import { useEffect, useState } from "react";
import { Diamond } from "@/components/diamond";

const PROMPT = "a ceramic vase, studio light";
const TYPE_MS = 55;        // per character
const STAGE_HOLD_MS = 2400; // how long stages 1 and 2 hold before advancing

type Stage = 0 | 1 | 2; // 0 = typing text, 1 = framed render, 2 = rotating gem

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function HeroAnimation() {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<Stage>(0);
  const [chars, setChars] = useState(0);

  useEffect(() => {
    if (reduced) return;
    if (stage === 0) {
      if (chars < PROMPT.length) {
        const t = setTimeout(() => setChars((c) => c + 1), TYPE_MS);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setStage(1), 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      if (stage === 1) setStage(2);
      else {
        setStage(0);
        setChars(0);
      }
    }, STAGE_HOLD_MS);
    return () => clearTimeout(t);
  }, [stage, chars, reduced]);

  if (reduced) {
    // Static lockup: the three-step pipeline at rest.
    return (
      <div className="flex items-center gap-6" aria-hidden>
        <Diamond variant="outline" glyph="diamond" className="size-8 text-paper-2" />
        <Diamond variant="outline" glyph="frame" className="size-8 text-paper-2" />
        <Diamond variant="solid" glyph="gem" className="size-8 text-paper-1" />
      </div>
    );
  }

  return (
    <div className="flex h-[120px] items-center justify-center" aria-hidden>
      {stage === 0 && (
        <p className="phase-enter font-mono text-body text-paper-2">
          {PROMPT.slice(0, chars)}
          <span className="hero-caret text-paper-1">▌</span>
        </p>
      )}
      {stage === 1 && (
        <div className="phase-enter relative flex items-center justify-center">
          <Diamond variant="outline" glyph="frame" className="size-24 text-paper-2" />
          <p className="absolute font-mono text-label text-paper-3 uppercase">Render</p>
        </div>
      )}
      {stage === 2 && (
        <div className="phase-enter hero-gem-turn">
          <Diamond variant="solid" glyph="gem" className="size-24 text-paper-1" />
        </div>
      )}
    </div>
  );
}

export { HeroAnimation };
```

(`▌` is a text glyph, not a color literal — fine for the design check. The stage swap reuses `.phase-enter`, the app's existing 180ms entrance.)

- [ ] **Step 3: Replace `app/(public)/page.tsx`**

```tsx
import Link from "next/link";
import { hasSessionCookie } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import { HeroAnimation } from "@/components/landing/hero-animation";

export default async function LandingPage() {
  const signedIn = await hasSessionCookie();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <div className="phase-enter flex w-full max-w-[560px] flex-col items-center gap-10 text-center">
        <div className="flex items-center gap-4">
          <Diamond variant="solid" glyph="diamond" className="size-8 text-paper-1" />
          <h1 className="font-display text-display-xl text-paper-1">Peter imagine</h1>
        </div>

        <HeroAnimation />

        <div className="flex flex-col items-center gap-4">
          <Button size="lg" asChild>
            <Link href={signedIn ? "/dashboard" : "/login"}>Enter</Link>
          </Button>
          <p className="font-mono text-label text-paper-3 uppercase">Text → image → 3D model</p>
        </div>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Verify manually**

`/` in incognito: typing loop plays (prompt types out → frame with "Render" → rotating gem → repeats), Enter → `/login`. Signed-in: Enter → `/dashboard`. Emulate `prefers-reduced-motion: reduce` in devtools → static three-glyph row, no motion. The `→` characters in the tagline are text, not banned tokens.

- [ ] **Step 5: Verify gates and commit**

```bash
npx tsc --noEmit && npm test && npm run check:design
git add -A
git commit -m "feat: landing page with text-to-image-to-3d hero loop"
```

---

### Task 13: Final verification sweep + docs

**Files:**
- Modify: `README.md` (setup section)
- Possibly touch: anything failing verification.

- [ ] **Step 1: Full gate run**

```bash
npx tsc --noEmit && npm test && npm run lint && npm run check:design
```

Expected: all pass. Fix anything ours that fails (Turbopack-internal `next build` errors remain out of scope).

- [ ] **Step 2: End-to-end regression walk**

One pass through everything, in order, with the dev server running:

1. `/` anonymous → hero loop → Enter → `/login`.
2. Sign in as admin → `/dashboard`.
3. `/new` → full generation with a denied render in the middle (deny → feedback box appears → resubmit → approve) → model → auto-save → Open project.
4. Project detail: write markdown notes with a table and a code block → save → preview renders them.
5. Share: enable, set password, copy prefilled link → verify in incognito (gate, prefill, wrong password).
6. Dashboard: rename, thumbnail, shared badge, delete a throwaway project.
7. People: invite → temp login → forced change → collaborator sees projects, no People section.
8. `/api/assets/<id>` of an unshared project in incognito → 401.
9. `docker compose down && npm run db:up` → data survives (volume).

Fix regressions found; nothing may be skipped silently — report each finding.

- [ ] **Step 3: Update `README.md`**

Add (or create) a "Running locally" section documenting exactly: `npm install`, `npm run db:up`, `npx prisma migrate dev`, `.env` keys (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `GOOGLE_GENERATIVE_AI_API_KEY`, `FAL_KEY`), `npm run seed:admin`, `npm run dev`. One paragraph on deployment: point `DATABASE_URL` at the VPS Postgres, set `BETTER_AUTH_URL` to the public origin, run migrations + seed once.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "docs: local setup and deployment notes; final verification pass"
```

---

## Plan Self-Review Notes (already applied)

- Spec §4 said new actions reuse "the discriminated-union result shape already used by generate-render/generate-model" — those actions actually **throw**. This plan deliberately uses explicit `{ ok: ... }` unions for all new actions (strictly better for forms) and leaves the two generator actions untouched.
- Spec's "NVIDIA Trellis" memory note is stale: `generate-model.ts` calls **fal.ai** Trellis and returns a URL. Task 6 downloads the GLB server-side with a fal host allowlist.
- `updateNotesAction` lives in `app/actions/projects.ts` (Task 8) but is first consumed in Task 10 — intentional, it's project CRUD.
- The dashboard card's quick share toggle (spec §5) is added in Task 10 Step 7, not Task 8, because `setShareEnabledAction` is created in Task 10.
- Share page `metadata.title` is static ("Shared model — Peter Imagine") rather than the project title, so protected shares don't leak titles into link previews.
