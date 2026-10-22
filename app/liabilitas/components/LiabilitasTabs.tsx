"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { RouteTabs } from "@/app/components/ui/RouteTabs";
import { LIABILITAS_TABS, resolveLiabilitasTabPath } from "../tabs";

export default function LiabilitasTabs() {
  const pathname = usePathname();
  return (
    <RouteTabs
      accessibleLabel="Bagian Liabilitas"
      items={LIABILITAS_TABS}
      currentPath={resolveLiabilitasTabPath(pathname)}
    />
  );
}
