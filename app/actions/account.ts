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
