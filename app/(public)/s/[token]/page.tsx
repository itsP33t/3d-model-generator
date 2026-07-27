import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { shareCookieName, verifyShareCookie } from "@/lib/share-cookie";
import { MarkdownView } from "@/components/markdown/markdown-view";
import { ModelViewer } from "@/components/model-viewer/model-viewer";
import { PasswordGate } from "@/components/share/password-gate";
import { Diamond } from "@/components/diamond";

export const metadata = { title: "Shared model — Peter Imagine" };

export default async function SharePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ key?: string }>;
}) {
  const { token } = await params;
  const { key } = await searchParams;

  const share = await prisma.share.findUnique({
    where: { token },
    include: { project: true },
  });
  if (!share?.enabled) notFound();

  if (share.passwordHash) {
    if (key) {
      redirect(`/api/share-unlock?token=${encodeURIComponent(token)}&key=${encodeURIComponent(key)}`);
    }
    const cookieValue = (await cookies()).get(shareCookieName(token))?.value;
    const unlocked = Boolean(
      cookieValue && verifyShareCookie(cookieValue, token, share.passwordHash, process.env.BETTER_AUTH_SECRET!)
    );
    if (!unlocked) return <PasswordGate token={token} />;
  }

  const { project } = share;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-6 py-10 md:px-12 md:py-16">
      <header className="mb-10">
        <div className="mb-6 flex items-center gap-2">
          <Diamond variant="solid" glyph="diamond" className="size-4 text-paper-2" />
          <span className="font-mono text-label text-paper-3 uppercase">Peter imagine</span>
        </div>
        <h1 className="font-display text-display-lg text-paper-1">{project.title}</h1>
        <hr className="mt-8 border-line-subtle" />
      </header>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_420px]">
        <article className="phase-enter order-2 lg:order-1">
          <MarkdownView markdown={project.notesMd} />
        </article>

        <div className="phase-enter order-1 flex flex-col gap-8 lg:order-2">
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
