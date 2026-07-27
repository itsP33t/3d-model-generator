"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Diamond } from "@/components/diamond";

function ChangePasswordForm() {
  const router = useRouter();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (next.length < 10) return setError("New password must be at least 10 characters.");
    if (next !== confirm) return setError("Passwords do not match.");
    setPending(true);
    setError(null);
    const result = await changePasswordAction({ currentPassword: current, newPassword: next });
    if (!result.ok) {
      setPending(false);
      setError(result.message);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="current">Current password</Label>
        <Input id="current" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="next">New password</Label>
        <Input id="next" type="password" autoComplete="new-password" required value={next} onChange={(e) => setNext(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">Repeat new password</Label>
        <Input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </div>
      {error && <p className="text-body-sm text-destructive">{error}</p>}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Diamond variant="spin" className="size-4" /> : null}
        Set new password
      </Button>
    </form>
  );
}

export { ChangePasswordForm };
