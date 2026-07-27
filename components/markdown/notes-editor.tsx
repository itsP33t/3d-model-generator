"use client";

import { useState } from "react";
import { updateNotesAction } from "@/app/actions/projects";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownView } from "@/components/markdown/markdown-view";

function NotesEditor({ projectId, initialNotes }: { projectId: string; initialNotes: string }) {
  const [notes, setNotes] = useState(initialNotes);
  const [savedNotes, setSavedNotes] = useState(initialNotes);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = notes !== savedNotes;

  async function handleSave() {
    setPending(true);
    setError(null);
    const result = await updateNotesAction(projectId, notes);
    setPending(false);
    if (!result.ok) return setError(result.message);
    setSavedNotes(notes);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <p className="font-mono text-label text-paper-3 uppercase">Notes · Markdown</p>
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant={mode === "write" ? "secondary" : "ghost"} onClick={() => setMode("write")}>
            Write
          </Button>
          <Button size="sm" variant={mode === "preview" ? "secondary" : "ghost"} onClick={() => setMode("preview")}>
            Preview
          </Button>
        </div>
      </div>
      {mode === "write" ? (
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anything the person opening the share link should know…"
          className="min-h-[280px] font-sans text-body"
        />
      ) : (
        <div className="min-h-[280px] rounded-lg border border-line bg-ink-1 p-4">
          <MarkdownView markdown={notes} />
        </div>
      )}
      <div className="flex items-center gap-3">
        {error && <p className="text-body-sm text-destructive">{error}</p>}
        {dirty && <p className="font-mono text-label text-paper-3 uppercase">Unsaved changes</p>}
        <Button size="sm" className="ml-auto" disabled={!dirty || pending} onClick={handleSave}>
          Save notes
        </Button>
      </div>
    </div>
  );
}

export { NotesEditor };
