import { requireSession } from "@/lib/session";
import { NavRail } from "@/components/rail/nav-rail";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <NavRail isAdmin={session.user.role === "admin"} />
      <main className="flex-1 px-6 py-10 md:px-16 md:py-16">
        <div className="mx-auto w-full max-w-[1100px]">{children}</div>
      </main>
    </div>
  );
}
