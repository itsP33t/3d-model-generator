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
