import Link from "next/link";
import { hasSessionCookie } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import { HeroAnimation } from "@/components/landing/hero-animation";

export default async function LandingPage() {
  const signedIn = await hasSessionCookie();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <div className="phase-enter flex w-full max-w-[560px] flex-col items-center gap-10 text-center">
        <div className="flex items-center gap-4">
          <Diamond variant="solid" glyph="diamond" className="size-8 text-paper-1" />
          <h1 className="font-display text-display-xl text-paper-1">Peter imagine</h1>
        </div>

        <HeroAnimation />

        <div className="flex flex-col items-center gap-4">
          <Button size="lg" asChild>
            <Link href={signedIn ? "/dashboard" : "/login"}>Enter</Link>
          </Button>
          <p className="font-mono text-label text-paper-3 uppercase">Text → image → 3D model</p>
        </div>
      </div>
    </main>
  );
}
