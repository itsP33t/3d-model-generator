"use client";

import { useState } from "react";
import { renameProjectAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";

function RenameDialog({ projectId, currentTitle, children }: {
  projectId: string;
  currentTitle: string;
  children: React.ReactNode; // trigger
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(currentTitle);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setPending(true);
    setError(null);
    const result = await renameProjectAction(projectId, title);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setTitle(currentTitle); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Rename project</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="project-title">Title</Label>
          <Input id="project-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          {error && <p className="text-body-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={pending}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { RenameDialog };
