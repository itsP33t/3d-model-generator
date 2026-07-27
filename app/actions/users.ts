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
