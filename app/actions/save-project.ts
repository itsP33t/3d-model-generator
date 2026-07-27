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

  // Prisma's `Bytes` column type is Uint8Array<ArrayBuffer>, which Node's
  // Buffer<ArrayBufferLike> does not satisfy — build plain Uint8Arrays.
  let glb: Uint8Array<ArrayBuffer>;
  try {
    const res = await fetch(input.modelUrl);
    if (!res.ok) return { ok: false, message: `Model download failed (${res.status}).` };
    glb = new Uint8Array(await res.arrayBuffer());
  } catch {
    return { ok: false, message: "Model download failed." };
  }
  if (glb.byteLength > MAX_GLB_BYTES) {
    return { ok: false, message: "Model is larger than 50 MB." };
  }
  if (glb.byteLength === 0) return { ok: false, message: "Model file is empty." };

  const renderBuffer = Buffer.from(input.renderBase64, "base64");
  const render = new Uint8Array(
    renderBuffer.buffer.slice(renderBuffer.byteOffset, renderBuffer.byteOffset + renderBuffer.byteLength) as ArrayBuffer
  );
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
