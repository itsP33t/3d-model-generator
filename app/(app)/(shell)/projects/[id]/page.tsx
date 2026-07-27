import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, RefreshCw } from "lucide-react";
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

  // Only for the download filename extension — the bytes stream from the asset route.
  const renderAsset = await prisma.asset.findUnique({
    where: { id: project.renderAssetId },
    select: { mimeType: true },
  });
  const renderExt = renderAsset?.mimeType.split("/")[1] ?? "png";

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
            <div className="mb-3 flex items-center gap-3">
              <p className="font-mono text-label uppercase text-paper-3">Model</p>
              <Button size="sm" variant="ghost" className="ml-auto" asChild>
                {/* Same-origin, so the download attribute names the file without JS. */}
                <a href={`/api/assets/${project.modelAssetId}`} download="model.glb">
                  <Download />
                  .glb
                </a>
              </Button>
            </div>
            <div className="aspect-square w-full overflow-hidden rounded-lg border border-line bg-ink-4 shadow-stage">
              <ModelViewer src={`/api/assets/${project.modelAssetId}`} alt={project.title} className="h-full w-full" />
            </div>
          </div>
          <div>
            <div className="mb-3 flex items-center gap-3">
              <p className="font-mono text-label uppercase text-paper-3">Reference image</p>
              <Button size="sm" variant="ghost" className="ml-auto" asChild>
                <a href={`/api/assets/${project.renderAssetId}`} download={`render.${renderExt}`}>
                  <Download />
                  Image
                </a>
              </Button>
            </div>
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
