"use client";

import Link from "next/link";
import { useState } from "react";
import { Link2, Link2Off, Pencil, Trash2 } from "lucide-react";
import { deleteProjectAction } from "@/app/actions/projects";
import { setShareEnabledAction } from "@/app/actions/share";
import { RenameDialog } from "@/components/dashboard/rename-dialog";
import { Diamond } from "@/components/diamond";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export type ProjectCardData = {
  id: string;
  title: string;
  createdAt: string;
  renderAssetId: string;
  shareEnabled: boolean;
};

function ProjectCard({ project, index }: { project: ProjectCardData; index: number }) {
  const [deleting, setDeleting] = useState(false);

  return (
    <div
      className="stagger-enter group relative flex flex-col overflow-hidden rounded-lg border border-line bg-ink-1 shadow-card transition-[transform,border-color] duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] hover:-translate-y-1 hover:border-line-strong motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ "--stagger-delay": `${Math.min(index, 12) * 40}ms` } as React.CSSProperties}
    >
      <Link href={`/projects/${project.id}`} className="block">
        <div className="aspect-square w-full bg-ink-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/assets/${project.renderAssetId}`}
            alt={project.title}
            className="h-full w-full object-cover transition-opacity duration-200 group-hover:opacity-90"
            loading="lazy"
          />
        </div>
      </Link>
      <div className="flex items-start gap-2 p-4">
        <div className="min-w-0 flex-1">
          <Link href={`/projects/${project.id}`} className="block truncate text-body text-paper-1 hover:underline">
            {project.title}
          </Link>
          <div className="mt-1 flex items-center gap-2">
            <p className="font-mono text-label text-paper-3 uppercase">{project.createdAt}</p>
            {project.shareEnabled && (
              <span className="flex items-center gap-1 font-mono text-label text-paper-3 uppercase">
                <Diamond variant="outline" glyph="gem" className="size-3" />
                Shared
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 transition-opacity duration-[180ms] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <RenameDialog projectId={project.id} currentTitle={project.title}>
            <Button size="icon-sm" variant="ghost" aria-label="Rename">
              <Pencil />
            </Button>
          </RenameDialog>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label={project.shareEnabled ? "Disable sharing" : "Enable sharing"}
            onClick={() => void setShareEnabledAction(project.id, !project.shareEnabled)}
          >
            {project.shareEnabled ? <Link2Off /> : <Link2 />}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="Delete">
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{project.title}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  The model, render and share link are gone for good.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleting}
                  onClick={async () => {
                    setDeleting(true);
                    await deleteProjectAction(project.id);
                  }}
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  );
}

export { ProjectCard };
