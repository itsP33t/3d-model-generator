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
