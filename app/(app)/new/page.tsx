import { prisma } from "@/lib/db";
import { GeneratorClient } from "@/components/generator/generator-client";

export const metadata = { title: "New — Peter Imagine" };

export default async function NewPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const { from } = await searchParams;
  let initialPrompt = "";
  let updateProjectId: string | undefined;

  if (from) {
    const project = await prisma.project.findUnique({ where: { id: from } });
    if (project) {
      initialPrompt = project.prompt;
      updateProjectId = project.id;
    }
  }

  return <GeneratorClient key={updateProjectId ?? "new"} initialPrompt={initialPrompt} updateProjectId={updateProjectId} />;
}
