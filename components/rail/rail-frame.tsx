import Link from "next/link";
import { Diamond } from "@/components/diamond";

/**
 * The rail chrome, with no opinion about what fills it. Two consumers:
 * StepRail (generator progress, uses `back`) and NavRail (site nav, uses
 * `footer`). Below md it is a horizontal bar; at md and up a sticky column.
 */
function RailFrame({
  children,
  back,
  footer,
}: {
  children: React.ReactNode;
  back?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 items-center gap-8 border-b border-line-subtle bg-ink-0 px-8 py-6 md:sticky md:top-0 md:h-screen md:w-60 md:flex-col md:items-stretch md:justify-between md:gap-0 md:border-r md:border-b-0 md:px-8 md:py-8"
    >
      {/*
        The wordmark is deliberately NOT a link. On /new it would be an
        unguarded route out that bypasses LeaveGuard entirely — one click and
        an in-flight generation is gone with no confirmation. The `back` slot
        is the only way out of that route.
      */}
      <div className="flex shrink-0 flex-col gap-4 md:mb-16">
        <div className="flex items-center gap-2.5">
          <Diamond variant="solid" className="size-5 shrink-0 text-paper-1" />
          <span className="text-body font-semibold leading-tight text-paper-1">Peter Imagine</span>
        </div>
        {back}
      </div>

      <div className="flex flex-1 items-center md:flex-col md:items-stretch md:justify-start">
        {children}
      </div>

      <div className="flex shrink-0 flex-col gap-6 md:gap-4">
        {footer}
        <p className="hidden font-mono text-label uppercase text-paper-3 md:block">
          <Link href="https://peterkoukal.com" className="transition-colors hover:text-paper-1">
            Petr Koukal
          </Link>
        </p>
      </div>
    </nav>
  );
}

export { RailFrame };
