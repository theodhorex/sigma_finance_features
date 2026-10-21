// Pembungkus klien untuk RouteTabs yang membaca alamat halaman saat ini.

"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { RouteTabs, type RouteTabItem } from "./RouteTabs";

export function PathRouteTabs({ accessibleLabel, items, className }: { accessibleLabel: string; items: RouteTabItem[]; className?: string }) {
  const pathname = usePathname();
  return <RouteTabs accessibleLabel={accessibleLabel} items={items} currentPath={pathname} className={className} />;
}
