import { UserPlus } from "lucide-react";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { InviteDialog } from "@/components/dashboard/invite-dialog";
import { PersonRow } from "@/components/dashboard/person-row";

async function PeopleSection() {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, role: true, banned: true, mustChangePassword: true },
  });

  return (
    <section className="mt-16">
      <div className="mb-6 flex items-center gap-4">
        <h2 className="font-display text-display-md text-paper-1">People</h2>
        <InviteDialog>
          <Button size="sm" variant="outline" className="ml-auto">
            <UserPlus />
            Invite
          </Button>
        </InviteDialog>
      </div>
      <hr className="mb-2 border-line-subtle" />
      <ul>
        {users.map((user) => (
          <PersonRow key={user.id} user={user} />
        ))}
      </ul>
    </section>
  );
}

export { PeopleSection };
