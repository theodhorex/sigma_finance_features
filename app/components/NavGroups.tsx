"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavigationResponse } from "@/lib/types/dashboard";
import { Chevron } from "./icons";

export default function NavGroups({ groups }: { groups: NavigationResponse["groups"] }) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const pathname = usePathname();
  return (
    <div className="space-y-1">
      {groups.map((g) => {
        const isOpen = !closed[g.key];
        const panelId = `nav-${g.key}`;
        return (
          <div key={g.key}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setClosed((c) => ({ ...c, [g.key]: isOpen }))}
              className="flex w-full items-center justify-between rounded-[var(--radius-ctl)] px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-surface-2"
            >
              {g.label}
              <Chevron className={`size-4 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
            </button>
            {isOpen && (
              <ul id={panelId} className="mb-2 ml-6 border-l border-line pl-2">
                <li>
                  <Link
                    href={`/neraca/${g.key}`}
                    aria-current={pathname === `/neraca/${g.key}` ? "page" : undefined}
                    className={`block truncate rounded-[var(--radius-ctl)] px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-surface-2 hover:text-fg ${
                      pathname === `/neraca/${g.key}` ? "bg-surface-2 text-fg" : "text-muted"
                    }`}
                  >
                    Kelola Kategori
                  </Link>
                </li>
                {g.items.map((i) => (
                  <li key={i.href + i.label}>
                    <Link
                      href={i.href}
                      title={i.label}
                      className="block truncate rounded-[var(--radius-ctl)] px-3 py-1.5 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-fg"
                    >
                      {i.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
