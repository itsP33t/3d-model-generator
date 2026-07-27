import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { Diamond } from "@/components/diamond";
import { ChangePasswordForm } from "@/components/auth/change-password-form";

export const metadata = { title: "Change password — Peter Imagine" };

export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <div className="rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="mb-2 font-mono text-label text-paper-3 uppercase">Change password</p>
          <p className="mb-6 text-body-sm text-paper-2">Your password was set by an admin. Choose your own before continuing.</p>
          <ChangePasswordForm />
        </div>
      </div>
    </main>
  );
}
