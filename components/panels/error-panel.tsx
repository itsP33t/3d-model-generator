import { Button } from "@/components/ui/button";

function ErrorPanel({
  message,
  canReturnToReview,
  onReturnToReview,
  onReset,
}: {
  message: string | null;
  canReturnToReview: boolean;
  onReturnToReview: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="rounded-lg border-destructive/30 bg-ink-1 p-8 border shadow-card">
        <p className="mb-3 font-mono text-label text-destructive uppercase">Failed</p>
        <p className="text-paper-2 text-body-sm break-words">{message ?? "No further detail was reported."}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {canReturnToReview && (
          <Button size="lg" variant="outline" onClick={onReturnToReview}>
            Back to review
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={onReset}>
          Start again
        </Button>
      </div>
    </div>
  );
}

export { ErrorPanel };
