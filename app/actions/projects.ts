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
