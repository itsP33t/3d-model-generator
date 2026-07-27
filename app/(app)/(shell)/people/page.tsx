import { notFound } from "next/navigation";
import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { Button } from "@/components/ui/button";
import { StageHeader } from "@/components/stage-header";
import { InviteDialog } from "@/components/people/invite-dialog";
import { PersonRow } from "@/components/people/person-row";

export const metadata = { title: "People — Peter Imagine" };

export default async function PeoplePage() {
  const session = await requireSession();
  // 404 rather than a redirect: an admin-only surface should not be
  // discoverable by probing for a redirect.
  if (session.user.role !== "admin") notFound();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, banned: true, mustChangePassword: true },
  });

  return (
    <>
      <StageHeader
        eyebrow={`People · ${users.length}`}
        title="Who can sign in"
        action={
          <InviteDialog>
            <Button size="sm" variant="outline">
              <UserPlus />
              Invite
            </Button>
          </InviteDialog>
        }
      />

      <ul>
        {users.map((user, index) => (
          <PersonRow key={user.id} user={user} index={index} />
        ))}
      </ul>
    </>
  );
}
