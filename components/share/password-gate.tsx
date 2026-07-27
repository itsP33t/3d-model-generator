"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { unlockShareAction } from "@/app/actions/share";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Diamond } from "@/components/diamond";

function PasswordGate({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(false);
    const result = await unlockShareAction(token, password);
    if (!result.ok) {
      setPending(false);
      setError(true);
      return;
    }
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="phase-enter w-full max-w-[360px]">
        <div className="mb-8 flex items-center gap-3">
          <Diamond variant="solid" glyph="diamond" className="size-5 text-paper-1" />
          <span className="font-display text-display-md text-paper-1">Peter imagine</span>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-lg border border-line bg-ink-1 p-8 shadow-card">
          <p className="font-mono text-label text-paper-3 uppercase">This share is protected</p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="share-pass">Password</Label>
            <Input id="share-pass" type="password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="text-body-sm text-destructive">Wrong password.</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? <Diamond variant="spin" className="size-4" /> : null}
            Open
          </Button>
        </form>
      </div>
    </main>
  );
}

export { PasswordGate };
