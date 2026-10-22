import React, { Suspense } from "react";
import { PathRouteTabs } from "@/app/components/ui/PathRouteTabs";
import { ASET_TABS } from "./tabs";
import AsetTabsBar from "./TabsBar";

export default function AsetLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <Suspense fallback={<PathRouteTabs accessibleLabel="Bagian Aset" items={ASET_TABS} />}>
        <AsetTabsBar />
      </Suspense>
      {children}
    </div>
  );
}
