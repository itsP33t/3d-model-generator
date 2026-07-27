"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { needsLeaveConfirm } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { GeneratorPhase } from "@/types/generator";

const LABEL = (
  <>
    <ArrowLeft />
    Dashboard
  </>
);

/**
 * Both branches render an identical control, so the affordance never appears
 * to change state mid-generation — only what happens on click differs.
 */
function LeaveGuard({ phase }: { phase: GeneratorPhase }) {
  const router = useRouter();

  if (!needsLeaveConfirm(phase)) {
    return (
      <Button size="sm" variant="ghost" className="-ml-2 self-start" asChild>
        <Link href="/dashboard">{LABEL}</Link>
      </Button>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="ghost" className="-ml-2 self-start">
          {LABEL}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave this generation?</AlertDialogTitle>
          <AlertDialogDescription>
            The render in progress won&apos;t be saved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction onClick={() => router.push("/dashboard")}>Leave</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export { LeaveGuard };
