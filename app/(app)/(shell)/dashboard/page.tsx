import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import { StageHeader } from "@/components/stage-header";
import { ProjectCard, type ProjectCardData } from "@/components/dashboard/project-card";

export const metadata = { title: "Dashboard — Peter Imagine" };

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export default async function DashboardPage() {
  await requireSession();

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
    <>
      <StageHeader eyebrow={`Projects · ${cards.length}`} title="Everything you've made" />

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
    </>
  );
}
