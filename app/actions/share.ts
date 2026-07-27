"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { hashSharePassword, verifySharePassword } from "@/lib/share-password";
import { shareCookieName, shareCookieValue } from "@/lib/share-cookie";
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

/** Public gate — deliberately NO session check. */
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
