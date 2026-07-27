"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";
import { isNavActive } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import { RailFrame } from "@/components/rail/rail-frame";
import { NavItem } from "@/components/rail/nav-item";
import type { DiamondGlyph } from "@/components/diamond";

const ITEMS: {
  href: string;
  label: string;
  glyph: DiamondGlyph;
  adminOnly: boolean;
  /** Extra prefixes that also light this item, for routes that live elsewhere. */
  alsoMatches?: string[];
}[] = [
  { href: "/dashboard", label: "Projects", glyph: "diamond", adminOnly: false, alsoMatches: ["/projects"] },
  { href: "/people", label: "People", glyph: "pair", adminOnly: true },
];

function NavRail({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const visible = ITEMS.filter((item) => isAdmin || !item.adminOnly);

  return (
    <RailFrame
      footer={
        <Button asChild>
          <Link href="/new">
            <Plus />
            New
          </Link>
        </Button>
      }
    >
      <ul className="flex items-center gap-6 md:w-full md:flex-col md:items-stretch md:gap-3">
        {visible.map((item) => (
          <li key={item.href}>
            <NavItem
              href={item.href}
              label={item.label}
              glyph={item.glyph}
              active={
                isNavActive(pathname, item.href) ||
                (item.alsoMatches ?? []).some((prefix) => isNavActive(pathname, prefix))
              }
            />
          </li>
        ))}
      </ul>
    </RailFrame>
  );
}

export { NavRail };
