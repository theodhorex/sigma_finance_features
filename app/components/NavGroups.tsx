"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavigationResponse } from "@/lib/types/dashboard";
import {
  buildSidebar,
  isAsetRouteActive,
  isEkuitasRouteActive,
  isLiabilitasRouteActive,
  pilarOf,
} from "./sidebarModel";

/** Fungsi penentu tautan aktif untuk tiap pilar; pilar mencakup seluruh rute di bawahnya dan rute lama. */
const PILAR_ACTIVE: Record<string, (pathname: string) => boolean> = {
  "/aset": isAsetRouteActive,
  "/liabilitas": isLiabilitasRouteActive,
  "/ekuitas": isEkuitasRouteActive,
};

// Data navigasi dari server tidak lagi dipakai: pilar kini hanya satu tautan, rinciannya lewat tab halaman.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function NavGroups(_props: { groups?: NavigationResponse["groups"] }) {
  const pathname = usePathname();

  const sidebar = buildSidebar();
  const posGroup = sidebar.groups.find((g) => g.id === "posisi-keuangan");
  if (!posGroup) return null;

  return (
    <div className="mt-4 pt-1">
      <p className="mb-1.5 px-4 text-xs font-semibold tracking-widest text-muted">
        {posGroup.title ?? "POSISI KEUANGAN"}
      </p>
      <div className="space-y-1">
        {posGroup.items?.map((item) => {
          const isActive = PILAR_ACTIVE[item.href]?.(pathname) ?? pathname === item.href;
          return (
            <div key={item.href}>
              <Link
                href={item.href}
                data-pilar={pilarOf(item.href)}
                title={item.title ?? item.label}
                aria-current={isActive ? "page" : undefined}
                className={`flex w-full items-center justify-between rounded-[var(--radius-ctl)] px-4 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? "bg-pill text-pill-fg"
                    : "text-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                <span className="flex items-center gap-2.5"><span aria-hidden="true" className="pilar-dot" />{item.label}</span>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
