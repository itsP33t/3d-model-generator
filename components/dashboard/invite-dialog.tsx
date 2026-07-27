"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { inviteUserAction } from "@/app/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function TempPasswordReveal({ email, tempPassword, onDone }: {
  email: string;
  tempPassword: string;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-paper-2">
        Send this password to <span className="text-paper-1">{email}</span> yourself. It is shown only once — they must change it at first sign-in.
      </p>
      <div className="flex items-center gap-2 rounded-lg border border-line bg-ink-2 p-3">
        <code className="flex-1 font-mono text-body text-paper-1">{tempPassword}</code>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(tempPassword);
            setCopied(true);
          }}
        >
          <Copy />
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <DialogFooter>
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </div>
  );
}

function InviteDialog({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  function reset() {
    setEmail(""); setName(""); setError(null); setTempPassword(null); setPending(false);
  }

  async function handleInvite() {
    setPending(true);
    setError(null);
    const result = await inviteUserAction({ email, name });
    setPending(false);
    if (!result.ok) return setError(result.message);
    setTempPassword(result.tempPassword);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Invite a collaborator</DialogTitle></DialogHeader>
        {tempPassword ? (
          <TempPasswordReveal email={email} tempPassword={tempPassword} onDone={() => setOpen(false)} />
        ) : (
          <>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-email">Email</Label>
                <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="invite-name">Name (optional)</Label>
                <Input id="invite-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              {error && <p className="text-body-sm text-destructive">{error}</p>}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleInvite} disabled={pending}>Create account</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export { InviteDialog, TempPasswordReveal };
