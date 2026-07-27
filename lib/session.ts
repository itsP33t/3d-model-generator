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
