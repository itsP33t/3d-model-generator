import Link from "next/link";
import { Diamond, type DiamondGlyph } from "@/components/diamond";

/**
 * Active state cross-fades the outline and solid glyphs stacked on top of one
 * another. `outline` is a genuine sparse subset of `solid`, so the transition
 * reads as pixels filling in — and it needs no measurement, unlike a sliding
 * indicator bar.
 */
function NavItem({
  href,
  label,
  glyph,
  active,
}: {
  href: string;
  label: string;
  glyph: DiamondGlyph;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="group flex items-center gap-2.5 py-1"
    >
      <span className="relative size-3 shrink-0">
        <Diamond
          variant="outline"
          glyph={glyph}
          className={`absolute inset-0 size-3 text-paper-3 transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${active ? "opacity-0" : "opacity-100"}`}
        />
        <Diamond
          variant="solid"
          glyph={glyph}
          className={`absolute inset-0 size-3 text-paper-1 transition-opacity duration-150 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${active ? "opacity-100" : "opacity-0"}`}
        />
      </span>
      <span
        className={`font-mono text-label uppercase transition-colors duration-150 motion-reduce:transition-none ${
          active ? "text-paper-1" : "text-paper-3 group-hover:text-paper-1"
        }`}
      >
        {label}
      </span>
    </Link>
  );
}

export { NavItem };
