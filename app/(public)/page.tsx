import Link from "next/link";
import { hasSessionCookie } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";

export default async function LandingPage() {
  const signedIn = await hasSessionCookie();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 px-6">
      <Diamond variant="solid" glyph="diamond" className="size-10 text-paper-1" />
      <h1 className="font-display text-display-xl text-paper-1">Peter imagine</h1>
      <Button size="lg" asChild>
        <Link href={signedIn ? "/dashboard" : "/login"}>Enter</Link>
      </Button>
    </main>
  );
}
