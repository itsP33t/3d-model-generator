/**
 * The opening block of every stage: mono eyebrow, display title, hairline.
 * One component rather than copied markup — this is what keeps /new and the
 * dashboard visually identical.
 */
function StageHeader({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-8">
      <p className="mb-4 font-mono text-label uppercase text-paper-3">{eyebrow}</p>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="font-display text-display-lg text-paper-1">{title}</h1>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <hr className="mt-8 border-line-subtle" />
    </header>
  );
}

export { StageHeader };
