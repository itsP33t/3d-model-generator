"use client";

import { useState } from "react";
import { KeyRound, Ban, RotateCcw } from "lucide-react";
import { setUserDisabledAction, resetUserPasswordAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TempPasswordReveal } from "@/components/people/invite-dialog";

type PersonData = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: boolean;
  mustChangePassword: boolean;
};

function PersonRow({ user, index }: { user: PersonData; index: number }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState<string | null>(null);
  const isAdmin = user.role === "admin";

  async function handleToggleDisabled() {
    setPending(true);
    setError(null);
    const result = await setUserDisabledAction(user.id, !user.banned);
    setPending(false);
    if (!result.ok) setError(result.message);
  }

  async function handleReset() {
    setPending(true);
    setError(null);
    const result = await resetUserPasswordAction(user.id);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setResetPassword(result.tempPassword);
  }

  return (
    <li
      className="stagger-enter flex items-center gap-4 border-b border-line-subtle py-3"
      style={{ "--stagger-delay": `${Math.min(index, 12) * 40}ms` } as React.CSSProperties}
    >
      <div className="min-w-0 flex-1">
        <p className={`truncate text-body ${user.banned ? "text-paper-4" : "text-paper-1"}`}>
          {user.name} <span className="text-paper-2">· {user.email}</span>
        </p>
        <p className="mt-0.5 font-mono text-label text-paper-3 uppercase">
          {isAdmin ? "Master" : user.banned ? "Disabled" : user.mustChangePassword ? "Invited — awaiting first sign-in" : "Collaborator"}
        </p>
      </div>
      {error && <p className="text-body-sm text-destructive">{error}</p>}
      {!isAdmin && (
        <>
          <Button size="sm" variant="ghost" disabled={pending} onClick={handleReset} aria-label={`Reset password for ${user.email}`}>
            <KeyRound />
            Reset password
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={handleToggleDisabled} aria-label={user.banned ? `Enable ${user.email}` : `Disable ${user.email}`}>
            {user.banned ? <RotateCcw /> : <Ban />}
            {user.banned ? "Enable" : "Disable"}
          </Button>
        </>
      )}
      <Dialog open={resetPassword !== null} onOpenChange={(o) => !o && setResetPassword(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>New temporary password</DialogTitle></DialogHeader>
          {resetPassword && (
            <TempPasswordReveal email={user.email} tempPassword={resetPassword} onDone={() => setResetPassword(null)} />
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
}

export { PersonRow };
