import { Diamond } from "@/components/diamond";

export default function ShareNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <Diamond variant="outline" glyph="frame" className="size-10 text-paper-2" />
      <div>
        <p className="font-mono text-label text-paper-3 uppercase">Nothing here</p>
        <p className="mt-3 text-body text-paper-1">This link doesn’t lead anywhere anymore.</p>
        <p className="mt-1 text-body-sm text-paper-2">Ask whoever sent it for a fresh one.</p>
      </div>
    </main>
  );
}
