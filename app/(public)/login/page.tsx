import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Sign in — Peter Imagine" };

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <div className="rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="mb-6 font-mono text-label text-paper-3 uppercase">Sign in</p>
          <LoginForm />
        </div>
        <p className="mt-4 text-body-sm text-paper-2">Private workspace. Accounts are invite-only.</p>
      </div>
    </main>
  );
}
