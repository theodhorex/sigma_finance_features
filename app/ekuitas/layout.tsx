import React, { Suspense } from "react";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { EKUITAS_TABS } from "./tabs";
import EkuitasTabsBar from "./TabsBar";

export default function EkuitasLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<PathRouteTabs accessibleLabel="Bagian Ekuitas" items={EKUITAS_TABS} />}>
        <EkuitasTabsBar />
      </Suspense>
      {children}
    </div>
  );
}
