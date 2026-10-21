// Tab antarhalaman berbasis tautan: setiap tab adalah halaman sendiri, sehingga alamat dan parameter filter tiap halaman tetap utuh.

import React from "react";
import Link from "next/link";

export interface RouteTabItem {
  href: string;
  label: string;
  /** Awalan alamat tambahan yang juga menandai tab ini aktif (mis. halaman rincian di bawahnya). */
  matchPrefixes?: string[];
}

export interface RouteTabsProperties {
  accessibleLabel: string;
  items: RouteTabItem[];
  currentPath: string;
  className?: string;
}

/** Tab aktif: alamat sama persis, atau salah satu awalan yang cocok pada batas segmen alamat. */
export function isRouteTabActive(item: RouteTabItem, currentPath: string): boolean {
  const path = currentPath.split("?")[0].replace(/\/+$/, "") || "/";
  const cocok = (prefix: string) => {
    const p = prefix.replace(/\/+$/, "") || "/";
    return path === p || path.startsWith(`${p}/`);
  };
  if (path === (item.href.replace(/\/+$/, "") || "/")) return true;
  return (item.matchPrefixes ?? []).some(cocok);
}

export function RouteTabs({ accessibleLabel, items, currentPath, className = "" }: RouteTabsProperties) {
  return (
    <nav aria-label={accessibleLabel} className={className}>
      <ul className="seg">
        {items.map((item) => {
          const active = isRouteTabActive(item, currentPath);
          return (
            <li key={item.href} className="contents">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="seg-item inline-flex items-center text-xs font-medium"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
